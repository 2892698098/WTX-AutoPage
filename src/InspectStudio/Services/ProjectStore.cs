using System.IO;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace InspectStudio.Services;

/// <summary>历史检测项目摘要（不含大 payload，便于一次性推送给前端列表）。</summary>
public sealed class ProjectSummary
{
    public string Id { get; set; } = "";
    public string Name { get; set; } = "未命名检测报告";
    public string Customer { get; set; } = "";
    public string Sample { get; set; } = "";
    public string Model { get; set; } = "";
    public string ViewNames { get; set; } = "正面";
    public int ViewCount { get; set; } = 1;
    public int ItemCount { get; set; }
    public int BoundCount { get; set; }
    public int PairedCount { get; set; }
    public int MaxTrials { get; set; }
    public bool HasBlueprint { get; set; }
    public bool HasShot { get; set; }
    public bool HasThumb { get; set; }
    public bool HasReport { get; set; }
    public string LastExportPath { get; set; } = "";
    public string UpdatedAt { get; set; } = "";
}

public sealed class ProjectRecord
{
    public ProjectSummary Meta { get; set; } = new();
    public string Payload { get; set; } = "{}";
}

/// <summary>
/// 本地历史项目仓库（借鉴 PptWizard 原子落盘架构）：
///   %LOCALAPPDATA%\InspectStudio\Projects\{id}\
///     meta.json     项目摘要元数据
///     payload.json  完整多测量面状态与标注坐标
///     thumb.jpg     首页/历史列表中展示的封面缩略图
///     report.html   最近一次导出的离线交互式 H5 报告副本（支持一键打开）
/// </summary>
public static class ProjectStore
{
    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true,
        WriteIndented = false
    };

    public static string RootDir { get; } = Path.Combine(App.DataDirectory, "Projects");

    public static string DirOf(string id) => Path.Combine(RootDir, Safe(id));
    public static string MetaPath(string id) => Path.Combine(DirOf(id), "meta.json");
    public static string PayloadPath(string id) => Path.Combine(DirOf(id), "payload.json");
    public static string ThumbPath(string id) => Path.Combine(DirOf(id), "thumb.jpg");
    public static string ReportPath(string id) => Path.Combine(DirOf(id), "report.html");

    public static List<ProjectSummary> List()
    {
        var list = new List<ProjectSummary>();
        try
        {
            if (!Directory.Exists(RootDir)) return list;
            foreach (string dir in Directory.GetDirectories(RootDir))
            {
                string metaFile = Path.Combine(dir, "meta.json");
                if (!File.Exists(metaFile)) continue;
                try
                {
                    var m = JsonSerializer.Deserialize<ProjectSummary>(File.ReadAllText(metaFile, Encoding.UTF8), JsonOpts);
                    if (m == null) continue;
                    string id = Path.GetFileName(dir);
                    m.Id = id;
                    if (m.ViewCount <= 0) m.ViewCount = 1;
                    if (string.IsNullOrWhiteSpace(m.ViewNames)) m.ViewNames = "正面";
                    if (m.BoundCount <= 0 && m.PairedCount > 0) m.BoundCount = m.PairedCount;
                    m.HasThumb = File.Exists(Path.Combine(dir, "thumb.jpg"));
                    m.HasReport = File.Exists(Path.Combine(dir, "report.html")) ||
                                  (!string.IsNullOrWhiteSpace(m.LastExportPath) && File.Exists(m.LastExportPath));
                    list.Add(m);
                }
                catch { }
            }
        }
        catch { }
        return list.OrderByDescending(x => x.UpdatedAt, StringComparer.Ordinal).Take(80).ToList();
    }

    public static ProjectSummary Save(ProjectSummary meta, string payload, string thumbDataUrl = "", string reportHtml = "")
    {
        Directory.CreateDirectory(RootDir);
        if (string.IsNullOrWhiteSpace(meta.Id) || !Directory.Exists(DirOf(meta.Id)))
            meta.Id = NewId();
        else
            meta.Id = Safe(meta.Id);

        string dir = DirOf(meta.Id);
        Directory.CreateDirectory(dir);

        // 保留已有的最近导出路径（避免自动保存覆盖掉 LastExportPath）
        if (string.IsNullOrWhiteSpace(meta.LastExportPath) && File.Exists(MetaPath(meta.Id)))
        {
            try
            {
                var prev = JsonSerializer.Deserialize<ProjectSummary>(File.ReadAllText(MetaPath(meta.Id), Encoding.UTF8), JsonOpts);
                if (prev != null && !string.IsNullOrWhiteSpace(prev.LastExportPath))
                    meta.LastExportPath = prev.LastExportPath;
            }
            catch { }
        }

        meta.UpdatedAt = DateTime.Now.ToString("o");
        if (string.IsNullOrWhiteSpace(meta.Name)) meta.Name = "未命名检测报告";
        if (meta.ViewCount <= 0) meta.ViewCount = 1;
        if (string.IsNullOrWhiteSpace(meta.ViewNames)) meta.ViewNames = "正面";

        AtomicWriteText(PayloadPath(meta.Id), payload ?? "{}");
        SaveThumb(meta.Id, thumbDataUrl);
        if (!string.IsNullOrWhiteSpace(reportHtml))
            AtomicWriteText(ReportPath(meta.Id), reportHtml);

        meta.HasThumb = File.Exists(ThumbPath(meta.Id));
        meta.HasReport = File.Exists(ReportPath(meta.Id)) ||
                         (!string.IsNullOrWhiteSpace(meta.LastExportPath) && File.Exists(meta.LastExportPath));

        AtomicWriteText(MetaPath(meta.Id), JsonSerializer.Serialize(meta, JsonOpts));
        return meta;
    }

    /// <summary>导出 H5 报告时同步在项目目录保留一份可一键打开的 report.html 副本。</summary>
    public static void SaveReportCopy(string id, string reportHtml, string lastExportPath = "")
    {
        if (string.IsNullOrWhiteSpace(id) || string.IsNullOrWhiteSpace(reportHtml)) return;
        string dir = DirOf(id);
        if (!Directory.Exists(dir)) return;
        try
        {
            AtomicWriteText(ReportPath(id), reportHtml);
            string metaFile = MetaPath(id);
            if (File.Exists(metaFile))
            {
                var m = JsonSerializer.Deserialize<ProjectSummary>(File.ReadAllText(metaFile, Encoding.UTF8), JsonOpts);
                if (m != null)
                {
                    m.HasReport = true;
                    if (!string.IsNullOrWhiteSpace(lastExportPath)) m.LastExportPath = lastExportPath;
                    m.UpdatedAt = DateTime.Now.ToString("o");
                    AtomicWriteText(metaFile, JsonSerializer.Serialize(m, JsonOpts));
                }
            }
        }
        catch { }
    }

    public static string? ResolveOpenableReportPath(string id)
    {
        if (string.IsNullOrWhiteSpace(id)) return null;
        string localReport = ReportPath(id);
        if (File.Exists(localReport)) return localReport;
        try
        {
            string metaFile = MetaPath(id);
            if (File.Exists(metaFile))
            {
                var m = JsonSerializer.Deserialize<ProjectSummary>(File.ReadAllText(metaFile, Encoding.UTF8), JsonOpts);
                if (m != null && !string.IsNullOrWhiteSpace(m.LastExportPath) && File.Exists(m.LastExportPath))
                    return m.LastExportPath;
            }
        }
        catch { }
        return null;
    }

    public static ProjectRecord? Load(string id)
    {
        if (string.IsNullOrWhiteSpace(id)) return null;
        string metaFile = MetaPath(id);
        string payloadFile = PayloadPath(id);
        if (!File.Exists(metaFile) || !File.Exists(payloadFile)) return null;
        try
        {
            var meta = JsonSerializer.Deserialize<ProjectSummary>(File.ReadAllText(metaFile, Encoding.UTF8), JsonOpts);
            if (meta == null) return null;
            meta.Id = Safe(id);
            meta.HasThumb = File.Exists(ThumbPath(id));
            meta.HasReport = File.Exists(ReportPath(id)) ||
                             (!string.IsNullOrWhiteSpace(meta.LastExportPath) && File.Exists(meta.LastExportPath));
            return new ProjectRecord
            {
                Meta = meta,
                Payload = File.ReadAllText(payloadFile, Encoding.UTF8)
            };
        }
        catch { return null; }
    }

    public static ProjectSummary? Duplicate(string id)
    {
        var src = Load(id);
        if (src == null) return null;
        string newId = NewId();
        string newDir = DirOf(newId);
        Directory.CreateDirectory(newDir);

        string baseName = (src.Meta.Name ?? "未命名检测报告").Trim();
        string newName = baseName.EndsWith("副本", StringComparison.Ordinal) ? baseName + "2" : baseName + " - 副本";
        string newPayload = src.Payload;
        try
        {
            if (JsonNode.Parse(src.Payload) is JsonObject obj)
            {
                obj["title"] = newName;
                newPayload = obj.ToJsonString();
            }
        }
        catch { }

        string srcThumb = ThumbPath(id);
        if (File.Exists(srcThumb))
        {
            try { File.Copy(srcThumb, ThumbPath(newId), true); } catch { }
        }

        var copyMeta = new ProjectSummary
        {
            Id = newId,
            Name = newName,
            Customer = src.Meta.Customer,
            Sample = src.Meta.Sample,
            Model = src.Meta.Model,
            ViewNames = src.Meta.ViewNames,
            ViewCount = src.Meta.ViewCount,
            ItemCount = src.Meta.ItemCount,
            BoundCount = src.Meta.BoundCount,
            PairedCount = src.Meta.PairedCount,
            MaxTrials = src.Meta.MaxTrials,
            HasBlueprint = src.Meta.HasBlueprint,
            HasShot = src.Meta.HasShot,
            HasThumb = File.Exists(ThumbPath(newId)),
            HasReport = false,
            LastExportPath = "",
            UpdatedAt = DateTime.Now.ToString("o")
        };

        AtomicWriteText(PayloadPath(newId), newPayload);
        AtomicWriteText(MetaPath(newId), JsonSerializer.Serialize(copyMeta, JsonOpts));
        return copyMeta;
    }

    public static ProjectSummary? Rename(string id, string newName)
    {
        string clean = (newName ?? "").Trim();
        if (string.IsNullOrWhiteSpace(id) || string.IsNullOrWhiteSpace(clean)) return null;
        var rec = Load(id);
        if (rec == null) return null;

        rec.Meta.Name = clean;
        rec.Meta.UpdatedAt = DateTime.Now.ToString("o");
        try
        {
            if (JsonNode.Parse(rec.Payload) is JsonObject obj)
            {
                obj["title"] = clean;
                AtomicWriteText(PayloadPath(id), obj.ToJsonString());
            }
        }
        catch { }
        AtomicWriteText(MetaPath(id), JsonSerializer.Serialize(rec.Meta, JsonOpts));
        return rec.Meta;
    }

    public static bool Delete(string id)
    {
        if (string.IsNullOrWhiteSpace(id)) return false;
        string dir = DirOf(id);
        if (!Directory.Exists(dir)) return false;
        try { Directory.Delete(dir, true); return true; }
        catch { return false; }
    }

    public static string ReadThumb(string id)
    {
        try
        {
            string file = ThumbPath(id);
            if (!File.Exists(file)) return "";
            return "data:image/jpeg;base64," + Convert.ToBase64String(File.ReadAllBytes(file));
        }
        catch { return ""; }
    }

    private static void SaveThumb(string id, string thumbDataUrl)
    {
        if (string.IsNullOrWhiteSpace(thumbDataUrl)) return;
        int comma = thumbDataUrl.IndexOf(',');
        if (comma < 0) return;
        try
        {
            byte[] bytes = Convert.FromBase64String(thumbDataUrl[(comma + 1)..]);
            if (bytes.Length == 0) return;
            string path = ThumbPath(id);
            string tmp = path + "." + Guid.NewGuid().ToString("N")[..6] + ".tmp";
            File.WriteAllBytes(tmp, bytes);
            File.Move(tmp, path, true);
        }
        catch { }
    }

    private static void AtomicWriteText(string path, string content)
    {
        string tmp = path + "." + Guid.NewGuid().ToString("N")[..6] + ".tmp";
        File.WriteAllText(tmp, content, new UTF8Encoding(false));
        File.Move(tmp, path, true);
    }

    private static string NewId() =>
        DateTime.Now.ToString("yyyyMMdd-HHmmss-") + Guid.NewGuid().ToString("N")[..6];

    private static string Safe(string id)
    {
        var chars = (id ?? "").Where(c => char.IsLetterOrDigit(c) || c is '_' or '-').ToArray();
        return chars.Length == 0 ? "unknown" : new string(chars);
    }
}
