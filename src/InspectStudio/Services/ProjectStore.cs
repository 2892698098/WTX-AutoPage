using System.IO;
using System.Text;
using System.Text.Json;

namespace InspectStudio.Services;

public sealed class ProjectSummary
{
    public string Id { get; set; } = "";
    public string Name { get; set; } = "未命名检测报告";
    public string Customer { get; set; } = "";
    public string Sample { get; set; } = "";
    public int ItemCount { get; set; }
    public int PairedCount { get; set; }
    public bool HasBlueprint { get; set; }
    public bool HasShot { get; set; }
    public string UpdatedAt { get; set; } = "";
}

public sealed class ProjectRecord
{
    public ProjectSummary Meta { get; set; } = new();
    public string Payload { get; set; } = "{}";
}

/// <summary>轻量本地项目库：%LOCALAPPDATA%\InspectStudio\Projects\{id}\project.json</summary>
public static class ProjectStore
{
    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true,
        WriteIndented = false
    };

    public static string RootDir { get; } = Path.Combine(App.DataDirectory, "Projects");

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
                    if (m != null && !string.IsNullOrWhiteSpace(m.Id)) list.Add(m);
                }
                catch { }
            }
        }
        catch { }
        return list.OrderByDescending(x => x.UpdatedAt, StringComparer.Ordinal).Take(40).ToList();
    }

    public static ProjectSummary Save(ProjectSummary meta, string payload)
    {
        if (string.IsNullOrWhiteSpace(meta.Id))
            meta.Id = DateTime.Now.ToString("yyyyMMdd-HHmmss-") + Guid.NewGuid().ToString("N")[..6];
        meta.UpdatedAt = DateTime.Now.ToString("o");
        string dir = Path.Combine(RootDir, meta.Id);
        Directory.CreateDirectory(dir);
        File.WriteAllText(Path.Combine(dir, "meta.json"), JsonSerializer.Serialize(meta, JsonOpts), new UTF8Encoding(false));
        File.WriteAllText(Path.Combine(dir, "payload.json"), payload ?? "{}", new UTF8Encoding(false));
        return meta;
    }

    public static ProjectRecord? Load(string id)
    {
        if (string.IsNullOrWhiteSpace(id)) return null;
        string safe = Path.GetFileName(id);
        string dir = Path.Combine(RootDir, safe);
        string metaFile = Path.Combine(dir, "meta.json");
        string payloadFile = Path.Combine(dir, "payload.json");
        if (!File.Exists(metaFile) || !File.Exists(payloadFile)) return null;
        var meta = JsonSerializer.Deserialize<ProjectSummary>(File.ReadAllText(metaFile, Encoding.UTF8), JsonOpts);
        if (meta == null) return null;
        return new ProjectRecord
        {
            Meta = meta,
            Payload = File.ReadAllText(payloadFile, Encoding.UTF8)
        };
    }

    public static bool Delete(string id)
    {
        if (string.IsNullOrWhiteSpace(id)) return false;
        string dir = Path.Combine(RootDir, Path.GetFileName(id));
        if (!Directory.Exists(dir)) return false;
        try { Directory.Delete(dir, true); return true; }
        catch { return false; }
    }
}
