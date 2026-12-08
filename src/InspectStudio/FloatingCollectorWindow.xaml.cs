using System.IO;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Threading;
using Microsoft.Win32;

namespace InspectStudio;

public sealed record ViewBrief(
    string Id,
    string Name,
    int ShotCount,
    int ItemCount,
    int MaxTrials,
    bool Ready);

public sealed record CollectorProgressSnapshot(
    string ActiveViewId,
    string ActiveViewName,
    List<ViewBrief> Views,
    bool ShotReady,
    int ShotCount,
    string ShotInfo,
    bool BlueprintReady,
    string BlueprintInfo,
    bool TableReady,
    string TableInfo,
    int ItemCount,
    int MaxTrials,
    int TotalItemsAllViews,
    bool AnyViewReady,
    bool JxReady = false,
    int JxCount = 0,
    string JxInfo = "");

/// <summary>
/// 风格 B 超薄单行悬浮进度条（48px 高）：
/// - 支持 正面 / 侧面 / 反面 多测量面实时切换与「+ 下一面」快捷新增
/// - 截图存当前面素材库、图纸全项目共享（可为空）、CSV/XLSX 支持拖拽或点击一键粘贴剪贴板、支持 .jx 闪测程序矢量层
/// </summary>
public partial class FloatingCollectorWindow : Window
{
    private static readonly string[] ImageExts = { ".png", ".jpg", ".jpeg", ".bmp", ".gif", ".webp", ".tif", ".tiff" };
    private static readonly string[] PdfExts = { ".pdf" };
    private static readonly string[] TableExts = { ".csv", ".tsv", ".txt", ".xlsx" };
    private static readonly string[] JxExts = { ".jx" };

    private Point _startScreen;
    private double _startLeft, _startTop;
    private bool _pressed, _moving, _dark;
    private DispatcherTimer? _toastTimer;
    private CollectorProgressSnapshot _snap = new(
        "v1", "正面", new List<ViewBrief>(), false, 0, "", false, "", false, "", 0, 0, 0, false);

    public event Action? CaptureShotRequested;
    public event Action<string>? ShotFileSelected;
    public event Action<string>? BlueprintFileSelected;
    public event Action? BlueprintClearRequested;
    public event Action<string>? TableFileSelected;
    public event Action<string>? TableTextPasted;
    public event Action<string>? JxFileSelected;
    public event Action? JxClearRequested;
    public event Action<string>? SwitchViewRequested;
    public event Action? AddNextViewRequested;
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
        double w = ActualWidth > 100 ? ActualWidth : 520;
        Left = Math.Max(wa.Left + 16, wa.Right - w - 24);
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
        bool curReady = shotOk && tblOk;
        bool canExport = curReady || _snap.AnyViewReady;

        // 0. 测量面切换胶囊
        string vName = string.IsNullOrWhiteSpace(_snap.ActiveViewName) ? "正面" : _snap.ActiveViewName;
        int vCount = Math.Max(1, _snap.Views.Count);
        TxtViewName.Text = vCount > 1 ? $"{vName} ({vCount}面)" : vName;
        ChipView.Background = BrushOf(_dark ? "#1E293B" : "#E6EFFB");
        ChipView.BorderBrush = BrushOf(_dark ? "#334155" : "#C4D8F2");
        ChipView.Foreground = BrushOf(_dark ? "#F1F5F9" : "#0F172A");

        // 1. 当前面截图/原图胶囊（缺失时明确标橙「缺实测图」）
        int sc = Math.Max(_snap.ShotCount, shotOk ? 1 : 0);
        TxtShot.Text = shotOk ? $"图片 ×{sc} ✓" : "缺实测图";
        ChipShot.ToolTip = shotOk
            ? $"【{vName}】已有 {sc} 张实测图（最新：{_snap.ShotInfo}）· 左键选图/BMP，右键框选截屏"
            : $"【{vName}】缺少必需文件：测量截图 / 原图 BMP · 左键选本地图，右键框选截屏，或直接拖图进来";
        StyleChip(ChipShot, DotShot, ready: shotOk, optional: false);

