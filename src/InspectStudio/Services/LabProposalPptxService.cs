using System.Globalization;
using System.IO;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Windows.Media.Imaging;
using DocumentFormat.OpenXml;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Presentation;
using A = DocumentFormat.OpenXml.Drawing;
using P = DocumentFormat.OpenXml.Presentation;

namespace InspectStudio.Services;

/* ============================================================================
 *  JONVIS 匠选「实验室检测方案」原生可编辑 PPTX 生成引擎 (DocumentFormat.OpenXml)
 *  100% 离线零外部依赖 · 画布严格对齐 1920×1080 (24384000×13716000 EMU)
 *  支持闪测仪 (SC) / 二次元 (EC) / 3D 平台 (SPT) 自动适配 + 官方 9 页企业彩页附录
 * ============================================================================ */

public sealed class LabProposalPayload
{
    public string Customer { get; set; } = "客户";
    public string Sample { get; set; } = "精密待测零件";
    public string Engineer { get; set; } = "应用工程师";
    public string Date { get; set; } = "";
    public string ModelCode { get; set; } = "JX-SCC100X80-19X16";
    public string ModelSeries { get; set; } = "sc"; // sc | ec | spt
    public string ModelTitle { get; set; } = "双视野一键式闪测仪";
    public string ModelSeriesLabel { get; set; } = "一键式闪测仪";
    public string ProposalTitle { get; set; } = "";
    public string Subtitle { get; set; } = "";
    public string Cycle { get; set; } = "≤ 2.5 s / 件";
    public string Fixture { get; set; } = "免定制工装，直接平放载物玻璃";
    public List<string> RequirementBullets { get; set; } = new();
    public string SensorOption { get; set; } = "";
    public string PrincipleSummary { get; set; } = "";
    public string LabNote { get; set; } = "";
    public string ConsistencyNote { get; set; } = "同一程序重复使用时需确保零件一致性";
    public bool IncludeAppendix { get; set; } = true;
    public bool HasBlueprint { get; set; } = false;
    public string ModelPosterDataUrl { get; set; } = "";
    public List<LabFaceDto> Faces { get; set; } = new();
}

public sealed class LabFaceDto
{
    public int Index { get; set; } = 1;
    public string Name { get; set; } = "正面";
    public string SamplePhotoDataUrl { get; set; } = "";
    public string AnnotatedBlueprintDataUrl { get; set; } = "";
    public string AnnotatedShotDataUrl { get; set; } = "";
    public int MaxTrials { get; set; } = 0;
    public List<LabItemDto> Items { get; set; } = new();
}

public sealed class LabItemDto
{
    public int Index { get; set; }
    public string Name { get; set; } = "";
    public string Unit { get; set; } = "mm";
    public bool HasNominal { get; set; }
    public string NomText { get; set; } = "—";
    public string TolText { get; set; } = "—";
    public string ActualText { get; set; } = "—";
    public string RangeText { get; set; } = "—";
    public string Status { get; set; } = "INFO"; // OK | NG | RISK | UNMEAS | INFO
    public string ConclusionLine { get; set; } = "";
    public string Note { get; set; } = "";
}

public static class LabProposalPptxService
{
    private const long EmuPerPx = 12700L; // 1920 * 12700 = 24384000, 1080 * 12700 = 13716000
    private const string FontFamily = "Microsoft YaHei";

