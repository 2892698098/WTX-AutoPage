using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Spreadsheet;

namespace InspectStudio.Services;

public sealed record OcrRuntimeStatus(
    bool Available,
    bool Bundled,
    string PythonPath,
    string ScriptPath,
    string EngineLabel,
    string Message);

public sealed record SpreadsheetResult(
    bool Ok,
    string FileName,
    string SheetName,
    int RowCount,
    int ColCount,
    string Text,
    string Message);

/// <summary>
/// 纯本地离线图纸解析（内置 Python 3.12 + PyMuPDF + OpenCV + RapidOCR-ONNXRuntime）
/// 及零外部依赖的本地 Excel (.xlsx) / CSV / TSV 表格读取。
/// </summary>
public static class DrawingOcrService
{
    private static readonly Regex CellColRegex = new("^[A-Za-z]+", RegexOptions.Compiled);

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern int MultiByteToWideChar(
        uint codePage,
        uint dwFlags,
        byte[] lpMultiByteStr,
        int cbMultiByte,
        [Out] char[]? lpWideCharStr,
        int cchWideChar);

    public static OcrRuntimeStatus GetStatus()
    {
        string baseDir = AppContext.BaseDirectory;
        string bundledDir = Path.Combine(baseDir, "runtime", "ocr-python");
        string bundledPy = Path.Combine(bundledDir, "python.exe");
        string bundledCli = Path.Combine(bundledDir, "ocr_cli.py");

        if (File.Exists(bundledPy) && File.Exists(bundledCli))
        {
            return new OcrRuntimeStatus(
                Available: true,
                Bundled: true,
                PythonPath: bundledPy,
                ScriptPath: bundledCli,
                EngineLabel: "内置离线 RapidOCR + PyMuPDF",
                Message: "已就绪（随软件内置，100% 本地离线）");
        }

        string? script = FindFallbackScript(baseDir);
        string? sysPy = FindSystemPython();
        if (script != null && sysPy != null)
        {
            return new OcrRuntimeStatus(
                Available: true,
                Bundled: false,
                PythonPath: sysPy,
                ScriptPath: script,
                EngineLabel: "本机 Python + RapidOCR",
                Message: "已检测到本机离线识别环境");
        }

        return new OcrRuntimeStatus(
            Available: false,
            Bundled: false,
            PythonPath: "",
            ScriptPath: script ?? "",
            EngineLabel: "手动标点模式",
            Message: "未检测到内置 runtime\\ocr-python，可直接手动点选对照标注或导入实测表");
    }

    private static string? FindFallbackScript(string baseDir)
    {
        var candidates = new[]
        {
            Path.Combine(baseDir, "runtime", "ocr-python", "ocr_cli.py"),
            Path.GetFullPath(Path.Combine(baseDir, "..", "..", "..", "runtime", "ocr-python", "ocr_cli.py")),
            Path.GetFullPath(Path.Combine(baseDir, "..", "..", "..", "..", "src", "InspectStudio", "runtime", "ocr-python", "ocr_cli.py"))
        };
        return candidates.FirstOrDefault(File.Exists);
    }

    private static string? FindSystemPython()
    {
        string? pathEnv = Environment.GetEnvironmentVariable("PATH");
        if (string.IsNullOrWhiteSpace(pathEnv)) return null;
        foreach (string exe in new[] { "py.exe", "python.exe" })
        {
            foreach (string dir in pathEnv.Split(Path.PathSeparator, StringSplitOptions.RemoveEmptyEntries))
            {
                try
                {
                    string full = Path.Combine(dir.Trim(), exe);
                    if (File.Exists(full)) return full;
                }
                catch { }
            }
        }
        return null;
    }

    public static async Task<string> ParseDrawingAsync(
        string filePath,
        bool renderOnly = false,
        int page = 0,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(filePath) || !File.Exists(filePath))
            return JsonError("找不到图纸文件：" + filePath);

        var status = GetStatus();
        if (!status.Available)
            return JsonError(status.Message);

        string tempOut = Path.Combine(
            Path.GetTempPath(),
            "InspectStudio",
            $"ocr-{Guid.NewGuid():N}.json");
        Directory.CreateDirectory(Path.GetDirectoryName(tempOut)!);

