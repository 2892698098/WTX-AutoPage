using System.IO;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Threading;
using Microsoft.Win32;

namespace InspectStudio;

public sealed record CollectorProgressSnapshot(
    bool ShotReady,
    int ShotCount,
    string ShotInfo,
    bool BlueprintReady,
    string BlueprintInfo,
    bool TableReady,
    string TableInfo,
    int ItemCount,
    int MaxTrials,
    int PairedCount);

/// <summary>
/// 风格 B 超薄单行悬浮进度条（本体仅 48px 高）：
/// - 点击「截图」或空白区域快速框选截屏存入素材库（支持连截多张）
/// - 点击「+图纸(可空)」从文件夹选择 PDF/图片客户图纸（右键清空）
/// - 点击「粘贴/拖表」优先秒读剪贴板 CSV/Excel 数据，剪贴板无表格则自动弹选文件（右键直接选文件）
/// - 拖入图片 / PDF / CSV / XLSX 到悬浮条任意位置自动归类
/// </summary>
public partial class FloatingCollectorWindow : Window
{
    private static readonly string[] ImageExts = { ".png", ".jpg", ".jpeg", ".bmp", ".gif", ".webp", ".tif", ".tiff" };
    private static readonly string[] PdfExts = { ".pdf" };
    private static readonly string[] TableExts = { ".csv", ".tsv", ".txt", ".xlsx" };

    private Point _startScreen;
    private double _startLeft, _startTop;
    private bool _pressed, _moving, _dark;
    private DispatcherTimer? _toastTimer;
    private CollectorProgressSnapshot _snap = new(false, 0, "", false, "", false, "", 0, 0, 0);

    public event Action? CaptureShotRequested;
    public event Action<string>? ShotFileSelected;
    public event Action<string>? BlueprintFileSelected;
    public event Action? BlueprintClearRequested;
    public event Action<string>? TableFileSelected;
    public event Action<string>? TableTextPasted;
    public event Action? OpenMainRequested;
    public event Action? ExportH5Requested;
    public event Action? UserClosed;

    public FloatingCollectorWindow()
    {
        InitializeComponent();
        Loaded += (_, _) =>
        {
            PositionAtCorner();
            ApplySnapshot();
        };
    }

    private void PositionAtCorner()
    {
        var wa = SystemParameters.WorkArea;
        double w = ActualWidth > 100 ? ActualWidth : 540;
        Left = wa.Right - w - 24;
        Top = wa.Bottom - Height - 36;
    }

    public void UpdateProgress(CollectorProgressSnapshot snap)
    {
        _snap = snap;
        if (Dispatcher.CheckAccess()) ApplySnapshot();
        else _ = Dispatcher.BeginInvoke(new Action(ApplySnapshot));
    }

    public void FlashStatus(string msg, bool sticky = false)
    {
        void Run()
        {
            ToastText.Text = msg;
            ToastPill.Visibility = Visibility.Visible;
            _toastTimer?.Stop();
            if (sticky) return;
            _toastTimer = new DispatcherTimer { Interval = TimeSpan.FromSeconds(2.6) };
            _toastTimer.Tick += (_, _) =>
            {
                _toastTimer?.Stop();
                ToastPill.Visibility = Visibility.Collapsed;
            };
            _toastTimer.Start();
        }
        if (Dispatcher.CheckAccess()) Run();
        else _ = Dispatcher.BeginInvoke(new Action(Run));
    }

    private void ApplySnapshot()
    {
        bool shotOk = _snap.ShotReady || _snap.ShotCount > 0;
        bool bpOk = _snap.BlueprintReady;
        bool tblOk = _snap.TableReady;
        bool coreReady = shotOk && tblOk;

        // 1. 软件截图进度胶囊
        int sc = Math.Max(_snap.ShotCount, shotOk ? 1 : 0);
        TxtShot.Text = shotOk ? $"截图 ×{sc}" : "截图 0";
        ChipShot.ToolTip = shotOk
            ? $"素材库已有 {sc} 张截图（最新：{_snap.ShotInfo}）· 点击继续截屏"
            : "点击框选截屏存入素材库 · 也可直接拖图片进来";
        StyleChip(ChipShot, DotShot, ready: shotOk, optional: false);

        // 2. 客户图纸（可为空）进度胶囊
        TxtBlueprint.Text = bpOk ? "图纸 ✓" : "+图纸(可空)";
        ChipBlueprint.ToolTip = bpOk
            ? $"已选图纸：{_snap.BlueprintInfo} · 左键更换，右键清空"
            : "可选（可为空）：点击从文件夹选择客户图纸 PDF/图片";
        StyleChip(ChipBlueprint, DotBlueprint, ready: bpOk, optional: true);

        // 3. 检测数据表进度胶囊
        if (tblOk)
        {
            TxtTable.Text = _snap.MaxTrials >= 2
                ? $"{_snap.ItemCount}项×{_snap.MaxTrials}次 ✓"
                : $"{_snap.ItemCount}项 ✓";
        }
        else
        {
            TxtTable.Text = "粘贴/拖表";
        }
        ChipTable.ToolTip = tblOk
            ? $"已导入数据表：{_snap.TableInfo} · 左键粘贴覆盖，右键重选文件"
            : "左键一键粘贴剪贴板 CSV/Excel 数据（无数据时弹选文件），或直接把 CSV/XLSX 拖到悬浮条上";
        StyleChip(ChipTable, DotTable, ready: tblOk, optional: false);

        // 4. 必填两项齐全后自动显示「⚡ 出报告」
        BtnExportH5.Visibility = coreReady ? Visibility.Visible : Visibility.Collapsed;
        BtnExportH5.Background = BrushOf(_dark ? "#5E9670" : "#4F7A5C");
        Shell.BorderBrush = BrushOf(coreReady
            ? (_dark ? "#3B5744" : "#B8D4C0")
            : (_dark ? "#36322C" : "#E2DDD5"));
    }