        // 2. 共享客户图纸（可为空）
        TxtBlueprint.Text = bpOk ? "图纸 ✓" : "+图纸(可选)";
        ChipBlueprint.ToolTip = bpOk
            ? $"共享客户图纸：{_snap.BlueprintInfo} · 左键更换，右键清空"
            : "可选（可为空 · 正/侧面共享）：点击从文件夹选择客户图纸 PDF/图片";
        StyleChip(ChipBlueprint, DotBlueprint, ready: bpOk, optional: true);

        // 3. 当前面数据表胶囊（缺失时明确标橙「缺数据表」）
        if (tblOk)
        {
            TxtTable.Text = _snap.MaxTrials >= 2
                ? $"{_snap.ItemCount}项×{_snap.MaxTrials}次 ✓"
                : $"{_snap.ItemCount}项 ✓";
        }
        else
        {
            TxtTable.Text = "缺数据表";
        }
        ChipTable.ToolTip = tblOk
            ? $"【{vName}】已导入：{_snap.TableInfo} · 左键粘贴替换，右键重选文件"
            : $"【{vName}】缺少必需文件：实测数据表（CSV/XLSX）· 左键粘贴剪贴板或选文件，也可直接拖表进来";
        StyleChip(ChipTable, DotTable, ready: tblOk, optional: false);

        // 3.5 当前面闪测程序 .jx 矢量层（可选）
        bool jxOk = _snap.JxReady || _snap.JxCount > 0;
        TxtJx.Text = jxOk ? $".jx {_snap.JxCount} ✓" : "+.jx";
        ChipJx.ToolTip = jxOk
            ? $"【{vName}】已载入 .jx 矢量程序：{_snap.JxInfo}（{_snap.JxCount} 个元素）· 左键更换，右键清空"
            : $"可选：为【{vName}】导入闪测仪保存的 .jx 程序文件，自动叠加可点选矢量层并关联表格";
        StyleChip(ChipJx, DotJx, ready: jxOk, optional: true);

        // 4. 当前面一旦收集了截图或表格，亮出「+ 下一面」方便立刻去测侧面！
        BtnNextFace.Visibility = (shotOk || tblOk) ? Visibility.Visible : Visibility.Collapsed;
        BtnNextFace.Background = BrushOf(_dark ? "#1E293B" : "#FFFFFF");
        BtnNextFace.BorderBrush = BrushOf(_dark ? "#334155" : "#CBDDF5");
        BtnNextFace.Foreground = BrushOf(_dark ? "#E2E8F0" : "#1E293B");

