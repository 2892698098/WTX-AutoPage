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
    string ShotInfo,
    bool BlueprintReady,
    string BlueprintInfo,
    bool TableReady,
    string TableInfo,
    int ItemCount,
    int MaxTrials,
    int PairedCount);

public partial class FloatingCollectorWindow : Window
{
    private static readonly string[] ImageExts = { ".png", ".jpg", ".jpeg", ".bmp", ".gif", ".webp", ".tif", ".tiff" };
    private static readonly string[] PdfExts = { ".pdf" };
    private static readonly string[] TableExts = { ".csv", ".tsv", ".txt", ".xlsx" };

    private Point _startScreen;
    private double _startLeft, _startTop;
    private bool _pressed, _moving, _dark, _collapsed;
    private DispatcherTimer? _hintTimer;
    private CollectorProgressSnapshot _snap = new(false, "", false, "", false, "", 0, 0, 0);

    public event Action? CaptureShotRequested;
    public event Action? CaptureBlueprintRequested;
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
        Left = wa.Right - Width - 20;
        Top = wa.Bottom - Height - 32;
    }

    public void UpdateProgress(CollectorProgressSnapshot snap)
    {
        _snap = snap;
        if (Dispatcher.CheckAccess()) ApplySnapshot();
        else Dispatcher.BeginInvoke(new Action(ApplySnapshot));
    }

    public void FlashStatus(string msg, bool sticky = false)
    {
        void Run()
        {
            FooterHint.Text = msg;
            _hintTimer?.Stop();
            if (sticky) return;
            _hintTimer = new DispatcherTimer { Interval = TimeSpan.FromSeconds(3.2) };
            _hintTimer.Tick += (_, _) =>
            {
                _hintTimer?.Stop();
                RefreshDefaultFooter();
            };
            _hintTimer.Start();
        }
        if (Dispatcher.CheckAccess()) Run();
        else Dispatcher.BeginInvoke(new Action(Run));
    }

    private void ApplySnapshot()
    {
        int reqDone = (_snap.ShotReady ? 1 : 0) + (_snap.TableReady ? 1 : 0);
        bool coreReady = reqDone == 2;
        bool anyReady = _snap.ShotReady || _snap.TableReady || _snap.BlueprintReady;

        // 顶部进度胶囊与进度条
        string badgeText = coreReady
            ? (_snap.BlueprintReady ? "✓ 3/3 全部就绪" : "✓ 2/2 必填就绪")
            : $"{reqDone}/2 必填" + (_snap.BlueprintReady ? " · 含图纸" : "");
        ProgressBadgeText.Text = badgeText;
        ProgressBadge.Background = BrushOf(coreReady ? (_dark ? "#1F2E24" : "#E8F1EA") : (_dark ? "#3A241B" : "#FBECE5"));
        ProgressBadgeText.Foreground = BrushOf(coreReady ? (_dark ? "#7CB48D" : "#3E6B4D") : (_dark ? "#F0936F" : "#A8431F"));

        double trackW = Math.Max(310, Width - 54);
        double pct = coreReady ? 1.0 : (reqDone * 0.48 + (_snap.BlueprintReady ? 0.14 : 0.0));
        ProgressFill.Width = Math.Round(trackW * Math.Clamp(pct, 0, 1));
        ProgressFill.Background = BrushOf(coreReady ? (_dark ? "#7CB48D" : "#4F7A5C") : (_dark ? "#E07450" : "#CC5A35"));

        // Slot 1: 软件截图
        ApplySlotVisual(
            SlotShot, DotShot, MarkShot, TagShot, TagShotText, SubShot,
            ready: _snap.ShotReady,
            optional: false,
            indexLabel: "1",
            readySub: string.IsNullOrWhiteSpace(_snap.ShotInfo) ? "已收集测量软件截图" : _snap.ShotInfo,
            emptySub: "待截屏或拖入测量软件画面");
        BtnShotCapture.Content = _snap.ShotReady ? "重截" : "截屏";

        // Slot 2: 客户图纸（可为空）
        ApplySlotVisual(
            SlotBlueprint, DotBlueprint, MarkBlueprint, TagBlueprint, TagBlueprintText, SubBlueprint,
            ready: _snap.BlueprintReady,
            optional: true,
            indexLabel: "2",
            readySub: string.IsNullOrWhiteSpace(_snap.BlueprintInfo) ? "已载入客户图纸" : _snap.BlueprintInfo,
            emptySub: "未提供（可为空 · 拖入 PDF/图纸图开启双屏）");
        BtnBpClear.Visibility = _snap.BlueprintReady ? Visibility.Visible : Visibility.Collapsed;

        // Slot 3: 数据表格
        ApplySlotVisual(
            SlotTable, DotTable, MarkTable, TagTable, TagTableText, SubTable,
            ready: _snap.TableReady,
            optional: false,
            indexLabel: "3",
            readySub: string.IsNullOrWhiteSpace(_snap.TableInfo)
                ? (_snap.MaxTrials >= 2 ? $"已解析 {_snap.ItemCount} 项 × {_snap.MaxTrials} 次" : $"已解析 {_snap.ItemCount} 项尺寸")
                : _snap.TableInfo,
            emptySub: "拖入 CSV / XLSX，或复制后点「粘贴表」");

        BtnExportH5.IsEnabled = anyReady;
        BtnExportH5.Background = BrushOf(coreReady ? (_dark ? "#5E9670" : "#4F7A5C") : (_dark ? "#E07450" : "#CC5A35"));
        RefreshDefaultFooter();
    }

    private void ApplySlotVisual(
        Border card, Border dot, TextBlock mark, Border tag, TextBlock tagTxt, TextBlock sub,
        bool ready, bool optional, string indexLabel, string readySub, string emptySub)
    {
        if (ready)
        {
            card.BorderBrush = BrushOf(_dark ? "#3B5744" : "#B8D4C0");
            card.Background = BrushOf(_dark ? "#1E2620" : "#F8FCF9");
            dot.Background = BrushOf(_dark ? "#7CB48D" : "#4F7A5C");
            mark.Text = "✓";
            mark.Foreground = Brushes.White;
            tag.Background = BrushOf(_dark ? "#1F2E24" : "#E8F1EA");
            tagTxt.Text = "已收集";
            tagTxt.Foreground = BrushOf(_dark ? "#7CB48D" : "#3E6B4D");
            sub.Text = readySub;
            sub.Foreground = BrushOf(_dark ? "#B8C7BC" : "#496352");
        }
        else if (optional)
        {
            card.BorderBrush = BrushOf(_dark ? "#33302B" : "#E5E0D8");
            card.Background = BrushOf(_dark ? "#22201C" : "#FFFFFF");
            dot.Background = BrushOf(_dark ? "#2E2B26" : "#F0ECE6");
            mark.Text = indexLabel;
            mark.Foreground = BrushOf(_dark ? "#9D9589" : "#7A7369");
            tag.Background = BrushOf(_dark ? "#2E2B26" : "#F0ECE6");
            tagTxt.Text = "可为空";
            tagTxt.Foreground = BrushOf(_dark ? "#9D9589" : "#7A7369");
            sub.Text = emptySub;
            sub.Foreground = BrushOf(_dark ? "#847C71" : "#9A948A");
        }
        else
        {
            card.BorderBrush = BrushOf(_dark ? "#33302B" : "#E5E0D8");
            card.Background = BrushOf(_dark ? "#22201C" : "#FFFFFF");
            dot.Background = BrushOf(_dark ? "#3A241B" : "#FBECE5");
            mark.Text = indexLabel;
            mark.Foreground = BrushOf(_dark ? "#F0936F" : "#CC5A35");
            tag.Background = BrushOf(_dark ? "#3A241B" : "#FBECE5");
            tagTxt.Text = "必填";
            tagTxt.Foreground = BrushOf(_dark ? "#F0936F" : "#A8431F");
            sub.Text = emptySub;
            sub.Foreground = BrushOf(_dark ? "#847C71" : "#9A948A");
        }
    }

    private void RefreshDefaultFooter()
    {
        if (_snap.ShotReady && _snap.TableReady)
        {
            FooterHint.Text = _snap.BlueprintReady
                ? (_snap.PairedCount > 0 ? $"双屏已配对 {_snap.PairedCount} 项 · 可直接出报告" : "全部素材已齐 · 可打开对照台标点或直接出 H5")
                : "核心素材已齐（无图纸单屏模式）· 可直接出 H5";
        }
        else if (_snap.ShotReady)
        {
            FooterHint.Text = "还差「③ 数据表格」即可生成完整报告";
        }
        else if (_snap.TableReady)
        {
            FooterHint.Text = "还差「① 软件截图」即可点图联动（也可先出表）";
        }
        else
        {
            FooterHint.Text = "拖入文件或点击快捷收集 · 图纸可为空";
        }
    }

    public void ApplyTheme(bool dark)
    {
        _dark = dark;
        Shell.Background = BrushOf(dark ? "#1B1A17" : "#FBFAF7");
        Shell.BorderBrush = BrushOf(dark ? "#36322C" : "#E2DDD5");
        HeaderIconBox.Background = BrushOf(dark ? "#3A241B" : "#FBECE5");
        TitleText.Foreground = BrushOf(dark ? "#F2EEE7" : "#1D1B18");
        NameShot.Foreground = BrushOf(dark ? "#F2EEE7" : "#1D1B18");
        NameBlueprint.Foreground = BrushOf(dark ? "#F2EEE7" : "#1D1B18");
        NameTable.Foreground = BrushOf(dark ? "#F2EEE7" : "#1D1B18");
        ProgressTrack.Background = BrushOf(dark ? "#2E2B26" : "#EAE5DD");
        FooterHint.Foreground = BrushOf(dark ? "#8D8579" : "#8B847A");
        CollapseBtn.Foreground = BrushOf(dark ? "#BDB5A9" : "#5D5850");
        MainBtn.Foreground = BrushOf(dark ? "#BDB5A9" : "#5D5850");
        CloseBtn.Foreground = BrushOf(dark ? "#847C71" : "#9A948A");

        foreach (var b in new[] { BtnShotPick, BtnBpPick, BtnBpShot, BtnBpClear, BtnTablePick, BtnOpenMain })
        {
            b.Background = BrushOf(dark ? "#292621" : "#F3F0EA");
            b.Foreground = BrushOf(dark ? "#CFC8BC" : "#5D5850");
            b.BorderBrush = BrushOf(dark ? "#3C3730" : "#DED8CE");
        }
        ApplySnapshot();
    }

    /* ---- 拖动整个悬浮窗 ---- */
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
        if (!_moving && Math.Abs(dx) + Math.Abs(dy) > 3) _moving = true;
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

    /* ---- 按钮动作 ---- */
    private void CollapseBtn_Click(object sender, RoutedEventArgs e)
    {
        _collapsed = !_collapsed;
        SlotsPanel.Visibility = _collapsed ? Visibility.Collapsed : Visibility.Visible;
        CollapseBtn.Content = _collapsed ? "▸" : "▾";
        Height = _collapsed ? 104 : 286;
    }

    private void MainBtn_Click(object sender, RoutedEventArgs e) => OpenMainRequested?.Invoke();
    private void CloseBtn_Click(object sender, RoutedEventArgs e) { Hide(); UserClosed?.Invoke(); }
    private void BtnShotCapture_Click(object sender, RoutedEventArgs e) => CaptureShotRequested?.Invoke();
    private void BtnBpShot_Click(object sender, RoutedEventArgs e) => CaptureBlueprintRequested?.Invoke();
    private void BtnBpClear_Click(object sender, RoutedEventArgs e) => BlueprintClearRequested?.Invoke();
    private void BtnExportH5_Click(object sender, RoutedEventArgs e) => ExportH5Requested?.Invoke();

    private void BtnShotPick_Click(object sender, RoutedEventArgs e)
    {
        var dlg = new OpenFileDialog
        {
            Title = "选择测量软件截图",
            Filter = "图片文件|*.png;*.jpg;*.jpeg;*.bmp;*.webp;*.tif;*.tiff"
        };
        if (dlg.ShowDialog() == true) ShotFileSelected?.Invoke(dlg.FileName);
    }

    private void BtnBpPick_Click(object sender, RoutedEventArgs e)
    {
        var dlg = new OpenFileDialog
        {
            Title = "选择客户图纸（PDF / 图片）",
            Filter = "客户图纸 (PDF/图片)|*.pdf;*.png;*.jpg;*.jpeg;*.bmp;*.webp;*.tif;*.tiff|PDF 文档|*.pdf|图片|*.png;*.jpg;*.jpeg;*.bmp"
        };
        if (dlg.ShowDialog() == true) BlueprintFileSelected?.Invoke(dlg.FileName);
    }

    private void BtnTablePick_Click(object sender, RoutedEventArgs e)
    {
        var dlg = new OpenFileDialog
        {
            Title = "选择实测数据表格",
            Filter = "数据表格 (*.xlsx;*.csv;*.tsv;*.txt)|*.xlsx;*.csv;*.tsv;*.txt"
        };
        if (dlg.ShowDialog() == true) TableFileSelected?.Invoke(dlg.FileName);
    }

    private void BtnTablePaste_Click(object sender, RoutedEventArgs e)
    {
        try
        {
            if (Clipboard.ContainsText())
            {
                string txt = Clipboard.GetText();
                if (!string.IsNullOrWhiteSpace(txt))
                {
                    TableTextPasted?.Invoke(txt);
                    return;
                }
            }
            FlashStatus("剪贴板中没有表格文本，请先在 Excel / 测量软件中 Ctrl+C 复制");
        }
        catch (Exception ex)
        {
            FlashStatus("读取剪贴板失败：" + ex.Message);
        }
    }

    /* ---- 槽位级精准拖拽路由 ---- */
    private void Shell_DragEnter(object sender, DragEventArgs e)
    {
        if (!e.Data.GetDataPresent(DataFormats.FileDrop)) return;
        e.Effects = DragDropEffects.Copy;
        Shell.BorderBrush = BrushOf(_dark ? "#E07450" : "#CC5A35");
        FlashStatus("松手自动归类到对应素材槽（图片→截图 / PDF→图纸 / 表→数据）", sticky: true);
        e.Handled = true;
    }

    private void SlotShot_DragEnter(object sender, DragEventArgs e)
    {
        if (!e.Data.GetDataPresent(DataFormats.FileDrop)) return;
        e.Effects = DragDropEffects.Copy;
        SlotShot.BorderBrush = BrushOf("#CC5A35");
        FlashStatus("松手放入「① 软件截图」", sticky: true);
        e.Handled = true;
    }

    private void SlotBlueprint_DragEnter(object sender, DragEventArgs e)
    {
        if (!e.Data.GetDataPresent(DataFormats.FileDrop)) return;
        e.Effects = DragDropEffects.Copy;
        SlotBlueprint.BorderBrush = BrushOf("#CC5A35");
        FlashStatus("松手放入「② 客户图纸」", sticky: true);
        e.Handled = true;
    }

    private void SlotTable_DragEnter(object sender, DragEventArgs e)
    {
        if (!e.Data.GetDataPresent(DataFormats.FileDrop)) return;
        e.Effects = DragDropEffects.Copy;
        SlotTable.BorderBrush = BrushOf("#CC5A35");
        FlashStatus("松手放入「③ 数据表格」", sticky: true);
        e.Handled = true;
    }

    private void Shell_DragOver(object sender, DragEventArgs e)
    {
        e.Effects = e.Data.GetDataPresent(DataFormats.FileDrop) ? DragDropEffects.Copy : DragDropEffects.None;
        e.Handled = true;
    }

    private void Shell_DragLeave(object sender, DragEventArgs e)
    {
        Shell.BorderBrush = BrushOf(_dark ? "#36322C" : "#E2DDD5");
        ApplySnapshot();
    }

    private void Slot_DragLeave(object sender, DragEventArgs e) => ApplySnapshot();

    private void SlotShot_Drop(object sender, DragEventArgs e)
    {
        HandleDrop(e, preferredSlot: "shot");
        e.Handled = true;
    }

    private void SlotBlueprint_Drop(object sender, DragEventArgs e)
    {
        HandleDrop(e, preferredSlot: "blueprint");
        e.Handled = true;
    }

    private void SlotTable_Drop(object sender, DragEventArgs e)
    {
        HandleDrop(e, preferredSlot: "table");
        e.Handled = true;
    }

    private void Shell_Drop(object sender, DragEventArgs e)
    {
        HandleDrop(e, preferredSlot: "auto");
        e.Handled = true;
    }

    private void HandleDrop(DragEventArgs e, string preferredSlot)
    {
        Shell.BorderBrush = BrushOf(_dark ? "#36322C" : "#E2DDD5");
        ApplySnapshot();
        if (!e.Data.GetDataPresent(DataFormats.FileDrop) || e.Data.GetData(DataFormats.FileDrop) is not string[] files)
            return;

        bool handled = false;
        foreach (string file in files)
        {
            string ext = Path.GetExtension(file).ToLowerInvariant();
            if (TableExts.Contains(ext))
            {
                TableFileSelected?.Invoke(file);
                handled = true;
            }
            else if (PdfExts.Contains(ext))
            {
                BlueprintFileSelected?.Invoke(file);
                handled = true;
            }
            else if (ImageExts.Contains(ext))
            {
                if (preferredSlot == "blueprint") BlueprintFileSelected?.Invoke(file);
                else ShotFileSelected?.Invoke(file);
                handled = true;
            }
        }
        if (!handled) FlashStatus("支持拖入图片、PDF图纸、CSV / XLSX 数据表");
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