    private void StyleChip(Button chip, System.Windows.Shapes.Ellipse dot, bool ready, bool optional)
    {
        if (ready)
        {
            chip.Background = BrushOf(_dark ? "#1F2E24" : "#E8F1EA");
            chip.BorderBrush = BrushOf(_dark ? "#3B5744" : "#B8D4C0");
            chip.Foreground = BrushOf(_dark ? "#7CB48D" : "#3E6B4D");
            dot.Fill = BrushOf(_dark ? "#7CB48D" : "#4F7A5C");
        }
        else if (optional)
        {
            chip.Background = BrushOf(_dark ? "#22201C" : "#FFFFFF");
            chip.BorderBrush = BrushOf(_dark ? "#3B362F" : "#DCD6CC");
            chip.Foreground = BrushOf(_dark ? "#8F877B" : "#8A8378");
            dot.Fill = BrushOf(_dark ? "#847C71" : "#9A948A");
        }
        else
        {
            chip.Background = BrushOf(_dark ? "#24221E" : "#FFFFFF");
            chip.BorderBrush = BrushOf(_dark ? "#3B362F" : "#E2DDD5");
            chip.Foreground = BrushOf(_dark ? "#CFC8BC" : "#5D5850");
            dot.Fill = BrushOf(_dark ? "#E07450" : "#CC5A35");
        }
    }

    public void ApplyTheme(bool dark)
    {
        _dark = dark;
        Shell.Background = BrushOf(dark ? "#1B1A17" : "#FBFAF7");
        DividerBar.Background = BrushOf(dark ? "#2F2C27" : "#E2DDD5");
        MainBtn.Foreground = BrushOf(dark ? "#BDB5A9" : "#5D5850");
        CloseBtn.Foreground = BrushOf(dark ? "#847C71" : "#9A948A");
        ToastPill.Background = BrushOf(dark ? "#3A241B" : "#FBECE5");
        ToastText.Foreground = BrushOf(dark ? "#F0936F" : "#A8431F");
        ApplySnapshot();
    }

    /* ---- 拖动与空白单击快速截屏 ---- */
    private void Interactive_PreviewMouseDown(object sender, MouseButtonEventArgs e)
    {
        _pressed = false;
        Shell.ReleaseMouseCapture();
    }

    private void Shell_MouseLeftButtonDown(object sender, MouseButtonEventArgs e)
    {
        if (e.OriginalSource is DependencyObject d && FindAncestor<Button>(d) != null) return;
        _pressed = true;
        _moving = false;
        _startScreen = PointToScreen(e.GetPosition(this));
        _startLeft = Left;
        _startTop = Top;
        Shell.CaptureMouse();
    }

    private void Shell_MouseMove(object sender, MouseEventArgs e)
    {
        if (!_pressed || e.LeftButton != MouseButtonState.Pressed) return;
        var p = PointToScreen(e.GetPosition(this));
        double dx = p.X - _startScreen.X, dy = p.Y - _startScreen.Y;
        if (!_moving && Math.Abs(dx) + Math.Abs(dy) > 4) _moving = true;
        if (!_moving) return;
        Left = _startLeft + dx;
        Top = _startTop + dy;
    }

    private void Shell_MouseLeftButtonUp(object sender, MouseButtonEventArgs e)
    {
        if (!_pressed) return;
        _pressed = false;
        Shell.ReleaseMouseCapture();
    }

    /* ---- 按钮与胶囊点击动作 ---- */
    private void BtnCapture_Click(object sender, RoutedEventArgs e) => CaptureShotRequested?.Invoke();
    private void MainBtn_Click(object sender, RoutedEventArgs e) => OpenMainRequested?.Invoke();
    private void CloseBtn_Click(object sender, RoutedEventArgs e) { Hide(); UserClosed?.Invoke(); }
    private void BtnExportH5_Click(object sender, RoutedEventArgs e) => ExportH5Requested?.Invoke();

