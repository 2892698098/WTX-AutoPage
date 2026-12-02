using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace InspectStudio.Services;

public sealed class ReleaseManifest
{
    [JsonPropertyName("version")] public string Version { get; set; } = "";
    [JsonPropertyName("notes")] public string Notes { get; set; } = "";
    [JsonPropertyName("url")] public string Url { get; set; } = "";
    [JsonPropertyName("sha256")] public string Sha256 { get; set; } = "";
}

public sealed class UpdaterConfig
{
    public string Repo { get; set; } = UpdateService.DefaultGithubRepo;
    public string MirrorPrefix { get; set; } = UpdateService.DefaultUpdateMirror;
    public bool AutoCheck { get; set; } = true;
}

public sealed class UpdateSnapshot
{
    public string CurrentVersion { get; set; } = "";
    public string Repo { get; set; } = UpdateService.DefaultGithubRepo;
    public string MirrorPrefix { get; set; } = UpdateService.DefaultUpdateMirror;
    public bool AutoCheck { get; set; } = true;
    /// <summary>idle | checking | up_to_date | available | downloading | verifying | installing | error</summary>
    public string Phase { get; set; } = "idle";
    public ReleaseManifest? Latest { get; set; }
    public int Progress { get; set; }
    public long DownloadedBytes { get; set; }
    public long TotalBytes { get; set; }
    public string Message { get; set; } = "";
    public string CheckedAt { get; set; } = "";
}

/// <summary>
/// 基于 GitHub Releases 的自动更新服务（对标 LanDeck 容灾链路）：
/// 1. 优先按国内加速镜像顺序（gh-proxy.com -> v6.gh-proxy.com -> ghfast.top -> GitHub 直连）拉取 latest.json
/// 2. 无 latest.json 时自动回退 GitHub Releases API 定位 InspectStudio-Setup-*.exe
/// 3. 流式下载到 %TEMP% 并校验 SHA-256，校验通过后静默拉起 Inno Setup 覆盖安装并自动重启
/// </summary>
public sealed class UpdateService : IDisposable
{
    public const string DefaultGithubRepo = "2892698098/WTX-AutoPage";
    public const string DefaultUpdateMirror = "https://gh-proxy.com/";