        try
        {
            var psi = new ProcessStartInfo
            {
                FileName = status.PythonPath,
                UseShellExecute = false,
                CreateNoWindow = true,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                StandardOutputEncoding = Encoding.UTF8,
                StandardErrorEncoding = Encoding.UTF8,
                WorkingDirectory = Path.GetDirectoryName(status.ScriptPath) ?? AppContext.BaseDirectory
            };

            bool isPyLauncher = string.Equals(Path.GetFileName(status.PythonPath), "py.exe", StringComparison.OrdinalIgnoreCase);
            if (isPyLauncher) psi.ArgumentList.Add("-3");
            psi.ArgumentList.Add(status.ScriptPath);
            psi.ArgumentList.Add("--input");
            psi.ArgumentList.Add(filePath);
            psi.ArgumentList.Add("--mode");
            psi.ArgumentList.Add(renderOnly ? "render" : "parse");
            psi.ArgumentList.Add("--page");
            psi.ArgumentList.Add(Math.Max(0, page).ToString());
            psi.ArgumentList.Add("--out-json");
            psi.ArgumentList.Add(tempOut);

            psi.Environment["PYTHONUTF8"] = "1";
            psi.Environment["PYTHONIOENCODING"] = "utf-8";
            if (status.Bundled)
            {
                string pyHome = Path.GetDirectoryName(status.PythonPath)!;
                psi.Environment["PYTHONHOME"] = pyHome;
                psi.Environment["PYTHONNOUSERSITE"] = "1";
                psi.Environment["PYTHONPATH"] = "";
            }

            using var proc = Process.Start(psi);
            if (proc == null)
                return JsonError("无法启动本地图纸识别进程");

            var stdoutTask = proc.StandardOutput.ReadToEndAsync(ct);
            var stderrTask = proc.StandardError.ReadToEndAsync(ct);

            using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(ct);
            timeoutCts.CancelAfter(renderOnly ? 30_000 : 120_000);

            try
            {
                await proc.WaitForExitAsync(timeoutCts.Token);
            }
            catch (OperationCanceledException)
            {
                try { proc.Kill(entireProcessTree: true); } catch { }
                return JsonError(renderOnly ? "PDF 渲染超时（>30 秒）" : "图纸离线 OCR 超时（>120 秒），建议裁剪后重试或直接手动标点");
            }

            string stderr = (await stderrTask).Trim();
            string stdout = (await stdoutTask).Trim();

            if (File.Exists(tempOut))
            {
                string json = await File.ReadAllTextAsync(tempOut, Encoding.UTF8, ct);
                if (!string.IsNullOrWhiteSpace(json)) return json;
            }

            if (proc.ExitCode != 0)
            {
                string detail = string.IsNullOrWhiteSpace(stderr) ? stdout : stderr;
                if (detail.Length > 400) detail = detail[^400..];
                return JsonError($"本地图纸识别返回错误（exit {proc.ExitCode}）：{detail}");
            }

            return !string.IsNullOrWhiteSpace(stdout) ? stdout : JsonError("识别进程未返回结果");
        }
        catch (Exception ex)
        {
            return JsonError("调用本地图纸识别失败：" + ex.Message);
        }
        finally
        {
            try { if (File.Exists(tempOut)) File.Delete(tempOut); } catch { }
        }
    }

    public static async Task<string> ParseBase64DrawingAsync(
        string filename,
        string dataBase64,
        bool renderOnly = false,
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
        if (string.IsNullOrWhiteSpace(ext)) ext = ".png";

        string tempDir = Path.Combine(Path.GetTempPath(), "InspectStudio", "ocr-uploads");
        Directory.CreateDirectory(tempDir);
        string safeBase = string.Concat(
            Path.GetFileNameWithoutExtension(filename ?? "drawing")
                .Split(Path.GetInvalidFileNameChars()));
        if (string.IsNullOrWhiteSpace(safeBase)) safeBase = "drawing";
        string tempFile = Path.Combine(tempDir, $"{safeBase}_{Guid.NewGuid():N}{ext}");

        try
        {
            await File.WriteAllBytesAsync(tempFile, bytes, ct);
            return await ParseDrawingAsync(tempFile, renderOnly, page, ct);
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
                    "旧版二进制 .xls 请另存为 .xlsx 或 .csv，或在 Excel 中复制后直接点悬浮窗「粘贴表」");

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
