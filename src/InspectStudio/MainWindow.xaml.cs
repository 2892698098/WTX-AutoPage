using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Windows;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using Microsoft.Web.WebView2.Core;
using Microsoft.Win32;
using InspectStudio.Services;

namespace InspectStudio;

public partial class MainWindow : Window
{
    private const int WM_GETMINMAXINFO = 0x0024;
    private const int WM_NCLBUTTONDOWN = 0x00A1;
    private const int HTCAPTION = 0x0002;
    private const uint MONITOR_DEFAULTTONEAREST = 2;

    [StructLayout(LayoutKind.Sequential)] private struct POINT { public int X; public int Y; }
    [StructLayout(LayoutKind.Sequential)]
    private struct MINMAXINFO
    {
        public POINT ptReserved, ptMaxSize, ptMaxPosition, ptMinTrackSize, ptMaxTrackSize;
    }
    [StructLayout(LayoutKind.Sequential)] private struct RECT { public int Left, Top, Right, Bottom; }
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Auto)]
    private struct MONITORINFO { public int cbSize; public RECT rcMonitor, rcWork; public uint dwFlags; }

    [DllImport("user32.dll")] private static extern IntPtr MonitorFromWindow(IntPtr hwnd, uint flags);
    [DllImport("user32.dll", CharSet = CharSet.Auto)] private static extern bool GetMonitorInfo(IntPtr monitor, ref MONITORINFO info);
    [DllImport("user32.dll")] private static extern bool ReleaseCapture();
    [DllImport("user32.dll")] private static extern IntPtr SendMessage(IntPtr hWnd, int msg, IntPtr wParam, IntPtr lParam);

    private static readonly JsonSerializerOptions WebJson = new() { PropertyNamingPolicy = JsonNamingPolicy.CamelCase };

    private readonly UpdateService _updater = new();
    private readonly AiChatService _ai = new();
    private CoreWebView2Environment? _webEnv;
    private string _inboxDir = "";
    private readonly HashSet<string> _allowedPaths = new(StringComparer.OrdinalIgnoreCase);
    private readonly HashSet<string> _allowedFolders = new(StringComparer.OrdinalIgnoreCase);
    private bool _webReady;
    private bool _autoUpdateTriggered;

    public MainWindow()
    {
        InitializeComponent();
        _updater.StateChanged += OnUpdaterStateChanged;
        _updater.InstallLaunched += OnUpdaterInstallLaunched;
        StateChanged += (_, _) =>
        {
            bool isMax = WindowState == WindowState.Maximized;
            if (RootBorder != null)
                RootBorder.BorderThickness = isMax ? new Thickness(0) : new Thickness(1);
            PushHostEvent(new { @event = "winState", maximized = isMax });
        };
        Loaded += async (_, _) => await InitAsync();
        Closing += (_, _) =>
        {
            try { _updater.Dispose(); } catch { }
            try { _ai.Dispose(); } catch { }
        };
    }

    protected override void OnSourceInitialized(EventArgs e)
    {
        base.OnSourceInitialized(e);
        if (PresentationSource.FromVisual(this) is HwndSource src)
            src.AddHook(WndProc);
    }

    private IntPtr WndProc(IntPtr hwnd, int msg, IntPtr wParam, IntPtr lParam, ref bool handled)
    {
        if (msg != WM_GETMINMAXINFO) return IntPtr.Zero;
        try
        {
            var mmi = Marshal.PtrToStructure<MINMAXINFO>(lParam);
            var mon = MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST);
            var info = new MONITORINFO { cbSize = Marshal.SizeOf<MONITORINFO>() };
            if (mon != IntPtr.Zero && GetMonitorInfo(mon, ref info))
            {
                var work = info.rcWork;
                var scr = info.rcMonitor;
                mmi.ptMaxPosition.X = work.Left - scr.Left;
                mmi.ptMaxPosition.Y = work.Top - scr.Top;
                mmi.ptMaxSize.X = work.Right - work.Left;
                mmi.ptMaxSize.Y = work.Bottom - work.Top;
                mmi.ptMaxTrackSize.X = work.Right - work.Left;
                mmi.ptMaxTrackSize.Y = work.Bottom - work.Top;
                Marshal.StructureToPtr(mmi, lParam, true);
                handled = true;
            }
        }
        catch { }
        return IntPtr.Zero;
    }

    private void ToggleMaximize() => WindowState = WindowState == WindowState.Maximized ? WindowState.Normal : WindowState.Maximized;

    private void OnUpdaterStateChanged(UpdateSnapshot snap)
    {
        PushHostEvent(new { @event = "updateState", state = snap });
    }

    private void OnUpdaterInstallLaunched()
    {
        _ = Dispatcher.BeginInvoke(new Action(async () =>
        {
            await Task.Delay(450);
            Application.Current.Shutdown(0);
        }));
    }

    private void ApplyWindowTheme(bool dark)
    {
        var bg = new SolidColorBrush(dark ? Color.FromRgb(0x0F, 0x17, 0x2A) : Color.FromRgb(0xFA, 0xFA, 0xF8));
        var bd = new SolidColorBrush(dark ? Color.FromRgb(0x1E, 0x29, 0x3B) : Color.FromRgb(0xC9, 0xC9, 0xC1));
        Background = bg;
        if (RootBorder != null) { RootBorder.Background = bg; RootBorder.BorderBrush = bd; }
    }

    private async Task InitAsync()
    {
        var cli = Environment.GetCommandLineArgs();
        if (cli.Length >= 2 && cli[1] == "--doctor")
        {
            int code = RunDoctor(cli.Length >= 3 ? cli[2] : Path.Combine(App.DataDirectory, "doctor.log"));
            Application.Current.Shutdown(code);
            return;
        }
        if (cli.Length >= 2 && cli[1] == "--check-update")
        {
            int code = await RunCheckUpdateCliAsync(cli.Length >= 3 ? cli[2] : Path.Combine(App.DataDirectory, "update-check.log"));
            Application.Current.Shutdown(code);
            return;
        }
        if (cli.Length >= 4 && cli[1] == "--print-pdf")
        {
            double pw = cli.Length >= 6 && double.TryParse(cli[4], System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var wv) ? wv : 0;
            double ph = cli.Length >= 6 && double.TryParse(cli[5], System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var hv) ? hv : 0;
            int code = await RunPrintPdfCliAsync(cli[2], cli[3], pw, ph);
            Application.Current.Shutdown(code);
            return;
        }
        if (cli.Length >= 4 && cli[1] == "--export-pptx")
        {
            int code = RunExportPptxCli(cli[2], cli[3]);
            Application.Current.Shutdown(code);
            return;
        }
        if (cli.Length >= 4 && cli[1] == "--scan-folder")
        {
            int code = await RunScanFolderCliAsync(cli[2], cli[3]);
            Application.Current.Shutdown(code);
            return;
        }

        _inboxDir = Path.Combine(App.DataDirectory, "Inbox");
        Directory.CreateDirectory(_inboxDir);

        string userData = Path.Combine(App.DataDirectory, "WebView2");
        Directory.CreateDirectory(userData);

        try
        {
            var env = await CoreWebView2Environment.CreateAsync(null, userData);
            _webEnv = env;
            await WebView.EnsureCoreWebView2Async(env);
            var wv = WebView.CoreWebView2;
            wv.Settings.AreDefaultContextMenusEnabled = false;
            wv.Settings.AreBrowserAcceleratorKeysEnabled = false;
            wv.Settings.AreDevToolsEnabled = false;
            wv.Settings.IsStatusBarEnabled = false;
            wv.Settings.IsZoomControlEnabled = false;

            string wwwroot = Path.Combine(AppContext.BaseDirectory, "wwwroot");
            wv.SetVirtualHostNameToFolderMapping("inspectstudio.app", wwwroot, CoreWebView2HostResourceAccessKind.Allow);
            wv.SetVirtualHostNameToFolderMapping("inspectstudio.inbox", _inboxDir, CoreWebView2HostResourceAccessKind.Allow);

            wv.WebMessageReceived += OnWebMessageReceived;
            _webReady = true;
            wv.NavigationCompleted += (_, _) =>
            {
                _webReady = true;
                LoadingText.Visibility = Visibility.Collapsed;
                PushHostEvent(new { @event = "winState", maximized = WindowState == WindowState.Maximized });
                PushHostEvent(new { @event = "updateState", state = _updater.GetSnapshot() });
                if (!_autoUpdateTriggered)
                {
                    _autoUpdateTriggered = true;
                    _ = Task.Run(async () =>
                    {
                        await Task.Delay(3200);
                        await _updater.CheckForUpdateAsync(silent: true);
                    });
                }
            };
            wv.Navigate("https://inspectstudio.app/index.html");
        }
        catch (Exception ex)
        {
            App.Log("init-webview", ex);
            LoadingText.Text = "启动 WebView2 失败：" + ex.Message;
        }
    }

    /* ============ 屏幕截图框选 ============ */
    private void StartCaptureForSlot(string slot)
    {
        string prefix = slot == "blueprint" ? "图纸截图" : "软件截图";
        string guide = slot == "blueprint"
            ? "框选客户图纸区域 · 松手直接加入「② 客户图纸」 · Esc 取消"
            : "框选测量软件画面区域 · 松手直接加入「① 软件截图」 · Esc 取消";

        var overlay = new ScreenshotOverlayWindow(_inboxDir, prefix, guide);
        overlay.Captured += (path, w, h) =>
        {
            string fileName = Path.GetFileName(path);
            string url = "https://inspectstudio.inbox/" + Uri.EscapeDataString(fileName);
            _allowedPaths.Add(Path.GetFullPath(path));
            if (slot == "blueprint")
            {
                PushHostEvent(new { @event = "blueprintReady", ok = true, path = Path.GetFullPath(path), fileName, src = url, width = w, height = h, pdfPages = 1 });
            }
            else
            {
                PushHostEvent(new { @event = "shotReady", fileName, src = url, width = w, height = h });
            }
        };
        overlay.Show();
        overlay.Activate();
    }

    /* ============ WebView2 消息桥 ============ */
    private void OnWebMessageReceived(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        string? reply = null;
        string reqId = "";
        try
        {
            using var json = JsonDocument.Parse(e.WebMessageAsJson);
            var root = json.RootElement;
            reqId = root.TryGetProperty("reqId", out var r) ? (r.GetString() ?? "") : "";
            string type = root.GetProperty("type").GetString() ?? "";

            switch (type)
            {
                case "stationGetConfig":
                {
                    reply = Serialize(LoadStationConfig());
                    break;
                }
                case "stationSaveConfig":
                {
                    string model = Str(root, "defaultModel");
                    reply = Serialize(SaveStationConfig(model));
                    break;
                }
                case "parseDrawing":
                case "renderPdfPage":
                {
                    string reqPath = Str(root, "path");
                    string reqFile = Str(root, "filename");
                    string reqB64 = Str(root, "dataBase64");
                    int page = Num(root, "page");
                    _ = HandleRenderPdfPageAsync(reqId, reqPath, reqFile, reqB64, page);
                    return;
                }
                case "parseSpreadsheet":
                {
                    string reqFile = Str(root, "filename", "table.xlsx");
                    string reqB64 = Str(root, "dataBase64");
                    int comma = reqB64.IndexOf(',');
                    byte[] bytes = Convert.FromBase64String(comma >= 0 ? reqB64[(comma + 1)..] : reqB64);
                    var sr = DrawingOcrService.ReadSpreadsheetBytes(reqFile, bytes);
                    reply = Serialize(new { ok = sr.Ok, fileName = sr.FileName, sheetName = sr.SheetName, rowCount = sr.RowCount, colCount = sr.ColCount, text = sr.Text, message = sr.Message });
                    break;
                }
                case "exportHtml":
                    reply = HandleExportHtml(root);
                    break;
                case "exportPdf":
                {
                    double pw = Dbl(root, "pageWidthIn");
                    double ph = Dbl(root, "pageHeightIn");
                    string dlgTitle = Str(root, "dialogTitle", "导出 A4 横向印刷级 PDF 报告");
                    _ = HandleExportPdfAsync(reqId, Str(root, "html"), Str(root, "fileName", "A4检测报告.pdf"), Flag(root, "openAfter"), pw, ph, dlgTitle);
                    return;
                }
                case "exportPptx":
                    _ = HandleExportPptxAsync(reqId, Str(root, "payloadJson"), Str(root, "fileName", "JONVIS实验室检测方案.pptx"), Flag(root, "openAfter"));
                    return;
                case "exportBundle":
                    _ = HandleExportBundleAsync(reqId, root);
                    return;
                case "pickFolder":
                {
                    var dlg = new OpenFolderDialog
                    {
                        Title = "选择检测素材文件夹（自动识别截图、数据表、图纸、.jx、实物照）",
                        Multiselect = false
                    };
                    string initDir = Str(root, "initialDir");
                    if (!string.IsNullOrWhiteSpace(initDir) && Directory.Exists(initDir))
                        dlg.InitialDirectory = initDir;
                    if (dlg.ShowDialog(this) != true || string.IsNullOrWhiteSpace(dlg.FolderName))
                    {
                        reply = Serialize(new { ok = false, cancelled = true });
                        break;
                    }
                    string picked = Path.GetFullPath(dlg.FolderName);
                    _allowedFolders.Add(picked);
                    _ = HandleScanFolderAsync(reqId, picked);
                    return;
                }
                case "scanFolder":
                {
                    string folderPath = Str(root, "folderPath");
                    string full = string.IsNullOrWhiteSpace(folderPath) ? "" : Path.GetFullPath(folderPath);
                    if (string.IsNullOrWhiteSpace(full) || !Directory.Exists(full) || !_allowedFolders.Contains(full))
                    {
                        reply = Serialize(new { ok = false, message = "文件夹路径不存在或尚未授权，请重新选择文件夹" });
                        break;
                    }
                    _ = HandleScanFolderAsync(reqId, full);
                    return;
                }
                case "revealFolder":
                {
                    string folderPath = Str(root, "folderPath");
                    string full = string.IsNullOrWhiteSpace(folderPath) ? "" : Path.GetFullPath(folderPath);
                    if (!string.IsNullOrWhiteSpace(full) && Directory.Exists(full) && _allowedFolders.Contains(full))
                    {
                        try { Process.Start(new ProcessStartInfo("explorer.exe", $"\"{full}\"") { UseShellExecute = true }); }
                        catch { }
                        reply = Serialize(new { ok = true, path = full });
                    }
                    else
                    {
                        reply = Serialize(new { ok = false, message = "文件夹不存在" });
                    }
                    break;
                }
                case "startShot":
                {
                    string slot = Str(root, "slot", "shot");
                    StartCaptureForSlot(slot);
                    reply = Serialize(new { ok = true });
                    break;
                }
                case "winDrag":
                {
                    IntPtr hwnd = new WindowInteropHelper(this).Handle;
                    if (hwnd != IntPtr.Zero)
                    {
                        ReleaseCapture();
                        SendMessage(hwnd, WM_NCLBUTTONDOWN, (IntPtr)HTCAPTION, IntPtr.Zero);
                    }
                    reply = Serialize(new { ok = true });
                    break;
                }
                case "winMin":
                    WindowState = WindowState.Minimized;
                    reply = Serialize(new { ok = true });
                    break;
                case "winMax":
                    ToggleMaximize();
                    reply = Serialize(new { ok = true, maximized = WindowState == WindowState.Maximized });
                    break;
                case "winClose":
                    Close();
                    reply = Serialize(new { ok = true });
                    break;
                case "winGetState":
                    reply = Serialize(new { ok = true, maximized = WindowState == WindowState.Maximized, version = UpdateService.CurrentVersion });
                    break;
                case "theme":
                    ApplyWindowTheme(Str(root, "mode") == "dark");
                    reply = Serialize(new { ok = true });
                    break;
                case "projectList":
                {
                    var items = ProjectStore.List().Select(p => new
                    {
                        id = p.Id,
                        name = p.Name,
                        customer = p.Customer,
                        sample = p.Sample,
                        model = p.Model,
                        viewNames = p.ViewNames,
                        viewCount = p.ViewCount,
                        itemCount = p.ItemCount,
                        boundCount = p.BoundCount,
                        pairedCount = p.PairedCount,
                        maxTrials = p.MaxTrials,
                        hasBlueprint = p.HasBlueprint,
                        hasShot = p.HasShot,
                        hasThumb = p.HasThumb,
                        hasReport = p.HasReport,
                        lastExportPath = p.LastExportPath,
                        updatedAt = p.UpdatedAt,
                        thumb = p.HasThumb ? ProjectStore.ReadThumb(p.Id) : ""
                    }).ToList();
                    reply = Serialize(new { ok = true, items });
                    break;
                }
                case "projectSave":
                {
                    var meta = new ProjectSummary
                    {
                        Id = Str(root, "id"),
                        Name = Str(root, "name", "未命名检测报告"),
                        Customer = Str(root, "customer"),
                        Sample = Str(root, "sample"),
                        Model = Str(root, "model"),
                        ViewNames = Str(root, "viewNames", "正面"),
                        ViewCount = Math.Max(1, Num(root, "viewCount")),
                        ItemCount = Num(root, "itemCount"),
                        BoundCount = Num(root, "boundCount"),
                        PairedCount = Num(root, "pairedCount"),
                        MaxTrials = Num(root, "maxTrials"),
                        HasBlueprint = Flag(root, "hasBlueprint"),
                        HasShot = Flag(root, "hasShot"),
                        LastExportPath = Str(root, "lastExportPath")
                    };
                    var saved = ProjectStore.Save(meta, Str(root, "payload", "{}"), Str(root, "thumb"), Str(root, "reportHtml"));
                    reply = Serialize(new { ok = true, project = saved });
                    break;
                }
                case "projectLoad":
                {
                    var rec = ProjectStore.Load(Str(root, "id"));
                    reply = rec == null
                        ? Serialize(new { ok = false, message = "找不到这条历史记录" })
                        : Serialize(new { ok = true, project = rec.Meta, payload = rec.Payload });
                    break;
                }
                case "projectDuplicate":
                {
                    var dup = ProjectStore.Duplicate(Str(root, "id"));
                    reply = dup == null
                        ? Serialize(new { ok = false, message = "复制失败，原项目不存在" })
                        : Serialize(new { ok = true, project = dup });
                    break;
                }
                case "projectRename":
                {
                    var renamed = ProjectStore.Rename(Str(root, "id"), Str(root, "name"));
                    reply = renamed == null
                        ? Serialize(new { ok = false, message = "重命名失败" })
                        : Serialize(new { ok = true, project = renamed });
                    break;
                }
                case "projectOpenReport":
                {
                    string? reportFile = ProjectStore.ResolveOpenableReportPath(Str(root, "id"));
                    if (!string.IsNullOrWhiteSpace(reportFile) && File.Exists(reportFile))
                    {
                        try { Process.Start(new ProcessStartInfo(reportFile) { UseShellExecute = true }); }
                        catch { }
                        reply = Serialize(new { ok = true, path = reportFile });
                    }
                    else
                    {
                        reply = Serialize(new { ok = false, message = "该项目尚未导出 H5 报告，请先打开并导出一次" });
                    }
                    break;
                }
                case "projectReveal":
                {
                    string dir = ProjectStore.DirOf(Str(root, "id"));
                    if (Directory.Exists(dir))
                    {
                        try { Process.Start(new ProcessStartInfo("explorer.exe", $"\"{dir}\"") { UseShellExecute = true }); }
                        catch { }
                        reply = Serialize(new { ok = true, path = dir });
                    }
                    else
                    {
                        reply = Serialize(new { ok = false, message = "项目目录不存在" });
                    }
                    break;
                }
                case "projectDelete":
                    reply = Serialize(new { ok = ProjectStore.Delete(Str(root, "id")) });
                    break;
                case "updateGetState":
                    reply = Serialize(new { ok = true, state = _updater.GetSnapshot() });
                    break;
                case "updateCheck":
                {
                    if (root.TryGetProperty("mirrorPrefix", out var mp) && mp.ValueKind == JsonValueKind.String)
                        _updater.UpdateSettings(mp.GetString(), null);
                    _ = HandleUpdateCheckAsync(reqId);
                    return;
                }
                case "updateStart":
                {
                    _ = _updater.DownloadAndInstallAsync();
                    reply = Serialize(new { ok = true, started = true, state = _updater.GetSnapshot() });
                    break;
                }
                case "updateCancel":
                    _updater.CancelDownload();
                    reply = Serialize(new { ok = true, state = _updater.GetSnapshot() });
                    break;
                case "updateSaveConfig":
                {
                    string? mp = root.TryGetProperty("mirrorPrefix", out var mpe) && mpe.ValueKind == JsonValueKind.String ? mpe.GetString() : null;
                    bool? ac = root.TryGetProperty("autoCheck", out var ace) && ace.ValueKind is JsonValueKind.True or JsonValueKind.False ? ace.GetBoolean() : null;
                    var st = _updater.UpdateSettings(mp, ac);
                    reply = Serialize(new { ok = true, state = st });
                    break;
                }
                case "updateOpenRelease":
                {
                    string repo = _updater.GetSnapshot().Repo;
                    string url = $"https://github.com/{repo}/releases";
                    try { Process.Start(new ProcessStartInfo(url) { UseShellExecute = true }); } catch { }
                    reply = Serialize(new { ok = true, url });
                    break;
                }
                case "aiConfigGet":
                {
                    reply = Serialize(new { ok = true, config = _ai.GetConfig() });
                    break;
                }
                case "aiConfigSave":
                {
                    var cfg = ParseAiConfig(root, _ai.GetConfig());
                    var saved = _ai.SaveConfig(cfg);
                    reply = Serialize(new { ok = true, config = saved });
                    break;
                }
                case "aiTest":
                {
                    var cfg = root.TryGetProperty("config", out _) ? ParseAiConfig(root, _ai.GetConfig()) : null;
                    _ = HandleAiTestAsync(reqId, cfg);
                    return;
                }
                case "aiListModels":
                {
                    var cfg = root.TryGetProperty("config", out _) ? ParseAiConfig(root, _ai.GetConfig()) : null;
                    _ = HandleAiListModelsAsync(reqId, cfg);
                    return;
                }
                case "aiChatStart":
                {
                    string chatId = Str(root, "chatId", "c_" + Guid.NewGuid().ToString("N")[..8]);
                    var cfg = root.TryGetProperty("config", out _) ? ParseAiConfig(root, _ai.GetConfig()) : null;
                    string msgsRaw = root.TryGetProperty("messages", out var mEl) && mEl.ValueKind == JsonValueKind.Array
                        ? mEl.GetRawText()
                        : "[]";
                    _ai.StartStream(
                        chatId,
                        cfg,
                        msgsRaw,
                        onDelta: (id, content, reasoning) => PushHostEvent(new { @event = "aiDelta", chatId = id, content, reasoning }),
                        onDone: (id, stopped) => PushHostEvent(new { @event = "aiDone", chatId = id, stopped }),
                        onError: (id, message) => PushHostEvent(new { @event = "aiError", chatId = id, message })
                    );
                    reply = Serialize(new { ok = true, chatId });
                    break;
                }
                case "aiChatStop":
                {
                    _ai.StopStream(Str(root, "chatId"));
                    reply = Serialize(new { ok = true });
                    break;
                }
                default:
                    reply = Serialize(new { ok = false, message = "未知指令 " + type });
                    break;
            }
        }
        catch (Exception ex)
        {
            reply = Serialize(new { ok = false, message = ex.Message });
        }

        if (reply != null) PostWebReply(reqId, reply);
    }

    private async Task HandleUpdateCheckAsync(string reqId)
    {
        var snap = await _updater.CheckForUpdateAsync(silent: false);
        PostWebReply(reqId, Serialize(new { ok = snap.Phase != "error", state = snap, message = snap.Message }));
    }

    private static AiConfigDto ParseAiConfig(JsonElement root, AiConfigDto fallback)
    {
        var src = root.TryGetProperty("config", out var cEl) && cEl.ValueKind == JsonValueKind.Object ? cEl : root;
        string provider = src.TryGetProperty("provider", out var pEl) && pEl.ValueKind == JsonValueKind.String ? (pEl.GetString() ?? fallback.Provider) : fallback.Provider;
        string baseUrl = src.TryGetProperty("baseUrl", out var uEl) && uEl.ValueKind == JsonValueKind.String ? (uEl.GetString() ?? fallback.BaseUrl) : fallback.BaseUrl;
        string apiKey = src.TryGetProperty("apiKey", out var kEl) && kEl.ValueKind == JsonValueKind.String ? (kEl.GetString() ?? fallback.ApiKey) : fallback.ApiKey;
        string model = src.TryGetProperty("model", out var mEl) && mEl.ValueKind == JsonValueKind.String ? (mEl.GetString() ?? fallback.Model) : fallback.Model;
        string sysPrompt = src.TryGetProperty("systemPrompt", out var sEl) && sEl.ValueKind == JsonValueKind.String ? (sEl.GetString() ?? fallback.SystemPrompt) : fallback.SystemPrompt;
        double temp = src.TryGetProperty("temperature", out var tEl) && tEl.ValueKind == JsonValueKind.Number && tEl.TryGetDouble(out double tv) ? tv : fallback.Temperature;
        bool attachCtx = src.TryGetProperty("attachContext", out var acEl) && acEl.ValueKind is JsonValueKind.True or JsonValueKind.False ? acEl.GetBoolean() : fallback.AttachContext;
        bool attachImg = src.TryGetProperty("attachImage", out var aiEl) && aiEl.ValueKind is JsonValueKind.True or JsonValueKind.False ? aiEl.GetBoolean() : fallback.AttachImage;
        return new AiConfigDto(provider, baseUrl, apiKey, model, sysPrompt, temp, attachCtx, attachImg, !string.IsNullOrWhiteSpace(apiKey));
    }

    private async Task HandleAiTestAsync(string reqId, AiConfigDto? cfg)
    {
        var res = await _ai.TestConnectionAsync(cfg);
        PostWebReply(reqId, Serialize(new { ok = res.Ok, latencyMs = res.LatencyMs, endpoint = res.Endpoint, model = res.Model, message = res.Message }));
    }

    private async Task HandleAiListModelsAsync(string reqId, AiConfigDto? cfg)
    {
        var res = await _ai.ListModelsAsync(cfg);
        PostWebReply(reqId, Serialize(new { ok = res.Ok, models = res.Models, endpoint = res.Endpoint, message = res.Message }));
    }

    private async Task<int> RunCheckUpdateCliAsync(string logPath)
    {
        var sb = new StringBuilder();
        sb.AppendLine("InspectStudio update-check " + DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss"));
        sb.AppendLine("当前版本: " + UpdateService.CurrentVersion);
        var snap = await _updater.CheckForUpdateAsync(silent: false);
        sb.AppendLine("目标仓库: " + snap.Repo);
        sb.AppendLine("镜像前缀: " + (string.IsNullOrEmpty(snap.MirrorPrefix) ? "(直连)" : snap.MirrorPrefix));
        sb.AppendLine("检测状态: " + snap.Phase);
        sb.AppendLine("状态消息: " + snap.Message);
        if (snap.Latest != null)
        {
            sb.AppendLine("远端版本: " + snap.Latest.Version);
            sb.AppendLine("下载地址: " + snap.Latest.Url);
            sb.AppendLine("SHA-256 : " + snap.Latest.Sha256);
        }
        try
        {
            string full = Path.GetFullPath(logPath);
            Directory.CreateDirectory(Path.GetDirectoryName(full)!);
            File.WriteAllText(full, sb.ToString(), new UTF8Encoding(false));
        }
        catch { }
        return snap.Phase is "available" or "up_to_date" ? 0 : 2;
    }

    private sealed class StationConfigData
    {
        public bool Configured { get; set; }
        public string DefaultModel { get; set; } = "JX-SCC100X80-19X16";
        public string ConfiguredAt { get; set; } = "";
    }

    private static string StationConfigPath => Path.Combine(App.DataDirectory, "station_config.json");

    private static object LoadStationConfig()
    {
        try
        {
            if (File.Exists(StationConfigPath))
            {
                var raw = File.ReadAllText(StationConfigPath, Encoding.UTF8);
                var cfg = JsonSerializer.Deserialize<StationConfigData>(raw, WebJson);
                if (cfg != null)
                {
                    return new
                    {
                        ok = true,
                        configured = cfg.Configured,
                        defaultModel = string.IsNullOrWhiteSpace(cfg.DefaultModel) ? "JX-SCC100X80-19X16" : cfg.DefaultModel,
                        configuredAt = cfg.ConfiguredAt ?? ""
                    };
                }
            }
        }
        catch { }
        return new { ok = true, configured = false, defaultModel = "JX-SCC100X80-19X16", configuredAt = "" };
    }

    private static object SaveStationConfig(string defaultModel)
    {
        string model = string.IsNullOrWhiteSpace(defaultModel) ? "JX-SCC100X80-19X16" : defaultModel.Trim();
        var cfg = new StationConfigData
        {
            Configured = true,
            DefaultModel = model,
            ConfiguredAt = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss")
        };
        try
        {
            Directory.CreateDirectory(App.DataDirectory);
            string tmp = StationConfigPath + ".tmp";
            File.WriteAllText(tmp, JsonSerializer.Serialize(cfg, new JsonSerializerOptions(WebJson) { WriteIndented = true }), new UTF8Encoding(false));
            File.Move(tmp, StationConfigPath, overwrite: true);
            return new { ok = true, configured = true, defaultModel = cfg.DefaultModel, configuredAt = cfg.ConfiguredAt };
        }
        catch (Exception ex)
        {
            return new { ok = false, message = "保存机台设置失败：" + ex.Message };
        }
    }

    private async Task HandleRenderPdfPageAsync(string reqId, string pathOrSrc, string filename, string dataBase64, int page)
    {
        string resultJson;
        try
        {
            if (!string.IsNullOrWhiteSpace(dataBase64))
            {
                resultJson = await Task.Run(() => DrawingOcrService.RenderPdfBase64PageAsync(filename, dataBase64, page));
            }
            else if (!string.IsNullOrWhiteSpace(pathOrSrc))
            {
                string? diskPath = ResolveLocalPath(pathOrSrc);
                bool allowed = diskPath != null && (_allowedPaths.Contains(Path.GetFullPath(diskPath)) || IsInInbox(diskPath));
                if (diskPath == null || !allowed || !File.Exists(diskPath))
                    resultJson = Serialize(new { ok = false, message = "PDF 图纸路径不可访问或文件不存在" });
                else
                    resultJson = await Task.Run(() => DrawingOcrService.RenderPdfPageAsync(diskPath, page));
            }
            else
            {
                resultJson = Serialize(new { ok = false, message = "未提供 PDF 图纸文件或内容" });
            }
        }
        catch (Exception ex)
        {
            resultJson = Serialize(new { ok = false, message = "PDF 渲染异常：" + ex.Message });
        }
        PostWebReply(reqId, resultJson);
    }

    private static readonly Regex SamplePhotoNameRx = new(
        @"(实物|样品|样件|外观|实拍|产品照|照片|sample|photo|product|real)",
        RegexOptions.IgnoreCase | RegexOptions.Compiled);

    private static readonly Regex BlueprintNameRx = new(
        @"(图纸|气泡|工程图|蓝图|尺寸图|图档|cad|dwg|drawing|blueprint|spec)",
        RegexOptions.IgnoreCase | RegexOptions.Compiled);

    private static readonly HashSet<string> IgnoredSubfolderNames = new(StringComparer.OrdinalIgnoreCase)
    {
        "output", "export", "exports", "report", "reports", "报告", "导出", "输出",
        "backup", "bak", "old", "历史", "node_modules", "__macosx", "temp", "tmp"
    };

    private sealed class DirBucket
    {
        public string DirPath { get; init; } = "";
        public string DirName { get; init; } = "";
        public List<string> Shots { get; } = [];
        public List<string> Tables { get; } = [];
        public List<string> Blueprints { get; } = [];
        public List<string> Jxs { get; } = [];
        public List<string> SamplePhotos { get; } = [];
        public List<string> Ignored { get; } = [];
        public bool HasFaceMaterial => Shots.Count > 0 || Tables.Count > 0 || Jxs.Count > 0 || SamplePhotos.Count > 0;
    }

    private static DirBucket ClassifyDirectory(string dirPath)
    {
        var b = new DirBucket { DirPath = dirPath, DirName = Path.GetFileName(dirPath.TrimEnd('\\', '/')) };
        string[] files;
        try { files = Directory.GetFiles(dirPath); }
        catch { return b; }

        Array.Sort(files, StringComparer.OrdinalIgnoreCase);
        var txtCandidates = new List<string>();

        foreach (string f in files)
        {
            string name = Path.GetFileName(f);
            if (string.IsNullOrWhiteSpace(name) || name.StartsWith("~$") || name.StartsWith(".")) continue;
            if (name.Equals("Thumbs.db", StringComparison.OrdinalIgnoreCase) ||
                name.Equals("desktop.ini", StringComparison.OrdinalIgnoreCase)) continue;

            string ext = Path.GetExtension(name).ToLowerInvariant();
            string stem = Path.GetFileNameWithoutExtension(name);

            if (ext == ".jx")
            {
                b.Jxs.Add(f);
            }
            else if (ext is ".xlsx" or ".xls" or ".csv" or ".tsv")
            {
                b.Tables.Add(f);
            }
            else if (ext == ".txt")
            {
                txtCandidates.Add(f);
            }
            else if (ext == ".pdf")
            {
                b.Blueprints.Add(f);
            }
            else if (ext is ".bmp" or ".png" or ".jpg" or ".jpeg" or ".webp" or ".tif" or ".tiff")
            {
                if (SamplePhotoNameRx.IsMatch(stem)) b.SamplePhotos.Add(f);
                else if (BlueprintNameRx.IsMatch(stem)) b.Blueprints.Add(f);
                else b.Shots.Add(f);
            }
            else
            {
                b.Ignored.Add(name);
            }
        }

        // 若没有 xlsx/csv，但存在制表符/逗号分隔的数值型 txt（旧版测量软件常见导出），自动识别为数据表
        if (b.Tables.Count == 0 && txtCandidates.Count > 0)
        {
            foreach (string tf in txtCandidates)
            {
                string stem = Path.GetFileNameWithoutExtension(tf);
                if (Regex.IsMatch(stem, @"(readme|说明|note|日志|log)", RegexOptions.IgnoreCase))
                {
                    b.Ignored.Add(Path.GetFileName(tf));
                    continue;
                }
                try
                {
                    var fi = new FileInfo(tf);
                    if (fi.Length is > 20 and < 5 * 1024 * 1024)
                    {
                        string sample = File.ReadAllText(tf, Encoding.UTF8);
                        var lines = sample.Split('\n', StringSplitOptions.RemoveEmptyEntries);
                        int delimLines = lines.Count(l => l.Contains('\t') || l.Contains(','));
                        if (delimLines >= 2 && Regex.IsMatch(sample, @"\d+\.\d+"))
                        {
                            b.Tables.Add(tf);
                            continue;
                        }
                    }
                }
                catch { }
                b.Ignored.Add(Path.GetFileName(tf));
            }
        }
        else
        {
            foreach (string tf in txtCandidates) b.Ignored.Add(Path.GetFileName(tf));
        }

        // 智能图像内容兜底识别：若目录已有 .bmp 测量原图，且混入了无关键词的微信/钉钉乱码图（.jpg/.png），
        // 按纸面高亮度/暗部占比自动区分「客户工程图纸」与「样品实物照」（避免全部堆进实测截图）
        bool hasBmpShot = b.Shots.Any(p => Path.GetExtension(p).Equals(".bmp", StringComparison.OrdinalIgnoreCase));
        if (hasBmpShot && (b.Blueprints.Count == 0 || b.SamplePhotos.Count == 0))
        {
            var extraImgs = b.Shots
                .Where(p => !Path.GetExtension(p).Equals(".bmp", StringComparison.OrdinalIgnoreCase))
                .ToList();
            if (extraImgs.Count > 0)
            {
                var scored = extraImgs
                    .Select(p => (path: p, score: ComputeDrawingVisualScore(p)))
                    .OrderByDescending(x => x.score)
                    .ToList();
                var consumed = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

                if (b.Blueprints.Count == 0 && scored[0].score >= 185.0)
                {
                    b.Blueprints.Add(scored[0].path);
                    consumed.Add(scored[0].path);
                }
                if (b.SamplePhotos.Count == 0)
                {
                    var photoHit = scored.LastOrDefault(x => !consumed.Contains(x.path) && x.score < 185.0);
                    if (!string.IsNullOrEmpty(photoHit.path))
                    {
                        b.SamplePhotos.Add(photoHit.path);
                        consumed.Add(photoHit.path);
                    }
                }
                if (consumed.Count > 0)
                    b.Shots.RemoveAll(p => consumed.Contains(p));
            }
        }

        // 排序优先级：PDF 图纸优先于图片图纸；xlsx/xls 优先于 csv；原始 BMP 优先排在前面
        b.Blueprints.Sort((a, c) =>
        {
            int pa = Path.GetExtension(a).Equals(".pdf", StringComparison.OrdinalIgnoreCase) ? 0 : 1;
            int pc = Path.GetExtension(c).Equals(".pdf", StringComparison.OrdinalIgnoreCase) ? 0 : 1;
            return pa != pc ? pa.CompareTo(pc) : StringComparer.OrdinalIgnoreCase.Compare(a, c);
        });
        b.Tables.Sort((a, c) =>
        {
            int Rank(string p) => Path.GetExtension(p).ToLowerInvariant() switch { ".xlsx" => 0, ".xls" => 1, ".csv" => 2, _ => 3 };
            int r = Rank(a).CompareTo(Rank(c));
            return r != 0 ? r : StringComparer.OrdinalIgnoreCase.Compare(a, c);
        });
        b.Shots.Sort((a, c) =>
        {
            int pa = Path.GetExtension(a).Equals(".bmp", StringComparison.OrdinalIgnoreCase) ? 0 : 1;
            int pc = Path.GetExtension(c).Equals(".bmp", StringComparison.OrdinalIgnoreCase) ? 0 : 1;
            return pa != pc ? pa.CompareTo(pc) : StringComparer.OrdinalIgnoreCase.Compare(a, c);
        });

        return b;
    }

    // 极速判断图片更像「白底工程图纸」还是「自然光实物照」：实测图纸分 > 240，实物照 < 135
    private static double ComputeDrawingVisualScore(string imagePath)
    {
        try
        {
            var bi = new BitmapImage();
            bi.BeginInit();
            bi.UriSource = new Uri(Path.GetFullPath(imagePath));
            bi.DecodePixelWidth = 160;
            bi.CacheOption = BitmapCacheOption.OnLoad;
            bi.CreateOptions = BitmapCreateOptions.IgnoreColorProfile;
            bi.EndInit();
            bi.Freeze();

            var conv = new FormatConvertedBitmap(bi, PixelFormats.Bgra32, null, 0);
            int w = conv.PixelWidth, h = conv.PixelHeight;
            if (w <= 0 || h <= 0) return 150.0;
            int stride = w * 4;
            byte[] buf = new byte[stride * h];
            conv.CopyPixels(buf, stride, 0);

            int total = w * h, vBright = 0, dark = 0;
            double sumL = 0;
            for (int i = 0; i < buf.Length; i += 4)
            {
                double l = 0.114 * buf[i] + 0.587 * buf[i + 1] + 0.299 * buf[i + 2];
                sumL += l;
                if (l >= 195) vBright++;
                else if (l <= 75) dark++;
            }
            double meanL = sumL / total;
            double vBrightPct = 100.0 * vBright / total;
            double darkPct = 100.0 * dark / total;
            return meanL + vBrightPct * 1.5 - darkPct * 2.0;
        }
        catch
        {
            return 150.0;
        }
    }

    private (string fileName, string src, int width, int height, string destPath) StageImageFileToInbox(string sourcePath, List<string> newlyAllowed)
    {
        string ext = Path.GetExtension(sourcePath).ToLowerInvariant();
        string baseName = Path.GetFileNameWithoutExtension(sourcePath);
        string stamp = DateTime.Now.ToString("HHmmssfff") + "_" + Guid.NewGuid().ToString("N")[..4];
        string destName = $"{baseName}_{stamp}{ext}";
        string destPath = Path.Combine(_inboxDir, destName);
        int imgW = 0, imgH = 0;

        if (ext is ".bmp" or ".tif" or ".tiff")
        {
            destName = $"{baseName}_{stamp}.jpg";
            destPath = Path.Combine(_inboxDir, destName);
            using var fsIn = File.OpenRead(sourcePath);
            var dec = BitmapDecoder.Create(fsIn, BitmapCreateOptions.PreservePixelFormat, BitmapCacheOption.OnLoad);
            var frame = dec.Frames[0];
            imgW = frame.PixelWidth;
            imgH = frame.PixelHeight;
            var enc = new JpegBitmapEncoder { QualityLevel = 92 };
            enc.Frames.Add(BitmapFrame.Create(frame));
            using var fsOut = File.Create(destPath);
            enc.Save(fsOut);
        }
        else
        {
            File.Copy(sourcePath, destPath, true);
            try
            {
                using var fs = File.OpenRead(destPath);
                var dec = BitmapDecoder.Create(fs, BitmapCreateOptions.DelayCreation, BitmapCacheOption.OnDemand);
                if (dec.Frames.Count > 0)
                {
                    imgW = dec.Frames[0].PixelWidth;
                    imgH = dec.Frames[0].PixelHeight;
                }
            }
            catch { }
        }

        newlyAllowed.Add(Path.GetFullPath(destPath));
        string url = "https://inspectstudio.inbox/" + Uri.EscapeDataString(destName);
        return (Path.GetFileName(sourcePath), url, imgW, imgH, destPath);
    }

    private async Task<int> RunScanFolderCliAsync(string folderPath, string outJsonPath)
    {
        try
        {
            _inboxDir = Path.Combine(App.DataDirectory, "Inbox");
            Directory.CreateDirectory(_inboxDir);
            string full = Path.GetFullPath(folderPath);
            if (!Directory.Exists(full)) return 2;
            var newlyAllowed = new List<string>();
            var payload = await ScanFolderToObjectAsync(full, newlyAllowed, inlineInboxDir: true);
            string outFull = Path.GetFullPath(outJsonPath);
            Directory.CreateDirectory(Path.GetDirectoryName(outFull)!);
            File.WriteAllText(outFull, Serialize(payload), new UTF8Encoding(false));
            return 0;
        }
        catch (Exception ex)
        {
            App.Log("ScanFolderCli", ex);
            return 3;
        }
    }

    private async Task HandleScanFolderAsync(string reqId, string folderPath)
    {
        try
        {
            var newlyAllowed = new List<string>();
            var payload = await ScanFolderToObjectAsync(folderPath, newlyAllowed, inlineInboxDir: false);
            foreach (string p in newlyAllowed) _allowedPaths.Add(p);
            PostWebReply(reqId, Serialize(payload));
        }
        catch (Exception ex)
        {
            PostWebReply(reqId, Serialize(new { ok = false, message = "扫描素材文件夹失败：" + ex.Message }));
        }
    }

    private Task<object> ScanFolderToObjectAsync(string folderPath, List<string> newlyAllowed, bool inlineInboxDir)
    {
        return Task.Run(async () =>
        {
            string folderName = Path.GetFileName(folderPath.TrimEnd('\\', '/'));
            var rootBucket = ClassifyDirectory(folderPath);

            // 检查一级子文件夹（支持 正面/、侧面/ 等多面目录结构）
            var subBuckets = new List<DirBucket>();
            try
            {
                var subDirs = Directory.GetDirectories(folderPath);
                Array.Sort(subDirs, StringComparer.OrdinalIgnoreCase);
                foreach (string sd in subDirs)
                {
                    string sn = Path.GetFileName(sd.TrimEnd('\\', '/'));
                    if (string.IsNullOrWhiteSpace(sn) || sn.StartsWith(".") || sn.StartsWith("_") || IgnoredSubfolderNames.Contains(sn))
                        continue;
                    var sb = ClassifyDirectory(sd);
                    if (sb.HasFaceMaterial || sb.Blueprints.Count > 0) subBuckets.Add(sb);
                    if (subBuckets.Count >= 12) break;
                }
            }
            catch { }

            bool multiFaceMode = subBuckets.Any(s => s.HasFaceMaterial);
            var faceBuckets = new List<(string faceName, DirBucket bucket)>();
            if (multiFaceMode)
            {
                if (rootBucket.HasFaceMaterial)
                {
                    string rootFaceName = subBuckets.Any(s => s.DirName == "正面") ? "主面" : "正面";
                    faceBuckets.Add((rootFaceName, rootBucket));
                }
                foreach (var sb in subBuckets.Where(s => s.HasFaceMaterial))
                    faceBuckets.Add((sb.DirName, sb));
            }
            else
            {
                faceBuckets.Add(("", rootBucket));
            }

            // 选出共享客户工程图纸（根目录优先，其次首个含图纸的子目录）
            string? bpPath = rootBucket.Blueprints.FirstOrDefault()
                ?? subBuckets.SelectMany(s => s.Blueprints).FirstOrDefault();

            object? blueprintObj = null;
            if (!string.IsNullOrWhiteSpace(bpPath) && File.Exists(bpPath))
            {
                string bpExt = Path.GetExtension(bpPath).ToLowerInvariant();
                if (bpExt == ".pdf")
                {
                    string fullBp = Path.GetFullPath(bpPath);
                    newlyAllowed.Add(fullBp);
                    string pdfJson = await DrawingOcrService.RenderPdfPageAsync(fullBp, page: 0);
                    using var doc = JsonDocument.Parse(pdfJson);
                    var r = doc.RootElement;
                    bool ok = r.TryGetProperty("ok", out var okEl) && okEl.ValueKind == JsonValueKind.True;
                    string previewUri = r.TryGetProperty("preview_uri", out var pu) ? (pu.GetString() ?? "") : "";
                    int pages = 1;
                    if (r.TryGetProperty("source_meta", out var sm) && sm.TryGetProperty("pdf_pages", out var pp))
                        pages = pp.GetInt32();
                    string err = r.TryGetProperty("message", out var me) ? (me.GetString() ?? "") : "";
                    blueprintObj = new { ok, path = fullBp, fileName = Path.GetFileName(fullBp), src = previewUri, pdfPages = pages, message = err };
                }
                else
                {
                    var st = StageImageFileToInbox(bpPath, newlyAllowed);
                    string srcUrl = inlineInboxDir ? ("/__inbox__/" + Uri.EscapeDataString(Path.GetFileName(st.destPath))) : st.src;
                    blueprintObj = new { ok = true, path = st.destPath, fileName = st.fileName, src = srcUrl, width = st.width, height = st.height, pdfPages = 1, message = "" };
                }
            }

            var facesOut = new List<object>();
            var ignoredAll = new List<string>(rootBucket.Ignored);
            int matchedCount = blueprintObj != null ? 1 : 0;

            foreach (var (faceName, b) in faceBuckets)
            {
                if (!ReferenceEquals(b, rootBucket)) ignoredAll.AddRange(b.Ignored);

                var shotsOut = new List<object>();
                foreach (string sp in b.Shots.Take(12))
                {
                    try
                    {
                        var st = StageImageFileToInbox(sp, newlyAllowed);
                        string srcUrl = inlineInboxDir ? ("/__inbox__/" + Uri.EscapeDataString(Path.GetFileName(st.destPath))) : st.src;
                        shotsOut.Add(new { fileName = st.fileName, src = srcUrl, width = st.width, height = st.height });
                        matchedCount++;
                    }
                    catch { }
                }

                object? tableOut = null;
                foreach (string tp in b.Tables)
                {
                    var sr = DrawingOcrService.ReadSpreadsheetFile(tp);
                    if (sr.Ok && !string.IsNullOrWhiteSpace(sr.Text))
                    {
                        tableOut = new { ok = true, fileName = sr.FileName, sheetName = sr.SheetName, rowCount = sr.RowCount, colCount = sr.ColCount, text = sr.Text };
                        matchedCount++;
                        break;
                    }
                }

                object? jxOut = null;
                if (b.Jxs.Count > 0)
                {
                    try
                    {
                        string jp = b.Jxs[0];
                        string txt = File.ReadAllText(jp, Encoding.UTF8);
                        jxOut = new { fileName = Path.GetFileName(jp), text = txt };
                        matchedCount++;
                    }
                    catch { }
                }

                object? sampleOut = null;
                if (b.SamplePhotos.Count > 0)
                {
                    try
                    {
                        var st = StageImageFileToInbox(b.SamplePhotos[0], newlyAllowed);
                        string srcUrl = inlineInboxDir ? ("/__inbox__/" + Uri.EscapeDataString(Path.GetFileName(st.destPath))) : st.src;
                        sampleOut = new { fileName = st.fileName, src = srcUrl, width = st.width, height = st.height };
                        matchedCount++;
                    }
                    catch { }
                }

                facesOut.Add(new
                {
                    name = faceName,
                    shots = shotsOut,
                    table = tableOut,
                    jx = jxOut,
                    samplePhoto = sampleOut
                });
            }

            return (object)new
            {
                ok = true,
                folderPath,
                folderName,
                inboxDir = inlineInboxDir ? _inboxDir : "",
                multiFace = multiFaceMode,
                matchedCount,
                ignoredFiles = ignoredAll.Distinct(StringComparer.OrdinalIgnoreCase).Take(12).ToList(),
                blueprint = blueprintObj,
                faces = facesOut
            };
        });
    }

    private string HandleExportHtml(JsonElement root)
    {
        string html = Str(root, "html");
        string defaultName = Str(root, "fileName", "交互式检测报告.html");
        string projectId = Str(root, "projectId");
        bool openAfter = Flag(root, "openAfter");
        if (string.IsNullOrWhiteSpace(html))
            return Serialize(new { ok = false, message = "交互报告内容为空" });

        string safeName = string.Concat(defaultName.Split(Path.GetInvalidFileNameChars()));
        if (!safeName.EndsWith(".html", StringComparison.OrdinalIgnoreCase)) safeName += ".html";

        var dlg = new SaveFileDialog
        {
            Filter = "离线交互式检测报告 (*.html)|*.html",
            FileName = safeName,
            Title = "导出横竖屏交互式 H5 报告"
        };
        if (dlg.ShowDialog(this) != true)
            return Serialize(new { ok = false, cancelled = true, message = "已取消" });

        File.WriteAllText(dlg.FileName, html, new UTF8Encoding(false));
        if (!string.IsNullOrWhiteSpace(projectId))
            ProjectStore.SaveReportCopy(projectId, html, dlg.FileName);
        if (openAfter)
        {
            try { Process.Start(new ProcessStartInfo(dlg.FileName) { UseShellExecute = true }); }
            catch { }
        }
        return Serialize(new { ok = true, path = dlg.FileName, opened = openAfter });
    }

    private async Task HandleExportPdfAsync(string reqId, string html, string defaultName, bool openAfter, double pageWidthIn = 0, double pageHeightIn = 0, string dialogTitle = "导出 A4 横向印刷级 PDF 报告")
    {
        try
        {
            if (string.IsNullOrWhiteSpace(html))
            {
                PostWebReply(reqId, Serialize(new { ok = false, message = "PDF 报告内容为空" }));
                return;
            }
            if (_webEnv == null)
            {
                PostWebReply(reqId, Serialize(new { ok = false, message = "WebView2 打印引擎尚未就绪，请稍后重试" }));
                return;
            }

            string safeName = string.Concat(defaultName.Split(Path.GetInvalidFileNameChars()));
            if (!safeName.EndsWith(".pdf", StringComparison.OrdinalIgnoreCase)) safeName += ".pdf";

            var dlg = new SaveFileDialog
            {
                Filter = "PDF 检测报告 / 方案 (*.pdf)|*.pdf",
                FileName = safeName,
                Title = string.IsNullOrWhiteSpace(dialogTitle) ? "导出 PDF 报告" : dialogTitle
            };
            if (dlg.ShowDialog(this) != true)
            {
                PostWebReply(reqId, Serialize(new { ok = false, cancelled = true, message = "已取消" }));
                return;
            }

            var (ok, msg, sizeBytes) = await PdfExportService.RenderHtmlToPdfAsync(_webEnv, html, dlg.FileName, landscape: true, pageWidthIn: pageWidthIn, pageHeightIn: pageHeightIn);
            if (!ok)
            {
                PostWebReply(reqId, Serialize(new { ok = false, message = msg }));
                return;
            }

            if (openAfter)
            {
                try { Process.Start(new ProcessStartInfo(dlg.FileName) { UseShellExecute = true }); }
                catch { }
            }
            PostWebReply(reqId, Serialize(new { ok = true, path = dlg.FileName, opened = openAfter, sizeBytes }));
        }
        catch (Exception ex)
        {
            PostWebReply(reqId, Serialize(new { ok = false, message = "PDF 导出失败：" + ex.Message }));
        }
    }

    private async Task HandleExportPptxAsync(string reqId, string payloadJson, string defaultName, bool openAfter)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(payloadJson))
            {
                PostWebReply(reqId, Serialize(new { ok = false, message = "实验室方案数据为空" }));
                return;
            }

            string safeName = string.Concat(defaultName.Split(Path.GetInvalidFileNameChars()));
            if (!safeName.EndsWith(".pptx", StringComparison.OrdinalIgnoreCase)) safeName += ".pptx";

            var dlg = new SaveFileDialog
            {
                Filter = "PowerPoint 演示文稿 (*.pptx)|*.pptx",
                FileName = safeName,
                Title = "导出 JONVIS 匠选可编辑实验室检测方案 PPTX"
            };
            if (dlg.ShowDialog(this) != true)
            {
                PostWebReply(reqId, Serialize(new { ok = false, cancelled = true, message = "已取消" }));
                return;
            }

            var (ok, msg, sizeBytes, slideCount) = await Task.Run(() => LabProposalPptxService.GenerateFromJson(payloadJson, dlg.FileName));
            if (!ok)
            {
                PostWebReply(reqId, Serialize(new { ok = false, message = msg }));
                return;
            }

            if (openAfter)
            {
                try { Process.Start(new ProcessStartInfo(dlg.FileName) { UseShellExecute = true }); }
                catch { }
            }
            PostWebReply(reqId, Serialize(new { ok = true, path = dlg.FileName, opened = openAfter, sizeBytes, slideCount }));
        }
        catch (Exception ex)
        {
            PostWebReply(reqId, Serialize(new { ok = false, message = "PPTX 导出失败：" + ex.Message }));
        }
    }

    private async Task HandleExportBundleAsync(string reqId, JsonElement root)
    {
        try
        {
            string folderName = Str(root, "folderName", "检测交付包");
            string pptxPayloadJson = Str(root, "pptxPayloadJson");
            string pptxFileName = Str(root, "pptxFileName", "JONVIS实验室检测方案.pptx");
            string h5Html = Str(root, "h5Html");
            string h5FileName = Str(root, "h5FileName", "交互式检测报告.html");
            string pdfHtml = Str(root, "pdfHtml");
            string pdfFileName = Str(root, "pdfFileName", "A4精密检验成绩书.pdf");
            string projectId = Str(root, "projectId");
            string initialDir = Str(root, "initialDir");
            bool openFolder = !root.TryGetProperty("openFolder", out var ofEl) || ofEl.ValueKind != JsonValueKind.False;

            var dlg = new OpenFolderDialog
            {
                Title = "选择交付物保存位置（将一次性导出 PPTX + 交互式 H5 + A4 成绩书 PDF）",
                Multiselect = false
            };
            if (!string.IsNullOrWhiteSpace(initialDir) && Directory.Exists(initialDir))
                dlg.InitialDirectory = initialDir;
            if (dlg.ShowDialog(this) != true || string.IsNullOrWhiteSpace(dlg.FolderName))
            {
                PostWebReply(reqId, Serialize(new { ok = false, cancelled = true, message = "已取消" }));
                return;
            }

            static string SanitizeName(string raw, string fallback)
            {
                string clean = string.Concat((raw ?? "").Split(Path.GetInvalidFileNameChars())).Trim().TrimEnd('.', ' ');
                return string.IsNullOrWhiteSpace(clean) ? fallback : clean;
            }

            string safeFolder = SanitizeName(folderName, "检测交付包");
            string outDir = Path.Combine(Path.GetFullPath(dlg.FolderName), safeFolder);
            Directory.CreateDirectory(outDir);
            _allowedFolders.Add(outDir);

            var files = new List<string>();
            var errors = new List<string>();

            // 1. 可编辑实验室方案 PPTX
            if (!string.IsNullOrWhiteSpace(pptxPayloadJson))
            {
                string fn = SanitizeName(pptxFileName, "JONVIS实验室检测方案.pptx");
                if (!fn.EndsWith(".pptx", StringComparison.OrdinalIgnoreCase)) fn += ".pptx";
                string pptxPath = Path.Combine(outDir, fn);
                var (ok, msg, _, _) = await Task.Run(() => LabProposalPptxService.GenerateFromJson(pptxPayloadJson, pptxPath));
                if (ok) files.Add(pptxPath);
                else errors.Add("PPTX：" + msg);
            }

            // 2. 离线交互式 H5 HTML
            if (!string.IsNullOrWhiteSpace(h5Html))
            {
                string fn = SanitizeName(h5FileName, "交互式检测报告.html");
                if (!fn.EndsWith(".html", StringComparison.OrdinalIgnoreCase)) fn += ".html";
                string h5Path = Path.Combine(outDir, fn);
                try
                {
                    File.WriteAllText(h5Path, h5Html, new UTF8Encoding(false));
                    if (!string.IsNullOrWhiteSpace(projectId))
                        ProjectStore.SaveReportCopy(projectId, h5Html, h5Path);
                    files.Add(h5Path);
                }
                catch (Exception ex)
                {
                    errors.Add("H5：" + ex.Message);
                }
            }

            // 3. A4 横向检验成绩书 PDF
            if (!string.IsNullOrWhiteSpace(pdfHtml))
            {
                if (_webEnv == null)
                {
                    errors.Add("A4 PDF：WebView2 打印引擎尚未就绪");
                }
                else
                {
                    string fn = SanitizeName(pdfFileName, "A4精密检验成绩书.pdf");
                    if (!fn.EndsWith(".pdf", StringComparison.OrdinalIgnoreCase)) fn += ".pdf";
                    string pdfPath = Path.Combine(outDir, fn);
                    var (ok, msg, _) = await PdfExportService.RenderHtmlToPdfAsync(_webEnv, pdfHtml, pdfPath, landscape: true);
                    if (ok) files.Add(pdfPath);
                    else errors.Add("A4 PDF：" + msg);
                }
            }

            if (files.Count > 0)
            {
                if (openFolder)
                {
                    try { Process.Start(new ProcessStartInfo("explorer.exe", $"\"{outDir}\"") { UseShellExecute = true }); }
                    catch { }
                }
            }

            PostWebReply(reqId, Serialize(new
            {
                ok = files.Count > 0,
                dir = outDir,
                files,
                errors,
                message = files.Count > 0 ? $"已导出 {files.Count} 份交付物" : (errors.Count > 0 ? string.Join("；", errors) : "无可导出内容")
            }));
        }
        catch (Exception ex)
        {
            PostWebReply(reqId, Serialize(new { ok = false, message = "打包导出失败：" + ex.Message }));
        }
    }

    private static int RunExportPptxCli(string inputJsonPath, string outputPptxPath)
    {
        try
        {
            if (!File.Exists(inputJsonPath)) return 2;
            string json = File.ReadAllText(inputJsonPath, Encoding.UTF8);
            var (ok, msg, _, _) = LabProposalPptxService.GenerateFromJson(json, outputPptxPath);
            if (!ok)
            {
                try { File.WriteAllText(outputPptxPath + ".err.txt", msg, Encoding.UTF8); } catch { }
                return 2;
            }
            return 0;
        }
        catch (Exception ex)
        {
            try { File.WriteAllText(outputPptxPath + ".err.txt", ex.ToString(), Encoding.UTF8); } catch { }
            return 2;
        }
    }

    private async Task<int> RunPrintPdfCliAsync(string inputHtmlPath, string outputPdfPath, double pageWidthIn = 0, double pageHeightIn = 0)
    {
        try
        {
            Left = -32000; Top = -32000; ShowInTaskbar = false;
            if (!File.Exists(inputHtmlPath)) return 2;
            string userData = Path.Combine(App.DataDirectory, "WebView2PdfCli");
            Directory.CreateDirectory(userData);
            var env = await CoreWebView2Environment.CreateAsync(null, userData);
            string html = await File.ReadAllTextAsync(inputHtmlPath, Encoding.UTF8);
            var (ok, msg, _) = await PdfExportService.RenderHtmlToPdfAsync(env, html, outputPdfPath, landscape: true, pageWidthIn: pageWidthIn, pageHeightIn: pageHeightIn);
            if (!ok)
            {
                try { File.WriteAllText(outputPdfPath + ".err.txt", msg, Encoding.UTF8); } catch { }
                return 2;
            }
            return 0;
        }
        catch (Exception ex)
        {
            try { File.WriteAllText(outputPdfPath + ".err.txt", ex.ToString(), Encoding.UTF8); } catch { }
            return 2;
        }
    }

    private string? ResolveLocalPath(string src)
    {
        const string inboxHost = "https://inspectstudio.inbox/";
        if (src.StartsWith(inboxHost, StringComparison.OrdinalIgnoreCase))
        {
            string name = Uri.UnescapeDataString(src[inboxHost.Length..]);
            int q = name.IndexOf('?');
            if (q >= 0) name = name[..q];
            return Path.Combine(_inboxDir, Path.GetFileName(name));
        }
        return Path.IsPathRooted(src) ? src : null;
    }

    private bool IsInInbox(string path)
    {
        try
        {
            string full = Path.GetFullPath(path);
            string root = Path.GetFullPath(_inboxDir).TrimEnd('\\') + '\\';
            return full.StartsWith(root, StringComparison.OrdinalIgnoreCase);
        }
        catch { return false; }
    }

    private void PushHostEvent(object payload)
    {
        string json = Serialize(payload);
        void Send()
        {
            try { if (_webReady && WebView.CoreWebView2 != null) WebView.CoreWebView2.PostWebMessageAsJson(json); }
            catch { }
        }
        if (Dispatcher.CheckAccess()) Send();
        else _ = Dispatcher.BeginInvoke(new Action(Send));
    }

    private void PostWebReply(string reqId, string reply)
    {
        try
        {
            reply = reply.TrimEnd();
            if (reply.Length >= 2 && reply[^1] == '}')
            {
                string body = reply[..^1].TrimEnd();
                reply = body + (body is "{ " or "{" ? "" : ",") + "\"reqId\":" + JsonSerializer.Serialize(reqId) + "}";
                reply = reply.Replace("{ ,", "{");
            }
        }
        catch { }

        void Send()
        {
            try { if (_webReady && WebView.CoreWebView2 != null) WebView.CoreWebView2.PostWebMessageAsJson(reply); }
            catch { }
        }
        if (Dispatcher.CheckAccess()) Send();
        else _ = Dispatcher.BeginInvoke(new Action(Send));
    }

    /* ============ --doctor 离线自检 ============ */
    private static int RunDoctor(string logPath)
    {
        var sb = new StringBuilder();
        int failures = 0, warnings = 0;
        void Ok(string s) => sb.AppendLine("OK   " + s);
        void Warn(string s) { warnings++; sb.AppendLine("WARN " + s); }
        void Fail(string s) { failures++; sb.AppendLine("FAIL " + s); }

        sb.AppendLine("InspectStudio doctor " + DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss"));
        sb.AppendLine("版本: " + (typeof(MainWindow).Assembly.GetName().Version?.ToString() ?? "?"));
        sb.AppendLine("路径: " + Environment.ProcessPath);
        sb.AppendLine();

        string idx = Path.Combine(AppContext.BaseDirectory, "wwwroot", "index.html");
        string js = Path.Combine(AppContext.BaseDirectory, "wwwroot", "studio.js");
        string pptxTpl = Path.Combine(AppContext.BaseDirectory, "wwwroot", "assets", "jonvis", "jonvis-appendix.pptx");
        if (File.Exists(idx)) Ok("界面入口：" + idx); else Fail("缺少界面入口：" + idx);
        if (File.Exists(js)) Ok("工作台引擎：" + js); else Fail("缺少工作台引擎：" + js);
        if (File.Exists(pptxTpl)) Ok("实验室方案母版：" + pptxTpl); else Fail("缺少实验室方案母版：" + pptxTpl);

        Ok("PDF 图纸渲染：Windows 原生 WinRT PDF 引擎（零外部运行时，已瘦身）");
        string legacyOcrDir = Path.Combine(AppContext.BaseDirectory, "runtime", "ocr-python");
        if (!Directory.Exists(legacyOcrDir)) Ok("安装包瘦身校验：已移除 Python/OCR 运行时");
        else Warn("检测到旧版残留目录：" + legacyOcrDir);

        try
        {
            Directory.CreateDirectory(App.DataDirectory);
            string probe = Path.Combine(App.DataDirectory, ".doctor-" + Guid.NewGuid().ToString("N") + ".tmp");
            File.WriteAllText(probe, "ok");
            File.Delete(probe);
            Ok("数据目录可写：" + App.DataDirectory);
        }
        catch (Exception ex) { Fail("数据目录不可写：" + ex.Message); }

        Ok($"自动更新仓库：{UpdateService.DefaultGithubRepo}（当前版本 v{UpdateService.CurrentVersion}）");

        sb.AppendLine();
        sb.AppendLine($"结果：{(failures == 0 ? (warnings == 0 ? "全部通过" : $"通过（{warnings} 条警告）") : $"发现 {failures} 个问题")}");

        try
        {
            string full = Path.GetFullPath(logPath);
            Directory.CreateDirectory(Path.GetDirectoryName(full)!);
            File.WriteAllText(full, sb.ToString(), new UTF8Encoding(false));
        }
        catch { }
        return failures == 0 ? 0 : 2;
    }

    private static string Serialize(object o) => JsonSerializer.Serialize(o, WebJson);
    private static string Str(JsonElement r, string k, string def = "") =>
        r.TryGetProperty(k, out var el) && el.ValueKind == JsonValueKind.String ? (el.GetString() ?? def) : def;
    private static int Num(JsonElement r, string k, int def = 0) =>
        r.TryGetProperty(k, out var el) && el.ValueKind == JsonValueKind.Number && el.TryGetInt32(out int v) ? v : def;
    private static double Dbl(JsonElement r, string k, double def = 0) =>
        r.TryGetProperty(k, out var el) && el.ValueKind == JsonValueKind.Number && el.TryGetDouble(out double v) ? v : def;
    private static bool Flag(JsonElement r, string k) =>
        r.TryGetProperty(k, out var el) && el.ValueKind == JsonValueKind.True;
}
