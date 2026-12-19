using System.Diagnostics;
using System.IO;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace InspectStudio.Services;

public sealed record AiConfigDto(
    string Provider,
    string BaseUrl,
    string ApiKey,
    string Model,
    string SystemPrompt,
    double Temperature,
    bool AttachContext,
    bool AttachImage,
    bool HasApiKey
);

public sealed record AiTestResult(
    bool Ok,
    long LatencyMs,
    string Endpoint,
    string Model,
    string Message
);

public sealed record AiModelsResult(
    bool Ok,
    List<string> Models,
    string Endpoint,
    string Message
);

/// <summary>
/// BYOK OpenAI-compatible AI API proxy for InspectStudio:
/// - Stores API keys encrypted at rest via Windows DPAPI (CurrentUser scope, zero external dependencies).
/// - Executes streaming SSE chat completions directly from .NET to avoid WebView2 CORS restrictions.
/// - Supports DeepSeek / Qwen / Zhipu GLM / Kimi / OpenAI / SiliconFlow / Ollama / custom OpenAI-compatible endpoints.
/// </summary>
public sealed class AiChatService : IDisposable
{
    private const int CRYPTPROTECT_UI_FORBIDDEN = 0x1;

    [StructLayout(LayoutKind.Sequential)]
    private struct DATA_BLOB
    {
        public int cbData;
        public IntPtr pbData;
    }