    public static readonly string[] FallbackMirrors =
    {
        "https://gh-proxy.com/",
        "https://v6.gh-proxy.com/",
        "https://ghfast.top/",
        ""
    };

    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNameCaseInsensitive = true,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        WriteIndented = true
    };

    private readonly object _gate = new();
    private readonly string _configPath;
    private readonly HttpClient _metaClient;
    private readonly HttpClient _downloadClient;
    private UpdaterConfig _config;
    private UpdateSnapshot _snapshot;
    private CancellationTokenSource? _activeCts;
    private bool _busy;

    public event Action<UpdateSnapshot>? StateChanged;
    public event Action? InstallLaunched;

    public static string CurrentVersion { get; } = ReadCurrentVersion();

    public UpdateService()
    {
        _configPath = Path.Combine(App.DataDirectory, "updater.json");
        _config = LoadConfig(_configPath);

        _metaClient = CreateHttpClient(TimeSpan.FromSeconds(14));
        _downloadClient = CreateHttpClient(Timeout.InfiniteTimeSpan);

        _snapshot = new UpdateSnapshot
        {
            CurrentVersion = CurrentVersion,
            Repo = _config.Repo,
            MirrorPrefix = _config.MirrorPrefix,
            AutoCheck = _config.AutoCheck,
            Phase = "idle",
            Message = ""
        };
    }

    private static string ReadCurrentVersion()
    {
        var asm = Assembly.GetExecutingAssembly();
        var info = asm.GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion;
        if (!string.IsNullOrWhiteSpace(info))
        {
            int plus = info.IndexOf('+');
            string clean = (plus >= 0 ? info[..plus] : info).Trim().TrimStart('v', 'V');
            if (!string.IsNullOrWhiteSpace(clean)) return clean;
        }
        var v = asm.GetName().Version;
        return v == null ? "1.0.0" : $"{v.Major}.{v.Minor}.{Math.Max(0, v.Build)}";
    }

    private static HttpClient CreateHttpClient(TimeSpan timeout)
    {
        var handler = new HttpClientHandler
        {
            AutomaticDecompression = DecompressionMethods.GZip | DecompressionMethods.Deflate,
            AllowAutoRedirect = true
        };
        var client = new HttpClient(handler) { Timeout = timeout };
        client.DefaultRequestHeaders.UserAgent.Clear();
        client.DefaultRequestHeaders.UserAgent.Add(new ProductInfoHeaderValue("InspectStudio", CurrentVersion));
        return client;
    }

    private static UpdaterConfig LoadConfig(string path)
    {
        try
        {
            if (File.Exists(path))
            {
                string txt = File.ReadAllText(path, Encoding.UTF8);
                var cfg = JsonSerializer.Deserialize<UpdaterConfig>(txt, JsonOpts);
                if (cfg != null)
                {
                    if (string.IsNullOrWhiteSpace(cfg.Repo) || !cfg.Repo.Contains('/'))
                        cfg.Repo = DefaultGithubRepo;
                    cfg.MirrorPrefix ??= DefaultUpdateMirror;
                    return cfg;
                }
            }
        }
        catch { }
        return new UpdaterConfig();
    }

    private void SaveConfigInternal()
    {
        try
        {
            Directory.CreateDirectory(Path.GetDirectoryName(_configPath)!);
            File.WriteAllText(_configPath, JsonSerializer.Serialize(_config, JsonOpts), new UTF8Encoding(false));
        }
        catch (Exception ex)
        {
            App.Log("updater-save-cfg", ex);
        }
    }

    public UpdateSnapshot GetSnapshot()
    {
        lock (_gate) return CloneSnapshot(_snapshot);
    }

    public UpdateSnapshot UpdateSettings(string? mirrorPrefix, bool? autoCheck, string? repo = null)
    {
        UpdateSnapshot snap;
        lock (_gate)
        {
            if (mirrorPrefix != null)
            {
                string m = mirrorPrefix.Trim();
                if (!string.IsNullOrEmpty(m) && !m.EndsWith('/')) m += "/";
                _config.MirrorPrefix = m;
            }
            if (autoCheck.HasValue) _config.AutoCheck = autoCheck.Value;
            if (!string.IsNullOrWhiteSpace(repo) && repo.Trim().Contains('/'))
                _config.Repo = repo.Trim().Trim('/');

            _snapshot.Repo = _config.Repo;
            _snapshot.MirrorPrefix = _config.MirrorPrefix;
            _snapshot.AutoCheck = _config.AutoCheck;
            SaveConfigInternal();
            snap = CloneSnapshot(_snapshot);
        }
        Emit(snap);
        return snap;
    }

    public static string ApplyMirrorPrefix(string rawUrl, string? mirrorPrefix)
    {
        string pfx = (mirrorPrefix ?? "").Trim();
        if (string.IsNullOrEmpty(pfx)) return rawUrl;
        if (!pfx.EndsWith('/')) pfx += "/";
        return pfx + rawUrl;
    }

    public static List<string> BuildCandidateUrls(string rawUrl, string? preferredMirror)
    {
        var urls = new List<string>();
        void AddUnique(string u)
        {
            if (!urls.Contains(u, StringComparer.OrdinalIgnoreCase)) urls.Add(u);
        }
        AddUnique(ApplyMirrorPrefix(rawUrl, preferredMirror));
        foreach (var m in FallbackMirrors) AddUnique(ApplyMirrorPrefix(rawUrl, m));
        return urls;
    }

    private static (int Major, int Minor, int Patch, bool IsStable, string Pre)? ParseSemVer(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return null;
        string clean = raw.Trim().TrimStart('v', 'V');
        string core = clean;
        string pre = "";
        int dash = clean.IndexOf('-');
        if (dash >= 0)
        {
            core = clean[..dash];
            pre = clean[(dash + 1)..].ToLowerInvariant();
        }
        var parts = core.Split('.');
        if (parts.Length == 0 || !int.TryParse(parts[0], out int maj)) return null;
        int min = parts.Length >= 2 && int.TryParse(parts[1], out int m2) ? m2 : 0;
        int pat = parts.Length >= 3 && int.TryParse(parts[2], out int p3) ? p3 : 0;
        return (maj, min, pat, dash < 0, pre);
    }

    public static bool IsNewerVersion(string current, string latest)
    {
        var c = ParseSemVer(current);
        var l = ParseSemVer(latest);
        if (c == null || l == null) return false;
        int cmp = (l.Value.Major, l.Value.Minor, l.Value.Patch)
            .CompareTo((c.Value.Major, c.Value.Minor, c.Value.Patch));
        if (cmp != 0) return cmp > 0;
        if (l.Value.IsStable != c.Value.IsStable) return l.Value.IsStable;
        if (l.Value.IsStable) return false;
        return string.CompareOrdinal(l.Value.Pre, c.Value.Pre) > 0;
    }

    public async Task<UpdateSnapshot> CheckForUpdateAsync(bool silent = false)
    {
        string repo;
        string mirror;
        lock (_gate)
        {
            if (_busy) return CloneSnapshot(_snapshot);
            if (silent && !_config.AutoCheck) return CloneSnapshot(_snapshot);
            _busy = true;
            repo = _config.Repo;
            mirror = _config.MirrorPrefix;
            if (!silent)
            {
                _snapshot.Phase = "checking";
                _snapshot.Message = "正在连接 GitHub Releases 检查更新…";
                _snapshot.Progress = 0;
                _snapshot.DownloadedBytes = 0;
                _snapshot.TotalBytes = 0;
            }
        }
        if (!silent) Emit(GetSnapshot());

        try
        {
            var manifest = await FetchLatestManifestAsync(repo, mirror);
            bool newer = IsNewerVersion(CurrentVersion, manifest.Version);
            UpdateSnapshot snap;
            lock (_gate)
            {
                _snapshot.Latest = manifest;
                _snapshot.CheckedAt = DateTime.Now.ToString("HH:mm:ss");
                if (newer)
                {
                    _snapshot.Phase = "available";
                    _snapshot.Message = $"发现新版本 v{manifest.Version.TrimStart('v', 'V')}";
                }
                else
                {
                    _snapshot.Phase = "up_to_date";
                    _snapshot.Message = $"当前已是最新版本（v{CurrentVersion}）";
                }
                snap = CloneSnapshot(_snapshot);
            }
            Emit(snap);
            return snap;
        }
        catch (Exception ex)
        {
            App.Log("updater-check", ex);
            UpdateSnapshot snap;
            lock (_gate)
            {
                if (silent)
                {
                    // 静默检查失败不打扰离线工厂用户
                    _snapshot.Phase = "idle";
                    _snapshot.Message = "";
                }
                else
                {
                    _snapshot.Phase = "error";
                    _snapshot.Message = ex.Message;
                }
                snap = CloneSnapshot(_snapshot);
            }
            if (!silent) Emit(snap);
            return snap;
        }
        finally
        {
            lock (_gate) _busy = false;
        }
    }

    public async Task<ReleaseManifest> FetchLatestManifestAsync(string repo, string mirrorPrefix, CancellationToken ct = default)
    {
        string repoClean = repo.Trim().Trim('/');
        if (!repoClean.Contains('/'))
            throw new InvalidOperationException("GitHub 仓库格式不正确，应为 用户名/仓库名");

        string manifestRawUrl = $"https://github.com/{repoClean}/releases/latest/download/latest.json";
        foreach (string url in BuildCandidateUrls(manifestRawUrl, mirrorPrefix))
        {
            try
            {
                using var req = new HttpRequestMessage(HttpMethod.Get, url);
                using var resp = await _metaClient.SendAsync(req, HttpCompletionOption.ResponseContentRead, ct);
                if (!resp.IsSuccessStatusCode) continue;
                string txt = (await resp.Content.ReadAsStringAsync(ct)).TrimStart('\uFEFF').Trim();
                var manifest = JsonSerializer.Deserialize<ReleaseManifest>(txt, JsonOpts);
                if (manifest != null && !string.IsNullOrWhiteSpace(manifest.Version) && !string.IsNullOrWhiteSpace(manifest.Url))
                {
                    manifest.Version = manifest.Version.Trim().TrimStart('v', 'V');
                    return manifest;
                }
            }
            catch (OperationCanceledException) when (ct.IsCancellationRequested)
            {
                throw;
            }
            catch
            {
                // 尝试下一条镜像或回退 Releases API
            }
        }

        // 兜底回退：GitHub Releases REST API
        string apiUrl = $"https://api.github.com/repos/{repoClean}/releases/latest";
        using var apiReq = new HttpRequestMessage(HttpMethod.Get, apiUrl);
        apiReq.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/vnd.github+json"));
        HttpResponseMessage apiResp;
        try
        {
            apiResp = await _metaClient.SendAsync(apiReq, HttpCompletionOption.ResponseContentRead, ct);
        }
        catch (Exception ex)
        {
            throw new InvalidOperationException("连接 GitHub 检查更新失败，请检查网络或更换加速镜像：" + ex.Message, ex);
        }

        using (apiResp)
        {
            if (apiResp.StatusCode == HttpStatusCode.NotFound)
                throw new InvalidOperationException($"仓库 {repoClean} 尚未发布任何 Release");
            if (!apiResp.IsSuccessStatusCode)
                throw new InvalidOperationException($"GitHub 返回异常状态码：{(int)apiResp.StatusCode} {apiResp.ReasonPhrase}");

            string body = await apiResp.Content.ReadAsStringAsync(ct);
            using var doc = JsonDocument.Parse(body);
            var root = doc.RootElement;
            string tag = root.TryGetProperty("tag_name", out var tn) ? (tn.GetString() ?? "") : "";
            string notes = root.TryGetProperty("body", out var bd) ? (bd.GetString() ?? "") : "";

            string? setupUrl = null;
            if (root.TryGetProperty("assets", out var assets) && assets.ValueKind == JsonValueKind.Array)
            {
                foreach (var a in assets.EnumerateArray())
                {
                    string name = a.TryGetProperty("name", out var nm) ? (nm.GetString() ?? "") : "";
                    string dl = a.TryGetProperty("browser_download_url", out var du) ? (du.GetString() ?? "") : "";
                    string low = name.ToLowerInvariant();
                    if (low.EndsWith(".exe") && low.Contains("setup") && !string.IsNullOrWhiteSpace(dl))
                    {
                        setupUrl = dl;
                        break;
                    }
                }
                if (setupUrl == null)
                {
                    foreach (var a in assets.EnumerateArray())
                    {
                        string name = a.TryGetProperty("name", out var nm) ? (nm.GetString() ?? "") : "";
                        string dl = a.TryGetProperty("browser_download_url", out var du) ? (du.GetString() ?? "") : "";
                        if (name.EndsWith(".exe", StringComparison.OrdinalIgnoreCase) && !string.IsNullOrWhiteSpace(dl))
                        {
                            setupUrl = dl;
                            break;
                        }
                    }
                }
            }

            if (string.IsNullOrWhiteSpace(setupUrl))
                throw new InvalidOperationException("最新 Release 中未找到安装程序 (.exe)");

            return new ReleaseManifest
            {
                Version = tag.Trim().TrimStart('v', 'V'),
                Notes = notes,
                Url = setupUrl,
                Sha256 = ""
            };
        }
    }

    public void CancelDownload()
    {
        lock (_gate)
        {
            try { _activeCts?.Cancel(); } catch { }
        }
    }

    public async Task<UpdateSnapshot> DownloadAndInstallAsync()
    {
        ReleaseManifest? manifest;
        string repo;
        string mirror;
        CancellationTokenSource cts;
        lock (_gate)
        {
            if (_busy) return CloneSnapshot(_snapshot);
            _busy = true;
            manifest = _snapshot.Latest;
            repo = _config.Repo;
            mirror = _config.MirrorPrefix;
            _activeCts?.Dispose();
            _activeCts = new CancellationTokenSource();
            cts = _activeCts;
        }

        string? partPath = null;
        string? finalPath = null;
        try
        {
            if (manifest == null || string.IsNullOrWhiteSpace(manifest.Url))
            {
                SetPhase("checking", "正在获取最新版本信息…");
                manifest = await FetchLatestManifestAsync(repo, mirror, cts.Token);
                lock (_gate) _snapshot.Latest = manifest;
            }

            if (!IsNewerVersion(CurrentVersion, manifest.Version))
            {
                SetPhase("up_to_date", $"当前已是最新版本（v{CurrentVersion}）");
                return GetSnapshot();
            }

            SetPhase("downloading", $"正在连接镜像下载 v{manifest.Version} 安装包…", 0, 0, 0);

            HttpResponseMessage? resp = null;
            string lastErr = "";
            var candidates = BuildCandidateUrls(manifest.Url, mirror);
            foreach (string dlUrl in candidates)
            {
                cts.Token.ThrowIfCancellationRequested();
                try
                {
                    using var connectCts = CancellationTokenSource.CreateLinkedTokenSource(cts.Token);
                    connectCts.CancelAfter(TimeSpan.FromSeconds(20));
                    var r = await _downloadClient.GetAsync(dlUrl, HttpCompletionOption.ResponseHeadersRead, connectCts.Token);
                    if (r.IsSuccessStatusCode)
                    {
                        resp = r;
                        break;
                    }
                    lastErr = $"HTTP {(int)r.StatusCode}";
                    r.Dispose();
                }
                catch (OperationCanceledException) when (cts.Token.IsCancellationRequested)
                {
                    throw;
                }
                catch (Exception ex)
                {
                    lastErr = ex.Message;
                }
            }

            if (resp == null)
                throw new InvalidOperationException($"下载新版本安装包失败（已尝试全部国内镜像与直连）：{lastErr}");

            using (resp)
            {
                long total = resp.Content.Headers.ContentLength ?? 0;
                string safeVer = new(manifest.Version.Where(c => char.IsLetterOrDigit(c) || c is '.' or '-' or '_').ToArray());
                if (string.IsNullOrEmpty(safeVer)) safeVer = "latest";
                finalPath = Path.Combine(Path.GetTempPath(), $"InspectStudio-Setup-{safeVer}.exe");
                partPath = finalPath + ".part";

                if (File.Exists(partPath)) File.Delete(partPath);

                await using (var netStream = await resp.Content.ReadAsStreamAsync(cts.Token))
                await using (var fs = new FileStream(partPath, FileMode.Create, FileAccess.Write, FileShare.None, 65536, useAsync: true))
                {
                    var buf = new byte[65536];
                    long downloaded = 0;
                    var sw = Stopwatch.StartNew();
                    long lastEmitMs = -1000;
                    int lastPct = -1;

                    while (true)
                    {
                        int n = await netStream.ReadAsync(buf.AsMemory(0, buf.Length), cts.Token);
                        if (n == 0) break;
                        await fs.WriteAsync(buf.AsMemory(0, n), cts.Token);
                        downloaded += n;
                        int pct = total > 0 ? (int)Math.Min(100, downloaded * 100 / total) : 0;
                        if (sw.ElapsedMilliseconds - lastEmitMs >= 140 || pct != lastPct)
                        {
                            lastEmitMs = sw.ElapsedMilliseconds;
                            lastPct = pct;
                            string sizeTxt = total > 0
                                ? $"{downloaded / 1048576.0:F1} / {total / 1048576.0:F1} MB"
                                : $"{downloaded / 1048576.0:F1} MB";
                            SetPhase("downloading", $"正在下载 v{manifest.Version}（{sizeTxt}）…", pct, downloaded, total);
                        }
                    }
                    await fs.FlushAsync(cts.Token);
                }

                if (File.Exists(finalPath)) File.Delete(finalPath);
                File.Move(partPath, finalPath);
                partPath = null;

                // SHA-256 完整性校验
                string expected = (manifest.Sha256 ?? "").Trim().ToLowerInvariant();
                if (!string.IsNullOrEmpty(expected))
                {
                    SetPhase("verifying", "下载完成，正在校验安装包 SHA-256 完整性…", 100, total, total);
                    string actual = await Task.Run(() => ComputeFileSha256(finalPath), cts.Token);
                    if (!string.Equals(actual, expected, StringComparison.OrdinalIgnoreCase))
                    {
                        try { File.Delete(finalPath); } catch { }
                        throw new InvalidOperationException($"安装包 SHA-256 校验失败，已中止安装（期望 {expected[..Math.Min(12, expected.Length)]}…，实际 {actual[..Math.Min(12, actual.Length)]}…）");
                    }
                }

                SetPhase("installing", $"校验通过，正在静默升级至 v{manifest.Version} 并自动重启…", 100, total, total);

                Process.Start(new ProcessStartInfo
                {
                    FileName = finalPath,
                    Arguments = "/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /CLOSEAPPLICATIONS",
                    UseShellExecute = false,
                    CreateNoWindow = true
                });

                InstallLaunched?.Invoke();
                return GetSnapshot();
            }
        }
        catch (OperationCanceledException)
        {
            CleanupFile(partPath);
            SetPhase("available", "已取消本次更新下载");
            return GetSnapshot();
        }
        catch (Exception ex)
        {
            CleanupFile(partPath);
            App.Log("updater-install", ex);
            SetPhase("error", ex.Message);
            return GetSnapshot();
        }
        finally
        {
            lock (_gate) _busy = false;
        }
    }

    public static string ComputeFileSha256(string path)
    {
        using var fs = File.OpenRead(path);
        using var sha = SHA256.Create();
        byte[] hash = sha.ComputeHash(fs);
        return Convert.ToHexString(hash).ToLowerInvariant();
    }

    private static void CleanupFile(string? path)
    {
        if (string.IsNullOrEmpty(path)) return;
        try { if (File.Exists(path)) File.Delete(path); } catch { }
    }

    private void SetPhase(string phase, string message, int? progress = null, long? downloaded = null, long? total = null)
    {
        UpdateSnapshot snap;
        lock (_gate)
        {
            _snapshot.Phase = phase;
            _snapshot.Message = message;
            if (progress.HasValue) _snapshot.Progress = progress.Value;
            if (downloaded.HasValue) _snapshot.DownloadedBytes = downloaded.Value;
            if (total.HasValue) _snapshot.TotalBytes = total.Value;
            snap = CloneSnapshot(_snapshot);
        }
        Emit(snap);
    }

    private void Emit(UpdateSnapshot snap)
    {
        try { StateChanged?.Invoke(snap); } catch { }
    }

    private static UpdateSnapshot CloneSnapshot(UpdateSnapshot s) => new()
    {
        CurrentVersion = s.CurrentVersion,
        Repo = s.Repo,
        MirrorPrefix = s.MirrorPrefix,
        AutoCheck = s.AutoCheck,
        Phase = s.Phase,
        Latest = s.Latest == null ? null : new ReleaseManifest
        {
            Version = s.Latest.Version,
            Notes = s.Latest.Notes,
            Url = s.Latest.Url,
            Sha256 = s.Latest.Sha256
        },
        Progress = s.Progress,
        DownloadedBytes = s.DownloadedBytes,
        TotalBytes = s.TotalBytes,
        Message = s.Message,
        CheckedAt = s.CheckedAt
    };

    public void Dispose()
    {
        try { _activeCts?.Cancel(); } catch { }
        _activeCts?.Dispose();
        _metaClient.Dispose();
        _downloadClient.Dispose();
    }
}