    // JONVIS 匠选官方视觉色板
    private const string BrandBlue = "1B56B5";
    private const string BrandNavy = "132B4F";
    private const string BrandHeader = "143A6E";
    private const string BrandCyan = "1DA1DB";
    private const string CanvasBg = "F7F9FC";
    private const string CardWhite = "FFFFFF";
    private const string CardBorder = "DCE4F0";
    private const string InkMain = "1E293B";
    private const string InkMuted = "5A6B82";
    private const string AlertRed = "D93025";
    private const string OkGreen = "15803D";
    private const string RiskAmber = "B45309";
    private const string ZebraRow = "F2F6FC";

    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNameCaseInsensitive = true,
        NumberHandling = JsonNumberHandling.AllowReadingFromString
    };

    public static (bool Ok, string Message, long SizeBytes, int SlideCount) GenerateFromJson(string payloadJson, string outputPptxPath)
    {
        try
        {
            var payload = JsonSerializer.Deserialize<LabProposalPayload>(payloadJson, JsonOpts);
            if (payload == null)
                return (false, "实验室方案数据解析失败（JSON 为空）", 0, 0);
            return Generate(payload, outputPptxPath);
        }
        catch (Exception ex)
        {
            return (false, "解析实验室方案数据异常：" + ex.Message, 0, 0);
        }
    }

    public static (bool Ok, string Message, long SizeBytes, int SlideCount) Generate(LabProposalPayload payload, string outputPptxPath)
    {
        string assetDir = Path.Combine(AppContext.BaseDirectory, "wwwroot", "assets", "jonvis");
        string templatePath = Path.Combine(assetDir, "jonvis-appendix.pptx");
        if (!File.Exists(templatePath))
            return (false, "缺少 JONVIS 方案母版文件：" + templatePath, 0, 0);

        string fullOut = Path.GetFullPath(outputPptxPath);
        string? outDir = Path.GetDirectoryName(fullOut);
        if (!string.IsNullOrEmpty(outDir)) Directory.CreateDirectory(outDir);

        string tempWork = Path.Combine(Path.GetTempPath(), $"inspectstudio_pptx_{Guid.NewGuid():N}.pptx");
        try
        {
            File.Copy(templatePath, tempWork, overwrite: true);

            // 预读常用品牌图像资源
            var brand = new BrandAssets(assetDir);

            // 补全智能默认文案
            NormalizePayload(payload);

            int totalSlideCount;
            using (var doc = PresentationDocument.Open(tempWork, true))
            {
                var presPart = doc.PresentationPart
                    ?? throw new InvalidOperationException("PPTX 母版缺少 PresentationPart");
                var pres = presPart.Presentation
                    ?? throw new InvalidOperationException("PPTX 母版缺少 Presentation 根节点");
                var slideIdList = pres.SlideIdList ??= new SlideIdList();

                // 寻找最干净的空白版式 (BLANK)
                var blankLayout = FindCleanBlankLayout(presPart)
                    ?? throw new InvalidOperationException("PPTX 母版缺少可用空白版式");

                // 记录现有的 9 页官方企业简介附录 SlideId
                var existingAppendixIds = slideIdList.Elements<SlideId>().ToList();
                uint nextSlideId = existingAppendixIds
                    .Select(s => s.Id?.Value ?? 256U)
                    .DefaultIfEmpty(256U)
                    .Max() + 1U;

                if (!payload.IncludeAppendix)
                {
                    foreach (var sid in existingAppendixIds)
                    {
                        string? relId = sid.RelationshipId?.Value;
                        sid.Remove();
                        if (!string.IsNullOrEmpty(relId))
                        {
                            try
                            {
                                var sp = presPart.GetPartById(relId);
                                presPart.DeletePart(sp);
                            }
                            catch { }
                        }
                    }
                    existingAppendixIds.Clear();
                }

                // 生成全部动态方案页，按顺序插入到企业附录之前
                var dynamicSlideIds = new List<SlideId>();
                int pageCounter = 0;

                SlideBuilder NewDynamicSlide()
                {
                    pageCounter++;
                    var slidePart = presPart.AddNewPart<SlidePart>();
                    slidePart.AddPart(blankLayout);
                    var builder = new SlideBuilder(slidePart, brand);
                    string relId = presPart.GetIdOfPart(slidePart);
                    dynamicSlideIds.Add(new SlideId { Id = nextSlideId++, RelationshipId = relId });
                    return builder;
                }

                // 1. 封面
                BuildCoverSlide(NewDynamicSlide(), payload);

                // 2. 方案目录
                BuildContentsSlide(NewDynamicSlide(), pageCounter);

                // 3. 章节分隔页 01
                BuildSectionDividerSlide(
                    NewDynamicSlide(),
                    secNo: "01",
                    title: "客户样品图片和\n客户检测需求",
                    enLabel: "SAMPLE & REQUIREMENT",
                    subDesc: "客户样品、图纸与重点检测尺寸",
                    photoBytes: brand.Divider01,
                    photoExt: ".jpg");

                // 4. 每测量面：01 客户样品与检测需求
                var faces = payload.Faces.Count > 0 ? payload.Faces : new List<LabFaceDto> { new LabFaceDto { Index = 1, Name = "正面" } };
                foreach (var face in faces)
                {
                    BuildSampleRequirementSlide(NewDynamicSlide(), payload, face, pageCounter);
                }

                // 5. 章节分隔页 02
                BuildSectionDividerSlide(
                    NewDynamicSlide(),
                    secNo: "02",
                    title: "检测方案与结论",
                    enLabel: "SOLUTION & CONCLUSION",
                    subDesc: "检测软件效果、测量数据与设备选型",
                    photoBytes: brand.Divider02,
                    photoExt: ".jpg");

                // 6. 每测量面：软件检测效果 + 测量数据与原理说明（自动分页防挤字）
                foreach (var face in faces)
                {
                    var items = face.Items ?? new List<LabItemDto>();
                    // 6a. 软件检测效果（每页最多 14 行原生数据表，超过自动分页）
                    var tblChunks = ChunkList(items, 14);
                    for (int ci = 0; ci < tblChunks.Count; ci++)
                    {
                        BuildSoftwareEffectSlide(NewDynamicSlide(), payload, face, tblChunks[ci], ci, tblChunks.Count, pageCounter);
                    }

                    // 6b. 测量数据与原理说明（每页最多 10 项，确保行距舒展清晰）
                    var concChunks = ChunkList(items, 10);
                    for (int ci = 0; ci < concChunks.Count; ci++)
                    {
                        BuildDataPrincipleSlide(NewDynamicSlide(), payload, face, concChunks[ci], ci, concChunks.Count, pageCounter);
                    }
                }

                // 7. 方案结论与设备选型（按面展示；每面最多 10 项分页，保证不溢出卡片）
                foreach (var face in faces)
                {
                    var items = face.Items ?? new List<LabItemDto>();
                    var concChunks = ChunkList(items, 9);
                    for (int ci = 0; ci < concChunks.Count; ci++)
                    {
                        BuildConclusionModelSlide(NewDynamicSlide(), payload, face, concChunks[ci], ci, concChunks.Count, pageCounter);
                    }
                }

                // 8. 设备外观实物图（按 SC / EC / SPT 自动匹配对应官方硬件原理图）
                BuildHardwareOverviewSlide(NewDynamicSlide(), payload, pageCounter);

                // 9. 设备检测流程（5步标准流程）
                BuildWorkflowSlide(NewDynamicSlide(), pageCounter);

                // 10. 章节分隔页 03
                BuildSectionDividerSlide(
                    NewDynamicSlide(),
                    secNo: "03",
                    title: "系统安装要求",
                    enLabel: "INSTALLATION",
                    subDesc: "运行环境、空间条件与日常维护要求",
                    photoBytes: brand.Divider03,
                    photoExt: ".jpg");

                // 11. 特殊说明（01~05，工装结论自动联动）
                BuildSpecialNotesSlide(NewDynamicSlide(), payload, pageCounter);

                // 12. 系统安装与运行环境
                BuildInstallEnvSlide(NewDynamicSlide(), pageCounter);

                // 13. 04 修改记录（原生可编辑 8 行表格，第 1 行自动填入初版记录）
                BuildRevisionLogSlide(NewDynamicSlide(), payload, pageCounter);

                // 把动态页插到 9 页企业简介附录之前
                SlideId? firstAppendix = existingAppendixIds.FirstOrDefault();
                foreach (var sid in dynamicSlideIds)
                {
                    if (firstAppendix != null)
                        slideIdList.InsertBefore(sid, firstAppendix);
                    else
                        slideIdList.Append(sid);
                }

                pres.Save();
                totalSlideCount = slideIdList.Elements<SlideId>().Count();
            }

            File.Copy(tempWork, fullOut, overwrite: true);
            long size = new FileInfo(fullOut).Length;
            return (true, "OK", size, totalSlideCount);
        }
        catch (Exception ex)
        {
            return (false, "生成 PPTX 方案异常：" + ex.Message, 0, 0);
        }
        finally
        {
            try { if (File.Exists(tempWork)) File.Delete(tempWork); } catch { }
        }
    }

    /* ========================================================================
     *  数据默认兜底与智能文案
     * ======================================================================== */
    private static void NormalizePayload(LabProposalPayload p)
    {
        p.Customer = string.IsNullOrWhiteSpace(p.Customer) ? "客户" : p.Customer.Trim();
        p.Sample = string.IsNullOrWhiteSpace(p.Sample) ? "精密零件" : p.Sample.Trim();
        p.Engineer = string.IsNullOrWhiteSpace(p.Engineer) ? "应用工程师" : p.Engineer.Trim();
        p.Date = string.IsNullOrWhiteSpace(p.Date) ? DateTime.Now.ToString("yyyy.MM.dd", CultureInfo.InvariantCulture) : p.Date.Trim().Replace('-', '.');
        p.ModelSeries = (p.ModelSeries ?? "sc").Trim().ToLowerInvariant();
        if (p.ModelSeries is not ("sc" or "ec" or "spt")) p.ModelSeries = "sc";
        p.ModelCode = string.IsNullOrWhiteSpace(p.ModelCode) ? "JX-SCC100X80-19X16" : p.ModelCode.Trim();
        p.ModelSeriesLabel = string.IsNullOrWhiteSpace(p.ModelSeriesLabel)
            ? p.ModelSeries switch
            {
                "ec" => "高精度二次元影像测量仪",
                "spt" => "大理石精密3D测量平台",
                _ => "一键式闪测仪"
            }
            : p.ModelSeriesLabel.Trim();

        string equipShort = p.ModelSeries switch
        {
            "ec" => "二次元",
            "spt" => "3D测量平台",
            _ => "闪测仪"
        };

        if (string.IsNullOrWhiteSpace(p.ProposalTitle))
            p.ProposalTitle = $"{p.Customer} {p.Sample}{equipShort}尺寸检测方案";

        if (string.IsNullOrWhiteSpace(p.Subtitle))
            p.Subtitle = $"为{p.Sample}尺寸检测提供清晰\n可复现的影像测量方案";

        if (string.IsNullOrWhiteSpace(p.Fixture))
            p.Fixture = "免定制工装，直接平放载物玻璃";

        if (string.IsNullOrWhiteSpace(p.Cycle))
            p.Cycle = p.ModelSeries == "ec" ? "按程序路径自动执行" : "≤ 2.5 s / 件";

        if (string.IsNullOrWhiteSpace(p.PrincipleSummary))
        {
            p.PrincipleSummary = p.ModelSeries switch
            {
                "ec" => "使用二次元自动对焦光学系统，对同一平面外形尺寸进行自动边缘提取，快速完成尺寸、角度、直径等测量。",
                "spt" => "基于激光三角 3D 轮廓扫描原理，自动获取高精度点云与深度数据，完成平面度、高度差及复杂外形尺寸测量。",
                _ => "使用一键式闪测仪双远心光学系统，工件平放载物台即可自动提取全轮廓边缘，秒级完成尺寸、直径与角度等批量测量。"
            };
        }

        if (p.RequirementBullets == null || p.RequirementBullets.Count == 0)
        {
            p.RequirementBullets = new List<string>
            {
                p.HasBlueprint ? "依据客户图纸测量关键尺寸" : "依据客户需求测量关键尺寸"
            };
        }
    }

    private static SlideLayoutPart? FindCleanBlankLayout(PresentationPart presPart)
    {
        var master = presPart.SlideMasterParts.FirstOrDefault();
        if (master == null) return null;
        var layouts = master.SlideLayoutParts.ToList();
        var namedBlank = layouts.FirstOrDefault(l =>
            string.Equals(l.SlideLayout?.CommonSlideData?.Name?.Value, "BLANK", StringComparison.OrdinalIgnoreCase));
        if (namedBlank != null) return namedBlank;
        var typeBlank = layouts.FirstOrDefault(l => l.SlideLayout?.Type?.Value == SlideLayoutValues.Blank);
        if (typeBlank != null) return typeBlank;
        return layouts.OrderBy(l => l.SlideLayout?.CommonSlideData?.ShapeTree?.ChildElements.Count ?? 99).FirstOrDefault();
    }

    private static List<List<T>> ChunkList<T>(List<T> items, int chunkSize)
    {
        var res = new List<List<T>>();
        if (items.Count == 0)
        {
            res.Add(new List<T>());
            return res;
        }
        for (int i = 0; i < items.Count; i += chunkSize)
            res.Add(items.GetRange(i, Math.Min(chunkSize, items.Count - i)));
        return res;
    }

    /* ========================================================================
     *  Slide 1: 封面 (JONVIS 建筑实景全出血)
     * ======================================================================== */
    private static void BuildCoverSlide(SlideBuilder sb, LabProposalPayload p)
    {
        sb.SetBackgroundColor("10294E");
        if (sb.Brand.CoverBuilding.Length > 0)
            sb.AddImage(0, 0, 1920, 1080, sb.Brand.CoverBuilding, ".jpg", cover: true);

        // 左上角白色 JONVIS 匠选 LOGO
        if (sb.Brand.LogoWhite.Length > 0)
            sb.AddImage(93, 136, 380, 42, sb.Brand.LogoWhite, ".png", cover: false);

        sb.AddText(93, 192, 920, 52, "MEASUREMENT SOLUTION", 2800, "63C7F7", bold: false);

        // 主标题（按长度自适应字号避免换行溢出）
        int titleSz = p.ProposalTitle.Length > 20 ? 6400 : (p.ProposalTitle.Length > 15 ? 7200 : 8000);
        sb.AddText(93, 256, 1060, 196, p.ProposalTitle, titleSz, "FFFFFF", bold: true, lineSpacingPct: 118000);

        // 青色短横杠
        sb.AddRect(93, 474, 174, 10, BrandCyan);

        // 副标题
        sb.AddText(93, 504, 920, 96, p.Subtitle, 2900, "E8F2FF", bold: false, lineSpacingPct: 128000);

        // 半透明磨砂落款卡片
        sb.AddRect(93, 622, 548, 106, "0C2652", borderHex: "88B8F5", borderPt: 1.0, alphaPct: 68000, rounded: false);
        sb.AddMultiParaText(116, 634, 510, 86, new[]
        {
            new ParaSpec($"工程师：{p.Engineer}", 2300, "FFFFFF", true, SpaceAfterPt: 4),
            new ParaSpec($"方案日期：{p.Date}", 2300, "E2EEFF", false)
        });

        sb.Save();
    }

    /* ========================================================================
     *  Slide 2: 方案目录 (CONTENTS 4格卡片)
     * ======================================================================== */
    private static void BuildContentsSlide(SlideBuilder sb, int pageNum)
    {
        sb.AddStandardChrome("CONTENTS", "方案目录", pageNum);

        var cards = new (string No, string Title, string En)[]
        {
            ("01", "客户样品图片和\n客户检测需求", "SAMPLE & REQUIREMENT"),
            ("02", "方案阐述、结论、\n配置", "SOLUTION & CONCLUSION"),
            ("03", "系统安装要求", "INSTALLATION"),
            ("04", "修改记录", "NOTES & RECORD")
        };

        double x = 76;
        const double cardW = 408;
        const double gap = 44;
        const double cardY = 344;
        const double cardH = 548;

        foreach (var c in cards)
        {
            sb.AddRect(x, cardY, cardW, cardH, CardWhite, CardBorder, 1.25);
            sb.AddText(x + 36, cardY + 42, 240, 78, c.No, 5400, BrandBlue, bold: false);
            sb.AddRect(x + 36, cardY + 136, 82, 8, BrandCyan);
            sb.AddText(x + 36, cardY + 180, cardW - 68, 130, c.Title, 3800, BrandNavy, bold: true, lineSpacingPct: 125000);
            sb.AddText(x + 36, cardY + 324, cardW - 68, 52, c.En, 1600, InkMuted, bold: false);
            x += cardW + gap;
        }

        sb.Save();
    }

    /* ========================================================================
     *  章节过渡分隔页 (01 / 02 / 03)
     * ======================================================================== */
    private static void BuildSectionDividerSlide(
        SlideBuilder sb, string secNo, string title, string enLabel, string subDesc, byte[] photoBytes, string photoExt)
    {
        sb.SetBackgroundColor("0F172A");
        // 右侧 2/3 实景摄影
        if (photoBytes.Length > 0)
            sb.AddImage(628, 0, 1292, 1080, photoBytes, photoExt, cover: true);

        // 左侧 1/3 品牌深蓝区
        sb.AddRect(0, 0, 628, 1080, BrandBlue);
        // 左侧青色竖线
        sb.AddRect(90, 176, 11, 685, BrandCyan);

        sb.AddText(142, 176, 260, 90, secNo, 5600, "5BC8F8", bold: false);
        sb.AddText(142, 294, 456, 176, title, 5600, "FFFFFF", bold: true, lineSpacingPct: 118000);
        sb.AddText(142, 484, 456, 40, enLabel, 1800, "B7D4FF", bold: false);
        sb.AddText(142, 538, 456, 100, subDesc, 2600, "E8F2FF", bold: false, lineSpacingPct: 130000);
        sb.AddRect(142, 674, 182, 9, BrandCyan);

        if (sb.Brand.LogoWhite.Length > 0)
            sb.AddImage(93, 936, 360, 40, sb.Brand.LogoWhite, ".png", cover: false);

        sb.Save();
    }

    /* ========================================================================
     *  01 SAMPLE & REQUIREMENT · 客户样品与检测需求（每测量面 1 页）
     * ======================================================================== */
    private static void BuildSampleRequirementSlide(SlideBuilder sb, LabProposalPayload p, LabFaceDto face, int pageNum)
    {
        sb.AddStandardChrome("01  SAMPLE & REQUIREMENT", "客户样品与检测需求", pageNum);

        const double yTop = 294;
        const double hCard = 682;

        // 左卡：样品实物图（有实物照用实物照，否则智能回退实测图/图纸）
        sb.AddRect(76, yTop, 436, hCard, CardWhite, CardBorder, 1.25);
        var (sampleBytes, sampleExt) = DecodeImageOrNull(face.SamplePhotoDataUrl);
        if (sampleBytes == null) (sampleBytes, sampleExt) = DecodeImageOrNull(face.AnnotatedShotDataUrl);
        if (sampleBytes == null) (sampleBytes, sampleExt) = DecodeImageOrNull(face.AnnotatedBlueprintDataUrl);
        if (sampleBytes != null)
            sb.AddImage(102, yTop + 34, 384, 510, sampleBytes, sampleExt, cover: false);
        else
            sb.AddText(102, yTop + 240, 384, 60, "待补充样品实物图", 2400, InkMuted, false, A.TextAlignmentTypeValues.Center);

        string sampleCap = p.Faces.Count > 1
            ? $"样品{ToChineseNum(face.Index)}｜{p.Sample}\n{face.Name}"
            : $"样品一｜{p.Sample}";
        sb.AddText(96, yTop + 566, 396, 98, sampleCap, 2500, BrandNavy, bold: true, align: A.TextAlignmentTypeValues.Center, lineSpacingPct: 122000);

        // 中卡：客户图纸 / 点位示意
        sb.AddRect(538, yTop, 760, hCard, CardWhite, CardBorder, 1.25);
        var (bpBytes, bpExt) = DecodeImageOrNull(face.AnnotatedBlueprintDataUrl);
        if (bpBytes == null) (bpBytes, bpExt) = DecodeImageOrNull(face.AnnotatedShotDataUrl);
        if (bpBytes != null)
            sb.AddImage(564, yTop + 26, 708, 466, bpBytes, bpExt, cover: false);

        if (p.HasBlueprint)
        {
            sb.AddText(564, yTop + 516, 708, 66, "客户图纸", 4400, BrandNavy, bold: true, align: A.TextAlignmentTypeValues.Center);
            sb.AddText(564, yTop + 590, 708, 56, $"图纸中的标号尺寸为重点检测项（本面共 {face.Items.Count} 项）", 2300, BrandBlue, bold: false, align: A.TextAlignmentTypeValues.Center);
        }
        else
        {
            sb.AddText(564, yTop + 506, 708, 58, "客户图纸", 4000, BrandNavy, bold: true, align: A.TextAlignmentTypeValues.Center);
            sb.AddText(564, yTop + 568, 708, 40, $"依据实测图标记重点检测项（本面共 {face.Items.Count} 项）", 2100, BrandBlue, bold: false, align: A.TextAlignmentTypeValues.Center);
            sb.AddText(564, yTop + 610, 708, 56, "未提供图纸", 3600, AlertRed, bold: true, align: A.TextAlignmentTypeValues.Center);
        }

        // 右卡：检测需求（品牌深蓝块）
        sb.AddRect(1324, yTop, 520, hCard, BrandBlue);
        sb.AddText(1364, yTop + 42, 440, 68, "检测需求", 4400, "FFFFFF", bold: true, align: A.TextAlignmentTypeValues.Center);
        sb.AddRect(1504, yTop + 122, 160, 7, BrandCyan);

        var reqParas = new List<ParaSpec>();
        foreach (var b in p.RequirementBullets)
        {
            if (!string.IsNullOrWhiteSpace(b))
                reqParas.Add(new ParaSpec("●  " + b.Trim(), 2400, "FFFFFF", false, SpaceAfterPt: 18));
        }
        if (face.Items.Count > 0)
        {
            string trialInfo = face.MaxTrials >= 2 ? $"，开展 {face.MaxTrials} 次重复性测试" : "";
            reqParas.Add(new ParaSpec($"●  本面（{face.Name}）共评估 {face.Items.Count} 项关键尺寸{trialInfo}", 2300, "DCEBFF", false, SpaceAfterPt: 18));
        }
        reqParas.Add(new ParaSpec($"●  评估适用机型与装夹方式，输出清晰可复现的检测方案", 2300, "DCEBFF", false, SpaceAfterPt: 12));

        sb.AddMultiParaText(1366, yTop + 168, 438, 476, reqParas);

        sb.Save();
    }

    /* ========================================================================
     *  02 SOLUTION & CONCLUSION · 软件检测效果（左：软件实测图；右：原生数据表）
     * ======================================================================== */
    private static void BuildSoftwareEffectSlide(
        SlideBuilder sb, LabProposalPayload p, LabFaceDto face, List<LabItemDto> chunk, int chunkIdx, int chunkTotal, int pageNum)
    {
        sb.AddStandardChrome("02  SOLUTION & CONCLUSION", "软件检测效果", pageNum);

        const double yTop = 294;
        const double hCard = 682;

        // 左卡：软件界面
        sb.AddRect(76, yTop, 1054, hCard, CardWhite, CardBorder, 1.25);
        string leftTitle = p.Faces.Count > 1 ? $"{face.Name}  软件界面" : "软件界面";
        sb.AddText(96, yTop + 26, 1014, 62, leftTitle, 3800, BrandNavy, bold: true, align: A.TextAlignmentTypeValues.Center);

        var (shotBytes, shotExt) = DecodeImageOrNull(face.AnnotatedShotDataUrl);
        if (shotBytes == null) (shotBytes, shotExt) = DecodeImageOrNull(face.AnnotatedBlueprintDataUrl);
        if (shotBytes != null)
            sb.AddImage(98, yTop + 100, 1010, 558, shotBytes, shotExt, cover: false);
        else
            sb.AddText(98, yTop + 320, 1010, 60, "暂无软件界面截图", 2400, InkMuted, false, A.TextAlignmentTypeValues.Center);

        // 右卡：原生可编辑测试数据表
        sb.AddRect(1156, yTop, 688, hCard, CardWhite, CardBorder, 1.25);
        string rightTitle = chunkTotal > 1 ? $"测试数据 ({chunkIdx + 1}/{chunkTotal})" : "测试数据";
        sb.AddText(1176, yTop + 26, 648, 62, rightTitle, 3800, BrandNavy, bold: true, align: A.TextAlignmentTypeValues.Center);

        if (chunk.Count == 0)
        {
            sb.AddText(1180, yTop + 320, 640, 60, "当前测量面暂无实测数据表", 2200, InkMuted, false, A.TextAlignmentTypeValues.Center);
        }
        else
        {
            bool hasRepeats = face.MaxTrials >= 2 || chunk.Any(x => x.RangeText != "—" && !string.IsNullOrWhiteSpace(x.RangeText));
            bool hasNom = chunk.Any(x => x.HasNominal);

            string[] headers;
            double[] fracs;
            var rows = new List<TableRowSpec>();

            if (hasRepeats && hasNom)
            {
                headers = new[] { "编号 / 特征", "标准值", "实测均值", "极差(误差)" };
                fracs = new[] { 0.36, 0.21, 0.22, 0.21 };
                foreach (var it in chunk)
                {
                    string lbl = Trunc($"#{it.Index} {it.Name}", 12);
                    rows.Add(new TableRowSpec(
                        new[] { lbl, it.NomText, it.ActualText, it.RangeText },
                        StatusColor(it.Status)));
                }
            }
            else if (hasRepeats)
            {
                headers = new[] { "编号 / 特征", "实测均值", "极差(误差)", "单位" };
                fracs = new[] { 0.42, 0.24, 0.22, 0.12 };
                foreach (var it in chunk)
                {
                    string lbl = Trunc($"#{it.Index} {it.Name}", 14);
                    rows.Add(new TableRowSpec(
                        new[] { lbl, it.ActualText, it.RangeText, it.Unit },
                        StatusColor(it.Status)));
                }
            }
            else if (hasNom)
            {
                headers = new[] { "编号 / 特征", "标准值", "公差", "实测值" };
                fracs = new[] { 0.34, 0.20, 0.24, 0.22 };
                foreach (var it in chunk)
                {
                    string lbl = Trunc($"#{it.Index} {it.Name}", 11);
                    rows.Add(new TableRowSpec(
                        new[] { lbl, it.NomText, it.TolText, it.ActualText },
                        StatusColor(it.Status)));
                }
            }
            else
            {
                headers = new[] { "序号", "测量特征", "实测值", "单位" };
                fracs = new[] { 0.14, 0.44, 0.28, 0.14 };
                foreach (var it in chunk)
                {
                    rows.Add(new TableRowSpec(
                        new[] { it.Index.ToString(CultureInfo.InvariantCulture), Trunc(it.Name, 14), it.ActualText, it.Unit },
                        null));
                }
            }

            int cellFont = chunk.Count > 11 ? 1550 : (chunk.Count > 8 ? 1700 : 1850);
            double rowH = Math.Min(48, 515.0 / (chunk.Count + 1));
            double tblH = rowH * (chunk.Count + 1);
            sb.AddTable(1176, yTop + 104, 648, tblH, headers, fracs, rows, cellFont, highlightLastCol: false);

            string footNote = hasRepeats
                ? $"注：重复测试 {Math.Max(2, face.MaxTrials)} 次，单位默认 mm（角度为 °）"
                : (hasNom ? "注：单位默认 mm（角度为 °），数据可在 PPT 内直接编辑" : "注：未提供图纸公差真值，表中为实验室实测值（单位 mm/°）");
            sb.AddText(1178, yTop + 634, 644, 34, footNote, 1500, InkMuted, false);
        }

        sb.Save();
    }

    /* ========================================================================
     *  02 SOLUTION & CONCLUSION · 测量数据与原理说明（每页最多 10 项）
     * ======================================================================== */
    private static void BuildDataPrincipleSlide(
        SlideBuilder sb, LabProposalPayload p, LabFaceDto face, List<LabItemDto> chunk, int chunkIdx, int chunkTotal, int pageNum)
    {
        sb.AddStandardChrome("02  SOLUTION & CONCLUSION", "测量数据与原理说明", pageNum);

        const double yTop = 294;
        const double hCard = 682;

        // 左卡：产品图纸 / 点位示意
        sb.AddRect(76, yTop, 792, hCard, CardWhite, CardBorder, 1.25);
        var (diagBytes, diagExt) = DecodeImageOrNull(face.AnnotatedBlueprintDataUrl);
        if (diagBytes == null) (diagBytes, diagExt) = DecodeImageOrNull(face.AnnotatedShotDataUrl);
        if (diagBytes != null)
            sb.AddImage(104, yTop + 26, 736, 488, diagBytes, diagExt, cover: false);

        string leftCap = p.HasBlueprint ? "产品图纸｜检测点位示意" : "未提供产品图纸｜检测点位示意";
        sb.AddText(96, yTop + 536, 752, 58, leftCap, 3400, BrandNavy, bold: true, align: A.TextAlignmentTypeValues.Center);
        sb.AddText(110, yTop + 602, 724, 60, ShortPrincipleCaption(p.ModelSeries), 1950, InkMuted, bold: false, align: A.TextAlignmentTypeValues.Center);

        // 右卡：测量结论（原理 + 逐项实测结论 + 未提供真值/正光提醒）
        sb.AddRect(894, yTop, 950, hCard, CardWhite, CardBorder, 1.25);
        string titleTxt = chunkTotal > 1 ? $"测量结论（{face.Name} · {chunkIdx + 1}/{chunkTotal}）" : $"测量结论（{face.Name}）";
        sb.AddText(936, yTop + 34, 868, 60, titleTxt, 3600, BrandNavy, bold: true);

        var paras = new List<ParaSpec>
        {
            new ParaSpec(p.PrincipleSummary, 2050, InkMuted, false, SpaceAfterPt: 10)
        };

        int lineFont = chunk.Count >= 9 ? 2050 : 2200;
        foreach (var it in chunk)
        {
            string line = string.IsNullOrWhiteSpace(it.ConclusionLine)
                ? $"零件尺寸{it.Index}（{it.Name}）测量值为 {it.ActualText}{it.Unit}"
                : it.ConclusionLine;
            if (!string.IsNullOrWhiteSpace(it.Note) && !line.Contains(it.Note, StringComparison.Ordinal))
                line += $"（{it.Note}）";
            string col = it.Status == "UNMEAS" ? AlertRed : (it.Status == "RISK" ? RiskAmber : InkMain);
            paras.Add(new ParaSpec(line, lineFont, col, false, SpaceAfterPt: chunk.Count >= 9 ? 4 : 6));
        }

        bool anyNominal = (face.Items ?? new List<LabItemDto>()).Any(x => x.HasNominal);
        if (!anyNominal && chunk.Count > 0)
            paras.Add(new ParaSpec("未提供真值，实际误差需自行判断。", 2000, InkMuted, true, SpaceAfterPt: 6));

        if (!string.IsNullOrWhiteSpace(p.LabNote))
            paras.Add(new ParaSpec("现场补充说明：" + p.LabNote.Trim(), 1950, BrandBlue, false, SpaceAfterPt: 4));

        sb.AddMultiParaText(936, yTop + 106, 872, 554, paras);

        sb.Save();
    }

    /* ========================================================================
     *  02 SOLUTION & CONCLUSION · 方案结论与设备选型（3 栏 JONVIS 经典版式）
     * ======================================================================== */
    private static void BuildConclusionModelSlide(
        SlideBuilder sb, LabProposalPayload p, LabFaceDto face, List<LabItemDto> chunk, int chunkIdx, int chunkTotal, int pageNum)
    {
        sb.AddStandardChrome("02  SOLUTION & CONCLUSION", "方案结论与设备选型", pageNum);

        const double yTop = 294;
        const double hCard = 682;

        // 左栏：样品小缩略图 + 检测结论
        sb.AddRect(76, yTop, 596, hCard, CardWhite, CardBorder, 1.25);

        var (thumbBytes, thumbExt) = DecodeImageOrNull(face.SamplePhotoDataUrl);
        double textStartY;
        if (thumbBytes != null)
        {
            sb.AddImage(246, yTop + 20, 256, 134, thumbBytes, thumbExt, cover: false);
            sb.AddText(102, yTop + 166, 220, 48, "检测结论", 3200, BrandNavy, bold: true);
            string subTag = p.Faces.Count > 1 ? $"样品{ToChineseNum(face.Index)}  {face.Name}" : $"样品一  {p.Sample}";
            sb.AddText(320, yTop + 172, 330, 42, subTag, 2200, BrandBlue, bold: false, align: A.TextAlignmentTypeValues.Right);
            textStartY = yTop + 224;
        }
        else
        {
            string subTag = p.Faces.Count > 1 ? $"样品{ToChineseNum(face.Index)} · {face.Name}" : $"样品一 · {p.Sample}";
            sb.AddText(102, yTop + 32, 544, 44, subTag, 2400, BrandBlue, bold: false, align: A.TextAlignmentTypeValues.Center);
            sb.AddText(102, yTop + 82, 544, 54, "检测结论", 3400, BrandNavy, bold: true);
            textStartY = yTop + 146;
        }

        var paras = new List<ParaSpec>();
        int fz = chunk.Count >= 8 ? 1750 : 1950;
        foreach (var it in chunk)
        {
            string line = string.IsNullOrWhiteSpace(it.ConclusionLine)
                ? $"零件尺寸{it.Index}（{it.Name}）：{it.ActualText}{it.Unit}"
                : it.ConclusionLine;
            paras.Add(new ParaSpec(line, fz, InkMain, false, SpaceAfterPt: chunk.Count >= 8 ? 3 : 5));
        }
        bool anyNominal = (face.Items ?? new List<LabItemDto>()).Any(x => x.HasNominal);
        if (!anyNominal && chunk.Count > 0)
            paras.Add(new ParaSpec("未提供真值，实际误差需自行判断。", 1750, InkMuted, true, SpaceAfterPt: 4));
        if (!string.IsNullOrWhiteSpace(p.LabNote))
            paras.Add(new ParaSpec(p.LabNote.Trim(), 1750, BrandBlue, false, SpaceAfterPt: 2));

        sb.AddMultiParaText(102, textStartY, 548, yTop + hCard - textStartY - 16, paras);

        // 中栏：推荐型号深蓝主视觉块
        sb.AddRect(696, yTop, 608, hCard, BrandBlue);
        sb.AddText(754, yTop + 56, 492, 48, "推荐型号", 2800, "B7D4FF", bold: false);

        int modelFz = p.ModelCode.Length > 15 ? 3600 : (p.ModelCode.Length > 11 ? 4200 : 4800);
        sb.AddText(754, yTop + 128, 510, 96, p.ModelCode, modelFz, "FFFFFF", bold: true);

        sb.AddRect(754, yTop + 250, 290, 8, BrandCyan);

        var midParas = new List<ParaSpec>
        {
            new ParaSpec(p.ModelSeriesLabel, 2800, "FFFFFF", true, SpaceAfterPt: 14)
        };
        if (!string.IsNullOrWhiteSpace(p.SensorOption))
            midParas.Add(new ParaSpec(p.SensorOption.Trim(), 2400, "D6ECFF", false, SpaceAfterPt: 14));
        midParas.Add(new ParaSpec(p.Fixture, 2500, "FFFFFF", false, SpaceAfterPt: 14));
        midParas.Add(new ParaSpec($"实测节拍：{p.Cycle}", 2200, "CBE3FF", false, SpaceAfterPt: 18));
        midParas.Add(new ParaSpec(p.ConsistencyNote, 1950, "A8CCFF", false, SpaceAfterPt: 4));

        sb.AddMultiParaText(754, yTop + 290, 502, 360, midParas);

        // 右栏：机型官方海报 / 3D 渲染实景图（SC / EC 均用深色底铺满，仅 SPT 浅灰底自适应居中）
        sb.AddRect(1304, yTop, 540, hCard, p.ModelSeries == "spt" ? "D4DEE9" : "1E293B");
        var (posterBytes, posterExt) = ResolveModelPoster(p, sb.Brand);
        if (posterBytes != null && posterBytes.Length > 0)
            sb.AddImage(1304, yTop, 540, hCard, posterBytes, posterExt, cover: p.ModelSeries != "spt");

        sb.Save();
    }

    /* ========================================================================
     *  02 SOLUTION & CONCLUSION · 设备外观实物图（自动匹配 SC / EC / SPT）
     * ======================================================================== */
    private static void BuildHardwareOverviewSlide(SlideBuilder sb, LabProposalPayload p, int pageNum)
    {
        sb.AddStandardChrome("02  SOLUTION & CONCLUSION", "设备外观实物图", pageNum);

        if (p.ModelSeries == "ec")
        {
            // 二次元硬件原理说明（官方标注图：显示器 / 检测平台 / 钣金外壳 / 控制面板 + 正光 / 激光位移传感器）
            if (sb.Brand.HwEcLeft.Length > 0)
                sb.AddImage(92, 276, 770, 594, sb.Brand.HwEcLeft, ".jpg", cover: false);
            if (sb.Brand.HwEcRight.Length > 0)
                sb.AddImage(964, 304, 836, 524, sb.Brand.HwEcRight, ".jpg", cover: false);
            sb.AddText(110, 916, 1320, 46, "此页为二次元硬件原理说明，不代表选型二次元型号外观", 2600, BrandNavy, false);
        }
        else if (p.ModelSeries == "spt")
        {
            // 3D 大理石平台硬件原理说明
            sb.AddRect(84, 294, 720, 600, "D5DFE9", CardBorder, 1.2);
            if (sb.Brand.PosterSpt.Length > 0)
                sb.AddImage(104, 310, 680, 568, sb.Brand.PosterSpt, ".jpg", cover: false);

            var specs = new (string No, string Title, string Desc)[]
            {
                ("01", "大理石高稳床身", "天然花岗岩精密基准平台，热膨胀系数极低，保障微米级运动稳定性"),
                ("02", "激光 3D 轮廓传感器", "基于激光三角测量原理，实时输出高帧率点云、深度图与亮度图"),
                ("03", "精密直线运动模组", "最大移动行程可达 400mm，载重 15kg，支持多工位自动扫描"),
                ("04", "工业视觉测量软件", "自动完成平面度、台阶高度、轮廓度及 GD&T 批量判定与报表导出")
            };
            double sy = 294;
            foreach (var sp in specs)
            {
                sb.AddRect(852, sy, 990, 134, CardWhite, CardBorder, 1.2);
                sb.AddRect(876, sy + 28, 76, 76, BrandBlue);
                sb.AddText(876, sy + 42, 76, 48, sp.No, 2800, "FFFFFF", true, A.TextAlignmentTypeValues.Center);
                sb.AddText(976, sy + 22, 840, 42, sp.Title, 2600, BrandNavy, true);
                sb.AddText(976, sy + 68, 840, 54, sp.Desc, 1950, InkMuted, false);
                sy += 155;
            }
            sb.AddText(84, 922, 1400, 46, "此页为 3D 精密测量平台硬件原理说明，不代表最终定制型号外观", 2500, BrandNavy, false);
        }
        else
        {
            // 一键式闪测仪硬件原理说明（完全还原官方标注：设备正光 / 测量按钮 / 钣金外壳 / 检测平台 / 相机 / 双远心镜头）
            if (sb.Brand.HwScLeft.Length > 0)
                sb.AddImage(296, 266, 384, 608, sb.Brand.HwScLeft, ".png", cover: false);
            if (sb.Brand.HwScRight.Length > 0)
                sb.AddImage(936, 214, 680, 680, sb.Brand.HwScRight, ".png", cover: false);

            // 左侧机台引线标注（可编辑原生线条 + 文字）
            sb.AddCalloutLeft(126, 482, 372, "设备正光");
            sb.AddCalloutLeft(126, 668, 378, "测量按钮");
            sb.AddCalloutRight(580, 392, 826, "钣金外壳");
            sb.AddCalloutRight(520, 610, 772, "检测平台");

            // 右侧光学剖面引线标注
            sb.AddCalloutLeft(924, 304, 1188, "相机");
            sb.AddCalloutRight(1352, 412, 1690, "双远心镜头");

            sb.AddText(126, 920, 1400, 46, "此页为闪测仪硬件原理说明，不代表选型闪测仪型号外观", 2600, BrandNavy, false);
        }

        sb.Save();
    }

    /* ========================================================================
     *  02 SOLUTION & CONCLUSION · 设备检测流程（5步水平流程图）
     * ======================================================================== */
    private static void BuildWorkflowSlide(SlideBuilder sb, int pageNum)
    {
        sb.AddStandardChrome("02  SOLUTION & CONCLUSION", "设备检测流程", pageNum);

        var steps = new (string No, string Title)[]
        {
            ("01", "上料"),
            ("02", "触发测量"),
            ("03", "程序执行"),
            ("04", "软件自动判定\nOK/NG"),
            ("05", "生成报表")
        };

        const double cardY = 416;
        const double cardW = 304;
        const double cardH = 126;
        const double gap = 64;
        double x = 82;

        for (int i = 0; i < steps.Length; i++)
        {
            sb.AddRect(x, cardY, cardW, cardH, CardWhite, CardBorder, 1.4, rounded: true);
            sb.AddRect(x + 22, cardY + 30, 64, 64, BrandCyan, rounded: true);
            sb.AddText(x + 22, cardY + 42, 64, 42, steps[i].No, 2400, "FFFFFF", true, A.TextAlignmentTypeValues.Center);
            sb.AddText(x + 102, cardY + 26, cardW - 116, 76, steps[i].Title, 2400, BrandNavy, true, vAlign: A.TextAnchoringTypeValues.Center, lineSpacingPct: 118000);

            if (i < steps.Length - 1)
            {
                sb.AddRightArrow(x + cardW + 10, cardY + 46, 44, 34, BrandBlue);
            }
            x += cardW + gap;
        }

        // 上料方式子卡片 + 向上箭头
        sb.AddUpArrow(216, cardY + cardH + 14, 34, 54, BrandBlue);
        sb.AddRect(82, cardY + cardH + 80, 304, 156, CardWhite, CardBorder, 1.3, rounded: true);
        sb.AddRect(82, cardY + cardH + 80, 9, 156, BrandCyan);
        sb.AddText(110, cardY + cardH + 104, 260, 44, "上料方式", 2600, BrandNavy, true);
        sb.AddText(110, cardY + cardH + 158, 260, 44, "人工上料 / 机械手上料", 2200, InkMuted, false);

        sb.Save();
    }

    /* ========================================================================
     *  03 INSTALLATION · 特殊说明（01~05，已修复编号与文案）
     * ======================================================================== */
    private static void BuildSpecialNotesSlide(SlideBuilder sb, LabProposalPayload p, int pageNum)
    {
        sb.AddStandardChrome("03  INSTALLATION", "特殊说明", pageNum);

        var notes = new[]
        {
            $"本方案样品（{p.Sample}）工装要求：{p.Fixture}。",
            "技术调试仅对方案内约定的可测尺寸、可检缺陷负责；实际测试产品需与寄送样品一致。",
            "产品存在油污、灰尘、毛刺等不符合测试条件的情况时，检测效果无法保证。",
            "减少恶劣环境与外界强光干扰，定期清洁镜头和玻璃镜面。",
            "上下料时垂直取放，避免零件滑动划伤玻璃。"
        };

        double y = 300;
        for (int i = 0; i < notes.Length; i++)
        {
            sb.AddRect(92, y, 86, 86, BrandBlue);
            sb.AddText(92, y + 18, 86, 50, $"{i + 1:D2}", 3400, "FFFFFF", true, A.TextAlignmentTypeValues.Center);
            sb.AddText(218, y + 12, 1610, 68, notes[i], 2600, InkMain, false, vAlign: A.TextAnchoringTypeValues.Center);
            y += 128;
        }

        sb.Save();
    }

    /* ========================================================================
     *  03 INSTALLATION · 系统安装与运行环境
     * ======================================================================== */
    private static void BuildInstallEnvSlide(SlideBuilder sb, int pageNum)
    {
        sb.AddStandardChrome("03  INSTALLATION", "系统安装与运行环境", pageNum);

        var metrics = new (string Val, string Label)[]
        {
            ("25±2℃", "环境温度"),
            ("40%–60% RH", "空气湿度"),
            ("AC 220V / 50Hz", "供电要求"),
            ("避免大幅度震动", "环境要求")
        };

        double x = 92;
        const double cw = 406;
        const double gap = 38;
        foreach (var m in metrics)
        {
            sb.AddRect(x, 304, cw, 214, CardWhite, CardBorder, 1.25);
            sb.AddText(x + 20, 348, cw - 40, 64, m.Val, 3600, BrandBlue, true, A.TextAlignmentTypeValues.Center);
            sb.AddText(x + 20, 424, cw - 40, 46, m.Label, 2800, InkMuted, false, A.TextAlignmentTypeValues.Center);
            x += cw + gap;
        }

        // 底部暗景激光横幅 + 空间与维护要求
        sb.AddRect(92, 566, 1736, 390, "101828");
        if (sb.Brand.EnvBanner.Length > 0)
            sb.AddImage(92, 566, 1736, 390, sb.Brand.EnvBanner, ".jpg", cover: true);
        // 左侧深色文字护底横向渐变遮罩（0% 不透明过渡，消除硬竖缝）
        sb.AddHorizontalGradientRect(92, 566, 1120, 390, "0B1324", 86000, 66000, 52000, 0);

        sb.AddText(146, 610, 560, 56, "空间与维护要求", 3400, "FFFFFF", true);
        sb.AddMultiParaText(146, 682, 660, 240, new[]
        {
            new ParaSpec("●  设备摆放位置平稳，不可晃动", 2400, "E2EEFF", false, SpaceAfterPt: 10),
            new ParaSpec("●  避免外部强光与较强电子干扰", 2400, "E2EEFF", false, SpaceAfterPt: 10),
            new ParaSpec("●  定期清理镜头及零件摆放玻璃面", 2400, "E2EEFF", false, SpaceAfterPt: 10),
            new ParaSpec("●  避免玻璃表面划伤与磕碰", 2400, "E2EEFF", false, SpaceAfterPt: 4)
        });

        sb.Save();
    }

    /* ========================================================================
     *  04 NOTES & RECORD · 修改记录（原生 8 行表格）
     * ======================================================================== */
    private static void BuildRevisionLogSlide(SlideBuilder sb, LabProposalPayload p, int pageNum)
    {
        sb.AddStandardChrome("04  NOTES & RECORD", "修改记录", pageNum);

        var headers = new[] { "序号", "变更日期", "变更内容", "变更理由", "责任人" };
        var fracs = new[] { 0.08, 0.16, 0.42, 0.20, 0.14 };
        var rows = new List<TableRowSpec>
        {
            new TableRowSpec(new[] { "1", p.Date, $"{p.Sample}检测方案初版（{p.ModelCode}）", "方案编写", p.Engineer }, null)
        };
        for (int i = 2; i <= 8; i++)
            rows.Add(new TableRowSpec(new[] { i.ToString(CultureInfo.InvariantCulture), "", "", "", "" }, null));

        sb.AddTable(76, 344, 1768, 560, headers, fracs, rows, 2000, highlightLastCol: false, centerAll: true);
        sb.Save();
    }

    /* ========================================================================
     *  工具函数
     * ======================================================================== */
    private static (byte[]? Bytes, string Ext) ResolveModelPoster(LabProposalPayload p, BrandAssets brand)
    {
        // 如果前端传来了匹配该具体型号的独立渲染图，且不是通用占位，则使用之；否则用对应系列高颜值官方实拍海报
        var (customBytes, customExt) = DecodeImageOrNull(p.ModelPosterDataUrl);
        if (customBytes != null) return (customBytes, customExt);

        return p.ModelSeries switch
        {
            "ec" => (brand.PosterEc, ".jpg"),
            "spt" => (brand.PosterSpt, ".jpg"),
            _ => (brand.PosterSc, ".jpg")
        };
    }

    private static string ShortPrincipleCaption(string series) => series switch
    {
        "ec" => "使用二次元自动对焦，对同一平面外形进行自动边缘提取。",
        "spt" => "基于激光 3D 轮廓扫描原理，输出高精度点云与高度尺寸。",
        _ => "使用一键式闪测仪双远心光学系统，对平面轮廓自动提取测量。"
    };

    private static string? StatusColor(string? st) => st switch
    {
        "OK" => OkGreen,
        "NG" => AlertRed,
        "RISK" => RiskAmber,
        "UNMEAS" => AlertRed,
        _ => null
    };

    private static string Trunc(string s, int maxChars)
    {
        if (string.IsNullOrEmpty(s)) return "";
        return s.Length <= maxChars ? s : s[..(maxChars - 1)] + "…";
    }

    private static string ToChineseNum(int n) => n switch
    {
        1 => "一",
        2 => "二",
        3 => "三",
        4 => "四",
        5 => "五",
        6 => "六",
        7 => "七",
        8 => "八",
        9 => "九",
        10 => "十",
        _ => n.ToString(CultureInfo.InvariantCulture)
    };

    /// <summary>
    /// 解码 data:image/...;base64,...；若为 WebP / BMP / TIFF 等非 PPTX 通用格式，自动转码为 PNG/JPEG，确保 PowerPoint/WPS 100% 兼容。
    /// </summary>
    private static (byte[]? Bytes, string Ext) DecodeImageOrNull(string? dataUrl)
    {
        if (string.IsNullOrWhiteSpace(dataUrl)) return (null, ".png");
        try
        {
            string s = dataUrl.Trim();
            string mime = "image/png";
            string b64 = s;
            if (s.StartsWith("data:", StringComparison.OrdinalIgnoreCase))
            {
                int semi = s.IndexOf(';');
                int comma = s.IndexOf(',');
                if (comma < 0) return (null, ".png");
                if (semi > 5 && semi < comma) mime = s[5..semi].ToLowerInvariant();
                b64 = s[(comma + 1)..];
            }
            byte[] raw = Convert.FromBase64String(b64);
            if (raw.Length < 16) return (null, ".png");

            if (mime.Contains("jpeg") || mime.Contains("jpg")) return (raw, ".jpg");
            if (mime.Contains("png")) return (raw, ".png");

            // WebP / BMP / GIF 等统一经 WIC 转成 PNG（保留透明通道，100% 兼容 PowerPoint & WPS）
            using var msIn = new MemoryStream(raw);
            var dec = BitmapDecoder.Create(msIn, BitmapCreateOptions.PreservePixelFormat, BitmapCacheOption.OnLoad);
            var frame = dec.Frames[0];
            using var msOut = new MemoryStream();
            var enc = new PngBitmapEncoder();
            enc.Frames.Add(BitmapFrame.Create(frame));
            enc.Save(msOut);
            return (msOut.ToArray(), ".png");
        }
        catch
        {
            return (null, ".png");
        }
    }

    private static (int W, int H) GetImagePixelSize(byte[] bytes)
    {
        try
        {
            using var ms = new MemoryStream(bytes);
            var dec = BitmapDecoder.Create(ms, BitmapCreateOptions.DelayCreation, BitmapCacheOption.None);
            var f = dec.Frames[0];
            return (Math.Max(1, f.PixelWidth), Math.Max(1, f.PixelHeight));
        }
        catch
        {
            return (1600, 900);
        }
    }

    /* ========================================================================
     *  内部资源缓存 & OpenXML 幻灯片构造器
     * ======================================================================== */
    private sealed class BrandAssets
    {
        public byte[] CoverBuilding { get; }
        public byte[] LogoWhite { get; }
        public byte[] LogoBlue { get; }
        public byte[] Divider01 { get; }
        public byte[] Divider02 { get; }
        public byte[] Divider03 { get; }
        public byte[] EnvBanner { get; }
        public byte[] HwScLeft { get; }
        public byte[] HwScRight { get; }
        public byte[] HwEcLeft { get; }
        public byte[] HwEcRight { get; }
        public byte[] PosterSc { get; }
        public byte[] PosterEc { get; }
        public byte[] PosterSpt { get; }

        public BrandAssets(string dir)
        {
            byte[] Load(string name)
            {
                string fp = Path.Combine(dir, name);
                return File.Exists(fp) ? File.ReadAllBytes(fp) : Array.Empty<byte>();
            }
            CoverBuilding = Load("cover-building.jpg");
            LogoWhite = Load("logo-white.png");
            LogoBlue = Load("logo-blue.png");
            Divider01 = Load("divider-01.jpg");
            Divider02 = Load("divider-02.jpg");
            Divider03 = Load("divider-03.jpg");
            EnvBanner = Load("env-banner.jpg");
            HwScLeft = Load("hw-sc-left.png");
            HwScRight = Load("hw-sc-right.png");
            HwEcLeft = Load("hw-ec-left.jpg");
            HwEcRight = Load("hw-ec-right.jpg");
            PosterSc = Load("poster-sc.jpg");
            PosterEc = Load("poster-ec.jpg");
            PosterSpt = Load("poster-spt.jpg");
        }
    }

    private sealed record ParaSpec(string Text, int SizeHundredths, string ColorHex, bool Bold = false, int SpaceAfterPt = 6, A.TextAlignmentTypeValues? Align = null);
    private sealed record TableRowSpec(string[] Cells, string? StatusColorHex);

    private sealed class SlideBuilder
    {
        public BrandAssets Brand { get; }
        private readonly SlidePart _part;
        private readonly Slide _slide;
        private readonly ShapeTree _tree;
        private uint _nextId = 2;

        public SlideBuilder(SlidePart part, BrandAssets brand)
        {
            _part = part;
            Brand = brand;
            _tree = new ShapeTree(
                new NonVisualGroupShapeProperties(
                    new NonVisualDrawingProperties { Id = 1U, Name = "" },
                    new NonVisualGroupShapeDrawingProperties(),
                    new ApplicationNonVisualDrawingProperties()),
                new GroupShapeProperties(new A.TransformGroup()));
            _slide = new Slide(new CommonSlideData(_tree), new ColorMapOverride(new A.MasterColorMapping()));
            _part.Slide = _slide;
        }

        private static long Px(double v) => (long)Math.Round(v * EmuPerPx);

        public void SetBackgroundColor(string hex)
        {
            var csd = _slide.CommonSlideData!;
            csd.Background = new Background(
                new BackgroundProperties(
                    new A.SolidFill(new A.RgbColorModelHex { Val = hex })));
        }

        public void AddStandardChrome(string kicker, string title, int pageNum)
        {
            SetBackgroundColor(CanvasBg);
            // 顶部青色细条
            AddRect(0, 0, 1920, 10, BrandCyan);
            // 底部品牌深蓝页脚条
            AddRect(0, 1034, 1920, 46, BrandBlue);
            AddText(72, 1041, 820, 32, "浙江匠选科技有限公司｜专注自动化领域16年", 1600, "FFFFFF", false);
            AddText(1734, 1041, 114, 32, $"{pageNum:D2}", 1700, "FFFFFF", true, A.TextAlignmentTypeValues.Right);

            // 右上角 JONVIS 匠选 LOGO
            if (Brand.LogoBlue.Length > 0)
                AddImage(1490, 96, 354, 84, Brand.LogoBlue, ".png", cover: false);

            // 左侧章节标题区
            AddText(76, 102, 1180, 48, kicker, 3400, BrandBlue, false);
            AddText(76, 166, 1300, 74, title, 4500, BrandNavy, true);
            AddRect(76, 248, 134, 8, BrandCyan);
        }

        public void AddRect(
            double x, double y, double w, double h,
            string fillHex,
            string? borderHex = null,
            double borderPt = 1.0,
            int alphaPct = 100000,
            bool rounded = false)
        {
            uint id = _nextId++;
            var solidFill = new A.SolidFill(
                alphaPct < 100000
                    ? new A.RgbColorModelHex(new A.Alpha { Val = alphaPct }) { Val = fillHex }
                    : new A.RgbColorModelHex { Val = fillHex });

            var geom = new A.PresetGeometry { Preset = rounded ? A.ShapeTypeValues.RoundRectangle : A.ShapeTypeValues.Rectangle };
            geom.Append(rounded
                ? new A.AdjustValueList(new A.ShapeGuide { Name = "adj", Formula = "val 10000" })
                : new A.AdjustValueList());

            var spPr = new P.ShapeProperties(
                new A.Transform2D(new A.Offset { X = Px(x), Y = Px(y) }, new A.Extents { Cx = Px(w), Cy = Px(h) }),
                geom,
                solidFill);

            if (!string.IsNullOrEmpty(borderHex))
            {
                spPr.Append(new A.Outline(new A.SolidFill(new A.RgbColorModelHex { Val = borderHex }))
                {
                    Width = (int)Math.Round(borderPt * 12700)
                });
            }
            else
            {
                spPr.Append(new A.Outline(new A.NoFill()));
            }

            _tree.Append(new P.Shape(
                new P.NonVisualShapeProperties(
                    new P.NonVisualDrawingProperties { Id = id, Name = $"Rect {id}" },
                    new P.NonVisualShapeDrawingProperties(),
                    new ApplicationNonVisualDrawingProperties()),
                spPr,
                new P.TextBody(
                    new A.BodyProperties { Wrap = A.TextWrappingValues.None },
                    new A.ListStyle(),
                    new A.Paragraph())));
        }

        public void AddHorizontalGradientRect(
            double x, double y, double w, double h,
            string colorHex,
            int startAlphaPct,
            int midAlphaPct,
            int midPosPct = 55000,
            int endAlphaPct = 0)
        {
            uint id = _nextId++;
            var gradFill = new A.GradientFill(
                new A.GradientStopList(
                    new A.GradientStop(new A.RgbColorModelHex(new A.Alpha { Val = startAlphaPct }) { Val = colorHex }) { Position = 0 },
                    new A.GradientStop(new A.RgbColorModelHex(new A.Alpha { Val = midAlphaPct }) { Val = colorHex }) { Position = midPosPct },
                    new A.GradientStop(new A.RgbColorModelHex(new A.Alpha { Val = endAlphaPct }) { Val = colorHex }) { Position = 100000 }),
                new A.LinearGradientFill { Angle = 0, Scaled = true })
            {
                RotateWithShape = true
            };

            var spPr = new P.ShapeProperties(
                new A.Transform2D(new A.Offset { X = Px(x), Y = Px(y) }, new A.Extents { Cx = Px(w), Cy = Px(h) }),
                new A.PresetGeometry(new A.AdjustValueList()) { Preset = A.ShapeTypeValues.Rectangle },
                gradFill,
                new A.Outline(new A.NoFill()));

            _tree.Append(new P.Shape(
                new P.NonVisualShapeProperties(
                    new P.NonVisualDrawingProperties { Id = id, Name = $"GradRect {id}" },
                    new P.NonVisualShapeDrawingProperties(),
                    new ApplicationNonVisualDrawingProperties()),
                spPr,
                new P.TextBody(
                    new A.BodyProperties { Wrap = A.TextWrappingValues.None },
                    new A.ListStyle(),
                    new A.Paragraph())));
        }

        public void AddRightArrow(double x, double y, double w, double h, string fillHex)
            => AddPresetShape(x, y, w, h, A.ShapeTypeValues.RightArrow, fillHex);

        public void AddUpArrow(double x, double y, double w, double h, string fillHex)
            => AddPresetShape(x, y, w, h, A.ShapeTypeValues.UpArrow, fillHex);

        private void AddPresetShape(double x, double y, double w, double h, A.ShapeTypeValues preset, string fillHex)
        {
            uint id = _nextId++;
            var spPr = new P.ShapeProperties(
                new A.Transform2D(new A.Offset { X = Px(x), Y = Px(y) }, new A.Extents { Cx = Px(w), Cy = Px(h) }),
                new A.PresetGeometry(new A.AdjustValueList()) { Preset = preset },
                new A.SolidFill(new A.RgbColorModelHex { Val = fillHex }),
                new A.Outline(new A.NoFill()));

            _tree.Append(new P.Shape(
                new P.NonVisualShapeProperties(
                    new P.NonVisualDrawingProperties { Id = id, Name = $"Shape {id}" },
                    new P.NonVisualShapeDrawingProperties(),
                    new ApplicationNonVisualDrawingProperties()),
                spPr,
                new P.TextBody(new A.BodyProperties(), new A.ListStyle(), new A.Paragraph())));
        }

        public void AddCalloutLeft(double textX, double y, double dotX, string label)
        {
            AddText(textX, y - 34, dotX - textX - 18, 36, label, 2400, BrandBlue, true);
            AddRect(textX, y + 4, dotX - textX, 3, BrandBlue);
            AddPresetShape(dotX - 8, y - 4, 18, 18, A.ShapeTypeValues.Ellipse, BrandBlue);
        }

        public void AddCalloutRight(double dotX, double y, double endX, string label)
        {
            AddPresetShape(dotX - 8, y - 4, 18, 18, A.ShapeTypeValues.Ellipse, BrandBlue);
            AddRect(dotX, y + 4, endX - dotX, 3, BrandBlue);
            AddText(dotX + 24, y - 34, endX - dotX - 10, 36, label, 2400, BrandBlue, true, A.TextAlignmentTypeValues.Right);
        }

        public void AddText(
            double x, double y, double w, double h,
            string text,
            int sizeHundredths,
            string colorHex,
            bool bold = false,
            A.TextAlignmentTypeValues? align = null,
            A.TextAnchoringTypeValues? vAlign = null,
            int lineSpacingPct = 115000)
        {
            var lines = (text ?? "").Replace("\r\n", "\n").Split('\n');
            var specs = lines.Select(l => new ParaSpec(l, sizeHundredths, colorHex, bold, SpaceAfterPt: 2, Align: align)).ToList();
            AddMultiParaText(x, y, w, h, specs, vAlign, lineSpacingPct);
        }

        public void AddMultiParaText(
            double x, double y, double w, double h,
            IEnumerable<ParaSpec> paras,
            A.TextAnchoringTypeValues? vAlign = null,
            int lineSpacingPct = 118000)
        {
            uint id = _nextId++;
            var bodyPr = new A.BodyProperties
            {
                Wrap = A.TextWrappingValues.Square,
                LeftInset = 0,
                RightInset = 0,
                TopInset = 0,
                BottomInset = 0
            };
            if (vAlign.HasValue) bodyPr.Anchor = vAlign.Value;

            var tb = new P.TextBody(bodyPr, new A.ListStyle());
            foreach (var ps in paras)
            {
                var pPr = new A.ParagraphProperties
                {
                    Alignment = ps.Align ?? A.TextAlignmentTypeValues.Left
                };
                pPr.Append(new A.LineSpacing(new A.SpacingPercent { Val = lineSpacingPct }));
                if (ps.SpaceAfterPt > 0)
                    pPr.Append(new A.SpaceAfter(new A.SpacingPoints { Val = ps.SpaceAfterPt * 100 }));

                var rPr = new A.RunProperties(
                    new A.SolidFill(new A.RgbColorModelHex { Val = ps.ColorHex }),
                    new A.LatinFont { Typeface = FontFamily },
                    new A.EastAsianFont { Typeface = FontFamily })
                {
                    Language = "zh-CN",
                    FontSize = ps.SizeHundredths,
                    Bold = ps.Bold
                };

                var para = new A.Paragraph(pPr, new A.Run(rPr, new A.Text(ps.Text ?? "")));
                tb.Append(para);
            }

            _tree.Append(new P.Shape(
                new P.NonVisualShapeProperties(
                    new P.NonVisualDrawingProperties { Id = id, Name = $"Text {id}" },
                    new P.NonVisualShapeDrawingProperties { TextBox = true },
                    new ApplicationNonVisualDrawingProperties()),
                new P.ShapeProperties(
                    new A.Transform2D(new A.Offset { X = Px(x), Y = Px(y) }, new A.Extents { Cx = Px(w), Cy = Px(h) }),
                    new A.PresetGeometry(new A.AdjustValueList()) { Preset = A.ShapeTypeValues.Rectangle },
                    new A.NoFill(),
                    new A.Outline(new A.NoFill())),
                tb));
        }

        public void AddImage(double x, double y, double w, double h, byte[] bytes, string ext, bool cover = false)
        {
            if (bytes == null || bytes.Length == 0) return;

            var (iw, ih) = GetImagePixelSize(bytes);
            double drawX = x, drawY = y, drawW = w, drawH = h;
            A.SourceRectangle? srcRect = null;

            double imgAspect = (double)iw / ih;
            double boxAspect = w / h;

            if (cover)
            {
                // 裁剪居中铺满目标矩形（避免拉伸变形）
                if (imgAspect > boxAspect)
                {
                    double cropFrac = (1.0 - boxAspect / imgAspect) / 2.0;
                    int val = (int)Math.Round(cropFrac * 100000);
                    srcRect = new A.SourceRectangle { Left = val, Right = val };
                }
                else if (imgAspect < boxAspect)
                {
                    double cropFrac = (1.0 - imgAspect / boxAspect) / 2.0;
                    int val = (int)Math.Round(cropFrac * 100000);
                    srcRect = new A.SourceRectangle { Top = val, Bottom = val };
                }
            }
            else
            {
                // 等比缩放居中放入目标矩形（不裁剪、不变形）
                if (imgAspect > boxAspect)
                {
                    drawW = w;
                    drawH = w / imgAspect;
                    drawY = y + (h - drawH) / 2.0;
                }
                else
                {
                    drawH = h;
                    drawW = h * imgAspect;
                    drawX = x + (w - drawW) / 2.0;
                }
            }

            var partType = ext.Equals(".jpg", StringComparison.OrdinalIgnoreCase) || ext.Equals(".jpeg", StringComparison.OrdinalIgnoreCase)
                ? ImagePartType.Jpeg
                : ImagePartType.Png;
            var imgPart = _part.AddImagePart(partType);
            using (var ms = new MemoryStream(bytes))
                imgPart.FeedData(ms);
            string relId = _part.GetIdOfPart(imgPart);

            uint id = _nextId++;
            var blipFill = new P.BlipFill(new A.Blip { Embed = relId });
            if (srcRect != null) blipFill.Append(srcRect);
            blipFill.Append(new A.Stretch(new A.FillRectangle()));

            _tree.Append(new P.Picture(
                new P.NonVisualPictureProperties(
                    new P.NonVisualDrawingProperties { Id = id, Name = $"Pic {id}" },
                    new P.NonVisualPictureDrawingProperties(new A.PictureLocks { NoChangeAspect = true }),
                    new ApplicationNonVisualDrawingProperties()),
                blipFill,
                new P.ShapeProperties(
                    new A.Transform2D(
                        new A.Offset { X = Px(drawX), Y = Px(drawY) },
                        new A.Extents { Cx = Px(drawW), Cy = Px(drawH) }),
                    new A.PresetGeometry(new A.AdjustValueList()) { Preset = A.ShapeTypeValues.Rectangle })));
        }

        public void AddTable(
            double x, double y, double w, double h,
            string[] headers, double[] colFracs,
            List<TableRowSpec> rows,
            int fontSizeHundredths,
            bool highlightLastCol = false,
            bool centerAll = false)
        {
            uint id = _nextId++;
            int cols = headers.Length;
            long rowH = Px(h / Math.Max(1, rows.Count + 1));

            var tbl = new A.Table(new A.TableProperties { FirstRow = true, BandRow = true });
            var grid = new A.TableGrid();
            for (int c = 0; c < cols; c++)
                grid.Append(new A.GridColumn { Width = Px(w * colFracs[c]) });
            tbl.Append(grid);

            // 表头行
            var hdrRow = new A.TableRow { Height = rowH };
            for (int c = 0; c < cols; c++)
            {
                var align = (centerAll || c > 0) ? A.TextAlignmentTypeValues.Center : A.TextAlignmentTypeValues.Left;
                hdrRow.Append(BuildCell(headers[c], fontSizeHundredths, "FFFFFF", bold: true, fillHex: BrandHeader, align: align));
            }
            tbl.Append(hdrRow);

            // 数据行
            for (int r = 0; r < rows.Count; r++)
            {
                var spec = rows[r];
                string bg = (r % 2 == 1) ? ZebraRow : CardWhite;
                var tr = new A.TableRow { Height = rowH };
                for (int c = 0; c < cols; c++)
                {
                    string val = c < spec.Cells.Length ? spec.Cells[c] : "";
                    var align = centerAll
                        ? A.TextAlignmentTypeValues.Center
                        : (c == 0 ? A.TextAlignmentTypeValues.Left : A.TextAlignmentTypeValues.Right);
                    string colHex = (highlightLastCol && c == cols - 1 && !string.IsNullOrEmpty(spec.StatusColorHex))
                        ? spec.StatusColorHex!
                        : InkMain;
                    bool isBold = highlightLastCol && c == cols - 1 && !string.IsNullOrEmpty(spec.StatusColorHex);
                    tr.Append(BuildCell(val, fontSizeHundredths, colHex, bold: isBold, fillHex: bg, align: align));
                }
                tbl.Append(tr);
            }

            var gf = new P.GraphicFrame(
                new P.NonVisualGraphicFrameProperties(
                    new P.NonVisualDrawingProperties { Id = id, Name = $"Table {id}" },
                    new P.NonVisualGraphicFrameDrawingProperties(new A.GraphicFrameLocks { NoGrouping = true }),
                    new ApplicationNonVisualDrawingProperties()),
                new P.Transform(new A.Offset { X = Px(x), Y = Px(y) }, new A.Extents { Cx = Px(w), Cy = Px(h) }),
                new A.Graphic(new A.GraphicData(tbl) { Uri = "http://schemas.openxmlformats.org/drawingml/2006/table" }));

            _tree.Append(gf);
        }

        private static A.TableCell BuildCell(string text, int fontSize, string textHex, bool bold, string fillHex, A.TextAlignmentTypeValues align)
        {
            var tcPr = new A.TableCellProperties(
                new A.LeftBorderLineProperties(new A.SolidFill(new A.RgbColorModelHex { Val = "CFDCEB" })) { Width = 12700 },
                new A.RightBorderLineProperties(new A.SolidFill(new A.RgbColorModelHex { Val = "CFDCEB" })) { Width = 12700 },
                new A.TopBorderLineProperties(new A.SolidFill(new A.RgbColorModelHex { Val = "CFDCEB" })) { Width = 12700 },
                new A.BottomBorderLineProperties(new A.SolidFill(new A.RgbColorModelHex { Val = "CFDCEB" })) { Width = 12700 },
                new A.SolidFill(new A.RgbColorModelHex { Val = fillHex }))
            {
                Anchor = A.TextAnchoringTypeValues.Center,
                LeftMargin = 76200,
                RightMargin = 76200,
                TopMargin = 38100,
                BottomMargin = 38100
            };

            var rPr = new A.RunProperties(
                new A.SolidFill(new A.RgbColorModelHex { Val = textHex }),
                new A.LatinFont { Typeface = FontFamily },
                new A.EastAsianFont { Typeface = FontFamily })
            {
                Language = "zh-CN",
                FontSize = fontSize,
                Bold = bold
            };

            return new A.TableCell(
                new A.TextBody(
                    new A.BodyProperties(),
                    new A.ListStyle(),
                    new A.Paragraph(
                        new A.ParagraphProperties { Alignment = align },
                        new A.Run(rPr, new A.Text(text ?? "")))),
                tcPr);
        }

        public void Save() => _slide.Save();
    }
}