    private void ChipBlueprint_Click(object sender, RoutedEventArgs e)
    {
        var dlg = new OpenFileDialog
        {
            Title = "选择文件夹里的客户图纸（PDF / 图片）",
            Filter = "客户图纸 (PDF/图片)|*.pdf;*.png;*.jpg;*.jpeg;*.bmp;*.webp;*.tif;*.tiff|PDF 文档|*.pdf|图片|*.png;*.jpg;*.jpeg;*.bmp"
        };
        if (dlg.ShowDialog() == true) BlueprintFileSelected?.Invoke(dlg.FileName);
    }

    private void ChipBlueprint_RightClick(object sender, MouseButtonEventArgs e)
    {
        if (!_snap.BlueprintReady) return;
        BlueprintClearRequested?.Invoke();
        FlashStatus("已清空客户图纸");
        e.Handled = true;
    }

    private void ChipTable_Click(object sender, RoutedEventArgs e)
    {
        // 优先尝试一键读取剪贴板里的 CSV / Excel 表格文本；若剪贴板不是表格，直接弹文件选择框！
        try
        {
            if (Clipboard.ContainsText())
            {
                string txt = Clipboard.GetText();
                if (!string.IsNullOrWhiteSpace(txt) &&
                    (txt.Contains('\t') || txt.Contains(',')) &&
                    txt.Split(new[] { "\r\n", "\n" }, StringSplitOptions.RemoveEmptyEntries).Length >= 2)
                {
                    TableTextPasted?.Invoke(txt);
                    return;
                }
            }
        }
        catch { }

        PickTableFile();
    }

    private void ChipTable_RightClick(object sender, MouseButtonEventArgs e)
    {
        PickTableFile();
        e.Handled = true;
    }

    private void PickTableFile()
    {
        var dlg = new OpenFileDialog
        {
            Title = "选择 CSV / Excel 检测结果表格",
            Filter = "检测数据表 (*.csv;*.xlsx;*.tsv;*.txt)|*.csv;*.xlsx;*.tsv;*.txt"
        };
        if (dlg.ShowDialog() == true) TableFileSelected?.Invoke(dlg.FileName);
    }

    /* ---- 全胶囊拖拽自动路由（CSV/XLSX → 表格，PDF → 图纸，图片 → 截图素材库） ---- */
    private void Shell_DragEnter(object sender, DragEventArgs e)
    {
        if (!e.Data.GetDataPresent(DataFormats.FileDrop)) return;
        e.Effects = DragDropEffects.Copy;
        Shell.BorderBrush = BrushOf(_dark ? "#E07450" : "#CC5A35");
        Shell.Background = BrushOf(_dark ? "#3A241B" : "#FBECE5");
        FlashStatus("松手导入素材 / CSV / 图纸", sticky: true);
        e.Handled = true;
    }

    private void Shell_DragOver(object sender, DragEventArgs e)
    {
        e.Effects = e.Data.GetDataPresent(DataFormats.FileDrop) ? DragDropEffects.Copy : DragDropEffects.None;
        e.Handled = true;
    }

    private void Shell_DragLeave(object sender, DragEventArgs e)
    {
        ToastPill.Visibility = Visibility.Collapsed;
        ApplyTheme(_dark);
        e.Handled = true;
    }

    private void Shell_Drop(object sender, DragEventArgs e)
    {
        ToastPill.Visibility = Visibility.Collapsed;
        ApplyTheme(_dark);
        if (e.Data.GetDataPresent(DataFormats.FileDrop) &&
            e.Data.GetData(DataFormats.FileDrop) is string[] files)
        {
            int imgCnt = 0, tblCnt = 0, pdfCnt = 0;
            foreach (string f in files)
            {
                string ext = Path.GetExtension(f).ToLowerInvariant();
                if (TableExts.Contains(ext)) { TableFileSelected?.Invoke(f); tblCnt++; }
                else if (PdfExts.Contains(ext)) { BlueprintFileSelected?.Invoke(f); pdfCnt++; }
                else if (ImageExts.Contains(ext)) { ShotFileSelected?.Invoke(f); imgCnt++; }
            }
            var parts = new List<string>();
            if (imgCnt > 0) parts.Add($"{imgCnt}张图入库");
            if (tblCnt > 0) parts.Add($"{tblCnt}份表");
            if (pdfCnt > 0) parts.Add($"{pdfCnt}份图纸");
            FlashStatus(parts.Count > 0 ? "已收下 " + string.Join("+", parts) : "支持图片、PDF图纸、CSV/XLSX");
        }
        e.Handled = true;
    }

    private static SolidColorBrush BrushOf(string hex) =>
        (SolidColorBrush)new BrushConverter().ConvertFromString(hex)!;

    private static T? FindAncestor<T>(DependencyObject? current) where T : DependencyObject
    {
        while (current != null)
        {
            if (current is T match) return match;
            current = VisualTreeHelper.GetParent(current);
        }
        return null;
    }
}