        // 5. 至少有一面核心素材齐全就亮出「⚡ 出报告」
        BtnExportH5.Visibility = canExport ? Visibility.Visible : Visibility.Collapsed;
        BtnExportH5.Background = BrushOf(_dark ? "#10B981" : "#059669");
        Shell.BorderBrush = BrushOf(canExport
            ? (_dark ? "#065F46" : "#6EE7B7")
            : (_dark ? "#334155" : "#CBDDF5"));
    }

    private void StyleChip(Button chip, System.Windows.Shapes.Ellipse dot, bool ready, bool optional)
    {
        if (ready)
        {
            chip.Background = BrushOf(_dark ? "#064E3B" : "#ECFDF5");
            chip.BorderBrush = BrushOf(_dark ? "#10B981" : "#6EE7B7");
            chip.Foreground = BrushOf(_dark ? "#6EE7B7" : "#059669");
            dot.Fill = BrushOf(_dark ? "#34D399" : "#059669");
        }
        else if (optional)
        {
            chip.Background = BrushOf(_dark ? "#1E293B" : "#FFFFFF");
            chip.BorderBrush = BrushOf(_dark ? "#334155" : "#D4E1F4");
            chip.Foreground = BrushOf(_dark ? "#94A3B8" : "#64748B");
            dot.Fill = BrushOf(_dark ? "#64748B" : "#94A3B8");
        }
        else
        {
            chip.Background = BrushOf(_dark ? "#451A03" : "#FFFBEB");
            chip.BorderBrush = BrushOf(_dark ? "#F59E0B" : "#FCD34D");
            chip.Foreground = BrushOf(_dark ? "#FCD34D" : "#B45309");
            dot.Fill = BrushOf(_dark ? "#FBBF24" : "#F59E0B");
        }
    }

    public void ApplyTheme(bool dark)
    {
        _dark = dark;
        Shell.Background = BrushOf(dark ? "#0F172A" : "#F2F7FE");
        DividerBar.Background = BrushOf(dark ? "#334155" : "#CBDDF5");
        MainBtn.Foreground = BrushOf(dark ? "#CBD5E1" : "#334155");
        CloseBtn.Foreground = BrushOf(dark ? "#94A3B8" : "#64748B");
        ToastPill.Background = BrushOf(dark ? "#1E3A8A" : "#EFF6FF");
        ToastText.Foreground = BrushOf(dark ? "#93C5FD" : "#1D4ED8");
        if (ViewMenuPopup != null) ViewMenuPopup.IsOpen = false;
        ApplySnapshot();
    }

    /* ---- 拖动悬浮条 ---- */
    private void Interactive_PreviewMouseDown(object sender, MouseButtonEventArgs e)
    {
        _pressed = false;
        Shell.ReleaseMouseCapture();
    }

    private void Shell_MouseLeftButtonDown(object sender, MouseButtonEventArgs e)
    {
        if (e.OriginalSource is DependencyObject d && FindAncestor<Button>(d) != null) return;
        ViewMenuPopup.IsOpen = false;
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

    /* ---- 液态玻璃测量面切换浮层 & 动作 ---- */
    private void ChipView_Click(object sender, RoutedEventArgs e)
    {
        if (ViewMenuPopup.IsOpen)
        {
            ViewMenuPopup.IsOpen = false;
            return;
        }

        ViewMenuShell.Background = BrushOf(_dark ? "#EB132036" : "#F5F9FF");
        ViewMenuShell.BorderBrush = BrushOf(_dark ? "#334155" : "#C6DAF4");
        ViewMenuStack.Children.Clear();

        var itemStyle = (Style)FindResource("GlassMenuItemBtn");
        var list = _snap.Views.Count > 0
            ? _snap.Views
            : new List<ViewBrief> { new(_snap.ActiveViewId, _snap.ActiveViewName, _snap.ShotCount, _snap.ItemCount, _snap.MaxTrials, _snap.ShotReady && _snap.TableReady) };

        foreach (var v in list)
        {
            bool isCur = v.Id == _snap.ActiveViewId;
            string detail = $"{v.ShotCount}图 · {v.ItemCount}项" + (v.MaxTrials >= 2 ? $"×{v.MaxTrials}次" : "");

            var row = new Grid();
            row.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
            row.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
            row.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });

            var dot = new System.Windows.Shapes.Ellipse
            {
                Width = 7,
                Height = 7,
                Margin = new Thickness(0, 0, 8, 0),
                VerticalAlignment = VerticalAlignment.Center,
                Fill = BrushOf(v.Ready ? "#10B981" : (isCur ? "#0284C7" : (_dark ? "#64748B" : "#94A3B8")))
            };
            Grid.SetColumn(dot, 0);
            row.Children.Add(dot);

            var leftStack = new StackPanel { Orientation = Orientation.Horizontal, VerticalAlignment = VerticalAlignment.Center };
            leftStack.Children.Add(new TextBlock
            {
                Text = v.Name,
                FontSize = 12,
                FontWeight = isCur ? FontWeights.Bold : FontWeights.SemiBold,
                Foreground = BrushOf(_dark ? "#F1F5F9" : "#0F172A"),
                VerticalAlignment = VerticalAlignment.Center
            });
            if (isCur)
            {
                leftStack.Children.Add(new Border
                {
                    CornerRadius = new CornerRadius(7),
                    Padding = new Thickness(6, 1, 6, 1),
                    Margin = new Thickness(6, 0, 0, 0),
                    Background = BrushOf(_dark ? "#2E38BDF8" : "#1F0284C7"),
                    VerticalAlignment = VerticalAlignment.Center,
                    Child = new TextBlock
                    {
                        Text = "当前",
                        FontSize = 10,
                        FontWeight = FontWeights.SemiBold,
                        Foreground = BrushOf(_dark ? "#7DD3FC" : "#0369A1")
                    }
                });
            }
            Grid.SetColumn(leftStack, 1);
            row.Children.Add(leftStack);

            var meta = new Border
            {
                CornerRadius = new CornerRadius(7),
                Padding = new Thickness(7, 2, 7, 2),
                Margin = new Thickness(12, 0, 0, 0),
                Background = BrushOf(_dark ? "#1E293B" : "#E8F0FC"),
                VerticalAlignment = VerticalAlignment.Center,
                Child = new TextBlock
                {
                    Text = detail,
                    FontSize = 10.5,
                    Foreground = BrushOf(_dark ? "#94A3B8" : "#475569")
                }
            };
            Grid.SetColumn(meta, 2);
            row.Children.Add(meta);

            var btn = new Button
            {
                Style = itemStyle,
                Content = row,
                Margin = new Thickness(0, 1, 0, 1),
                Background = isCur ? BrushOf(_dark ? "#2438BDF8" : "#180284C7") : Brushes.Transparent
            };
            string vid = v.Id;
            btn.Click += (_, _) =>
            {
                ViewMenuPopup.IsOpen = false;
                SwitchViewRequested?.Invoke(vid);
            };
            ViewMenuStack.Children.Add(btn);
        }

        ViewMenuStack.Children.Add(new Border
        {
            Height = 1,
            Margin = new Thickness(6, 5, 6, 5),
            Background = BrushOf(_dark ? "#263348" : "#DCE7F7")
        });

        var addRow = new StackPanel { Orientation = Orientation.Horizontal, VerticalAlignment = VerticalAlignment.Center };
        addRow.Children.Add(new TextBlock
        {
            Text = "＋",
            FontSize = 13,
            FontWeight = FontWeights.Bold,
            Foreground = BrushOf(_dark ? "#38BDF8" : "#0284C7"),
            Margin = new Thickness(0, 0, 6, 0),
            VerticalAlignment = VerticalAlignment.Center
        });
        addRow.Children.Add(new TextBlock
        {
            Text = "新增测量面（侧面 / 反面…）",
            FontSize = 12,
            FontWeight = FontWeights.SemiBold,
            Foreground = BrushOf(_dark ? "#7DD3FC" : "#0369A1"),
            VerticalAlignment = VerticalAlignment.Center
        });

        var addBtn = new Button
        {
            Style = itemStyle,
            Content = addRow,
            Margin = new Thickness(0, 1, 0, 0)
        };
        addBtn.Click += (_, _) =>
        {
            ViewMenuPopup.IsOpen = false;
            AddNextViewRequested?.Invoke();
        };
        ViewMenuStack.Children.Add(addBtn);

        ViewMenuPopup.IsOpen = true;
    }

    private void BtnNextFace_Click(object sender, RoutedEventArgs e) => AddNextViewRequested?.Invoke();
    private void ChipShot_Click(object sender, RoutedEventArgs e)
    {
        var dlg = new OpenFileDialog
        {
            Title = $"为【{_snap.ActiveViewName}】选择测量实景图片或原图 BMP",
            Filter = "测量图片 (*.bmp;*.png;*.jpg;*.jpeg;*.webp;*.tif;*.tiff)|*.bmp;*.png;*.jpg;*.jpeg;*.webp;*.tif;*.tiff|所有文件 (*.*)|*.*",
            Multiselect = true
        };
        if (dlg.ShowDialog() == true)
        {
            foreach (var f in dlg.FileNames) ShotFileSelected?.Invoke(f);
        }
    }
    private void ChipShot_RightClick(object sender, MouseButtonEventArgs e)
    {
        CaptureShotRequested?.Invoke();
        e.Handled = true;
    }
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
            Title = $"为【{_snap.ActiveViewName}】选择 CSV / Excel 检测结果表格",
            Filter = "检测数据表 (*.csv;*.xlsx;*.tsv;*.txt)|*.csv;*.xlsx;*.tsv;*.txt"
        };
        if (dlg.ShowDialog() == true) TableFileSelected?.Invoke(dlg.FileName);
    }

    private void ChipJx_Click(object sender, RoutedEventArgs e)
    {
        var dlg = new OpenFileDialog
        {
            Title = $"为【{_snap.ActiveViewName}】选择闪测仪程序文件 (.jx)",
            Filter = "闪测仪程序文件 (*.jx)|*.jx|XML / 所有文件 (*.*)|*.*"
        };
        if (dlg.ShowDialog() == true) JxFileSelected?.Invoke(dlg.FileName);
    }

    private void ChipJx_RightClick(object sender, MouseButtonEventArgs e)
    {
        if (!_snap.JxReady && _snap.JxCount <= 0) return;
        JxClearRequested?.Invoke();
        FlashStatus("已清空当前面 .jx 程序");
        e.Handled = true;
    }

    /* ---- 拖拽自动归类到当前测量面 ---- */
    private void Shell_DragEnter(object sender, DragEventArgs e)
    {
        if (!e.Data.GetDataPresent(DataFormats.FileDrop)) return;
        e.Effects = DragDropEffects.Copy;
        Shell.BorderBrush = BrushOf(_dark ? "#38BDF8" : "#2563EB");
        Shell.Background = BrushOf(_dark ? "#1E3A8A" : "#EFF6FF");
        FlashStatus($"松手导入到【{_snap.ActiveViewName}】", sticky: true);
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
            int imgCnt = 0, tblCnt = 0, pdfCnt = 0, jxCnt = 0;
            foreach (string f in files)
            {
                string ext = Path.GetExtension(f).ToLowerInvariant();
                if (JxExts.Contains(ext)) { JxFileSelected?.Invoke(f); jxCnt++; }
                else if (TableExts.Contains(ext)) { TableFileSelected?.Invoke(f); tblCnt++; }
                else if (PdfExts.Contains(ext)) { BlueprintFileSelected?.Invoke(f); pdfCnt++; }
                else if (ImageExts.Contains(ext)) { ShotFileSelected?.Invoke(f); imgCnt++; }
            }
            var parts = new List<string>();
            if (imgCnt > 0) parts.Add($"{imgCnt}张图");
            if (jxCnt > 0) parts.Add($"{jxCnt}份.jx");
            if (tblCnt > 0) parts.Add($"{tblCnt}份表");
            if (pdfCnt > 0) parts.Add($"{pdfCnt}份图纸");
            if (parts.Count > 0)
            {
                bool hasShot = _snap.ShotReady || _snap.ShotCount > 0 || imgCnt > 0;
                bool hasTbl = _snap.TableReady || tblCnt > 0;
                var stillMiss = new List<string>();
                if (!hasShot) stillMiss.Add("实测截图");
                if (!hasTbl) stillMiss.Add("数据表(CSV/XLSX)");
                string suffix = stillMiss.Count > 0
                    ? " · 还缺：" + string.Join("、", stillMiss)
                    : " · 必需素材已齐，可出报告";
                FlashStatus($"【{_snap.ActiveViewName}】已收 " + string.Join("+", parts) + suffix);
            }
            else
            {
                FlashStatus("支持拖入：实测图(BMP/PNG)、数据表(CSV/XLSX)、图纸(PDF)、.jx");
            }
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
