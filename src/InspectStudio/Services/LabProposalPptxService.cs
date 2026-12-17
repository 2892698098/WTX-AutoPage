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
 *  v1.19.0 紧凑高密度专业版 · 100% 离线零外部依赖 · 画布 1920×1080 (24384000×13716000 EMU)
 *  包含：目录+KPI总览 / 样品需求 / 8列完整实测表 / 重复性&SPC双图 / 逐项局部放大对照 /
 *       综合结论选型 / 机型技术参数与配置清单 / 硬件图解 / 流程与MES能力 / 原始重复明细 / 9页企业附录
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
    public LabSummaryDto? Summary { get; set; }
    public LabModelSpecDto? ModelSpec { get; set; }
    public List<LabFaceDto> Faces { get; set; } = new();
}

public sealed class LabSummaryDto
{
    public int TotalFaces { get; set; }
    public int TotalItems { get; set; }
    public int MaxTrials { get; set; }
    public int OkCount { get; set; }
    public int RiskCount { get; set; }
    public int NgCount { get; set; }
    public int UnmeasCount { get; set; }
    public int InfoCount { get; set; }
    public string PassRateText { get; set; } = "—";
    public string MaxRangeText { get; set; } = "—";
    public string AvgRangeText { get; set; } = "—";
    public string AvgCpkText { get; set; } = "—";
    public string MinCpkText { get; set; } = "—";
    public string TightestTolText { get; set; } = "—";
    public string OverallHeadline { get; set; } = "";
    public string RiskRecommendation { get; set; } = "";
}

public sealed class LabModelSpecDto
{
    public string Title { get; set; } = "";
    public string Slogan { get; set; } = "";
    public string Badge { get; set; } = "";
    public string RangeShort { get; set; } = "";
    public string AccShort { get; set; } = "";
    public string CycleShort { get; set; } = "";
    public string FitScene { get; set; } = "";
    public string Summary { get; set; } = "";
    public List<LabKeynoteDto> Keynotes { get; set; } = new();
    public List<LabKvDto> Specs { get; set; } = new();
    public List<LabBentoDto> Bento { get; set; } = new();
    public List<LabConfigRowDto> ConfigRows { get; set; } = new();
    public List<string> SelectionReasons { get; set; } = new();
}

public sealed class LabKeynoteDto
{
    public string Val { get; set; } = "";
    public string Unit { get; set; } = "";
    public string Desc { get; set; } = "";
}

public sealed class LabKvDto
{
    public string Key { get; set; } = "";
    public string Val { get; set; } = "";
}

public sealed class LabBentoDto
{
    public string No { get; set; } = "";
    public string Title { get; set; } = "";
    public string Desc { get; set; } = "";
}

public sealed class LabConfigRowDto
{
    public string Item { get; set; } = "";
    public string Spec { get; set; } = "";
    public string Qty { get; set; } = "1 套";
    public string Kind { get; set; } = "标配";
}

public sealed class LabFaceDto
{
    public int Index { get; set; } = 1;
    public string Name { get; set; } = "正面";
    public string SamplePhotoDataUrl { get; set; } = "";
    public string AnnotatedBlueprintDataUrl { get; set; } = "";
    public string AnnotatedShotDataUrl { get; set; } = "";
    public string ChartImageDataUrl { get; set; } = "";
    public int MaxTrials { get; set; } = 0;
    public int OkCount { get; set; }
    public int RiskCount { get; set; }
    public int NgCount { get; set; }
    public int UnmeasCount { get; set; }
    public string PassRateText { get; set; } = "—";
    public string MaxRangeText { get; set; } = "—";
    public string MinCpkText { get; set; } = "—";
    public string TightestTolText { get; set; } = "—";
    public List<string> OpticalNotes { get; set; } = new();
    public List<LabItemDto> Items { get; set; } = new();
}

public sealed class LabItemDto
{
    public int Index { get; set; }
    public string FaceName { get; set; } = "";
    public string Name { get; set; } = "";
    public string Unit { get; set; } = "mm";
    public bool HasNominal { get; set; }
    public string NomText { get; set; } = "—";
    public string TolText { get; set; } = "—";
    public string ActualText { get; set; } = "—";
    public string DevText { get; set; } = "—";
    public string MinText { get; set; } = "—";
    public string MaxText { get; set; } = "—";
    public string MinMaxText { get; set; } = "—";
    public string RangeText { get; set; } = "—";
    public string TolUsageText { get; set; } = "—";
    public string CpkText { get; set; } = "—";
    public string CpkGrade { get; set; } = "";
    public string Status { get; set; } = "INFO"; // OK | NG | RISK | UNMEAS | INFO
    public string StatusLabel { get; set; } = "实测";
    public string LocShort { get; set; } = "";
    public string ActionShort { get; set; } = "";
    public string ConclusionLine { get; set; } = "";
    public string Note { get; set; } = "";
    public string LeftCropDataUrl { get; set; } = "";
    public string RightCropDataUrl { get; set; } = "";
    public string ItemChartDataUrl { get; set; } = "";
    public List<double> Trials { get; set; } = new();
    public double? Lsl { get; set; }
    public double? Usl { get; set; }
}

public static class LabProposalPptxService
{
    private const long EmuPerPx = 12700L; // 1920 * 12700 = 24384000, 1080 * 12700 = 13716000
    private const string FontFamily = "Microsoft YaHei";

    // JONVIS 匠选 v2.0 极简亮白高对比视觉色板
    private const string BrandBlue = "1B56B5";
    private const string BrandNavy = "0F172A";
    private const string BrandHeader = "F8FAFC";
    private const string BrandCyan = "0EA5E9";
    private const string CanvasBg = "FFFFFF";
    private const string CardWhite = "FFFFFF";
    private const string CardSoft = "F5F7FA";
    private const string CardBorder = "E2E8F0";
    private const string InkMain = "0F172A";
    private const string InkMuted = "64748B";
    private const string AlertRed = "C81E1E";
    private const string AlertBg = "FDECEC";
    private const string OkGreen = "0D7A43";
    private const string OkBg = "E9F7EF";
    private const string RiskAmber = "B45309";
    private const string RiskBg = "FEF5E6";
    private const string InfoBg = "EBF2FC";
    private const string ZebraRow = "F8FAFC";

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

            var brand = new BrandAssets(assetDir);
            NormalizePayload(payload);