    [DllImport("crypt32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    private static extern bool CryptProtectData(
        ref DATA_BLOB pDataIn,
        string? szDataDescr,
        IntPtr pOptionalEntropy,
        IntPtr pvReserved,
        IntPtr pPromptStruct,
        int dwFlags,
        out DATA_BLOB pDataOut);

    [DllImport("crypt32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    private static extern bool CryptUnprotectData(
        ref DATA_BLOB pDataIn,
        IntPtr ppszDataDescr,
        IntPtr pOptionalEntropy,
        IntPtr pvReserved,
        IntPtr pPromptStruct,
        int dwFlags,
        out DATA_BLOB pDataOut);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern IntPtr LocalFree(IntPtr hMem);

    private sealed class StoredAiConfig
    {
        public string Provider { get; set; } = "deepseek";
        public string BaseUrl { get; set; } = "https://api.deepseek.com/v1";
        public string ApiKeyEnc { get; set; } = "";
        public string Model { get; set; } = "deepseek-flash";
        public string SystemPrompt { get; set; } = "";
        public double Temperature { get; set; } = 0.4;
        public bool AttachContext { get; set; } = true;
        public bool AttachImage { get; set; } = false;
    }

    private static readonly JsonSerializerOptions StoreJson = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        WriteIndented = true
    };

    private static readonly Regex VersionedPathRx = new(
        @"/(?:v\d+(?:beta\d*)?(?:/openai)?|openai)$",
        RegexOptions.IgnoreCase | RegexOptions.Compiled);

    private readonly object _lock = new();
    private readonly HttpClient _http;
    private StoredAiConfig _cfg;
    private CancellationTokenSource? _activeCts;
    private string _activeChatId = "";
    private bool _disposed;

    private static string ConfigPath => Path.Combine(App.DataDirectory, "ai_config.json");

    public AiChatService()
    {
        var handler = new HttpClientHandler
        {
            UseProxy = true,
            AutomaticDecompression = System.Net.DecompressionMethods.GZip | System.Net.DecompressionMethods.Deflate
        };
        _http = new HttpClient(handler)
        {
            Timeout = Timeout.InfiniteTimeSpan
        };
        _http.DefaultRequestHeaders.UserAgent.ParseAdd($"InspectStudio/{UpdateService.CurrentVersion}");
        _cfg = LoadFromDisk();
    }

    public AiConfigDto GetConfig()
    {
        lock (_lock)
        {
            string plainKey = UnprotectString(_cfg.ApiKeyEnc);
            return new AiConfigDto(
                Provider: _cfg.Provider,
                BaseUrl: _cfg.BaseUrl,
                ApiKey: plainKey,
                Model: _cfg.Model,
                SystemPrompt: _cfg.SystemPrompt,
                Temperature: Math.Clamp(_cfg.Temperature, 0.0, 2.0),
                AttachContext: _cfg.AttachContext,
                AttachImage: _cfg.AttachImage,
                HasApiKey: !string.IsNullOrWhiteSpace(plainKey)
            );
        }
    }

    public AiConfigDto SaveConfig(AiConfigDto input)
    {
        var next = new StoredAiConfig
        {
            Provider = string.IsNullOrWhiteSpace(input.Provider) ? "custom" : input.Provider.Trim(),
            BaseUrl = (input.BaseUrl ?? "").Trim(),
            ApiKeyEnc = ProtectString((input.ApiKey ?? "").Trim()),
            Model = (input.Model ?? "").Trim(),
            SystemPrompt = (input.SystemPrompt ?? "").Trim(),
            Temperature = double.IsFinite(input.Temperature) ? Math.Clamp(input.Temperature, 0.0, 2.0) : 0.4,
            AttachContext = input.AttachContext,
            AttachImage = input.AttachImage
        };

        lock (_lock)
        {
            _cfg = next;
            SaveToDisk(next);
        }

        return GetConfig();
    }

    public static string BuildChatEndpoint(string baseUrl)
    {
        string raw = (baseUrl ?? "").Trim();
        if (string.IsNullOrEmpty(raw))
            throw new InvalidOperationException("请先填写 API 地址（Base URL）");

        if (!raw.StartsWith("http://", StringComparison.OrdinalIgnoreCase) &&
            !raw.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
        {
            raw = "https://" + raw;
        }

        if (!Uri.TryCreate(raw, UriKind.Absolute, out var uri))
            throw new InvalidOperationException("API 地址格式无效，请检查是否包含正确的域名或端口");

        string path = uri.AbsolutePath.TrimEnd('/');
        if (!path.EndsWith("/chat/completions", StringComparison.OrdinalIgnoreCase))
        {
            if (VersionedPathRx.IsMatch(path))
                path += "/chat/completions";
            else
                path += "/v1/chat/completions";
        }

        var ub = new UriBuilder(uri) { Path = path };
        return ub.Uri.ToString();
    }

    public static string BuildModelsEndpoint(string baseUrl)
    {
        string chatUrl = BuildChatEndpoint(baseUrl);
        if (!Uri.TryCreate(chatUrl, UriKind.Absolute, out var uri))
            throw new InvalidOperationException("API 地址格式无效");

        string path = uri.AbsolutePath;
        if (path.EndsWith("/chat/completions", StringComparison.OrdinalIgnoreCase))
            path = path[..^"/chat/completions".Length] + "/models";
        else
            path = path.TrimEnd('/') + "/models";

        var ub = new UriBuilder(uri) { Path = path };
        return ub.Uri.ToString();
    }

    private static readonly Regex DeepSeekFlashAliasRx = new(
        @"^deepseek[\s_-]*(?:v?4(?:\.1)?[\s_-]*flash|flash[\s_-]*v?4(?:\.1)?)$",
        RegexOptions.IgnoreCase | RegexOptions.Compiled);

    private static string NormalizeModelId(string? baseUrl, string? model)
    {
        string m = (model ?? "").Trim();
        if (string.IsNullOrEmpty(m)) return m;
        if (!string.IsNullOrWhiteSpace(baseUrl) &&
            baseUrl.Contains("api.deepseek.com", StringComparison.OrdinalIgnoreCase) &&
            DeepSeekFlashAliasRx.IsMatch(m))
        {
            return "deepseek-flash";
        }
        return m;
    }

    public async Task<AiTestResult> TestConnectionAsync(AiConfigDto? overrideCfg, CancellationToken outerCt = default)
    {
        var cfg = MergeWithSaved(overrideCfg);
        cfg = cfg with { Model = NormalizeModelId(cfg.BaseUrl, cfg.Model) };
        if (string.Equals(cfg.Provider, "offline", StringComparison.OrdinalIgnoreCase))
            return new AiTestResult(true, 1, "local://offline", "内置计量规则引擎", "本地离线计量快诊已就绪（免 API Key）");

        string endpoint;
        try { endpoint = BuildChatEndpoint(cfg.BaseUrl); }
        catch (Exception ex) { return new AiTestResult(false, 0, cfg.BaseUrl, cfg.Model, ex.Message); }

        if (string.IsNullOrWhiteSpace(cfg.Model))
            return new AiTestResult(false, 0, endpoint, "", "请先填写模型名称（Model）");

        using var cts = CancellationTokenSource.CreateLinkedTokenSource(outerCt);
        cts.CancelAfter(TimeSpan.FromSeconds(25));

        bool isReasoning = IsReasoningModel(cfg.Model);
        object payload = isReasoning
            ? new { model = cfg.Model, messages = new object[] { new { role = "user", content = "Reply with OK" } }, stream = false }
            : new { model = cfg.Model, messages = new object[] { new { role = "user", content = "Reply with OK" } }, max_tokens = 64, temperature = 0, stream = false };

        var sw = Stopwatch.StartNew();
        try
        {
            async Task<(HttpResponseMessage Resp, string Body)> SendOnceAsync(object p)
            {
                using var req = new HttpRequestMessage(HttpMethod.Post, endpoint);
                ApplyAuthHeaders(req, cfg.ApiKey);
                req.Content = new StringContent(JsonSerializer.Serialize(p), Encoding.UTF8, "application/json");
                var r = await _http.SendAsync(req, HttpCompletionOption.ResponseContentRead, cts.Token);
                string b = await r.Content.ReadAsStringAsync(cts.Token);
                return (r, b);
            }

            var (resp, body) = await SendOnceAsync(payload);
            if (!resp.IsSuccessStatusCode && (int)resp.StatusCode == 400 && !isReasoning &&
                (body.Contains("max_tokens", StringComparison.OrdinalIgnoreCase) || body.Contains("temperature", StringComparison.OrdinalIgnoreCase)))
            {
                resp.Dispose();
                (resp, body) = await SendOnceAsync(new { model = cfg.Model, messages = new object[] { new { role = "user", content = "Reply with OK" } }, stream = false });
            }
            using (resp)
            {
                sw.Stop();
                if (!resp.IsSuccessStatusCode)
                {
                    string err = ExtractErrorMessage(body, (int)resp.StatusCode);
                    return new AiTestResult(false, sw.ElapsedMilliseconds, endpoint, cfg.Model, err);
                }

                string replyPreview = ExtractNonStreamText(body);
                string msg = string.IsNullOrWhiteSpace(replyPreview)
                    ? $"连接成功（{sw.ElapsedMilliseconds} ms）"
                    : $"连接成功（{sw.ElapsedMilliseconds} ms · 返回：{Truncate(replyPreview.Trim(), 24)}）";
                return new AiTestResult(true, sw.ElapsedMilliseconds, endpoint, cfg.Model, msg);
            }
        }
        catch (TaskCanceledException)
        {
            sw.Stop();
            return new AiTestResult(false, sw.ElapsedMilliseconds, endpoint, cfg.Model, "连接超时（25s），请检查网络、代理或 API 地址");
        }
        catch (Exception ex)
        {
            sw.Stop();
            return new AiTestResult(false, sw.ElapsedMilliseconds, endpoint, cfg.Model, "请求失败：" + ex.Message);
        }
    }

    public async Task<AiModelsResult> ListModelsAsync(AiConfigDto? overrideCfg, CancellationToken outerCt = default)
    {
        var cfg = MergeWithSaved(overrideCfg);
        string endpoint;
        try { endpoint = BuildModelsEndpoint(cfg.BaseUrl); }
        catch (Exception ex) { return new AiModelsResult(false, new(), cfg.BaseUrl, ex.Message); }

        using var cts = CancellationTokenSource.CreateLinkedTokenSource(outerCt);
        cts.CancelAfter(TimeSpan.FromSeconds(15));

        try
        {
            using var req = new HttpRequestMessage(HttpMethod.Get, endpoint);
            ApplyAuthHeaders(req, cfg.ApiKey);
            using var resp = await _http.SendAsync(req, HttpCompletionOption.ResponseContentRead, cts.Token);
            string body = await resp.Content.ReadAsStringAsync(cts.Token);

            if (!resp.IsSuccessStatusCode)
                return new AiModelsResult(false, new(), endpoint, ExtractErrorMessage(body, (int)resp.StatusCode));

            var models = new List<string>();
            using var doc = JsonDocument.Parse(body);
            if (doc.RootElement.TryGetProperty("data", out var data) && data.ValueKind == JsonValueKind.Array)
            {
                foreach (var item in data.EnumerateArray())
                {
                    if (item.TryGetProperty("id", out var idEl) && idEl.ValueKind == JsonValueKind.String)
                    {
                        string? id = idEl.GetString();
                        if (!string.IsNullOrWhiteSpace(id)) models.Add(id);
                    }
                }
            }
            else if (doc.RootElement.TryGetProperty("models", out var mArr) && mArr.ValueKind == JsonValueKind.Array)
            {
                foreach (var item in mArr.EnumerateArray())
                {
                    if (item.ValueKind == JsonValueKind.String)
                        models.Add(item.GetString()!);
                    else if (item.TryGetProperty("name", out var nEl) && nEl.ValueKind == JsonValueKind.String)
                        models.Add(nEl.GetString()!);
                }
            }

            models = models.Distinct(StringComparer.OrdinalIgnoreCase).OrderBy(x => x, StringComparer.OrdinalIgnoreCase).ToList();
            return new AiModelsResult(true, models, endpoint, $"已获取 {models.Count} 个可用模型");
        }
        catch (TaskCanceledException)
        {
            return new AiModelsResult(false, new(), endpoint, "拉取模型列表超时（15s）");
        }
        catch (Exception ex)
        {
            return new AiModelsResult(false, new(), endpoint, "拉取模型失败：" + ex.Message);
        }
    }

    public void StartStream(
        string chatId,
        AiConfigDto? overrideCfg,
        string messagesRawJson,
        Action<string, string, string> onDelta,
        Action<string, bool> onDone,
        Action<string, string> onError)
    {
        if (_disposed) return;

        CancellationTokenSource cts;
        lock (_lock)
        {
            try { _activeCts?.Cancel(); } catch { }
            try { _activeCts?.Dispose(); } catch { }
            _activeCts = new CancellationTokenSource(TimeSpan.FromMinutes(5));
            _activeChatId = chatId;
            cts = _activeCts;
        }

        var cfg = MergeWithSaved(overrideCfg);
        _ = Task.Run(() => RunStreamAsync(chatId, cfg, messagesRawJson, cts.Token, onDelta, onDone, onError));
    }

    public void StopStream(string? chatId = null)
    {
        lock (_lock)
        {
            if (string.IsNullOrEmpty(chatId) || string.Equals(_activeChatId, chatId, StringComparison.Ordinal))
            {
                try { _activeCts?.Cancel(); } catch { }
            }
        }
    }

    private async Task RunStreamAsync(
        string chatId,
        AiConfigDto cfg,
        string messagesRawJson,
        CancellationToken ct,
        Action<string, string, string> onDelta,
        Action<string, bool> onDone,
        Action<string, string> onError)
    {
        try
        {
            string endpoint = BuildChatEndpoint(cfg.BaseUrl);
            string resolvedModel = NormalizeModelId(cfg.BaseUrl, cfg.Model);
            if (string.IsNullOrWhiteSpace(resolvedModel))
            {
                onError(chatId, "请先在「API 设置」中填写模型名称（Model）");
                return;
            }

            string BuildBody(bool includeTemp)
            {
                using var ms = new MemoryStream();
                using (var w = new Utf8JsonWriter(ms))
                {
                    w.WriteStartObject();
                    w.WriteString("model", resolvedModel);
                    if (includeTemp)
                        w.WriteNumber("temperature", Math.Clamp(cfg.Temperature, 0.0, 2.0));
                    w.WriteBoolean("stream", true);
                    w.WritePropertyName("messages");
                    w.WriteRawValue(string.IsNullOrWhiteSpace(messagesRawJson) ? "[]" : messagesRawJson);
                    w.WriteEndObject();
                }
                return Encoding.UTF8.GetString(ms.ToArray());
            }

            bool sendTemp = !IsReasoningModel(resolvedModel);
            async Task<HttpResponseMessage> PostStreamOnceAsync(bool includeTemp)
            {
                var req = new HttpRequestMessage(HttpMethod.Post, endpoint);
                ApplyAuthHeaders(req, cfg.ApiKey);
                req.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("text/event-stream"));
                req.Content = new StringContent(BuildBody(includeTemp), Encoding.UTF8, "application/json");
                return await _http.SendAsync(req, HttpCompletionOption.ResponseHeadersRead, ct);
            }

            var resp = await PostStreamOnceAsync(sendTemp);
            if (!resp.IsSuccessStatusCode && (int)resp.StatusCode == 400 && sendTemp)
            {
                string errBody = await resp.Content.ReadAsStringAsync(ct);
                if (errBody.Contains("temperature", StringComparison.OrdinalIgnoreCase))
                {
                    resp.Dispose();
                    resp = await PostStreamOnceAsync(false);
                }
                else
                {
                    resp.Dispose();
                    onError(chatId, ExtractErrorMessage(errBody, 400));
                    return;
                }
            }
            using var respGuard = resp;
            if (!resp.IsSuccessStatusCode)
            {
                string errBody = await resp.Content.ReadAsStringAsync(ct);
                onError(chatId, ExtractErrorMessage(errBody, (int)resp.StatusCode));
                return;
            }

            string? mediaType = resp.Content.Headers.ContentType?.MediaType;
            if (!string.IsNullOrEmpty(mediaType) &&
                mediaType.Contains("application/json", StringComparison.OrdinalIgnoreCase))
            {
                string fullJson = await resp.Content.ReadAsStringAsync(ct);
                var (cText, rText, errText) = ExtractNonStreamParts(fullJson);
                if (!string.IsNullOrEmpty(errText))
                {
                    onError(chatId, errText);
                    return;
                }
                if (!string.IsNullOrEmpty(cText) || !string.IsNullOrEmpty(rText))
                    onDelta(chatId, cText, rText);
                onDone(chatId, false);
                return;
            }

            using var stream = await resp.Content.ReadAsStreamAsync(ct);
            using var reader = new StreamReader(stream, Encoding.UTF8);

            var contentBuf = new StringBuilder();
            var reasonBuf = new StringBuilder();
            long lastFlushTick = Environment.TickCount64;

            void FlushBuffers()
            {
                if (contentBuf.Length == 0 && reasonBuf.Length == 0) return;
                onDelta(chatId, contentBuf.ToString(), reasonBuf.ToString());
                contentBuf.Clear();
                reasonBuf.Clear();
                lastFlushTick = Environment.TickCount64;
            }

            while (!ct.IsCancellationRequested)
            {
                string? line = await reader.ReadLineAsync(ct);
                if (line == null) break;
                if (line.Length == 0 || line[0] == ':') continue;

                if (!line.StartsWith("data:", StringComparison.OrdinalIgnoreCase))
                {
                    // Some non-standard gateways return a single raw JSON error object on a single line.
                    if (line.TrimStart().StartsWith('{'))
                    {
                        var (cText, rText, errText) = ExtractNonStreamParts(line);
                        if (!string.IsNullOrEmpty(errText))
                        {
                            FlushBuffers();
                            onError(chatId, errText);
                            return;
                        }
                        if (!string.IsNullOrEmpty(cText)) contentBuf.Append(cText);
                        if (!string.IsNullOrEmpty(rText)) reasonBuf.Append(rText);
                        FlushBuffers();
                    }
                    continue;
                }

                string data = line[5..].Trim();
                if (data.Length == 0) continue;
                if (data == "[DONE]") break;

                try
                {
                    using var doc = JsonDocument.Parse(data);
                    var root = doc.RootElement;

                    if (root.TryGetProperty("error", out var errEl) && errEl.ValueKind != JsonValueKind.Null)
                    {
                        FlushBuffers();
                        onError(chatId, ExtractErrorElement(errEl));
                        return;
                    }

                    if (root.TryGetProperty("choices", out var choices) &&
                        choices.ValueKind == JsonValueKind.Array &&
                        choices.GetArrayLength() > 0)
                    {
                        var ch0 = choices[0];
                        if (ch0.TryGetProperty("delta", out var delta) && delta.ValueKind == JsonValueKind.Object)
                        {
                            if (delta.TryGetProperty("content", out var cEl) && cEl.ValueKind == JsonValueKind.String)
                                contentBuf.Append(cEl.GetString());
                            if (delta.TryGetProperty("reasoning_content", out var rEl) && rEl.ValueKind == JsonValueKind.String)
                                reasonBuf.Append(rEl.GetString());
                            else if (delta.TryGetProperty("reasoning", out var r2El) && r2El.ValueKind == JsonValueKind.String)
                                reasonBuf.Append(r2El.GetString());
                        }
                        else if (ch0.TryGetProperty("message", out var msg) && msg.ValueKind == JsonValueKind.Object)
                        {
                            if (msg.TryGetProperty("content", out var cEl) && cEl.ValueKind == JsonValueKind.String)
                                contentBuf.Append(cEl.GetString());
                            if (msg.TryGetProperty("reasoning_content", out var rEl) && rEl.ValueKind == JsonValueKind.String)
                                reasonBuf.Append(rEl.GetString());
                        }
                        else if (ch0.TryGetProperty("text", out var tEl) && tEl.ValueKind == JsonValueKind.String)
                        {
                            contentBuf.Append(tEl.GetString());
                        }
                    }

                    long now = Environment.TickCount64;
                    if (contentBuf.Length + reasonBuf.Length >= 48 || now - lastFlushTick >= 28)
                        FlushBuffers();
                }
                catch (JsonException)
                {
                    // Ignore partial or malformed keep-alive fragments.
                }
            }

            FlushBuffers();
            onDone(chatId, ct.IsCancellationRequested);
        }
        catch (OperationCanceledException)
        {
            onDone(chatId, true);
        }
        catch (Exception ex)
        {
            onError(chatId, "AI 请求异常：" + ex.Message);
        }
    }

    private AiConfigDto MergeWithSaved(AiConfigDto? overrideCfg)
    {
        var saved = GetConfig();
        if (overrideCfg == null) return saved;
        return new AiConfigDto(
            Provider: string.IsNullOrWhiteSpace(overrideCfg.Provider) ? saved.Provider : overrideCfg.Provider.Trim(),
            BaseUrl: string.IsNullOrWhiteSpace(overrideCfg.BaseUrl) ? saved.BaseUrl : overrideCfg.BaseUrl.Trim(),
            ApiKey: overrideCfg.ApiKey ?? saved.ApiKey,
            Model: string.IsNullOrWhiteSpace(overrideCfg.Model) ? saved.Model : overrideCfg.Model.Trim(),
            SystemPrompt: overrideCfg.SystemPrompt ?? saved.SystemPrompt,
            Temperature: double.IsFinite(overrideCfg.Temperature) ? Math.Clamp(overrideCfg.Temperature, 0.0, 2.0) : saved.Temperature,
            AttachContext: overrideCfg.AttachContext,
            AttachImage: overrideCfg.AttachImage,
            HasApiKey: !string.IsNullOrWhiteSpace(overrideCfg.ApiKey ?? saved.ApiKey)
        );
    }

    private static bool IsReasoningModel(string? model)
    {
        if (string.IsNullOrWhiteSpace(model)) return false;
        string m = model.Trim().ToLowerInvariant();
        return m.StartsWith("o1") || m.StartsWith("o3") || m.StartsWith("o4")
            || m.Contains("reasoner") || m.Contains("deepseek-r1") || m.Contains("qwq");
    }

    private static void ApplyAuthHeaders(HttpRequestMessage req, string? apiKey)
    {
        if (!string.IsNullOrWhiteSpace(apiKey))
            req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", apiKey.Trim());
    }

    private static (string content, string reasoning, string error) ExtractNonStreamParts(string json)
    {
        try
        {
            using var doc = JsonDocument.Parse(json);
            var root = doc.RootElement;
            if (root.TryGetProperty("error", out var errEl) && errEl.ValueKind != JsonValueKind.Null)
                return ("", "", ExtractErrorElement(errEl));

            if (root.TryGetProperty("choices", out var choices) &&
                choices.ValueKind == JsonValueKind.Array &&
                choices.GetArrayLength() > 0)
            {
                var ch0 = choices[0];
                if (ch0.TryGetProperty("message", out var msg) && msg.ValueKind == JsonValueKind.Object)
                {
                    string c = msg.TryGetProperty("content", out var cEl) && cEl.ValueKind == JsonValueKind.String ? (cEl.GetString() ?? "") : "";
                    string r = msg.TryGetProperty("reasoning_content", out var rEl) && rEl.ValueKind == JsonValueKind.String
                        ? (rEl.GetString() ?? "")
                        : (msg.TryGetProperty("reasoning", out var r2El) && r2El.ValueKind == JsonValueKind.String ? (r2El.GetString() ?? "") : "");
                    return (c, r, "");
                }
            }
        }
        catch { }
        return ("", "", "");
    }

    private static string ExtractNonStreamText(string json)
    {
        var (c, r, _) = ExtractNonStreamParts(json);
        return !string.IsNullOrEmpty(c) ? c : r;
    }

    private static string ExtractErrorMessage(string body, int statusCode)
    {
        string detail = "";
        if (!string.IsNullOrWhiteSpace(body))
        {
            try
            {
                using var doc = JsonDocument.Parse(body);
                var root = doc.RootElement;
                if (root.TryGetProperty("error", out var errEl))
                    detail = ExtractErrorElement(errEl);
                else if (root.TryGetProperty("message", out var mEl) && mEl.ValueKind == JsonValueKind.String)
                    detail = mEl.GetString() ?? "";
                else if (root.TryGetProperty("msg", out var m2El) && m2El.ValueKind == JsonValueKind.String)
                    detail = m2El.GetString() ?? "";
                else if (root.TryGetProperty("detail", out var dEl) && dEl.ValueKind == JsonValueKind.String)
                    detail = dEl.GetString() ?? "";
            }
            catch
            {
                detail = Truncate(body.Trim(), 180);
            }
        }

        string hint = statusCode switch
        {
            401 => "鉴权失败，请检查 API Key 是否正确",
            403 => "拒绝访问，请检查账号权限或余额",
            404 => "接口或模型不存在，请核对 Base URL 与模型名称",
            429 => "请求频率受限或额度不足，请稍后重试",
            >= 500 => "模型服务端暂时异常，请稍后重试",
            _ => $"HTTP {statusCode}"
        };

        return string.IsNullOrWhiteSpace(detail)
            ? $"HTTP {statusCode}：{hint}"
            : $"HTTP {statusCode}（{hint}）：{Truncate(detail, 220)}";
    }

    private static string ExtractErrorElement(JsonElement errEl)
    {
        if (errEl.ValueKind == JsonValueKind.String) return errEl.GetString() ?? "未知错误";
        if (errEl.ValueKind == JsonValueKind.Object)
        {
            if (errEl.TryGetProperty("message", out var mEl) && mEl.ValueKind == JsonValueKind.String)
                return mEl.GetString() ?? "未知错误";
            if (errEl.TryGetProperty("msg", out var m2El) && m2El.ValueKind == JsonValueKind.String)
                return m2El.GetString() ?? "未知错误";
        }
        return Truncate(errEl.GetRawText(), 180);
    }

    private static string Truncate(string s, int max) => s.Length <= max ? s : s[..max] + "…";

    private static StoredAiConfig LoadFromDisk()
    {
        try
        {
            if (File.Exists(ConfigPath))
            {
                var raw = File.ReadAllText(ConfigPath, Encoding.UTF8);
                var cfg = JsonSerializer.Deserialize<StoredAiConfig>(raw, StoreJson);
                if (cfg != null) return cfg;
            }
        }
        catch { }
        return new StoredAiConfig();
    }

    private static void SaveToDisk(StoredAiConfig cfg)
    {
        try
        {
            Directory.CreateDirectory(App.DataDirectory);
            string tmp = ConfigPath + ".tmp";
            File.WriteAllText(tmp, JsonSerializer.Serialize(cfg, StoreJson), new UTF8Encoding(false));
            File.Move(tmp, ConfigPath, overwrite: true);
        }
        catch { }
    }

    private static string ProtectString(string plain)
    {
        if (string.IsNullOrEmpty(plain)) return "";
        byte[] bytes = Encoding.UTF8.GetBytes(plain);
        IntPtr inPtr = Marshal.AllocHGlobal(bytes.Length);
        try
        {
            Marshal.Copy(bytes, 0, inPtr, bytes.Length);
            var inBlob = new DATA_BLOB { cbData = bytes.Length, pbData = inPtr };
            if (!CryptProtectData(ref inBlob, "InspectStudio.AiApiKey", IntPtr.Zero, IntPtr.Zero, IntPtr.Zero, CRYPTPROTECT_UI_FORBIDDEN, out var outBlob))
                return "";
            try
            {
                byte[] enc = new byte[outBlob.cbData];
                Marshal.Copy(outBlob.pbData, enc, 0, outBlob.cbData);
                return Convert.ToBase64String(enc);
            }
            finally
            {
                if (outBlob.pbData != IntPtr.Zero) LocalFree(outBlob.pbData);
            }
        }
        catch { return ""; }
        finally
        {
            Marshal.FreeHGlobal(inPtr);
        }
    }

    private static string UnprotectString(string encoded)
    {
        if (string.IsNullOrWhiteSpace(encoded)) return "";
        byte[] enc;
        try { enc = Convert.FromBase64String(encoded); }
        catch { return ""; }
        if (enc.Length == 0) return "";

        IntPtr inPtr = Marshal.AllocHGlobal(enc.Length);
        try
        {
            Marshal.Copy(enc, 0, inPtr, enc.Length);
            var inBlob = new DATA_BLOB { cbData = enc.Length, pbData = inPtr };
            if (!CryptUnprotectData(ref inBlob, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero, CRYPTPROTECT_UI_FORBIDDEN, out var outBlob))
                return "";
            try
            {
                byte[] plain = new byte[outBlob.cbData];
                Marshal.Copy(outBlob.pbData, plain, 0, outBlob.cbData);
                return Encoding.UTF8.GetString(plain);
            }
            finally
            {
                if (outBlob.pbData != IntPtr.Zero) LocalFree(outBlob.pbData);
            }
        }
        catch { return ""; }
        finally
        {
            Marshal.FreeHGlobal(inPtr);
        }
    }

    public void Dispose()
    {
        _disposed = true;
        lock (_lock)
        {
            try { _activeCts?.Cancel(); } catch { }
            try { _activeCts?.Dispose(); } catch { }
            _activeCts = null;
        }
        try { _http.Dispose(); } catch { }
    }
}
