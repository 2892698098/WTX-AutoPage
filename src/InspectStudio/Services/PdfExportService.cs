using System.IO;
using System.Text;
using System.Windows;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;

namespace InspectStudio.Services;

/// <summary>
/// Renders print-first HTML documents to vector A4 PDF files using an offscreen
/// WebView2 instance sharing InspectStudio's CoreWebView2Environment (100% offline,
/// zero external browser dependencies, exact CSS @page & SVG vector fidelity).
/// </summary>
public static class PdfExportService
{
    public static async Task<(bool Ok, string Message, long SizeBytes)> RenderHtmlToPdfAsync(
        CoreWebView2Environment env,
        string html,
        string outputPdfPath,
        bool landscape = true,
        double pageWidthIn = 0,
        double pageHeightIn = 0)
    {
        if (string.IsNullOrWhiteSpace(html))
            return (false, "PDF 报告内容为空", 0);

        string fullOut = Path.GetFullPath(outputPdfPath);
        string? outDir = Path.GetDirectoryName(fullOut);
        if (!string.IsNullOrEmpty(outDir)) Directory.CreateDirectory(outDir);

        string tempHtml = Path.Combine(Path.GetTempPath(), $"inspectstudio_pdf_{Guid.NewGuid():N}.html");
        Window? host = null;
        WebView2? wv = null;

        try
        {
            await File.WriteAllTextAsync(tempHtml, html, new UTF8Encoding(false));

            bool customSize = pageWidthIn > 1.0 && pageHeightIn > 1.0;
            double pw = customSize ? pageWidthIn : (landscape ? 11.6929 : 8.2677);
            double ph = customSize ? pageHeightIn : (landscape ? 8.2677 : 11.6929);

            host = new Window
            {
                Width = customSize ? Math.Round(pw * 96.0) : (landscape ? 1123 : 794),
                Height = customSize ? Math.Round(ph * 96.0) : (landscape ? 794 : 1123),
                Left = -32000,
                Top = -32000,
                WindowStyle = WindowStyle.None,
                ResizeMode = ResizeMode.NoResize,
                ShowInTaskbar = false,
                ShowActivated = false,
                Title = "InspectStudio PDF Renderer"
            };
            wv = new WebView2();
            host.Content = wv;
            host.Show();

            await wv.EnsureCoreWebView2Async(env);
            var core = wv.CoreWebView2;

            var navTcs = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
            void OnNavDone(object? s, CoreWebView2NavigationCompletedEventArgs e)
            {
                navTcs.TrySetResult(e.IsSuccess);
            }
            core.NavigationCompleted += OnNavDone;
            try
            {
                core.Navigate(new Uri(tempHtml).AbsoluteUri);
                using var navCts = new CancellationTokenSource(TimeSpan.FromSeconds(25));
                using (navCts.Token.Register(() => navTcs.TrySetResult(false)))
                {
                    bool navOk = await navTcs.Task;
                    if (!navOk) return (false, "PDF 排版页面加载失败或超时", 0);
                }
            }
            finally
            {
                core.NavigationCompleted -= OnNavDone;
            }

            // Wait for fonts & embedded images to finish decoding before vector print capture.
            var deadline = Environment.TickCount64 + 6000;
            while (Environment.TickCount64 < deadline)
            {
                string ready = await core.ExecuteScriptAsync("Boolean(window.__pdfReady)");
                if (ready == "true") break;
                await Task.Delay(60);
            }
            await Task.Delay(80);

            var ps = env.CreatePrintSettings();
            ps.Orientation = (pw >= ph) ? CoreWebView2PrintOrientation.Landscape : CoreWebView2PrintOrientation.Portrait;
            ps.PageWidth = pw;
            ps.PageHeight = ph;
            ps.MarginTop = 0;
            ps.MarginBottom = 0;
            ps.MarginLeft = 0;
            ps.MarginRight = 0;
            ps.ShouldPrintBackgrounds = true;
            ps.ShouldPrintHeaderAndFooter = false;
            ps.ShouldPrintSelectionOnly = false;
            ps.ScaleFactor = 1.0;

            bool printed = await core.PrintToPdfAsync(fullOut, ps);
            if (!printed || !File.Exists(fullOut))
                return (false, "WebView2 生成 PDF 失败，请检查目标路径写入权限或文件是否被占用", 0);

            long size = new FileInfo(fullOut).Length;
            return (true, "OK", size);
        }
        catch (Exception ex)
        {
            return (false, "PDF 导出异常：" + ex.Message, 0);
        }
        finally
        {
            try { wv?.Dispose(); } catch { }
            try { host?.Close(); } catch { }
            try { if (File.Exists(tempHtml)) File.Delete(tempHtml); } catch { }
        }
    }
}
