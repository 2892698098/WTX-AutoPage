using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Spreadsheet;

namespace InspectStudio.Services;

public sealed record SpreadsheetResult(
    bool Ok,
    string FileName,
    string SheetName,
    int RowCount,
    int ColCount,
    string Text,
    string Message);

/// <summary>
/// 零外部依赖的本地图纸 PDF 渲染（Windows 原生 WinRT Windows.Data.Pdf）
/// 及纯 C# 本地 Excel (.xlsx) / CSV / TSV 表格读取（已移除 Python/RapidOCR 运行时，大幅瘦身）。
/// </summary>
public static class DrawingOcrService
{
    private static readonly Regex CellColRegex = new("^[A-Za-z]+", RegexOptions.Compiled);

    private static readonly string PdfRenderScriptBase64 = Convert.ToBase64String(Encoding.Unicode.GetBytes("""
        $ErrorActionPreference = 'Stop'
        $pdfPath = $env:IS_PDF_IN
        $outPng = $env:IS_PDF_OUT
        $reqPage = 0
        [void][int]::TryParse($env:IS_PDF_PAGE, [ref]$reqPage)
        Add-Type -AssemblyName System.Runtime.WindowsRuntime
        $asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
        $asTaskAction  = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncAction' })[0]
        function AwaitOp($op, $resType) { $m = $asTaskGeneric.MakeGenericMethod($resType); $t = $m.Invoke($null, @($op)); $t.Wait(); return $t.Result }
        function AwaitAct($act) { $t = $asTaskAction.Invoke($null, @($act)); $t.Wait() }
        $sf = AwaitOp ([Windows.Storage.StorageFile, Windows.Storage, ContentType=WindowsRuntime]::GetFileFromPathAsync($pdfPath)) ([Windows.Storage.StorageFile])
        $doc = AwaitOp ([Windows.Data.Pdf.PdfDocument, Windows.Data.Pdf, ContentType=WindowsRuntime]::LoadFromFileAsync($sf)) ([Windows.Data.Pdf.PdfDocument])
        $pages = [int]$doc.PageCount
        if ($pages -le 0) { throw 'PDF 不包含可渲染页面' }
        $idx = [Math]::Max(0, [Math]::Min($pages - 1, $reqPage))
        $page = $doc.GetPage([uint32]$idx)
        try {
            $opts = [Windows.Data.Pdf.PdfPageRenderOptions, Windows.Data.Pdf, ContentType=WindowsRuntime]::new()
            $maxDim = [Math]::Max($page.Size.Width, $page.Size.Height)
            $scale = if ($maxDim -gt 0) { [Math]::Min(2200.0 / $maxDim, 2.5) } else { 2.0 }
            $dw = [uint32][Math]::Max(1, [Math]::Round($page.Size.Width * $scale))
            $dh = [uint32][Math]::Max(1, [Math]::Round($page.Size.Height * $scale))
            $opts.DestinationWidth = $dw
            $opts.DestinationHeight = $dh
            $stream = [Windows.Storage.Streams.InMemoryRandomAccessStream, Windows.Storage.Streams, ContentType=WindowsRuntime]::new()
            try {
                AwaitAct ($page.RenderToStreamAsync($stream, $opts))
                $netStream = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($stream)
                $fs = [System.IO.File]::Create($outPng)
                try { $netStream.CopyTo($fs) } finally { $fs.Dispose(); $netStream.Dispose() }
            } finally { $stream.Dispose() }
            Write-Output "PAGES=$pages;W=$dw;H=$dh"
        } finally { $page.Dispose() }
        """));

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern int MultiByteToWideChar(
        uint codePage,
        uint dwFlags,
        byte[] lpMultiByteStr,
        int cbMultiByte,
        [Out] char[]? lpWideCharStr,
        int cchWideChar);

    public static async Task<string> RenderPdfPageAsync(
        string filePath,
        int page = 0,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(filePath) || !File.Exists(filePath))
            return JsonError("找不到 PDF 图纸文件：" + filePath);

        string tempDir = Path.Combine(Path.GetTempPath(), "InspectStudio", "pdf-render");
        Directory.CreateDirectory(tempDir);
        string tempPng = Path.Combine(tempDir, $"page-{Guid.NewGuid():N}.png");

