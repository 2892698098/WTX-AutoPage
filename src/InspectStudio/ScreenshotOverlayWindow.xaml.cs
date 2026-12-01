using System.IO;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Media.Imaging;

namespace InspectStudio;

/// <summary>纯 Win32 GDI32 + WPF 无 System.Drawing 依赖的高清多屏区域截屏。</summary>
public partial class ScreenshotOverlayWindow : Window
{
    private const int SM_XVIRTUALSCREEN = 76;
    private const int SM_YVIRTUALSCREEN = 77;
    private const int SM_CXVIRTUALSCREEN = 78;
    private const int SM_CYVIRTUALSCREEN = 79;
    private const int SRCCOPY = 0x00CC0020;
    private const int CAPTUREBLT = 0x40000000;

    [DllImport("user32.dll")] private static extern int GetSystemMetrics(int nIndex);
    [DllImport("user32.dll")] private static extern IntPtr GetDC(IntPtr hWnd);
    [DllImport("user32.dll")] private static extern int ReleaseDC(IntPtr hWnd, IntPtr hDC);
    [DllImport("gdi32.dll")] private static extern IntPtr CreateCompatibleDC(IntPtr hDC);
    [DllImport("gdi32.dll")] private static extern IntPtr CreateCompatibleBitmap(IntPtr hDC, int nWidth, int nHeight);
    [DllImport("gdi32.dll")] private static extern IntPtr SelectObject(IntPtr hDC, IntPtr hObject);
    [DllImport("gdi32.dll")] private static extern bool BitBlt(IntPtr hdcDest, int nXDest, int nYDest, int nWidth, int nHeight, IntPtr hdcSrc, int nXSrc, int nYSrc, int dwRop);
    [DllImport("gdi32.dll")] private static extern bool DeleteObject(IntPtr hObject);
    [DllImport("gdi32.dll")] private static extern bool DeleteDC(IntPtr hDC);

    private readonly string _outputDir;
    private readonly string _prefix;
    private Point _start, _current;
    private bool _dragging, _capturing;

    public event Action<string, int, int>? Captured;

    public ScreenshotOverlayWindow(string outputDir, string prefix = "软件截图", string? guideText = null)
    {
        InitializeComponent();
        _outputDir = outputDir;
        _prefix = prefix;
        if (!string.IsNullOrWhiteSpace(guideText)) GuideLabel.Text = guideText;
        Directory.CreateDirectory(_outputDir);
        Left = SystemParameters.VirtualScreenLeft;
        Top = SystemParameters.VirtualScreenTop;
        Width = SystemParameters.VirtualScreenWidth;
        Height = SystemParameters.VirtualScreenHeight;
        Loaded += (_, _) => { Activate(); Focus(); };
        PreviewKeyDown += (_, e) => { if (e.Key == Key.Escape) Close(); };
        MouseLeftButtonDown += OnDown;
        MouseMove += OnMove;
        MouseLeftButtonUp += OnUp;
    }

    private void OnDown(object sender, MouseButtonEventArgs e)
    {
        if (e.ChangedButton != MouseButton.Left || _capturing) return;
        _dragging = true;
        _start = e.GetPosition(Root);
        _current = _start;
        Sel.Visibility = Visibility.Visible;
        SizeText.Visibility = Visibility.Visible;
        UpdateSelection();
        CaptureMouse();
    }

    private void OnMove(object sender, MouseEventArgs e)
    {
        if (!_dragging) return;
        _current = e.GetPosition(Root);
        UpdateSelection();
    }

    private void UpdateSelection()
    {
        double x = Math.Min(_start.X, _current.X), y = Math.Min(_start.Y, _current.Y);
        double w = Math.Abs(_current.X - _start.X), h = Math.Abs(_current.Y - _start.Y);
        Sel.Margin = new Thickness(x, y, 0, 0);
        Sel.Width = w;
        Sel.Height = h;
        SizeText.Text = $"{Math.Round(w)} × {Math.Round(h)}";
        SizeText.Margin = new Thickness(x, Math.Max(4, y - 26), 0, 0);
        SizeText.HorizontalAlignment = HorizontalAlignment.Left;
        SizeText.VerticalAlignment = VerticalAlignment.Top;
    }

    private async void OnUp(object sender, MouseButtonEventArgs e)
    {
        if (!_dragging || _capturing) return;
        _dragging = false;
        ReleaseMouseCapture();
        var p1 = PointToScreen(_start);
        var p2 = PointToScreen(_current);
        int x = (int)Math.Round(Math.Min(p1.X, p2.X));
        int y = (int)Math.Round(Math.Min(p1.Y, p2.Y));
        int w = (int)Math.Round(Math.Abs(p2.X - p1.X));
        int h = (int)Math.Round(Math.Abs(p2.Y - p1.Y));
        if (w < 8 || h < 8) { Close(); return; }

        _capturing = true;
        Hide();
        await Task.Delay(130);
        try
        {
            int vx = GetSystemMetrics(SM_XVIRTUALSCREEN), vy = GetSystemMetrics(SM_YVIRTUALSCREEN);
            int vw = GetSystemMetrics(SM_CXVIRTUALSCREEN), vh = GetSystemMetrics(SM_CYVIRTUALSCREEN);
            x = Math.Max(vx, x);
            y = Math.Max(vy, y);
            w = Math.Min(w, vx + vw - x);
            h = Math.Min(h, vy + vh - y);
            if (w > 0 && h > 0)
            {
                var bmpSrc = CaptureRegion(x, y, w, h);
                if (bmpSrc != null)
                {
                    string path = Path.Combine(_outputDir, $"{_prefix}_{DateTime.Now:yyyyMMdd_HHmmss_fff}.png");
                    var enc = new PngBitmapEncoder();
                    enc.Frames.Add(BitmapFrame.Create(bmpSrc));
                    using (var fs = File.Create(path)) enc.Save(fs);
                    try { Clipboard.SetImage(bmpSrc); } catch { }
                    Captured?.Invoke(path, w, h);
                }
            }
        }
        catch (Exception ex)
        {
            App.Log("screenshot", ex);
        }
        finally
        {
            Close();
        }
    }

    private static BitmapSource? CaptureRegion(int x, int y, int w, int h)
    {
        IntPtr hdcScreen = GetDC(IntPtr.Zero);
        if (hdcScreen == IntPtr.Zero) return null;
        IntPtr hdcMem = IntPtr.Zero;
        IntPtr hBitmap = IntPtr.Zero;
        IntPtr hOld = IntPtr.Zero;
        try
        {
            hdcMem = CreateCompatibleDC(hdcScreen);
            hBitmap = CreateCompatibleBitmap(hdcScreen, w, h);
            hOld = SelectObject(hdcMem, hBitmap);
            BitBlt(hdcMem, 0, 0, w, h, hdcScreen, x, y, SRCCOPY | CAPTUREBLT);
            var src = Imaging.CreateBitmapSourceFromHBitmap(
                hBitmap, IntPtr.Zero, Int32Rect.Empty, BitmapSizeOptions.FromEmptyOptions());
            src.Freeze();
            return src;
        }
        finally
        {
            if (hOld != IntPtr.Zero && hdcMem != IntPtr.Zero) SelectObject(hdcMem, hOld);
            if (hBitmap != IntPtr.Zero) DeleteObject(hBitmap);
            if (hdcMem != IntPtr.Zero) DeleteDC(hdcMem);
            ReleaseDC(IntPtr.Zero, hdcScreen);
        }
    }
}