            int totalSlideCount;
            using (var doc = PresentationDocument.Open(tempWork, true))
            {
                var presPart = doc.PresentationPart
                    ?? throw new InvalidOperationException("PPTX 母版缺少 PresentationPart");
                var pres = presPart.Presentation
                    ?? throw new InvalidOperationException("PPTX 母版缺少 Presentation 根节点");
                var slideIdList = pres.SlideIdList ??= new SlideIdList();

                var blankLayout = FindCleanBlankLayout(presPart)
                    ?? throw new InvalidOperationException("PPTX 母版缺少可用空白版式");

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

                var dynamicSlideIds = new List<SlideId>();
                var allBuilders = new List<SlideBuilder>();
                var postLinkActions = new List<Action>();
                SlideBuilder? tocSlide = null;
                int pageCounter = 0;

                SlideBuilder NewDynamicSlide()
                {
                    pageCounter++;
                    var slidePart = presPart.AddNewPart<SlidePart>();
                    slidePart.AddPart(blankLayout);
                    var builder = new SlideBuilder(slidePart, brand, pageCounter, tocSlide?.Part);
                    allBuilders.Add(builder);
                    string relId = presPart.GetIdOfPart(slidePart);
                    dynamicSlideIds.Add(new SlideId { Id = nextSlideId++, RelationshipId = relId });
                    return builder;
                }

                var faces = payload.Faces.Count > 0 ? payload.Faces : new List<LabFaceDto> { new LabFaceDto { Index = 1, Name = "正面" } };

                // 1. 封面
                BuildCoverSlide(NewDynamicSlide(), payload);

                // 2. 方案总目录 + 综合检测结论总览 KPI（创建占位，所有章节与页码确定后补写精准跳转热区）
                tocSlide = NewDynamicSlide();

                // 3. 章节分隔页 01
                var sec01Slide = NewDynamicSlide();
                BuildSectionDividerSlide(
                    sec01Slide,
                    secNo: "01",
                    title: "客户样品图片和\n客户检测需求",
                    enLabel: "SAMPLE & REQUIREMENT",
                    subDesc: "客户样品、图纸与重点检测尺寸",
                    photoBytes: brand.Divider01,
                    photoExt: ".jpg");

                // 4. 每测量面：01 客户样品与检测需求
                foreach (var face in faces)
                {
                    BuildSampleRequirementSlide(NewDynamicSlide(), payload, face, pageCounter);
                }

                // 5. 章节分隔页 02
                var sec02Slide = NewDynamicSlide();
                BuildSectionDividerSlide(
                    sec02Slide,
                    secNo: "02",
                    title: "检测方案与结论",
                    enLabel: "SOLUTION & CONCLUSION",
                    subDesc: "软件检测效果、精度分析、逐项测点详解与设备选型",
                    photoBytes: brand.Divider02,
                    photoExt: ".jpg");

                // 6. 每测量面：大字精简实测总表（每页最多 6 行，行内点击直达对应单项详情页）+ 精度趋势
                var effectRowLinks = new List<(SlideBuilder Slide, int ItemIndex, double Y, double H)>();
                foreach (var face in faces)
                {
                    var items = face.Items ?? new List<LabItemDto>();
                    int rowsPerTbl = items.Count <= 7 ? Math.Max(1, items.Count) : 6;
                    var tblChunks = ChunkList(items, rowsPerTbl);
                    for (int ci = 0; ci < tblChunks.Count; ci++)
                    {
                        var effSlide = NewDynamicSlide();
                        var rowBoxes = BuildSoftwareEffectSlide(effSlide, payload, face, tblChunks[ci], ci, tblChunks.Count, pageCounter);
                        foreach (var rb in rowBoxes)
                            effectRowLinks.Add((effSlide, rb.ItemIndex, rb.Y, rb.H));
                    }

                    // 每面仅输出 1 页精炼「成像原理与精度趋势总览」（详细逐项均已独立成页，告别零散尾页！）
                    bool hasChart = !string.IsNullOrWhiteSpace(face.ChartImageDataUrl);
                    var topHighlights = items
                        .OrderBy(x => x.Status == "NG" ? 0 : (x.Status == "RISK" ? 1 : (x.Status == "UNMEAS" ? 2 : 3)))
                        .Take(hasChart ? 4 : 6)
                        .ToList();
                    BuildDataPrincipleSlide(NewDynamicSlide(), payload, face, topHighlights, 0, 1, hasChart, pageCounter);
                }

                // 7. 逐项测点快速跳转目录 + 一页一项大字高清详情页
                var detailItems = faces.SelectMany(f => f.Items ?? new List<LabItemDto>()).ToList();
                var itemSlideByIndex = new Dictionary<int, SlideBuilder>();
                var itemTocSlides = new List<SlideBuilder>();
                if (detailItems.Count > 0)
                {
                    var tocChunks = ChunkList(detailItems, 12);
                    for (int ti = 0; ti < tocChunks.Count; ti++)
                        itemTocSlides.Add(NewDynamicSlide());

                    var itemSlides = new List<SlideBuilder>();
                    for (int ii = 0; ii < detailItems.Count; ii++)
                    {
                        var sItem = NewDynamicSlide();
                        itemSlides.Add(sItem);
                        itemSlideByIndex[detailItems[ii].Index] = sItem;
                    }

                    // 写入逐项测点快速跳转目录（含精准页码 + 卡片超链接）
                    var firstItemToc = itemTocSlides[0];
                    for (int ti = 0; ti < tocChunks.Count; ti++)
                    {
                        SlideBuilder? prevToc = ti > 0 ? itemTocSlides[ti - 1] : null;
                        SlideBuilder? nextToc = ti + 1 < tocChunks.Count ? itemTocSlides[ti + 1] : null;
                        BuildItemDirectorySlide(itemTocSlides[ti], payload, tocChunks[ti], ti, tocChunks.Count, itemSlideByIndex, prevToc, nextToc);
                    }

                    // 写入每一项独立详情页（含 上一项 / 返回测项目录 / 返回总目录 / 下一项 超链接）
                    for (int ii = 0; ii < detailItems.Count; ii++)
                    {
                        var it = detailItems[ii];
                        var ownerFace = faces.FirstOrDefault(f => string.Equals(f.Name, it.FaceName, StringComparison.Ordinal)) ?? faces[0];
                        SlideBuilder? prevSlide = ii > 0 ? itemSlides[ii - 1] : null;
                        SlideBuilder? nextSlide = ii + 1 < detailItems.Count ? itemSlides[ii + 1] : null;
                        BuildSingleItemSpotlightSlide(itemSlides[ii], payload, ownerFace, it, ii + 1, detailItems.Count, firstItemToc, tocSlide, prevSlide, nextSlide);
                    }
                }

                // 8. 方案综合结论与推荐机型选型
                var modelSlide = NewDynamicSlide();
                BuildConclusionModelSlide(modelSlide, payload, faces, pageCounter);

                // 9. 推荐机型核心技术参数与标准/选配清单
                BuildModelSpecConfigSlide(NewDynamicSlide(), payload, pageCounter);

                // 10. 设备外观实物图
                BuildHardwareOverviewSlide(NewDynamicSlide(), payload, pageCounter);

                // 11. 设备检测流程与软件/MES 产线集成能力
                BuildWorkflowSlide(NewDynamicSlide(), payload, pageCounter);

                // 12. 章节分隔页 03
                var sec03Slide = NewDynamicSlide();
                BuildSectionDividerSlide(
                    sec03Slide,
                    secNo: "03",
                    title: "系统安装要求",
                    enLabel: "INSTALLATION",
                    subDesc: "运行环境、交付保障与日常维护要求",
                    photoBytes: brand.Divider03,
                    photoExt: ".jpg");

                // 13. 特殊说明与交付保障
                BuildSpecialNotesSlide(NewDynamicSlide(), payload, pageCounter);

                // 14. 系统安装与运行环境
                BuildInstallEnvSlide(NewDynamicSlide(), pageCounter);

                // 15. 04 多次重复测试原始明细表（每页最多 6 次 × 7 项，大字号清晰不挤！）
                SlideBuilder? firstRawSlide = null;
                var repeatItems = faces
                    .SelectMany(f => (f.Items ?? new List<LabItemDto>()).Where(it => it.Trials != null && it.Trials.Count >= 2))
                    .ToList();
                if (repeatItems.Count > 0)
                {
                    int maxT = repeatItems.Max(x => x.Trials.Count);
                    const int trialsPerBlock = 6;
                    int blockCount = (maxT + trialsPerBlock - 1) / trialsPerBlock;
                    var itemPages = ChunkList(repeatItems, 7);
                    int totalRawSlides = itemPages.Count * blockCount;
                    int rawSlideIdx = 0;
                    for (int bi = 0; bi < blockCount; bi++)
                    {
                        int startTrial = bi * trialsPerBlock;
                        int endTrial = Math.Min(maxT, startTrial + trialsPerBlock);
                        for (int ip = 0; ip < itemPages.Count; ip++)
                        {
                            rawSlideIdx++;
                            var rs = NewDynamicSlide();
                            firstRawSlide ??= rs;
                            BuildRawRepeatabilitySlide(rs, itemPages[ip], startTrial, endTrial, maxT, rawSlideIdx, totalRawSlides, pageCounter, itemSlideByIndex);
                        }
                    }
                }

                // 16. 04 修改记录
                BuildRevisionLogSlide(NewDynamicSlide(), payload, pageCounter);

                // 17. 回填总目录页（含 4 大章节精准页码与点击超链接）与总表行内跳转热区
                var tocTargets = new (string No, string Title, SlideBuilder Target)[]
                {
                    ("01", "样品与检测需求", sec01Slide),
                    ("02", "实测总表与分析", sec02Slide),
                    ("03", detailItems.Count > 0 ? $"逐项详情目录 ({detailItems.Count}项)" : "设备选型方案", itemTocSlides.FirstOrDefault() ?? modelSlide),
                    ("04", firstRawSlide != null ? "安装与原始明细" : "设备选型与安装", firstRawSlide ?? sec03Slide)
                };
                BuildContentsSlide(tocSlide, payload, tocSlide.PageNumber, tocTargets);

                foreach (var rl in effectRowLinks)
                {
                    if (itemSlideByIndex.TryGetValue(rl.ItemIndex, out var targetItemSlide))
                        rl.Slide.AddHyperlinkHotspot(864, rl.Y, 960, rl.H, targetItemSlide.Part, $"点击跳转到第 {targetItemSlide.PageNumber:D2} 页：查看 #{rl.ItemIndex} 测点详解");
                }
                foreach (var act in postLinkActions) act();
                foreach (var b in allBuilders) b.Save();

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

        // 确保 Summary / ModelSpec 永不为空（兼容精简 JSON）
        var allItems = p.Faces.SelectMany(f => f.Items ?? new List<LabItemDto>()).ToList();
        p.Summary ??= new LabSummaryDto
        {
            TotalFaces = Math.Max(1, p.Faces.Count),
            TotalItems = allItems.Count,
            MaxTrials = p.Faces.Select(f => f.MaxTrials).DefaultIfEmpty(0).Max(),
            OkCount = allItems.Count(x => x.Status == "OK"),
            RiskCount = allItems.Count(x => x.Status == "RISK"),
            NgCount = allItems.Count(x => x.Status == "NG"),
            UnmeasCount = allItems.Count(x => x.Status == "UNMEAS"),
            PassRateText = $"{allItems.Count} 项已测",
            OverallHeadline = $"本次实验室方案共评估 {Math.Max(1, p.Faces.Count)} 个测量面 / {allItems.Count} 项尺寸特征。",
            RiskRecommendation = "推荐结合首件比对与现场光源微调，确保量产批量稳定性。"
        };

        p.ModelSpec ??= new LabModelSpecDto
        {
            Title = $"{p.ModelCode} {p.ModelSeriesLabel}",
            RangeShort = p.ModelSeries == "ec" ? "300×200 / 500×400 mm" : (p.ModelSeries == "spt" ? "400 mm 行程" : "100×80 / 19×16 mm"),
            AccShort = p.ModelSeries == "ec" ? "(3+L/200) μm" : (p.ModelSeries == "spt" ? "Z 轴 ≤ 1 μm" : "±(3+L/100) μm"),
            CycleShort = p.Cycle,
            FitScene = "高精度工业零件全尺寸快速批量检测",
            Summary = p.PrincipleSummary,
            Specs = new List<LabKvDto>
            {
                new() { Key = "推荐型号", Val = $"{p.ModelCode}（{p.ModelSeriesLabel}）" },
                new() { Key = "测量节拍", Val = p.Cycle },
                new() { Key = "装夹方式", Val = p.Fixture }
            },
            ConfigRows = new List<LabConfigRowDto>
            {
                new() { Item = $"{p.ModelCode} 主机", Spec = p.ModelSeriesLabel, Qty = "1 套", Kind = "标配" },
                new() { Item = "测量分析软件", Spec = "一键批量判定 / SPC / Excel·PDF 报表", Qty = "1 套", Kind = "标配" }
            },
            SelectionReasons = new List<string>
            {
                $"匹配本件检测精度与视野范围，推荐型号 {p.ModelCode}",
                $"装夹方式：{p.Fixture}，实测节拍 {p.Cycle}"
            }
        };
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
     *  Slide 1: 封面 (JONVIS 建筑实景全出血 + 关键信息落款卡)
     * ======================================================================== */
    private static void BuildCoverSlide(SlideBuilder sb, LabProposalPayload p)
    {
        sb.SetBackgroundColor("10294E");
        if (sb.Brand.CoverBuilding.Length > 0)
            sb.AddImage(0, 0, 1920, 1080, sb.Brand.CoverBuilding, ".jpg", cover: true);

        if (sb.Brand.LogoWhite.Length > 0)
            sb.AddImage(93, 128, 380, 42, sb.Brand.LogoWhite, ".png", cover: false);

        sb.AddText(93, 184, 920, 48, "MEASUREMENT SOLUTION", 2800, "63C7F7", bold: false);

        int titleSz = p.ProposalTitle.Length > 20 ? 6400 : (p.ProposalTitle.Length > 15 ? 7200 : 8000);
        sb.AddText(93, 246, 1060, 196, p.ProposalTitle, titleSz, "FFFFFF", bold: true, lineSpacingPct: 118000);

        sb.AddRect(93, 462, 174, 10, BrandCyan);
        sb.AddText(93, 492, 920, 92, p.Subtitle, 2800, "E8F2FF", bold: false, lineSpacingPct: 126000);

        var sum = p.Summary!;
        string scopeLine = $"检测规模：{sum.TotalFaces} 个测量面 · {sum.TotalItems} 项尺寸" + (sum.MaxTrials >= 2 ? $"（{sum.MaxTrials} 次重复实测）" : "");
        sb.AddRect(93, 608, 692, 166, "0C2652", borderHex: "88B8F5", borderPt: 1.0, alphaPct: 74000, rounded: false);
        sb.AddRect(93, 608, 8, 166, BrandCyan);
        sb.AddMultiParaText(122, 622, 646, 140, new[]
        {
            new ParaSpec($"推荐机型：{p.ModelCode}（{p.ModelSeriesLabel}）", 2300, "7DD3FC", true, SpaceAfterPt: 6),
            new ParaSpec(scopeLine, 2150, "FFFFFF", false, SpaceAfterPt: 6),
            new ParaSpec($"工程师：{p.Engineer}        方案日期：{p.Date}", 2150, "D6E6FF", false, SpaceAfterPt: 0)
        });

        sb.Save();
    }

    /* ========================================================================
     *  Slide 2: 可点击方案总目录 + 综合检测结论总览 KPI
     * ======================================================================== */
    private static void BuildContentsSlide(
        SlideBuilder sb, LabProposalPayload p, int pageNum, (string No, string Title, SlideBuilder Target)[] chapters)
    {
        sb.AddStandardChrome("00  EXECUTIVE SUMMARY", "方案目录与实验综合结论", pageNum, showBackToToc: false);

        // 顶部 4 章可点击导航卡片（自带真实页码 + 放映模式一键直达对应章节）
        double x = 76;
        const double chW = 420;
        const double chGap = 29;
        const double chY = 272;
        const double chH = 104;
        foreach (var c in chapters)
        {
            sb.AddRect(x, chY, chW, chH, InfoBg, BrandBlue, 1.5, rounded: true);
            sb.AddRect(x, chY, 10, chH, BrandBlue);
            sb.AddText(x + 24, chY + 14, 68, 44, c.No, 3000, BrandBlue, bold: true);
            sb.AddText(x + 92, chY + 18, chW - 110, 42, c.Title, 2350, BrandNavy, bold: true);
            sb.AddText(x + 92, chY + 64, chW - 110, 30, $"点击直达第 {c.Target.PageNumber:D2} 页  →", 1850, BrandBlue, bold: true);
            sb.AddHyperlinkHotspot(x, chY, chW, chH, c.Target.Part, $"跳转到第 {c.Target.PageNumber:D2} 页：{c.Title}");
            x += chW + chGap;
        }
        sb.AddText(76, 384, 1768, 32, "提示：点击上方任意章节卡片可快速跳转；各内容页右上角「↩ 返回目录」可一键回到本页。", 1850, InkMuted, false);

        // 中段：4 张大字核心 KPI 主角卡
        var sum = p.Summary!;
        bool hasIssues = sum.NgCount > 0 || sum.RiskCount > 0;
        string passAccent = sum.NgCount > 0 ? AlertRed : (sum.RiskCount > 0 ? RiskAmber : OkGreen);
        string passBg = sum.NgCount > 0 ? AlertBg : (sum.RiskCount > 0 ? RiskBg : OkBg);
        string passSub = (sum.OkCount + sum.RiskCount + sum.NgCount) > 0
            ? $"合格 {sum.OkCount} 项 · 风险 {sum.RiskCount} · 超差 {sum.NgCount}"
            : "无图纸公差（仅输出实测）";

        string avgCpkAccent = sum.AvgCpkText.Contains("不足") ? AlertRed : (sum.AvgCpkText.Contains("临界") ? RiskAmber : (sum.AvgCpkText == "—" ? BrandBlue : OkGreen));
        string avgCpkBg = sum.AvgCpkText.Contains("不足") ? AlertBg : (sum.AvgCpkText.Contains("临界") ? RiskBg : (sum.AvgCpkText == "—" ? InfoBg : OkBg));
        string minCpkSubColor = sum.MinCpkText.Contains("不足") ? AlertRed : (sum.MinCpkText.Contains("临界") ? RiskAmber : InkMuted);
        string passShort = sum.PassRateText.Split('(', '（')[0].Trim();
        string avgCpkShort = sum.AvgCpkText.Split('(', '（')[0].Trim();
        var kpis = new (string Label, string Value, string Sub, string Accent, string Bg, string SubCol)[]
        {
            ("评估规模", $"{sum.TotalFaces}面 · {sum.TotalItems}项", sum.MaxTrials >= 2 ? $"连续 {sum.MaxTrials} 次重复性实测" : "实验室单次精密实测", BrandBlue, CardSoft, InkMuted),
            ("综合合格率", Trunc(passShort, 12), passSub, passAccent, passBg, InkMuted),
            ("平均制程能力", avgCpkShort != "—" ? $"Cpk {avgCpkShort}" : (sum.MaxRangeText != "—" ? $"R≤{sum.MaxRangeText}" : "单次实测"), sum.MinCpkText != "—" ? $"最低项 Cpk {sum.MinCpkText}" : (sum.MaxRangeText != "—" ? $"最大极差 {sum.MaxRangeText}" : "已完成全尺寸标定实测"), avgCpkAccent, avgCpkBg, minCpkSubColor),
            ("单面实测节拍", Trunc(p.Cycle, 12), $"推荐 {p.ModelCode}", BrandBlue, InfoBg, InkMuted)
        };

        double kx = 76;
        const double kw = 420;
        const double kgap = 29;
        const double ky = 432;
        const double kh = 266;
        foreach (var k in kpis)
        {
            sb.AddRect(kx, ky, kw, kh, k.Bg, CardBorder, 1.0, rounded: true);
            sb.AddRect(kx, ky, kw, 8, k.Accent);
            sb.AddText(kx + 28, ky + 28, kw - 56, 38, k.Label, 2200, k.Accent == BrandBlue ? InkMuted : k.Accent, bold: true);
            int valFz = k.Value.Length > 10 ? 3400 : 4200;
            sb.AddText(kx + 28, ky + 88, kw - 56, 86, k.Value, valFz, k.Accent == BrandBlue && k.Bg == CardSoft ? BrandNavy : k.Accent, bold: true);
            sb.AddText(kx + 28, ky + 198, kw - 56, 44, k.Sub, 2000, k.SubCol, bold: k.SubCol != InkMuted);
            kx += kw + kgap;
        }

        // 底部深墨色核心结论横幅
        sb.AddRect(76, 732, 1768, 240, BrandNavy, null, 0, rounded: true);
        sb.AddRect(76, 732, 12, 240, hasIssues ? RiskAmber : BrandCyan);
        sb.AddText(120, 756, 1680, 40, "核心结论与工艺建议", 2150, "7DD3FC", bold: true);
        sb.AddMultiParaText(120, 808, 1680, 148, new[]
        {
            new ParaSpec(sum.OverallHeadline, 2600, CardWhite, true, SpaceAfterPt: 8),
            new ParaSpec(sum.RiskRecommendation, 2150, hasIssues ? "FDE68A" : "CBD5E1", false, SpaceAfterPt: 0)
        });

        sb.Save();
    }

    /* ========================================================================
     *  章节过渡分隔页 (01 / 02 / 03)
     * ======================================================================== */
    private static void BuildSectionDividerSlide(
        SlideBuilder sb, string secNo, string title, string enLabel, string subDesc, byte[] photoBytes, string photoExt)
    {
        sb.SetBackgroundColor("0F172A");
        if (photoBytes.Length > 0)
            sb.AddImage(628, 0, 1292, 1080, photoBytes, photoExt, cover: true);

        sb.AddRect(0, 0, 628, 1080, BrandBlue);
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
     *  01 SAMPLE & REQUIREMENT · 客户样品与检测需求（右侧全面填实）
     * ======================================================================== */
    private static void BuildSampleRequirementSlide(SlideBuilder sb, LabProposalPayload p, LabFaceDto face, int pageNum)
    {
        sb.AddStandardChrome("01  SAMPLE & REQUIREMENT", "客户样品与检测需求", pageNum);

        const double yTop = 286;
        const double hCard = 696;

        // 左卡：样品实物图 + 本面标签与规模胶囊
        sb.AddRect(76, yTop, 424, hCard, CardWhite, CardBorder, 1.25);
        var (sampleBytes, sampleExt) = DecodeImageOrNull(face.SamplePhotoDataUrl);
        if (sampleBytes == null) (sampleBytes, sampleExt) = DecodeImageOrNull(face.AnnotatedShotDataUrl);
        if (sampleBytes == null) (sampleBytes, sampleExt) = DecodeImageOrNull(face.AnnotatedBlueprintDataUrl);
        if (sampleBytes != null)
            sb.AddImage(100, yTop + 26, 376, 460, sampleBytes, sampleExt, cover: false);
        else
            sb.AddText(100, yTop + 220, 376, 60, "待补充样品实物图", 2300, InkMuted, false, A.TextAlignmentTypeValues.Center);

        string sampleCap = p.Faces.Count > 1
            ? $"样品{ToChineseNum(face.Index)}｜{p.Sample}\n（{face.Name}）"
            : $"样品一｜{p.Sample}";
        sb.AddText(96, yTop + 502, 384, 86, sampleCap, 2400, BrandNavy, bold: true, align: A.TextAlignmentTypeValues.Center, lineSpacingPct: 120000);

        // 底部迷你统计胶囊条
        sb.AddRect(98, yTop + 604, 380, 70, CardSoft, CardBorder, 1.0, rounded: true);
        string trialMeta = face.MaxTrials >= 2 ? $"{face.MaxTrials} 次重复" : "单次精测";
        string tolMeta = face.TightestTolText != "—" ? $"最严 {face.TightestTolText}" : "未提供公差";
        sb.AddText(106, yTop + 616, 364, 46, $"本面 {face.Items.Count} 项尺寸  ·  {trialMeta}\n{tolMeta}", 1650, BrandBlue, bold: true, align: A.TextAlignmentTypeValues.Center, lineSpacingPct: 122000);

        // 中卡：客户图纸 / 点位示意
        sb.AddRect(524, yTop, 728, hCard, CardWhite, CardBorder, 1.25);
        var (bpBytes, bpExt) = DecodeImageOrNull(face.AnnotatedBlueprintDataUrl);
        if (bpBytes == null) (bpBytes, bpExt) = DecodeImageOrNull(face.AnnotatedShotDataUrl);
        if (bpBytes != null)
            sb.AddImage(548, yTop + 24, 680, 488, bpBytes, bpExt, cover: false);

        if (p.HasBlueprint)
        {
            sb.AddText(548, yTop + 530, 680, 58, "客户图纸｜重点检测点位", 3600, BrandNavy, bold: true, align: A.TextAlignmentTypeValues.Center);
            sb.AddText(548, yTop + 598, 680, 44, $"图纸中的标号尺寸为本面重点评估项（共 {face.Items.Count} 项）", 2050, BrandBlue, bold: false, align: A.TextAlignmentTypeValues.Center);
        }
        else
        {
            sb.AddText(548, yTop + 522, 680, 52, "检测点位示意", 3400, BrandNavy, bold: true, align: A.TextAlignmentTypeValues.Center);
            sb.AddText(548, yTop + 580, 680, 38, $"依据软件实测图标记重点检测项（本面共 {face.Items.Count} 项）", 1950, BrandBlue, bold: false, align: A.TextAlignmentTypeValues.Center);
            sb.AddText(548, yTop + 622, 680, 50, "未提供客户图纸", 3000, AlertRed, bold: true, align: A.TextAlignmentTypeValues.Center);
        }

        // 右卡：检测需求 + 本面概况 + 重点测项清单（彻底告别空洞蓝块！）
        sb.AddRect(1276, yTop, 568, hCard, BrandBlue);
        sb.AddText(1312, yTop + 30, 496, 56, "检测需求与本面指标", 3400, "FFFFFF", bold: true, align: A.TextAlignmentTypeValues.Center);
        sb.AddRect(1480, yTop + 96, 160, 6, BrandCyan);

        var reqParas = new List<ParaSpec>();
        foreach (var b in p.RequirementBullets.Take(3))
        {
            if (!string.IsNullOrWhiteSpace(b))
                reqParas.Add(new ParaSpec("●  " + b.Trim(), 2000, "FFFFFF", false, SpaceAfterPt: 8));
        }
        reqParas.Add(new ParaSpec($"●  评估装夹方式（{Trunc(p.Fixture, 18)}）与节拍", 1900, "DCEBFF", false, SpaceAfterPt: 4));
        sb.AddMultiParaText(1314, yTop + 118, 494, 152, reqParas);

        // 中部半透明深蓝参数摘要块
        sb.AddRect(1310, yTop + 282, 500, 126, "103B84", borderHex: "4B83D8", borderPt: 1.0, rounded: true);
        sb.AddMultiParaText(1332, yTop + 296, 224, 100, new[]
        {
            new ParaSpec($"本面测项：{face.Items.Count} 项", 1850, "FFFFFF", true, SpaceAfterPt: 6),
            new ParaSpec($"最严公差：{face.TightestTolText}", 1750, "CBE3FF", false, SpaceAfterPt: 0)
        });
        sb.AddMultiParaText(1564, yTop + 296, 232, 100, new[]
        {
            new ParaSpec($"测试次数：{trialMeta}", 1850, "FFFFFF", true, SpaceAfterPt: 6),
            new ParaSpec($"目标节拍：{Trunc(p.Cycle, 12)}", 1750, "CBE3FF", false, SpaceAfterPt: 0)
        });

        // 底部：本面重点测项一览
        sb.AddText(1314, yTop + 424, 494, 34, "本面重点评估尺寸一览", 1950, "7DD3FC", bold: true);
        var itemParas = new List<ParaSpec>();
        foreach (var it in (face.Items ?? new List<LabItemDto>()).Take(6))
        {
            string specStr = it.HasNominal
                ? $"{it.NomText} {it.TolText} {it.Unit}"
                : $"实测参考 {it.ActualText} {it.Unit}";
            itemParas.Add(new ParaSpec($"#{it.Index} {Trunc(it.Name, 11)}  ·  {specStr}", 1750, "F1F7FF", false, SpaceAfterPt: 5));
        }
        if ((face.Items?.Count ?? 0) > 6)
            itemParas.Add(new ParaSpec($"… 共计 {face.Items!.Count} 项，详见后续测试数据表", 1650, "A8CCFF", false, SpaceAfterPt: 0));
        if (itemParas.Count == 0)
            itemParas.Add(new ParaSpec("待导入本面实测尺寸表", 1800, "CBE3FF", false));

        sb.AddMultiParaText(1314, yTop + 462, 496, 218, itemParas);

        sb.Save();
    }

    /* ========================================================================
     *  02 SOLUTION & CONCLUSION · 软件检测效果与大字精简实测总表（每页最多 6~7 项，行点击直达详情）
     * ======================================================================== */
    private static List<(int ItemIndex, double Y, double H)> BuildSoftwareEffectSlide(
        SlideBuilder sb, LabProposalPayload p, LabFaceDto face, List<LabItemDto> chunk, int chunkIdx, int chunkTotal, int pageNum)
    {
        var rowBoxes = new List<(int ItemIndex, double Y, double H)>();
        string slideTitle = chunkTotal > 1 ? $"软件检测效果与实测数据 ({chunkIdx + 1}/{chunkTotal})" : "软件检测效果与实测数据";
        sb.AddStandardChrome("02  SOLUTION & CONCLUSION", slideTitle, pageNum);

        const double yTop = 278;
        const double hCard = 708;

        // 左卡：软件实测界面
        sb.AddRect(76, yTop, 744, hCard, CardWhite, CardBorder, 1.25);
        string leftTitle = p.Faces.Count > 1 ? $"{face.Name}  软件界面" : "软件实测界面";
        sb.AddText(98, yTop + 18, 340, 48, leftTitle, 3200, BrandNavy, bold: true);
        sb.AddRect(442, yTop + 20, 356, 44, CardSoft, CardBorder, 1.0, rounded: true);
        string faceHdrBadge = face.MaxRangeText != "—" ? $"{face.PassRateText} · R≤{face.MaxRangeText}" : $"{face.PassRateText} · 单次实测";
        sb.AddText(448, yTop + 27, 344, 30, faceHdrBadge, 1850, BrandBlue, bold: true, align: A.TextAlignmentTypeValues.Center);

        var (shotBytes, shotExt) = DecodeImageOrNull(face.AnnotatedShotDataUrl);
        if (shotBytes == null) (shotBytes, shotExt) = DecodeImageOrNull(face.AnnotatedBlueprintDataUrl);
        if (shotBytes != null)
            sb.AddImage(98, yTop + 80, 700, 560, shotBytes, shotExt, cover: false);
        else
            sb.AddText(98, yTop + 320, 700, 60, "暂无软件界面截图", 2600, InkMuted, false, A.TextAlignmentTypeValues.Center);

        sb.AddText(96, yTop + 654, 704, 34, "注：图中 #编号与右侧数据表一一对应；点击右侧行可直达该项高清详情页。", 1850, InkMuted, false, A.TextAlignmentTypeValues.Center);

        // 右卡：大字精简原生可编辑数据表（最多 6~7 行，字号放大至 2200~2350！）
        sb.AddRect(844, yTop, 1000, hCard, CardWhite, CardBorder, 1.25);
        string rightTitle = chunkTotal > 1 ? $"实测数据总表 ({chunkIdx + 1}/{chunkTotal})" : "实测数据总表";
        sb.AddText(868, yTop + 18, 460, 48, rightTitle, 3200, BrandNavy, bold: true);
        string subBadge = face.MaxTrials >= 2 ? $"连续 {face.MaxTrials} 次重复 · 单位 mm / °" : "实验室实测 · 单位 mm / °";
        sb.AddText(1320, yTop + 28, 500, 34, subBadge, 1950, InkMuted, false, A.TextAlignmentTypeValues.Right);

        if (chunk.Count == 0)
        {
            sb.AddText(868, yTop + 320, 952, 60, "当前测量面暂无实测数据表", 2500, InkMuted, false, A.TextAlignmentTypeValues.Center);
        }
        else
        {
            bool hasRepeats = face.MaxTrials >= 2 || chunk.Any(x => x.RangeText != "—" && !string.IsNullOrWhiteSpace(x.RangeText));
            bool hasNom = chunk.Any(x => x.HasNominal);

            string[] headers;
            double[] fracs;
            A.TextAlignmentTypeValues[] aligns;
            var rows = new List<TableRowSpec>();

            if (hasRepeats && hasNom)
            {
                headers = new[] { "编号 / 特征", "标准与公差", "实测均值", "极差 R", "判定 / Cpk" };
                fracs = new[] { 0.24, 0.24, 0.16, 0.16, 0.20 };
                aligns = new[]
                {
                    A.TextAlignmentTypeValues.Left, A.TextAlignmentTypeValues.Center,
                    A.TextAlignmentTypeValues.Right, A.TextAlignmentTypeValues.Right,
                    A.TextAlignmentTypeValues.Center
                };
                foreach (var it in chunk)
                {
                    string lbl = Trunc($"#{it.Index} {it.Name}", 11);
                    string nomTol = $"{it.NomText} {it.TolText}";
                    string rngCol = it.RangeText;
                    string verdictCol = it.CpkText != "—" ? $"{it.StatusLabel} · {it.CpkText}" : it.StatusLabel;
                    var (stColor, stFill) = StatusBadgeColors(it.Status);
                    rows.Add(new TableRowSpec(
                        new[] { lbl, nomTol, it.ActualText, rngCol, verdictCol },
                        stColor,
                        CellFills: new[] { null, null, null, null, stFill },
                        CellColors: new[] { BrandBlue, InkMuted, BrandNavy, null, stColor },
                        CellBolds: new[] { true, false, true, false, true }));
                }
            }
            else if (hasRepeats)
            {
                headers = new[] { "编号 / 特征", "实测均值", "极差 R", "范围 Min~Max" };
                fracs = new[] { 0.30, 0.22, 0.18, 0.30 };
                aligns = new[]
                {
                    A.TextAlignmentTypeValues.Left, A.TextAlignmentTypeValues.Right,
                    A.TextAlignmentTypeValues.Right, A.TextAlignmentTypeValues.Center
                };
                foreach (var it in chunk)
                {
                    rows.Add(new TableRowSpec(
                        new[] { Trunc($"#{it.Index} {it.Name}", 12), $"{it.ActualText} {it.Unit}", it.RangeText, it.MinMaxText },
                        null, CellColors: new[] { BrandBlue, BrandNavy, null, InkMuted }, CellBolds: new[] { true, true, false, false }));
                }
            }
            else if (hasNom)
            {
                headers = new[] { "编号 / 特征", "标准与公差", "实测值", "偏差", "判定" };
                fracs = new[] { 0.27, 0.27, 0.18, 0.16, 0.12 };
                aligns = new[]
                {
                    A.TextAlignmentTypeValues.Left, A.TextAlignmentTypeValues.Center,
                    A.TextAlignmentTypeValues.Right, A.TextAlignmentTypeValues.Right,
                    A.TextAlignmentTypeValues.Center
                };
                foreach (var it in chunk)
                {
                    var (stColor, stFill) = StatusBadgeColors(it.Status);
                    rows.Add(new TableRowSpec(
                        new[] { Trunc($"#{it.Index} {it.Name}", 11), $"{it.NomText} {it.TolText}", it.ActualText, it.DevText, it.StatusLabel },
                        stColor,
                        CellFills: new[] { null, null, null, null, stFill },
                        CellColors: new[] { BrandBlue, InkMuted, BrandNavy, null, stColor },
                        CellBolds: new[] { true, false, true, false, true }));
                }
            }
            else
            {
                headers = new[] { "序号", "测量特征", "实测值", "单位" };
                fracs = new[] { 0.12, 0.48, 0.26, 0.14 };
                aligns = new[]
                {
                    A.TextAlignmentTypeValues.Center, A.TextAlignmentTypeValues.Left,
                    A.TextAlignmentTypeValues.Right, A.TextAlignmentTypeValues.Center
                };
                foreach (var it in chunk)
                {
                    rows.Add(new TableRowSpec(
                        new[] { it.Index.ToString(CultureInfo.InvariantCulture), Trunc(it.Name, 16), it.ActualText, it.Unit },
                        null, CellColors: new[] { BrandBlue, BrandNavy, BrandNavy, InkMuted }, CellBolds: new[] { true, true, true, false }));
                }
            }

            const double tblTop = yTop + 78;
            const double maxTblH = 496.0;
            double rowH = Math.Min(74.0, maxTblH / (chunk.Count + 1));
            double tblH = rowH * (chunk.Count + 1);
            int cellFont = chunk.Count > 6 ? 2100 : 2250;
            sb.AddTable(864, tblTop, 960, tblH, headers, fracs, rows, cellFont, highlightLastCol: true, colAligns: aligns, compactMargin: false, minimalLines: true);

            for (int r = 0; r < chunk.Count; r++)
                rowBoxes.Add((chunk[r].Index, tblTop + (r + 1) * rowH, rowH));

            // 底部汇总结论条（大字清晰！）
            bool fWarn = face.NgCount > 0 || face.RiskCount > 0;
            string barBg = face.NgCount > 0 ? AlertBg : (face.RiskCount > 0 ? RiskBg : OkBg);
            string barCol = face.NgCount > 0 ? AlertRed : (face.RiskCount > 0 ? RiskAmber : OkGreen);
            double sumY = yTop + hCard - 118;
            sb.AddRect(864, sumY, 960, 68, barBg, null, 0, rounded: true);
            sb.AddRect(864, sumY, 8, 68, barCol);
            string rangeFrag = face.MaxRangeText != "—" ? $" · 最大极差 {face.MaxRangeText}" : " · 单次全尺寸实测";
            string leftSum = $"{(fWarn ? "⚠" : "✓")} {face.Name} {face.PassRateText}{rangeFrag}";
            sb.AddText(888, sumY + 16, 680, 38, leftSum, 2100, barCol, bold: true);
            string rightSum = face.MinCpkText != "—" ? $"最低 Cpk {face.MinCpkText}" : $"公差 {face.TightestTolText}";
            sb.AddText(1570, sumY + 16, 236, 38, rightSum, 2050, barCol, bold: true, align: A.TextAlignmentTypeValues.Right);

            string footNote = hasRepeats
                ? $"注：点击任意行可直达该项一页详解；连续测试 {Math.Max(2, face.MaxTrials)} 次，Cpk ≥ 1.33 表示过程能力充足。"
                : "注：点击任意行可直达该项一页详解；单位默认 mm（角度为 °）。";
            sb.AddText(864, yTop + 660, 960, 32, footNote, 1850, InkMuted, false);
        }

        sb.Save();
        return rowBoxes;
    }

    /* ========================================================================
     *  02 SOLUTION & CONCLUSION · 测量数据、原理说明与重复性/SPC 双图
     * ======================================================================== */
    private static void BuildDataPrincipleSlide(
        SlideBuilder sb, LabProposalPayload p, LabFaceDto face, List<LabItemDto> chunk, int chunkIdx, int chunkTotal, bool includeChart, int pageNum)
    {
        sb.AddStandardChrome("02  SOLUTION & CONCLUSION", "测量数据、原理说明与精度分析", pageNum);

        const double yTop = 286;
        const double hCard = 696;

        // 左卡：图纸总览 + 结构化光学与打光原理卡片
        sb.AddRect(76, yTop, 744, hCard, CardWhite, CardBorder, 1.25);
        var (diagBytes, diagExt) = DecodeImageOrNull(face.AnnotatedBlueprintDataUrl);
        if (diagBytes == null) (diagBytes, diagExt) = DecodeImageOrNull(face.AnnotatedShotDataUrl);
        if (diagBytes != null)
            sb.AddImage(100, yTop + 16, 696, 366, diagBytes, diagExt, cover: false);

        string leftCap = p.HasBlueprint ? $"产品图纸｜{face.Name}检测点位示意" : $"未提供产品图纸｜{face.Name}点位示意";
        sb.AddText(96, yTop + 390, 704, 40, leftCap, 2400, BrandNavy, bold: true, align: A.TextAlignmentTypeValues.Center);

        // 下方结构化光学原理卡（加高至 238px，零溢边！）
        sb.AddRect(98, yTop + 438, 700, 238, CardSoft, CardBorder, 1.0, rounded: true);
        sb.AddRect(98, yTop + 438, 8, 238, BrandCyan);
        sb.AddText(120, yTop + 450, 660, 32, "成像光路、打光策略与装夹要点", 1900, BrandBlue, bold: true);
        var optLines = (face.OpticalNotes != null && face.OpticalNotes.Count > 0)
            ? face.OpticalNotes
            : new List<string> { ShortPrincipleCaption(p.ModelSeries), $"装夹建议：{p.Fixture}" };
        sb.AddMultiParaText(120, yTop + 488, 662, 180, optLines.Select(l => new ParaSpec("●  " + l, 1750, InkMain, false, SpaceAfterPt: 5)), lineSpacingPct: 114000);

        // 右卡：KPI 横条 + 逐项实测结论 + 高清重复性/SPC 趋势双图
        sb.AddRect(844, yTop, 1000, hCard, CardWhite, CardBorder, 1.25);
        string titleTxt = chunkTotal > 1 ? $"测量结论与精度趋势（{face.Name} · {chunkIdx + 1}/{chunkTotal}）" : $"测量结论与精度趋势（{face.Name}）";
        sb.AddText(872, yTop + 22, 560, 44, titleTxt, 2700, BrandNavy, bold: true);

        // 右上角 3 个精炼指标胶囊（加宽防截断）
        sb.AddRect(1390, yTop + 24, 166, 36, face.NgCount > 0 ? AlertBg : (face.RiskCount > 0 ? RiskBg : OkBg), rounded: true);
        sb.AddText(1390, yTop + 29, 166, 26, Trunc(face.PassRateText, 14), 1380, face.NgCount > 0 ? AlertRed : (face.RiskCount > 0 ? RiskAmber : OkGreen), true, A.TextAlignmentTypeValues.Center);
        sb.AddRect(1564, yTop + 24, 148, 36, InfoBg, rounded: true);
        sb.AddText(1564, yTop + 29, 148, 26, face.MaxRangeText != "—" ? $"R≤{face.MaxRangeText}" : "单次实测", 1380, BrandBlue, true, A.TextAlignmentTypeValues.Center);
        sb.AddRect(1720, yTop + 24, 104, 36, CardSoft, CardBorder, 1.0, rounded: true);
        sb.AddText(1720, yTop + 29, 104, 26, face.MinCpkText != "—" ? $"Cpk {face.MinCpkText}" : Trunc(face.TightestTolText, 9), 1380, BrandNavy, true, A.TextAlignmentTypeValues.Center);

        var (chartBytes, chartExt) = includeChart ? DecodeImageOrNull(face.ChartImageDataUrl) : (null, ".png");
        bool hasChartImg = chartBytes != null && chartBytes.Length > 0;

        var paras = new List<ParaSpec>();
        if (!hasChartImg)
            paras.Add(new ParaSpec(p.PrincipleSummary, 1850, InkMuted, false, SpaceAfterPt: 8));

        int lineFont = hasChartImg
            ? (chunk.Count >= 5 ? 2050 : 2200)
            : (chunk.Count >= 6 ? 2150 : 2300);

        foreach (var it in chunk)
        {
            string line = string.IsNullOrWhiteSpace(it.ConclusionLine)
                ? $"零件尺寸{it.Index}（{it.Name}）测量值为 {it.ActualText}{it.Unit}"
                : it.ConclusionLine;
            if (!string.IsNullOrWhiteSpace(it.Note) && !line.Contains(it.Note, StringComparison.Ordinal))
                line += $"（{it.Note}）";
            string col = it.Status == "UNMEAS" || it.Status == "NG" ? AlertRed : (it.Status == "RISK" ? RiskAmber : InkMain);
            paras.Add(new ParaSpec("▸  " + line, lineFont, col, it.Status is "NG" or "RISK", SpaceAfterPt: hasChartImg ? 4 : 6));
        }

        bool anyNominal = (face.Items ?? new List<LabItemDto>()).Any(x => x.HasNominal);
        if (!anyNominal && chunk.Count > 0)
            paras.Add(new ParaSpec("未提供真值，实际误差需自行判断。", 1700, InkMuted, true, SpaceAfterPt: 4));

        if (!string.IsNullOrWhiteSpace(p.LabNote))
            paras.Add(new ParaSpec("现场补充：" + p.LabNote.Trim(), 1650, BrandBlue, false, SpaceAfterPt: 2));

        if ((face.Items?.Count ?? 0) > chunk.Count)
            paras.Add(new ParaSpec($"…… 其余 {face.Items!.Count - chunk.Count} 项详见后续「逐项测点快速跳转目录」与一页一项详页。", 1900, BrandBlue, true, SpaceAfterPt: 2));

        double textBoxH = hasChartImg ? 268 : 582;
        sb.AddMultiParaText(872, yTop + 76, 948, textBoxH, paras, lineSpacingPct: 115000);

        if (hasChartImg)
        {
            // 底部高清 重复性极差占公差% + 焦点项 SPC 时序趋势双图
            sb.AddImage(866, yTop + 362, 956, 314, chartBytes!, chartExt, cover: false);
        }

        sb.Save();
    }

    /* ========================================================================
     *  02 ITEM DIRECTORY · 逐项测点快速跳转目录（每页最多 12 张大字卡片，点击直达对应详情页）
     * ======================================================================== */
    private static void BuildItemDirectorySlide(
        SlideBuilder sb, LabProposalPayload p, List<LabItemDto> chunk, int pageIdx, int totalPages,
        Dictionary<int, SlideBuilder> itemSlideByIndex, SlideBuilder? prevToc, SlideBuilder? nextToc)
    {
        string title = totalPages > 1 ? $"逐项测点快速跳转目录（{pageIdx + 1}/{totalPages}）" : "逐项测点快速跳转目录";
        sb.AddStandardChrome("02  ITEM INDEX", title, sb.PageNumber);

        sb.AddText(76, 266, 1768, 36, "点击任意测项卡片即可直达该项「一页一图」高清实测详解；详情页底部可一键返回本目录或切换上下项。", 2000, InkMuted, false);

        const double startX = 76;
        const double startY = 316;
        const double cardW = 570;
        const double cardH = 142;
        const double gapX = 29;
        const double gapY = 20;

        for (int i = 0; i < chunk.Count && i < 12; i++)
        {
            var it = chunk[i];
            int col = i % 3;
            int row = i / 3;
            double cx = startX + col * (cardW + gapX);
            double cy = startY + row * (cardH + gapY);
            var (stCol, stBg) = StatusBadgeColors(it.Status);

            sb.AddRect(cx, cy, cardW, cardH, CardWhite, CardBorder, 1.4, rounded: true);
            sb.AddRect(cx, cy, 10, cardH, stCol);

            // 第一行：#编号 特征名 + 状态胶囊
            sb.AddText(cx + 26, cy + 16, 368, 44, $"#{it.Index}  {Trunc(it.Name, 12)}", 2500, BrandNavy, bold: true);
            string stTxt = it.CpkText != "—" ? $"{it.StatusLabel} · {it.CpkText}" : it.StatusLabel;
            sb.AddRect(cx + cardW - 166, cy + 16, 146, 40, stBg, rounded: true);
            sb.AddText(cx + cardW - 166, cy + 21, 146, 30, stTxt, 1850, stCol, bold: true, align: A.TextAlignmentTypeValues.Center);

            // 第二行：实测数值 + 跳转页码
            string valSub = $"实测 {it.ActualText} {it.Unit}" + (it.RangeText != "—" ? $"   ·   R {it.RangeText}" : "");
            sb.AddText(cx + 26, cy + 78, 376, 40, valSub, 2050, InkMain, bold: false);

            if (itemSlideByIndex.TryGetValue(it.Index, out var target))
            {
                sb.AddText(cx + cardW - 156, cy + 80, 136, 38, $"P.{target.PageNumber:D2}  →", 2050, BrandBlue, bold: true, align: A.TextAlignmentTypeValues.Right);
                sb.AddHyperlinkHotspot(cx, cy, cardW, cardH, target.Part, $"跳转到第 {target.PageNumber:D2} 页：#{it.Index} {it.Name}");
            }
        }

        if (prevToc != null)
            sb.AddNavButton(76, 956, 260, 56, "← 上一页目录", prevToc.Part, CardSoft, BrandNavy, CardBorder, 2050, "返回上一页测项目录");
        if (nextToc != null)
            sb.AddNavButton(1584, 956, 260, 56, "下一页目录 →", nextToc.Part, InfoBg, BrandBlue, BrandBlue, 2050, "查看下一页测项目录");

        sb.Save();
    }

    /* ========================================================================
     *  02 ITEM DETAIL · 单项独立成页（左 57% 全幅高清抓拍 + 右 40% 超大字指标与独立 SPC + 底部导航）
     * ======================================================================== */
    private static void BuildSingleItemSpotlightSlide(
        SlideBuilder sb, LabProposalPayload p, LabFaceDto face, LabItemDto it,
        int itemOrd, int totalItems, SlideBuilder itemTocSlide, SlideBuilder totalTocSlide,
        SlideBuilder? prevItemSlide, SlideBuilder? nextItemSlide)
    {
        string faceSuffix = !string.IsNullOrWhiteSpace(it.FaceName) ? $"（{it.FaceName}）" : "";
        sb.AddStandardChrome($"02  ITEM DETAIL  ·  第 {itemOrd} / {totalItems} 项", $"#{it.Index}  {it.Name}{faceSuffix}", sb.PageNumber);

        var (stCol, stBg) = StatusBadgeColors(it.Status);
        const double yTop = 274;
        const double hMain = 660;

        // 左卡（57%）：大视野高清局部抓拍（3:2 满幅构图，零大黑边！）
        const double leftX = 76;
        const double leftW = 1044;
        sb.AddRect(leftX, yTop, leftW, hMain, CardWhite, CardBorder, 1.4);

        var (lBytes, lExt) = DecodeImageOrNull(it.LeftCropDataUrl);
        var (rBytes, rExt) = DecodeImageOrNull(it.RightCropDataUrl);
        if (lBytes == null && rBytes == null) (rBytes, rExt) = DecodeImageOrNull(face.AnnotatedShotDataUrl);

        if (lBytes != null && rBytes != null)
        {
            const double halfW = 496;
            sb.AddRect(leftX + 18, yTop + 18, halfW, hMain - 36, "FFFFFF", CardBorder, 1.0);
            sb.AddImage(leftX + 20, yTop + 20, halfW - 4, hMain - 40, lBytes, lExt, cover: false);
            sb.AddRect(leftX + 30, yTop + 30, 190, 42, "132B4F", alphaPct: 82000, rounded: true);
            sb.AddText(leftX + 30, yTop + 36, 190, 30, "图纸标注位置", 1950, "FFFFFF", true, A.TextAlignmentTypeValues.Center);

            sb.AddRect(leftX + 530, yTop + 18, halfW, hMain - 36, "0F172A", CardBorder, 1.0);
            sb.AddImage(leftX + 532, yTop + 20, halfW - 4, hMain - 40, rBytes, rExt, cover: false);
            sb.AddRect(leftX + 542, yTop + 30, 190, 42, BrandBlue, alphaPct: 88000, rounded: true);
            sb.AddText(leftX + 542, yTop + 36, 190, 30, "实测边缘抓拍", 1950, "FFFFFF", true, A.TextAlignmentTypeValues.Center);
        }
        else if (rBytes != null || lBytes != null)
        {
            var singleBytes = rBytes ?? lBytes!;
            var singleExt = rBytes != null ? rExt : lExt;
            string bgHex = rBytes != null ? "0F172A" : "FFFFFF";
            string tagTxt = rBytes != null ? "实测边缘局部高清抓拍" : "图纸测点局部放大";
            sb.AddRect(leftX + 16, yTop + 16, leftW - 32, hMain - 32, bgHex, CardBorder, 1.0);
            sb.AddImage(leftX + 18, yTop + 18, leftW - 36, hMain - 36, singleBytes, singleExt, cover: false);
            sb.AddRect(leftX + 32, yTop + 30, 276, 44, BrandBlue, alphaPct: 88000, rounded: true);
            sb.AddText(leftX + 32, yTop + 36, 276, 32, tagTxt, 1950, "FFFFFF", true, A.TextAlignmentTypeValues.Center);
        }
        else
        {
            sb.AddText(leftX + 20, yTop + 280, leftW - 40, 60, "本项暂无局部定位截图", 2600, InkMuted, false, A.TextAlignmentTypeValues.Center);
        }

        // 右卡（40%）：超大字核心实测值 + 2×2 大字指标卡 + 独立 SPC 趋势图 + 工程说明
        const double rx = 1144;
        const double rw = 700;
        var (chartBytes, chartExt) = DecodeImageOrNull(it.ItemChartDataUrl);
        bool hasSpcChart = chartBytes != null && chartBytes.Length > 0;

        // 1) 超大字实测值主角卡
        const double heroH = 186;
        sb.AddRect(rx, yTop, rw, heroH, stBg, CardBorder, 1.25, rounded: true);
        sb.AddRect(rx, yTop, 10, heroH, stCol);
        string valLabel = it.Trials != null && it.Trials.Count >= 2 ? $"实测均值（连续 {it.Trials.Count} 次）" : "实验室实测值";
        sb.AddText(rx + 28, yTop + 18, 390, 36, valLabel, 2100, stCol, bold: true);

        string badgeTxt = it.CpkText != "—" ? $"{it.StatusLabel} · Cpk {it.CpkText}" : it.StatusLabel;
        sb.AddRect(rx + rw - 246, yTop + 16, 224, 44, stCol, rounded: true);
        sb.AddText(rx + rw - 246, yTop + 22, 224, 32, badgeTxt, 2000, "FFFFFF", bold: true, align: A.TextAlignmentTypeValues.Center);

        sb.AddText(rx + 28, yTop + 62, rw - 56, 74, $"{it.ActualText} {it.Unit}", 5400, BrandNavy, bold: true);
        string specStr = it.HasNominal
            ? $"图纸标称：{it.NomText} {it.Unit}     公差：{it.TolText} {it.Unit}"
            : "未提供图纸名义公差（仅输出实测参考值）";
        sb.AddText(rx + 28, yTop + 140, rw - 56, 36, specStr, 2100, InkMain, bold: false);

        // 2) 2×2 或 2×1 大字 KPI 指标卡
        double kpiY = yTop + heroH + 16;
        double tileW = (rw - 16) / 2.0;
        if (hasSpcChart)
        {
            const double tileH = 92;
            var tiles = new (string K, string V, string Sub, string Col)[]
            {
                ("实测偏差", it.DevText != "—" ? $"{it.DevText} {it.Unit}" : "—", it.HasNominal ? "相对图纸标称值" : "无标称参考", it.Status is "NG" or "RISK" ? stCol : BrandNavy),
                ("重复性极差 R", it.RangeText != "—" ? $"{it.RangeText} {it.Unit}" : "—", it.TolUsageText != "—" ? $"占公差带 {it.TolUsageText}" : "多轮重复极差", BrandBlue),
                ("制程能力 Cpk", it.CpkText != "—" ? it.CpkText : "—", !string.IsNullOrWhiteSpace(it.CpkGrade) ? $"能力等级：{it.CpkGrade}" : "建议 ≥ 1.33", stCol),
                ("实测区间", it.MinMaxText != "—" ? it.MinMaxText : "—", $"连续 {it.Trials!.Count} 次 Min~Max", BrandNavy)
            };
            for (int ti = 0; ti < 4; ti++)
            {
                double tx = rx + (ti % 2) * (tileW + 16);
                double ty = kpiY + (ti / 2) * (tileH + 12);
                sb.AddRect(tx, ty, tileW, tileH, CardSoft, CardBorder, 1.0, rounded: true);
                sb.AddText(tx + 18, ty + 10, tileW - 36, 28, tiles[ti].K, 1850, InkMuted, bold: true);
                int vSz = tiles[ti].V.Length > 13 ? 2250 : 2750;
                sb.AddText(tx + 18, ty + 38, tileW - 36, 44, tiles[ti].V, vSz, tiles[ti].Col, bold: true);
            }

            // 3) 本项独立 SPC 趋势图
            double spcY = kpiY + tileH * 2 + 26;
            sb.AddRect(rx, spcY, rw, 168, CardWhite, CardBorder, 1.0, rounded: true);
            sb.AddImage(rx + 6, spcY + 4, rw - 12, 160, chartBytes!, chartExt, cover: false);

            // 4) 工程结论条
            double noteY = spcY + 178;
            string actLine = !string.IsNullOrWhiteSpace(it.ActionShort) ? it.ActionShort : it.ConclusionLine;
            sb.AddRect(rx, noteY, rw, yTop + hMain - noteY, CardSoft, CardBorder, 1.0, rounded: true);
            sb.AddRect(rx, noteY, 8, yTop + hMain - noteY, BrandCyan);
            sb.AddText(rx + 22, noteY + 12, rw - 38, yTop + hMain - noteY - 18, "结论：" + Trunc(actLine, 46), 2050, it.Status is "NG" or "RISK" ? stCol : BrandNavy, bold: true);
        }
        else
        {
            // 单次实测（如二次元单件全测）：更大字号 2×1 指标卡 + 完整结论卡片
            const double tileH = 148;
            sb.AddRect(rx, kpiY, tileW, tileH, CardSoft, CardBorder, 1.0, rounded: true);
            sb.AddText(rx + 22, kpiY + 18, tileW - 44, 34, "实测偏差", 2050, InkMuted, bold: true);
            sb.AddText(rx + 22, kpiY + 64, tileW - 44, 62, it.DevText != "—" ? $"{it.DevText} {it.Unit}" : "—", 3400, it.Status is "NG" or "RISK" ? stCol : BrandNavy, bold: true);

            sb.AddRect(rx + tileW + 16, kpiY, tileW, tileH, CardSoft, CardBorder, 1.0, rounded: true);
            sb.AddText(rx + tileW + 38, kpiY + 18, tileW - 44, 34, "公差判定", 2050, InkMuted, bold: true);
            sb.AddText(rx + tileW + 38, kpiY + 64, tileW - 44, 62, it.StatusLabel, 3400, stCol, bold: true);

            double noteY = kpiY + tileH + 18;
            double noteH = yTop + hMain - noteY;
            sb.AddRect(rx, noteY, rw, noteH, CardWhite, CardBorder, 1.2, rounded: true);
            sb.AddRect(rx, noteY, 10, noteH, stCol);
            sb.AddText(rx + 28, noteY + 20, rw - 52, 40, "本项测量位置与工程分析", 2300, BrandBlue, bold: true);
            string actLine = !string.IsNullOrWhiteSpace(it.ActionShort) ? it.ActionShort : it.ConclusionLine;
            var noteParas = new List<ParaSpec>
            {
                new ParaSpec("●  " + it.ConclusionLine, 2250, BrandNavy, true, SpaceAfterPt: 12),
                new ParaSpec("●  评估说明：" + actLine, 2150, it.Status is "NG" or "RISK" ? stCol : InkMain, false, SpaceAfterPt: 10),
                new ParaSpec($"●  检测方式：{p.ModelCode}（{p.ModelSeriesLabel}）自动视觉寻边拟合", 2000, InkMuted, false, SpaceAfterPt: 0)
            };
            sb.AddMultiParaText(rx + 28, noteY + 72, rw - 52, noteH - 84, noteParas, lineSpacingPct: 128000);
        }

        // 底部交互导航栏（上一项 / 返回测项目录 / 返回总目录 / 下一项）
        const double navY = 952;
        const double navH = 58;
        if (prevItemSlide != null)
            sb.AddNavButton(76, navY, 270, navH, "← 上一项", prevItemSlide.Part, CardSoft, BrandNavy, CardBorder, 2100, "跳转到上一测量项");
        else
            sb.AddNavButton(76, navY, 270, navH, "← 测项目录", itemTocSlide.Part, CardSoft, InkMuted, CardBorder, 2100, "返回逐项测点目录");

        sb.AddNavButton(664, navY, 276, navH, "☰ 返回测项目录", itemTocSlide.Part, InfoBg, BrandBlue, BrandBlue, 2100, "返回逐项测点快速跳转目录");
        sb.AddNavButton(964, navY, 276, navH, "⌂ 返回总目录", totalTocSlide.Part, CardSoft, BrandNavy, CardBorder, 2100, "返回方案总目录");

        if (nextItemSlide != null)
            sb.AddNavButton(1574, navY, 270, navH, "下一项 →", nextItemSlide.Part, BrandBlue, "FFFFFF", null, 2100, "跳转到下一测量项");
        else
            sb.AddNavButton(1574, navY, 270, navH, "返回测项目录 →", itemTocSlide.Part, BrandBlue, "FFFFFF", null, 2100, "返回逐项测点目录");

        sb.Save();
    }

    /* ========================================================================
     *  02 SOLUTION & CONCLUSION · 方案综合结论与推荐机型选型（全项目合并 1 页）
     * ======================================================================== */
    private static void BuildConclusionModelSlide(
        SlideBuilder sb, LabProposalPayload p, List<LabFaceDto> faces, int pageNum)
    {
        sb.AddStandardChrome("02  SOLUTION & CONCLUSION", "方案综合结论与设备选型", pageNum);

        const double yTop = 286;
        const double hCard = 696;
        var sum = p.Summary!;
        var ms = p.ModelSpec!;

        // 左栏：样品小缩略图 + 全项目综合检测结论（分面归纳 + 工艺建议，绝不机械重复！）
        sb.AddRect(76, yTop, 596, hCard, CardWhite, CardBorder, 1.25);

        var firstSamplePhoto = faces.Select(f => f.SamplePhotoDataUrl).FirstOrDefault(s => !string.IsNullOrWhiteSpace(s));
        var (thumbBytes, thumbExt) = DecodeImageOrNull(firstSamplePhoto);
        if (thumbBytes == null) (thumbBytes, thumbExt) = DecodeImageOrNull(faces[0].AnnotatedShotDataUrl);

        double curY;
        if (thumbBytes != null)
        {
            sb.AddImage(246, yTop + 18, 256, 132, thumbBytes, thumbExt, cover: false);
            sb.AddText(100, yTop + 160, 260, 44, "综合检测结论", 3000, BrandNavy, bold: true);
            sb.AddText(360, yTop + 168, 288, 34, $"{p.Sample} · 共 {sum.TotalItems} 项", 1850, BrandBlue, bold: true, align: A.TextAlignmentTypeValues.Right);
            curY = yTop + 214;
        }
        else
        {
            sb.AddText(100, yTop + 28, 548, 46, "综合检测结论", 3200, BrandNavy, bold: true);
            curY = yTop + 88;
        }

        var paras = new List<ParaSpec>
        {
            new ParaSpec(sum.OverallHeadline, 1850, BrandNavy, true, SpaceAfterPt: 10)
        };

        // 按面归纳核心指标（每面 1 行，精炼不啰嗦！）
        foreach (var f in faces.Take(4))
        {
            string fLine = $"●  {f.Name}（{f.Items.Count} 项）：{f.PassRateText}";
            if (f.MaxRangeText != "—") fLine += $"，最大极差 {f.MaxRangeText}";
            if (f.MinCpkText != "—") fLine += $"，最低 Cpk {f.MinCpkText}";
            paras.Add(new ParaSpec(fLine, 1720, InkMain, false, SpaceAfterPt: 7));
        }

        // 风险与工艺改善建议
        paras.Add(new ParaSpec("●  " + sum.RiskRecommendation, 1720, sum.NgCount > 0 ? AlertRed : (sum.RiskCount > 0 ? RiskAmber : OkGreen), true, SpaceAfterPt: 8));

        if (!string.IsNullOrWhiteSpace(p.LabNote))
            paras.Add(new ParaSpec("现场补充：" + p.LabNote.Trim(), 1680, BrandBlue, false, SpaceAfterPt: 6));

        bool anyNom = faces.SelectMany(f => f.Items ?? new List<LabItemDto>()).Any(x => x.HasNominal);
        if (!anyNom && sum.TotalItems > 0)
            paras.Add(new ParaSpec("提示：未提供图纸公差真值，实际误差请结合产线验收标准判定。", 1650, InkMuted, true, SpaceAfterPt: 4));

        sb.AddMultiParaText(100, curY, 548, yTop + hCard - curY - 18, paras, lineSpacingPct: 120000);

        // 中栏：推荐型号深蓝主视觉块 + 核心选型依据 3 条
        sb.AddRect(696, yTop, 608, hCard, BrandBlue);
        sb.AddText(748, yTop + 38, 504, 40, "推荐检测机型", 2500, "B7D4FF", bold: false);

        int modelFz = p.ModelCode.Length > 15 ? 3400 : (p.ModelCode.Length > 11 ? 4000 : 4600);
        sb.AddText(748, yTop + 88, 520, 76, p.ModelCode, modelFz, "FFFFFF", bold: true);
        sb.AddText(748, yTop + 166, 512, 36, $"{p.ModelSeriesLabel}  ·  {ms.RangeShort}", 2050, "D6ECFF", bold: true);
        sb.AddRect(748, yTop + 214, 240, 7, BrandCyan);

        var midParas = new List<ParaSpec>();
        if (!string.IsNullOrWhiteSpace(p.SensorOption))
            midParas.Add(new ParaSpec($"选配传感器：{p.SensorOption.Trim()}", 1950, "7DD3FC", true, SpaceAfterPt: 8));
        midParas.Add(new ParaSpec($"工装装夹：{p.Fixture}", 1950, "FFFFFF", false, SpaceAfterPt: 8));
        midParas.Add(new ParaSpec($"实测节拍：{p.Cycle}    精度：{ms.AccShort}", 1900, "DCEBFF", false, SpaceAfterPt: 10));
        sb.AddMultiParaText(748, yTop + 236, 512, 140, midParas);

        // 深蓝卡片内「核心选型依据」块
        sb.AddRect(736, yTop + 382, 528, 250, "103B84", borderHex: "4B83D8", borderPt: 1.0, rounded: true);
        sb.AddText(758, yTop + 396, 484, 34, "核心选型依据", 1950, "7DD3FC", bold: true);
        var reasonParas = (ms.SelectionReasons ?? new List<string>()).Take(3)
            .Select(r => new ParaSpec("✓  " + r, 1680, "F1F7FF", false, SpaceAfterPt: 7))
            .ToList();
        sb.AddMultiParaText(758, yTop + 436, 484, 184, reasonParas, lineSpacingPct: 118000);

        sb.AddText(748, yTop + 648, 512, 30, p.ConsistencyNote, 1550, "A8CCFF", false);

        // 右栏：机型官方海报 / 3D 渲染实景图
        sb.AddRect(1304, yTop, 540, hCard, p.ModelSeries == "spt" ? "D4DEE9" : "1E293B");
        var (posterBytes, posterExt) = ResolveModelPoster(p, sb.Brand);
        if (posterBytes != null && posterBytes.Length > 0)
            sb.AddImage(1304, yTop, 540, hCard, posterBytes, posterExt, cover: p.ModelSeries != "spt");

        sb.Save();
    }

    /* ========================================================================
     *  02 SOLUTION & CONCLUSION · 推荐机型核心技术参数与配置清单（新增！）
     * ======================================================================== */
    private static void BuildModelSpecConfigSlide(SlideBuilder sb, LabProposalPayload p, int pageNum)
    {
        sb.AddStandardChrome("02  SOLUTION & CONCLUSION", "推荐机型核心技术参数与配置清单", pageNum);

        const double yTop = 286;
        const double hCard = 696;
        var ms = p.ModelSpec!;

        // 左卡：核心亮点 3 格 KPI + 核心技术规格原生表格
        sb.AddRect(76, yTop, 1020, hCard, CardWhite, CardBorder, 1.25);
        sb.AddText(100, yTop + 20, 680, 44, $"{p.ModelCode}  核心技术规格", 2700, BrandNavy, bold: true);
        if (!string.IsNullOrWhiteSpace(ms.Badge))
        {
            sb.AddRect(796, yTop + 24, 276, 36, InfoBg, BrandBlue, 1.0, rounded: true);
            sb.AddText(796, yTop + 29, 276, 26, ms.Badge, 1450, BrandBlue, true, A.TextAlignmentTypeValues.Center);
        }

        double specTblY = yTop + 78;
        if (ms.Keynotes != null && ms.Keynotes.Count > 0)
        {
            double knX = 100;
            const double knW = 312;
            const double knGap = 18;
            foreach (var kn in ms.Keynotes.Take(3))
            {
                sb.AddRect(knX, yTop + 76, knW, 108, CardSoft, CardBorder, 1.0, rounded: true);
                sb.AddRect(knX, yTop + 76, 6, 108, BrandCyan);
                sb.AddText(knX + 18, yTop + 86, knW - 28, 46, $"{kn.Val} {kn.Unit}".Trim(), 2700, BrandBlue, bold: true);
                sb.AddText(knX + 18, yTop + 138, knW - 28, 38, Trunc(kn.Desc, 22), 1450, InkMuted, false);
                knX += knW + knGap;
            }
            specTblY = yTop + 202;
        }

        var specRows = (ms.Specs ?? new List<LabKvDto>()).Take(8)
            .Select(s => new TableRowSpec(new[] { s.Key, s.Val }, null, CellBolds: new[] { true, false }))
            .ToList();
        if (specRows.Count > 0)
        {
            double availH = yTop + hCard - specTblY - 20;
            double rowH = Math.Min(54.0, availH / (specRows.Count + 1));
            sb.AddTable(
                100, specTblY, 972, rowH * (specRows.Count + 1),
                new[] { "技术参数项", "指标与规格说明" },
                new[] { 0.24, 0.76 },
                specRows,
                1550,
                highlightLastCol: false,
                colAligns: new[] { A.TextAlignmentTypeValues.Left, A.TextAlignmentTypeValues.Left });
        }

        // 右卡：标准配置与选配清单 + 典型适用场景说明
        sb.AddRect(1120, yTop, 724, hCard, CardWhite, CardBorder, 1.25);
        sb.AddText(1144, yTop + 20, 480, 44, "标准配置与选配清单", 2700, BrandNavy, bold: true);

        var cfgRows = (ms.ConfigRows ?? new List<LabConfigRowDto>()).Take(6).Select(c =>
        {
            bool isOpt = c.Kind.Contains("选配", StringComparison.Ordinal);
            string kCol = isOpt ? RiskAmber : BrandBlue;
            string kBg = isOpt ? RiskBg : InfoBg;
            return new TableRowSpec(
                new[] { c.Item, c.Spec, c.Qty, c.Kind },
                kCol,
                CellFills: new[] { null, null, null, kBg },
                CellColors: new[] { null, null, null, kCol },
                CellBolds: new[] { true, false, false, true });
        }).ToList();

        double cfgTblH = 0;
        if (cfgRows.Count > 0)
        {
            double rowH = Math.Min(64.0, 430.0 / (cfgRows.Count + 1));
            cfgTblH = rowH * (cfgRows.Count + 1);
            sb.AddTable(
                1144, yTop + 78, 676, cfgTblH,
                new[] { "配置项目", "规格与功能说明", "数量", "类别" },
                new[] { 0.29, 0.49, 0.11, 0.11 },
                cfgRows,
                1420,
                highlightLastCol: true,
                colAligns: new[]
                {
                    A.TextAlignmentTypeValues.Left, A.TextAlignmentTypeValues.Left,
                    A.TextAlignmentTypeValues.Center, A.TextAlignmentTypeValues.Center
                },
                compactMargin: true);
        }

        double infoY = Math.Max(yTop + 78 + cfgTblH + 20, yTop + 522);
        double infoH = yTop + hCard - infoY - 18;
        if (infoH >= 96)
        {
            sb.AddRect(1144, infoY, 676, infoH, CardSoft, CardBorder, 1.0, rounded: true);
            sb.AddRect(1144, infoY, 8, infoH, BrandBlue);
            sb.AddText(1168, infoY + 14, 636, 30, $"适用场景：{ms.FitScene}", 1700, BrandBlue, bold: true);
            sb.AddText(1168, infoY + 48, 636, infoH - 58, ms.Summary, 1520, InkMain, false, lineSpacingPct: 122000);
        }

        sb.Save();
    }

    /* ========================================================================
     *  02 SOLUTION & CONCLUSION · 设备外观实物图（自动匹配 SC / EC / SPT + 底部亮点条）
     * ======================================================================== */
    private static void BuildHardwareOverviewSlide(SlideBuilder sb, LabProposalPayload p, int pageNum)
    {
        sb.AddStandardChrome("02  SOLUTION & CONCLUSION", "设备外观与核心硬件结构", pageNum);

        if (p.ModelSeries == "ec")
        {
            if (sb.Brand.HwEcLeft.Length > 0)
                sb.AddImage(108, 268, 740, 496, sb.Brand.HwEcLeft, ".jpg", cover: false);
            if (sb.Brand.HwEcRight.Length > 0)
                sb.AddImage(984, 286, 800, 464, sb.Brand.HwEcRight, ".jpg", cover: false);
        }
        else if (p.ModelSeries == "spt")
        {
            sb.AddRect(84, 282, 700, 488, "D5DFE9", CardBorder, 1.2);
            if (sb.Brand.PosterSpt.Length > 0)
                sb.AddImage(104, 296, 660, 460, sb.Brand.PosterSpt, ".jpg", cover: false);

            var specs = new (string No, string Title, string Desc)[]
            {
                ("01", "大理石高稳床身", "天然花岗岩精密基准平台，热膨胀系数极低，保障微米级运动稳定性"),
                ("02", "激光 3D 轮廓传感器", "基于激光三角测量原理，实时输出高帧率点云、深度图与亮度图"),
                ("03", "精密直线运动模组", "最大移动行程可达 400mm，载重 15kg，支持多工位自动扫描"),
                ("04", "工业视觉测量软件", "自动完成平面度、台阶高度、轮廓度及 GD&T 批量判定与报表导出")
            };
            double sy = 282;
            foreach (var sp in specs)
            {
                sb.AddRect(824, sy, 1018, 108, CardWhite, CardBorder, 1.2);
                sb.AddRect(844, sy + 20, 68, 68, BrandBlue);
                sb.AddText(844, sy + 32, 68, 44, sp.No, 2500, "FFFFFF", true, A.TextAlignmentTypeValues.Center);
                sb.AddText(932, sy + 14, 886, 36, sp.Title, 2300, BrandNavy, true);
                sb.AddText(932, sy + 54, 886, 44, sp.Desc, 1750, InkMuted, false);
                sy += 126;
            }
        }
        else
        {
            if (sb.Brand.HwScLeft.Length > 0)
                sb.AddImage(316, 264, 336, 514, sb.Brand.HwScLeft, ".png", cover: false);
            if (sb.Brand.HwScRight.Length > 0)
                sb.AddImage(984, 224, 570, 566, sb.Brand.HwScRight, ".png", cover: false);

            sb.AddCalloutLeft(116, 448, 376, "设备正光");
            sb.AddCalloutLeft(116, 610, 384, "测量按钮");
            sb.AddCalloutRight(576, 368, 816, "钣金外壳");
            sb.AddCalloutRight(520, 558, 766, "检测平台");

            sb.AddCalloutLeft(940, 304, 1188, "相机");
            sb.AddCalloutRight(1344, 404, 1684, "双远心镜头");
        }

        // 底部 3 格核心硬件亮点条（彻底消除下方空白！）
        var bento = p.ModelSpec?.Bento;
        if (bento != null && bento.Count > 0)
        {
            double bx = 76;
            const double bw = 572;
            const double bgap = 26;
            const double by = 796;
            const double bh = 158;
            foreach (var b in bento.Take(3))
            {
                sb.AddRect(bx, by, bw, bh, CardWhite, CardBorder, 1.2);
                sb.AddRect(bx, by, 8, bh, BrandCyan);
                sb.AddText(bx + 24, by + 16, 48, 34, b.No, 2200, BrandBlue, true);
                sb.AddText(bx + 76, by + 16, bw - 96, 34, b.Title, 2100, BrandNavy, true);
                sb.AddText(bx + 24, by + 58, bw - 44, 88, b.Desc, 1550, InkMuted, false, lineSpacingPct: 122000);
                bx += bw + bgap;
            }
        }

        string footCaption = p.ModelSeries switch
        {
            "ec" => "注：此页为二次元硬件原理说明，不代表选型二次元型号最终外观。",
            "spt" => "注：此页为 3D 精密测量平台硬件原理说明，不代表最终定制型号外观。",
            _ => "注：此页为闪测仪硬件原理说明，不代表选型闪测仪型号最终外观。"
        };
        sb.AddText(76, 972, 1500, 34, footCaption, 1700, InkMuted, false);

        sb.Save();
    }

    /* ========================================================================
     *  02 SOLUTION & CONCLUSION · 设备检测流程与软件/MES 能力（上下填实零空白！）
     * ======================================================================== */
    private static void BuildWorkflowSlide(SlideBuilder sb, LabProposalPayload p, int pageNum)
    {
        sb.AddStandardChrome("02  SOLUTION & CONCLUSION", "设备检测流程与软件能力", pageNum);

        bool isEc = p.ModelSeries == "ec";
        var steps = new (string No, string Title, string Desc, string Time)[]
        {
            ("01", "工件上料", "平放超白载物玻璃，免繁琐精定位", "约 1.0 s"),
            ("02", "一键触发", "轻按机身 OPEN 键 / 脚踏 / 外部信号", "约 0.2 s"),
            ("03", "自动成像提取", isEc ? "三轴 CNC 寻边聚焦与特征拟合" : "双远心光学成像与全轮廓自动寻边", isEc ? "按程序路径" : "约 1.5 s"),
            ("04", "公差自动判定", "全项实时比对公差，红绿高亮预警", "约 0.2 s"),
            ("05", "报表与追溯", "自动存盘并输出 Excel / PDF / SPC", "约 0.3 s")
        };

        const double cardY = 296;
        const double cardW = 312;
        const double cardH = 264;
        const double gap = 52;
        double x = 76;

        for (int i = 0; i < steps.Length; i++)
        {
            sb.AddRect(x, cardY, cardW, cardH, CardWhite, CardBorder, 1.3);
            sb.AddRect(x, cardY, cardW, 7, BrandBlue);
            sb.AddRect(x + 22, cardY + 24, 58, 58, BrandCyan, rounded: true);
            sb.AddText(x + 22, cardY + 35, 58, 38, steps[i].No, 2300, "FFFFFF", true, A.TextAlignmentTypeValues.Center);
            sb.AddText(x + 94, cardY + 30, cardW - 110, 48, steps[i].Title, 2400, BrandNavy, true);
            sb.AddText(x + 22, cardY + 100, cardW - 44, 96, steps[i].Desc, 1700, InkMuted, false, lineSpacingPct: 126000);

            sb.AddRect(x + 22, cardY + 204, cardW - 44, 38, InfoBg, rounded: true);
            sb.AddText(x + 22, cardY + 210, cardW - 44, 26, $"典型耗时：{steps[i].Time}", 1550, BrandBlue, true, A.TextAlignmentTypeValues.Center);

            if (i < steps.Length - 1)
                sb.AddRightArrow(x + cardW + 8, cardY + 114, 36, 28, BrandBlue);
            x += cardW + gap;
        }

        // 下半页左右双卡：左=上料与工装节拍适配；右=软件核心功能与产线集成能力
        sb.AddUpArrow(216, cardY + cardH + 10, 28, 36, BrandBlue);

        const double botY = 612;
        const double botH = 368;

        // 左卡：上料方式与工装节拍适配
        sb.AddRect(76, botY, 616, botH, CardWhite, CardBorder, 1.25);
        sb.AddRect(76, botY, 10, botH, BrandCyan);
        sb.AddText(110, botY + 24, 550, 44, "上料方式与工装节拍适配", 2600, BrandNavy, true);
        sb.AddMultiParaText(110, botY + 84, 554, 260, new[]
        {
            new ParaSpec("●  上料方式：支持人工随放随测，亦可对接机械手/流水线自动化上下料", 1800, InkMain, false, SpaceAfterPt: 12),
            new ParaSpec($"●  本项目工装：{p.Fixture}", 1800, BrandBlue, true, SpaceAfterPt: 12),
            new ParaSpec($"●  单件实测节拍：{p.Cycle}（一次触发同步输出全部测量项）", 1800, InkMain, false, SpaceAfterPt: 12),
            new ParaSpec("●  换型效率：调用已保存产品程序，3 秒内一键切线，零门槛上手", 1750, InkMuted, false, SpaceAfterPt: 0)
        }, lineSpacingPct: 124000);

        // 右卡：软件核心功能与产线集成能力（2×2 卡片网格）
        sb.AddRect(716, botY, 1128, botH, CardWhite, CardBorder, 1.25);
        sb.AddText(748, botY + 24, 960, 44, "JONVIS 测量软件核心功能与产线集成", 2600, BrandNavy, true);

        var feats = new (string No, string Title, string Desc)[]
        {
            ("F1", "一键同屏批量全检", "支持多件同时摆放，自动识别方向与角度，一次按键完成全部零件与全尺寸并行测量。"),
            ("F2", "CAD 图纸导入快速编程", "支持直接导入 DXF / CAD 工程图纸提取名义值与公差带，大幅缩短新零件编程周期。"),
            ("F3", "实时 SPC 制程能力追溯", "自动统计均值、极差、Cp / Cpk 与趋势直方图，异常漂移即时声光提醒并留存历史批次。"),
            ("F4", "多格式报表与 MES 对接", "一键导出 Excel / CSV / PDF 品质报告，支持 TCP/IP、RS232、PLC-IO 及工厂 MES 数据上传。")
        };

        for (int i = 0; i < feats.Length; i++)
        {
            int col = i % 2;
            int row = i / 2;
            double fx = 748 + col * 542;
            double fy = botY + 82 + row * 136;
            sb.AddRect(fx, fy, 520, 120, CardSoft, CardBorder, 1.0, rounded: true);
            sb.AddRect(fx + 14, fy + 16, 46, 36, BrandBlue, rounded: true);
            sb.AddText(fx + 14, fy + 21, 46, 26, feats[i].No, 1550, "FFFFFF", true, A.TextAlignmentTypeValues.Center);
            sb.AddText(fx + 72, fy + 18, 434, 34, feats[i].Title, 2000, BrandNavy, true);
            sb.AddText(fx + 16, fy + 60, 488, 52, feats[i].Desc, 1520, InkMuted, false, lineSpacingPct: 120000);
        }

        sb.Save();
    }

    /* ========================================================================
     *  03 INSTALLATION · 特殊说明与交付保障（结构化卡片 + 底部交付里程碑条）
     * ======================================================================== */
    private static void BuildSpecialNotesSlide(SlideBuilder sb, LabProposalPayload p, int pageNum)
    {
        sb.AddStandardChrome("03  INSTALLATION", "特殊说明与交付保障", pageNum);

        var notes = new (string Head, string Body)[]
        {
            ("工装与装夹边界", $"本方案样品（{p.Sample}）工装要求：{p.Fixture}。"),
            ("检测范围约定", "技术调试仅对方案内约定的可测尺寸、可检缺陷负责；实际产线测试产品需与寄送样品状态一致。"),
            ("来料表面洁净度", "产品存在油污、灰尘、明显毛刺或严重变形等不符合测试条件情况时，光学检测效果无法保证。"),
            ("环境与光学维护", "避免恶劣粉尘环境与外界强直射光干扰，定期使用专用无尘拭镜纸清洁镜头及载物玻璃面。"),
            ("取放料操作规范", "上下料时请垂直轻拿轻放，严禁金属零件在光学载物玻璃表面拖拽滑动造成划伤。")
        };

        double y = 286;
        for (int i = 0; i < notes.Length; i++)
        {
            sb.AddRect(76, y, 1768, 96, CardWhite, CardBorder, 1.15);
            sb.AddRect(76, y, 92, 96, BrandBlue);
            sb.AddText(76, y + 24, 92, 48, $"{i + 1:D2}", 3100, "FFFFFF", true, A.TextAlignmentTypeValues.Center);
            sb.AddText(194, y + 14, 360, 32, notes[i].Head, 2100, BrandNavy, true);
            sb.AddText(194, y + 50, 1624, 38, notes[i].Body, 1850, InkMain, false);
            y += 108;
        }

        // 底部交付与售后保障里程碑条（填实底部并提升客户成交信心！）
        sb.AddRect(76, 842, 1768, 140, BrandNavy, rounded: true);
        sb.AddText(106, 856, 480, 34, "项目交付与售后服务保障", 2050, "7DD3FC", true);

        var milestones = new (string Step, string Title, string Desc)[]
        {
            ("STEP 1", "免费寄样实测验证", "复刻产线工况，出据真实数据与精度报告"),
            ("STEP 2", "上门安装与精密校准", "现场水平校正、标准标定与首件程序联调"),
            ("STEP 3", "操作与编程专项培训", "手把手交付建模编程、维护与报表导出"),
            ("STEP 4", "整机质保 · 快速响应", "长三角/珠三角服务网点，24h 技术响应支持")
        };
        double mx = 106;
        const double mw = 412;
        const double mgap = 22;
        foreach (var m in milestones)
        {
            sb.AddRect(mx, 898, mw, 70, "1D3B6B", rounded: true);
            sb.AddText(mx + 14, 904, 90, 24, m.Step, 1300, "63C7F7", true);
            sb.AddText(mx + 96, 902, mw - 108, 28, m.Title, 1700, "FFFFFF", true);
            sb.AddText(mx + 14, 934, mw - 26, 28, m.Desc, 1380, "CBE3FF", false);
            mx += mw + mgap;
        }

        sb.Save();
    }

    /* ========================================================================
     *  03 INSTALLATION · 系统安装与运行环境（无缝横向渐变护底）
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

        sb.AddRect(92, 566, 1736, 390, "101828");
        if (sb.Brand.EnvBanner.Length > 0)
            sb.AddImage(92, 566, 1736, 390, sb.Brand.EnvBanner, ".jpg", cover: true);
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
     *  04 NOTES & RECORD · 多次重复测试原始明细表（大字宽松版：每页最多 6 次 × 7 项！）
     * ======================================================================== */
    private static void BuildRawRepeatabilitySlide(
        SlideBuilder sb, List<LabItemDto> items, int startTrial, int endTrial, int maxTrials, int rawIdx, int rawTotal, int pageNum,
        Dictionary<int, SlideBuilder>? itemSlideByIndex = null)
    {
        string rangeTag = $"第 #{startTrial + 1}–#{endTrial} 次";
        string title = rawTotal > 1
            ? $"重复性测试原始明细表（{rangeTag} · {rawIdx}/{rawTotal}）"
            : $"重复性测试原始明细表（共 {maxTrials} 次）";
        sb.AddStandardChrome("04  RAW DATA & RECORD", title, pageNum);

        var (headers, fracs, aligns, rows) = BuildRawMatrixRows(items, startTrial, endTrial);

        const double tblTop = 292;
        const double maxH = 626;
        double rowH = Math.Min(76.0, maxH / (rows.Count + 1));
        int fontSz = rows.Count <= 6 ? 2150 : 2050;
        sb.AddTable(76, tblTop, 1768, rowH * (rows.Count + 1), headers, fracs, rows, fontSz, highlightLastCol: true, colAligns: aligns, compactMargin: false, minimalLines: true);

        if (itemSlideByIndex != null)
        {
            for (int r = 0; r < items.Count; r++)
            {
                if (itemSlideByIndex.TryGetValue(items[r].Index, out var target))
                    sb.AddHyperlinkHotspot(76, tblTop + (r + 1) * rowH, 1768 * fracs[0], rowH, target.Part, $"跳转到第 {target.PageNumber:D2} 页：#{items[r].Index} {items[r].Name}");
            }
        }

        sb.AddText(76, 944, 1768, 38, $"注：表中为连续 {maxTrials} 次重复测量逐次原始数值（单位 mm / °）；浅红底色表示该次超出公差，点击左侧特征名可直达该项详情页。", 1950, InkMuted, false);
        sb.Save();
    }

    private static (string[] Headers, double[] Fracs, A.TextAlignmentTypeValues[] Aligns, List<TableRowSpec> Rows)
        BuildRawMatrixRows(List<LabItemDto> items, int startTrial, int endTrial)
    {
        int tCols = endTrial - startTrial;
        int totalCols = 1 + tCols + 3; // 特征 + #k..#m + 均值 + 极差 + 判定
        var headers = new string[totalCols];
        var fracs = new double[totalCols];
        var aligns = new A.TextAlignmentTypeValues[totalCols];

        headers[0] = "编号 / 特征";
        fracs[0] = 0.17;
        aligns[0] = A.TextAlignmentTypeValues.Left;

        double trialFrac = 0.56 / Math.Max(1, tCols);
        for (int t = 0; t < tCols; t++)
        {
            headers[1 + t] = $"#{startTrial + t + 1}";
            fracs[1 + t] = trialFrac;
            aligns[1 + t] = A.TextAlignmentTypeValues.Right;
        }

        headers[1 + tCols] = "均值";
        headers[2 + tCols] = "极差 R";
        headers[3 + tCols] = "判定";
        fracs[1 + tCols] = 0.10;
        fracs[2 + tCols] = 0.095;
        fracs[3 + tCols] = 0.075;
        aligns[1 + tCols] = A.TextAlignmentTypeValues.Right;
        aligns[2 + tCols] = A.TextAlignmentTypeValues.Right;
        aligns[3 + tCols] = A.TextAlignmentTypeValues.Center;

        var rows = new List<TableRowSpec>();
        foreach (var it in items)
        {
            var cells = new string[totalCols];
            var fills = new string?[totalCols];
            var colors = new string?[totalCols];
            var bolds = new bool[totalCols];

            cells[0] = Trunc($"#{it.Index} {it.Name}", 10);
            bolds[0] = true;

            bool hasTol = it.Lsl.HasValue && it.Usl.HasValue && it.Usl.Value > it.Lsl.Value;
            for (int t = 0; t < tCols; t++)
            {
                int ti = startTrial + t;
                if (it.Trials != null && ti < it.Trials.Count)
                {
                    double v = it.Trials[ti];
                    cells[1 + t] = v.ToString("F4", CultureInfo.InvariantCulture);
                    if (hasTol && (v < it.Lsl!.Value - 1e-9 || v > it.Usl!.Value + 1e-9))
                    {
                        fills[1 + t] = AlertBg;
                        colors[1 + t] = AlertRed;
                        bolds[1 + t] = true;
                    }
                }
                else
                {
                    cells[1 + t] = "—";
                }
            }

            cells[1 + tCols] = it.ActualText;
            bolds[1 + tCols] = true;
            cells[2 + tCols] = it.RangeText;

            var (stCol, stBg) = StatusBadgeColors(it.Status);
            cells[3 + tCols] = it.StatusLabel;
            fills[3 + tCols] = stBg;
            colors[3 + tCols] = stCol;
            bolds[3 + tCols] = true;

            rows.Add(new TableRowSpec(cells, stCol, fills, colors, bolds));
        }

        return (headers, fracs, aligns, rows);
    }

    /* ========================================================================
     *  04 NOTES & RECORD · 修改记录（原生 8 行表格）
     * ======================================================================== */
    private static void BuildRevisionLogSlide(SlideBuilder sb, LabProposalPayload p, int pageNum)
    {
        sb.AddStandardChrome("04  NOTES & RECORD", "修改记录", pageNum);

        var sum = p.Summary!;
        var headers = new[] { "序号", "变更日期", "变更内容", "变更理由", "责任人" };
        var fracs = new[] { 0.08, 0.15, 0.45, 0.18, 0.14 };
        string v1Desc = $"{p.Sample}检测方案初版（{p.ModelCode} · {sum.TotalFaces}面 {sum.TotalItems}项）";
        var rows = new List<TableRowSpec>
        {
            new TableRowSpec(new[] { "1", p.Date, v1Desc, "方案编写", p.Engineer }, null)
        };
        for (int i = 2; i <= 8; i++)
            rows.Add(new TableRowSpec(new[] { i.ToString(CultureInfo.InvariantCulture), "", "", "", "" }, null));

        sb.AddTable(76, 336, 1768, 576, headers, fracs, rows, 1950, highlightLastCol: false, centerAll: true);
        sb.Save();
    }

    /* ========================================================================
     *  工具函数
     * ======================================================================== */
    private static (byte[]? Bytes, string Ext) ResolveModelPoster(LabProposalPayload p, BrandAssets brand)
    {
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

    private static (string TextHex, string BgHex) StatusBadgeColors(string? st) => st switch
    {
        "OK" => (OkGreen, OkBg),
        "NG" => (AlertRed, AlertBg),
        "RISK" => (RiskAmber, RiskBg),
        "UNMEAS" => (AlertRed, AlertBg),
        _ => (BrandBlue, InfoBg)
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
            var frame = dec.Frames[0];
            return (Math.Max(1, frame.PixelWidth), Math.Max(1, frame.PixelHeight));
        }
        catch
        {
            return (1600, 900);
        }
    }

    /* ========================================================================
     *  品牌素材预载器 & SlideBuilder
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

    private sealed record ParaSpec(
        string Text,
        int SizeHundredths,
        string ColorHex,
        bool Bold = false,
        int SpaceAfterPt = 6,
        A.TextAlignmentTypeValues? Align = null);

    private sealed record TableRowSpec(
        string[] Cells,
        string? StatusColorHex,
        string?[]? CellFills = null,
        string?[]? CellColors = null,
        bool[]? CellBolds = null);

    private sealed class SlideBuilder
    {
        public BrandAssets Brand { get; }
        public SlidePart Part => _part;
        public int PageNumber { get; }
        private readonly SlidePart _part;
        private readonly SlidePart? _tocPart;
        private readonly Slide _slide;
        private readonly ShapeTree _tree;
        private readonly Dictionary<SlidePart, string> _slideRelCache = new();
        private uint _nextId = 2;

        public SlideBuilder(SlidePart part, BrandAssets brand, int pageNumber = 1, SlidePart? tocPart = null)
        {
            _part = part;
            _tocPart = tocPart;
            PageNumber = pageNumber;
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

        private string EnsureSlideJumpRelId(SlidePart target)
        {
            if (_slideRelCache.TryGetValue(target, out var existing)) return existing;
            string relId = _part.CreateRelationshipToPart(target);
            _slideRelCache[target] = relId;
            return relId;
        }

        public void AddHyperlinkHotspot(double x, double y, double w, double h, SlidePart target, string tooltip = "")
        {
            if (target == null || ReferenceEquals(target, _part)) return;
            string relId = EnsureSlideJumpRelId(target);
            uint id = _nextId++;
            var nvDp = new P.NonVisualDrawingProperties { Id = id, Name = $"Link {id}" };
            var hlink = new A.HyperlinkOnClick { Id = relId, Action = "ppaction://hlinksldjump" };
            if (!string.IsNullOrEmpty(tooltip)) hlink.Tooltip = tooltip;
            nvDp.Append(hlink);

            _tree.Append(new P.Shape(
                new P.NonVisualShapeProperties(
                    nvDp,
                    new P.NonVisualShapeDrawingProperties(),
                    new ApplicationNonVisualDrawingProperties()),
                new P.ShapeProperties(
                    new A.Transform2D(new A.Offset { X = Px(x), Y = Px(y) }, new A.Extents { Cx = Px(w), Cy = Px(h) }),
                    new A.PresetGeometry(new A.AdjustValueList()) { Preset = A.ShapeTypeValues.Rectangle },
                    new A.NoFill(),
                    new A.Outline(new A.NoFill())),
                new P.TextBody(
                    new A.BodyProperties { Wrap = A.TextWrappingValues.None },
                    new A.ListStyle(),
                    new A.Paragraph())));
        }

        public void AddNavButton(
            double x, double y, double w, double h, string label, SlidePart? target,
            string fillHex, string textHex, string? borderHex = null, int fontSize = 2050, string tooltip = "")
        {
            AddRect(x, y, w, h, fillHex, borderHex, borderHex != null ? 1.25 : 0, rounded: true);
            AddText(x + 8, y + (h - 34) / 2.0, w - 16, 36, label, fontSize, textHex, bold: true, align: A.TextAlignmentTypeValues.Center);
            if (target != null)
                AddHyperlinkHotspot(x, y, w, h, target, tooltip);
        }

        private static long Px(double v) => (long)Math.Round(v * EmuPerPx);

        public void SetBackgroundColor(string hex)
        {
            var csd = _slide.CommonSlideData!;
            csd.Background = new Background(
                new BackgroundProperties(
                    new A.SolidFill(new A.RgbColorModelHex { Val = hex })));
        }

        public void AddStandardChrome(string kicker, string title, int pageNum, bool showBackToToc = true)
        {
            SetBackgroundColor(CanvasBg);
            AddRect(0, 0, 1920, 10, BrandCyan);
            AddRect(0, 1034, 1920, 46, BrandBlue);
            AddText(72, 1039, 860, 36, "浙江匠选科技有限公司｜专注自动化领域16年", 1900, "FFFFFF", false);
            AddText(1734, 1039, 114, 36, $"{pageNum:D2}", 2000, "FFFFFF", true, A.TextAlignmentTypeValues.Right);

            if (Brand.LogoBlue.Length > 0)
                AddImage(1490, 96, 354, 84, Brand.LogoBlue, ".png", cover: false);

            if (showBackToToc && _tocPart != null && !ReferenceEquals(_tocPart, _part))
                AddNavButton(1254, 110, 212, 54, "↩ 返回目录", _tocPart, InfoBg, BrandBlue, BrandBlue, 2050, "点击一键返回方案总目录");

            AddText(76, 98, 1140, 46, kicker, 3100, BrandBlue, false);
            AddText(76, 158, 1340, 74, title, 4300, BrandNavy, true);
            AddRect(76, 240, 134, 8, BrandCyan);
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
            AddText(textX, y - 34, dotX - textX - 18, 36, label, 2300, BrandBlue, true);
            AddRect(textX, y + 4, dotX - textX, 3, BrandBlue);
            AddPresetShape(dotX - 8, y - 4, 18, 18, A.ShapeTypeValues.Ellipse, BrandBlue);
        }

        public void AddCalloutRight(double dotX, double y, double endX, string label)
        {
            AddPresetShape(dotX - 8, y - 4, 18, 18, A.ShapeTypeValues.Ellipse, BrandBlue);
            AddRect(dotX, y + 4, endX - dotX, 3, BrandBlue);
            AddText(dotX + 24, y - 34, endX - dotX - 10, 36, label, 2300, BrandBlue, true, A.TextAlignmentTypeValues.Right);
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
            bool centerAll = false,
            A.TextAlignmentTypeValues[]? colAligns = null,
            bool compactMargin = false,
            bool minimalLines = false)
        {
            uint id = _nextId++;
            int cols = headers.Length;
            long rowH = Px(h / Math.Max(1, rows.Count + 1));

            var tbl = new A.Table(new A.TableProperties { FirstRow = true, BandRow = !minimalLines });
            var grid = new A.TableGrid();
            for (int c = 0; c < cols; c++)
                grid.Append(new A.GridColumn { Width = Px(w * colFracs[c]) });
            tbl.Append(grid);

            // 表头行
            var hdrRow = new A.TableRow { Height = rowH };
            for (int c = 0; c < cols; c++)
            {
                var align = colAligns != null && c < colAligns.Length
                    ? (colAligns[c] == A.TextAlignmentTypeValues.Left ? A.TextAlignmentTypeValues.Left : A.TextAlignmentTypeValues.Center)
                    : ((centerAll || c > 0) ? A.TextAlignmentTypeValues.Center : A.TextAlignmentTypeValues.Left);
                hdrRow.Append(BuildCell(headers[c], fontSizeHundredths, minimalLines ? BrandNavy : "FFFFFF", bold: true, fillHex: minimalLines ? BrandHeader : "143A6E", align: align, compactMargin, minimalLines: minimalLines, isHeader: true));
            }
            tbl.Append(hdrRow);

            // 数据行
            for (int r = 0; r < rows.Count; r++)
            {
                var spec = rows[r];
                string defaultBg = minimalLines ? CardWhite : ((r % 2 == 1) ? ZebraRow : CardWhite);
                var tr = new A.TableRow { Height = rowH };
                for (int c = 0; c < cols; c++)
                {
                    string val = c < spec.Cells.Length ? spec.Cells[c] : "";
                    var align = colAligns != null && c < colAligns.Length
                        ? colAligns[c]
                        : (centerAll ? A.TextAlignmentTypeValues.Center : (c == 0 ? A.TextAlignmentTypeValues.Left : A.TextAlignmentTypeValues.Right));

                    string cellFill = (spec.CellFills != null && c < spec.CellFills.Length && !string.IsNullOrEmpty(spec.CellFills[c]))
                        ? spec.CellFills[c]!
                        : defaultBg;

                    string colHex = (spec.CellColors != null && c < spec.CellColors.Length && !string.IsNullOrEmpty(spec.CellColors[c]))
                        ? spec.CellColors[c]!
                        : ((highlightLastCol && c == cols - 1 && !string.IsNullOrEmpty(spec.StatusColorHex))
                            ? spec.StatusColorHex!
                            : InkMain);

                    bool isBold = (spec.CellBolds != null && c < spec.CellBolds.Length && spec.CellBolds[c])
                        || (highlightLastCol && c == cols - 1 && !string.IsNullOrEmpty(spec.StatusColorHex));

                    tr.Append(BuildCell(val, fontSizeHundredths, colHex, bold: isBold, fillHex: cellFill, align: align, compactMargin, minimalLines: minimalLines, isHeader: false));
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

        private static A.TableCell BuildCell(string text, int fontSize, string textHex, bool bold, string fillHex, A.TextAlignmentTypeValues align, bool compact, bool minimalLines = false, bool isHeader = false)
        {
            int lrPad = compact ? 38100 : 88900;
            int tbPad = compact ? 25400 : 44450;
            var tcPr = minimalLines
                ? new A.TableCellProperties(
                    new A.LeftBorderLineProperties(new A.NoFill()),
                    new A.RightBorderLineProperties(new A.NoFill()),
                    new A.TopBorderLineProperties(new A.NoFill()),
                    new A.BottomBorderLineProperties(new A.SolidFill(new A.RgbColorModelHex { Val = isHeader ? BrandNavy : CardBorder })) { Width = isHeader ? 25400 : 12700 },
                    new A.SolidFill(new A.RgbColorModelHex { Val = fillHex }))
                {
                    Anchor = A.TextAnchoringTypeValues.Center,
                    LeftMargin = lrPad,
                    RightMargin = lrPad,
                    TopMargin = tbPad,
                    BottomMargin = tbPad
                }
                : new A.TableCellProperties(
                    new A.LeftBorderLineProperties(new A.SolidFill(new A.RgbColorModelHex { Val = "CFDCEB" })) { Width = 12700 },
                    new A.RightBorderLineProperties(new A.SolidFill(new A.RgbColorModelHex { Val = "CFDCEB" })) { Width = 12700 },
                    new A.TopBorderLineProperties(new A.SolidFill(new A.RgbColorModelHex { Val = "CFDCEB" })) { Width = 12700 },
                    new A.BottomBorderLineProperties(new A.SolidFill(new A.RgbColorModelHex { Val = "CFDCEB" })) { Width = 12700 },
                    new A.SolidFill(new A.RgbColorModelHex { Val = fillHex }))
                {
                    Anchor = A.TextAnchoringTypeValues.Center,
                    LeftMargin = lrPad,
                    RightMargin = lrPad,
                    TopMargin = tbPad,
                    BottomMargin = tbPad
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