        try
        {
            string psExe = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.System),
                "WindowsPowerShell", "v1.0", "powershell.exe");
            if (!File.Exists(psExe)) psExe = "powershell.exe";

            var psi = new ProcessStartInfo
            {
                FileName = psExe,
                UseShellExecute = false,
                CreateNoWindow = true,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                StandardOutputEncoding = Encoding.UTF8,
                StandardErrorEncoding = Encoding.UTF8,
            };
            psi.ArgumentList.Add("-NoProfile");
            psi.ArgumentList.Add("-NonInteractive");
            psi.ArgumentList.Add("-WindowStyle");
            psi.ArgumentList.Add("Hidden");
            psi.ArgumentList.Add("-EncodedCommand");
            psi.ArgumentList.Add(PdfRenderScriptBase64);
            psi.Environment["IS_PDF_IN"] = Path.GetFullPath(filePath);
            psi.Environment["IS_PDF_PAGE"] = Math.Max(0, page).ToString();
            psi.Environment["IS_PDF_OUT"] = tempPng;

            using var proc = Process.Start(psi);
            if (proc == null)
                return JsonError("无法启动 Windows 原生 PDF 渲染进程");

            var stdoutTask = proc.StandardOutput.ReadToEndAsync(ct);
            var stderrTask = proc.StandardError.ReadToEndAsync(ct);

            using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(ct);
            timeoutCts.CancelAfter(30_000);

            try
            {
                await proc.WaitForExitAsync(timeoutCts.Token);
            }
            catch (OperationCanceledException)
            {
                try { proc.Kill(entireProcessTree: true); } catch { }
                return JsonError("PDF 渲染超时（>30 秒），建议将图纸导出为 PNG/JPG 后重试");
            }

            string stdout = (await stdoutTask).Trim();
            string stderr = (await stderrTask).Trim();

            if (proc.ExitCode != 0 || !File.Exists(tempPng))
            {
                string detail = string.IsNullOrWhiteSpace(stderr) ? stdout : stderr;
                if (detail.Length > 360) detail = detail[^360..];
                return JsonError($"PDF 渲染失败：{detail}");
            }

            int pages = 1, w = 0, h = 0;
            var metaMatch = Regex.Match(stdout, @"PAGES=(\d+);W=(\d+);H=(\d+)");
            if (metaMatch.Success)
            {
                int.TryParse(metaMatch.Groups[1].Value, out pages);
                int.TryParse(metaMatch.Groups[2].Value, out w);
                int.TryParse(metaMatch.Groups[3].Value, out h);
            }

            byte[] pngBytes = await File.ReadAllBytesAsync(tempPng, ct);
            string dataUri = "data:image/png;base64," + Convert.ToBase64String(pngBytes);
            return JsonSerializer.Serialize(new
            {
                ok = true,
                preview_uri = dataUri,
                source_meta = new { pdf_pages = pages, width = w, height = h }
            });
        }
        catch (Exception ex)
        {
            return JsonError("调用 Windows 原生 PDF 渲染失败：" + ex.Message);
        }
        finally
        {
            try { if (File.Exists(tempPng)) File.Delete(tempPng); } catch { }
        }
    }

    public static async Task<string> RenderPdfBase64PageAsync(
        string filename,
        string dataBase64,
        int page = 0,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(dataBase64))
            return JsonError("上传内容为空");

        int comma = dataBase64.IndexOf(',');
        string rawB64 = comma >= 0 ? dataBase64[(comma + 1)..] : dataBase64;
        byte[] bytes;
        try { bytes = Convert.FromBase64String(rawB64); }
        catch { return JsonError("Base64 数据解码失败"); }

        string ext = Path.GetExtension(filename ?? "").ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(ext)) ext = ".pdf";
        if (ext != ".pdf")
            return JsonError("仅 PDF 图纸需调用原生渲染，图片文件可直接载入");

        string tempDir = Path.Combine(Path.GetTempPath(), "InspectStudio", "pdf-uploads");
        Directory.CreateDirectory(tempDir);
        string safeBase = string.Concat(
            Path.GetFileNameWithoutExtension(filename ?? "drawing")
                .Split(Path.GetInvalidFileNameChars()));
        if (string.IsNullOrWhiteSpace(safeBase)) safeBase = "drawing";
        string tempFile = Path.Combine(tempDir, $"{safeBase}_{Guid.NewGuid():N}.pdf");

        try
        {
            await File.WriteAllBytesAsync(tempFile, bytes, ct);
            return await RenderPdfPageAsync(tempFile, page, ct);
        }
        finally
        {
            try { if (File.Exists(tempFile)) File.Delete(tempFile); } catch { }
        }
    }

    public static SpreadsheetResult ReadSpreadsheetFile(string filePath)
    {
        try
        {
            if (!File.Exists(filePath))
                return new SpreadsheetResult(false, Path.GetFileName(filePath), "", 0, 0, "", "找不到表格文件");
            byte[] bytes = File.ReadAllBytes(filePath);
            return ReadSpreadsheetBytes(Path.GetFileName(filePath), bytes);
        }
        catch (Exception ex)
        {
            return new SpreadsheetResult(false, Path.GetFileName(filePath), "", 0, 0, "", "读取表格失败：" + ex.Message);
        }
    }

    public static SpreadsheetResult ReadSpreadsheetBytes(string fileName, byte[] bytes)
    {
        string ext = Path.GetExtension(fileName ?? "").ToLowerInvariant();
        try
        {
            if (ext == ".xlsx")
                return ParseXlsxBytes(fileName ?? "table.xlsx", bytes);

            if (ext == ".xls")
                return new SpreadsheetResult(false, fileName ?? "table.xls", "", 0, 0, "",
                    "旧版二进制 .xls 请另存为 .xlsx 或 .csv，或在 Excel 中复制后直接按 Ctrl+V 粘贴表格");

            string text = DecodeTextSmart(bytes);
            var lines = text.Split(new[] { "\r\n", "\n" }, StringSplitOptions.RemoveEmptyEntries);
            int maxCols = lines.Take(20).Select(l => l.Split(new[] { '\t', ',' }).Length).DefaultIfEmpty(0).Max();
            return new SpreadsheetResult(true, fileName ?? "table.csv", "CSV/文本表", lines.Length, maxCols, text, "");
        }
        catch (Exception ex)
        {
            return new SpreadsheetResult(false, fileName ?? "", "", 0, 0, "", "解析表格失败：" + ex.Message);
        }
    }

    private static SpreadsheetResult ParseXlsxBytes(string fileName, byte[] bytes)
    {
        using var ms = new MemoryStream(bytes, writable: false);
        using var doc = SpreadsheetDocument.Open(ms, false);
        var wbPart = doc.WorkbookPart;
        var sheets = wbPart?.Workbook?.Sheets?.Elements<Sheet>().ToList();
        if (wbPart == null || sheets == null || sheets.Count == 0)
            return new SpreadsheetResult(false, fileName, "", 0, 0, "", "Excel 工作簿不包含工作表");

        var sharedStrings = ReadSharedStrings(wbPart);

        string bestSheetName = "";
        List<List<string>>? bestRows = null;
        int bestScore = -1;

        foreach (var sheet in sheets)
        {
            string? relId = sheet.Id?.Value;
            if (string.IsNullOrEmpty(relId)) continue;
            if (wbPart.GetPartById(relId) is not WorksheetPart wsPart) continue;
            var rows = ExtractSheetRows(wsPart, sharedStrings);
            int score = rows.Sum(r => r.Count(c => !string.IsNullOrWhiteSpace(c)));
            if (score > bestScore)
            {
                bestScore = score;
                bestRows = rows;
                bestSheetName = sheet.Name?.Value ?? "Sheet1";
            }
        }

        if (bestRows == null || bestRows.Count == 0)
            return new SpreadsheetResult(false, fileName, bestSheetName, 0, 0, "", "工作表内容为空");

        int maxCols = bestRows.Max(r => r.Count);
        var sb = new StringBuilder();
        foreach (var row in bestRows)
        {
            for (int i = 0; i < row.Count; i++)
            {
                if (i > 0) sb.Append('\t');
                sb.Append(row[i]);
            }
            sb.Append('\n');
        }

        return new SpreadsheetResult(true, fileName, bestSheetName, bestRows.Count, maxCols, sb.ToString(), "");
    }

    private static string[] ReadSharedStrings(WorkbookPart wbPart)
    {
        var sst = wbPart.SharedStringTablePart?.SharedStringTable;
        if (sst == null) return Array.Empty<string>();
        var list = new List<string>();
        foreach (var si in sst.Elements<SharedStringItem>())
            list.Add(si.InnerText ?? "");
        return list.ToArray();
    }

    private static List<List<string>> ExtractSheetRows(WorksheetPart wsPart, string[] sharedStrings)
    {
        var result = new List<List<string>>();
        var sheetData = wsPart.Worksheet?.GetFirstChild<SheetData>();
        if (sheetData == null) return result;

        foreach (var row in sheetData.Elements<Row>())
        {
            var cells = new List<string>();
            int cursor = 0;
            foreach (var cell in row.Elements<Cell>())
            {
                int colIdx = cursor;
                string? cref = cell.CellReference?.Value;
                if (!string.IsNullOrEmpty(cref))
                {
                    int parsed = ColumnIndexFromReference(cref);
                    if (parsed >= 0) colIdx = parsed;
                }
                while (cells.Count < colIdx) cells.Add("");
                string val = SanitizeCell(ReadCellText(cell, sharedStrings));
                if (colIdx < cells.Count) cells[colIdx] = val;
                else cells.Add(val);
                cursor = colIdx + 1;
            }
            while (cells.Count > 0 && string.IsNullOrWhiteSpace(cells[^1]))
                cells.RemoveAt(cells.Count - 1);
            if (cells.Count > 0) result.Add(cells);
        }
        return result;
    }

    private static int ColumnIndexFromReference(string cellRef)
    {
        var m = CellColRegex.Match(cellRef);
        if (!m.Success) return -1;
        int col = 0;
        foreach (char ch in m.Value.ToUpperInvariant())
            col = col * 26 + (ch - 'A' + 1);
        return col - 1;
    }

    private static string ReadCellText(Cell cell, string[] sharedStrings)
    {
        if (cell.DataType != null)
        {
            var dt = cell.DataType.Value;
            if (dt == CellValues.SharedString)
            {
                if (int.TryParse(cell.CellValue?.Text, out int idx) && idx >= 0 && idx < sharedStrings.Length)
                    return sharedStrings[idx];
                return "";
            }
            if (dt == CellValues.InlineString)
                return cell.InlineString?.InnerText ?? "";
            if (dt == CellValues.Boolean)
                return cell.CellValue?.Text == "1" ? "TRUE" : "FALSE";
        }
        return cell.CellValue?.Text ?? cell.InnerText ?? "";
    }

    private static string SanitizeCell(string s) =>
        string.IsNullOrEmpty(s) ? "" : s.Replace('\r', ' ').Replace('\n', ' ').Replace('\t', ' ').Trim();

    private static string DecodeTextSmart(byte[] bytes)
    {
        if (bytes.Length == 0) return "";
        if (bytes.Length >= 3 && bytes[0] == 0xEF && bytes[1] == 0xBB && bytes[2] == 0xBF)
            return Encoding.UTF8.GetString(bytes, 3, bytes.Length - 3);
        if (bytes.Length >= 2 && bytes[0] == 0xFF && bytes[1] == 0xFE)
            return Encoding.Unicode.GetString(bytes, 2, bytes.Length - 2);
        if (bytes.Length >= 2 && bytes[0] == 0xFE && bytes[1] == 0xFF)
            return Encoding.BigEndianUnicode.GetString(bytes, 2, bytes.Length - 2);

        try { return new UTF8Encoding(false, throwOnInvalidBytes: true).GetString(bytes); }
        catch { return DecodeWindowsCodePage(bytes, 936); }
    }

    private static string DecodeWindowsCodePage(byte[] bytes, uint codePage)
    {
        try
        {
            int len = MultiByteToWideChar(codePage, 0, bytes, bytes.Length, null, 0);
            if (len > 0)
            {
                var chars = new char[len];
                MultiByteToWideChar(codePage, 0, bytes, bytes.Length, chars, len);
                return new string(chars);
            }
        }
        catch { }
        return Encoding.UTF8.GetString(bytes);
    }

    private static string JsonError(string message) =>
        JsonSerializer.Serialize(new { ok = false, message });
}
