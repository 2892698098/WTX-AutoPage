using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using System.Windows;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using Microsoft.Web.WebView2.Core;
using Microsoft.Win32;
using InspectStudio.Services;

namespace InspectStudio;

public partial class MainWindow : Window
{
    private const int WM_GETMINMAXINFO = 0x0024;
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

    private static readonly JsonSerializerOptions WebJson = new() { PropertyNamingPolicy = JsonNamingPolicy.CamelCase };

    private FloatingCollectorWindow? _floating;
    private string _inboxDir = "";
    private readonly HashSet<string> _allowedPaths = new(StringComparer.OrdinalIgnoreCase);
    private bool _webReady;
    private bool _isDark;
    private bool _initialFloatShown;
    private CollectorProgressSnapshot _lastProgress = new(
        "v1", "正面", new List<ViewBrief>(), false, 0, "", false, "", false, "", 0, 0, 0, false);

    public MainWindow()
    {
        InitializeComponent();
        StateChanged += (_, _) =>
        {
            if (BtnMax != null) BtnMax.Content = WindowState == WindowState.Maximized ? "❐" : "□";
        };
        Loaded += async (_, _) => await InitAsync();
        Closing += (_, _) => { try { _floating?.Close(); } catch { } };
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

    private void TitleBar_MouseLeftButtonDown(object sender, MouseButtonEventArgs e)
    {
        if (e.ClickCount == 2) ToggleMaximize();
        else if (e.LeftButton == MouseButtonState.Pressed) DragMove();
    }

    private void ToggleMaximize() => WindowState = WindowState == WindowState.Maximized ? WindowState.Normal : WindowState.Maximized;
    private void TitleBarMin_Click(object sender, RoutedEventArgs e) => WindowState = WindowState.Minimized;
    private void TitleBarMax_Click(object sender, RoutedEventArgs e) => ToggleMaximize();
    private void TitleBarClose_Click(object sender, RoutedEventArgs e) => Close();
    private void TitleBarFloat_Click(object sender, RoutedEventArgs e) => ToggleFloatingCollector();

    private void ApplyWindowTheme(bool dark)
    {
        _isDark = dark;
        var bg = new SolidColorBrush(dark ? Color.FromRgb(0x0F, 0x17, 0x2A) : Color.FromRgb(0xEA, 0xF2, 0xFC));
        var bd = new SolidColorBrush(dark ? Color.FromRgb(0x1E, 0x29, 0x3B) : Color.FromRgb(0xD5, 0xE3, 0xF5));
        var fg = new SolidColorBrush(dark ? Color.FromRgb(0xF1, 0xF5, 0xF9) : Color.FromRgb(0x0F, 0x17, 0x2A));
        var muted = new SolidColorBrush(dark ? Color.FromRgb(0x94, 0xA3, 0xB8) : Color.FromRgb(0x64, 0x74, 0x8B));
        var btnFg = new SolidColorBrush(dark ? Color.FromRgb(0xCB, 0xD5, 0xE1) : Color.FromRgb(0x33, 0x41, 0x55));
        Background = bg;
        TitleBar.Background = bg;
        TitleBar.BorderBrush = bd;
        TitleAppText.Foreground = fg;
        TitleVerText.Foreground = muted;
        BtnMin.Foreground = btnFg;
        BtnMax.Foreground = btnFg;
        BtnClose.Foreground = btnFg;
        _floating?.ApplyTheme(dark);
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

        _inboxDir = Path.Combine(App.DataDirectory, "Inbox");
        Directory.CreateDirectory(_inboxDir);

        string userData = Path.Combine(App.DataDirectory, "WebView2");
        Directory.CreateDirectory(userData);

        try
        {
            var env = await CoreWebView2Environment.CreateAsync(null, userData);
            await WebView.EnsureCoreWebView2Async(env);
            var wv = WebView.CoreWebView2;
            wv.Settings.AreDefaultContextMenusEnabled = true;
            wv.Settings.IsStatusBarEnabled = false;

            string wwwroot = Path.Combine(AppContext.BaseDirectory, "wwwroot");
            wv.SetVirtualHostNameToFolderMapping("inspectstudio.app", wwwroot, CoreWebView2HostResourceAccessKind.Allow);
            wv.SetVirtualHostNameToFolderMapping("inspectstudio.inbox", _inboxDir, CoreWebView2HostResourceAccessKind.Allow);

            wv.WebMessageReceived += OnWebMessageReceived;
            _webReady = true;
            wv.NavigationCompleted += (_, _) =>
            {
                _webReady = true;
                LoadingText.Visibility = Visibility.Collapsed;
                bool startMinimized = cli.Any(a => a.Equals("--floating", StringComparison.OrdinalIgnoreCase));
                if (startMinimized) WindowState = WindowState.Minimized;
                if (!_initialFloatShown)
                {
                    _initialFloatShown = true;
                    ShowFloatingCollector(activate: startMinimized);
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

    /* ============ 实时素材收集进度悬浮窗 ============ */
    private void ToggleFloatingCollector()
    {
        if (_floating != null && _floating.IsVisible)
        {
            _floating.Hide();
            PushHostEvent(new { @event = "floatingState", visible = false });
        }
        else ShowFloatingCollector();
    }

    private void ShowFloatingCollector(bool activate = true)
    {
        if (_floating == null)
        {
            _floating = new FloatingCollectorWindow();
            _floating.CaptureShotRequested += () => StartCaptureForSlot("shot");
            _floating.ShotFileSelected += path => ImportImageToSlot("shot", path);
            _floating.BlueprintFileSelected += path => _ = ImportBlueprintFileAsync(path);
            _floating.BlueprintClearRequested += () => PushHostEvent(new { @event = "clearBlueprint" });
            _floating.TableFileSelected += path => ImportTableFile(path);
            _floating.TableTextPasted += txt =>
            {
                PushHostEvent(new { @event = "tableImported", fileName = "剪贴板表格", text = txt });
                _floating?.FlashStatus("已粘贴表格 ✓");
            };
            _floating.JxFileSelected += path => ImportJxFile(path);
            _floating.JxClearRequested += () => PushHostEvent(new { @event = "clearJx" });
            _floating.SwitchViewRequested += vid => PushHostEvent(new { @event = "switchView", viewId = vid });
            _floating.AddNextViewRequested += () => PushHostEvent(new { @event = "addNextView" });
            _floating.OpenMainRequested += ShowMainWindow;
            _floating.UserClosed += () => PushHostEvent(new { @event = "floatingState", visible = false });
            _floating.ExportH5Requested += () =>
            {
                ShowMainWindow();
                PushHostEvent(new { @event = "triggerExportH5", openAfter = false });
            };
        }
        _floating.ApplyTheme(_isDark);
        _floating.UpdateProgress(_lastProgress);
        _floating.Show();
        if (activate) _floating.Activate();
        PushHostEvent(new { @event = "floatingState", visible = true });
    }

    private void ShowMainWindow()
    {
        if (!IsVisible) Show();
        if (WindowState == WindowState.Minimized) WindowState = WindowState.Normal;
        Activate();
        Topmost = true;
        Topmost = false;
        Focus();
    }

    private void StartCaptureForSlot(string slot)
    {
        bool restoreFloat = _floating != null && _floating.IsVisible;
        _floating?.Hide();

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
                _floating?.FlashStatus($"已收集客户图纸截图（{w}×{h}）");
            }
            else
            {
                PushHostEvent(new { @event = "shotReady", fileName, src = url, width = w, height = h });
                _floating?.FlashStatus($"已收集软件截图（{w}×{h}）");
            }
        };
        overlay.Closed += (_, _) => { if (restoreFloat) ShowFloatingCollector(); };
        overlay.Show();
        overlay.Activate();
    }

    private void ImportImageToSlot(string slot, string sourcePath)
    {
        try
        {
            if (!File.Exists(sourcePath)) return;
            string ext = Path.GetExtension(sourcePath).ToLowerInvariant();
            string baseName = Path.GetFileNameWithoutExtension(sourcePath);
            string destName = $"{baseName}_{DateTime.Now:HHmmssfff}{ext}";
            string destPath = Path.Combine(_inboxDir, destName);
            int imgW = 0, imgH = 0;

            // 大尺寸未压缩 BMP（如闪测仪 5472×3648 原始底图，~20MB）原分辨率无损坐标转码为高质 JPG（~1MB），确保与 .jx 像素坐标 1:1 严格对齐且秒开
            if (ext == ".bmp" || ext == ".tif" || ext == ".tiff")
            {
                destName = $"{baseName}_{DateTime.Now:HHmmssfff}.jpg";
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
            }
            _allowedPaths.Add(Path.GetFullPath(destPath));
            string url = "https://inspectstudio.inbox/" + Uri.EscapeDataString(destName);

            if (slot == "blueprint")
            {
                PushHostEvent(new { @event = "blueprintReady", ok = true, path = destPath, fileName = Path.GetFileName(sourcePath), src = url, width = imgW, height = imgH, pdfPages = 1 });
                _floating?.FlashStatus("已收集客户图纸：" + Path.GetFileName(sourcePath));
            }
            else
            {
                PushHostEvent(new { @event = "shotReady", fileName = Path.GetFileName(sourcePath), src = url, width = imgW, height = imgH });
                _floating?.FlashStatus(imgW > 0 ? $"已收集原图 {Path.GetFileName(sourcePath)}（{imgW}×{imgH}）" : ("已收集软件截图：" + Path.GetFileName(sourcePath)));
            }
        }
        catch (Exception ex)
        {
            _floating?.FlashStatus("导入图片失败：" + ex.Message);
        }
    }

    private async Task ImportBlueprintFileAsync(string path)
    {
        if (!File.Exists(path)) return;
        string ext = Path.GetExtension(path).ToLowerInvariant();
        if (ext != ".pdf")
        {
            ImportImageToSlot("blueprint", path);
            return;
        }
        try
        {
            string full = Path.GetFullPath(path);
            _allowedPaths.Add(full);
            string fileName = Path.GetFileName(full);
            _floating?.FlashStatus($"正在渲染 PDF 图纸：{fileName}…", sticky: true);

            string json = await Task.Run(() => DrawingOcrService.ParseDrawingAsync(full, renderOnly: true, page: 0));
            _ = Dispatcher.BeginInvoke(new Action(() =>
            {
                try
                {
                    using var doc = JsonDocument.Parse(json);
                    var r = doc.RootElement;
                    bool ok = r.TryGetProperty("ok", out var okEl) && okEl.ValueKind == JsonValueKind.True;
                    string previewUri = r.TryGetProperty("preview_uri", out var pu) ? (pu.GetString() ?? "") : "";
                    int pages = 1;
                    if (r.TryGetProperty("source_meta", out var sm) && sm.TryGetProperty("pdf_pages", out var pp))
                        pages = pp.GetInt32();
                    string err = r.TryGetProperty("message", out var me) ? (me.GetString() ?? "") : "";

                    PushHostEvent(new { @event = "blueprintReady", ok, path = full, fileName, src = previewUri, pdfPages = pages, message = err });
                    _floating?.FlashStatus(ok ? $"已收集 PDF 图纸：{fileName}" : ("PDF 渲染失败：" + err));
                }
                catch (Exception ex)
                {
                    _floating?.FlashStatus("PDF 解析异常：" + ex.Message);
                }
            }));
        }
        catch (Exception ex)
        {
            _floating?.FlashStatus("载入图纸失败：" + ex.Message);
        }
    }

    private void ImportTableFile(string path)
    {
        var sr = DrawingOcrService.ReadSpreadsheetFile(path);
        if (!sr.Ok)
        {
            _floating?.FlashStatus("表格读取失败：" + sr.Message);
            return;
        }
        PushHostEvent(new
        {
            @event = "tableImported",
            fileName = sr.FileName,
            sheetName = sr.SheetName,
            rowCount = sr.RowCount,
            colCount = sr.ColCount,
            text = sr.Text
        });
        _floating?.FlashStatus($"已收集数据表格：{sr.FileName}");
    }

    private void ImportJxFile(string path)
    {
        try
        {
            if (!File.Exists(path)) return;
            string text = File.ReadAllText(path, Encoding.UTF8);
            string fileName = Path.GetFileName(path);
            PushHostEvent(new { @event = "jxImported", fileName, text });
            _floating?.FlashStatus($"已收集 .jx 程序：{fileName}");
        }
        catch (Exception ex)
        {
            _floating?.FlashStatus("读取 .jx 失败：" + ex.Message);
        }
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
                case "ocrStatus":
                {
                    var st = DrawingOcrService.GetStatus();
                    reply = Serialize(new { ok = true, available = st.Available, bundled = st.Bundled, engineLabel = st.EngineLabel, message = st.Message });
                    break;
                }
                case "parseDrawing":
                {
                    string reqPath = Str(root, "path");
                    string reqFile = Str(root, "filename");
                    string reqB64 = Str(root, "dataBase64");
                    bool renderOnly = Flag(root, "renderOnly");
                    int page = Num(root, "page");
                    _ = HandleParseDrawingAsync(reqId, reqPath, reqFile, reqB64, renderOnly, page);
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
                case "startShot":
                {
                    string slot = Str(root, "slot", "shot");
                    StartCaptureForSlot(slot);
                    reply = Serialize(new { ok = true });
                    break;
                }
                case "toggleFloating":
                    ToggleFloatingCollector();
                    reply = Serialize(new { ok = true, visible = _floating?.IsVisible ?? false });
                    break;
                case "showFloating":
                    ShowFloatingCollector();
                    reply = Serialize(new { ok = true, visible = true });
                    break;
                case "theme":
                    ApplyWindowTheme(Str(root, "mode") == "dark");
                    reply = Serialize(new { ok = true });
                    break;
                case "collectorSync":
                {
                    var views = new List<ViewBrief>();
                    if (root.TryGetProperty("views", out var vArr) && vArr.ValueKind == JsonValueKind.Array)
                    {
                        foreach (var v in vArr.EnumerateArray())
                        {
                            views.Add(new ViewBrief(
                                Id: Str(v, "id"),
                                Name: Str(v, "name", "正面"),
                                ShotCount: Num(v, "shotCount"),
                                ItemCount: Num(v, "itemCount"),
                                MaxTrials: Num(v, "maxTrials"),
                                Ready: Flag(v, "ready")));
                        }
                    }
                    _lastProgress = new CollectorProgressSnapshot(
                        ActiveViewId: Str(root, "activeViewId", "v1"),
                        ActiveViewName: Str(root, "activeViewName", "正面"),
                        Views: views,
                        ShotReady: Flag(root, "shotReady"),
                        ShotCount: Num(root, "shotCount"),
                        ShotInfo: Str(root, "shotInfo"),
                        BlueprintReady: Flag(root, "blueprintReady"),
                        BlueprintInfo: Str(root, "blueprintInfo"),
                        TableReady: Flag(root, "tableReady"),
                        TableInfo: Str(root, "tableInfo"),
                        ItemCount: Num(root, "itemCount"),
                        MaxTrials: Num(root, "maxTrials"),
                        TotalItemsAllViews: Num(root, "totalItemsAllViews"),
                        AnyViewReady: Flag(root, "anyViewReady"),
                        JxReady: Flag(root, "jxReady"),
                        JxCount: Num(root, "jxCount"),
                        JxInfo: Str(root, "jxInfo"));
                    _floating?.UpdateProgress(_lastProgress);
                    reply = Serialize(new { ok = true });
                    break;
                }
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

    private async Task HandleParseDrawingAsync(string reqId, string pathOrSrc, string filename, string dataBase64, bool renderOnly, int page)
    {
        string resultJson;
        try
        {
            if (!string.IsNullOrWhiteSpace(dataBase64))
            {
                resultJson = await Task.Run(() => DrawingOcrService.ParseBase64DrawingAsync(filename, dataBase64, renderOnly, page));
            }
            else if (!string.IsNullOrWhiteSpace(pathOrSrc))
            {
                string? diskPath = ResolveLocalPath(pathOrSrc);
                bool allowed = diskPath != null && (_allowedPaths.Contains(Path.GetFullPath(diskPath)) || IsInInbox(diskPath));
                if (diskPath == null || !allowed || !File.Exists(diskPath))
                    resultJson = Serialize(new { ok = false, message = "图纸路径不可访问或文件不存在" });
                else
                    resultJson = await Task.Run(() => DrawingOcrService.ParseDrawingAsync(diskPath, renderOnly, page));
            }
            else
            {
                resultJson = Serialize(new { ok = false, message = "未提供图纸文件或内容" });
            }
        }
        catch (Exception ex)
        {
            resultJson = Serialize(new { ok = false, message = "离线图纸识别异常：" + ex.Message });
        }
        PostWebReply(reqId, resultJson);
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
        _floating?.FlashStatus("已导出离线 H5：" + Path.GetFileName(dlg.FileName));
        return Serialize(new { ok = true, path = dlg.FileName, opened = openAfter });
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
        if (File.Exists(idx)) Ok("界面入口：" + idx); else Fail("缺少界面入口：" + idx);
        if (File.Exists(js)) Ok("工作台引擎：" + js); else Fail("缺少工作台引擎：" + js);

        var ocr = DrawingOcrService.GetStatus();
        if (ocr.Available) Ok($"离线图纸 OCR：{ocr.EngineLabel}（{(ocr.Bundled ? "内置" : "系统")}：{ocr.PythonPath}）");
        else Warn("离线图纸 OCR：" + ocr.Message);

        try
        {
            Directory.CreateDirectory(App.DataDirectory);
            string probe = Path.Combine(App.DataDirectory, ".doctor-" + Guid.NewGuid().ToString("N") + ".tmp");
            File.WriteAllText(probe, "ok");
            File.Delete(probe);
            Ok("数据目录可写：" + App.DataDirectory);
        }
        catch (Exception ex) { Fail("数据目录不可写：" + ex.Message); }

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
    private static bool Flag(JsonElement r, string k) =>
        r.TryGetProperty(k, out var el) && el.ValueKind == JsonValueKind.True;
}
