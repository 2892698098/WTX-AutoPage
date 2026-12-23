/* ==========================================================================
   InspectStudio v1.1 — 全屏画布优先 · 多测量面(正面/侧面) · 原地弹框绑定尺寸
   核心交互：
   1. 零左侧常驻表单，100% 全屏画布（无图纸 = 全屏单图标注；有图纸 = 全屏左右双屏对比）
   2. 多测量面/工位管理（正面 / 侧面 / 反面 / +新增面）：每面独立截图素材库、独立数据表、独立旋转与两点对齐，共享客户图纸
   3. 每标一个点（单图直接点；双屏选一：先左图再右图）→ 原地防遮挡弹出「绑定表格尺寸」浮窗（未绑置顶、回车秒绑、支持本面/全部面过滤、自定义项与边界状态）
   4. 点击已标圆点弹出紧凑编辑泡（改状态、补备注、换绑尺寸、删点）；支持拖拽微调
   5. 导出合并全部测量面的单文件离线横竖屏交互式 H5（点任意特征自动切换对应测量面截图 + 默认公差全景 SPC + 超差红点 + 角度 °）
   ========================================================================== */
(function () {
  "use strict";

  const FACE_PRESETS = ["正面", "侧面", "反面", "顶面", "底面"];
  const MODEL_SERIES = {
    sc: {
      id: "sc",
      label: "WTX-SC 闪测仪",
      fullLabel: "WTX-SC 一键式闪测仪系列",
      bento: [
        ["01", "双远心超低畸变光学", "内置四级消色差双远心镜组，消除透视畸变，工件厚度或放置位置微变不影响成像倍率与重复稳定性。"],
        ["02", "超白载物玻 + 准直平行背光", "高透光学载物玻璃搭配准直平行底光，可选配升降环形表面光与同轴光，轮廓边缘锐利无重影。"],
        ["03", "一键全尺寸秒级批量判定", "工件任意角度平放自动寻边定位，轻按 OPEN 键 1–3 秒同步输出全项公差判定与 SPC 统计曲线。"]
      ]
    },
    ec: {
      id: "ec",
      label: "WTX-EC 二次元",
      fullLabel: "JX-EC 高精度二次元影像测量仪系列（12款）",
      bento: [
        ["01", "高刚性大理石三轴 CNC 平台", "天然济南青花岗岩床身配 0.5 μm 精密光栅尺，覆盖 300×200 至 500×400 mm 三档行程，连续扫描精准定位。"],
        ["02", "标配 1× 远心定倍高精光学", "自动选型默认推荐 1× 远心定倍镜头（10）搭配 130 万像素相机（013）与 8 区程控环光；0.7–4.5× 变倍（0745）仅作展厅展示。"],
        ["03", "按需自动选配光谱共焦测高", "检测到高度、段差、台阶、盲孔深度或平面度等 Z 轴需求时，自动选配深视 SCI04020 光谱共焦传感器（4 mm 量程）。"]
      ]
    },
    spt: {
      id: "spt",
      label: "WTX-SPT 3D平台",
      fullLabel: "WTX-SPT 大理石精密 3D 测量平台系列",
      bento: [
        ["01", "花岗岩大理石精密基座", "高稳定性大理石床身铸就抗震温漂基准，最大载重达 15 kg，满足实验室与产线高频连续 3D 扫描。"],
        ["02", "微米级 3D 点云与深度成像", "基于高速激光三角与共焦传感原理，硬件内置 3D 算法，实时输出高帧率微米级点云、深度图与亮度图。"],
        ["03", "2D + 3D 联合形位公差评定", "覆盖 2D 不可测的共面度、翘曲度、盲孔深度与台阶段差，统一坐标系输出完整判定报表。"]
      ]
    }
  };

  const SC_SUBGROUPS = [
    { id: "std", label: "桌面标准 (4)" },
    { id: "g", label: "正光升降 G (4)" },
    { id: "lw_floor", label: "立卧 · 落地 (4)" }
  ];

  const EC_SUBGROUPS = [
    { id: "fixed_std", label: "一倍定倍 · 标准 (3)" },
    { id: "fixed_spec", label: "一倍定倍 + 光谱 (3)" },
    { id: "zoom_std", label: "变倍展示 · 标准 (3)" },
    { id: "zoom_spec", label: "变倍展示 + 光谱 (3)" }
  ];

  const MODEL_ALIASES = {
    "WTX-SC系列": "JX-SCC100X80-19X16",
    "WTX-SC19X16": "JX-SC19X16",
    "WTX-SC34X29": "JX-SC34X29",
    "WTX-SC100X80": "JX-SC100X80",
    "WTX-SC100-80": "JX-SC100X80",
    "WTX-SC190X127": "JX-SC190X127",
    "WTX-SC190-127": "JX-SC190X127",
    "WTX-SC186X186": "JX-SC186X186",
    "WTX-SC271X203": "JX-SC271X203",
    "WTX-SC271-203": "JX-SC271X203",
    "JX-EC3020": "JX-EC3020-013-10",
    "WTX-EC3020": "JX-EC3020-013-10",
    "WTX-EC2010": "JX-EC3020-013-10",
    "JX-EC4030": "JX-EC4030-013-10",
    "WTX-EC4030": "JX-EC4030-013-10",
    "JX-EC5040": "JX-EC5040-013-10",
    "WTX-EC5040": "JX-EC5040-013-10",
    "WTX-SPT": "JX-SPT400X500",
    "WTX-SPT50-40": "JX-SPT400X500",
    "WTX-SPT400": "JX-SPT400X500",
    "JX-PT300×500": "JX-PT300X500",
    "JX-PT800×600": "JX-PT800X600",
    "JX-SPT400×500": "JX-SPT400X500"
  };

  const MODELS_DB = {
    "JX-SCC100X80-19X16": {
      series: "sc",
      subGroup: "std",
      code: "JX-SCC100X80-19X16",
      heroCode: "JX-SCC100",
      short: "SCC100×80 双视野",
      has3d: true,
      slug3d: "jx-scc100x80-19x16",
      meshKey: "scc100",
      img: "hero-scc100.webp",
      title: "JX-SCC100X80-19X16 双视野一键式闪测仪",
      slogan: "100×80 + 19×16 mm 双视野一键闪测，两秒出数",
      badge: "双视野旗舰 · 3D 可交互",
      rangeShort: "100×80 / 19×16 mm",
      accShort: "±(3+L/100) / ±(1.5+L/100) μm",
      cycleShort: "≤ 2.5 s / 件",
      fitScene: "兼具大外形轮廓与微孔/R角的复合精密件",
      keynotes: [
        ["100×80", "mm", "大视野 + 19×16 高倍同轴双视野"],
        ["±1.5", "μm", "高倍视野精度 ±(1.5+L/100) μm"],
        ["2000万", "px", "双倍率远心镜头一键秒出数"]
      ],
      summary: "100×80 mm 大视野全轮廓快检与 19×16 mm 微米级高倍视野同轴双光路切换，搭配 2000 万像素相机与 120×120 mm 超白载物玻璃，兼顾大范围覆盖与 1.5 μm 局部精细测量。",
      specs: [
        ["双视野光学", "100×80 mm 大视野 / 19×16 mm 高倍精密视野"],
        ["测量精度", "±(3+L/100) μm（大视野）/ ±(1.5+L/100) μm（高倍）"],
        ["相机与镜头", "2000 万像素工业相机 · 双倍率远心镜头"],
        ["整机规格", "240 × 440 × 735 mm · 约 42 kg · 120×120 光学玻"],
        ["测量节拍", "≤ 2.5 s / 件（按 OPEN 一键全尺寸出报表）"],
        ["工装要求", "平面件免工装直接平放，特殊曲面按需简易定位"]
      ]
    },
    "JX-SC19X16": {
      series: "sc",
      subGroup: "std",
      code: "JX-SC19X16",
      heroCode: "JX-SC19X16",
      short: "SC19×16 超小视野",
      has3d: true,
      slug3d: "jx-sc19x16",
      meshKey: "sc19x16",
      img: "hero-sc19x16.webp",
      title: "JX-SC19X16 超小视野闪测仪",
      slogan: "19×16 mm 高倍显微视野，专攻微米级精密小件",
      badge: "超微视野 · 3D 可交互",
      rangeShort: "19 × 16 mm",
      accShort: "±(1.5+L/100) μm",
      cycleShort: "≤ 1.5 s / 件",
      fitScene: "微型电子端子、精密连接器、钟表与微型五金",
      keynotes: [
        ["19×16", "mm", "0.44× 高倍远心显微视野"],
        ["±1.5", "μm", "示值精度 ±(1.5+L/100) μm"],
        ["≤ 1.5", "s", "微型件秒级同屏批量全检"]
      ],
      summary: "专为微米级超精密小件打造，19×16 mm 超小视野配合 0.44× 高倍双远心镜头与 500 万像素工业相机，测量精度高达 ±(1.5+L/100) μm，边缘解析力锐利稳定。",
      specs: [
        ["测量视野", "19 × 16 mm（0.44× 高倍率低畸变双远心镜头）"],
        ["测量精度", "±(1.5+L/100) μm · 重复精度 ±0.5 ~ ±1 μm"],
        ["相机与光学", "500 万像素工业相机 · 120×120 mm 光学载物台"],
        ["整机规格", "240 × 440 × 685 mm · 约 38 kg"],
        ["适用特征", "微孔径、极小 R 角、端子针距、精密齿形轮廓"],
        ["工装要求", "免夹具直接平放，微小异形件可配简易防滚托盘"]
      ]
    },
    "JX-SC34X29": {
      series: "sc",
      subGroup: "std",
      code: "JX-SC34X29",
      heroCode: "JX-SC34X29",
      short: "SC34×29 小视野",
      has3d: true,
      slug3d: "jx-sc34x29",
      meshKey: "sc34x29",
      img: "hero-sc34x29.webp",
      title: "JX-SC34X29 小视野一键式闪测仪",
      slogan: "34×29 mm 黄金中小视野，0.24× 高精远心光路",
      badge: "精密小视野 · 3D 可交互",
      rangeShort: "34 × 29 mm",
      accShort: "±(2+L/100) μm",
      cycleShort: "≤ 1.8 s / 件",
      fitScene: "精密五金、连接器、微电机与小模数齿轮",
      keynotes: [
        ["34×29", "mm", "0.24× 黄金中小视野远心光路"],
        ["±2.0", "μm", "示值精度 ±(2+L/100) μm"],
        ["≤ 1.8", "s", "一键自动寻边全尺寸判定"]
      ],
      summary: "34×29 mm 黄金中小视野与 0.24× 双远心光学均衡搭配，±(2+L/100) μm 高精度全面覆盖精密五金、电子连接器、小模数齿轮与微电机零件快检。",
      specs: [
        ["测量视野", "34 × 29 mm（0.24× 高倍率双远心光学系统）"],
        ["测量精度", "±(2+L/100) μm · 重复精度 ±1 μm"],
        ["相机与台面", "500 万像素工业相机 · 120×120 mm 光学载物台"],
        ["整机规格", "240 × 440 × 685 mm · 约 38 kg"],
        ["适用特征", "小模数齿轮、精密冲压轮廓、陶瓷基片、微槽宽"],
        ["工装要求", "平面件免工装直放，支持同屏多件批量识别"]
      ]
    },
    "JX-SC100X80": {
      series: "sc",
      subGroup: "std",
      code: "JX-SC100X80",
      heroCode: "JX-SC100X80",
      short: "SC100×80 标准视野",
      has3d: true,
      slug3d: "jx-sc100x80",
      meshKey: "sc100x80",
      img: "hero-sc100x80.webp",
      title: "JX-SC100X80 标准大视野一键式闪测仪",
      slogan: "100×80 mm 通用黄金视野，2000万像素极速闪测",
      badge: "经典畅销 · 3D 可交互",
      rangeShort: "100 × 80 mm",
      accShort: "±(3+L/100) μm",
      cycleShort: "≤ 2.0 s / 件",
      fitScene: "通用五金件、端子、螺丝、冲压与注塑件批量检",
      keynotes: [
        ["100×80", "mm", "通用黄金大视野一次成像"],
        ["2000万", "px", "0.108× 低畸变双远心镜头"],
        ["≤ 2.0", "s", "一键秒测上百尺寸自动判定"]
      ],
      summary: "主力标准 100×80 mm 大视野畅销机型，2000 万像素高分辨率工业相机配合 0.108× 双远心镜头与平行背光，一键秒测上百个尺寸，精度达 ±(3+L/100) μm。",
      specs: [
        ["测量视野", "100 × 80 mm（0.108× 双远心镜头 + 2000 万相机）"],
        ["测量精度", "±(3+L/100) μm · 重复精度 ±1 ~ ±2 μm"],
        ["测量节拍", "≤ 2.0 s / 件（支持上百个尺寸同屏并发测量）"],
        ["整机规格", "240 × 440 × 685 mm · 约 40 kg · 120×120 光学台"],
        ["适用特征", "常规五金冲压件、螺钉螺母、齿轮、注塑结构件"],
        ["工装要求", "工件任意角度平放即可触发，无需精确定位治具"]
      ]
    },
    "JX-SCC100X80-19X16G": {
      series: "sc",
      subGroup: "g",
      code: "JX-SCC100X80-19X16G",
      heroCode: "JX-SCC100G",
      short: "SCC100G 双视野升降",
      has3d: true,
      slug3d: "jx-scc100x80-19x16g",
      meshKey: "scc100g",
      img: "hero-scc100g.webp",
      title: "JX-SCC100X80-19X16G 双视野正光自动升降闪测仪",
      slogan: "双视野同轴光路 + 40mm 程控正光升降，桌面顶配旗舰",
      badge: "双视野 + 正光升降 · 3D 可交互",
      rangeShort: "100×80 / 19×16 mm",
      accShort: "±(3+L/100) / ±(1.5+L/100) μm",
      cycleShort: "≤ 2.5 s / 件",
      fitScene: "高落差台阶件、深孔倒角、反光复杂复合精密件",
      keynotes: [
        ["100×80", "mm", "双视野同轴光路 + 19×16 高倍"],
        ["40", "mm", "0–40 mm 程控正光自动升降"],
        ["±1.5", "μm", "高倍精密视野微米级精度"]
      ],
      summary: "桌面旗舰顶配机型：同轴双视野（100×80 + 19×16 mm）叠加 0–40 mm 电动正光自动升降模组，针对多台阶高落差工件自动匹配最佳表面光入射角度，抑制反光阴影。",
      specs: [
        ["双视野光学", "100×80 mm 大视野 / 19×16 mm 高倍精密视野"],
        ["正光升降", "0–40 mm 程控电动升降环形表面光（多角度消影）"],
        ["测量精度", "±(3+L/100) μm（大视野）/ ±(1.5+L/100) μm（高倍）"],
        ["相机与台面", "2000 万像素 · 双倍率远心镜头 · 120×120 光学玻"],
        ["整机规格", "275 × 440 × 725 mm · 约 48 kg"],
        ["适用特征", "多台阶冲压件、深孔倒角、高反光金属复杂结构件"]
      ]
    },
    "JX-SC19X16G": {
      series: "sc",
      subGroup: "g",
      code: "JX-SC19X16G",
      heroCode: "JX-SC19X16G",
      short: "SC19×16G 正光升降",
      has3d: true,
      slug3d: "jx-sc19x16g",
      meshKey: "sc19x16g",
      img: "hero-sc19x16g.webp",
      title: "JX-SC19X16G 超小视野正光自动升降闪测仪",
      slogan: "19×16 mm 微视野 + 40mm 升降正光，攻克微台阶倒角",
      badge: "正光升降 G系列 · 3D 可交互",
      rangeShort: "19 × 16 mm",
      accShort: "±(1.5+L/100) μm",
      cycleShort: "≤ 1.8 s / 件",
      fitScene: "微小阶梯件、深孔倒角、高反光微型电子精密件",
      keynotes: [
        ["19×16", "mm", "0.44× 超小视野高倍远心"],
        ["40", "mm", "程控正光自动升降模组"],
        ["±1.5", "μm", "示值精度 ±(1.5+L/100) μm"]
      ],
      summary: "集成 40 mm 程控正光自动升降模组与 0.44× 高倍双远心镜头，针对微小阶梯件、盲孔槽口与倒角自动调节表面光入射倾角，测量精度高达 ±(1.5+L/100) μm。",
      specs: [
        ["测量视野", "19 × 16 mm（0.44× 高倍双远心镜头）"],
        ["正光升降", "0–40 mm 程控电动升降环形光，消除微台阶阴影"],
        ["测量精度", "±(1.5+L/100) μm · 重复精度 ±0.5 ~ ±1 μm"],
        ["相机与台面", "500 万像素工业相机 · 120×120 mm 光学玻"],
        ["整机规格", "275 × 440 × 725 mm · 约 44 kg"],
        ["适用特征", "微小阶梯件、微型端子、精密孔口倒角与盲槽特征"]
      ]
    },
    "JX-SC34X29G": {
      series: "sc",
      subGroup: "g",
      code: "JX-SC34X29G",
      heroCode: "JX-SC34X29G",
      short: "SC34×29G 正光升降",
      has3d: true,
      slug3d: "jx-sc34x29g",
      meshKey: "sc34x29g",
      img: "hero-sc34x29g.webp",
      title: "JX-SC34X29G 小视野正光自动升降闪测仪",
      slogan: "34×29 mm 精密视野 + 40mm 升降环光，抑制金属反光",
      badge: "正光升降 G系列 · 3D 可交互",
      rangeShort: "34 × 29 mm",
      accShort: "±(2+L/100) μm",
      cycleShort: "≤ 2.0 s / 件",
      fitScene: "金属反光小件、精密齿轮、台阶冲压与机加零件",
      keynotes: [
        ["34×29", "mm", "0.24× 高精度远心视野"],
        ["40", "mm", "电动正光升降抑制反光过曝"],
        ["±2.0", "μm", "示值精度 ±(2+L/100) μm"]
      ],
      summary: "34×29 mm 高精度视野搭配 40 mm 电动升降环形表面光，自动匹配不同高度工件最佳表面照明倾角，有效抑制亮面金属反光过曝，精准抓取表面弱边缘。",
      specs: [
        ["测量视野", "34 × 29 mm（0.24× 双远心光学系统）"],
        ["正光升降", "0–40 mm 程控电动升降环形表面光 + 平行底光"],
        ["测量精度", "±(2+L/100) μm · 重复精度 ±1 μm"],
        ["相机与台面", "500 万像素工业相机 · 120×120 mm 光学台"],
        ["整机规格", "275 × 440 × 725 mm · 约 44 kg"],
        ["适用特征", "亮面金属冲压件、台阶齿轮、表面刻槽与倒角特征"]
      ]
    },
    "JX-SC100X80G": {
      series: "sc",
      subGroup: "g",
      code: "JX-SC100X80G",
      heroCode: "JX-SC100X80G",
      short: "SC100×80G 正光升降",
      has3d: true,
      slug3d: "jx-sc100x80g",
      meshKey: "sc100x80g",
      img: "hero-sc100x80g.webp",
      title: "JX-SC100X80G 一键式正光自动升降闪测仪",
      slogan: "100×80 mm 2000万主力升级 40mm 正光升降，多台阶通吃",
      badge: "正光升降 G系列 · 3D 可交互",
      rangeShort: "100 × 80 mm",
      accShort: "±(3+L/100) μm",
      cycleShort: "≤ 2.2 s / 件",
      fitScene: "多台阶高落差冲压件、机加壳体、表面特征丰富五金件",
      keynotes: [
        ["100×80", "mm", "2000 万像素主力通用大视野"],
        ["40", "mm", "0–40 mm 程控正光自动升降"],
        ["±3.0", "μm", "示值精度 ±(3+L/100) μm"]
      ],
      summary: "100×80 mm 2000 万像素主力机型全面升级 0–40 mm 电动正光自动升降模组，一键按程序自动切换不同高度与照明角度，适配多台阶高落差冲压件与机加工件。",
      specs: [
        ["测量视野", "100 × 80 mm（0.108× 双远心镜头 + 2000 万相机）"],
        ["正光升降", "0–40 mm 程控电动升降环形表面光"],
        ["测量精度", "±(3+L/100) μm · 重复精度 ±1 ~ ±2 μm"],
        ["整机规格", "275 × 440 × 725 mm · 约 46 kg · 120×120 光学台"],
        ["测量节拍", "≤ 2.2 s / 件（正光高度随检测程序自动联动）"],
        ["适用特征", "多台阶冲压/机加工件、压铸结构件、反光表面槽孔"]
      ]
    },
    "JX-LW100X80": {
      series: "sc",
      subGroup: "lw_floor",
      code: "JX-LW100X80",
      heroCode: "JX-LW100X80",
      short: "LW100×80 立卧一体",
      has3d: true,
      slug3d: "jx-lw100x80",
      meshKey: "lw100",
      img: "hero-lw100x80.webp",
      title: "JX-LW100X80 立卧一体闪测仪",
      slogan: "立式测平面 · 卧式 90° 翻转测轴类销钉，一机两用",
      badge: "立卧 90° 翻转 · 3D 可交互",
      rangeShort: "100 × 80 mm (立/卧双态)",
      accShort: "±(3+L/100) μm",
      cycleShort: "≤ 2.2 s / 件",
      fitScene: "精密台阶轴、销钉、紧固件螺杆与常规平面五金件",
      keynotes: [
        ["90°", "立/卧", "底面+背面双基准防震支脚"],
        ["100×80", "mm", "2000 万像素 0.108× 双远心"],
        ["±3.0", "μm", "轴类外轮廓 ±(3+L/100) μm"]
      ],
      summary: "独创底面+背面双基准防震支脚设计，支持立式常规平面闪测与 90° 卧式翻转轴类/销钉/台阶轴/紧固件外轮廓精准测量，一机覆盖两类工况，性价比极高。",
      specs: [
        ["立卧双态", "支持立式平面检测 + 90° 卧式翻转轴类外轮廓测量"],
        ["测量视野", "100 × 80 mm（2000 万像素 · 0.108× 双远心镜头）"],
        ["测量精度", "±(3+L/100) μm · 重复精度 ±1 ~ ±2 μm"],
        ["整机规格", "890 × 300 × 377.5 mm · 65 kg · 120×120 光学玻"],
        ["适用特征", "台阶轴、销钉、螺钉螺纹外径、轴肩长度与平面件"],
        ["工装要求", "卧式配 V 型定位槽或顶尖支架，立式免工装平放"]
      ]
    },
    "JX-SC190X127": {
      series: "sc",
      subGroup: "lw_floor",
      code: "JX-SC190X127",
      heroCode: "JX-SC190X127",
      short: "SC190×127 落地大视野",
      has3d: true,
      slug3d: "jx-sc190x127",
      meshKey: "sc190",
      img: "hero-sc190x127.webp",
      title: "JX-SC190X127 落地大视野闪测仪",
      slogan: "190×127 mm 宽幅全景 + 济南青花岗岩基台，免拼接出数",
      badge: "落地花岗岩 · 3D 可交互",
      rangeShort: "190 × 127 mm",
      accShort: "±(5+L/100) μm",
      cycleShort: "≤ 2.5 s / 件",
      fitScene: "中大型冲压板件、汽车接插件、整盘多件同屏批量测",
      keynotes: [
        ["190×127", "mm", "宽幅全景双远心免拼接"],
        ["60", "mm", "Ø366 程控正光自动升降"],
        ["345", "kg", "济南青花岗岩重型落地基台"]
      ],
      summary: "落地式济南青花岗岩重型基台配 190×127 mm 大视野双远心镜头与 60 mm 可升降大环光，机身自带悬臂工业显示器，中大型零件无需拼接一次成像出数。",
      specs: [
        ["测量视野", "190 × 127 mm（2000 万像素 · 0.069× 双远心）"],
        ["测量精度", "±(5+L/100) μm · 重复精度 ±2 ~ ±3 μm"],
        ["光学台面", "230 × 230 mm 大尺寸高透玻璃 + 60 mm 升降大环光"],
        ["整机规格", "750 × 750 × 1960 mm · 345 kg（济南青花岗岩）"],
        ["机身集成", "落地一体化机柜 + 悬臂旋转工业显示器"],
        ["适用特征", "中大型冲压板件、汽车接插件、联排多件整盘闪测"]
      ]
    },
    "JX-SC186X186": {
      series: "sc",
      subGroup: "lw_floor",
      code: "JX-SC186X186",
      heroCode: "JX-SC186X186",
      short: "SC186×186 方形大视野",
      has3d: true,
      slug3d: "jx-sc186x186",
      meshKey: "sc186",
      img: "hero-sc186x186.webp",
      title: "JX-SC186X186 1:1 方形大视野落地闪测仪",
      slogan: "2500万像素 1:1 方形 186×186 mm 视野，专攻圆形法兰盘件",
      badge: "2500万 1:1 方形 · 3D 可交互",
      rangeShort: "186 × 186 mm",
      accShort: "±(6+L/100) μm",
      cycleShort: "≤ 2.6 s / 件",
      fitScene: "大型圆形法兰、电机端盖、异形盘类与方形结构件",
      keynotes: [
        ["186×186", "mm", "1:1 等比例正方形超大视场"],
        ["2500万", "px", "高像素 1:1 靶面 + 0.069× 远心"],
        ["345", "kg", "济南青花岗岩 + 60mm 升降环光"]
      ],
      summary: "2500 万像素 1:1 正方形 186×186 mm 超大视野，比常规矩形视场更契合大直径圆形法兰、电机端盖与盘类零件，搭配济南青花岗岩基台与 60 mm 升降环光。",
      specs: [
        ["测量视野", "186 × 186 mm 1:1 方形视场（2500 万 · 0.069×）"],
        ["测量精度", "±(6+L/100) μm · 重复精度 ±2.5 ~ ±3 μm"],
        ["光学台面", "230 × 230 mm 超白光学玻 + 60 mm 电动升降环光"],
        ["整机规格", "750 × 800 × 2128 mm · 345 kg（济南青花岗岩）"],
        ["机身集成", "重型花岗岩落地机柜 + 悬臂工业显示器"],
        ["适用特征", "大型圆形法兰盘、电机端盖、刹车盘/离合器片等盘件"]
      ]
    },
    "JX-SC271X203": {
      series: "sc",
      subGroup: "lw_floor",
      code: "JX-SC271X203",
      heroCode: "JX-SC271X203",
      short: "SC271×203 6500万旗舰",
      has3d: true,
      slug3d: "jx-sc271x203",
      meshKey: "sc271",
      img: "hero-sc271x203.webp",
      title: "JX-SC271X203 超大视野 6500万像素旗舰闪测仪",
      slogan: "271×203 mm 全系最大单次视场，6500万像素全景闪测",
      badge: "6500万超大视野旗舰 · 3D 可交互",
      rangeShort: "271 × 203 mm",
      accShort: "±(8+L/100) μm",
      cycleShort: "≤ 3.0 s / 件",
      fitScene: "大型钣金件、大尺寸法兰、阀板、大模组与整盘工装",
      keynotes: [
        ["271×203", "mm", "全系最大 320×320 载物巨幅视野"],
        ["6500万", "px", "超高像素工业相机 · 0.11× 远心"],
        ["595", "kg", "重型济南青花岗岩抗震基台"]
      ],
      summary: "全系最大视野旗舰机型！搭载 6500 万像素超高分辨率工业相机、271×203 mm 巨幅单次视场、320×320 mm 宽大玻璃台与 595 kg 济南青花岗岩重型基台，大件整幅秒测。",
      specs: [
        ["测量视野", "271 × 203 mm（6500 万像素 · 0.11× 大口径双远心）"],
        ["测量精度", "±(8+L/100) μm · 重复精度 ±3 μm"],
        ["光学台面", "320 × 320 mm 超白载物玻璃 + 60 mm 电动升降环光"],
        ["整机规格", "850 × 850 × 1985 mm · 595 kg（济南青花岗岩）"],
        ["测量节拍", "≤ 3.0 s / 件（大尺寸零件整件同步捕捉判定）"],
        ["适用特征", "大型钣金冲压件、大尺寸法兰、空压机阀板与大模组"]
      ]
    },
    ...(() => {
      const bases = [
        { travel: "3020", rangeShort: "300 × 200 × 200 mm", xy: "300×200", weight: "415 kg", dims: "960 × 640 × 1600 mm", glass: "260×360", cycle: "15–45 s / 件", fit: "精密五金、中小模具、密封垫片与轴类尺寸扫描", slug: "jx-ec3020", mesh: "ec3020", img: "hero-ec3020.webp" },
        { travel: "4030", rangeShort: "400 × 300 × 200 mm", xy: "400×300", weight: "470 kg", dims: "1060 × 740 × 1615 mm", glass: "360×460", cycle: "25–60 s / 件", fit: "新能源电池盖板、消费电子中框与中大 PCB 巡检", slug: "jx-ec4030", mesh: "ec4030", img: "hero-ec4030.webp" },
        { travel: "5040", rangeShort: "500 × 400 × 200 mm", xy: "500×400", weight: "560 kg", dims: "1160 × 860 × 1615 mm", glass: "460×560", cycle: "30–75 s / 件", fit: "大型新能源结构件、压铸/机加件与多工装阵列全检", slug: "jx-ec5040", mesh: "ec5040", img: "hero-ec5040.webp" }
      ];
      const variants = [
        { lens: "1x", lensCode: "10", lensLabel: "1× 远心定倍", confocal: false, suffix: "", subGroup: "fixed_std", displayOnly: false },
        { lens: "1x", lensCode: "10", lensLabel: "1× 远心定倍", confocal: true, suffix: "-G", subGroup: "fixed_spec", displayOnly: false },
        { lens: "zoom", lensCode: "0745", lensLabel: "0.7–4.5× 变倍", confocal: false, suffix: "", subGroup: "zoom_std", displayOnly: true },
        { lens: "zoom", lensCode: "0745", lensLabel: "0.7–4.5× 变倍", confocal: true, suffix: "-G", subGroup: "zoom_spec", displayOnly: true }
      ];
      const out = {};
      for (const v of variants) {
        for (const b of bases) {
          const code = `JX-EC${b.travel}-013-${v.lensCode}${v.suffix}`;
          const specTag = v.confocal ? " + 光谱共焦" : "";
          const dispTag = v.displayOnly ? " · 仅展示" : "";
          const lensDesc = v.lens === "1x" ? "1× 远心定倍镜头（默认主推）" : "0.7–4.5× 电动变倍镜头（仅展厅展示，不参与自动选型）";
          const confDesc = v.confocal ? "已标配深视 SCI04020 光谱共焦测高（量程 4 mm，高度/段差/平面度）" : "不含光谱共焦（若检测到 Z 轴高度/段差项将自动选配 -G）";
          out[code] = {
            series: "ec",
            subGroup: v.subGroup,
            ecTravel: b.travel,
            ecLens: v.lens,
            ecConfocal: v.confocal,
            displayOnly: v.displayOnly,
            code,
            heroCode: `EC${b.travel}-${v.lensCode}${v.suffix}`,
            short: `EC${b.travel} ${v.lens === "1x" ? "一倍" : "变倍"}${v.confocal ? "+光谱" : ""}${v.displayOnly ? "(展)" : ""}`,
            has3d: true,
            slug3d: b.slug,
            meshKey: b.mesh,
            img: b.img,
            title: `${code} 二次元影像测量仪（${v.lensLabel}${specTag}）`,
            slogan: `${b.xy}×200 mm · 013(130万相机) · ${v.lensLabel}${specTag}${dispTag}`,
            badge: `${v.displayOnly ? "展厅展示 · " : (v.confocal ? "含光谱共焦 · " : "主力定倍 · ")}3D 可交互`,
            rangeShort: b.rangeShort,
            accShort: "(3 + L/200) μm",
            cycleShort: b.cycle,
            fitScene: `${b.fit}${v.confocal ? "（含高度/段差测高）" : ""}`,
            keynotes: [
              [b.xy, "mm", "济南青花岗岩全闭环 CNC 行程"],
              ["0.5", "μm", "光栅尺分辨力 · (3+L/200) μm"],
              [v.confocal ? "SCI04020" : v.lensLabel.split(" ")[0], v.confocal ? "4mm" : "光学", v.confocal ? "深视光谱共焦测高已选配" : (v.displayOnly ? "变倍镜头（仅展示）" : "1× 远心定倍（默认推荐）")]
            ],
            summary: `命名规则：JX-EC${b.travel}(行程)-013(130万像素工业相机)-${v.lensCode}(${v.lensLabel})${v.confocal ? "-G(加配深视SCI04020光谱共焦)" : ""}。${b.weight} 济南青花岗岩基台与 ${b.glass} mm 光学玻璃台，配 0.5 μm 光栅尺及 8 路分区程控环光；按实测值与图纸公差误差直接对照判定。`,
            specs: [
              ["型号释义", `${b.travel} 行程 / 013(130万像素) / ${v.lensCode}(${v.lensLabel})${v.confocal ? " / -G(光谱)" : ""}`],
              ["XYZ 行程", `${b.rangeShort}（三轴全闭环 CNC 连续扫描）`],
              ["光学镜头", `${lensDesc} · 8 路分区程控环光`],
              ["光谱共焦", confDesc],
              ["示值精度", "(3 + L/200) μm · 0.5 μm 光栅尺（按真值/误差对照评估）"],
              ["整机规格", `${b.dims} · ${b.weight} · ${b.glass} 玻璃台`]
            ]
          };
        }
      }
      return out;
    })(),
    "JX-PT300X500": {
      series: "spt",
      code: "JX-PT300×500",
      short: "PT300×500 桌面3D平台",
      has3d: true,
      slug3d: "jx-pt300x500",
      meshKey: "pt300",
      img: "hero-pt300x500.webp",
      title: "JX-PT300×500 精密 3D 线扫运动平台",
      slogan: "紧凑桌面式花岗岩基座 + 高速激光轮廓仪，微米级 3D 点云",
      badge: "桌面 3D 线扫 · 3D 可交互",
      rangeShort: "300 × 500 mm",
      accShort: "Z 轴 ≤ 1 μm",
      cycleShort: "5–15 s / 件",
      fitScene: "IC/QFN 共面度、盲孔深度、台阶段差与平面度",
      keynotes: [
        ["300×500", "mm", "精密直线模组有效扫描行程"],
        ["≤ 1", "μm", "高速激光三角 Z 轴微米级重复性"],
        ["15", "kg", "高刚性花岗岩台面最大载重"]
      ],
      summary: "高刚性铸铝/花岗岩精密桌面式 3D 线扫平台，搭载高速激光三角轮廓仪与 300 mm 行程直线模组，实时输出微米级点云、深度图与亮度图，补齐 2D 光学不可测的段差、平面度与盲孔深。",
      specs: [
        ["扫描行程", "300 × 500 mm（高精度直线模组）"],
        ["Z 轴重复性", "Z 轴 ≤ 1 μm（高速激光三角模式）"],
        ["机械基座", "精密花岗岩平台 + 铝型材防震机架 · 载重 15 kg"],
        ["整机规格", "810 × 570 × 620 mm · 实时点云 / 深度 / 亮度"],
        ["适用特征", "平面度、共面度、台阶段差、盲孔深度、翘曲度"],
        ["典型行业", "IC/QFN 封装、精密五金高度、3C 中框与模组检测"]
      ]
    },
    "JX-PT800X600": {
      series: "spt",
      code: "JX-PT800×600",
      short: "PT800×600 大行程3D平台",
      has3d: true,
      slug3d: "jx-pt800x600",
      meshKey: "pt800",
      img: "hero-pt800x600.webp",
      title: "JX-PT800×600 大行程 3D 线扫运动平台",
      slogan: "800×600 mm 大行程高速连续轮廓拼接，覆盖大型板面",
      badge: "大行程 3D 线扫 · 3D 可交互",
      rangeShort: "800 × 600 mm",
      accShort: "Z 轴 ≤ 1 μm",
      cycleShort: "8–22 s / 件",
      fitScene: "PCBA 翘曲度、大型散热器/电池托盘平面度全检",
      keynotes: [
        ["800×600", "mm", "大行程精密伺服平台扫描范围"],
        ["≤ 1", "μm", "Z 轴微米级连续轮廓拼接"],
        ["25", "kg", "重载花岗岩抗震稳定基座"]
      ],
      summary: "面向大型板面、散热器与电池托盘的大行程精密 3D 线扫检测平台，有效覆盖 800×600 mm 工件区域，支持高速连续轮廓拼接、翘曲度与共面度评定。",
      specs: [
        ["扫描行程", "800 × 600 mm（重载伺服直线模组）"],
        ["Z 轴重复性", "Z 轴 ≤ 1 μm（连续高速轮廓拼接）"],
        ["平台载重", "最大载重 25 kg · 精密花岗岩抗震床身"],
        ["整机规格", "1310 × 740 × 680 mm · 实时点云 / 深度 / 亮度"],
        ["适用特征", "PCB/PCBA 翘曲度、电池顶盖/散热器平面度、大件段差"],
        ["集成能力", "支持自动上下料对接、MES 数据追溯与 SPC 分析"]
      ]
    },
    "JX-SPT400X500": {
      series: "spt",
      code: "JX-SPT400×500",
      short: "SPT400×500 落地3D平台",
      has3d: true,
      slug3d: "jx-spt400x500",
      meshKey: "spt400",
      img: "hero-spt400x500.webp",
      title: "JX-SPT400×500 落地大理石 3D 测量平台",
      slogan: "济南青花岗岩龙门 + 防震机柜 + 侧置显示器，旗舰 3D 平台",
      badge: "落地大理石 3D · 3D 可交互",
      rangeShort: "400 × 500 mm",
      accShort: "Z 轴 ≤ 0.8 μm",
      cycleShort: "6–20 s / 件",
      fitScene: "高精共面度、盲孔深、台阶段差与产线实验室全检",
      keynotes: [
        ["400×500", "mm", "济南青花岗岩龙门全闭环行程"],
        ["≤ 0.8", "μm", "旗舰级 Z 轴重复精度与低噪点云"],
        ["15", "kg", "防震落地机柜一体化集成"]
      ],
      summary: "天然济南青花岗岩大理石龙门与防震落地机柜一体化设计，集成侧置工控显示器与高速 3D 激光线扫传感系统，专攻高精度共面度、盲孔深与台阶段差。",
      specs: [
        ["扫描行程", "400 × 500 mm（双防尘风琴罩精密模组）"],
        ["Z 轴重复性", "Z 轴 ≤ 0.8 μm（天然花岗岩抗震龙门）"],
        ["机械结构", "济南青花岗岩基台 + 防震机柜 + 侧置显示器"],
        ["整机规格", "820 × 1500 × 1685 mm · 最大载重 15 kg"],
        ["适用特征", "精密共面度、盲孔深度、台阶段差、复合翘曲度"],
        ["集成能力", "支持 MES 追溯、SPC 分析与实验室一键报表导出"]
      ]
    }
  };

  function resolveModelKey(k) {
    if (k && MODELS_DB[k]) return k;
    if (k && MODEL_ALIASES[k] && MODELS_DB[MODEL_ALIASES[k]]) return MODEL_ALIASES[k];
    return "JX-SCC100X80-19X16";
  }

  function isEcModel(k) {
    return (MODELS_DB[resolveModelKey(k)]?.series || "sc") === "ec";
  }

  // 二次元 12 款智能自动选型（默认 1× 定倍 10，变倍 0745 仅展厅展示，测高/段差自动选配光谱 -G）
  function recommendEcModel({ views = [], jx = null, items = null, spanOverrideMm = null } = {}) {
    let wSpan = 0, hSpan = 0;
    const allViews = Array.isArray(views) ? views : [];
    const jxList = jx ? [jx] : allViews.map(v => v?.jx).filter(Boolean);
    for (const j of jxList) {
      const ws = j?.meta?.worldSpanMm;
      if (ws && Number.isFinite(ws.w) && Number.isFinite(ws.h)) {
        wSpan = Math.max(wSpan, ws.w);
        hSpan = Math.max(hSpan, ws.h);
      }
    }
    if (spanOverrideMm && Number.isFinite(spanOverrideMm.w) && Number.isFinite(spanOverrideMm.h)) {
      wSpan = Math.max(wSpan, spanOverrideMm.w);
      hSpan = Math.max(hSpan, spanOverrideMm.h);
    }
    const allItems = Array.isArray(items) ? items : allViews.flatMap(v => v?.items || []);
    if (wSpan <= 0 && hSpan <= 0) {
      let maxMm = 0;
      for (const it of allItems) {
        if ((it.unit || detectUnit(it.name)) !== "mm") continue;
        const cand = Math.max(Math.abs(Number(it.nom) || 0), Math.abs(Number(it.actual) || 0));
        if (cand < 1200 && cand > maxMm) maxMm = cand;
      }
      wSpan = maxMm;
      hSpan = maxMm * 0.72;
    }
    const maxSpan = Math.max(wSpan, hSpan);
    const minSpan = Math.min(wSpan, hSpan);
    let travel = "3020";
    if (maxSpan > 380 || minSpan > 280) travel = "5040";
    else if (maxSpan > 280 || minSpan > 180) travel = "4030";

    const heightRe = /高度|段差|台阶|深度|盲孔|平面度|共面|翘曲|轮廓度|Z\s*距|Z\s*轴|共焦|Height|Depth|Step|Flatness|Coplanar|Warpage/i;
    const heightItems = allItems.filter(it => {
      if (heightRe.test(String(it.name || ""))) return true;
      if (heightRe.test(String(it.note || ""))) return true;
      if (it.status === "UNMEAS" && /Z|高度|3D|共焦|深度|段差/i.test(String(it.note || ""))) return true;
      return false;
    });
    const needsConfocal = heightItems.length > 0;
    const code = `JX-EC${travel}-013-10${needsConfocal ? "-G" : ""}`;
    const spanTxt = (wSpan > 0 || hSpan > 0) ? `包络约 ${Math.round(maxSpan)}×${Math.round(minSpan)} mm` : "常规中小尺寸";
    const confTxt = needsConfocal
      ? `检测到 ${heightItems.length} 项高度/段差/深度特征（${heightItems.slice(0, 2).map(x => x.name).join("、")}），自动加配深视 SCI04020 光谱共焦（-G）`
      : "未检测到 Z 轴高度/段差特征，不加配光谱共焦";
    return {
      code,
      travel,
      lens: "1x",
      confocal: needsConfocal,
      spanMm: { w: +maxSpan.toFixed(1), h: +minSpan.toFixed(1) },
      reason: `${spanTxt} → ${travel} 行程 · 默认 1× 远心定倍（10，变倍仅展示） · ${confTxt}`
    };
  }

  function detectTolMismatch(it) {
    if (!it || it.actual == null || it.nom == null) return "";
    const act = Number(it.actual), nom = Number(it.nom);
    if (!Number.isFinite(act) || !Number.isFinite(nom)) return "";
    const diff = Math.abs(act - nom);
    const band = Math.max(0.01, (Number(it.up) || 0.05) - (Number(it.low) || -0.05));
    if (nom !== 0 && diff > Math.max(2.0, Math.abs(nom) * 0.25) && diff > 5 * band) {
      return `疑似标称/实测错配（标称 ${nom.toFixed(4)} vs 实测 ${act.toFixed(4)}，偏差 ${(act - nom >= 0 ? "+" : "")}${(act - nom).toFixed(4)}）`;
    }
    return "";
  }

  const STATUS_META = {
    OK: { label: "OK", text: "合格", color: "#059669", cls: "badge-ok" },
    NG: { label: "NG", text: "超差", color: "#dc2626", cls: "badge-ng" },
    RISK: { label: "风险/偶超", text: "单次超差或正光风险", color: "#b45309", cls: "badge-warn" },
    UNMEAS: { label: "2D不可测", text: "2D不可测(需3D/工装)", color: "#475569", cls: "badge-blue" },
    PENDING: { label: "待实测", text: "待实测", color: "#2563eb", cls: "badge-blue" }
  };

  const bridge = window.chrome && window.chrome.webview;
  let reqSeq = 0;
  const pendingReq = {};
  let toastTimer = null, previewTimer = null, saveTimer = null, dragState = null;

  function createView(name, id) {
    return {
      id: id || ("v" + (++cs.seq) + "_" + Math.random().toString(36).slice(2, 5)),
      name: name || "正面",
      shots: [],            // [{ id, src, name, w, h }]
      activeShotId: "",
      right: { src: "", name: "", w: 0, h: 0, tx: 0, ty: 0, scale: 1, rot: 0, flipX: false },
      leftCam: null,        // 记住切回本面时客户图纸的缩放偏移 { tx, ty, scale }
      align: null,          // 本面独立两点自动对齐参数
      tableName: "",
      rawTableText: "",
      maxTrials: 0,
      items: [],            // 本面检测项清单
      smartZeroIds: [],
      jx: null,             // 本面闪测仪 .jx 矢量程序 { name, refW, refH, mmPerPx, showLayer, showLabels, elements: [...] }
      samplePhoto: "",      // 本面样品实物照片（实验室检测方案选填）
      samplePhotoName: ""   // 本面样品实物照文件名
    };
  }

  const cs = {
    seq: 0,
    projectId: "",
    title: "未命名检测报告",
    edStep: 1,                // 1: 放素材 | 2: 标点校对 | 3: 导出交付
    subTab: "stage",          // "stage" | "preview" (向后兼容)
    interactMode: "pin",      // "pin" | "pan"
    pinTool: "point",         // "point" | "line"
    previewDevice: "desktop",
    labPrevSlide: 0,          // Step 3 实验室方案实时预看页索引 (0..3)
    drawerOpen: true,         // Step 2 右侧大字清单默认展开，支持一键折叠
    drawerScope: "cur",       // "cur" | "all"
    drawerSortUnbound: true,  // 待标点项自动置顶
    drawerTableOpen: false,   // Step 2 已有数据时默认收起粘贴框，释放清单可视高度
    aiDrawerOpen: false,
    meta: {
      customer: "", sample: "", model: "JX-SCC100X80-19X16", engineer: "",
      cycle: "2.4 s / 件", fixture: "免定制工装，直接平放载物玻璃",
      batchCode: "", date: new Date().toISOString().slice(0, 10),
      uiStyle: "minimal", embed3d: true,
      labTitle: "", labReq: "", labSensor: "", labNote: "", labIncludeAppendix: true
    },
    // 全项目共享客户图纸（可为空）
    left: { src: "", name: "", diskPath: "", w: 0, h: 0, pdfPages: 1, pdfPage: 0, _pdfB64: "", tx: 0, ty: 0, scale: 1, rot: 0, flipX: false },
    views: [],
    activeViewId: "",
    syncView: true,
    onionOpacity: 0,
    activeItemId: null,
    hoverItemId: null,
    selectedJxId: null,
    hoverJxId: null,
    // 原地标点待绑定状态（单图直接落右图；双屏选一：先落 leftPin，再落 rightPin 后弹绑定框）
    pendingPin: null,         // { leftPin, rightPin, shotId, anchorX, anchorY, rebindItemId }
    ghostPin: null,           // { u, v } 双屏点完左图后的右图预测点
    bindScope: "cur",         // "cur" | "all"
    bindOnlyUnbound: false,   // 默认按 #1 #2 #3 表序稳定显示不跳位
    bindStatusOverride: "AUTO",
    bindKbdIdx: 0,
    bindRenderedIds: [],
    editPinItemId: null,
    lastOcrResult: null,
    folderScan: { path: "", name: "", matchedCount: 0, ignoredFiles: [], multiFace: false }
  };

  // 初始化默认第一个测量面「正面」
  const initView = createView("正面", "v1");
  cs.views.push(initView);
  cs.activeViewId = initView.id;

  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const round = (v, d = 4) => (v == null || isNaN(v)) ? null : Number(Number(v).toFixed(d));
  const fmtNum = (v, d = 4) => (v == null || isNaN(v)) ? "—" : Number(v).toFixed(d);
  const detectUnit = name => /角度|夹角|倾角|angle|deg|°/i.test(String(name || "")) ? "°" : "mm";
  const nextItemId = () => "it" + (++cs.seq) + "_" + Math.random().toString(36).slice(2, 6);
  const activeView = () => cs.views.find(v => v.id === cs.activeViewId) || cs.views[0];
  const hasBlueprint = () => !!(cs.left.src && cs.left.w);

  function allItemsWithView() {
    const out = [];
    let gIdx = 0;
    for (const v of cs.views) {
      for (const it of v.items) {
        gIdx++;
        it.globalIndex = gIdx;
        out.push({ view: v, item: it });
      }
    }
    return out;
  }

  function findItemById(id) {
    for (const v of cs.views) {
      const it = v.items.find(x => x.id === id);
      if (it) return { view: v, item: it };
    }
    return null;
  }

  function toast(msg, ms = 2600) {
    const el = $("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("on"), ms);
  }

  /* ========================================================================
     1. WebView2 桥接 & 进度状态同步（多测量面）
     ======================================================================== */
  function bridgeRequest(msg, timeoutMs = 30000) {
    return new Promise(resolve => {
      if (!bridge) return resolve(null);
      const reqId = "r" + (++reqSeq);
      pendingReq[reqId] = resolve;
      bridge.postMessage({ reqId, ...msg });
      const ms = Math.max(5000, Number(timeoutMs) || (msg.type === "renderPdfPage" ? 35000 : 30000));
      setTimeout(() => {
        if (pendingReq[reqId]) { delete pendingReq[reqId]; resolve({ ok: false, message: "桌面端无响应" }); }
      }, ms);
    });
  }

  function toDataUrl(src) {
    if (!src) return Promise.resolve("");
    if (src.startsWith("data:")) return Promise.resolve(src);
    return fetch(src).then(r => r.blob()).then(b => new Promise(res => {
      const rd = new FileReader();
      rd.onload = () => res(rd.result);
      rd.readAsDataURL(b);
    })).catch(() => src);
  }

  let dismissedGuideKey = "";

  function getViewReadiness(v) {
    const shotOk = !!(v && v.right && v.right.src && v.right.w);
    const tblOk = !!(v && v.items && v.items.length > 0);
    const jxOk = !!(v && v.jx && v.jx.elements && v.jx.elements.length > 0);
    const missing = [];
    if (!shotOk) missing.push({ kind: "shot", short: "实测截图", label: "实测截图 / 原图 BMP（BMP/PNG/JPG）" });
    if (!tblOk) missing.push({ kind: "table", short: "数据表", label: "实测数据表（CSV / XLSX / 粘贴）" });
    return {
      shotOk,
      tblOk,
      jxOk,
      jxCnt: jxOk ? v.jx.elements.length : 0,
      shotCount: v ? Math.max((v.shots || []).length, shotOk ? 1 : 0) : 0,
      ready: shotOk && tblOk,
      missing
    };
  }

  function getProjectReadiness() {
    const bpOk = hasBlueprint();
    const all = allItemsWithView();
    const boundCnt = all.filter(({ item }) => item.rightPin || item.leftPin).length;
    const viewReports = cs.views.map(v => ({ view: v, ...getViewReadiness(v) }));
    const missingReq = [];
    viewReports.forEach(vr => {
      vr.missing.forEach(m => missingReq.push({ viewId: vr.view.id, viewName: vr.view.name, ...m }));
    });
    return {
      bpOk,
      allCount: all.length,
      boundCnt,
      unboundCnt: Math.max(0, all.length - boundCnt),
      viewReports,
      missingReq,
      allReqReady: missingReq.length === 0
    };
  }

  const ENG_PHRASES = {
    fixture: [
      { kw: "免工装", txt: "免定制工装，工件直接平放超白光学载物玻璃即可一键测量。", tag: "免工装" },
      { kw: "靠山", txt: "正面免工装，侧面配简易 L 型靠山块保证基准贴平，提升角度重复性。", tag: "靠山限位" },
      { kw: "治具", txt: "建议配定制多工位快速定位治具，一次平放多件批量全检。", tag: "多工位治具" },
      { kw: "平放", txt: "直接平放载物台，无需对正角度，系统自动模板匹配定位。", tag: "任意平放" },
      { kw: "压平", txt: "薄片类易翘曲件建议搭配透光光学压板保证平面度一致。", tag: "防翘曲" }
    ],
    labNote: [
      { kw: "正光", txt: "检测需启用表面正光，建议在识别视野中心 30mm 内测量。", tag: "打光策略" },
      { kw: "免工装", txt: "免定制工装，直接平放载物玻璃，单面一键全检自动出数。", tag: "工装结论" },
      { kw: "靠山", txt: "侧面建议配简易 L 型靠山块保证基准贴平，消除人工贴合微偏。", tag: "装夹建议" },
      { kw: "光谱", txt: "盲孔深度与段差特征建议选配光谱共焦位移传感器覆盖。", tag: "传感器选配" },
      { kw: "一致", txt: "同一检测程序重复使用时，需确保来料倒角与表面反光一致性。", tag: "边界提醒" },
      { kw: "同轴", txt: "反光金属微孔与倒角建议启用高倍同轴落射光提升边缘锐度。", tag: "高倍同轴" },
      { kw: "二次元", txt: "超视野大尺寸或多台阶 Z 轴高度特征，建议采用 EC 系列高精度二次元。", tag: "机型边界" }
    ]
  };

  function setUiScale(sc, silent = false) {
    const val = sc === "lg" ? "lg" : "std";
    document.documentElement.dataset.scale = val;
    try { localStorage.setItem("is_ui_scale", val); } catch {}
    $("uiScaleSeg")?.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.sc === val));
    if (!silent) toast(val === "lg" ? "已切换为「舒适大字 16.5px」模式" : "已切换为「标准 15px」模式");
  }

  function setEdStep(step, exportModeOpt = null) {
    clearTimeout(toastTimer);
    $("toast")?.classList.remove("on");
    const n = step === 2 ? 2 : (step === 3 ? 3 : 1);
    cs.edStep = n;
    cs.subTab = (n === 3 && metaExportMode === "h5") ? "preview" : "stage";
    closeAllPopovers(false);
    if (n === 2) {
      $("drawer")?.classList.remove("is-overlay");
    } else if (n === 3) {
      $("drawer")?.classList.remove("is-overlay");
      if (exportModeOpt) applyExportModalMode(exportModeOpt);
      else applyExportModalMode(metaExportMode || "lab");
    }
    renderControls();
    if (n === 2) {
      requestAnimationFrame(() => {
        if (cs.left.w) fitPane("left");
        if (activeView().right.w) fitPane("right");
        updateTransforms();
      });
    } else if (n === 3) {
      renderMeta();
      renderStep3Readiness();
      renderStep3Preview();
      if (metaExportMode === "h5") schedulePreviewRefresh();
    }
  }

  function triggerMissingFix(viewId, kind) {
    if (viewId && viewId !== cs.activeViewId) switchActiveView(viewId);
    closeAllPopovers(false);
    if (kind === "folder") {
      pickMaterialFolder();
    } else if (kind === "rescan") {
      rescanMaterialFolder();
    } else if (kind === "shot") {
      $("inShot")?.click();
    } else if (kind === "shotCap") {
      if (bridge) bridgeRequest({ type: "startShot", slot: "shot" });
      else $("inShot")?.click();
    } else if (kind === "table") {
      $("inTable")?.click();
    } else if (kind === "tablePaste") {
      cs.aiDrawerOpen = false;
      cs.drawerOpen = true;
      cs.drawerTableOpen = true;
      if (cs.edStep !== 2) $("drawer")?.classList.add("is-overlay");
      renderControls();
      renderDrawer();
      setTimeout(() => $("tablePaste")?.focus({ preventScroll: true }), 120);
    } else if (kind === "bp") {
      $("inBp")?.click();
    } else if (kind === "jx") {
      $("inJx")?.click();
    } else if (kind === "jxGen") {
      generateItemsFromJx(activeView());
    } else if (kind === "jxBind") {
      autoMatchJxToItems(activeView(), true);
      renderAll();
      recordHistory("自动关联 .jx 矢量层");
      scheduleAutoSave();
    } else if (kind === "aiAutoPin") {
      aiAutoPinBlueprintAsync();
    } else if (kind === "pin") {
      cs.interactMode = "pin";
      setEdStep(2);
      toast("已切换到 ② 标点校对：直接点击实测图即可落点绑定尺寸");
    }
  }

  function renderGuidanceUi() {
    const v = activeView();
    const vr = getViewReadiness(v);
    const pr = getProjectReadiness();
    const bpOk = pr.bpOk;
    const hasSamplePh = !!(v.samplePhoto && v.samplePhoto.length > 20);
    const fs = cs.folderScan || {};
    const hasFolder = !!(fs.name || fs.path);

    // 1. Step 1 极简主页「选择素材文件夹」Hero Card 实时状态
    const anyReady = cs.views.some(x => getViewReadiness(x).ready);
    const hero = $("folderHero");
    if (hero) {
      hero.classList.toggle("is-ready", anyReady);
      hero.classList.toggle("is-warn", hasFolder && !anyReady);
    }
    if ($("fhTitle")) {
      $("fhTitle").textContent = hasFolder ? `已导入素材文件夹：${fs.name}` : "选择检测素材文件夹";
    }
    const statsPill = $("fhStatsPill");
    if (statsPill) {
      if (hasFolder || anyReady) {
        statsPill.style.display = "";
        statsPill.className = "pill " + (anyReady ? "pill-ok" : "pill-warn");
        statsPill.textContent = hasFolder
          ? `已识别 ${fs.matchedCount || 0} 个文件${fs.multiFace ? ` · ${cs.views.length} 面` : ""}`
          : `${cs.views.length} 面 · ${pr.allCount} 项已就绪`;
      } else {
        statsPill.style.display = "none";
      }
    }
    if ($("fhSub")) {
      if (anyReady) {
        $("fhSub").textContent = `已识别 ${cs.views.length} 个测量面共 ${pr.allCount} 项实测数据，可直接进入「② 标点校对」或「③ 导出交付」`;
      } else if (hasFolder && !vr.ready) {
        $("fhSub").textContent = `扫描完成，【${v.name}】缺少必需文件：${vr.missing.map(m => m.short).join("、")}，补入后点「重新扫描」即可`;
      } else {
        $("fhSub").textContent = "点击下方按钮选择或直接拖入文件夹，自动识别截图、数据表、图纸、.jx 与实物照";
      }
    }
    if ($("fhPathRow")) $("fhPathRow").style.display = fs.path ? "" : "none";
    if ($("fhPathVal") && fs.path) $("fhPathVal").textContent = fs.path;
    if ($("btnPickFolder")) $("btnPickFolder").textContent = (hasFolder || anyReady) ? "更换文件夹" : "选择素材文件夹";
    if ($("btnS1GoNext")) $("btnS1GoNext").style.display = anyReady ? "" : "none";
    if ($("btnRescanFolder")) $("btnRescanFolder").style.display = (bridge && fs.path) ? "" : "none";
    if ($("btnOpenFolder")) $("btnOpenFolder").style.display = (bridge && fs.path) ? "" : "none";

    // 主页紧凑缺件提示条（仅在导入文件夹后发现缺必需文件时显示）
    const missBar = $("s1MissBar");
    if (missBar) {
      if (hasFolder && !vr.ready && vr.missing.length) {
        missBar.style.display = "flex";
        missBar.innerHTML = `<span>⚠ 当前【${esc(v.name)}】缺少：${esc(vr.missing.map(m => m.short).join("、"))}</span><div class="s1-miss-acts">${
          vr.missing.map(m => `<button type="button" class="btn btn-outline btn-xs" data-s1miss="${esc(m.kind)}">补选${esc(m.short)}</button>`).join("")
        }</div>`;
        missBar.querySelectorAll("[data-s1miss]").forEach(b => b.addEventListener("click", () => triggerMissingFix(v.id, b.dataset.s1miss)));
      } else {
        missBar.style.display = "none";
      }
    }

    // 4. 顶部 3 步状态圆点
    const step1Done = anyReady;
    const step2Done = pr.allCount > 0 && pr.boundCnt >= pr.allCount;
    $("stepBtn1")?.classList.toggle("done", step1Done);
    $("stepBtn2")?.classList.toggle("done", step2Done);
    $("stepBtn3")?.classList.toggle("done", step1Done && !!(cs.meta.customer || "").trim());

    // 5. 顶部大字引导条：仅在「② 标点校对」画布工作时显示，主页与导出页保持纯净零干扰！
    const gb = $("v2GuideBanner"), tag = $("v2GbTag"), msg = $("v2GbMsg"), acts = $("v2GbActs");
    const gbWrap = gb?.parentElement;
    if (gbWrap) gbWrap.style.display = cs.edStep === 2 ? "" : "none";
    if (!gb || !tag || !msg || !acts || cs.edStep !== 2) return;

    const waitRight = !!(bpOk && cs.pendingPin && cs.pendingPin.leftPin && !cs.pendingPin.rightPin);
    const unboundHere = v.items.filter(it => !it.rightPin && !it.leftPin);
    if (!vr.shotOk) {
      gb.className = "guide-banner is-warn";
      tag.textContent = "第 2 步 · 缺图";
      msg.innerHTML = `【${esc(v.name)}】还没有实测截图，请先放图后再标点`;
      acts.innerHTML = `<button type="button" class="btn btn-primary btn-sm" data-gb-step="1">← 回到 ① 放素材</button>`;
    } else if (waitRight) {
      gb.className = "guide-banner";
      tag.textContent = "双屏联动";
      msg.innerHTML = `👉 已选图纸锚点，请点击右侧【${esc(v.name)}】实测图对应位置完成绑定`;
      acts.innerHTML = `<button type="button" class="btn btn-primary btn-sm" data-gb-act="bindLeftOnly">仅标左图</button><button type="button" class="btn btn-outline btn-sm" data-gb-act="cancelPending">取消</button>`;
    } else if (unboundHere.length > 0) {
      const activeIt = v.items.find(x => x.id === cs.activeItemId);
      const activeIsBound = !!(activeIt && (activeIt.rightPin || activeIt.leftPin));
      const target = unboundHere.find(x => x.id === cs.activeItemId) || unboundHere[0];
      gb.className = "guide-banner";
      tag.textContent = `还差 ${unboundHere.length} 项未标`;
      msg.innerHTML = activeIsBound
        ? `当前查看「#${activeIt.globalIndex} ${esc(activeIt.name)}」（已绑定）<span class="gb-sub">仍有 ${unboundHere.length} 项待标，下一项：#${target.globalIndex} ${esc(target.name)}</span>`
        : `请点击实测图，为「#${target.globalIndex} ${esc(target.name)}」落点绑定<span class="gb-sub">或右键画布切换工具</span>`;
      const needLeftAiPin = bpOk && v.items.some(it => !it.leftPin);
      acts.innerHTML = `${vr.jxOk ? `<button type="button" class="btn btn-ok btn-sm" data-gb-fix="jxBind">自动关联 .jx</button>` : ""}${needLeftAiPin ? `<button type="button" class="btn btn-outline btn-sm" data-gb-fix="aiAutoPin">✦ AI 自动标点</button>` : ""}<button type="button" class="btn btn-primary btn-sm" data-gb-step="3">跳过并去导出 →</button>`;
    } else {
      gb.className = "guide-banner is-ok";
      tag.textContent = "第 2 步 · 已标完";
      msg.innerHTML = `✅ 【${esc(v.name)}】全部 ${v.items.length} 项已完成标点校对，可以前往「③ 导出交付」`;
      acts.innerHTML = `<button type="button" class="btn btn-primary btn-sm" data-gb-step="3">进入 ③ 导出交付 →</button>`;
    }
  }

  function pushCollectorSync() {
    const v = activeView();
    const vr = getViewReadiness(v);
    const shotOk = vr.shotOk;
    const bpOk = hasBlueprint();
    const tblOk = vr.tblOk;
    const jxOk = vr.jxOk;
    const jxCnt = vr.jxCnt;
    const sc = vr.shotCount;

    const all = allItemsWithView();
    const boundCnt = all.filter(({ item }) => item.rightPin || item.leftPin).length;
    if ($("bindProgressTxt")) $("bindProgressTxt").textContent = `${boundCnt}/${all.length}`;

    renderGuidanceUi();
  }

  function fmtRelTime(iso) {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    const hm = String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
    const now = new Date();
    if (d.toDateString() === now.toDateString()) return "今天 " + hm;
    const y = new Date(now); y.setDate(y.getDate() - 1);
    if (d.toDateString() === y.toDateString()) return "昨天 " + hm;
    return `${d.getMonth() + 1}-${String(d.getDate()).padStart(2, "0")} ${hm}`;
  }

  function setSaveStatus(kind, text) {
    const dot = $("saveDot"), st = $("saveState");
    if (dot) { dot.className = "save-dot" + (kind === "dirty" ? " dirty" : (kind === "idle" ? " idle" : "")); }
    if (st) st.textContent = text;
  }

  /* ---- 本地存储兜底（浏览器预览时自动落 localStorage，桌面端走 C# ProjectStore 原子落盘） ---- */
  const LS_HIST_KEY = "inspect_studio_hist_index_v1";
  const lsReadIdx = () => { try { return JSON.parse(localStorage.getItem(LS_HIST_KEY) || "[]") || []; } catch { return []; } };
  const lsWriteIdx = arr => { try { localStorage.setItem(LS_HIST_KEY, JSON.stringify(arr.slice(0, 30))); } catch {} };

  function captureProjectThumb() {
    return new Promise(resolve => {
      const v = activeView();
      const src = (v.right && v.right.src) || (cs.left && cs.left.src) || "";
      if (!src) return resolve("");
      const img = new Image();
      img.onload = () => {
        try {
          const W = 240, H = 150;
          const cv = document.createElement("canvas");
          cv.width = W; cv.height = H;
          const ctx = cv.getContext("2d");
          ctx.fillStyle = "#141922";
          ctx.fillRect(0, 0, W, H);
          const s = Math.min(W / Math.max(1, img.naturalWidth || img.width), H / Math.max(1, img.naturalHeight || img.height));
          const dw = (img.naturalWidth || img.width) * s, dh = (img.naturalHeight || img.height) * s;
          ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
          resolve(cv.toDataURL("image/jpeg", 0.72));
        } catch { resolve(""); }
      };
      img.onerror = () => resolve("");
      img.src = src;
    });
  }

  function suggestProjectTitle() {
    const t = (cs.title || "").trim();
    if (t && t !== "未命名检测报告") return t;
    if (cs.meta.customer || cs.meta.sample) return `${cs.meta.customer || ""}${cs.meta.customer && cs.meta.sample ? " · " : ""}${cs.meta.sample || "检测报告"}`.trim();
    const bp = (cs.left.name || "").replace(/\.[^.]+$/, "").trim();
    const tb = (activeView().tableName || "").replace(/\.[^.]+$/, "").trim();
    if (bp || tb) return (bp || tb) + " 检测报告";
    return "未命名检测报告";
  }

  async function saveProjectNow(force = false, opts = {}) {
    const anyData = hasBlueprint() || cs.views.some(v => v.right.src || v.items.length);
    if (!anyData) return null;
    clearTimeout(saveTimer);
    saveTimer = null;

    const all = allItemsWithView();
    const boundCount = all.filter(({ item }) => !!(item.leftPin || item.rightPin)).length;
    const pairedCount = all.filter(({ item }) => !!(item.leftPin && item.rightPin)).length;
    const maxTrials = all.reduce((m, { item }) => Math.max(m, (item.trials || []).length), 0);
    const viewNames = cs.views.map(v => v.name).join(" + ");
    const name = suggestProjectTitle();
    if (cs.title === "未命名检测报告" && name !== "未命名检测报告") {
      cs.title = name;
      if ($("docTitleInput")) $("docTitleInput").value = name;
    }
    const thumb = await captureProjectThumb();
    const payloadStr = JSON.stringify(serializeState());
    const metaPayload = {
      id: cs.projectId || "",
      name,
      customer: cs.meta.customer || "",
      sample: cs.meta.sample || "",
      model: cs.meta.model || "",
      viewNames,
      viewCount: cs.views.length,
      itemCount: all.length,
      boundCount,
      pairedCount,
      maxTrials,
      hasBlueprint: hasBlueprint(),
      hasShot: cs.views.some(v => !!v.right.src),
      thumb,
      reportHtml: opts.reportHtml || "",
      lastExportPath: opts.lastExportPath || "",
      payload: payloadStr
    };

    if (bridge) {
      const res = await bridgeRequest({ type: "projectSave", ...metaPayload });
      if (res && res.ok && res.project) {
        cs.projectId = res.project.id;
        const now = new Date();
        const hm = String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");
        setSaveStatus("saved", "已保存 " + hm);
        refreshHistoryCountOnly();
        return res.project;
      }
      setSaveStatus("dirty", "保存失败");
      return null;
    }

    // 浏览器预览兜底
    const id = cs.projectId || ("web_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6));
    cs.projectId = id;
    const entry = {
      id, name, customer: metaPayload.customer, sample: metaPayload.sample, model: metaPayload.model,
      viewNames, viewCount: metaPayload.viewCount, itemCount: metaPayload.itemCount,
      boundCount, pairedCount, maxTrials, hasBlueprint: metaPayload.hasBlueprint, hasShot: metaPayload.hasShot,
      hasThumb: !!thumb, hasReport: !!opts.reportHtml || !!lsReadIdx().find(x => x.id === id)?.hasReport,
      updatedAt: new Date().toISOString(), thumb
    };
    const list = lsReadIdx().filter(x => x.id !== id);
    list.unshift(entry);
    lsWriteIdx(list);
    try { localStorage.setItem("inspect_studio_pl_" + id, payloadStr); } catch {}
    if (opts.reportHtml) { try { localStorage.setItem("inspect_studio_rp_" + id, opts.reportHtml); } catch {} }
    const now = new Date();
    const hm = String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");
    setSaveStatus("saved", "已保存 " + hm);
    refreshHistoryCountOnly();
    return entry;
  }

  function scheduleAutoSave() {
    pushCollectorSync();
    const anyData = hasBlueprint() || cs.views.some(v => v.right.src || v.items.length);
    if (!anyData) return;
    setSaveStatus("dirty", "编辑中…");
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { saveProjectNow(false); }, 1500);
  }

  /* ========================================================================
     编辑操作记录与撤销 / 重做引擎（轻量结构快照 · 复用不可变图片引用）
     ======================================================================== */
  const UNDO_MAX = 60;
  let undoStack = [];
  let undoIdx = -1;
  let undoSuppressed = false;
  let undoLastTs = 0;

  function fmtNowHms() {
    const d = new Date();
    return [d.getHours(), d.getMinutes(), d.getSeconds()].map(n => String(n).padStart(2, "0")).join(":");
  }
  function clonePinObj(p) { return p ? { ...p } : null; }
  function cloneItemObj(it) {
    return {
      ...it,
      trials: Array.isArray(it.trials) ? it.trials.slice() : [],
      leftPin: clonePinObj(it.leftPin),
      rightPin: clonePinObj(it.rightPin)
    };
  }
  function cloneJxObj(jx) {
    if (!jx) return null;
    return {
      ...jx,
      elements: Array.isArray(jx.elements) ? jx.elements.map(e => ({ ...e })) : []
    };
  }
  function captureUndoSnap() {
    return {
      title: cs.title,
      meta: { ...cs.meta },
      left: {
        src: cs.left.src, name: cs.left.name, diskPath: cs.left.diskPath,
        w: cs.left.w, h: cs.left.h, pdfPages: cs.left.pdfPages, pdfPage: cs.left.pdfPage,
        _pdfB64: cs.left._pdfB64
      },
      activeViewId: cs.activeViewId,
      activeItemId: cs.activeItemId,
      syncView: cs.syncView,
      onionOpacity: cs.onionOpacity,
      views: cs.views.map(v => ({
        id: v.id,
        name: v.name,
        shots: v.shots.map(s => ({ id: s.id, src: s.src, name: s.name, w: s.w, h: s.h })),
        activeShotId: v.activeShotId,
        right: {
          src: v.right.src, name: v.right.name, w: v.right.w, h: v.right.h,
          rot: v.right.rot, flipX: v.right.flipX
        },
        align: v.align ? { ...v.align } : null,
        tableName: v.tableName,
        rawTableText: v.rawTableText,
        maxTrials: v.maxTrials,
        smartZeroIds: Array.isArray(v.smartZeroIds) ? v.smartZeroIds.slice() : [],
        items: v.items.map(cloneItemObj),
        jx: cloneJxObj(v.jx)
      }))
    };
  }

  function resetUndoHistory(label = "初始状态") {
    undoStack = [{ label, time: fmtNowHms(), mergeKey: "", snap: captureUndoSnap() }];
    undoIdx = 0;
    undoLastTs = Date.now();
    renderUndoUi();
  }

  function recordHistory(label, mergeKey = "") {
    if (undoSuppressed) return;
    const now = Date.now();
    const time = fmtNowHms();
    if (!undoStack.length) {
      undoStack = [{ label: "初始状态", time, mergeKey: "", snap: captureUndoSnap() }];
      undoIdx = 0;
    }
    const snap = captureUndoSnap();
    if (mergeKey && undoIdx > 0 && undoIdx === undoStack.length - 1 &&
        undoStack[undoIdx]?.mergeKey === mergeKey && (now - undoLastTs) < 1600) {
      undoStack[undoIdx] = { label, time, mergeKey, snap };
    } else {
      if (undoIdx < undoStack.length - 1) undoStack = undoStack.slice(0, undoIdx + 1);
      undoStack.push({ label, time, mergeKey, snap });
      if (undoStack.length > UNDO_MAX) undoStack.shift();
      undoIdx = undoStack.length - 1;
    }
    undoLastTs = now;
    renderUndoUi();
  }

  function applyUndoSnap(snap, keepHistPop = false) {
    if (!snap) return;
    undoSuppressed = true;
    try {
      const prevLeftSrc = cs.left.src;
      const prevLeftCam = { tx: cs.left.tx, ty: cs.left.ty, scale: cs.left.scale };
      const prevViewMap = new Map(cs.views.map(v => [v.id, {
        src: v.right.src, tx: v.right.tx, ty: v.right.ty, scale: v.right.scale, leftCam: v.leftCam
      }]));
      const prevActiveViewId = cs.activeViewId;
      const prevRightSrc = activeView().right.src;

      cs.title = snap.title || "未命名检测报告";
      cs.meta = { ...cs.meta, ...(snap.meta || {}) };
      const keepLeft = snap.left.src && snap.left.src === prevLeftSrc;
      cs.left = {
        ...cs.left, ...snap.left,
        tx: keepLeft ? prevLeftCam.tx : 0,
        ty: keepLeft ? prevLeftCam.ty : 0,
        scale: keepLeft ? prevLeftCam.scale : 1,
        rot: 0, flipX: false
      };

      cs.views = snap.views.map(v => {
        const pv = prevViewMap.get(v.id);
        const keepRight = pv && v.right.src && pv.src === v.right.src;
        return {
          ...createView(v.name, v.id),
          id: v.id,
          name: v.name,
          shots: v.shots.map(s => ({ ...s })),
          activeShotId: v.activeShotId,
          right: {
            ...v.right,
            tx: keepRight ? pv.tx : 0,
            ty: keepRight ? pv.ty : 0,
            scale: keepRight ? pv.scale : 1
          },
          leftCam: pv ? pv.leftCam : null,
          align: v.align ? { ...v.align } : null,
          tableName: v.tableName || "",
          rawTableText: v.rawTableText || "",
          maxTrials: v.maxTrials || 0,
          smartZeroIds: Array.isArray(v.smartZeroIds) ? v.smartZeroIds.slice() : [],
          items: v.items.map(cloneItemObj),
          jx: cloneJxObj(v.jx)
        };
      });
      if (!cs.views.length) cs.views = [createView("正面", "v1")];
      cs.activeViewId = cs.views.some(v => v.id === snap.activeViewId) ? snap.activeViewId : cs.views[0].id;
      cs.activeItemId = snap.activeItemId || null;
      cs.syncView = snap.syncView !== false;
      cs.onionOpacity = snap.onionOpacity || 0;
      cs.pendingPin = null; cs.ghostPin = null; cs.editPinItemId = null;
      cs.selectedJxId = null; cs.hoverJxId = null;

      ["bindPopover", "pinEditPopover", "shotMenuPop", "bpMenuPop", "jxMenuPop", "posturePop", "projMenuPop"]
        .forEach(id => $(id)?.classList.remove("on"));
      if (!keepHistPop) $("editHistPop")?.classList.remove("on");
      $("btnEditHist")?.classList.toggle("on", !!($("editHistPop")?.classList.contains("on")));

      if ($("tablePaste")) $("tablePaste").value = activeView().rawTableText || "";
      renderAll();

      const leftChanged = cs.left.src !== prevLeftSrc;
      const rightChanged = cs.activeViewId !== prevActiveViewId || activeView().right.src !== prevRightSrc;
      if (leftChanged || rightChanged) {
        requestAnimationFrame(() => {
          if (leftChanged && cs.left.w) fitPane("left");
          if (rightChanged && activeView().right.w) fitPane("right");
          updateTransforms();
        });
      }
      scheduleAutoSave();
    } finally {
      undoSuppressed = false;
      renderUndoUi();
    }
  }

  function undoAction(keepHistPop = false) {
    if (undoIdx <= 0) return;
    const undone = undoStack[undoIdx];
    undoIdx--;
    applyUndoSnap(undoStack[undoIdx].snap, keepHistPop);
    toast(`已撤销：${undone?.label || "上一步操作"}`);
  }

  function redoAction(keepHistPop = false) {
    if (undoIdx >= undoStack.length - 1) return;
    undoIdx++;
    const redone = undoStack[undoIdx];
    applyUndoSnap(redone.snap, keepHistPop);
    toast(`已重做：${redone?.label || "下一步操作"}`);
  }

  function jumpToHistory(targetIdx) {
    if (targetIdx < 0 || targetIdx >= undoStack.length || targetIdx === undoIdx) return;
    const dir = targetIdx < undoIdx ? "已回退至" : "已前进至";
    undoIdx = targetIdx;
    applyUndoSnap(undoStack[undoIdx].snap, true);
    toast(`${dir}：${undoStack[undoIdx].label}`);
  }

  function renderUndoUi() {
    const canUndo = undoIdx > 0;
    const canRedo = undoIdx >= 0 && undoIdx < undoStack.length - 1;
    const uBtn = $("btnUndo"), rBtn = $("btnRedo"), hBtn = $("btnEditHist");
    if (uBtn) {
      uBtn.disabled = !canUndo;
      uBtn.title = canUndo ? `撤销：${undoStack[undoIdx].label} (Ctrl+Z)` : "暂无可撤销操作 (Ctrl+Z)";
    }
    if (rBtn) {
      rBtn.disabled = !canRedo;
      rBtn.title = canRedo ? `重做：${undoStack[undoIdx + 1].label} (Ctrl+Y / Ctrl+Shift+Z)` : "暂无可重做操作 (Ctrl+Y)";
    }
    if ($("editHistCnt")) $("editHistCnt").textContent = String(Math.max(0, undoIdx));
    if (hBtn) {
      hBtn.classList.toggle("has-steps", undoIdx > 0);
      hBtn.title = `操作记录（已记录 ${Math.max(0, undoStack.length - 1)} 步，当前位于第 ${Math.max(0, undoIdx)} 步）· 点击展开时间线`;
    }
    if ($("ehUndoBtn")) $("ehUndoBtn").disabled = !canUndo;
    if ($("ehRedoBtn")) $("ehRedoBtn").disabled = !canRedo;
    if ($("ehCountPill")) $("ehCountPill").textContent = `${Math.max(0, undoIdx)}/${Math.max(0, undoStack.length - 1)} 步`;

    const listEl = $("editHistList");
    if (!listEl || !$("editHistPop")?.classList.contains("on")) return;
    if (!undoStack.length) {
      listEl.innerHTML = `<div style="padding:18px;text-align:center;color:var(--ink-3);font-size:12px;">暂无编辑操作记录</div>`;
      return;
    }
    listEl.innerHTML = "";
    for (let i = undoStack.length - 1; i >= 0; i--) {
      const entry = undoStack[i];
      const isCur = i === undoIdx;
      const isFuture = i > undoIdx;
      const row = document.createElement("button");
      row.type = "button";
      row.className = "eh-row" + (isCur ? " is-cur" : "") + (isFuture ? " is-future" : "");
      row.innerHTML = `<span class="eh-idx">${i === 0 ? "起" : "#" + i}</span>
        <span class="eh-lbl" title="${esc(entry.label)}">${esc(entry.label)}</span>
        ${isCur ? `<span class="eh-cur-tag">当前</span>` : ""}
        <span class="eh-time">${esc(entry.time || "")}</span>`;
      const idx = i;
      row.addEventListener("click", () => jumpToHistory(idx));
      listEl.appendChild(row);
    }
  }

  function toggleEditHistoryPopover() {
    const pop = $("editHistPop");
    if (!pop) return;
    const willOpen = !pop.classList.contains("on");
    closeAllPopovers(false);
    if (!willOpen) return;
    pop.classList.add("on");
    $("btnEditHist")?.classList.add("on");
    renderUndoUi();
    const r = $("undoGroup").getBoundingClientRect();
    positionPopoverNear(pop, r.left, r.bottom - 6);
  }

  if (bridge) {
    bridge.addEventListener("message", e => {
      const m = e.data;
      if (!m) return;
      if (m.reqId && pendingReq[m.reqId]) {
        pendingReq[m.reqId](m);
        delete pendingReq[m.reqId];
        return;
      }
      if (m.event === "shotReady" && m.src) {
        addShotToActiveView(m.src, m.fileName || `${activeView().name}截图.png`);
        toast(`已存入【${activeView().name}】截图素材库`);
      } else if (m.event === "blueprintReady") {
        if (!m.ok) { toast("图纸载入失败：" + (m.message || "未知原因")); return; }
        cs.left.diskPath = m.path || "";
        cs.left.pdfPages = m.pdfPages || 1;
        cs.left.pdfPage = 0;
        cs.left._pdfB64 = "";
        if (m.src) loadBlueprintImage(m.src, m.fileName || "客户图纸");
        toast("已载入共享客户图纸 · 自动展开全屏双屏对比");
      } else if (m.event === "clearBlueprint") {
        clearBlueprint();
      } else if (m.event === "tableImported" && m.text) {
        applyImportedTableText(m.text, m.fileName || "外部表格");
      } else if (m.event === "jxImported" && m.text) {
        applyImportedJxText(m.text, m.fileName || "program.jx");
      } else if (m.event === "clearJx") {
        clearActiveViewJx();
      } else if (m.event === "switchView" && m.viewId) {
        switchActiveView(m.viewId);
      } else if (m.event === "addNextView") {
        addAndSwitchNextView();
      } else if (m.event === "triggerExportH5") {
        openExportMetaModal();
      } else if (m.event === "winState") {
        applyWinMaximizedState(!!m.maximized);
      } else if (m.event === "updateState" && m.state) {
        renderUpdateState(m.state);
      } else if (m.event === "openUpdateModal") {
        openUpdateModal(m.state || null);
      } else if (m.event === "aiDelta") {
        if (window.__aiVisionHook && m.chatId === window.__aiVisionHook.cid) window.__aiVisionHook.onDelta(m.content || "");
        else handleAiStreamDelta(m.chatId, m.content || "", m.reasoning || "");
      } else if (m.event === "aiDone") {
        if (window.__aiVisionHook && m.chatId === window.__aiVisionHook.cid) window.__aiVisionHook.onDone();
        else handleAiStreamDone(m.chatId, !!m.stopped);
      } else if (m.event === "aiError") {
        if (window.__aiVisionHook && m.chatId === window.__aiVisionHook.cid) window.__aiVisionHook.onErr(m.message || "AI 请求失败");
        else handleAiStreamError(m.chatId, m.message || "AI 请求失败");
      }
    });
  }

  /* ========================================================================
     2. 多测量面切换（正面 / 侧面 / 反面）
     ======================================================================== */
  function switchActiveView(viewId) {
    if (cs.activeViewId === viewId) return;
    const prev = activeView();
    if (prev && hasBlueprint()) {
      prev.leftCam = { tx: cs.left.tx, ty: cs.left.ty, scale: cs.left.scale };
    }
    const next = cs.views.find(v => v.id === viewId);
    if (!next) return;
    closeAllPopovers();
    cs.pendingPin = null;
    cs.ghostPin = null;
    cs.selectedJxId = null;
    cs.hoverJxId = null;
    cs.activeViewId = next.id;
    cs.activeItemId = next.items[0]?.id || null;
    if (hasBlueprint() && next.leftCam) {
      cs.left.tx = next.leftCam.tx; cs.left.ty = next.leftCam.ty; cs.left.scale = next.leftCam.scale;
    }
    $("tablePaste").value = next.rawTableText || "";
    renderAll();
    requestAnimationFrame(() => {
      if (next.right.w && next.right.scale === 1 && next.right.tx === 0) fitPane("right");
      if (hasBlueprint() && !next.leftCam) fitPane("left");
      updateTransforms();
    });
  }

  function addAndSwitchNextView(customName) {
    const used = new Set(cs.views.map(v => v.name));
    const nextName = customName || FACE_PRESETS.find(n => !used.has(n)) || `测量面 ${cs.views.length + 1}`;
    const v = createView(nextName);
    cs.views.push(v);
    switchActiveView(v.id);
    recordHistory(`新建测量面【${v.name}】`);
    scheduleAutoSave();
    toast(`已新建并切到【${v.name}】· 原有测量面数据已安全保留`);
    return v;
  }

  function deleteView(viewId) {
    if (cs.views.length <= 1) { toast("至少保留一个测量面"); return; }
    const target = cs.views.find(v => v.id === viewId);
    if (!target) return;
    if ((target.items.length || target.shots.length) && !confirm(`删除测量面「${target.name}」及其截图与表格数据？`)) return;
    cs.views = cs.views.filter(v => v.id !== viewId);
    if (cs.activeViewId === viewId) switchActiveView(cs.views[0].id);
    else renderAll();
    recordHistory(`删除测量面【${target.name}】`);
    scheduleAutoSave();
  }

  function renderFaceTabs() {
    ["faceTabs", "s2FaceTabs"].forEach(hid => {
      const host = $(hid);
      if (!host) return;
      host.innerHTML = "";
      cs.views.forEach(v => {
        const isOn = v.id === cs.activeViewId;
        const vr = getViewReadiness(v);
        const ready = vr.ready;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "ftab" + (isOn ? " on" : "") + (ready ? " ready" : " incomplete");
        btn.title = ready
          ? `【${v.name}】必需素材已齐 · 点击切换，双击重命名`
          : `【${v.name}】还缺：${vr.missing.map(m => m.short).join("、")} · 点击切换，双击重命名`;
        btn.innerHTML = `<i class="fdot"></i><span class="fname">${esc(v.name)}</span><span class="fcnt">${v.items.length}项</span>${cs.views.length > 1 ? `<span class="fdel" title="删除此测量面">×</span>` : ""}`;
        btn.addEventListener("click", e => {
          if (e.target.closest(".fdel")) { e.stopPropagation(); deleteView(v.id); return; }
          switchActiveView(v.id);
        });
        btn.addEventListener("dblclick", e => {
          e.stopPropagation();
          const nn = prompt("重命名测量面（如 正面 / 侧面 / 局部放大）：", v.name);
          if (nn && nn.trim() && nn.trim() !== v.name) { v.name = nn.trim(); renderAll(); recordHistory(`重命名测量面【${v.name}】`); scheduleAutoSave(); }
        });
        host.appendChild(btn);
      });
      const addBtn = document.createElement("button");
      addBtn.type = "button";
      addBtn.className = "ftab-add";
      addBtn.textContent = "＋ 添加测量面";
      addBtn.title = "新增测量面（如测完正面后新建「侧面」继续导入第二张截图和表格）";
      addBtn.addEventListener("click", () => addAndSwitchNextView());
      host.appendChild(addBtn);
    });
  }

  /* ========================================================================
     3. 坐标变换与每面独立 2D Procrustes 两点自动对齐
     ======================================================================== */
  function getPaneObj(side) { return side === "left" ? cs.left : activeView().right; }

  function imgToViewport(side, u, v) {
    const p = getPaneObj(side);
    const vp = $(side === "left" ? "leftViewport" : "rightViewport");
    if (!p.w || !p.h || !vp) return null;
    const dx = u * p.w - p.w / 2, dy = v * p.h - p.h / 2;
    const x1 = p.flipX ? -dx : dx;
    const rad = (p.rot || 0) * Math.PI / 180, c = Math.cos(rad), s = Math.sin(rad);
    return { x: vp.clientWidth / 2 + p.tx + (x1 * c - dy * s) * p.scale, y: vp.clientHeight / 2 + p.ty + (x1 * s + dy * c) * p.scale };
  }

  function viewportToImgUV(side, vx, vy, unclamped = false) {
    const p = getPaneObj(side);
    const vp = $(side === "left" ? "leftViewport" : "rightViewport");
    if (!p.w || !p.h || !vp) return null;
    const x2 = (vx - vp.clientWidth / 2 - p.tx) / p.scale, y2 = (vy - vp.clientHeight / 2 - p.ty) / p.scale;
    const rad = (p.rot || 0) * Math.PI / 180, c = Math.cos(rad), s = Math.sin(rad);
    const x1 = x2 * c + y2 * s, y1 = -x2 * s + y2 * c;
    const u = ((p.flipX ? -x1 : x1) + p.w / 2) / p.w;
    const v = (y1 + p.h / 2) / p.h;
    return unclamped ? { u, v } : { u: clamp(u, 0, 1), v: clamp(v, 0, 1) };
  }

  function fitPane(side) {
    const p = getPaneObj(side);
    const vp = $(side === "left" ? "leftViewport" : "rightViewport");
    if (!p.w || !p.h || !vp || vp.clientWidth < 20) return;
    const vw = Math.max(120, vp.clientWidth - 28), vh = Math.max(120, vp.clientHeight - 28);
    const rad = Math.abs((p.rot || 0) * Math.PI / 180);
    const bw = Math.abs(p.w * Math.cos(rad)) + Math.abs(p.h * Math.sin(rad));
    const bh = Math.abs(p.w * Math.sin(rad)) + Math.abs(p.h * Math.cos(rad));
    const baseScale = clamp(Math.min(vw / bw, vh / bh), 0.08, 6);
    p.scale = baseScale;
    p.tx = 0; p.ty = 0;

    // 若右图是闪测仪大视野原图且被测工件占比不足 50%，自动放大居中聚焦工件，避免小零件被缩成一团
    if (side === "right") {
      const v = activeView();
      const jx = v?.jx;
      const isRealFovShot = !!(jx && !jx.isStageCoords && Array.isArray(jx.elements) && jx.elements.length);
      if (isRealFovShot && Math.abs(p.rot || 0) < 1) {
        const rw = Math.max(1, jx.refW || p.w), rh = Math.max(1, jx.refH || p.h);
        let u0 = Infinity, v0 = Infinity, u1 = -Infinity, v1 = -Infinity;
        const addUV = (u, vv) => {
          if (!Number.isFinite(u) || !Number.isFinite(vv)) return;
          if (u < u0) u0 = u; if (u > u1) u1 = u;
          if (vv < v0) v0 = vv; if (vv > v1) v1 = vv;
        };
        for (const el of jx.elements) {
          if (/Distance|Coordinates/i.test(el.type)) continue;
          for (const pt of (el.points || [])) addUV(pt.x / rw, pt.y / rh);
        }
        for (const it of (v.items || [])) {
          const pin = it.rightPin;
          if (!pin) continue;
          if (pin.type === "line" && pin.u1 != null) {
            addUV(pin.u1, pin.v1); addUV(pin.u2, pin.v2);
            if (pin.a1u != null) { addUV(pin.a1u, pin.a1v); addUV(pin.a2u, pin.a2v); }
          } else if (pin.u != null) addUV(pin.u, pin.v);
        }
        if (Number.isFinite(u0) && u1 > u0 && (u1 - u0) < 0.48 && (v1 - v0) < 0.48) {
          const spanW = Math.max(0.08, (u1 - u0) * 1.55) * p.w;
          const spanH = Math.max(0.08, (v1 - v0) * 2.15) * p.h;
          const targetS = clamp(Math.min(vw / spanW, vh / spanH), baseScale, baseScale * 4.2);
          if (targetS > baseScale * 1.25) {
            p.scale = targetS;
            const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
            const dx = (cu - 0.5) * p.w * (p.flipX ? -1 : 1);
            const dy = (cv - 0.5) * p.h;
            p.tx = -dx * p.scale;
            p.ty = -dy * p.scale;
          }
        }
      }
    }
  }

  function focusPin(side, pin, minScale = null) {
    const p = getPaneObj(side);
    if (!pin || !p.w) return;
    if (minScale != null && Number.isFinite(minScale)) {
      p.scale = clamp(Math.max(p.scale || 1, minScale), 0.08, 12);
    }
    const u = pin.type === "line" ? (pin.u1 + pin.u2) / 2 : pin.u;
    const v = pin.type === "line" ? (pin.v1 + pin.v2) / 2 : pin.v;
    const dx = u * p.w - p.w / 2, dy = v * p.h - p.h / 2, x1 = p.flipX ? -dx : dx;
    const rad = (p.rot || 0) * Math.PI / 180;
    p.tx = -(x1 * Math.cos(rad) - dy * Math.sin(rad)) * p.scale;
    p.ty = -(x1 * Math.sin(rad) + dy * Math.cos(rad)) * p.scale;
  }

  function focusLeftBlueprintForItem(item) {
    if (!item || !hasBlueprint() || !cs.left.w || !item.leftPin) return false;
    const vp = $("leftViewport");
    if (!vp || vp.clientWidth < 40) return false;
    const rad = Math.abs((cs.left.rot || 0) * Math.PI / 180);
    const bw = Math.abs(cs.left.w * Math.cos(rad)) + Math.abs(cs.left.h * Math.sin(rad));
    const bh = Math.abs(cs.left.w * Math.sin(rad)) + Math.abs(cs.left.h * Math.cos(rad));
    const fitScale = clamp(Math.min((vp.clientWidth - 28) / Math.max(1, bw), (vp.clientHeight - 28) / Math.max(1, bh)), 0.08, 6);
    const pin = item.leftPin;
    let zoomMul = 2.6;
    if (pin.type === "line" && pin.u1 != null && pin.u2 != null) {
      const span = Math.max(Math.abs(pin.u2 - pin.u1), Math.abs(pin.v2 - pin.v1), 0.06);
      zoomMul = clamp(0.42 / span, 2.0, 3.8);
    }
    const targetScale = fitScale * zoomMul;
    focusPin("left", pin, targetScale);
    return true;
  }

  function setLeftRot(deg, opts = {}) {
    let d = Number(deg) || 0;
    while (d > 180) d -= 360;
    while (d < -180) d += 360;
    cs.left.rot = Number(d.toFixed(1));
    cs.views.forEach(v => { v.align = null; v.leftCam = null; });
    cs.ghostPin = null;
    if (cs.left.w) fitPane("left");
    renderControls();
    updateTransforms();
    if (opts.recordUndo !== false) recordHistory(`旋转客户图纸（${cs.left.rot}°）`, "bp-rot");
    schedulePreviewRefresh();
    scheduleAutoSave();
    return cs.left.rot;
  }

  // 自动检测竖拍或微歪工程图纸并横向摆正（优先按标题栏位于右下角的 GB/T & ISO 规范判断 -90°/+90°/180°）
  async function autoDeskewBlueprintAsync(imgSrc, opts = {}) {
    if (!imgSrc) return { rotated: false, deg: 0, reason: "无图纸" };
    try {
      const img = await loadHtmlImageAsync(imgSrc);
      const nw = img.naturalWidth || img.width || 0;
      const nh = img.naturalHeight || img.height || 0;
      if (nw < 120 || nh < 120) return { rotated: false, deg: 0, reason: "尺寸过小" };

      const maxDim = 420;
      const sc = Math.min(1, maxDim / Math.max(nw, nh));
      const dw = Math.max(40, Math.round(nw * sc));
      const dh = Math.max(40, Math.round(nh * sc));
      const cv = document.createElement("canvas");
      cv.width = dw; cv.height = dh;
      const ctx = cv.getContext("2d");
      ctx.drawImage(img, 0, 0, dw, dh);
      const rgba = ctx.getImageData(0, 0, dw, dh).data;
      const gray = new Uint8Array(dw * dh);
      for (let i = 0; i < dw * dh; i++) {
        gray[i] = Math.round(0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2]);
      }

      // Sobel 边缘强度 + 水平/竖直线密度
      const edge = new Float32Array(dw * dh);
      for (let y = 1; y < dh - 1; y++) {
        for (let x = 1; x < dw - 1; x++) {
          const i = y * dw + x;
          const gx = Math.abs(gray[i + 1] - gray[i - 1]);
          const gy = Math.abs(gray[i + dw] - gray[i - dw]);
          const m = gx + gy;
          if (m > 55) edge[i] = m;
        }
      }

      const cornerDensity = (x0, y0, x1, y1) => {
        let sum = 0, cnt = 0;
        for (let y = y0; y < y1; y++) {
          for (let x = x0; x < x1; x++) {
            sum += edge[y * dw + x];
            cnt++;
          }
        }
        return sum / Math.max(1, cnt);
      };
      const cw = Math.round(dw * 0.34), ch = Math.round(dh * 0.34);
      const cTL = cornerDensity(4, 4, cw, ch);
      const cTR = cornerDensity(dw - cw, 4, dw - 4, ch);
      const cBL = cornerDensity(4, dh - ch, cw, dh - 4);
      const cBR = cornerDensity(dw - cw, dh - ch, dw - 4, dh - 4);

      let baseDeg = 0;
      let reason = "已处于横向正置";
      if (nh > nw * 1.10) {
        // 竖拍 A4/A3 图纸：必须先转 ±90° 横过来；按右下标题栏位置选方向
        const bottomEdgeBias = (cBL + cBR) - (cTL + cTR);
        if (cBL >= cTR * 1.05 && cBL >= cBR * 0.90) {
          baseDeg = -90;
          reason = "检测到竖拍图纸标题栏位于左下角，自动逆时针旋转 -90° 横向摆正";
        } else if (cTR >= cBL * 1.05 && cTR >= cTL * 0.90) {
          baseDeg = 90;
          reason = "检测到竖拍图纸标题栏位于右上角，自动顺时针旋转 +90° 横向摆正";
        } else if (cTL > cBR * 1.25 && cTL > cBL * 1.15) {
          baseDeg = 90;
          reason = "检测到竖拍图纸图框密度偏左上，旋转 +90° 横向摆正";
        } else if (bottomEdgeBias >= 0) {
          baseDeg = -90;
          reason = "检测到竖拍图纸（" + nw + "×" + nh + "），默认逆时针旋转 -90° 横向摆正";
        } else {
          baseDeg = 90;
          reason = "检测到竖拍图纸（" + nw + "×" + nh + "），默认顺时针旋转 +90° 横向摆正";
        }
      } else if (cTL > cBR * 1.45 && cTL > cTR * 1.25 && cTL > cBL * 1.25) {
        baseDeg = 180;
        reason = "检测到横向倒置图纸，自动旋转 180°";
      }

      // 在基角基础上做 -10°..+10°（0.5° 步进 + 峰值加权质心）微歪斜角精校正
      const bins = new Float32Array(41); // -10..+10 deg at 0.5 deg step
      for (let y = 2; y < dh - 2; y += 2) {
        for (let x = 2; x < dw - 2; x += 2) {
          const i = y * dw + x;
          const gx = gray[i + 1] - gray[i - 1];
          const gy = gray[i + dw] - gray[i - dw];
          const mag = Math.hypot(gx, gy);
          if (mag < 45) continue;
          let ang = Math.atan2(gy, gx) * 180 / Math.PI;
          // 归一化到 [-45, 45]，同时统计近水平与近垂直的主框线/表格线
          ang = ((ang % 90) + 90) % 90;
          if (ang > 45) ang -= 90;
          if (Math.abs(ang) <= 10) {
            const bi = Math.max(0, Math.min(40, Math.round((ang + 10) * 2)));
            bins[bi] += mag;
          }
        }
      }
      let peakIdx = 20, peakVal = 0, avgVal = 0;
      for (let k = 0; k < bins.length; k++) {
        avgVal += bins[k];
        if (bins[k] > peakVal) { peakVal = bins[k]; peakIdx = k; }
      }
      avgVal /= bins.length;
      let wSum = 0, wAng = 0;
      for (let k = Math.max(0, peakIdx - 2); k <= Math.min(40, peakIdx + 2); k++) {
        wSum += bins[k];
        wAng += bins[k] * (k * 0.5 - 10);
      }
      const skewDeg = wSum > 0 ? Number((wAng / wSum).toFixed(1)) : 0;
      let fineAdj = 0;
      if (Math.abs(skewDeg) >= 0.8 && peakVal > avgVal * 1.45) {
        fineAdj = Number((-skewDeg).toFixed(1));
        reason += `（微斜 ${skewDeg > 0 ? "+" : ""}${skewDeg}° 已补偿）`;
      }

      let finalDeg = baseDeg + fineAdj;
      while (finalDeg > 180) finalDeg -= 360;
      while (finalDeg < -180) finalDeg += 360;
      const changed = Math.abs(finalDeg - (cs.left.rot || 0)) >= 1.5;
      if (changed || opts.forceApply) {
        setLeftRot(finalDeg, { recordUndo: !opts.silentUndo });
        if (!opts.quiet) toast(`📐 ${reason}`);
      } else if (!opts.quiet) {
        toast("📐 当前图纸方向已正置，无需旋转");
      }
      return { rotated: changed, deg: finalDeg, baseDeg, fineAdj, reason };
    } catch (e) {
      return { rotated: false, deg: cs.left.rot || 0, reason: "分析失败：" + e.message };
    }
  }

  // 将摆正/旋转后图纸上的归一化坐标 (nx, ny ∈ [0,1]) 逆映射回原图未旋转归一化坐标 (u, v ∈ [0,1])
  function uprightNormToRawBlueprintUV(nx, ny, w = cs.left.w, h = cs.left.h, rotDeg = cs.left.rot, flipX = cs.left.flipX) {
    const iw = Math.max(1, Number(w) || 1), ih = Math.max(1, Number(h) || 1);
    const rad = (Number(rotDeg) || 0) * Math.PI / 180;
    const c = Math.cos(rad), s = Math.sin(rad);
    const bw = Math.abs(iw * c) + Math.abs(ih * s);
    const bh = Math.abs(iw * s) + Math.abs(ih * c);
    const rx = (Number(nx) - 0.5) * bw;
    const ry = (Number(ny) - 0.5) * bh;
    const dx = rx * c + ry * s;
    const dy = -rx * s + ry * c;
    return {
      u: clamp(0.5 + (flipX ? -dx : dx) / iw, 0.005, 0.995),
      v: clamp(0.5 + dy / ih, 0.005, 0.995)
    };
  }

  // 正向映射：原图未旋转归一化 (u,v) -> 摆正/旋转后图纸归一化 (nx,ny)
  function rawBlueprintUVToUprightNorm(u, v, w = cs.left.w, h = cs.left.h, rotDeg = cs.left.rot, flipX = cs.left.flipX) {
    const iw = Math.max(1, Number(w) || 1), ih = Math.max(1, Number(h) || 1);
    const rad = (Number(rotDeg) || 0) * Math.PI / 180;
    const c = Math.cos(rad), s = Math.sin(rad);
    const bw = Math.abs(iw * c) + Math.abs(ih * s);
    const bh = Math.abs(iw * s) + Math.abs(ih * c);
    const x0 = (Number(u) - 0.5) * iw, y0 = (Number(v) - 0.5) * ih;
    const x1 = flipX ? -x0 : x0;
    const rx = x1 * c - y0 * s;
    const ry = x1 * s + y0 * c;
    return {
      nx: clamp(0.5 + rx / Math.max(1, bw), 0, 1),
      ny: clamp(0.5 + ry / Math.max(1, bh), 0, 1)
    };
  }

  // 渲染已摆正图纸 + 四边 0~1000 蓝色标定网格与 50 刻度线，供多模态视觉大模型精准读取标注坐标
  async function renderUprightBlueprintForVlmAsync(maxEdge = 1800) {
    const im = await loadHtmlImageAsync(cs.left.src);
    const iw = im.naturalWidth || cs.left.w || 1;
    const ih = im.naturalHeight || cs.left.h || 1;
    const rad = (Number(cs.left.rot) || 0) * Math.PI / 180;
    const c = Math.cos(rad), s = Math.sin(rad);
    const bw = Math.abs(iw * c) + Math.abs(ih * s);
    const bh = Math.abs(iw * s) + Math.abs(ih * c);
    const sc = Math.min(1, maxEdge / Math.max(1, bw, bh));
    const cw = Math.max(240, Math.round(bw * sc));
    const ch = Math.max(240, Math.round(bh * sc));
    const cv = document.createElement("canvas");
    cv.width = cw; cv.height = ch;
    const ctx = cv.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, cw, ch);
    ctx.save();
    ctx.translate(cw / 2, ch / 2);
    ctx.rotate(rad);
    if (cs.left.flipX) ctx.scale(-1, 1);
    ctx.drawImage(im, (-iw * sc) / 2, (-ih * sc) / 2, iw * sc, ih * sc);
    ctx.restore();

    // 四边 0..1000 标定网格 + 50 单位次级刻度
    ctx.save();
    ctx.strokeStyle = "rgba(11,95,255,0.16)";
    ctx.lineWidth = 1;
    ctx.font = "bold 13px Consolas, monospace";
    for (let k = 1; k <= 19; k++) {
      const gx = Math.round((cw * k) / 20) + 0.5;
      const gy = Math.round((ch * k) / 20) + 0.5;
      if (k % 2 === 1) {
        // 50 刻度边缘短线
        ctx.strokeStyle = "rgba(11,95,255,0.45)";
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, 8); ctx.moveTo(gx, ch - 8); ctx.lineTo(gx, ch); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(8, gy); ctx.moveTo(cw - 8, gy); ctx.lineTo(cw, gy); ctx.stroke();
        continue;
      }
      ctx.strokeStyle = "rgba(11,95,255,0.15)";
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, ch); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(cw, gy); ctx.stroke();
      const lbl = String(k * 50);
      ctx.fillStyle = "rgba(255,255,255,0.88)";
      ctx.fillRect(gx - 15, 2, 30, 16);
      ctx.fillRect(gx - 15, ch - 18, 30, 16);
      ctx.fillRect(2, gy - 8, 30, 16);
      ctx.fillRect(cw - 32, gy - 8, 30, 16);
      ctx.fillStyle = "#0b5fff";
      ctx.textAlign = "center"; ctx.textBaseline = "top";
      ctx.fillText(lbl, gx, 3);
      ctx.textBaseline = "bottom";
      ctx.fillText(lbl, gx, ch - 3);
      ctx.textAlign = "left"; ctx.textBaseline = "middle";
      ctx.fillText(lbl, 4, gy);
      ctx.textAlign = "right";
      ctx.fillText(lbl, cw - 4, gy);
    }
    ctx.restore();
    return cv.toDataURL("image/jpeg", 0.90);
  }

  // 渲染紧裁切 + 高对比度分色编号标注的实拍产品图（图 2），让视觉大模型先看懂产品与每个测点的真实几何位置
  async function renderAnnotatedShotForVlmAsync(view, maxEdge = 1280) {
    if (!view?.right?.src) return { dataUrl: "", geomMeta: {} };
    try {
      const im = await loadHtmlImageAsync(view.right.src);
      const sw = im.naturalWidth || view.right.w || 1;
      const sh = im.naturalHeight || view.right.h || 1;
      const jx = view.jx && !view.jx.isStageCoords && Array.isArray(view.jx.elements) && view.jx.elements.length ? view.jx : null;
      const jxW = Math.max(1, jx?.refW || sw), jxH = Math.max(1, jx?.refH || sh);

      let u0 = Infinity, v0 = Infinity, u1 = -Infinity, v1 = -Infinity;
      const addUV = (u, vv) => {
        if (!Number.isFinite(u) || !Number.isFinite(vv)) return;
        u = clamp(u, 0, 1); vv = clamp(vv, 0, 1);
        if (u < u0) u0 = u; if (u > u1) u1 = u;
        if (vv < v0) v0 = vv; if (vv > v1) v1 = vv;
      };
      if (jx) {
        for (const el of jx.elements) {
          if (/Coordinates/i.test(el.type || "")) continue;
          for (const pt of (el.points || [])) {
            if ((el.type === "Circle" || el.type === "CircleArc") && (el.radius || 0) > 0) {
              addUV((pt.x - el.radius) / jxW, (pt.y - el.radius) / jxH);
              addUV((pt.x + el.radius) / jxW, (pt.y + el.radius) / jxH);
            } else {
              addUV(pt.x / jxW, pt.y / jxH);
            }
          }
          if (el.cx != null && el.cy != null) addUV(el.cx / jxW, el.cy / jxH);
        }
      }
      for (const it of (view.items || [])) {
        const rp = it.rightPin;
        if (!rp) continue;
        if (rp.type === "line" && rp.u1 != null) {
          addUV(rp.u1, rp.v1); addUV(rp.u2, rp.v2);
          if (rp.a1u != null) { addUV(rp.a1u, rp.a1v); addUV(rp.a2u, rp.a2v); }
        } else if (rp.u != null) {
          addUV(rp.u, rp.v);
        }
      }

      // 若无矢量或标点覆盖，尝试用背光暗剪影提取工件轮廓外框
      if (!Number.isFinite(u0) || (u1 - u0) < 0.02 || (v1 - v0) < 0.02) {
        const dw = 240, dh = Math.max(80, Math.round(sh * (dw / sw)));
        const tcv = document.createElement("canvas");
        tcv.width = dw; tcv.height = dh;
        const tctx = tcv.getContext("2d");
        tctx.drawImage(im, 0, 0, dw, dh);
        const rgba = tctx.getImageData(0, 0, dw, dh).data;
        let bx0 = dw, by0 = dh, bx1 = 0, by1 = 0, dcnt = 0;
        for (let y = 4; y < dh - 4; y++) {
          for (let x = 4; x < dw - 4; x++) {
            const idx = (y * dw + x) * 4;
            const lum = 0.299 * rgba[idx] + 0.587 * rgba[idx + 1] + 0.114 * rgba[idx + 2];
            if (lum < 95) { dcnt++; if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; }
          }
        }
        const frac = dcnt / (dw * dh);
        if (dcnt > 40 && frac < 0.60 && bx1 > bx0 && by1 > by0) {
          u0 = bx0 / dw; u1 = bx1 / dw; v0 = by0 / dh; v1 = by1 / dh;
        } else {
          u0 = 0; v0 = 0; u1 = 1; v1 = 1;
        }
      }

      // 保留紧工件框用于计算每个测点的相对位置（左端/中左/中部/中右/右端 + 上/中/下）
      const pu0 = u0, pv0 = v0, pu1 = u1, pv1 = v1;
      const pSpanW = Math.max(0.05, pu1 - pu0);
      const pSpanH = Math.max(0.05, pv1 - pv0);

      // 扩展裁切框确保工件占图 2 约 75%~80%，且不裁掉编号徽标与尺寸延伸线
      let padX = Math.max(0.06, pSpanW * 0.24);
      let padY = Math.max(0.09, pSpanH * 0.42);
      if (pSpanW / Math.max(0.01, pSpanH) > 2.2) padY = Math.max(padY, pSpanW * 0.26);
      const cu0 = clamp(pu0 - padX, 0, 1), cv0 = clamp(pv0 - padY, 0, 1);
      const cu1 = clamp(pu1 + padX, 0, 1), cv1 = clamp(pv1 + padY, 0, 1);
      const srcX = cu0 * sw, srcY = cv0 * sh;
      const srcW = Math.max(10, (cu1 - cu0) * sw), srcH = Math.max(10, (cv1 - cv0) * sh);

      const barH = 34;
      const sc = Math.min(2.2, maxEdge / Math.max(1, srcW, srcH + barH));
      const dw = Math.max(400, Math.round(srcW * sc));
      const dh = Math.max(240, Math.round(srcH * sc));
      const cv = document.createElement("canvas");
      cv.width = dw; cv.height = dh + barH;
      const ctx = cv.getContext("2d");
      ctx.fillStyle = "#0d1116";
      ctx.fillRect(0, 0, dw, barH);
      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 14px sans-serif";
      ctx.textAlign = "left"; ctx.textBaseline = "middle";
      ctx.fillText("图2：闪测仪实拍产品及各编号实测位置（蓝=水平  橙=竖直  绿=圆孔/点  请对照图1主视图朝向映射）", 12, barH / 2);
      ctx.drawImage(im, srcX, srcY, srcW, srcH, 0, barH, dw, dh);

      const mapX = u => ((u * sw) - srcX) * (dw / srcW);
      const mapY = vv => barH + ((vv * sh) - srcY) * (dh / srcH);
      const mapJxX = x => (x * (sw / jxW) - srcX) * (dw / srcW);
      const mapJxY = y => barH + (y * (sh / jxH) - srcY) * (dh / srcH);

      // 淡化背景里未绑定圆弧轮廓，让核心测量几何清晰
      if (jx) {
        ctx.save();
        ctx.strokeStyle = "rgba(16,185,129,0.55)";
        ctx.lineWidth = 1.6;
        for (const el of jx.elements) {
          if ((el.type === "Circle" || el.type === "CircleArc") && el.points?.length && (el.radius || 0) > 0) {
            const rx = mapJxX(el.points[0].x), ry = mapJxY(el.points[0].y);
            const rr = el.radius * ((sw / jxW) * (dw / srcW) + (sh / jxH) * (dh / srcH)) / 2;
            ctx.beginPath(); ctx.arc(rx, ry, Math.max(2, rr), 0, Math.PI * 2); ctx.stroke();
          }
        }
        ctx.restore();
      }

      const geomMeta = {};
      const placedBadges = [];
      allItemsWithView();
      (view.items || []).forEach((it, idx) => {
        const no = it.globalIndex || it.index || (idx + 1);
        const rp = it.rightPin;
        const jxEl = jx && it.jxId ? jx.elements.find(e => e.id === it.jxId) : null;
        const isCircle = (jxEl && /Circle/i.test(jxEl.type || "")) || /直径|孔|圆|半径|Ø|φ|\bR\d/i.test(it.name || "");
        let cx = null, cy = null, relU = null, relV = null;
        let dirLabel = isCircle ? "圆孔/直径 (Circle)" : "点位特征";
        let color = "#10b981";

        if (rp && rp.type === "line" && rp.u1 != null && rp.u2 != null) {
          const x1 = mapX(rp.u1), y1 = mapY(rp.v1), x2 = mapX(rp.u2), y2 = mapY(rp.v2);
          const dxPx = Math.abs(x2 - x1), dyPx = Math.abs(y2 - y1);
          if (dxPx > dyPx * 1.6) { color = "#0b5fff"; dirLabel = "水平方向间距 (Horizontal X)"; }
          else if (dyPx > dxPx * 1.6) { color = "#f59e0b"; dirLabel = "竖直方向宽/高度 (Vertical Y)"; }
          else { color = "#8b5cf6"; dirLabel = "斜向间距 (Diagonal)"; }
          if (isCircle) { color = "#10b981"; dirLabel = "圆孔/直径 (Circle)"; }

          ctx.save();
          if (rp.a1u != null && rp.a2u != null) {
            ctx.strokeStyle = color; ctx.lineWidth = 1.4; ctx.setLineDash([5, 4]); ctx.globalAlpha = 0.72;
            ctx.beginPath();
            ctx.moveTo(mapX(rp.a1u), mapY(rp.a1v)); ctx.lineTo(x1, y1);
            ctx.moveTo(mapX(rp.a2u), mapY(rp.a2v)); ctx.lineTo(x2, y2);
            ctx.stroke();
            ctx.setLineDash([]); ctx.globalAlpha = 1;
          }
          ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 4.6;
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
          ctx.strokeStyle = color; ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
          for (const [ex, ey] of [[x1, y1], [x2, y2]]) {
            ctx.fillStyle = color; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.arc(ex, ey, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          }
          ctx.restore();
          cx = (x1 + x2) / 2; cy = (y1 + y2) / 2;
          relU = (rp.u1 + rp.u2) / 2; relV = (rp.v1 + rp.v2) / 2;
        } else if (rp && rp.u != null && rp.v != null) {
          cx = mapX(rp.u); cy = mapY(rp.v);
          relU = rp.u; relV = rp.v;
          ctx.save();
          ctx.strokeStyle = "#10b981"; ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.arc(cx, cy, 10, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        } else if (jxEl && jxEl.cx != null && jxEl.cy != null) {
          cx = mapJxX(jxEl.cx); cy = mapJxY(jxEl.cy);
          relU = jxEl.cx / jxW; relV = jxEl.cy / jxH;
        }

        if (relU != null && relV != null) {
          const rxNorm = (relU - pu0) / pSpanW;
          const ryNorm = (relV - pv0) / pSpanH;
          const hPos = rxNorm < 0.22 ? "工件左端" : (rxNorm < 0.42 ? "工件中左" : (rxNorm <= 0.58 ? "工件中部" : (rxNorm <= 0.78 ? "工件中右" : "工件右端")));
          const vPos = ryNorm < 0.34 ? "上部" : (ryNorm > 0.66 ? "下部" : "中部");
          geomMeta[it.id] = { dirLabel, relPosLabel: `${hPos}${vPos}` };
        } else {
          geomMeta[it.id] = { dirLabel, relPosLabel: "未在实拍图标注" };
        }

        if (cx != null && cy != null) {
          let bx = clamp(cx, 16, dw - 16), by = clamp(cy, barH + 16, dh + barH - 16);
          for (let tries = 0; tries < 8; tries++) {
            const hit = placedBadges.some(pb => Math.hypot(pb.x - bx, pb.y - by) < 23);
            if (!hit) break;
            const stepY = (tries % 2 === 0 ? -1 : 1) * (Math.floor(tries / 2) + 1) * 24;
            by = clamp(cy + stepY, barH + 16, dh + barH - 16);
            if (placedBadges.some(pb => Math.hypot(pb.x - bx, pb.y - by) < 23)) {
              bx = clamp(cx + (tries % 2 === 0 ? 24 : -24), 16, dw - 16);
            }
          }
          placedBadges.push({ x: bx, y: by });
          ctx.save();
          ctx.fillStyle = color; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(bx, by, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#ffffff"; ctx.font = "bold 12px Consolas, sans-serif";
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(String(no), bx, by + 0.5);
          ctx.restore();
        }
      });

      return { dataUrl: cv.toDataURL("image/jpeg", 0.88), geomMeta };
    } catch {
      return { dataUrl: "", geomMeta: {} };
    }
  }

  // 先自动摆正客户图纸，再联合「图1 摆正图纸 + 图2 实拍产品及 .jx 几何编号图」调用视觉大模型自动标点（绝不旋转右侧实拍图）
  async function aiAutoPinBlueprintAsync(opts = {}) {
    const v = activeView();
    if (!hasBlueprint()) { toast("请先载入左侧客户图纸后再执行 AI 自动标点"); return { ok: false, reason: "no_blueprint" }; }
    if (!v || !Array.isArray(v.items) || !v.items.length) {
      toast("请先导入检测数据表，再让 AI 按测量项在图纸上自动标点");
      return { ok: false, reason: "no_items" };
    }
    const btn = $("btnAiAutoPin");
    const prevLabel = btn ? btn.textContent : "✦ AI 自动标点";
    if (btn) { btn.disabled = true; btn.textContent = "识图定位中…"; }
    try {
      // 阶段 1：若当前未手动旋转，先自动摆正图纸
      if (Math.abs(cs.left.rot || 0) < 0.5 && !opts.skipDeskew) {
        await autoDeskewBlueprintAsync(cs.left.src, { quiet: true, silentUndo: true });
      }

      // 阶段 2：校验视觉大模型 API 配置
      await loadAiConfig();
      const cfg = aiState.config;
      const hasMock = typeof opts.mockResponseText === "string";
      if (!hasMock && (!cfg || cfg.provider === "offline" || !aiIsConfigured(cfg))) {
        await setAiDrawerOpen(true);
        setAiCfgOpen(true);
        setAiCfgStatus("err", "AI 自动标点需配置多模态视觉大模型（推荐 DeepSeek deepseek-flash (V4.1 Flash) / 通义千问 qwen-vl-max / Gemini gemini-2.5-flash / GPT-4o / 智谱 glm-4v-plus）");
        toast("图纸已摆正！请先在右侧填入视觉大模型 API Key 后再点「✦ AI 自动标点」");
        return { ok: false, reason: "need_vlm_config", rot: cs.left.rot || 0 };
      }

      // 阶段 3：筛选目标项（保留人工修改过的标点，仅补全空项或重算之前的 AI 标点；Shift+点击可全量覆盖）
      const aiOrEmpty = v.items.filter(it => !it.leftPin || it.leftPin.source === "ai");
      const targets = (!opts.overwrite && aiOrEmpty.length > 0) ? aiOrEmpty : v.items;
      const manualAnchors = v.items.filter(it => it.leftPin && it.leftPin.source !== "ai");

      const [bpDataUrl, shotPack] = await Promise.all([
        renderUprightBlueprintForVlmAsync(1800),
        renderAnnotatedShotForVlmAsync(v, 1280)
      ]);
      allItemsWithView();
      const itemLines = targets.map((it, idx) => {
        const no = it.globalIndex || it.index || (idx + 1);
        const nomStr = it.nom != null && Number.isFinite(Number(it.nom))
          ? `${it.nom}${it.up != null && it.low != null ? ` (+${it.up}/${it.low})` : ""}`
          : "无标称值";
        const actStr = it.actual != null ? `${it.actual} ${it.unit || "mm"}` : "—";
        const gm = shotPack.geomMeta[it.id] || {};
        const geomPart = (gm.dirLabel || gm.relPosLabel) ? ` | 几何: ${gm.dirLabel || "—"} · 位置: ${gm.relPosLabel || "—"}` : "";
        return `#${no} | ${it.name || "未命名"}${geomPart} | 标称 ${nomStr} | 实测 ${actStr}`;
      }).join("\n");

      const anchorLines = manualAnchors.length
        ? "\n已知人工参考锚点（图1 0~1000 坐标系，仅供方向与比例参照）：\n" + manualAnchors.slice(0, 8).map(it => {
            const p = it.leftPin;
            const u = p.type === "line" ? (p.u1 + p.u2) / 2 : p.u;
            const vv = p.type === "line" ? (p.v1 + p.v2) / 2 : p.v;
            const up = rawBlueprintUVToUprightNorm(u, vv, cs.left.w, cs.left.h, cs.left.rot, cs.left.flipX);
            return `- #${it.globalIndex || it.index} ${it.name || ""} ≈ (${Math.round(up.nx * 1000)}, ${Math.round(up.ny * 1000)})`;
          }).join("\n")
        : "";

      const hasDual = !!shotPack.dataUrl;
      const prompt = [
        hasDual
          ? "你是精密光学计量与工程图纸识别专家。我会同时提供两张图片：\n- 【图1】：已横向摆正的工程图纸，四边及内部叠加了 0~1000 淡蓝色标定坐标网格（左上角 (0,0)，右下角 (1000,1000)）。\n- 【图2】：闪测仪实拍产品及各编号实测位置（蓝线=水平方向间距 X，橙线=竖直方向宽/高度 Y，绿圈/点=圆孔或特征点）。"
          : "你是精密光学计量与工程图纸识别专家。图片是已横向摆正的工程图纸，四边及内部叠加了 0~1000 淡蓝色标定坐标网格（左上角 (0,0)，右下角 (1000,1000)）。",
        "请严格按以下两步推理后输出 JSON：",
        "第一步（先认产品与朝向）：对比图2产品外轮廓（大窗/小窗/定位耳/双孔不对称性）在图1中找到对应的主视图（忽略剖视图 A-A/B-B/D-D，除非某尺寸仅在剖视图标注），判断图2相对图1主视图是否有左右/180°镜像翻转或旋转。",
        "第二步（几何+方向优先映射，严禁只凑数字）：",
        "1. 必须优先匹配【几何类型 + 测量方向 + 在产品上的相对位置】！例如：图2中标注为竖直方向 (Vertical Y) 的橙线必须对应图1的竖直尺寸/宽度，绝不能误标到数值巧合相近的水平尺寸上；",
        "2. 圆孔/直径项（如实测 ~1.29/1.30）常因倒角或加工余量与图纸标注（如 2-Ø1.53）有偏差，请按孔位左右关系直接标在对应孔标注或孔中心上；若图2相对图1左右翻转了 180°，请同步把左端特征映射到图1右端；",
        "3. 若某个实测项在图1上没有逐字印刷完全相同的数值（如组合间距或对称孔），请直接标在图1主视图上对应的几何特征位置（pinTarget 填 \"feature\"），不要轻易跳过；",
        "4. 所有返回的 (x, y) 坐标必须位于【图1】的 0~1000 坐标系内！",
        "仅输出一个合法 JSON 对象，不要包含解释文字：",
        '{"productSummary":"带一大一小双窗及双耳孔的金属框架","orientationRelation":"图2相对图1水平翻转180°（大窗在右）","mainViewBbox":[140,210,870,760],"pins":[{"index":1,"x":512,"y":318,"confidence":0.95,"pinTarget":"dimension","matchedText":"25.90±0.02","bpNom":25.90,"bpUp":0.02,"bpLow":-0.02,"reason":"总长对应图1主视图最外水平尺寸"}]}',
        "（可选）如在图1看清了该项标注公差，请同时填写 bpNom、bpUp、bpLow（如下公差填负数如 -0.02）；不确定可省略。",
        "待标点检测项清单：",
        itemLines + anchorLines
      ].join("\n");

      const invokeVlm = async (includeShotImg) => new Promise(resolve => {
        const cid = "vlm_pin_" + Date.now() + "_" + (includeShotImg ? "2" : "1");
        let buf = "", doneFlag = false;
        const prevCb = window.__aiVisionHook;
        const finish = (ok, txt) => {
          if (doneFlag) return;
          doneFlag = true;
          window.__aiVisionHook = prevCb;
          resolve({ ok, txt });
        };
        window.__aiVisionHook = { cid, onDelta: d => { buf += d; }, onDone: () => finish(true, buf), onErr: m => finish(false, m) };
        const content = [{ type: "text", text: prompt }, { type: "image_url", image_url: { url: bpDataUrl } }];
        if (includeShotImg && shotPack.dataUrl) content.push({ type: "image_url", image_url: { url: shotPack.dataUrl } });
        const msgs = [{ role: "user", content }];
        const reqCfg = { ...cfg, temperature: 0.1 };
        if (bridge) {
          bridgeRequest({ type: "aiChatStart", chatId: cid, config: reqCfg, messages: msgs }, 70000).then(r => {
            if (!r || !r.ok) finish(false, r?.message || "请求失败");
          });
        } else {
          fetch(aiNormalizeChatEndpoint(cfg.baseUrl), {
            method: "POST",
            headers: { "Content-Type": "application/json", ...(cfg.apiKey ? { Authorization: "Bearer " + cfg.apiKey } : {}) },
            body: JSON.stringify({ model: cfg.model, temperature: 0.1, messages: msgs, stream: false })
          }).then(r => r.json()).then(j => {
            if (j?.error?.message) finish(false, j.error.message);
            else finish(true, j?.choices?.[0]?.message?.content || "");
          }).catch(e => finish(false, e.message));
        }
        setTimeout(() => finish(false, "视觉模型响应超时（75s）"), 75000);
      });

      let rawReply = "";
      if (hasMock) {
        rawReply = opts.mockResponseText;
      } else {
        let aiRes = await invokeVlm(hasDual);
        // 若部分旧模型接口限制单图，自动降级为单图 + 丰富 .jx 几何语义描述重试一次
        if (!aiRes.ok && hasDual && /only.*one.*image|max.*image|multiple.*image|too many image/i.test(String(aiRes.txt || ""))) {
          aiRes = await invokeVlm(false);
        }
        if (!aiRes.ok) {
          const errMsg = String(aiRes.txt || "识别失败");
          if (/image|vision|multimodal|content.*array|unsupported/i.test(errMsg)) {
            await setAiDrawerOpen(true);
            setAiCfgOpen(true);
            setAiCfgStatus("err", "当前模型不支持看图，请切换为 DeepSeek deepseek-flash / qwen-vl-max / gemini-2.5-flash / gpt-4o / glm-4v-plus");
            toast("当前 AI 模型不支持图片识别，请在右侧切换多模态视觉模型");
          } else {
            toast(`AI 自动标点失败：${errMsg}`);
          }
          return { ok: false, reason: "api_error", message: errMsg, rot: cs.left.rot || 0 };
        }
        rawReply = aiRes.txt || "";
      }

      // 阶段 4：解析 JSON、逆映射回原图归一化 UV 并标记 source: "ai"
      const cleaned = String(rawReply).replace(/```(?:json)?/gi, "").replace(/```/g, "").trim();
      let parsed = null;
      const objMatch = cleaned.match(/\{[\s\S]*\}/);
      const arrMatch = cleaned.match(/\[[\s\S]*\]/);
      try {
        if (objMatch) parsed = JSON.parse(objMatch[0]);
        else if (arrMatch) parsed = JSON.parse(arrMatch[0]);
      } catch {}
      const list = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.pins) ? parsed.pins : []);
      if (!list.length) {
        toast("视觉模型未返回有效标点坐标，可放大图纸后重试或手动点击落点");
        return { ok: false, reason: "empty_pins", rot: cs.left.rot || 0, rawReply };
      }

      const productSummary = typeof parsed?.productSummary === "string" ? parsed.productSummary.trim() : "";
      const orientationRelation = typeof parsed?.orientationRelation === "string" ? parsed.orientationRelation.trim() : "";

      let applied = 0;
      let firstPinned = null;
      const mapped = [];
      for (const entry of list) {
        if (!entry || typeof entry !== "object") continue;
        const conf = entry.confidence != null ? Number(entry.confidence) : null;
        if (conf != null && Number.isFinite(conf) && conf < 0.30) continue;
        const rx = Number(entry.x), ry = Number(entry.y);
        if (!Number.isFinite(rx) || !Number.isFinite(ry)) continue;
        const idxNum = Number(entry.index);
        if (!Number.isFinite(idxNum)) continue;
        const item = targets.find(it => Number(it.globalIndex) === idxNum || Number(it.index) === idxNum)
          || targets.find(it => it.id === v.items[idxNum - 1]?.id)
          || null;
        if (!item) continue;
        const nx = clamp(rx > 1.05 ? rx / 1000 : rx, 0.005, 0.995);
        const ny = clamp(ry > 1.05 ? ry / 1000 : ry, 0.005, 0.995);
        const rawUv = uprightNormToRawBlueprintUV(nx, ny, cs.left.w, cs.left.h, cs.left.rot, cs.left.flipX);
        const rawMatched = String(entry.matchedText || "").slice(0, 60);
        let bpTol = null;
        const bNom = Number(entry.bpNom), bUp = Number(entry.bpUp), bLow = Number(entry.bpLow);
        if (Number.isFinite(bUp) && Number.isFinite(bLow) && (bUp !== 0 || bLow !== 0)) {
          bpTol = {
            nom: Number.isFinite(bNom) ? round(bNom, 4) : null,
            up: round(Math.abs(bUp), 4),
            low: round(bLow > 0 ? -bLow : bLow, 4),
            text: rawMatched || `${Number.isFinite(bNom) ? bNom : ""} +${Math.abs(bUp)}/${bLow > 0 ? -bLow : bLow}`
          };
        } else if (rawMatched) {
          const symM = rawMatched.match(/(\d+(?:\.\d+)?)?\s*[±]\s*(\d+(?:\.\d+)?)/);
          const asymM = !symM ? rawMatched.match(/(\d+(?:\.\d+)?)?\s*\+(\d+(?:\.\d+)?)\s*\/\s*-(\d+(?:\.\d+)?)/) : null;
          if (symM) {
            const tv = Number(symM[2]);
            if (Number.isFinite(tv) && tv > 0) bpTol = { nom: symM[1] ? Number(symM[1]) : null, up: round(tv, 4), low: round(-tv, 4), text: rawMatched };
          } else if (asymM) {
            const tu = Number(asymM[2]), tl = Number(asymM[3]);
            if (Number.isFinite(tu) && Number.isFinite(tl)) bpTol = { nom: asymM[1] ? Number(asymM[1]) : null, up: round(tu, 4), low: round(-tl, 4), text: rawMatched };
          }
        }
        if (bpTol) item.bpTol = bpTol;
        item.leftPin = {
          type: "point",
          u: Number(rawUv.u.toFixed(5)),
          v: Number(rawUv.v.toFixed(5)),
          source: "ai",
          matchedText: rawMatched,
          reason: String(entry.reason || "").slice(0, 100)
        };
        if (!firstPinned) firstPinned = item;
        applied++;
        mapped.push({ id: item.id, index: item.globalIndex || item.index || idxNum, nx, ny, u: item.leftPin.u, v: item.leftPin.v, matchedText: item.leftPin.matchedText, reason: item.leftPin.reason });
      }

      if (!applied) {
        toast("模型返回的编号未能匹配当前检测项，请核对数据表或手动落点");
        return { ok: false, reason: "no_match", rot: cs.left.rot || 0 };
      }

      if (firstPinned) cs.activeItemId = firstPinned.id;
      renderAll();
      recordHistory(`AI 自动标点（${applied} 项）`, "ai-pin");
      if (firstPinned) {
        focusLeftBlueprintForItem(firstPinned);
        renderPanePins("left");
        updateTransforms();
      }
      schedulePreviewRefresh();
      scheduleAutoSave();
      const shortProd = productSummary ? `识别「${productSummary.slice(0, 18)}${productSummary.length > 18 ? "…" : ""}」· ` : "";
      const oriTip = orientationRelation ? `（${orientationRelation.slice(0, 20)}${orientationRelation.length > 20 ? "…" : ""}）` : "";
      const mirrorHint = /左右镜像|水平翻转|镜像翻转|mirror/i.test(orientationRelation)
        ? " · 检测到左右镜像，可点右屏「⇄ 镜像」一键翻正"
        : "";
      toast(`✦ ${shortProd}已完成标点 ${applied}/${targets.length} 项${oriTip}${mirrorHint}`, mirrorHint ? 5600 : 4200);
      return { ok: true, applied, total: targets.length, rot: cs.left.rot || 0, productSummary, orientationRelation, mirrorDetected: !!mirrorHint, mapped, dualImage: hasDual };
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = prevLabel; }
    }
  }

  function computeTwoPointAlignment(applyToView = true) {
    const v = activeView();
    if (!cs.left.w || !v.right.w) { toast("请先同时载入客户图纸与本面测量截图"); return null; }
    const pairs = v.items.filter(it => it.leftPin && it.rightPin && (!it.shotId || it.shotId === v.activeShotId));
    if (pairs.length < 2) { toast(`【${v.name}】需至少 2 组双屏配对点（当前 ${pairs.length} 组）`); return null; }
    const flipSign = v.right.flipX ? -1 : 1;
    const ptsL = [], ptsR = [];
    for (const it of pairs) {
      const lu = it.leftPin.type === "line" ? (it.leftPin.u1 + it.leftPin.u2) / 2 : it.leftPin.u;
      const lv = it.leftPin.type === "line" ? (it.leftPin.v1 + it.leftPin.v2) / 2 : it.leftPin.v;
      const ru = it.rightPin.type === "line" ? (it.rightPin.u1 + it.rightPin.u2) / 2 : it.rightPin.u;
      const rv = it.rightPin.type === "line" ? (it.rightPin.v1 + it.rightPin.v2) / 2 : it.rightPin.v;
      ptsL.push({ x: lu * cs.left.w - cs.left.w / 2, y: lv * cs.left.h - cs.left.h / 2 });
      ptsR.push({ x: flipSign * (ru * v.right.w - v.right.w / 2), y: rv * v.right.h - v.right.h / 2 });
    }
    let cLx = 0, cLy = 0, cRx = 0, cRy = 0;
    for (let i = 0; i < ptsL.length; i++) { cLx += ptsL[i].x; cLy += ptsL[i].y; cRx += ptsR[i].x; cRy += ptsR[i].y; }
    cLx /= ptsL.length; cLy /= ptsL.length; cRx /= ptsR.length; cRy /= ptsR.length;
    let numA = 0, numB = 0, denom = 0;
    for (let i = 0; i < ptsL.length; i++) {
      const lx = ptsL[i].x - cLx, ly = ptsL[i].y - cLy, rx = ptsR[i].x - cRx, ry = ptsR[i].y - cRy;
      numA += rx * lx + ry * ly; numB += rx * ly - ry * lx; denom += rx * rx + ry * ry;
    }
    if (denom < 1e-4) { toast("配对点距离过近，请绑定间距更远的两组点"); return null; }
    const a = numA / denom, b = numB / denom, scaleRtoL = Math.hypot(a, b);
    const rotDeg = Number((Math.atan2(b, a) * 180 / Math.PI).toFixed(1));
    v.align = { a, b, cLx, cLy, cRx, cRy, scaleRtoL, scaleLtoR: 1 / Math.max(1e-6, scaleRtoL), rotDeg, flipX: !!v.right.flipX, pairs: pairs.length };

    if (applyToView) {
      v.right.rot = rotDeg;
      v.right.scale = clamp(cs.left.scale * scaleRtoL, 0.08, 12);
      const lxS = cs.left.tx + cLx * cs.left.scale, lyS = cs.left.ty + cLy * cs.left.scale;
      const rad = rotDeg * Math.PI / 180;
      v.right.tx = lxS - (cRx * Math.cos(rad) - cRy * Math.sin(rad)) * v.right.scale;
      v.right.ty = lyS - (cRx * Math.sin(rad) + cRy * Math.cos(rad)) * v.right.scale;
      cs.syncView = true;
      updateTransforms(); renderControls();
      toast(`【${v.name}】两点自动对齐完成（旋转 ${rotDeg}° · 后续点左图将自动预测右图位置）`);
      recordHistory(`两点自动对齐（${rotDeg}°）`);
      scheduleAutoSave();
    }
    return v.align;
  }

  function predictRightUV(leftPin, unclamped = false) {
    const v = activeView();
    if (!v.align || !leftPin || !cs.left.w || !v.right.w || !!v.align.flipX !== !!v.right.flipX) return null;
    const lu = leftPin.type === "line" ? (leftPin.u1 + leftPin.u2) / 2 : leftPin.u;
    const lv = leftPin.type === "line" ? (leftPin.v1 + leftPin.v2) / 2 : leftPin.v;
    const dx = lu * cs.left.w - cs.left.w / 2 - v.align.cLx, dy = lv * cs.left.h - cs.left.h / 2 - v.align.cLy;
    const d2 = v.align.a * v.align.a + v.align.b * v.align.b;
    if (d2 < 1e-8) return null;
    const rx = (v.align.a * dx + v.align.b * dy) / d2 + v.align.cRx;
    const ry = (-v.align.b * dx + v.align.a * dy) / d2 + v.align.cRy;
    const u = ((v.right.flipX ? -rx : rx) + v.right.w / 2) / v.right.w;
    const vy = (ry + v.right.h / 2) / v.right.h;
    if (unclamped) return { u, v: vy };
    if (u < -0.08 || u > 1.08 || vy < -0.08 || vy > 1.08) return null;
    return { u: clamp(u, 0, 1), v: clamp(vy, 0, 1) };
  }

  function predictLeftUV(rightPin, unclamped = false) {
    const v = activeView();
    if (!v.align || !rightPin || !cs.left.w || !v.right.w || !!v.align.flipX !== !!v.right.flipX) return null;
    const ru = rightPin.type === "line" ? (rightPin.u1 + rightPin.u2) / 2 : rightPin.u;
    const rv = rightPin.type === "line" ? (rightPin.v1 + rightPin.v2) / 2 : rightPin.v;
    const rx = (v.right.flipX ? -1 : 1) * (ru * v.right.w - v.right.w / 2) - v.align.cRx;
    const ry = (rv * v.right.h - v.right.h / 2) - v.align.cRy;
    const lx = (v.align.a * rx - v.align.b * ry) + v.align.cLx;
    const ly = (v.align.b * rx + v.align.a * ry) + v.align.cLy;
    const u = (lx + cs.left.w / 2) / cs.left.w;
    const vy = (ly + cs.left.h / 2) / cs.left.h;
    if (unclamped) return { u, v: vy };
    if (u < -0.08 || u > 1.08 || vy < -0.08 || vy > 1.08) return null;
    return { u: clamp(u, 0, 1), v: clamp(vy, 0, 1) };
  }

  /* ========================================================================
     4. 表格解析（支持 10×36 宽表、空行/空列跳过、角度 °、单轮超差预警）
     ======================================================================== */
  function splitDelimitedRows(raw) {
    // 关键：严禁对整段文本调用 .trim()，否则第一行前面的 \t 空列会被吞掉导致表头整体左移！
    const text = String(raw || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    if (!text.trim()) return [];
    const lines = text.split("\n").filter(l => l.trim().length > 0);
    const hasTab = lines.slice(0, 10).some(l => l.includes("\t"));
    return lines.map(line => {
      if (hasTab) return line.split("\t").map(c => c.trim());
      const out = []; let cur = "", inQ = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') { if (inQ && line[i + 1] === '"') { cur += '"'; i++; } else inQ = !inQ; }
        else if ((ch === "," || ch === "，") && !inQ) { out.push(cur.trim()); cur = ""; }
        else cur += ch;
      }
      out.push(cur.trim());
      return out;
    }).filter(r => r.some(c => c !== ""));
  }

  function toNum(s) {
    const t = String(s ?? "").replace(/[^\d.+\-eE]/g, "");
    if (!t || t === "-" || t === "+" || t === ".") return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
  }

  function buildMeasuredItem({ index, name, nom, up, low, actual, trials, forcedStatus, note }) {
    const cleanName = String(name || `尺寸 ${index}`).trim();
    const unit = detectUnit(cleanName);
    const tList = Array.isArray(trials) ? trials.filter(x => Number.isFinite(x)) : [];
    let mean = actual, min = actual, max = actual, range = 0, sigma6 = 0;
    if (tList.length >= 1) {
      mean = tList.reduce((a, b) => a + b, 0) / tList.length;
      min = Math.min(...tList); max = Math.max(...tList); range = max - min;
      if (tList.length >= 2) {
        sigma6 = 6 * Math.sqrt(tList.reduce((s, v) => s + (v - mean) ** 2, 0) / (tList.length - 1));
      }
    }
    const tolUp = up ?? 0.05, tolLow = low ?? -0.05;
    const tolSpan = Math.max(1e-6, tolUp - tolLow);
    const refVal = mean;
    let tolUsagePct = null;
    if (tList.length >= 2) {
      tolUsagePct = (range / tolSpan) * 100;
    } else if (refVal !== null && nom !== null) {
      const dev0 = refVal - nom;
      const sideLim = dev0 >= 0 ? Math.abs(tolUp) : Math.abs(tolLow);
      if (sideLim > 1e-9) tolUsagePct = (Math.abs(dev0) / sideLim) * 100;
    }
    const outTrials = (nom !== null && tList.length >= 2)
      ? tList.map((v, i) => ({ i: i + 1, v })).filter(x => x.v > nom + tolUp + 1e-9 || x.v < nom + tolLow - 1e-9)
      : [];

    let status = "PENDING";
    if (forcedStatus && /不可测|UNMEAS/i.test(forcedStatus)) status = "UNMEAS";
    else if (forcedStatus && /风险|正光|RISK/i.test(forcedStatus)) status = "RISK";
    else if (refVal !== null && nom !== null) {
      const dev = refVal - nom;
      const inTol = dev <= tolUp + 1e-9 && dev >= tolLow - 1e-9;
      status = !inTol ? "NG" : (outTrials.length > 0 ? "RISK" : "OK");
    } else if (forcedStatus === "OK" || forcedStatus === "NG") status = forcedStatus;

    const ootStr = outTrials.length
      ? `；第 ${outTrials.slice(0, 6).map(x => "#" + x.i).join("、")}${outTrials.length > 6 ? " 等" : ""} 共 ${outTrials.length} 次超公差`
      : "";
    const autoNote = note || (
      nom === 0 && refVal !== null && Math.abs(refVal) > 0.01
        ? "表列标准值为 0（疑似编程未填名义值导致的假 NG），建议核对图纸。"
        : (tList.length >= 2
          ? `${tList.length} 次均值 ${mean.toFixed(4)} ${unit}，极差 ${range.toFixed(4)} ${unit}（占公差 ${tolUsagePct.toFixed(1)}%）${ootStr}。`
          : (refVal !== null ? `实测 ${refVal.toFixed(4)} ${unit}，偏差 ${(refVal - nom >= 0 ? "+" : "") + (refVal - nom).toFixed(4)} ${unit}。` : "待绑定实测数据。"))
    );

    const built = {
      id: nextItemId(), index, globalIndex: index, name: cleanName, unit,
      nom: round(nom, 4) ?? 0, up: round(tolUp, 4), low: round(tolLow, 4),
      actual: round(refVal, 4), mean: round(mean, 4), min: round(min, 4), max: round(max, 4),
      range: round(range, 4), sigma6: round(sigma6, 4),
      tolUsagePct: tolUsagePct == null ? null : round(tolUsagePct, 1),
      outOfTolCount: outTrials.length,
      trials: tList.map(v => round(v, 4)),
      status, note: autoNote, leftPin: null, rightPin: null, shotId: "",
      tolSource: "table", tolWarning: ""
    };
    built.tolWarning = detectTolMismatch(built);
    if (built.tolWarning && !note) built.note = `${autoNote} ⚠ ${built.tolWarning}。`;
    return built;
  }

  function parseTableIntoView(view, rawText, mergePins = true) {
    const rows = splitDelimitedRows(rawText);
    if (rows.length < 2) return { ok: false, message: "表格有效行少于 2 行" };

    let stdRowIdx = -1, upRowIdx = -1, lowRowIdx = -1;
    for (let i = 0; i < Math.min(30, rows.length); i++) {
      const joined = rows[i].join("|");
      if (/标准值|名义值|Nominal|Standard/i.test(joined) && stdRowIdx < 0) stdRowIdx = i;
      if (/上公差|上偏差|Upper|USL|\+Tol/i.test(joined) && upRowIdx < 0) upRowIdx = i;
      if (/下公差|下偏差|Lower|LSL|-Tol/i.test(joined) && lowRowIdx < 0) lowRowIdx = i;
    }

    const parsedItems = [];
    let maxTrials = 0;

    if (stdRowIdx >= 0 && rows[stdRowIdx].length >= 4) {
      // 优先选择含「元素名称」的行（兼容二次元表格：第1行 元素名称 Y距离1/直径1，第2行 尺寸名称 Y距离/直径，第3行 标准值）
      let nameRowIdx = Math.max(0, stdRowIdx - 1);
      for (let r = stdRowIdx - 1; r >= 0; r--) {
        if (/元素名称/i.test(rows[r].join("|"))) { nameRowIdx = r; break; }
      }
      const nameRow = rows[nameRowIdx];
      const stdRow = rows[stdRowIdx];
      const upRow = upRowIdx >= 0 ? rows[upRowIdx] : [];
      const lowRow = lowRowIdx >= 0 ? rows[lowRowIdx] : [];

      let startCol = 0;
      for (let c = 0; c < stdRow.length; c++) {
        if (/标准值|名义值|Nominal|Standard/i.test(stdRow[c])) { startCol = c + 1; break; }
      }
      if (startCol === 0) {
        for (let c = 0; c < stdRow.length; c++) { if (toNum(stdRow[c]) !== null) { startCol = c; break; } }
      }

      // 动态校准表头行与标准值行的列起点（即使手动复制 Excel 漏选首行左侧空列也不会错位）
      let nameStartCol = startCol;
      if (nameRow && nameRow !== stdRow) {
        let lblCol = -1;
        for (let c = 0; c < nameRow.length; c++) {
          if (/^(元素名称|尺寸名称|内容|项目|名称|特征|尺寸|类别|类型|Item|Name|Feature|Type|Category)$/i.test(nameRow[c])) lblCol = c;
          else if (lblCol < 0 && /^(序号|No\.?|Index)$/i.test(nameRow[c])) lblCol = c;
        }
        if (lblCol >= 0) nameStartCol = lblCol + 1;
      }

      let upStartCol = startCol;
      if (upRow && upRow.length) {
        for (let c = 0; c < upRow.length; c++) {
          if (/上公差|上偏差|Upper|USL|\+Tol/i.test(upRow[c])) { upStartCol = c + 1; break; }
        }
      }
      let lowStartCol = startCol;
      if (lowRow && lowRow.length) {
        for (let c = 0; c < lowRow.length; c++) {
          if (/下公差|下偏差|Lower|LSL|-Tol/i.test(lowRow[c])) { lowStartCol = c + 1; break; }
        }
      }

      const itemColSpan = Math.max(0, stdRow.length - startCol);
      const trialRows = [];
      for (let r = Math.max(stdRowIdx, upRowIdx, lowRowIdx) + 1; r < rows.length; r++) {
        const row = rows[r];
        if (/最大值|最小值|极差|均值|平均|Max|Min|Range|Avg|Mean/i.test(row.join("|"))) continue;
        let trStartCol = -1;
        const maxScan = Math.min(row.length - 1, startCol + 3);
        for (let c = 0; c <= maxScan; c++) {
          if (/^(测量值|实测值|实测|测量|测试值|检测值|数据|Measured|Actual|Meas\.?|Trial|Sample|Run|第?\d+次|#\d+)$/i.test(row[c])) {
            trStartCol = c + 1;
          }
        }
        if (trStartCol < 0) {
          trStartCol = startCol;
          if (toNum(row[trStartCol]) === null && trStartCol + 1 < row.length && row.length >= stdRow.length + 1 && toNum(row[trStartCol + 1]) !== null) {
            trStartCol = startCol + 1;
          }
        }
        let numCnt = 0;
        for (let offset = 0; offset < itemColSpan; offset++) {
          if (toNum(row[trStartCol + offset]) !== null) numCnt++;
        }
        if (numCnt >= 1) trialRows.push({ row, startCol: trStartCol });
      }

      for (let c = startCol; c < stdRow.length; c++) {
        const offset = c - startCol;
        const nom = toNum(stdRow[c]);
        const nameCol = nameStartCol + offset;
        const rawName = (nameRow[nameCol] || "").trim();
        if (!rawName && nom === null) continue;
        const up = toNum(upRow[upStartCol + offset]) ?? 0.05;
        let low = toNum(lowRow[lowStartCol + offset]);
        if (low === null) low = -Math.abs(up);
        if (low > 0) low = -low;
        const trials = [];
        for (const tr of trialRows) { const val = toNum(tr.row[tr.startCol + offset]); if (val !== null) trials.push(val); }
        maxTrials = Math.max(maxTrials, trials.length);
        parsedItems.push(buildMeasuredItem({
          index: parsedItems.length + 1, name: rawName || `尺寸 ${parsedItems.length + 1}`,
          nom: nom ?? (trials[0] ?? 0), up, low, actual: trials.length ? trials[trials.length - 1] : null, trials
        }));
      }
    } else {
      const hdr = rows[0].map(h => h.toLowerCase());
      const findCol = re => hdr.findIndex(h => re.test(h));
      let cName = findCol(/名称|特征|尺寸|项目|编号|symbol|name|feature|dim/i);
      let cNom = findCol(/标准|名义|理论|标称|typ|nom|standard|target/i);
      let cUp = findCol(/上公差|上偏|usl|upper|max|\+tol/i);
      let cLow = findCol(/下公差|下偏|lsl|lower|min|-tol/i);
      let cAct = findCol(/实测|测量|均值|平均|actual|meas|mean|avg|value/i);
      let cSt = findCol(/判定|结论|状态|ok|status|result/i);
      let cNote = findCol(/说明|备注|风险|note|remark/i);
      const hasHdr = (cName >= 0 || cNom >= 0 || cAct >= 0);
      if (cName < 0) cName = 0; if (cNom < 0) cNom = 1;
      if (cUp < 0 && rows[0].length >= 4) cUp = 2;
      if (cLow < 0 && rows[0].length >= 5) cLow = 3;
      if (cAct < 0 && rows[0].length >= 3) cAct = Math.min(rows[0].length - 1, cLow >= 0 ? 4 : 2);

      for (let r = hasHdr ? 1 : 0; r < rows.length; r++) {
        const row = rows[r];
        const name = (row[cName] || `尺寸 ${parsedItems.length + 1}`).trim();
        const nom = toNum(row[cNom]);
        let up = cUp >= 0 ? toNum(row[cUp]) : null, low = cLow >= 0 ? toNum(row[cLow]) : null;
        if (hasHdr && cUp >= 0 && /max|上限/i.test(hdr[cUp]) && nom !== null && up !== null && up > nom * 0.5 && up !== 0) up = round(up - nom, 4);
        if (hasHdr && cLow >= 0 && /min|下限/i.test(hdr[cLow]) && nom !== null && low !== null && low >= 0 && low <= nom) low = round(low - nom, 4);
        up = up ?? 0.05; low = low ?? -Math.abs(up); if (low > 0) low = -low;
        const actual = cAct >= 0 ? toNum(row[cAct]) : null;
        const trials = actual !== null ? [actual] : [];
        maxTrials = Math.max(maxTrials, trials.length);
        parsedItems.push(buildMeasuredItem({
          index: parsedItems.length + 1, name, nom: nom ?? actual ?? 0, up, low, actual, trials,
          forcedStatus: cSt >= 0 ? (row[cSt] || "").trim().toUpperCase() : "",
          note: cNote >= 0 ? (row[cNote] || "").trim() : ""
        }));
      }
    }

    if (!parsedItems.length) return { ok: false, message: "未从表格中识别到尺寸列" };
    const hadExplicitTolRows = stdRowIdx >= 0 ? (upRowIdx >= 0 || lowRowIdx >= 0) : true;
    const allDefault001 = parsedItems.length > 0 && parsedItems.every(it => Math.abs((it.up ?? 0) - 0.01) < 1e-6 && Math.abs((it.low ?? 0) + 0.01) < 1e-6);
    const allDefault005 = parsedItems.length > 0 && !hadExplicitTolRows && parsedItems.every(it => Math.abs((it.up ?? 0) - 0.05) < 1e-6 && Math.abs((it.low ?? 0) + 0.05) < 1e-6);
    const tblTolSource = allDefault005 ? "default_fallback" : (allDefault001 ? "default_machine" : "table");
    parsedItems.forEach(it => {
      it.tolSource = tblTolSource;
      it.tolWarning = detectTolMismatch(it);
    });
    if (mergePins && view.items.length) {
      parsedItems.forEach((it, idx) => {
        const prev = view.items.find(x => x.name === it.name) || view.items[idx];
        if (prev) {
          if (prev.leftPin) it.leftPin = prev.leftPin;
          if (prev.rightPin) { it.rightPin = prev.rightPin; it.shotId = prev.shotId || view.activeShotId; }
          if (prev.bpTol) it.bpTol = prev.bpTol;
        }
      });
    }
    view.items = parsedItems;
    view.maxTrials = maxTrials;
    view.rawTableText = rawText;
    view.smartZeroIds = parsedItems.filter(it => it.nom === 0 && it.actual !== null && Math.abs(it.actual) > 0.01).map(it => it.id);
    return { ok: true, count: parsedItems.length, maxTrials };
  }

  function recalcItem(it) {
    const tolSpan = Math.max(1e-6, (it.up ?? 0.05) - (it.low ?? -0.05));
    if (it.trials && it.trials.length >= 2) {
      const mean = it.trials.reduce((a, b) => a + b, 0) / it.trials.length;
      const min = Math.min(...it.trials), max = Math.max(...it.trials), range = max - min;
      const sd = Math.sqrt(it.trials.reduce((s, v) => s + (v - mean) ** 2, 0) / (it.trials.length - 1));
      it.mean = round(mean, 4); it.actual = it.mean; it.min = round(min, 4); it.max = round(max, 4);
      it.range = round(range, 4); it.sigma6 = round(6 * sd, 4); it.tolUsagePct = round((range / tolSpan) * 100, 1);
      it.outOfTolCount = it.trials.filter(v => v > it.nom + it.up + 1e-9 || v < it.nom + it.low - 1e-9).length;
    } else if (it.actual != null) {
      it.mean = it.actual; it.min = it.actual; it.max = it.actual; it.range = 0; it.outOfTolCount = 0;
      if (it.nom != null) {
        const dev0 = it.actual - it.nom;
        const sideLim = dev0 >= 0 ? Math.abs(it.up ?? 0.05) : Math.abs(it.low ?? -0.05);
        it.tolUsagePct = sideLim > 1e-9 ? round((Math.abs(dev0) / sideLim) * 100, 1) : null;
      } else {
        it.tolUsagePct = null;
      }
    }
    it.tolWarning = detectTolMismatch(it);
    if (it.status !== "UNMEAS" && it.actual != null && it.nom != null) {
      const dev = it.actual - it.nom, inTol = dev <= it.up + 1e-9 && dev >= it.low - 1e-9;
      if (!inTol) it.status = "NG"; else if (it.outOfTolCount > 0) it.status = "RISK"; else if (it.status !== "RISK") it.status = "OK";
    }
  }

  /* ========================================================================
     5. 素材载入（截图入本面素材库 / 图纸共享 / 表格入本面）+ 离线 OCR
     ======================================================================== */
  function readFileAsDataUrl(file) {
    // 浏览器端直接拖入 20MB 原始 BMP 时，保持原像素尺寸无损坐标转为 WebP（~500KB），避免卡顿与报告臃肿
    if (file && (/\.bmp$/i.test(file.name || "") || file.type === "image/bmp")) {
      return new Promise((res, rej) => {
        const objUrl = URL.createObjectURL(file);
        const im = new Image();
        im.onload = () => {
          try {
            const cv = document.createElement("canvas");
            cv.width = im.naturalWidth || im.width;
            cv.height = im.naturalHeight || im.height;
            cv.getContext("2d").drawImage(im, 0, 0);
            URL.revokeObjectURL(objUrl);
            res(cv.toDataURL("image/webp", 0.90));
          } catch {
            URL.revokeObjectURL(objUrl);
            const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => rej(new Error("读取失败")); fr.readAsDataURL(file);
          }
        };
        im.onerror = () => {
          URL.revokeObjectURL(objUrl);
          const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => rej(new Error("读取失败")); fr.readAsDataURL(file);
        };
        im.src = objUrl;
      });
    }
    return new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => rej(new Error("读取失败")); fr.readAsDataURL(file); });
  }

  function readFileAsText(file) {
    return new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result || "")); fr.onerror = () => rej(new Error("读取失败")); fr.readAsText(file, "utf-8"); });
  }

  /* ========================================================================
     5.5 闪测仪 .jx 程序文件纯本地 XML 解析、自动关联表格与一键生成检测项
     ======================================================================== */
  const JX_COLORS = {
    Line: "#33d17a", Distance: "#ffa500", XDistance: "#ffa500", YDistance: "#ffa500",
    Angle: "#00e5ff", Point: "#ff5252",
    Circle: "#33d17a", Arc: "#33d17a", CircleArc: "#33d17a", Ellipse: "#33d17a", Rectangle: "#33d17a", Ring: "#33d17a"
  };

  function jxDirectChild(el, tag) {
    for (const c of el.children || []) { if (c.tagName === tag) return c; }
    return null;
  }
  function jxTextOf(el, tag, def = "") {
    const c = jxDirectChild(el, tag);
    return (c && c.textContent != null) ? c.textContent.trim() : def;
  }
  // 兼容 <radius>1.2</radius> 与 <radius><double>1.2</double></radius>（避开手册第 1 个坑）
  function jxScalarOf(el, tag) {
    const node = jxDirectChild(el, tag);
    if (!node) return null;
    if (node.children.length === 0) {
      const t = (node.textContent || "").trim();
      return t ? Number(t) : null;
    }
    for (const sub of node.querySelectorAll("*")) {
      const t = (sub.textContent || "").trim();
      if (t && !isNaN(Number(t))) return Number(t);
    }
    return null;
  }

  function parseJxXmlText(xmlText, fileName, refWHint = 0, refHHint = 0) {
    const clean = String(xmlText || "").replace(/^\uFEFF/, "").trim();
    const doc = new DOMParser().parseFromString(clean, "application/xml");
    if (doc.querySelector("parsererror")) throw new Error("XML 格式无效，请确认是闪测仪保存的 .jx 程序文件");

    // 1) 解析 ProcessListModelInfo 里的真实毫米实测值、标准值与上下公差（按 Id 与 Name 双索引）
    const procById = new Map(), procByName = new Map();
    const procNodes = doc.querySelectorAll("ProcessListModelInfo > ProcessListModel");
    procNodes.forEach(pm => {
      const pid = parseInt(jxTextOf(pm, "Id", "0"), 10);
      const pname = jxTextOf(pm, "Name", "");
      const ptype = jxTextOf(pm, "Type", "");
      const metrics = [];
      pm.querySelectorAll("DataList > MeasurementDataModel").forEach(md => {
        const key = jxTextOf(md, "Key");
        const sizeName = jxTextOf(md, "SizeName") || key;
        const mv = Number(jxTextOf(md, "MeasureValue", "NaN"));
        const sv = Number(jxTextOf(md, "StandardValue", "NaN"));
        const up = Number(jxTextOf(md, "UpTolerance", "0.01"));
        const dn = Number(jxTextOf(md, "DownTolerance", "0.01"));
        const isSel = jxTextOf(md, "IsSelected").toLowerCase() === "true";
        const isDisp = jxTextOf(md, "Isdisply").toLowerCase() === "true";
        if (key && Number.isFinite(mv)) {
          metrics.push({ key, sizeName, value: mv, std: Number.isFinite(sv) ? sv : mv, up: Number.isFinite(up) ? Math.abs(up) : 0.01, down: Number.isFinite(dn) ? Math.abs(dn) : 0.01, selected: isSel || isDisp });
        }
      });
      const rec = { id: pid, name: pname, type: ptype, metrics };
      if (pid > 0) procById.set(pid, rec);
      if (pname) procByName.set(pname, rec);
    });

    // 2) 解析 drawListInfo > DrawElementModel（核心几何与原图像素坐标）
    let drawNodes = [...doc.querySelectorAll("drawListInfo > DrawElementModel")];
    if (!drawNodes.length) drawNodes = [...doc.getElementsByTagName("DrawElementModel")];

    const elements = [];
    const scaleSamples = [];
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const ctrlBrand = (doc.querySelector("SavedControllerBrand")?.textContent || "").trim();
    const is2dCmm = /uwc/i.test(ctrlBrand);
    const jxBool = (tag) => {
      const node = doc.querySelector(tag);
      return node ? /^true$/i.test((node.textContent || "").trim()) : false;
    };
    const isMirrored = jxBool("IsMirrored");
    const templateMatchMirrored = jxBool("TemplateMatchMirrored");
    const hasImportedCadTolerance = jxBool("HasImportedCadTolerance");
    const lensMagNum = Number((doc.querySelector("LensMagnification")?.textContent || "").trim());
    const lensMag = Number.isFinite(lensMagNum) && lensMagNum > 0 ? lensMagNum : 0;
    let worldSpanMm = null;

    drawNodes.forEach((el, idx) => {
      const id = parseInt(jxTextOf(el, "id", String(idx + 1)), 10) || (idx + 1);
      const type = jxTextOf(el, "graphicType", "Unknown");
      const rawName = jxTextOf(el, "name", `元素${id}`);
      // 去除二次元/闪测仪名称尾部自带的实测数字（如 "Y距离1  17.5364" → baseName="Y距离1"）
      const nameValMatch = rawName.match(/^(.+?)\s{2,}([+-]?\d+(?:\.\d+)?)\s*(?:mm|°)?$/i);
      const name = nameValMatch ? nameValMatch[1].trim() : rawName;
      const nameEmbeddedVal = nameValMatch ? Number(nameValMatch[2]) : null;
      const points = [];
      const lp = jxDirectChild(el, "listPoint");
      if (lp) {
        lp.querySelectorAll("Point").forEach(pt => {
          const x = Number(jxTextOf(pt, "X", "0")) || 0;
          const y = Number(jxTextOf(pt, "Y", "0")) || 0;
          points.push({ x: +x.toFixed(3), y: +y.toFixed(3) });
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        });
      }
      const labels = [];
      const dnNode = jxDirectChild(el, "distanceName");
      if (dnNode) {
        dnNode.querySelectorAll("string").forEach(s => {
          const t = (s.textContent || "").trim();
          if (t) labels.push(t);
        });
      }
      const parents = [];
      const pNode = jxDirectChild(el, "ParentsIDs");
      if (pNode) {
        pNode.querySelectorAll("int").forEach(n => {
          const v = parseInt((n.textContent || "").trim(), 10);
          if (Number.isFinite(v)) parents.push(v);
        });
      }

      const radius = jxScalarOf(el, "radius");
      const radius1 = jxScalarOf(el, "radius1");
      const radius2 = jxScalarOf(el, "radius2");
      const startRadian = jxScalarOf(el, "startRadian");
      const endRadian = jxScalarOf(el, "endRadian");
      const angleDeg = Number(jxTextOf(el, "AxisAngleDegrees", "0")) || 0;

      if ((type === "Circle" || type === "CircleArc") && points.length >= 1 && radius) {
        minX = Math.min(minX, points[0].x - radius);
        minY = Math.min(minY, points[0].y - radius);
        maxX = Math.max(maxX, points[0].x + radius);
        maxY = Math.max(maxY, points[0].y + radius);
      }

      // 几何锚点与像素测值
      let cx = 0, cy = 0, pxVal = null;
      if ((type === "Circle" || type === "CircleArc") && points.length >= 1) {
        cx = points[0].x; cy = points[0].y;
        if (radius != null && radius > 0) pxVal = +(radius * 2).toFixed(3);
      } else if (points.length >= 2) {
        cx = points.reduce((s, p) => s + p.x, 0) / points.length;
        cy = points.reduce((s, p) => s + p.y, 0) / points.length;
        if (type === "Line" && points.length === 2) {
          pxVal = +Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y).toFixed(3);
        } else if ((type === "Distance" || type === "XDistance" || type === "YDistance") && points.length >= 4) {
          const l1 = Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y);
          const l2 = Math.hypot(points[3].x - points[2].x, points[3].y - points[2].y);
          pxVal = +((l1 + l2) / 2).toFixed(3);
        }
      } else if (points.length === 1) {
        cx = points[0].x; cy = points[0].y;
      }

      // 关联 ProcessListModelInfo 真实毫米值 & 标定反推
      const proc = procByName.get(rawName) || procByName.get(name) || procById.get(id) || null;
      let primary = null;
      if (proc && proc.metrics.length) {
        primary = proc.metrics.find(m => m.selected && !["X", "Y", "Z", "Points"].includes(m.key));
        if (!primary) {
          const prefKeys = type === "Circle" ? ["D", "R", "Roundness"]
            : (type === "Angle" ? ["Angle", "A"] : ["Distance", "Length", "L", "D", "W", "H"]);
          for (const k of prefKeys) {
            const hit = proc.metrics.find(m => m.key.toLowerCase() === k.toLowerCase() && Math.abs(m.value) > 1e-6);
            if (hit) { primary = hit; break; }
          }
        }
        if (primary && pxVal && pxVal > 10 && ["D", "Length", "L", "Distance"].includes(primary.key) && primary.value > 0) {
          scaleSamples.push(primary.value / pxVal);
        }
      }
      // distanceName 文本中提取数值（如 "距离1  79.1165"）
      let labelVal = nameEmbeddedVal;
      if (labelVal == null && labels[0]) {
        const lm = labels[0].match(/([+-]?\d+(?:\.\d+)?)\s*(?:mm|°)?\s*$/i);
        if (lm) labelVal = Number(lm[1]);
      }

      elements.push({
        id, name, type,
        color: JX_COLORS[type] || "#33d17a",
        points,
        radius: radius != null ? +radius.toFixed(4) : null,
        radius1: radius1 != null ? +radius1.toFixed(4) : null,
        radius2: radius2 != null ? +radius2.toFixed(4) : null,
        startRadian: startRadian != null ? +startRadian.toFixed(6) : null,
        endRadian: endRadian != null ? +endRadian.toFixed(6) : null,
        angleDeg: +angleDeg.toFixed(4),
        label: labels[0] || "",
        labels, parents,
        cx: +cx.toFixed(2), cy: +cy.toFixed(2),
        pxVal,
        mmVal: primary ? +primary.value.toFixed(4) : (labelVal != null ? +labelVal.toFixed(4) : null),
        mmKey: primary ? primary.sizeName : (type === "Angle" ? "角度" : (type === "Circle" ? "直径" : "尺寸")),
        mmStd: primary ? +primary.std.toFixed(4) : (labelVal != null ? +labelVal.toFixed(4) : null),
        mmUp: primary ? primary.up : 0.01,
        mmDown: primary ? primary.down : 0.01,
        unit: type === "Angle" ? "°" : "mm"
      });
    });

    // 标定比例 mm/px（优先采用 ProcessList 真实直径/长度反推中位数）
    let mmPerPx = 0;
    if (scaleSamples.length) {
      scaleSamples.sort((a, b) => a - b);
      mmPerPx = +scaleSamples[Math.floor(scaleSamples.length / 2)].toFixed(7);
    }
    // 解析 ProjectDataInfo > Tasks 模板示教锚点（RingCircle / LineInRect），用于当 drawListInfo 保存的是最后一次任意角度测量位姿时，
    // 精准反求「末次测量位姿 → 模板示教位姿」的 2D 刚体变换 (R, t)
    const taskAnchors = new Map();
    doc.querySelectorAll("ProjectDataInfo > Tasks > MeasureTaskDto").forEach(t => {
      const tid = parseInt(jxTextOf(t, "Id", "0"), 10);
      const ttype = jxTextOf(t, "Type", "");
      if (tid <= 0) return;
      if (ttype === "RingCircle") {
        const x = Number(jxTextOf(t, "RingCenterColOriginal", "0")), y = Number(jxTextOf(t, "RingCenterRowOriginal", "0"));
        if (x > 0 && y > 0) taskAnchors.set(tid, { x, y, w: 4 });
      } else if (ttype === "LineInRect") {
        const x = Number(jxTextOf(t, "LineInRectCol", "0")), y = Number(jxTextOf(t, "LineInRectRow", "0"));
        if (x > 0 && y > 0) taskAnchors.set(tid, { x, y, w: 1 });
      }
    });
    const rigidPairs = [];
    for (const el of elements) {
      const ta = taskAnchors.get(el.id);
      if (!ta) continue;
      if (el.type === "Circle" && el.points.length >= 1) rigidPairs.push({ src: el.points[0], dst: ta, w: 4 });
      else if (el.type === "Line" && el.points.length >= 2) {
        rigidPairs.push({ src: { x: (el.points[0].x + el.points[1].x) / 2, y: (el.points[0].y + el.points[1].y) / 2 }, dst: ta, w: 1 });
      }
    }
    const tplXform = fitJxRigid2D(rigidPairs);

    // 推断原始坐标系尺寸（区分闪测仪 1:1 全景像素 vs 二次元 UWC4000 大行程机台拼接坐标）
    const hasBounds = Number.isFinite(minX) && Number.isFinite(maxX) && maxX > minX;
    const isStageCoords = hasBounds && (is2dCmm || minX < -300 || minY < -300 || maxX > Math.max(refWHint, 5472) * 1.15 || maxY > Math.max(refHHint, 3648) * 1.15);
    let refW = 5472, refH = 3648;
    let worldSpanText = "";

    // 二次元（Uwc4000 等大行程机台）：drawListInfo 仅存各特征拍照时的局部相机像素（不含 XY 机台行程），
    // 真实全局工件坐标保存在 ProcessListModelInfo（毫米 X/Y/R/Length/Dir + Coordinates 基准变换）中，按其精准重建 1:1 CAD 全景！
    let rebuiltWorldMm = false;
    if (isStageCoords && procById.size > 0) {
      const mVal = (proc, key) => {
        const hit = proc?.metrics?.find(m => m.key === key);
        return hit && Number.isFinite(hit.value) ? hit.value : null;
      };
      // 查找工件坐标系建立节点（坐标1 / Coordinates）
      let coordId = -1, origX = 0, origY = 0, coordAngRad = 0;
      for (const el of elements) {
        if (el.type === "Coordinates") {
          const pr = procById.get(el.id);
          const ox = mVal(pr, "X"), oy = mVal(pr, "Y"), oa = mVal(pr, "Angle");
          if (ox != null && oy != null) {
            coordId = el.id; origX = ox; origY = oy;
            coordAngRad = ((oa || 0) * Math.PI) / 180;
            break;
          }
        }
      }
      const toWorkpieceMm = (id, x, y) => {
        if (coordId > 0 && id < coordId) {
          const dx = x - origX, dy = y - origY;
          const ca = Math.cos(-coordAngRad), sa = Math.sin(-coordAngRad);
          return { x: dx * ca - dy * sa, y: dx * sa + dy * ca };
        }
        return { x, y };
      };
      const toWorkpieceDirRad = (id, dirDeg) => {
        let d = (dirDeg || 0) * Math.PI / 180;
        if (coordId > 0 && id < coordId) d -= coordAngRad;
        return d;
      };

      const worldGeomById = new Map();
      let wMinX = Infinity, wMinY = Infinity, wMaxX = -Infinity, wMaxY = -Infinity;
      const pushWB = (x, y) => {
        if (!Number.isFinite(x) || !Number.isFinite(y)) return;
        if (x < wMinX) wMinX = x; if (x > wMaxX) wMaxX = x;
        if (y < wMinY) wMinY = y; if (y > wMaxY) wMaxY = y;
      };

      // 第一遍：按 ProcessListModelInfo 真实毫米坐标重建所有基础几何元素（圆 / 圆弧 / 直线 / 点 / 坐标）
      for (const el of elements) {
        const pr = procById.get(el.id);
        if (!pr) continue;
        // 坐标系节点本身即工件基准原点 (0, 0)，不能留作机台绝对坐标以免拉爆工件包围盒！
        if (el.type === "Coordinates") {
          worldGeomById.set(el.id, { kind: "Coordinates", cx: 0, cy: 0, pts: [{ x: 0, y: 0 }] });
          continue;
        }
        const px = mVal(pr, "X"), py = mVal(pr, "Y");
        if (px == null || py == null) continue;
        const wp = toWorkpieceMm(el.id, px, py);
        // CAD 世界坐标系 Y 轴朝上，画布 Y 轴朝下，取 wy = -wp.y
        const wx = wp.x, wy = -wp.y;
        if (el.type === "Circle" || el.type === "CircleArc") {
          const rMm = mVal(pr, "R") ?? (mVal(pr, "D") != null ? mVal(pr, "D") / 2 : null);
          if (rMm != null && rMm > 0) {
            worldGeomById.set(el.id, { kind: el.type, cx: wx, cy: wy, r: rMm, pts: [{ x: wx, y: wy }] });
            pushWB(wx - rMm, wy - rMm); pushWB(wx + rMm, wy + rMm);
          }
        } else if (el.type === "Line") {
          const lenMm = mVal(pr, "Length") ?? 10;
          const dirRad = toWorkpieceDirRad(el.id, mVal(pr, "Dir") ?? 0);
          const hx = (lenMm / 2) * Math.cos(dirRad), hy = -(lenMm / 2) * Math.sin(dirRad);
          const p0 = { x: wx - hx, y: wy - hy }, p1 = { x: wx + hx, y: wy + hy };
          worldGeomById.set(el.id, { kind: "Line", cx: wx, cy: wy, pts: [p0, p1], dirRad });
          pushWB(p0.x, p0.y); pushWB(p1.x, p1.y);
        } else if (el.type === "Point") {
          worldGeomById.set(el.id, { kind: el.type, cx: wx, cy: wy, pts: [{ x: wx, y: wy }] });
          pushWB(wx, wy);
        }
      }

      if (worldGeomById.size >= 3 && Number.isFinite(wMinX) && wMaxX > wMinX) {
        rebuiltWorldMm = true;
        const bwMm = Math.max(1, wMaxX - wMinX), bhMm = Math.max(1, wMaxY - wMinY);
        worldSpanText = `${bwMm.toFixed(1)} × ${bhMm.toFixed(1)} mm`;
        worldSpanMm = { w: +bwMm.toFixed(2), h: +bhMm.toFixed(2) };
        refW = 1600; refH = 1100;
        const padX = 160, padY = 140;
        const sc = Math.min((refW - padX * 2) / bwMm, (refH - padY * 2) / bhMm);
        const ox = (refW - bwMm * sc) / 2 - wMinX * sc;
        const oy = (refH - bhMm * sc) / 2 - wMinY * sc;
        const mapW = p => ({ x: +(p.x * sc + ox).toFixed(2), y: +(p.y * sc + oy).toFixed(2) });

        // 更新所有基础几何元素坐标到 1600×1100 统一工件坐标系
        for (const el of elements) {
          const wg = worldGeomById.get(el.id);
          if (!wg) continue;
          el.points = wg.pts.map(mapW);
          const mc = mapW({ x: wg.cx, y: wg.cy });
          el.cx = mc.x; el.cy = mc.y;
          if (wg.r != null) el.radius = +(wg.r * sc).toFixed(2);
          // ProcessListModelInfo 未保存圆弧起止角，重置为整圆参考避免弧角错误
          if (el.type === "CircleArc") { el.startRadian = null; el.endRadian = null; }
        }

        // 第二遍：按 ParentsIDs 在统一毫米坐标系中精准重建所有距离 / 直径 / 半径 / 角度标注
        for (const el of elements) {
          if (worldGeomById.has(el.id)) continue;
          const pIds = el.parents || [];
          const gA = pIds.length >= 1 ? worldGeomById.get(pIds[0]) : null;
          const gB = pIds.length >= 2 ? worldGeomById.get(pIds[1]) : null;
          if (gA && gB) {
            const a = mapW({ x: gA.cx, y: gA.cy }), b = mapW({ x: gB.cx, y: gB.cy });
            if (el.type === "YDistance") {
              const mx = +((a.x + b.x) / 2).toFixed(2);
              // 若父特征是基准水平线（如构造线1），取另一父特征的 X 坐标做垂线
              const useX = (gA.kind === "Line" && gB.kind !== "Line") ? b.x : ((gB.kind === "Line" && gA.kind !== "Line") ? a.x : mx);
              el.points = [{ x: useX, y: a.y }, { x: useX, y: b.y }];
              el.cx = useX; el.cy = +((a.y + b.y) / 2).toFixed(2);
            } else if (el.type === "XDistance") {
              const my = +((a.y + b.y) / 2).toFixed(2);
              const useY = (gA.kind === "Line" && gB.kind !== "Line") ? b.y : ((gB.kind === "Line" && gA.kind !== "Line") ? a.y : my);
              el.points = [{ x: a.x, y: useY }, { x: b.x, y: useY }];
              el.cx = +((a.x + b.x) / 2).toFixed(2); el.cy = useY;
            } else {
              el.points = [a, b];
              el.cx = +((a.x + b.x) / 2).toFixed(2); el.cy = +((a.y + b.y) / 2).toFixed(2);
            }
          } else if (gA) {
            const a = mapW({ x: gA.cx, y: gA.cy });
            el.points = [a];
            el.cx = a.x; el.cy = a.y;
          }
        }
      }
    }

    if (isStageCoords && !rebuiltWorldMm) {
      // 兜底：若 .jx 不含 ProcessListModelInfo 毫米坐标，则按原包围盒归一化到 1600×1100
      refW = 1600; refH = 1100;
      const bw = Math.max(1, maxX - minX), bh = Math.max(1, maxY - minY);
      const pad = 110;
      const sc = Math.min((refW - pad * 2) / bw, (refH - pad * 2) / bh);
      const ox = (refW - bw * sc) / 2 - minX * sc;
      const oy = (refH - bh * sc) / 2 - minY * sc;
      for (const el of elements) {
        el.points = (el.points || []).map(p => ({ x: +(p.x * sc + ox).toFixed(2), y: +(p.y * sc + oy).toFixed(2) }));
        el.cx = +(el.cx * sc + ox).toFixed(2);
        el.cy = +(el.cy * sc + oy).toFixed(2);
        if (el.radius != null) el.radius = +(el.radius * sc).toFixed(2);
        if (el.radius1 != null) el.radius1 = +(el.radius1 * sc).toFixed(2);
        if (el.radius2 != null) el.radius2 = +(el.radius2 * sc).toFixed(2);
      }
    } else if (!isStageCoords && refWHint > 0 && refHHint > 0 && maxX <= refWHint * 1.05 && maxY <= refHHint * 1.05) {
      refW = refWHint; refH = refHHint;
    } else if (!isStageCoords && hasBounds && (maxX > 5472 || maxY > 3648)) {
      refW = Math.ceil(maxX * 1.05); refH = Math.ceil(maxY * 1.05);
    }

    if (!worldSpanMm && !isStageCoords && mmPerPx > 0 && hasBounds) {
      worldSpanMm = {
        w: +((maxX - minX) * mmPerPx).toFixed(2),
        h: +((maxY - minY) * mmPerPx).toFixed(2)
      };
    }
    const meta = { isMirrored, templateMatchMirrored, lensMag, controllerBrand: ctrlBrand, hasImportedCadTolerance, worldSpanMm };
    return { name: fileName || "program.jx", refW, refH, mmPerPx, is2dCmm, isStageCoords, worldSpanText, tplXform, meta, showLayer: true, showLabels: true, elements };
  }

  function fitJxRigid2D(pairs) {
    if (!pairs || pairs.length < 2) return null;
    let sw = 0, sx = 0, sy = 0, tx = 0, ty = 0;
    for (const p of pairs) {
      const w = p.w || 1;
      sw += w; sx += w * p.src.x; sy += w * p.src.y; tx += w * p.dst.x; ty += w * p.dst.y;
    }
    sx /= sw; sy /= sw; tx /= sw; ty /= sw;
    let cSum = 0, sSum = 0;
    for (const p of pairs) {
      const w = p.w || 1;
      const ax = p.src.x - sx, ay = p.src.y - sy;
      const bx = p.dst.x - tx, by = p.dst.y - ty;
      cSum += w * (ax * bx + ay * by);
      sSum += w * (ax * by - ay * bx);
    }
    const ang = Math.atan2(sSum, cSum);
    const ca = Math.cos(ang), sa = Math.sin(ang);
    return { ang, ca, sa, tx: tx - (ca * sx - sa * sy), ty: ty - (sa * sx + ca * sy) };
  }

  // 闪测仪 .jx 矢量自动刚体配准到实测底图（解决 drawListInfo 保存末次运行随机角度/平移导致与 相机1.bmp 错位的问题）
  async function autoAlignJxToShotAsync(jx, imgSrc, view) {
    if (!jx || jx.isStageCoords || !jx.elements?.length || !imgSrc) return false;
    if (jx._alignedToSrc === imgSrc) return false;
    try {
      const img = await loadHtmlImageAsync(imgSrc);
      const W = img.naturalWidth || img.width || 0;
      const H = img.naturalHeight || img.height || 0;
      if (W < 200 || H < 200) return false;

      // 采样 .jx 中所有真实几何元素（圆周与直线段，不含尺寸标注偏移线）
      const samples = [];
      for (const e of jx.elements) {
        if ((e.type === "Circle" || e.type === "CircleArc") && e.points?.length >= 1 && e.radius > 2) {
          const cx = e.points[0].x, cy = e.points[0].y, r = e.radius;
          for (let k = 0; k < 24; k++) {
            const a = (k / 24) * Math.PI * 2;
            samples.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a), w: 1.5 });
          }
        } else if (e.type === "Line" && e.points?.length >= 2) {
          const p0 = e.points[0], p1 = e.points[1];
          for (let k = 0; k <= 10; k++) {
            const t = k / 10;
            samples.push({ x: p0.x + (p1.x - p0.x) * t, y: p0.y + (p1.y - p0.y) * t, w: 1.0 });
          }
        }
      }
      if (samples.length < 8) return false;

      const dw = 684, dh = Math.max(120, Math.round(H * (dw / W)));
      const sx = dw / W, sy = dh / H;
      const cv = document.createElement("canvas");
      cv.width = dw; cv.height = dh;
      const ctx = cv.getContext("2d");
      ctx.drawImage(img, 0, 0, dw, dh);
      const rgba = ctx.getImageData(0, 0, dw, dh).data;

      const gray = new Uint8Array(dw * dh);
      for (let i = 0; i < dw * dh; i++) {
        gray[i] = Math.round(0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2]);
      }

      // 从四边漫水填充排除远心镜头圆形黑色暗角边框，只保留背光视野内的工件剪影
      const outer = new Uint8Array(dw * dh);
      const q = new Int32Array(dw * dh);
      let qh = 0, qt = 0;
      const pushOuter = idx => { if (!outer[idx] && gray[idx] < 115) { outer[idx] = 1; q[qt++] = idx; } };
      for (let x = 0; x < dw; x++) { pushOuter(x); pushOuter((dh - 1) * dw + x); }
      for (let y = 0; y < dh; y++) { pushOuter(y * dw); pushOuter(y * dw + dw - 1); }
      while (qh < qt) {
        const cur = q[qh++];
        const x = cur % dw, y = (cur - x) / dw;
        if (x > 0) pushOuter(cur - 1);
        if (x + 1 < dw) pushOuter(cur + 1);
        if (y > 0) pushOuter(cur - dw);
        if (y + 1 < dh) pushOuter(cur + dw);
      }

      // 计算视野内暗色工件质心与主轴角（兼容无 Tasks 模板锚点的旧 .jx）
      let fgCnt = 0, fgSumX = 0, fgSumY = 0;
      const fgPts = [];
      for (let y = 2; y < dh - 2; y++) {
        for (let x = 2; x < dw - 2; x++) {
          const i = y * dw + x;
          if (!outer[i] && gray[i] < 110) {
            fgCnt++; fgSumX += x; fgSumY += y;
            if ((fgCnt & 3) === 0) fgPts.push(x, y);
          }
        }
      }
      if (fgCnt < 40) return false; // 非暗轮廓背光图，跳过自动吸附以免误伤
      const bmpCx = (fgSumX / fgCnt) / sx, bmpCy = (fgSumY / fgCnt) / sy;

      let bxx = 0, byy = 0, bxy = 0;
      const bmx = fgSumX / fgCnt, bmy = fgSumY / fgCnt;
      for (let i = 0; i < fgPts.length; i += 2) {
        const ux = fgPts[i] - bmx, uy = fgPts[i + 1] - bmy;
        bxx += ux * ux; byy += uy * uy; bxy += ux * uy;
      }
      const bmpPcaAng = 0.5 * Math.atan2(2 * bxy, bxx - byy);

      let gCx = 0, gCy = 0, gW = 0;
      for (const p of samples) { gCx += p.x * p.w; gCy += p.y * p.w; gW += p.w; }
      gCx /= gW; gCy /= gW;
      let gxx = 0, gyy = 0, gxy = 0;
      for (const p of samples) {
        const ux = p.x - gCx, uy = p.y - gCy;
        gxx += ux * ux * p.w; gyy += uy * uy * p.w; gxy += ux * uy * p.w;
      }
      const jxPcaAng = 0.5 * Math.atan2(2 * gxy, gxx - gyy);

      // 构造多尺度平滑边缘能量图（严格屏蔽外部黑角边缘）
      const edge0 = new Float32Array(dw * dh);
      for (let y = 2; y < dh - 2; y++) {
        for (let x = 2; x < dw - 2; x++) {
          const i = y * dw + x;
          if (outer[i] || outer[i - 1] || outer[i + 1] || outer[i - dw] || outer[i + dw]) continue;
          const mag = Math.hypot(gray[i + 1] - gray[i - 1], gray[i + dw] - gray[i - dw]);
          if (mag > 45) edge0[i] = Math.min(255, mag);
        }
      }
      const blurMap = (src, rad) => {
        const tmp = new Float32Array(dw * dh), out = new Float32Array(dw * dh), k = 2 * rad + 1;
        for (let y = 0; y < dh; y++) {
          let acc = 0, row = y * dw;
          for (let x = 0; x < dw; x++) {
            if (x === 0) { for (let dx = -rad; dx <= rad; dx++) acc += src[row + Math.max(0, Math.min(dw - 1, dx))]; }
            else { acc += src[row + Math.min(dw - 1, x + rad)] - src[row + Math.max(0, x - rad - 1)]; }
            tmp[row + x] = acc / k;
          }
        }
        for (let x = 0; x < dw; x++) {
          let acc = 0;
          for (let y = 0; y < dh; y++) {
            if (y === 0) { for (let dy = -rad; dy <= rad; dy++) acc += tmp[Math.max(0, Math.min(dh - 1, dy)) * dw + x]; }
            else { acc += tmp[Math.min(dh - 1, y + rad) * dw + x] - tmp[Math.max(0, y - rad - 1) * dw + x]; }
            out[y * dw + x] = acc / k;
          }
        }
        return out;
      };
      const edgeCoarse = blurMap(blurMap(edge0, 9), 9);
      const edgeMid = blurMap(edge0, 3);
      const edgeFine = blurMap(edge0, 1);

      const evalScore = (map, ang, tx, ty) => {
        const ca = Math.cos(ang), sa = Math.sin(ang);
        let sum = 0, wsum = 0;
        for (const p of samples) {
          const ix = Math.round((ca * p.x - sa * p.y + tx) * sx);
          const iy = Math.round((sa * p.x + ca * p.y + ty) * sy);
          if (ix >= 1 && ix < dw - 1 && iy >= 1 && iy < dh - 1) sum += map[iy * dw + ix] * p.w;
          wsum += p.w;
        }
        return sum / Math.max(1, wsum);
      };

      const idFineScore = evalScore(edgeFine, 0, 0, 0);
      const cands = [{ ang: 0, tx: 0, ty: 0 }];
      const pushPoseAtBmpCenter = a => {
        const ca = Math.cos(a), sa = Math.sin(a);
        cands.push({ ang: a, tx: bmpCx - (ca * gCx - sa * gCy), ty: bmpCy - (sa * gCx + ca * gCy) });
      };
      if (jx.tplXform) {
        cands.push({ ang: jx.tplXform.ang, tx: jx.tplXform.tx, ty: jx.tplXform.ty });
        pushPoseAtBmpCenter(jx.tplXform.ang);
        pushPoseAtBmpCenter(jx.tplXform.ang + Math.PI);
      }
      pushPoseAtBmpCenter(bmpPcaAng - jxPcaAng);
      pushPoseAtBmpCenter(bmpPcaAng - jxPcaAng + Math.PI);

      let best = { ang: 0, tx: 0, ty: 0, score: evalScore(edgeCoarse, 0, 0, 0) };
      for (const c of cands) {
        const ca0 = Math.cos(c.ang), sa0 = Math.sin(c.ang);
        const curCx = ca0 * gCx - sa0 * gCy + c.tx, curCy = sa0 * gCx + ca0 * gCy + c.ty;
        for (let daDeg = -6; daDeg <= 6; daDeg += 2) {
          const a = c.ang + daDeg * Math.PI / 180;
          const ca = Math.cos(a), sa = Math.sin(a);
          const bTx = curCx - (ca * gCx - sa * gCy), bTy = curCy - (sa * gCx + ca * gCy);
          for (let dx = -160; dx <= 160; dx += 32) {
            for (let dy = -160; dy <= 160; dy += 32) {
              const sc = evalScore(edgeCoarse, a, bTx + dx, bTy + dy);
              if (sc > best.score) best = { ang: a, tx: bTx + dx, ty: bTy + dy, score: sc };
            }
          }
        }
      }

      const refine = (cur, map, rPos, stepPos, rAngDeg, stepAngDeg) => {
        let b = { ...cur, score: evalScore(map, cur.ang, cur.tx, cur.ty) };
        const ca0 = Math.cos(cur.ang), sa0 = Math.sin(cur.ang);
        const curCx = ca0 * gCx - sa0 * gCy + cur.tx, curCy = sa0 * gCx + ca0 * gCy + cur.ty;
        for (let da = -rAngDeg; da <= rAngDeg + 1e-6; da += stepAngDeg) {
          const a = cur.ang + da * Math.PI / 180;
          const ca = Math.cos(a), sa = Math.sin(a);
          const bTx = curCx - (ca * gCx - sa * gCy), bTy = curCy - (sa * gCx + ca * gCy);
          for (let dx = -rPos; dx <= rPos; dx += stepPos) {
            for (let dy = -rPos; dy <= rPos; dy += stepPos) {
              const sc = evalScore(map, a, bTx + dx, bTy + dy);
              if (sc > b.score) b = { ang: a, tx: bTx + dx, ty: bTy + dy, score: sc };
            }
          }
        }
        return b;
      };
      best = refine(best, edgeMid, 40, 8, 2.0, 0.5);
      best = refine(best, edgeFine, 12, 2, 0.8, 0.2);

      jx._alignedToSrc = imgSrc;
      jx.refW = W;
      jx.refH = H;

      // 若原始坐标已经贴合工件边缘（误差极小），保持原坐标不动；仅在明显错位且新配准显著更优时应用刚体变换
      const shouldApply = !(idFineScore >= 40 && idFineScore >= best.score * 0.85) && best.score >= 30 && best.score >= idFineScore + 15;
      if (shouldApply) {
        const ca = Math.cos(best.ang), sa = Math.sin(best.ang);
        const xformPt = p => ({ x: +(ca * p.x - sa * p.y + best.tx).toFixed(2), y: +(sa * p.x + ca * p.y + best.ty).toFixed(2) });
        for (const el of jx.elements) {
          el.points = (el.points || []).map(xformPt);
          const nc = xformPt({ x: el.cx || 0, y: el.cy || 0 });
          el.cx = nc.x; el.cy = nc.y;
          if (el.startRadian != null) el.startRadian = +(el.startRadian + best.ang).toFixed(6);
          if (el.endRadian != null) el.endRadian = +(el.endRadian + best.ang).toFixed(6);
        }
        jx.alignInfo = {
          applied: true,
          angDeg: +(best.ang * 180 / Math.PI).toFixed(2),
          tx: +best.tx.toFixed(1),
          ty: +best.ty.toFixed(1),
          beforeScore: +idFineScore.toFixed(1),
          afterScore: +best.score.toFixed(1)
        };
      }

      // 将拖出视野/暗角外的 X距离 / Y距离 / 距离标注线沿真实测量法线平稳收回视野内，避开黑色工件剪影与已有尺寸线，保持 100% 真实投影轴向与长度！
      normalizeJxCadBars(jx, W, H, { dw, dh, sx, sy, gray, outer });

      // 同步刷新本面已关联该 .jx 的标点坐标
      if (view && Array.isArray(view.items)) {
        for (const it of view.items) {
          if (it.jxId) {
            const el = jx.elements.find(e => e.id === it.jxId);
            if (el) it.rightPin = jxElemToRightPin(el, jx, W, H);
          }
        }
      }
      return shouldApply;
    } catch {
      return false;
    }
  }

  // 二次元大行程 .jx 矢量自动生成暗场 CAD 全览底图（使全部测点、放大切片与 H5 交互 1:1 落位）
  function renderJxWireframeDataUrl(jx) {
    if (!jx || !jx.elements?.length) return "";
    const W = jx.refW || 1600, H = jx.refH || 1100;
    const cv = document.createElement("canvas");
    cv.width = W; cv.height = H;
    const ctx = cv.getContext("2d");
    // 精密暗场光学网格背景
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(148,163,184,0.09)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 80) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y <= H; y += 80) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    // 先绘基础轮廓元素（线/圆/圆弧），再绘尺寸标注线
    const geomEls = jx.elements.filter(e => !/Distance|Angle|Coordinates/i.test(e.type));
    const dimEls = jx.elements.filter(e => /Distance|Angle/i.test(e.type));

    for (const e of geomEls) {
      const pts = e.points || [];
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2.6;
      if ((e.type === "Circle" || e.type === "CircleArc") && pts.length >= 1 && e.radius > 0) {
        ctx.beginPath();
        if (e.type === "CircleArc" && e.startRadian != null && e.endRadian != null) {
          ctx.arc(pts[0].x, pts[0].y, e.radius, e.startRadian, e.endRadian);
        } else {
          ctx.arc(pts[0].x, pts[0].y, e.radius, 0, Math.PI * 2);
        }
        ctx.stroke();
        // 圆心十字
        ctx.strokeStyle = "rgba(56,189,248,0.5)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(pts[0].x - 8, pts[0].y); ctx.lineTo(pts[0].x + 8, pts[0].y);
        ctx.moveTo(pts[0].x, pts[0].y - 8); ctx.lineTo(pts[0].x, pts[0].y + 8);
        ctx.stroke();
      } else if (pts.length >= 2) {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();
      }
    }
    for (const e of dimEls) {
      const pts = e.points || [];
      ctx.strokeStyle = "rgba(251,191,36,0.55)";
      ctx.lineWidth = 1.6;
      ctx.setLineDash([7, 5]);
      if (pts.length >= 4) {
        ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); ctx.lineTo(pts[1].x, pts[1].y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(pts[2].x, pts[2].y); ctx.lineTo(pts[3].x, pts[3].y); ctx.stroke();
      } else if (pts.length >= 2) {
        ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    // 左上角专业图框角标
    const titleStr = `二次元全视野测量矢量图 · ${jx.name}${jx.worldSpanText ? ` · ${jx.worldSpanText}` : ""} (${jx.elements.length} 特征)`;
    ctx.fillStyle = "rgba(15,23,42,0.88)";
    ctx.fillRect(24, 20, Math.min(W - 48, Math.max(460, titleStr.length * 13 + 36)), 42);
    ctx.strokeStyle = "rgba(56,189,248,0.45)";
    ctx.lineWidth = 1.2;
    ctx.strokeRect(24, 20, Math.min(W - 48, Math.max(460, titleStr.length * 13 + 36)), 42);
    ctx.fillStyle = "#93c5fd";
    ctx.font = "bold 16px 'Microsoft YaHei', sans-serif";
    ctx.fillText(titleStr, 38, 46);
    return cv.toDataURL("image/png");
  }

  function jxFormatVal(elem, jx) {
    if (elem.mmVal != null) return `${elem.type === "Circle" ? "Φ" : ""}${Number(elem.mmVal).toFixed(4)} ${elem.unit || "mm"}`;
    const s = Number(jx?.mmPerPx) || 0;
    if (elem.pxVal != null) {
      const pfx = elem.type === "Circle" ? "Φ" : "";
      return s > 0 ? `${pfx}${(elem.pxVal * s).toFixed(4)} mm` : `${pfx}${elem.pxVal.toFixed(1)} px`;
    }
    return elem.label || "—";
  }

  function normalizeJxCadBars(jx, rw, rh, fovMask = null) {
    if (!jx || jx.isStageCoords || !Array.isArray(jx.elements)) return;
    const W = Math.max(1, rw || jx.refW || 5472), H = Math.max(1, rh || jx.refH || 3648);
    const isOuterPx = (x, y) => {
      if (!fovMask) return Math.hypot(x - W * 0.5, y - H * 0.5) > Math.max(W, H) * 0.415;
      const gx = Math.round(x * fovMask.sx), gy = Math.round(y * fovMask.sy);
      if (gx < 4 || gx >= fovMask.dw - 4 || gy < 4 || gy >= fovMask.dh - 4) return true;
      return fovMask.outer[gy * fovMask.dw + gx] === 1;
    };
    const inBrightFov = q => {
      if (!q || q.x < W * 0.04 || q.x > W * 0.96 || q.y < H * 0.04 || q.y > H * 0.96) return false;
      if (!fovMask) return Math.hypot(q.x - W * 0.5, q.y - H * 0.5) <= Math.max(W, H) * 0.405;
      const gx = Math.round(q.x * fovMask.sx), gy = Math.round(q.y * fovMask.sy);
      const r = 6;
      if (gx < r || gx >= fovMask.dw - r || gy < r || gy >= fovMask.dh - r) return false;
      const { dw, outer } = fovMask;
      return !outer[gy * dw + gx]
        && !outer[(gy - r) * dw + gx] && !outer[(gy + r) * dw + gx]
        && !outer[gy * dw + (gx - r)] && !outer[gy * dw + (gx + r)];
    };
    const isStageBright = (x, y) => {
      if (!fovMask) return true;
      const gx = Math.round(x * fovMask.sx), gy = Math.round(y * fovMask.sy);
      const { dw, dh, gray, outer } = fovMask;
      if (gx < 2 || gx >= dw - 2 || gy < 2 || gy >= dh - 2) return false;
      for (let dy = -2; dy <= 2; dy += 2) {
        for (let dx = -2; dx <= 2; dx += 2) {
          const i = (gy + dy) * dw + (gx + dx);
          if (outer[i] || gray[i] < 130) return false;
        }
      }
      return true;
    };
    const ccw = (a, b, c) => (c.y - a.y) * (b.x - a.x) - (b.y - a.y) * (c.x - a.x);
    const segIntersects = (a, b, c, d) => {
      const d1 = ccw(a, b, c), d2 = ccw(a, b, d), d3 = ccw(c, d, a), d4 = ccw(c, d, b);
      return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
    };
    const ptSegDist = (p, a, b) => {
      const vx = b.x - a.x, vy = b.y - a.y, l2 = vx * vx + vy * vy;
      if (l2 < 1e-6) return Math.hypot(p.x - a.x, p.y - a.y);
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / l2));
      return Math.hypot(p.x - (a.x + vx * t), p.y - (a.y + vy * t));
    };
    const segSegDist = (a, b, c, d) => segIntersects(a, b, c, d) ? 0
      : Math.min(ptSegDist(a, c, d), ptSegDist(b, c, d), ptSegDist(c, a, b), ptSegDist(d, a, b));

    const maxCleanClear = Math.max(880, Math.min(W, H) * 0.25);
    const placed = [];
    const needFix = [];

    for (const el of jx.elements) {
      if (!/Distance/i.test(el.type || "") || !Array.isArray(el.points) || el.points.length < 4) continue;
      const [p0, p1, p2, p3] = el.points;
      const d23 = Math.hypot(p3.x - p2.x, p3.y - p2.y);
      if (d23 < 2) continue;
      const ux = (p3.x - p2.x) / d23, uy = (p3.y - p2.y) / d23;
      const nx = -uy, ny = ux;
      const proj = Math.abs((p1.x - p0.x) * ux + (p1.y - p0.y) * uy);
      if (Math.abs(proj - d23) > Math.max(10, d23 * 0.08)) continue;

      const s0 = p0.x * nx + p0.y * ny;
      const s1 = p1.x * nx + p1.y * ny;
      const sBar = p2.x * nx + p2.y * ny;
      const sMin = Math.min(s0, s1), sMax = Math.max(s0, s1), sMid = (s0 + s1) / 2;
      const sign = sBar >= sMid ? 1 : -1;
      const outerS = sign > 0 ? sMax : sMin;
      const clearDist = Math.abs(sBar - outerS);

      if (inBrightFov(p2) && inBrightFov(p3) && clearDist >= 14 && clearDist <= maxCleanClear) {
        el.cx = +((p2.x + p3.x) / 2).toFixed(2);
        el.cy = +((p2.y + p3.y) / 2).toFixed(2);
        placed.push({ a: p2, b: p3, mid: { x: el.cx, y: el.cy } });
        continue;
      }
      needFix.push({ el, p0, p1, d23, nx, ny, s0, s1, sMin, sMax, sMid, sign, outerS });
    }

    // 按尺寸跨度由短到长依次排布，短尺寸贴近特征、长尺寸自然错层外排，与机械工程图规范一致
    needFix.sort((a, b) => a.d23 - b.d23);
    for (const item of needFix) {
      const { el, p0, p1, nx, ny, s0, s1, sMin, sMax, sMid, sign, outerS } = item;
      const oppS = sign > 0 ? sMin : sMax;
      const mkBar = sLine => [
        { x: +(p0.x + (sLine - s0) * nx).toFixed(2), y: +(p0.y + (sLine - s0) * ny).toFixed(2) },
        { x: +(p1.x + (sLine - s1) * nx).toFixed(2), y: +(p1.y + (sLine - s1) * ny).toFixed(2) }
      ];
      const offsets = [130, 195, 260, 330, 410, 495, 585, 680, 775, 860];
      const cands = [];
      for (const c of offsets) cands.push({ s: outerS + sign * c, sameSide: true });
      for (const c of offsets) cands.push({ s: oppS - sign * c, sameSide: false });
      for (const t of [0.15, 0.30, 0.50, 0.70, 0.85]) cands.push({ s: sMin + (sMax - sMin) * t, sameSide: false });

      let bestBar = null, bestScore = -1e12;
      for (const cand of cands) {
        const [q0, q1] = mkBar(cand.s);
        if (!inBrightFov(q0) || !inBrightFov(q1)) continue;
        let hitVignette = false, brightHits = 0;
        const N = 12;
        for (let k = 0; k <= N; k++) {
          const t = k / N;
          const px = q0.x + (q1.x - q0.x) * t, py = q0.y + (q1.y - q0.y) * t;
          if (isOuterPx(px, py)) { hitVignette = true; break; }
          if (isStageBright(px, py)) brightHits++;
        }
        if (hitVignette) continue;
        const brightFrac = brightHits / (N + 1);
        const mid = { x: (q0.x + q1.x) / 2, y: (q0.y + q1.y) / 2 };
        const midBright = isStageBright(mid.x, mid.y) ? 1 : 0;

        let crossCnt = 0, nearPen = 0;
        for (const pb of placed) {
          if (segIntersects(q0, q1, pb.a, pb.b)) crossCnt++;
          const dSeg = segSegDist(q0, q1, pb.a, pb.b);
          if (dSeg < 170) nearPen += (170 - dSeg) / 170;
          const dMid = Math.hypot(mid.x - pb.mid.x, mid.y - pb.mid.y);
          if (dMid < 220) nearPen += (220 - dMid) / 220;
        }
        const avgExt = (Math.hypot(q0.x - p0.x, q0.y - p0.y) + Math.hypot(q1.x - p1.x, q1.y - p1.y)) * 0.5;
        const score = brightFrac * 460 + midBright * 90 - crossCnt * 580 - nearPen * 290 - avgExt * 0.08 + (cand.sameSide ? 28 : 0);
        if (score > bestScore) { bestScore = score; bestBar = [q0, q1]; }
      }
      if (!bestBar) bestBar = mkBar(sMid);
      el.points[2] = bestBar[0];
      el.points[3] = bestBar[1];
      el.cx = +((bestBar[0].x + bestBar[1].x) / 2).toFixed(2);
      el.cy = +((bestBar[0].y + bestBar[1].y) / 2).toFixed(2);
      placed.push({ a: bestBar[0], b: bestBar[1], mid: { x: el.cx, y: el.cy } });
    }
  }

  function isCleanJxCadBar(elem, rw, rh) {
    if (!elem || !/Distance/i.test(elem.type || "") || !Array.isArray(elem.points) || elem.points.length < 4) return false;
    const [p0, p1, p2, p3] = elem.points;
    const inSafe = p => p && p.x >= rw * 0.04 && p.x <= rw * 0.96 && p.y >= rh * 0.04 && p.y <= rh * 0.96;
    if (!inSafe(p2) || !inSafe(p3)) return false;
    const d23 = Math.hypot(p3.x - p2.x, p3.y - p2.y);
    if (d23 < 2) return false;
    const ux = (p3.x - p2.x) / d23, uy = (p3.y - p2.y) / d23;
    const nx = -uy, ny = ux;
    // 校验 [p2, p3] 长度严格等于 [p0, p1] 在标注轴向上的真实投影长度（同时兼容斜距 Distance、轴向 XDistance 与 YDistance！）
    const proj = Math.abs((p1.x - p0.x) * ux + (p1.y - p0.y) * uy);
    if (Math.abs(proj - d23) > Math.max(10, d23 * 0.08)) return false;
    const s0 = p0.x * nx + p0.y * ny, s1 = p1.x * nx + p1.y * ny, sBar = p2.x * nx + p2.y * ny;
    const outerS = sBar >= (s0 + s1) / 2 ? Math.max(s0, s1) : Math.min(s0, s1);
    const clearDist = Math.abs(sBar - outerS);
    const maxClear = Math.max(960, Math.min(rw, rh) * 0.28);
    if (clearDist > maxClear) return false;
    return true;
  }

  function jxElemToRightPin(elem, jx, imgW, imgH) {
    const rw = Math.max(1, (jx && jx.refW) || imgW || 5472);
    const rh = Math.max(1, (jx && jx.refH) || imgH || 3648);
    const isDist = elem.type === "Distance" || elem.type === "XDistance" || elem.type === "YDistance";
    if (isDist && isCleanJxCadBar(elem, rw, rh)) {
      // 标准 CAD 错层尺寸线：编号圆牌落在清晰的错层标注线 [p2, p3] 上，并保存工件真实边缘锚点 [p0, p1] 绘制精密尺寸界线
      const [p0, p1, p2, p3] = elem.points;
      return {
        type: "line",
        u1: clamp(p2.x / rw, 0.005, 0.995), v1: clamp(p2.y / rh, 0.005, 0.995),
        u2: clamp(p3.x / rw, 0.005, 0.995), v2: clamp(p3.y / rh, 0.005, 0.995),
        a1u: clamp(p0.x / rw, 0.005, 0.995), a1v: clamp(p0.y / rh, 0.005, 0.995),
        a2u: clamp(p1.x / rw, 0.005, 0.995), a2v: clamp(p1.y / rh, 0.005, 0.995),
        jxId: elem.id, jxName: elem.name
      };
    }
    if ((elem.type === "Line" || isDist) && elem.points && elem.points.length >= 2) {
      const p1 = elem.points[0], p2 = elem.points[1];
      return {
        type: "line",
        u1: clamp(p1.x / rw, 0.005, 0.995), v1: clamp(p1.y / rh, 0.005, 0.995),
        u2: clamp(p2.x / rw, 0.005, 0.995), v2: clamp(p2.y / rh, 0.005, 0.995),
        jxId: elem.id, jxName: elem.name
      };
    }
    return {
      type: "point",
      u: clamp((elem.cx || 0) / rw, 0.005, 0.995),
      v: clamp((elem.cy || 0) / rh, 0.005, 0.995),
      jxId: elem.id, jxName: elem.name
    };
  }

  function normMatchKey(s) {
    return String(s || "").trim().replace(/\s{2,}[+-]?\d+(?:\.\d+)?\s*(?:mm|°)?$/i, "").toLowerCase().replace(/^尺寸\s*/, "").replace(/[\s_\-()（）ΦφR]/g, "");
  }

  function autoMatchJxToItems(view, showToast = false) {
    if (!view || !view.jx || !view.jx.elements?.length || !view.items?.length) return 0;
    const elems = view.jx.elements;
    const usedIds = new Set(view.items.filter(x => x.jxId).map(x => x.jxId));
    let matched = 0;

    // 别名转换（闪测仪/二次元常见：表格叫 直径1/半径1，.jx 元素叫 圆1/圆弧1）
    const aliasKeys = raw => {
      const k = normMatchKey(raw);
      const out = [k];
      const mDia = k.match(/^直径(\d+)$/);
      if (mDia) out.push("圆" + mDia[1]);
      const mRad = k.match(/^半径(\d+)$/);
      if (mRad) { out.push("圆弧" + mRad[1]); out.push("圆" + mRad[1]); }
      return out;
    };

    const pickCategoryOk = (itemName, elemType) => {
      if (/直径/i.test(itemName)) return elemType === "Circle" || elemType === "CircleArc";
      if (/半径/i.test(itemName)) return elemType === "CircleArc" || elemType === "Arc" || elemType === "Circle";
      if (/角度/i.test(itemName)) return elemType === "Angle";
      if (/x距离/i.test(itemName)) return elemType === "XDistance" || elemType === "Distance";
      if (/y距离/i.test(itemName)) return elemType === "YDistance" || elemType === "Distance";
      if (/距离/i.test(itemName)) return elemType === "Distance" || elemType === "XDistance" || elemType === "YDistance" || elemType === "Line";
      return elemType !== "Coordinates";
    };

    for (const it of view.items) {
      if (it.jxId && it.rightPin) continue;
      const keys = aliasKeys(it.name);
      const kItem = keys[0];
      // 1) 精确名 / 归一化名（去尾部测量值）匹配
      let hit = elems.find(e => !usedIds.has(e.id) && e.name === it.name)
        || elems.find(e => !usedIds.has(e.id) && kItem && normMatchKey(e.name) === kItem)
        || elems.find(e => !usedIds.has(e.id) && kItem && e.label && normMatchKey(e.label).includes(kItem));

      // 2) 同类别 + 数值近邻匹配（例如 直径1=7.5152 匹配 圆3 mmVal=7.5152）
      const refVal = it.nom || it.actual;
      if (!hit && refVal != null && Math.abs(refVal) > 0.01) {
        const tol = Math.max(0.05, Math.abs(refVal) * 0.005);
        let best = null, bestDiff = Infinity;
        for (const e of elems) {
          if (usedIds.has(e.id) || !pickCategoryOk(it.name, e.type)) continue;
          const ev = e.mmVal ?? e.mmStd;
          if (ev == null) continue;
          const d = Math.abs(ev - refVal);
          if (d <= tol && d < bestDiff) { bestDiff = d; best = e; }
        }
        if (best) hit = best;
      }

      // 3) 别名匹配（直径1 → 圆1，半径1 → 圆弧1）
      if (!hit && keys.length > 1) {
        hit = elems.find(e => !usedIds.has(e.id) && keys.slice(1).includes(normMatchKey(e.name)));
      }

      // 4) 纯数字序号兜底
      if (!hit && /^\d+$/.test(kItem)) {
        const num = parseInt(kItem, 10);
        hit = elems.find(e => !usedIds.has(e.id) && (e.id === num || normMatchKey(e.name).endsWith(String(num))));
      }
      if (hit) {
        usedIds.add(hit.id);
        it.rightPin = jxElemToRightPin(hit, view.jx, view.right.w, view.right.h);
        it.shotId = view.activeShotId || "";
        it.jxId = hit.id;
        it.jxName = hit.name;
        matched++;
      }
    }
    if (showToast) {
      toast(matched > 0
        ? `⚡ 已按名称自动将 ${matched} 项 .jx 矢量坐标绑定到【${view.name}】数据表`
        : `未找到与 .jx 同名的表格项，可直接点击图上绿色矢量手动绑定`);
    }
    return matched;
  }

  function generateItemsFromJx(view) {
    if (!view || !view.jx || !view.jx.elements?.length) return;
    const jx = view.jx;
    const s = Number(jx.mmPerPx) || 0;
    const created = jx.elements.map((e, i) => {
      const val = e.mmVal != null ? e.mmVal : (e.pxVal != null && s > 0 ? +(e.pxVal * s).toFixed(4) : (e.pxVal != null ? +e.pxVal.toFixed(2) : null));
      const nom = e.mmStd != null ? e.mmStd : (val != null ? val : 0);
      const up = e.mmUp || 0.01;
      const low = -(e.mmDown || 0.01);
      const it = buildMeasuredItem({
        index: i + 1,
        name: e.name || `元素${e.id}`,
        nom, up, low, actual: val, trials: [],
        note: `来源 ${jx.name} · ${e.type}${e.mmKey ? ` (${e.mmKey})` : ""}`
      });
      it.unit = (e.mmVal == null && !(e.pxVal != null && s > 0)) ? "px" : (e.unit || "mm");
      it.rightPin = jxElemToRightPin(e, jx, view.right.w, view.right.h);
      it.shotId = view.activeShotId || "";
      it.jxId = e.id;
      it.jxName = e.name;
      return it;
    });
    view.items = created;
    view.tableName = jx.name;
    view.maxTrials = 0;
    cs.activeItemId = created[0]?.id || null;
    closeAllPopovers(false);
    renderAll();
    recordHistory(`从 .jx 生成 ${created.length} 个检测项`);
    scheduleAutoSave();
    toast(`已从 ${jx.name} 一键生成并绑定 ${created.length} 个检测项`);
  }

  async function applyImportedJxText(xmlText, fileName) {
    const v = activeView();
    try {
      const parsed = parseJxXmlText(xmlText, fileName, v.right.w, v.right.h);
      if (!parsed.elements.length) {
        toast(`${fileName} 中未检测到 DrawElementModel 矢量元素`);
        return;
      }
      v.jx = parsed;
      if (parsed.isStageCoords) {
        const wfUrl = renderJxWireframeDataUrl(parsed);
        if (wfUrl) {
          const wfName = `二次元全视野矢量图_${parsed.name}.png`;
          let wfEntry = v.shots.find(s => s.name === wfName);
          if (wfEntry) { wfEntry.src = wfUrl; wfEntry.w = parsed.refW; wfEntry.h = parsed.refH; }
          else { wfEntry = { id: "sh" + (++cs.seq) + "_wf", src: wfUrl, name: wfName, w: parsed.refW, h: parsed.refH }; v.shots.unshift(wfEntry); }
          v.activeShotId = wfEntry.id; v.right.src = wfEntry.src; v.right.name = wfEntry.name; v.right.w = wfEntry.w; v.right.h = wfEntry.h;
        }
      } else if (v.right.src) {
        await autoAlignJxToShotAsync(v.jx, v.right.src, v);
      }
      if (!stationCfg.configured && parsed.is2dCmm && (!cs.meta.model || cs.meta.model === "JX-SCC100X80-19X16" || (isEcModel(cs.meta.model) && !MODELS_DB[resolveModelKey(cs.meta.model)]?.displayOnly))) {
        const rec = recommendEcModel({ views: cs.views, jx: parsed });
        cs.meta.model = rec.code;
        renderS3StationCard(cs.meta.model);
      }
      cs.selectedJxId = null;
      const autoCnt = autoMatchJxToItems(v, false);
      renderAll();
      recordHistory(`导入 .jx 程序（${parsed.elements.length} 矢量）`);
      scheduleAutoSave();
      const alignHint = v.jx?.alignInfo?.applied ? ` · 已自动刚体贴合工件(${v.jx.alignInfo.angDeg}°)` : "";
      const calHint = parsed.mmPerPx > 0 ? ` · 自动标定 ${parsed.mmPerPx.toFixed(5)} mm/px` : "";
      const mirHint = parsed.meta?.isMirrored ? " · ⚠ 检测到 .jx 镜像标记，可点右屏「⇄ 镜像」翻转核对" : "";
      if (autoCnt > 0) {
        toast(`已导入 ${parsed.name}（${parsed.elements.length} 个矢量${alignHint}${calHint}${mirHint}），并自动关联 ${autoCnt} 项表格尺寸！`);
      } else if (v.items.length === 0) {
        toast(`已导入 ${parsed.name}（${parsed.elements.length} 个矢量${alignHint}${calHint}${mirHint}）· 点图上绿色矢量可查看，或点「按 .jx 生成」`);
      } else {
        toast(`已导入 ${parsed.name}（${parsed.elements.length} 个矢量${alignHint}${calHint}${mirHint}）· 点击图上绿色矢量即可原地绑定表格尺寸`);
      }
    } catch (err) {
      toast("解析 .jx 失败：" + err.message);
    }
  }

  function clearActiveViewJx() {
    const v = activeView();
    v.jx = null;
    cs.selectedJxId = null;
    cs.hoverJxId = null;
    v.items.forEach(it => { delete it.jxId; delete it.jxName; });
    closeAllPopovers(false);
    renderAll();
    recordHistory(`清空【${v.name}】.jx 矢量层`);
    scheduleAutoSave();
    toast(`已清空【${v.name}】的 .jx 矢量层`);
  }

  async function handleJxFile(file) {
    if (!file) return;
    const text = await readFileAsText(file);
    applyImportedJxText(text, file.name || "program.jx");
  }

  function addShotToActiveView(src, name, onDone) {
    const v = activeView();
    const cleanName = name || `${v.name}截图_${v.shots.length + 1}.png`;
    let entry = v.shots.find(s => s.src === src);
    let isNew = false;
    if (!entry) {
      entry = { id: "sh" + (++cs.seq) + "_" + Math.random().toString(36).slice(2, 5), src, name: cleanName, w: 0, h: 0 };
      v.shots.push(entry);
      isNew = true;
    }
    selectShotInActiveView(entry.id, onDone, isNew ? `添加实测图：${cleanName}` : `切换实测图：${cleanName}`);
  }

  function selectShotInActiveView(shotId, onDone, undoLabel = "") {
    const v = activeView();
    const entry = v.shots.find(s => s.id === shotId) || v.shots[0];
    if (!entry) return;
    v.activeShotId = entry.id;
    v.right.src = entry.src;
    v.right.name = entry.name;
    const img = new Image();
    img.onload = async () => {
      entry.w = v.right.w = img.naturalWidth || 1000;
      entry.h = v.right.h = img.naturalHeight || 750;
      if (v.jx && v.jx.elements?.length) {
        if (!v.jx.isStageCoords) {
          await autoAlignJxToShotAsync(v.jx, v.right.src, v);
        } else {
          const mx = Math.max(0, ...v.jx.elements.map(e => e.cx || 0));
          const my = Math.max(0, ...v.jx.elements.map(e => e.cy || 0));
          if (mx <= v.right.w * 1.05 && my <= v.right.h * 1.05) {
            v.jx.refW = v.right.w; v.jx.refH = v.right.h;
          }
        }
      }
      v.align = null;
      cs.ghostPin = null;
      renderAll();
      requestAnimationFrame(() => { fitPane("right"); updateTransforms(); });
      if (undoLabel) recordHistory(undoLabel);
      scheduleAutoSave();
      if (typeof onDone === "function") onDone();
    };
    img.onerror = () => toast("截图加载失败：" + entry.name);
    img.src = entry.src;
  }

  function loadBlueprintImage(src, name, onDone, recordUndo = true) {
    cs.left.src = src;
    cs.left.name = name || "客户图纸";
    cs.left.rot = 0;
    cs.left.flipX = false;
    const img = new Image();
    img.onload = async () => {
      cs.left.w = img.naturalWidth || 1000;
      cs.left.h = img.naturalHeight || 750;
      cs.views.forEach(v => { v.align = null; v.leftCam = null; });
      cs.pendingPin = null; cs.ghostPin = null;
      renderAll();
      if (cs.left.h > cs.left.w * 1.10 && !/示例-正侧双视图/.test(cs.left.name || "")) {
        await autoDeskewBlueprintAsync(src, { silentUndo: true });
      } else {
        requestAnimationFrame(() => { fitPane("left"); if (activeView().right.w) fitPane("right"); updateTransforms(); });
      }
      if (recordUndo) recordHistory(`载入客户图纸：${cs.left.name}`);
      scheduleAutoSave();
      if (typeof onDone === "function") onDone();
    };
    img.onerror = () => toast("图纸加载失败：" + cs.left.name);
    img.src = src;
  }

  function clearBlueprint() {
    const oldName = cs.left.name || "客户图纸";
    cs.left = { src: "", name: "", diskPath: "", w: 0, h: 0, pdfPages: 1, pdfPage: 0, _pdfB64: "", tx: 0, ty: 0, scale: 1, rot: 0, flipX: false };
    cs.views.forEach(v => { v.align = null; v.leftCam = null; });
    cs.pendingPin = null; cs.ghostPin = null; cs.onionOpacity = 0;
    closeAllPopovers();
    renderAll();
    requestAnimationFrame(() => { if (activeView().right.w) fitPane("right"); updateTransforms(); });
    recordHistory(`移除客户图纸：${oldName}`);
    scheduleAutoSave();
    toast("已移除客户图纸，已切换回全屏单图标注模式");
  }

  async function handleBlueprintFile(file) {
    if (!file) return;
    const isPdf = /\.pdf$/i.test(file.name) || file.type === "application/pdf";
    const dataUrl = await readFileAsDataUrl(file);
    if (!isPdf) {
      cs.left.diskPath = ""; cs.left.pdfPages = 1; cs.left.pdfPage = 0; cs.left._pdfB64 = "";
      loadBlueprintImage(dataUrl, file.name);
      return;
    }
    if (!bridge) { toast("PDF 渲染需在桌面应用中运行"); return; }
    toast("正在渲染 PDF 图纸…");
    const res = await bridgeRequest({ type: "renderPdfPage", filename: file.name, dataBase64: dataUrl, page: 0 }, 35000);
    if (!res || !res.ok) { toast("PDF 渲染失败：" + ((res && res.message) || "桌面端未响应")); return; }
    cs.left.diskPath = ""; cs.left.pdfPages = (res.source_meta && res.source_meta.pdf_pages) || 1;
    cs.left.pdfPage = 0; cs.left._pdfB64 = dataUrl;
    if (res.preview_uri) loadBlueprintImage(res.preview_uri, file.name);
    toast(`PDF 图纸已载入（共 ${cs.left.pdfPages} 页）`);
  }

  async function switchPdfPage(delta) {
    if (cs.left.pdfPages <= 1 || !bridge) return;
    const next = clamp((cs.left.pdfPage || 0) + delta, 0, cs.left.pdfPages - 1);
    if (next === cs.left.pdfPage) return;
    const req = cs.left.diskPath
      ? { path: cs.left.diskPath, page: next }
      : (cs.left._pdfB64 ? { filename: cs.left.name, dataBase64: cs.left._pdfB64, page: next } : null);
    if (!req) return;
    toast(`正在渲染第 ${next + 1} 页…`);
    const res = await bridgeRequest({ type: "renderPdfPage", ...req }, 35000);
    if (res && res.ok && res.preview_uri) { cs.left.pdfPage = next; loadBlueprintImage(res.preview_uri, cs.left.name); }
  }

  async function handleTableFile(file) {
    if (!file) return;
    if (/\.xlsx$/i.test(file.name)) {
      if (!bridge) { toast("离线解析 .xlsx 需在桌面应用中运行"); return; }
      const durl = await readFileAsDataUrl(file);
      const res = await bridgeRequest({ type: "parseSpreadsheet", filename: file.name, dataBase64: durl });
      if (!res || !res.ok) { toast("Excel 解析失败：" + ((res && res.message) || "未知错误")); return; }
      applyImportedTableText(res.text, `${res.fileName} (${res.sheetName})`);
      return;
    }
    applyImportedTableText(await file.text(), file.name);
  }

  function applyImportedTableText(text, sourceLabel) {
    const v = activeView();
    $("tablePaste").value = text;
    const r = parseTableIntoView(v, text, true);
    if (!r.ok) { toast(r.message); return; }
    v.tableName = sourceLabel || `${v.name}数据表`;
    const jxMatched = v.jx ? autoMatchJxToItems(v, false) : 0;
    let ecHint = "";
    if (!stationCfg.configured && isEcModel(cs.meta.model) && !MODELS_DB[resolveModelKey(cs.meta.model)]?.displayOnly) {
      const rec = recommendEcModel({ views: cs.views });
      if (rec.code !== resolveModelKey(cs.meta.model)) {
        cs.meta.model = rec.code;
        renderS3StationCard(cs.meta.model);
        ecHint = ` · 自动选型 → ${rec.code}`;
      }
    }
    const mmCount = v.items.filter(it => it.tolWarning).length;
    const mmHint = mmCount ? ` · ⚠ ${mmCount} 项疑似标称错配` : "";
    renderAll();
    recordHistory(`导入数据表（${r.count} 项）`);
    scheduleAutoSave();
    toast(`【${v.name}】已导入 ${r.count} 项${r.maxTrials >= 2 ? ` × ${r.maxTrials} 次` : ""}${jxMatched > 0 ? ` · 已自动关联 ${jxMatched} 项 .jx 矢量` : ""}${ecHint}${mmHint}`);
  }

  /* ========================================================================
     5.5 素材文件夹一键选择 / 重新扫描 / 拖入文件夹智能归类
     ======================================================================== */
  const RX_SAMPLE_PHOTO = /(实物|样品|样件|外观|实拍|产品照|照片|sample|photo|product|real)/i;
  const RX_BLUEPRINT_IMG = /(图纸|气泡|工程图|蓝图|尺寸图|图档|cad|dwg|drawing|blueprint|spec)/i;
  const IGNORED_SUBDIRS = new Set(["output", "export", "exports", "report", "reports", "报告", "导出", "输出", "backup", "bak", "old", "历史", "node_modules", "__macosx", "temp", "tmp"]);

  function probeImgDimensions(src) {
    return new Promise(resolve => {
      if (!src) return resolve({ w: 0, h: 0 });
      const img = new Image();
      img.onload = () => resolve({ w: img.naturalWidth || 1000, h: img.naturalHeight || 750 });
      img.onerror = () => resolve({ w: 0, h: 0 });
      img.src = src;
    });
  }

  async function pickMaterialFolder() {
    closeAllPopovers(false);
    if (bridge) {
      const btn = $("btnPickFolder");
      if (btn) btn.disabled = true;
      try {
        const res = await bridgeRequest({ type: "pickFolder", initialDir: cs.folderScan?.path || "" });
        if (res && res.ok) {
          await applyScannedFolderPayload(res);
        } else if (res && !res.cancelled && res.message) {
          toast("扫描文件夹失败：" + res.message);
        }
      } finally {
        if (btn) btn.disabled = false;
      }
      return;
    }
    $("inFolder")?.click();
  }

  async function rescanMaterialFolder() {
    closeAllPopovers(false);
    const dir = cs.folderScan?.path || "";
    if (!bridge || !dir) return pickMaterialFolder();
    const btn = $("btnRescanFolder");
    if (btn) btn.disabled = true;
    try {
      const res = await bridgeRequest({ type: "scanFolder", folderPath: dir });
      if (res && res.ok) {
        await applyScannedFolderPayload(res, { isRescan: true });
      } else {
        toast((res && res.message) || "重新扫描失败，请重新选择文件夹");
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function revealMaterialFolder() {
    const dir = cs.folderScan?.path || "";
    if (!bridge || !dir) return;
    const res = await bridgeRequest({ type: "revealFolder", folderPath: dir });
    if (res && !res.ok && res.message) toast(res.message);
  }

  async function applyScannedFolderPayload(res, opts = {}) {
    if (!res || !res.ok) return;
    const prevPath = cs.folderScan?.path || "";
    const prevName = cs.folderScan?.name || "";
    const isSameFolder = !!(opts.isRescan || (prevPath && res.folderPath && prevPath.toLowerCase() === res.folderPath.toLowerCase()));
    cs.folderScan = {
      path: res.folderPath || "",
      name: res.folderName || "素材文件夹",
      matchedCount: Number(res.matchedCount) || 0,
      ignoredFiles: Array.isArray(res.ignoredFiles) ? res.ignoredFiles : [],
      multiFace: !!res.multiFace
    };

    // 若项目尚未自定义命名（或沿用上一个文件夹自动命名），自动同步新文件夹名称
    const wasAutoTitle = !cs.title || cs.title === "未命名检测报告" || (prevName && cs.title === `${prevName} 检测报告`);
    if (cs.folderScan.name && wasAutoTitle) {
      cs.title = `${cs.folderScan.name} 检测报告`;
    }

    // 1. 共享客户工程图纸
    if (res.blueprint && res.blueprint.ok && res.blueprint.src) {
      const bp = res.blueprint;
      const unchangedBp = isSameFolder && cs.left.name === bp.fileName && cs.left.src;
      if (!unchangedBp) {
        cs.left.diskPath = bp.path || "";
        cs.left.pdfPages = bp.pdfPages || 1;
        cs.left.pdfPage = 0;
        cs.left._pdfB64 = "";
        cs.left.src = bp.src;
        cs.left.name = bp.fileName || "客户图纸";
        const dim = (bp.width > 0 && bp.height > 0) ? { w: bp.width, h: bp.height } : await probeImgDimensions(bp.src);
        cs.left.w = dim.w || 1000;
        cs.left.h = dim.h || 750;
      }
    }

    // 2. 各测量面素材导入（支持单面平铺 & 多面子文件夹）
    const facesIn = Array.isArray(res.faces) ? res.faces : [];
    const importedViews = [];
    const projectWasBlank = cs.views.length === 1 && !cs.views[0].right.src && cs.views[0].items.length === 0 && !cs.views[0].jx;

    if (res.multiFace && facesIn.length > 0 && (projectWasBlank || !isSameFolder)) {
      const nextViews = [];
      for (const f of facesIn) {
        const fname = (f.name || "").trim() || `面${nextViews.length + 1}`;
        const existing = isSameFolder ? cs.views.find(x => x.name === fname) : null;
        nextViews.push({ face: f, view: existing || createView(fname) });
      }
      cs.views = nextViews.map(x => x.view);
      for (const { face, view } of nextViews) {
        await populateViewFromScan(view, face, isSameFolder);
        importedViews.push(view);
      }
    } else if (facesIn.length > 0) {
      for (let i = 0; i < facesIn.length; i++) {
        const f = facesIn[i];
        let tv = null;
        if (f.name) {
          tv = cs.views.find(x => x.name === f.name);
          if (!tv) {
            if (i === 0 && projectWasBlank) { tv = cs.views[0]; tv.name = f.name; }
            else { tv = createView(f.name); cs.views.push(tv); }
          }
        } else {
          tv = activeView();
        }
        await populateViewFromScan(tv, f, isSameFolder);
        importedViews.push(tv);
      }
    }

    if (importedViews.length) {
      cs.activeViewId = importedViews[0].id;
      const av = activeView();
      if ($("tablePaste")) $("tablePaste").value = av.rawTableText || "";
    }

    renderAll();
    renderLabSampleStrip();
    requestAnimationFrame(() => {
      if (hasBlueprint()) fitPane("left");
      if (activeView().right.src) fitPane("right");
      updateTransforms();
    });
    recordHistory(`${opts.isRescan ? "重新扫描" : "导入"}素材文件夹：${cs.folderScan.name}`);
    scheduleAutoSave();

    const vr = getViewReadiness(activeView());
    const missNames = vr.missing.map(m => m.short).join("、");
    if (vr.ready) {
      toast(`✅ 已从「${cs.folderScan.name}」自动识别 ${cs.folderScan.matchedCount} 个文件${cs.folderScan.multiFace ? `（${importedViews.length} 个面）` : ""}，必需素材已齐备！`);
    } else if (cs.folderScan.matchedCount === 0) {
      toast(`⚠ 「${cs.folderScan.name}」中未找到可识别的检测素材，请参考下方清单放入截图与数据表`);
    } else {
      toast(`📂 已扫描「${cs.folderScan.name}」（识别 ${cs.folderScan.matchedCount} 个文件），还缺必需项：${missNames}`);
    }
  }

  async function populateViewFromScan(tv, f, isSameFolder) {
    // 2.1 实测截图
    const shotsIn = Array.isArray(f.shots) ? f.shots : [];
    if (shotsIn.length > 0) {
      if (!isSameFolder && tv.shots.length > 0) {
        tv.shots = [];
        tv.activeShotId = "";
        tv.right = { src: "", name: "", w: 0, h: 0, tx: 0, ty: 0, scale: 1, rot: 0, flipX: false };
      }
      for (const sh of shotsIn) {
        if (!sh || !sh.src) continue;
        const dim = (sh.width > 0 && sh.height > 0) ? { w: sh.width, h: sh.height } : await probeImgDimensions(sh.src);
        let entry = tv.shots.find(s => s.name === sh.fileName);
        if (entry) {
          entry.src = sh.src;
          if (dim.w > 0) { entry.w = dim.w; entry.h = dim.h; }
        } else {
          entry = {
            id: "sh" + (++cs.seq) + "_" + Math.random().toString(36).slice(2, 5),
            src: sh.src,
            name: sh.fileName || `${tv.name}截图_${tv.shots.length + 1}.png`,
            w: dim.w || 1000,
            h: dim.h || 750
          };
          tv.shots.push(entry);
        }
      }
      const activeShot = tv.shots.find(s => s.id === tv.activeShotId) || tv.shots[0];
      if (activeShot) {
        tv.activeShotId = activeShot.id;
        tv.right.src = activeShot.src;
        tv.right.name = activeShot.name;
        tv.right.w = activeShot.w || 1000;
        tv.right.h = activeShot.h || 750;
      }
    }

    // 2.2 闪测 / 二次元 .jx 程序
    if (f.jx && f.jx.text) {
      try {
        const parsed = parseJxXmlText(f.jx.text, f.jx.fileName || "program.jx", tv.right.w, tv.right.h);
        if (parsed.elements.length > 0) {
          tv.jx = parsed;
          // 二次元机台大行程坐标：自动生成暗场 CAD 全览矢量图作为主标注底图（原显微镜局部 BMP 保留在多图列表中随时切换）
          if (parsed.isStageCoords) {
            const wfUrl = renderJxWireframeDataUrl(parsed);
            if (wfUrl) {
              const wfName = `二次元全视野矢量图_${parsed.name}.png`;
              let wfEntry = tv.shots.find(s => s.name === wfName);
              if (wfEntry) {
                wfEntry.src = wfUrl; wfEntry.w = parsed.refW; wfEntry.h = parsed.refH;
              } else {
                wfEntry = { id: "sh" + (++cs.seq) + "_wf", src: wfUrl, name: wfName, w: parsed.refW, h: parsed.refH };
                tv.shots.unshift(wfEntry);
              }
              tv.activeShotId = wfEntry.id;
              tv.right.src = wfEntry.src;
              tv.right.name = wfEntry.name;
              tv.right.w = wfEntry.w;
              tv.right.h = wfEntry.h;
            }
          } else if (tv.right.src) {
            await autoAlignJxToShotAsync(tv.jx, tv.right.src, tv);
          }
          if (!stationCfg.configured && parsed.is2dCmm && (!cs.meta.model || cs.meta.model === "JX-SCC100X80-19X16" || (isEcModel(cs.meta.model) && !MODELS_DB[resolveModelKey(cs.meta.model)]?.displayOnly))) {
            const rec = recommendEcModel({ views: cs.views, jx: parsed });
            cs.meta.model = rec.code;
            renderS3StationCard(cs.meta.model);
            if (!cs.meta.cycle || cs.meta.cycle === "2.4 s / 件") cs.meta.cycle = "自动编程扫描（约 15–30 s / 件）";
          }
        }
      } catch {}
    }

    // 2.3 实测数据表格（若重新扫描且表内容未变，保留原有标点不重置）
    if (f.table && f.table.text) {
      const sameTable = isSameFolder && tv.items.length > 0 && tv.rawTableText === f.table.text;
      if (!sameTable) {
        const r = parseTableIntoView(tv, f.table.text, true);
        if (r.ok) {
          const sheetTag = f.table.sheetName ? ` (${f.table.sheetName})` : "";
          tv.tableName = `${f.table.fileName || "实测数据表"}${sheetTag}`;
        }
      }
    }

    // 2.4 若同时有 .jx 与表格，自动匹配矢量层
    if (tv.jx && tv.items.length > 0) autoMatchJxToItems(tv, false);

    // 2.5 样品实物照
    if (f.samplePhoto && f.samplePhoto.src) {
      tv.samplePhoto = f.samplePhoto.src;
      tv.samplePhotoName = f.samplePhoto.fileName || `${tv.name}样品实物照`;
    }
  }

  function computeBrowserDrawingScore(dataUrl) {
    return new Promise(resolve => {
      const im = new Image();
      im.onload = () => {
        try {
          const W = 120, H = 90;
          const cv = document.createElement("canvas");
          cv.width = W; cv.height = H;
          const ctx = cv.getContext("2d");
          ctx.drawImage(im, 0, 0, W, H);
          const d = ctx.getImageData(0, 0, W, H).data;
          let sumL = 0, vBright = 0, dark = 0, total = W * H;
          for (let i = 0; i < d.length; i += 4) {
            const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
            sumL += l;
            if (l >= 195) vBright++;
            else if (l <= 75) dark++;
          }
          resolve((sumL / total) + (100 * vBright / total) * 1.5 - (100 * dark / total) * 2.0);
        } catch { resolve(150); }
      };
      im.onerror = () => resolve(150);
      im.src = dataUrl;
    });
  }

  async function scanBrowserEntriesToPayload(items, rootFolderName) {
    // items: [{ file: File, relPath: "subdir/name.ext" | "name.ext" }]
    const buckets = new Map();
    const getBucket = key => {
      if (!buckets.has(key)) buckets.set(key, { name: key, shots: [], tables: [], blueprints: [], jxs: [], samplePhotos: [], ignored: [] });
      return buckets.get(key);
    };
    const rootB = getBucket("");

    for (const it of items) {
      const f = it.file;
      if (!f) continue;
      const name = f.name || "";
      if (!name || name.startsWith("~$") || name.startsWith(".") || /^(thumbs\.db|desktop\.ini)$/i.test(name)) continue;
      const parts = String(it.relPath || name).replace(/\\/g, "/").split("/").filter(Boolean);
      let dirKey = "";
      if (parts.length >= 2) {
        const sub = parts[0];
        if (sub.startsWith(".") || sub.startsWith("_") || IGNORED_SUBDIRS.has(sub.toLowerCase())) continue;
        if (parts.length > 2) continue; // 只扫描根和一级子目录
        dirKey = sub;
      }
      const b = getBucket(dirKey);
      const ext = (name.match(/\.[^.]+$/)?.[0] || "").toLowerCase();
      const stem = name.replace(/\.[^.]+$/, "");
      if (ext === ".jx") b.jxs.push(f);
      else if ([".xlsx", ".xls", ".csv", ".tsv"].includes(ext)) b.tables.push(f);
      else if (ext === ".pdf") b.blueprints.push(f);
      else if ((f.type && f.type.startsWith("image/")) || /\.(bmp|png|jpe?g|webp|tif|tiff)$/i.test(ext)) {
        if (RX_SAMPLE_PHOTO.test(stem)) b.samplePhotos.push(f);
        else if (RX_BLUEPRINT_IMG.test(stem)) b.blueprints.push(f);
        else b.shots.push(f);
      } else {
        b.ignored.push(name);
      }
    }

    // 浏览器端同步支持：若目录已有 .bmp 测量原图且混入无关键词的微信/钉钉乱码图，自动按图像亮度特征区分工程图纸与实物照
    for (const b of buckets.values()) {
      const hasBmp = b.shots.some(f => /\.bmp$/i.test(f.name || ""));
      if (hasBmp && (b.blueprints.length === 0 || b.samplePhotos.length === 0)) {
        const extras = b.shots.filter(f => !/\.bmp$/i.test(f.name || ""));
        if (extras.length > 0) {
          const scored = [];
          for (const ef of extras) {
            const durl = await readFileAsDataUrl(ef);
            scored.push({ file: ef, score: await computeBrowserDrawingScore(durl) });
          }
          scored.sort((a, c) => c.score - a.score);
          const used = new Set();
          if (b.blueprints.length === 0 && scored[0].score >= 185) {
            b.blueprints.push(scored[0].file); used.add(scored[0].file);
          }
          if (b.samplePhotos.length === 0) {
            const ph = [...scored].reverse().find(x => !used.has(x.file) && x.score < 185);
            if (ph) { b.samplePhotos.push(ph.file); used.add(ph.file); }
          }
          if (used.size) b.shots = b.shots.filter(f => !used.has(f));
        }
      }
    }

    const subKeys = [...buckets.keys()].filter(k => k !== "").sort();
    const hasMaterial = b => b.shots.length || b.tables.length || b.jxs.length || b.samplePhotos.length;
    const matSubs = subKeys.map(k => buckets.get(k)).filter(hasMaterial);
    const multiFace = matSubs.length > 0;

    const faceList = [];
    if (multiFace) {
      if (hasMaterial(rootB)) faceList.push({ name: matSubs.some(x => x.name === "正面") ? "主面" : "正面", b: rootB });
      for (const sb of matSubs) faceList.push({ name: sb.name, b: sb });
    } else {
      faceList.push({ name: "", b: rootB });
    }

    let matchedCount = 0;
    const ignoredAll = [...rootB.ignored];
    const pickBp = rootB.blueprints[0] || matSubs.flatMap(x => x.blueprints)[0] || null;
    let blueprintObj = null;
    if (pickBp) {
      if (/\.pdf$/i.test(pickBp.name)) {
        if (bridge) {
          const b64 = await readFileAsDataUrl(pickBp);
          const pr = await bridgeRequest({ type: "renderPdfPage", filename: pickBp.name, dataBase64: b64, page: 0 });
          if (pr && pr.ok && pr.preview_uri) {
            blueprintObj = { ok: true, fileName: pickBp.name, src: pr.preview_uri, pdfPages: pr.source_meta?.pdf_pages || 1 };
            matchedCount++;
          }
        }
      } else {
        const src = await readFileAsDataUrl(pickBp);
        const dim = await probeImgDimensions(src);
        blueprintObj = { ok: true, fileName: pickBp.name, src, width: dim.w, height: dim.h, pdfPages: 1 };
        matchedCount++;
      }
    }

    const facesOut = [];
    for (const { name, b } of faceList) {
      if (b !== rootB) ignoredAll.push(...b.ignored);
      const shotsOut = [];
      for (const sf of b.shots.slice(0, 12)) {
        const src = await readFileAsDataUrl(sf);
        const dim = await probeImgDimensions(src);
        shotsOut.push({ fileName: sf.name, src, width: dim.w, height: dim.h });
        matchedCount++;
      }
      let tableOut = null;
      if (b.tables.length) {
        const tf = b.tables[0];
        if (/\.xlsx?$/i.test(tf.name) && bridge) {
          const b64 = await readFileAsDataUrl(tf);
          const sr = await bridgeRequest({ type: "parseSpreadsheet", filename: tf.name, dataBase64: b64 });
          if (sr && sr.ok && sr.text) { tableOut = { ok: true, fileName: sr.fileName || tf.name, sheetName: sr.sheetName, text: sr.text }; matchedCount++; }
        } else if (!/\.xlsx?$/i.test(tf.name)) {
          tableOut = { ok: true, fileName: tf.name, text: await tf.text() };
          matchedCount++;
        }
      }
      let jxOut = null;
      if (b.jxs.length) {
        jxOut = { fileName: b.jxs[0].name, text: await readFileAsText(b.jxs[0]) };
        matchedCount++;
      }
      let sampleOut = null;
      if (b.samplePhotos.length) {
        const src = await readFileAsDataUrl(b.samplePhotos[0]);
        sampleOut = { fileName: b.samplePhotos[0].name, src };
        matchedCount++;
      }
      facesOut.push({ name, shots: shotsOut, table: tableOut, jx: jxOut, samplePhoto: sampleOut });
    }

    return {
      ok: true,
      folderPath: "",
      folderName: rootFolderName || "素材文件夹",
      multiFace,
      matchedCount,
      ignoredFiles: [...new Set(ignoredAll)].slice(0, 12),
      blueprint: blueprintObj,
      faces: facesOut
    };
  }

  async function readDirectoryEntryFiles(dirEntry, prefix = "", depth = 0) {
    const out = [];
    if (!dirEntry || depth > 2) return out;
    const reader = dirEntry.createReader();
    const readBatch = () => new Promise(res => reader.readEntries(res, () => res([])));
    while (true) {
      const batch = await readBatch();
      if (!batch || !batch.length) break;
      for (const ent of batch) {
        if (ent.isFile) {
          const file = await new Promise(res => ent.file(res, () => res(null)));
          if (file) out.push({ file, relPath: prefix ? `${prefix}/${ent.name}` : ent.name });
        } else if (ent.isDirectory && depth < 1) {
          const sub = await readDirectoryEntryFiles(ent, prefix ? `${prefix}/${ent.name}` : ent.name, depth + 1);
          out.push(...sub);
        }
      }
    }
    return out;
  }

  /* ========================================================================
     6. 原地弹出「绑定表格尺寸」浮窗 & 已有标点编辑泡
     ======================================================================== */
  function positionPopoverNear(popEl, clientX, clientY) {
    popEl.classList.add("on");
    const pw = popEl.offsetWidth || 326, ph = popEl.offsetHeight || 340;
    const vw = window.innerWidth, vh = window.innerHeight;
    let x = clientX + 14, y = clientY + 14;
    if (x + pw > vw - 12) x = Math.max(12, clientX - pw - 14);
    if (y + ph > vh - 12) y = Math.max(54, vh - ph - 12);
    popEl.style.left = Math.round(x) + "px";
    popEl.style.top = Math.round(y) + "px";
  }

  function closeAllPopovers(clearPending = false) {
    ["bindPopover", "pinEditPopover", "shotMenuPop", "bpMenuPop", "jxMenuPop", "posturePop", "projMenuPop", "editHistPop", "canvasCtxMenu", "moreMenuPop", "acFixture", "acLabNote"].forEach(id => $(id)?.classList.remove("on"));
    $("btnEditHist")?.classList.remove("on");
    $("btnMoreMenu")?.classList.remove("on");
    $("projSwitcher")?.classList.remove("open");
    $("btnProjDrop")?.setAttribute("aria-expanded", "false");
    if (clearPending) {
      cs.pendingPin = null;
      cs.ghostPin = null;
      cs.selectedJxId = null;
      updateTransforms();
      renderControls();
    }
  }

  function openBindPopover(clientX, clientY) {
    ["pinEditPopover", "shotMenuPop", "bpMenuPop", "jxMenuPop", "posturePop", "projMenuPop", "editHistPop", "canvasCtxMenu", "moreMenuPop"].forEach(id => $(id)?.classList.remove("on"));
    $("btnEditHist")?.classList.remove("on");
    $("btnMoreMenu")?.classList.remove("on");
    $("projSwitcher")?.classList.remove("open");
    $("btnProjDrop")?.setAttribute("aria-expanded", "false");
    const v = activeView();
    const jxEl = cs.pendingPin?.jxElem || null;
    $("bpPopTitle").textContent = cs.pendingPin?.rebindItemId
      ? "换绑表格尺寸"
      : (jxEl ? `绑定 .jx「${jxEl.name}」→ 表格尺寸` : `绑定尺寸 · ${v.name}`);
    $("bpSearch").value = "";
    if (jxEl) {
      $("bpCustomName").value = jxEl.name || "";
      const calVal = jxEl.mmVal != null ? jxEl.mmVal : (jxEl.pxVal != null && v.jx?.mmPerPx > 0 ? +(jxEl.pxVal * v.jx.mmPerPx).toFixed(4) : "");
      $("bpCustomNom").value = calVal !== "" ? String(calVal) : "";
      $("bpCustomRow").style.display = v.items.length === 0 ? "flex" : "none";
    } else {
      $("bpCustomRow").style.display = "none";
    }
    cs.bindStatusOverride = "AUTO";
    cs.bindKbdIdx = -1; // -1 表示自动定位到下一个未标项（#1 标完后自动高亮 #2，但不打乱列表顺序）
    document.querySelectorAll("#bpStatusBar .st-chip").forEach(b => b.classList.toggle("on", b.dataset.st === "AUTO"));
    document.querySelectorAll("#bpScopeSeg button").forEach(b => b.classList.toggle("on", b.dataset.s === cs.bindScope));
    $("bpOnlyUnbound")?.classList.toggle("on", !!cs.bindOnlyUnbound);
    renderBindPopoverList(true);
    positionPopoverNear($("bindPopover"), clientX, clientY);
    setTimeout(() => $("bpSearch").focus(), 20);
  }

  function renderBindPopoverList(scrollToActive = false) {
    const listEl = $("bpPopList");
    const kw = ($("bpSearch").value || "").trim().toLowerCase();
    const curV = activeView();
    const all = allItemsWithView();
    const source = cs.bindScope === "all" ? all : all.filter(x => x.view.id === curV.id);

    const isBound = it => !!(it.rightPin || it.leftPin);
    const filtered = source.filter(({ view, item }) => {
      if (cs.bindOnlyUnbound && isBound(item)) return false;
      if (!kw) return true;
      return `${item.globalIndex} ${item.index} ${item.name} ${view.name} ${item.nom}`.toLowerCase().includes(kw);
    });

    // 关键：保持 #1 #2 #3 自然表格顺序，不把已标项移到末尾，避免行位漂移导致点第2行误绑成 #3！
    const ordered = filtered;
    const unboundCount = source.filter(x => !isBound(x.item)).length;
    const firstUnboundIdx = ordered.findIndex(x => !isBound(x.item));

    cs.bindRenderedIds = ordered.map(x => x.item.id);
    if (cs.bindKbdIdx < 0 || cs.bindKbdIdx >= ordered.length) {
      cs.bindKbdIdx = firstUnboundIdx >= 0 ? firstUnboundIdx : 0;
    }

    if (!ordered.length) {
      listEl.innerHTML = `<div style="padding:18px 10px;text-align:center;color:var(--ink-3);font-size:11.5px;line-height:1.6;">
        ${source.length ? (cs.bindOnlyUnbound ? "当前所有尺寸均已绑定！可点右上角「仅未标」取消筛选" : "没有匹配的尺寸") : `【${esc(curV.name)}】尚未导入表格数据`}<br/>
        点左下角 <b>＋ 自定义项</b> 立即建项，或点 <b>📊 导入/粘贴表</b>
      </div>`;
      return;
    }

    let html = `<div class="pop-grp-lbl">按表序固定排列 · 待标 ${unboundCount} / 共 ${source.length} 项（回车直接绑高亮项）</div>`;
    ordered.forEach(({ view, item }, flatIdx) => {
      const st = STATUS_META[item.status] || STATUS_META.PENDING;
      const u = item.unit || "mm";
      const bnd = isBound(item);
      const isNextUnbound = !bnd && flatIdx === firstUnboundIdx;
      const faceBadge = cs.bindScope === "all" ? `<span style="font-size:10px;color:var(--ink-3);">[${esc(view.name)}]</span>` : "";
      const dispName = String(item.name || "").trim() === String(item.globalIndex) ? `尺寸 ${item.name}` : item.name;
      html += `<button type="button" class="pop-item${bnd ? " is-bound" : ""}${flatIdx === cs.bindKbdIdx ? " kbd-on" : ""}" data-id="${item.id}" data-fi="${flatIdx}">
        <div class="pop-item-l">
          <div class="pop-item-name">
            <span class="pop-num">#${item.globalIndex}</span>${faceBadge}<span>${esc(dispName)}</span>
            ${isNextUnbound ? `<span class="pop-next-tag">下一项 · Enter</span>` : ""}
          </div>
          <div class="pop-item-sub">标 ${fmtNum(item.nom, 3)} · 实测 ${fmtNum(item.actual, 3)} ${u}${item.trials?.length >= 2 ? ` · R ${fmtNum(item.range, 4)}` : ""}${item.outOfTolCount ? ` · ⚠️${item.outOfTolCount}超` : ""}</div>
        </div>
        <span class="pop-badge ${bnd ? "bound-ok" : item.status}">${bnd ? "✓ 已标" : st.label}</span>
      </button>`;
    });
    listEl.innerHTML = html;

    listEl.querySelectorAll(".pop-item").forEach(btn => {
      btn.addEventListener("click", () => commitBindToItem(btn.dataset.id));
    });
    if (scrollToActive) {
      const actEl = listEl.querySelector(`.pop-item[data-fi="${cs.bindKbdIdx}"]`);
      if (actEl) actEl.scrollIntoView({ block: "nearest" });
    }
  }

  function commitBindToItem(itemId) {
    const pp = cs.pendingPin;
    if (!pp) return;
    const found = findItemById(itemId);
    if (!found) return;
    const { view, item } = found;
    const curV = activeView();

    // 若是「换绑」：清除原旧项上对应的标点，迁移到新选中的尺寸上
    if (pp.rebindItemId && pp.rebindItemId !== itemId) {
      const oldFound = findItemById(pp.rebindItemId);
      if (oldFound) {
        if (pp.leftPin) oldFound.item.leftPin = null;
        if (pp.rightPin) { oldFound.item.rightPin = null; oldFound.item.shotId = ""; }
      }
    }

    if (pp.leftPin) item.leftPin = pp.leftPin;
    if (pp.rightPin) {
      item.rightPin = pp.rightPin;
      item.shotId = pp.shotId || curV.activeShotId || "";
      if (pp.rightPin.jxId) { item.jxId = pp.rightPin.jxId; item.jxName = pp.rightPin.jxName || ""; }
    }
    if (cs.bindStatusOverride !== "AUTO") item.status = cs.bindStatusOverride;

    const isRebind = !!(pp.rebindItemId && pp.rebindItemId !== itemId);
    cs.activeItemId = item.id;
    cs.selectedJxId = item.jxId || null;
    cs.pendingPin = null;
    cs.ghostPin = null;
    closeAllPopovers(false);
    renderAll();
    recordHistory(`${isRebind ? "换绑" : "绑定"}标点 #${item.globalIndex} ${item.name}`);
    scheduleAutoSave();

    const paired = view.items.filter(x => x.leftPin && x.rightPin).length;
    if (hasBlueprint() && paired === 2 && !view.align) {
      toast(`已绑定 #${item.globalIndex}「${item.name}」· 已凑齐 2 组配对，在画布右键选择「🧲 两点自动对齐」即可自动旋转对齐！`);
    } else {
      toast(`已绑定 #${item.globalIndex}「${item.name}」`);
    }
  }

  function openPinEditPopover(itemId, clientX, clientY) {
    ["bindPopover", "shotMenuPop", "bpMenuPop", "jxMenuPop", "posturePop", "projMenuPop", "editHistPop", "canvasCtxMenu"].forEach(id => $(id)?.classList.remove("on"));
    $("btnEditHist")?.classList.remove("on");
    $("projSwitcher")?.classList.remove("open");
    $("btnProjDrop")?.setAttribute("aria-expanded", "false");
    const found = findItemById(itemId);
    if (!found) return;
    const { view, item } = found;
    cs.editPinItemId = item.id;
    cs.activeItemId = item.id;
    cs.selectedJxId = item.jxId || null;
    const u = item.unit || "mm";
    $("epTitle").textContent = `#${item.globalIndex} ${item.name} (${view.name})`;
    $("epMetrics").innerHTML = `标准值：<b>${fmtNum(item.nom)} ${u}</b>（${item.low >= 0 ? "+" : ""}${item.low} / +${Math.abs(item.up)}）<br/>` +
      `实测${item.trials?.length >= 2 ? `${item.trials.length}次均值` : "值"}：<b>${fmtNum(item.actual)} ${u}</b>` +
      (item.trials?.length >= 2 ? ` · 极差 <b>${fmtNum(item.range)}</b> (${item.tolUsagePct ?? "—"}%)` : "");
    $("epNoteInp").value = item.note || "";
    document.querySelectorAll("#epStatusBar .st-chip").forEach(b => b.classList.toggle("on", b.dataset.st === item.status));
    positionPopoverNear($("pinEditPopover"), clientX, clientY);
    renderAll();
  }

  function openCanvasContextMenu(clientX, clientY) {
    const menu = $("canvasCtxMenu");
    if (!menu) return;
    closeAllPopovers(false);
    const v = activeView(), bpOk = hasBlueprint();
    const paired = v.items.filter(x => x.leftPin && x.rightPin).length;
    const canUndo = undoIdx > 0;
    const canRedo = undoIdx >= 0 && undoIdx < undoStack.length - 1;
    const alignRight = v.align ? `${v.align.rotDeg}°` : `${paired}/2`;
    const alignLabel = v.align ? "🧲 已自动对齐" : "🧲 两点自动对齐";

    const dualOrSingleHtml = bpOk
      ? `<button type="button" class="ctx-item${cs.syncView ? " on" : ""}" data-act="sync" role="menuitem">
           <span class="ctx-item-l">🔗 同步缩放平移</span><span class="ctx-k">${cs.syncView ? "✓ 开启" : "关闭"}</span>
         </button>
         <button type="button" class="ctx-item${v.align ? " ok-on" : ""}" data-act="align" role="menuitem">
           <span class="ctx-item-l">${alignLabel}</span><span class="ctx-k">${alignRight}</span>
         </button>`
      : `<button type="button" class="ctx-item" data-act="add-bp" role="menuitem">
           <span class="ctx-item-l">＋ 补充客户图纸</span><span class="ctx-k">双屏对比</span>
         </button>`;

    menu.innerHTML =
      `<div class="ctx-sec">操作模式</div>` +
      `<button type="button" class="ctx-item${cs.interactMode === "pin" ? " on" : ""}" data-act="mode-pin" role="menuitem">` +
        `<span class="ctx-item-l">🎯 标点模式</span><span class="ctx-k">${cs.interactMode === "pin" ? "✓" : ""}</span>` +
      `</button>` +
      `<button type="button" class="ctx-item${cs.interactMode === "pan" ? " on" : ""}" data-act="mode-pan" role="menuitem">` +
        `<span class="ctx-item-l">✋ 拖动画布</span><span class="ctx-k">${cs.interactMode === "pan" ? "✓ · 空格" : "空格"}</span>` +
      `</button>` +
      `<div class="ctx-sep"></div>` +
      `<div class="ctx-sec">标注形状</div>` +
      `<button type="button" class="ctx-item${cs.pinTool === "point" ? " on" : ""}" data-act="tool-point" role="menuitem">` +
        `<span class="ctx-item-l">⭕ 圆点标注</span><span class="ctx-k">${cs.pinTool === "point" ? "✓" : ""}</span>` +
      `</button>` +
      `<button type="button" class="ctx-item${cs.pinTool === "line" ? " on" : ""}" data-act="tool-line" role="menuitem">` +
        `<span class="ctx-item-l">📏 线段标注</span><span class="ctx-k">${cs.pinTool === "line" ? "✓" : ""}</span>` +
      `</button>` +
      `<div class="ctx-sep"></div>` +
      `<div class="ctx-sec">视图与对齐</div>` +
      dualOrSingleHtml +
      `<button type="button" class="ctx-item" data-act="fit" role="menuitem">` +
        `<span class="ctx-item-l">↺ 复位画布视野</span><span class="ctx-k">100%</span>` +
      `</button>` +
      `<div class="ctx-sep"></div>` +
      `<button type="button" class="ctx-item" data-act="undo" role="menuitem"${canUndo ? "" : " disabled"}>` +
        `<span class="ctx-item-l">↶ 撤销上一步</span><span class="ctx-k">Ctrl+Z</span>` +
      `</button>` +
      `<button type="button" class="ctx-item" data-act="redo" role="menuitem"${canRedo ? "" : " disabled"}>` +
        `<span class="ctx-item-l">↷ 重做下一步</span><span class="ctx-k">Ctrl+Y</span>` +
      `</button>`;

    menu.querySelectorAll(".ctx-item[data-act]").forEach(btn => {
      btn.addEventListener("click", () => {
        const act = btn.dataset.act;
        closeAllPopovers(false);
        if (act === "mode-pin") {
          cs.interactMode = "pin"; renderControls(); toast("已切换至「🎯 标点模式」");
        } else if (act === "mode-pan") {
          cs.interactMode = "pan"; renderControls(); toast("已切换至「✋ 拖动画布」（也可随时按住空格临时拖动）");
        } else if (act === "tool-point") {
          cs.interactMode = "pin"; cs.pinTool = "point"; renderControls(); toast("已切换至「⭕ 圆点标注」");
        } else if (act === "tool-line") {
          cs.interactMode = "pin"; cs.pinTool = "line"; renderControls(); toast("已切换至「📏 线段标注」（在图上拖拽拉出线段）");
        } else if (act === "sync") {
          cs.syncView = !cs.syncView; renderControls(); toast(cs.syncView ? "已开启双屏同步缩放平移" : "已关闭双屏同步缩放平移");
        } else if (act === "align") {
          computeTwoPointAlignment(true);
        } else if (act === "add-bp") {
          $("inBp")?.click();
        } else if (act === "fit") {
          if (cs.left.w) fitPane("left");
          if (activeView().right.w) fitPane("right");
          updateTransforms();
          toast("已复位画布视野");
        } else if (act === "undo") {
          undoAction(false);
        } else if (act === "redo") {
          redoAction(false);
        }
      });
    });

    menu.classList.add("on");
    const mw = menu.offsetWidth || 224, mh = menu.offsetHeight || 340;
    const vw = window.innerWidth, vh = window.innerHeight;
    let x = clientX + 4, y = clientY + 4;
    if (x + mw > vw - 10) x = Math.max(10, clientX - mw - 4);
    if (y + mh > vh - 10) y = Math.max(54, vh - mh - 10);
    menu.style.left = Math.round(x) + "px";
    menu.style.top = Math.round(y) + "px";
  }

  /* ========================================================================
     7. 全屏画布绘制、标点反旋正向、跨屏 Bezier 连线与鼠标交互
     ======================================================================== */
  function updateOnion() {
    const onion = $("onionImg"), v = activeView();
    if (!cs.left.w || !v.right.w || !v.right.src || cs.onionOpacity <= 0) { onion.classList.remove("on"); return; }
    if (onion.getAttribute("src") !== v.right.src) onion.src = v.right.src;
    onion.classList.add("on");
    onion.style.opacity = String(cs.onionOpacity / 100);
    onion.style.width = v.right.w + "px"; onion.style.height = v.right.h + "px";
    const flip = v.right.flipX ? -1 : 1;
    if (v.align && !!v.align.flipX === !!v.right.flipX) {
      const { a, b, cLx, cLy, cRx, cRy, scaleRtoL, rotDeg } = v.align;
      onion.style.left = (cs.left.w / 2 + cLx - (a * cRx - b * cRy)) + "px";
      onion.style.top = (cs.left.h / 2 + cLy - (b * cRx + a * cRy)) + "px";
      onion.style.transform = `translate(-50%, -50%) scale(${scaleRtoL}) rotate(${rotDeg}deg) scaleX(${flip})`;
    } else {
      const fitS = Math.min(cs.left.w / v.right.w, cs.left.h / v.right.h);
      onion.style.left = (cs.left.w / 2) + "px"; onion.style.top = (cs.left.h / 2) + "px";
      onion.style.transform = `translate(-50%, -50%) scale(${fitS}) rotate(${v.right.rot || 0}deg) scaleX(${flip})`;
    }
  }

  function updateTransforms() {
    ["left", "right"].forEach(side => {
      const p = getPaneObj(side);
      const layer = $(side === "left" ? "leftLayer" : "rightLayer");
      const zp = $(side === "left" ? "leftZoomVal" : "rightZoomVal");
      if (layer && p.w) {
        layer.style.transform = `translate(-50%, -50%) translate(${p.tx.toFixed(2)}px, ${p.ty.toFixed(2)}px) scale(${p.scale.toFixed(5)}) rotate(${p.rot || 0}deg) scaleX(${p.flipX ? -1 : 1})`;
      }
      if (zp) zp.textContent = Math.round((p.scale || 1) * 100) + "%";
    });
    updateOnion();
    renderRightJxLayer();
    renderPanePins("left");
    renderPanePins("right");
  }

  /* ---- 渲染右图 .jx 矢量测量层（与原始 BMP 像素 1:1 精确同坐标系 + 高对比度 4 层选中高亮） ---- */
  function estLabelWidth(txt, fs) {
    let units = 0;
    for (const ch of String(txt || "")) units += /[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/.test(ch) ? 1.04 : 0.62;
    return Math.max(36, Math.ceil(units * fs) + 16);
  }

  function renderRightJxLayer() {
    const svg = $("rightJxSvg");
    if (!svg) return;
    const v = activeView(), p = v.right, jx = v.jx;
    const isWfShot = /^二次元全视野矢量图_/.test(p.name || "");
    if (!jx || !jx.elements?.length || jx.showLayer === false || !p.w || !p.h || (jx.isStageCoords && !isWfShot)) {
      svg.classList.remove("has-sel");
      svg.innerHTML = "";
      return;
    }
    svg.setAttribute("viewBox", `0 0 ${p.w} ${p.h}`);
    const sx = p.w / Math.max(1, jx.refW || p.w);
    const sy = p.h / Math.max(1, jx.refH || p.h);
    const invS = 1 / Math.max(0.08, p.scale || 1);
    const flip = p.flipX ? -1 : 1, rot = p.rot || 0;
    const actItem = v.items.find(it => it.id === cs.activeItemId);
    const actJxId = cs.selectedJxId || (actItem ? actItem.jxId : null);
    svg.classList.toggle("has-sel", actJxId != null);
    const sw = px => (px * invS).toFixed(2);
    const hitW = sw(44);
    const crossR = 10 * invS;

    // 选中的图元排在最后绘制，确保高亮光环与标签永远置顶
    const ordered = [...jx.elements].sort((a, b) => (a.id === actJxId ? 1 : 0) - (b.id === actJxId ? 1 : 0));

    let html = "";
    for (const e of ordered) {
      const boundIt = v.items.find(it => it.jxId === e.id);
      const isSel = e.id === actJxId;
      const isHov = e.id === cs.hoverJxId;
      const col = e.color || "#33d17a";
      const pts = (e.points || []).map(pt => ({ x: pt.x * sx, y: pt.y * sy }));
      let shapes = "", haloHov = "", haloSel = "", lx = e.cx * sx, ly = e.cy * sy;

      if ((e.type === "Circle" || e.type === "CircleArc") && pts.length >= 1 && (e.radius || 0) > 0) {
        const cx = pts[0].x, cy = pts[0].y, r = (e.radius || 0) * ((sx + sy) / 2);
        const crS = crossR * 1.5;
        shapes = `<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${r.toFixed(2)}" fill="none" stroke="${col}" stroke-width="${sw(2.2)}"/>
          <line x1="${(cx - crossR).toFixed(2)}" y1="${cy.toFixed(2)}" x2="${(cx + crossR).toFixed(2)}" y2="${cy.toFixed(2)}" stroke="${col}" stroke-width="${sw(1.6)}"/>
          <line x1="${cx.toFixed(2)}" y1="${(cy - crossR).toFixed(2)}" x2="${cx.toFixed(2)}" y2="${(cy + crossR).toFixed(2)}" stroke="${col}" stroke-width="${sw(1.6)}"/>
          <circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${Math.max(r, 26 * invS).toFixed(2)}" fill="rgba(0,0,0,0)" stroke="rgba(0,0,0,0)" stroke-width="${hitW}"/>`;
        haloHov = `<g class="jx-halo-hov">
          <circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${r.toFixed(2)}" fill="rgba(56,189,248,0.14)" stroke="rgba(56,189,248,0.48)" stroke-width="${sw(10)}"/>
          <circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${r.toFixed(2)}" fill="none" stroke="#38bdf8" stroke-width="${sw(3.2)}"/>
        </g>`;
        haloSel = `<g class="jx-halo-sel">
          <circle class="jx-aura-pulse" cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${r.toFixed(2)}" fill="rgba(255,107,0,0.22)" stroke="#ff6b00" stroke-opacity="0.50" stroke-width="${sw(16)}"/>
          <circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${r.toFixed(2)}" fill="none" stroke="#ffffff" stroke-width="${sw(7.4)}"/>
          <circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${r.toFixed(2)}" fill="none" stroke="#ff6b00" stroke-width="${sw(4.0)}"/>
          <line x1="${(cx - crS).toFixed(2)}" y1="${cy.toFixed(2)}" x2="${(cx + crS).toFixed(2)}" y2="${cy.toFixed(2)}" stroke="#ffffff" stroke-width="${sw(4.0)}"/>
          <line x1="${cx.toFixed(2)}" y1="${(cy - crS).toFixed(2)}" x2="${cx.toFixed(2)}" y2="${(cy + crS).toFixed(2)}" stroke="#ffffff" stroke-width="${sw(4.0)}"/>
          <line x1="${(cx - crS).toFixed(2)}" y1="${cy.toFixed(2)}" x2="${(cx + crS).toFixed(2)}" y2="${cy.toFixed(2)}" stroke="#ff6b00" stroke-width="${sw(2.2)}"/>
          <line x1="${cx.toFixed(2)}" y1="${(cy - crS).toFixed(2)}" x2="${cx.toFixed(2)}" y2="${(cy + crS).toFixed(2)}" stroke="#ff6b00" stroke-width="${sw(2.2)}"/>
        </g>`;
        lx = cx + r * 1.05 + 12 * invS; ly = cy - r * 0.52;
      } else if ((e.type === "Distance" || e.type === "XDistance" || e.type === "YDistance") && pts.length >= 4) {
        const useCadBar = isCleanJxCadBar(e, jx.refW || p.w, jx.refH || p.h);
        const lineSegs = (stroke, w, op = 1) => useCadBar
          ? `<line x1="${pts[2].x.toFixed(2)}" y1="${pts[2].y.toFixed(2)}" x2="${pts[3].x.toFixed(2)}" y2="${pts[3].y.toFixed(2)}" stroke="${stroke}" stroke-opacity="${op}" stroke-width="${w}" stroke-linecap="round"/>`
          : `<line x1="${pts[0].x.toFixed(2)}" y1="${pts[0].y.toFixed(2)}" x2="${pts[1].x.toFixed(2)}" y2="${pts[1].y.toFixed(2)}" stroke="${stroke}" stroke-opacity="${op}" stroke-width="${w}" stroke-linecap="round"/>`;
        const extSegs = useCadBar
          ? `<line x1="${pts[0].x.toFixed(2)}" y1="${pts[0].y.toFixed(2)}" x2="${pts[2].x.toFixed(2)}" y2="${pts[2].y.toFixed(2)}" stroke="${col}" stroke-opacity="0.45" stroke-width="${sw(1.2)}" stroke-dasharray="${sw(6)},${sw(4)}"/>
          <line x1="${pts[1].x.toFixed(2)}" y1="${pts[1].y.toFixed(2)}" x2="${pts[3].x.toFixed(2)}" y2="${pts[3].y.toFixed(2)}" stroke="${col}" stroke-opacity="0.45" stroke-width="${sw(1.2)}" stroke-dasharray="${sw(6)},${sw(4)}"/>`
          : "";
        shapes = `${lineSegs(col, sw(2.0), boundIt ? 0.35 : 0.92)}${extSegs}${lineSegs("rgba(0,0,0,0)", hitW)}`;
        haloHov = `<g class="jx-halo-hov">
          ${lineSegs("#38bdf8", sw(10), 0.48)}
          ${lineSegs("#38bdf8", sw(3.2))}
        </g>`;
        haloSel = `<g class="jx-halo-sel">
          <g class="jx-aura-pulse">${lineSegs("#ff6b00", sw(16), 0.50)}</g>
          ${lineSegs("#ffffff", sw(7.4))}
          ${lineSegs("#ff6b00", sw(4.0))}
        </g>`;
        if (useCadBar) { lx = (pts[2].x + pts[3].x) / 2; ly = (pts[2].y + pts[3].y) / 2; }
      } else if (pts.length >= 2) {
        const isClosed = (e.type === "Rectangle" || e.type === "Ring") && pts.length > 2;
        const tag = isClosed ? "polygon" : "polyline";
        const dStr = pts.map(q => `${q.x.toFixed(2)},${q.y.toFixed(2)}`).join(" ");
        shapes = `<${tag} points="${dStr}" fill="none" stroke="${col}" stroke-width="${sw(2.2)}"/>
          <${tag} points="${dStr}" fill="none" stroke="rgba(0,0,0,0)" stroke-width="${hitW}"/>`;
        haloHov = `<g class="jx-halo-hov">
          <${tag} points="${dStr}" fill="${isClosed ? "rgba(56,189,248,0.14)" : "none"}" stroke="rgba(56,189,248,0.48)" stroke-width="${sw(10)}" stroke-linecap="round"/>
          <${tag} points="${dStr}" fill="none" stroke="#38bdf8" stroke-width="${sw(3.2)}" stroke-linecap="round"/>
        </g>`;
        haloSel = `<g class="jx-halo-sel">
          <${tag} class="jx-aura-pulse" points="${dStr}" fill="${isClosed ? "rgba(255,107,0,0.22)" : "none"}" stroke="#ff6b00" stroke-opacity="0.50" stroke-width="${sw(16)}" stroke-linecap="round"/>
          <${tag} points="${dStr}" fill="none" stroke="#ffffff" stroke-width="${sw(7.4)}" stroke-linecap="round"/>
          <${tag} points="${dStr}" fill="none" stroke="#ff6b00" stroke-width="${sw(4.0)}" stroke-linecap="round"/>
        </g>`;
      } else if (pts.length === 1) {
        const cx = pts[0].x, cy = pts[0].y;
        shapes = `<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${(6 * invS).toFixed(2)}" fill="${col}" stroke="#fff" stroke-width="${sw(1.6)}"/>
          <circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${(28 * invS).toFixed(2)}" fill="rgba(0,0,0,0)"/>`;
        haloHov = `<g class="jx-halo-hov"><circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${(14 * invS).toFixed(2)}" fill="rgba(56,189,248,0.25)" stroke="#38bdf8" stroke-width="${sw(3.2)}"/></g>`;
        haloSel = `<g class="jx-halo-sel">
          <circle class="jx-aura-pulse" cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${(18 * invS).toFixed(2)}" fill="rgba(255,107,0,0.30)" stroke="#ff6b00" stroke-opacity="0.55" stroke-width="${sw(12)}"/>
          <circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${(14 * invS).toFixed(2)}" fill="none" stroke="#ffffff" stroke-width="${sw(5.5)}"/>
          <circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${(14 * invS).toFixed(2)}" fill="none" stroke="#ff6b00" stroke-width="${sw(3.2)}"/>
        </g>`;
      }

      let lblSvg = "";
      if (jx.showLabels !== false) {
        const valTxt = boundIt ? `#${boundIt.globalIndex} ${boundIt.name} ${fmtNum(boundIt.actual, 4)}` : `${e.name} ${jxFormatVal(e, jx)}`;
        if (isSel) {
          const pw = estLabelWidth(valTxt, 13.5);
          lblSvg = `<g transform="translate(${lx.toFixed(2)},${ly.toFixed(2)}) scale(${flip},1) rotate(${-rot}) scale(${invS.toFixed(5)})">
            <rect x="-8" y="-17" width="${pw}" height="25" rx="7" fill="#ff6b00" stroke="#ffffff" stroke-width="2"/>
            <text x="0" y="0.5" fill="#ffffff" font-size="13.5" font-weight="800" font-family="Microsoft YaHei,Consolas,sans-serif">${esc(valTxt)}</text>
          </g>`;
        } else {
          lblSvg = `<g class="jx-lbl-idle" transform="translate(${lx.toFixed(2)},${ly.toFixed(2)}) scale(${flip},1) rotate(${-rot}) scale(${invS.toFixed(5)})">
            <text x="0" y="0" fill="${boundIt ? "#93c5fd" : col}" font-size="13" font-weight="700" font-family="Microsoft YaHei,Consolas,sans-serif" paint-order="stroke" stroke="#0b0e12" stroke-width="3.8" stroke-linejoin="round">${esc(valTxt)}</text>
          </g>`;
        }
      }
      html += `<g class="jx-elem${isSel ? " is-sel" : ""}${isHov ? " is-hov" : ""}" data-jxid="${e.id}"><title>${esc(e.name)} (${esc(e.type)}) · ${esc(jxFormatVal(e, jx))}</title>${shapes}${haloHov}${haloSel}${lblSvg}</g>`;
    }
    svg.innerHTML = html;
  }

  function renderPanePins(side) {
    const svg = $(side === "left" ? "leftPins" : "rightPins");
    const p = getPaneObj(side), v = activeView();
    if (!svg || !p.w || !p.h) { if (svg) svg.innerHTML = ""; return; }
    svg.setAttribute("viewBox", `0 0 ${p.w} ${p.h}`);
    const invS = 1 / Math.max(0.08, p.scale || 1), flip = p.flipX ? -1 : 1, rot = p.rot || 0;
    allItemsWithView();

    // 左图显示当前面的标注点（同时淡显其他面的点便于整体参考）；右图只显示贴在当前截图上的点
    const drawList = side === "left"
      ? allItemsWithView().filter(({ item }) => !!item.leftPin)
      : v.items.filter(it => it.rightPin && (!it.shotId || it.shotId === v.activeShotId)).map(item => ({ view: v, item }));

    let html = "";
    for (const { view, item } of drawList) {
      const pin = side === "left" ? item.leftPin : item.rightPin;
      const isSameFace = view.id === v.id;
      const isAct = item.id === cs.activeItemId, isHov = item.id === cs.hoverItemId;
      const st = STATUS_META[item.status] || STATUS_META.PENDING;
      const col = isAct ? "#2563eb" : (isHov ? "#0ea5e9" : st.color);
      const op = isSameFace ? 1 : 0.42;

      let px, py, lineHtml = "";
      if (pin.type === "line") {
        const x1 = pin.u1 * p.w, y1 = pin.v1 * p.h, x2 = pin.u2 * p.w, y2 = pin.v2 * p.h;
        px = (x1 + x2) / 2; py = (y1 + y2) / 2;
        const sw = (isAct ? 3.2 : 2.2) * invS, er = 4.2 * invS;
        let extHtml = "";
        if (pin.a1u != null && pin.a2u != null) {
          const ax1 = pin.a1u * p.w, ay1 = pin.a1v * p.h, ax2 = pin.a2u * p.w, ay2 = pin.a2v * p.h;
          extHtml = `<line x1="${ax1}" y1="${ay1}" x2="${x1}" y2="${y1}" stroke="${col}" stroke-width="${1.2 * invS}" stroke-dasharray="${5 * invS} ${3.5 * invS}" opacity=".62"/>
            <line x1="${ax2}" y1="${ay2}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="${1.2 * invS}" stroke-dasharray="${5 * invS} ${3.5 * invS}" opacity=".62"/>
            <circle cx="${ax1}" cy="${ay1}" r="${3.0 * invS}" fill="${col}" stroke="#fff" stroke-width="${1.2 * invS}"/>
            <circle cx="${ax2}" cy="${ay2}" r="${3.0 * invS}" fill="${col}" stroke="#fff" stroke-width="${1.2 * invS}"/>`;
        }
        lineHtml = `${extHtml}<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#fff" stroke-width="${sw + 2 * invS}" stroke-linecap="round" opacity=".82"/>
          <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="${sw}" stroke-linecap="round"/>
          <circle cx="${x1}" cy="${y1}" r="${er}" fill="${col}" stroke="#fff" stroke-width="${1.5 * invS}"/>
          <circle cx="${x2}" cy="${y2}" r="${er}" fill="${col}" stroke="#fff" stroke-width="${1.5 * invS}"/>`;
      } else { px = pin.u * p.w; py = pin.v * p.h; }

      const r = isAct ? 13 : (isHov ? 12 : 10.5);
      const spotSvg = (side === "left" && isAct)
        ? `<circle class="bp-focus-ring" r="${r + 18}" fill="rgba(11,95,255,0.12)" stroke="#0b5fff" stroke-width="2" stroke-dasharray="5 3"/>`
        : "";
      html += `<g class="pin-node" data-side="${side}" data-id="${item.id}" opacity="${op}">${lineHtml}
        <g transform="translate(${px.toFixed(2)},${py.toFixed(2)}) scale(${flip},1) rotate(${-rot}) scale(${invS.toFixed(5)})">
          ${spotSvg}
          <circle class="${isAct || isHov ? "active-ring" : ""}" r="${r + 7}" fill="${col}" opacity="${isAct || isHov ? 0.36 : 0.14}"/>
          <circle r="${r}" fill="${col}" stroke="#fff" stroke-width="2.2"/>
          <text y="4" text-anchor="middle" fill="#fff" font-size="${isAct ? 11.5 : 10.5}" font-weight="800" font-family="Consolas,monospace">${item.globalIndex}</text>
        </g></g>`;
    }

    // 待绑定的临时锚点（? 脉冲标记）
    const pend = cs.pendingPin && (side === "left" ? cs.pendingPin.leftPin : cs.pendingPin.rightPin);
    if (pend) {
      const px = (pend.type === "line" ? (pend.u1 + pend.u2) / 2 : pend.u) * p.w;
      const py = (pend.type === "line" ? (pend.v1 + pend.v2) / 2 : pend.v) * p.h;
      const lSvg = pend.type === "line"
        ? `<line x1="${pend.u1 * p.w}" y1="${pend.v1 * p.h}" x2="${pend.u2 * p.w}" y2="${pend.v2 * p.h}" stroke="#f59e0b" stroke-width="${3 * invS}" stroke-dasharray="${6 * invS} ${4 * invS}"/>`
        : "";
      html += `<g>${lSvg}<g transform="translate(${px.toFixed(2)},${py.toFixed(2)}) scale(${flip},1) rotate(${-rot}) scale(${invS.toFixed(5)})">
        <circle class="ghost-ring" r="20" fill="rgba(245,158,11,.24)" stroke="#f59e0b" stroke-width="2" stroke-dasharray="4 3"/>
        <circle r="11.5" fill="#f59e0b" stroke="#fff" stroke-width="2.2"/>
        <text y="4" text-anchor="middle" fill="#fff" font-size="12" font-weight="800">?</text>
      </g></g>`;
    }

    // 双屏两点对齐后：点完左图立即在右图弹出虚线预测准星
    if (side === "right" && cs.ghostPin) {
      const gx = cs.ghostPin.u * p.w, gy = cs.ghostPin.v * p.h;
      html += `<g class="ghost-pin" id="ghostPin">
        <g transform="translate(${gx.toFixed(2)},${gy.toFixed(2)}) scale(${flip},1) rotate(${-rot}) scale(${invS.toFixed(5)})">
          <circle class="ghost-ring" r="22" fill="rgba(37,99,235,.20)" stroke="#2563eb" stroke-width="2" stroke-dasharray="5 3"/>
          <line x1="-14" y1="0" x2="14" y2="0" stroke="#2563eb" stroke-width="1.6"/>
          <line x1="0" y1="-14" x2="0" y2="14" stroke="#2563eb" stroke-width="1.6"/>
          <rect x="-54" y="-36" width="108" height="19" rx="7" fill="#0f172a" opacity=".90"/>
          <text y="-23" text-anchor="middle" fill="#fff" font-size="10" font-weight="700">点此落点并绑定</text>
        </g></g>`;
    }

    // 实时画线预览
    if (dragState && dragState.kind === "drawLine" && dragState.side === side) {
      html += `<line x1="${dragState.u1 * p.w}" y1="${dragState.v1 * p.h}" x2="${dragState.u2 * p.w}" y2="${dragState.v2 * p.h}" stroke="#2563eb" stroke-width="${2.8 * invS}" stroke-dasharray="${6 * invS} ${4 * invS}"/>`;
    }
    svg.innerHTML = html;
  }

  /* ---- 落点动作（单图直接弹绑定框；双屏选一：先左后右再弹绑定框） ---- */
  function handlePinPlacement(side, pinObj, clientX, clientY) {
    const v = activeView();
    if (!hasBlueprint()) {
      // 无客户图纸 → 单图标注模式：原地立刻弹出「绑定表格尺寸」浮窗！
      cs.pendingPin = { leftPin: null, rightPin: pinObj, shotId: v.activeShotId, anchorX: clientX, anchorY: clientY };
      updateTransforms();
      renderControls();
      openBindPopover(clientX, clientY);
      return;
    }

    // 有客户图纸 → 双屏对比模式（选一：先点左图 → 再点右图 → 弹出绑定框）
    if (side === "left") {
      const pred = predictRightUV(pinObj);
      cs.pendingPin = { leftPin: pinObj, rightPin: null, shotId: v.activeShotId, anchorX: clientX, anchorY: clientY };
      cs.ghostPin = pred;
      closeAllPopovers(false);
      updateTransforms();
      renderControls();
      return;
    }

    // 右图落点：若已有左图待配对锚点则配成一对并立刻弹窗；否则单右图落点也直接弹窗绑定！
    if (cs.pendingPin && cs.pendingPin.leftPin) {
      cs.pendingPin.rightPin = pinObj;
      cs.pendingPin.shotId = v.activeShotId;
      cs.pendingPin.anchorX = clientX;
      cs.pendingPin.anchorY = clientY;
      cs.ghostPin = null;
    } else {
      cs.pendingPin = { leftPin: null, rightPin: pinObj, shotId: v.activeShotId, anchorX: clientX, anchorY: clientY };
    }
    updateTransforms();
    renderControls();
    openBindPopover(clientX, clientY);
  }

  function zoomPaneAt(side, factor, vx, vy) {
    const p = getPaneObj(side), vp = $(side === "left" ? "leftViewport" : "rightViewport"), v = activeView();
    if (!p.w) return;
    const oldS = p.scale, newS = clamp(oldS * factor, 0.08, 12), ratio = newS / oldS;
    if (Math.abs(ratio - 1) < 1e-5) return;

    // 先在变换前计算光标对应的图像坐标，用于双向对齐同步映射
    const cursorUV = (cs.syncView && cs.left.w && v.right.w) ? viewportToImgUV(side, vx, vy, true) : null;

    const x2 = (vx - vp.clientWidth / 2 - p.tx) / oldS, y2 = (vy - vp.clientHeight / 2 - p.ty) / oldS;
    p.scale = newS; p.tx = vx - vp.clientWidth / 2 - x2 * newS; p.ty = vy - vp.clientHeight / 2 - y2 * newS;

    if (cs.syncView && cs.left.w && v.right.w) {
      const oSide = side === "left" ? "right" : "left", op = getPaneObj(oSide), ovp = $(oSide === "left" ? "leftViewport" : "rightViewport");
      const oOld = op.scale, oNew = clamp(oOld * ratio, 0.08, 12);
      // 默认跟随鼠标在视口中的相同相对位置（而不是死锁在另一侧中心点！）
      let fx = (vx / Math.max(1, vp.clientWidth)) * ovp.clientWidth;
      let fy = (vy / Math.max(1, vp.clientHeight)) * ovp.clientHeight;
      // 若已完成两点对齐：双向精确映射到另一侧对应的物理特征点！
      if (v.align && cursorUV) {
        const pt = side === "left"
          ? predictRightUV({ type: "point", u: cursorUV.u, v: cursorUV.v }, true)
          : predictLeftUV({ type: "point", u: cursorUV.u, v: cursorUV.v }, true);
        const vpt = pt && imgToViewport(oSide, pt.u, pt.v);
        if (vpt && Number.isFinite(vpt.x) && Number.isFinite(vpt.y)) { fx = vpt.x; fy = vpt.y; }
      }
      const ox2 = (fx - ovp.clientWidth / 2 - op.tx) / oOld, oy2 = (fy - ovp.clientHeight / 2 - op.ty) / oOld;
      op.scale = oNew; op.tx = fx - ovp.clientWidth / 2 - ox2 * oNew; op.ty = fy - ovp.clientHeight / 2 - oy2 * oNew;
    }
    updateTransforms();
  }

  function applyPan(side, dx, dy) {
    const p = getPaneObj(side), v = activeView();
    p.tx += dx; p.ty += dy;
    if (cs.syncView && cs.left.w && v.right.w) {
      const oSide = side === "left" ? "right" : "left", op = getPaneObj(oSide);
      const base = v.align ? (side === "left" ? v.align.scaleLtoR : v.align.scaleRtoL) : (side === "left" ? op.w / p.w : p.w / op.w);
      const ratio = clamp((base * op.scale) / Math.max(1e-5, p.scale), 0.15, 6);
      op.tx += dx * ratio; op.ty += dy * ratio;
    }
    updateTransforms();
  }

  let spacePan = false;

  function bindViewport(side) {
    const vp = $(side === "left" ? "leftViewport" : "rightViewport");
    vp.addEventListener("wheel", e => {
      e.preventDefault();
      const r = vp.getBoundingClientRect();
      zoomPaneAt(side, e.deltaY < 0 ? 1.14 : 1 / 1.14, e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });

    vp.addEventListener("contextmenu", e => {
      e.preventDefault();
      e.stopPropagation();
      if (e.target.closest(".empty-acts, .recent-wrap")) return;
      openCanvasContextMenu(e.clientX, e.clientY);
    });

    vp.addEventListener("pointerdown", e => {
      if (e.target.closest(".empty-acts, .recent-wrap")) return;
      if (e.button === 2) return;
      if ($("canvasCtxMenu")?.classList.contains("on")) {
        closeAllPopovers(false);
        return;
      }
      const r = vp.getBoundingClientRect(), vx = e.clientX - r.left, vy = e.clientY - r.top;

      // 1) 右图虚线预测准星一键落点并弹绑定框
      if (side === "right" && e.target.closest("#ghostPin") && cs.ghostPin) {
        e.stopPropagation();
        handlePinPlacement("right", { type: "point", u: cs.ghostPin.u, v: cs.ghostPin.v }, e.clientX, e.clientY);
        return;
      }

      // 2) 点击已有标点：支持单击弹编辑泡 / 拖动微调位置
      const pinEl = e.target.closest(".pin-node");
      if (pinEl && e.button === 0 && !e.altKey) {
        e.stopPropagation();
        const id = pinEl.dataset.id;
        const found = findItemById(id);
        const uv = viewportToImgUV(side, vx, vy);
        if (found && uv) {
          if (found.view.id !== activeView().id) switchActiveView(found.view.id);
          const orig = side === "left" ? found.item.leftPin : found.item.rightPin;
          dragState = { kind: "movePin", side, id, sx: e.clientX, sy: e.clientY, orig: JSON.parse(JSON.stringify(orig)), su: uv.u, sv: uv.v, moved: false };
          vp.setPointerCapture(e.pointerId);
        }
        return;
      }

      // 2.5) 点击 .jx 矢量元素：已绑项弹编辑泡，未绑项自动用矢量几何坐标弹绑定框！
      const jxEl = side === "right" ? e.target.closest(".jx-elem") : null;
      if (jxEl && e.button === 0 && !spacePan && cs.interactMode === "pin") {
        e.stopPropagation();
        const v = activeView(), jxId = Number(jxEl.dataset.jxid);
        const elem = v.jx?.elements?.find(x => x.id === jxId);
        if (elem) {
          cs.selectedJxId = jxId;
          const boundIt = v.items.find(it => it.jxId === jxId);
          if (boundIt) {
            cs.activeItemId = boundIt.id;
            if (boundIt.leftPin) { focusLeftBlueprintForItem(boundIt); updateTransforms(); }
            openPinEditPopover(boundIt.id, e.clientX, e.clientY);
          } else {
            const pinObj = jxElemToRightPin(elem, v.jx, v.right.w, v.right.h);
            handlePinPlacement("right", pinObj, e.clientX, e.clientY);
            if (cs.pendingPin) {
              cs.pendingPin.jxElem = elem;
              openBindPopover(e.clientX, e.clientY);
            }
          }
          renderRightJxLayer();
        }
        return;
      }

      closeAllPopovers(false);
      const p = getPaneObj(side);
      // 3) 拖动平移（中键 / 按住空格临时拖动 / 拖动画布模式 / 尚无图）
      if (e.button === 1 || spacePan || cs.interactMode !== "pin" || !p.w) {
        dragState = { kind: "pan", side, lx: e.clientX, ly: e.clientY };
        vp.classList.add("panning"); vp.setPointerCapture(e.pointerId); return;
      }

      // 4) 标点模式：单击圆点 / 拖拽画线段
      const uv = viewportToImgUV(side, vx, vy);
      if (!uv) return;
      if (cs.pinTool === "line") {
        dragState = { kind: "drawLine", side, u1: uv.u, v1: uv.v, u2: uv.u, v2: uv.v };
        vp.setPointerCapture(e.pointerId);
      } else {
        handlePinPlacement(side, { type: "point", u: uv.u, v: uv.v }, e.clientX, e.clientY);
      }
    });

    vp.addEventListener("pointermove", e => {
      const pinEl = e.target.closest(".pin-node"), nh = pinEl ? pinEl.dataset.id : null;
      if (!dragState && nh !== cs.hoverItemId) { cs.hoverItemId = nh; renderPanePins("left"); renderPanePins("right"); }
      if (!dragState && side === "right") {
        const jxEl = e.target.closest(".jx-elem");
        const nj = jxEl ? Number(jxEl.dataset.jxid) : null;
        if (nj !== cs.hoverJxId) {
          cs.hoverJxId = nj;
          $("rightJxSvg")?.querySelectorAll(".jx-elem").forEach(g => g.classList.toggle("is-hov", Number(g.dataset.jxid) === nj));
        }
      }
      if (!dragState || dragState.side !== side) return;
      const r = vp.getBoundingClientRect(), vx = e.clientX - r.left, vy = e.clientY - r.top;

      if (dragState.kind === "pan") {
        applyPan(side, e.clientX - dragState.lx, e.clientY - dragState.ly);
        dragState.lx = e.clientX; dragState.ly = e.clientY;
      } else if (dragState.kind === "movePin") {
        if (Math.hypot(e.clientX - dragState.sx, e.clientY - dragState.sy) < 4) return;
        dragState.moved = true;
        const uv = viewportToImgUV(side, vx, vy), found = findItemById(dragState.id);
        if (!uv || !found) return;
        const du = uv.u - dragState.su, dv = uv.v - dragState.sv, o = dragState.orig;
        const upd = o.type === "line"
          ? { type: "line", u1: clamp(o.u1 + du, 0, 1), v1: clamp(o.v1 + dv, 0, 1), u2: clamp(o.u2 + du, 0, 1), v2: clamp(o.v2 + dv, 0, 1) }
          : { type: "point", u: clamp(o.u + du, 0, 1), v: clamp(o.v + dv, 0, 1) };
        if (side === "left") found.item.leftPin = upd; else found.item.rightPin = upd;
        updateTransforms();
      } else if (dragState.kind === "drawLine") {
        const uv = viewportToImgUV(side, vx, vy);
        if (uv) { dragState.u2 = uv.u; dragState.v2 = uv.v; renderPanePins(side); }
      }
    });

    vp.addEventListener("pointerup", e => {
      if (!dragState || dragState.side !== side) return;
      const st = dragState; dragState = null; vp.classList.remove("panning");
      try { vp.releasePointerCapture(e.pointerId); } catch {}
      if (st.kind === "drawLine") {
        const pinObj = Math.hypot(st.u2 - st.u1, st.v2 - st.v1) < 0.012
          ? { type: "point", u: st.u1, v: st.v1 }
          : { type: "line", u1: st.u1, v1: st.v1, u2: st.u2, v2: st.v2 };
        handlePinPlacement(side, pinObj, e.clientX, e.clientY);
      } else if (st.kind === "movePin") {
        if (st.moved) {
          if (activeView().align) computeTwoPointAlignment(false);
          const mf = findItemById(st.id);
          recordHistory(mf ? `移动标点 #${mf.item.globalIndex} ${mf.item.name}` : "移动画布标点");
          schedulePreviewRefresh(); scheduleAutoSave();
        } else {
          if (side === "right") {
            const clicked = findItemById(st.id);
            if (clicked?.item?.leftPin) {
              cs.activeItemId = clicked.item.id;
              focusLeftBlueprintForItem(clicked.item);
              updateTransforms();
            }
          }
          openPinEditPopover(st.id, e.clientX, e.clientY);
        }
      }
    });

    vp.addEventListener("dragover", e => { e.preventDefault(); e.stopPropagation(); vp.style.outline = "2px dashed var(--accent)"; });
    vp.addEventListener("dragleave", () => { vp.style.outline = ""; });
    vp.addEventListener("drop", async e => {
      e.preventDefault(); e.stopPropagation(); vp.style.outline = "";
      const files = [...(e.dataTransfer?.files || [])]; if (!files.length) return;
      for (const f of files) {
        if (/\.jx$/i.test(f.name)) await handleJxFile(f);
        else if (/\.(csv|tsv|txt|xlsx)$/i.test(f.name)) await handleTableFile(f);
        else if (/\.pdf$/i.test(f.name) || (side === "left" && ((f.type && f.type.startsWith("image/")) || /\.(bmp|png|jpe?g|webp|tif|tiff)$/i.test(f.name)))) await handleBlueprintFile(f);
        else if ((f.type && f.type.startsWith("image/")) || /\.(bmp|png|jpe?g|webp|tif|tiff)$/i.test(f.name)) addShotToActiveView(await readFileAsDataUrl(f), f.name);
      }
    });
  }

  /* ========================================================================
     8. 全屏主界面 & 抽屉渲染
     ======================================================================== */
  function renderMediaAndControls() {
    const v = activeView(), bpOk = hasBlueprint(), shotOk = !!(v.right.src && v.right.w);

    $("mainStage").classList.toggle("single-mode", !bpOk);
    $("compareStage").classList.toggle("no-blueprint", !bpOk);
    $("rightFaceTag").textContent = `${v.name} · 测量截图`;
    $("emptyFaceName").textContent = v.name;

    if (bpOk) {
      $("leftImg").src = cs.left.src;
      $("leftLayer").style.width = cs.left.w + "px"; $("leftLayer").style.height = cs.left.h + "px";
      $("leftLayer").style.display = "block"; $("leftEmpty").style.display = "none";
    } else {
      $("leftLayer").style.display = "none"; $("leftEmpty").style.display = "flex";
    }
    if (shotOk) {
      $("rightImg").src = v.right.src;
      $("rightLayer").style.width = v.right.w + "px"; $("rightLayer").style.height = v.right.h + "px";
      $("rightLayer").style.display = "block"; $("rightEmpty").style.display = "none";
    } else {
      $("rightLayer").style.display = "none"; $("rightEmpty").style.display = "flex";
    }
    $("leftTitle").textContent = (cs.left.name || "未载入图纸") + (bpOk && Math.abs(cs.left.rot || 0) > 0.5 ? `（${cs.left.rot}°）` : "");
    $("rightTitle").textContent = v.right.name || `待收集【${v.name}】软件截图`;
    $("pdfPager").style.display = cs.left.pdfPages > 1 ? "inline-flex" : "none";
    $("pdfPageTxt").textContent = `${(cs.left.pdfPage || 0) + 1}/${cs.left.pdfPages}`;
  }

  function renderControls() {
    const v = activeView(), bpOk = hasBlueprint();
    $("btnFlipX").classList.toggle("on", v.right.flipX);
    $("btnRightFlipX")?.classList.toggle("accent", !!v.right.flipX);
    $("btnRightFlipX")?.classList.toggle("on", !!v.right.flipX);
    $("btnBpFlipX")?.classList.toggle("accent", !!cs.left.flipX);
    $("btnBpFlipX")?.classList.toggle("on", !!cs.left.flipX);

    const rot = v.right.rot || 0, flip = !!v.right.flipX, onion = cs.onionOpacity || 0;
    $("rotSlider").value = String(rot);
    $("rotVal").textContent = rot + "°";
    $("onionSlider").value = String(onion);
    $("onionVal").textContent = onion + "%";
    const onionRow = $("onionRow");
    if (onionRow) onionRow.style.display = bpOk ? "flex" : "none";

    // 右图标题栏「↻ 姿态」动态角标（非零旋转/镜像/叠图时高亮提示）
    const pBtn = $("btnPosturePop");
    if (pBtn) {
      const pTags = [];
      if (Math.abs(rot) > 0.05) pTags.push(`${rot}°`);
      if (flip) pTags.push("镜像");
      if (bpOk && onion > 0) pTags.push(`叠${onion}%`);
      pBtn.classList.toggle("accent", pTags.length > 0);
      pBtn.textContent = pTags.length ? `↻ ${pTags.join("·")}` : "↻ 姿态";
    }

    const isPin = cs.interactMode === "pin" && !spacePan;
    $("leftViewport").classList.toggle("pin-mode", isPin);
    $("rightViewport").classList.toggle("pin-mode", isPin);

    // 双屏选一：已点左图、等待点右图时高亮右屏并显示居中引导条
    const waitRight = !!(bpOk && cs.pendingPin && cs.pendingPin.leftPin && !cs.pendingPin.rightPin);
    $("pendingBanner").classList.toggle("on", waitRight);
    $("paneRight").classList.toggle("awaiting-pin", waitRight);
    if (waitRight) {
      $("pendingBannerTxt").textContent = cs.ghostPin
        ? `已选左图锚点 · 右侧已预测落点（点击准星或实测位置即可弹出绑定框）`
        : `已选左图锚点 · 请点击右侧【${v.name}】截图对应位置以弹出绑定尺寸框`;
    }
    renderGuidanceUi();

    [1, 2, 3].forEach(n => {
      $("stepView" + n)?.classList.toggle("on", cs.edStep === n);
      $("stepBtn" + n)?.classList.toggle("on", cs.edStep === n);
    });
    if ($("btnS2JxBind")) $("btnS2JxBind").style.display = (v.jx && v.jx.elements?.length) ? "" : "none";
    if ($("btnDrawerSortUnbound")) $("btnDrawerSortUnbound").classList.toggle("on", !!cs.drawerSortUnbound);

    $("drawer")?.classList.toggle("on", cs.drawerOpen);
    if (cs.edStep === 2) $("drawer")?.classList.remove("is-overlay");
    $("aiDrawer")?.classList.toggle("on", cs.aiDrawerOpen);
    const aiBtn = $("btnAiChat");
    if (aiBtn) aiBtn.classList.toggle("on", cs.aiDrawerOpen);
    updateAiContextBadge();
    document.querySelectorAll("#drawerScopeSeg button").forEach(b => b.classList.toggle("on", b.dataset.sc === cs.drawerScope));
    document.querySelectorAll("#previewDevices button").forEach(b => b.classList.toggle("on", b.dataset.dev === cs.previewDevice));
    const sh = $("previewShell");
    if (sh) {
      sh.classList.remove("mode-landscape", "mode-desktop");
      if (cs.previewDevice === "landscape") sh.classList.add("mode-landscape");
      if (cs.previewDevice === "desktop") sh.classList.add("mode-desktop");
    }
  }

  function renderDrawer() {
    const curV = activeView();
    if ($("drawerTblLabel")) $("drawerTblLabel").textContent = `为【${curV.name}】导入/粘贴数据表`;
    const al = $("smartAlert");
    if (curV.smartZeroIds.length) {
      al.classList.add("show");
      $("smartAlertMsg").textContent = `【${curV.name}】检测到 ${curV.smartZeroIds.length} 项标准值为 0（疑似假 NG）`;
    } else al.classList.remove("show");

    const tblDrop = $("drawerTableDrop");
    const showTblBox = !!(cs.drawerTableOpen || curV.items.length === 0 || curV.smartZeroIds.length > 0);
    if (tblDrop) tblDrop.classList.toggle("is-collapsed", !showTblBox);
    if ($("btnToggleTableBox")) $("btnToggleTableBox").classList.toggle("on", showTblBox);

    const all = allItemsWithView();
    let list = cs.drawerScope === "all" ? all.slice() : all.filter(x => x.view.id === curV.id);
    const bound = list.filter(x => x.item.rightPin || x.item.leftPin).length;
    $("drawerListCount").textContent = `${cs.drawerScope === "all" ? "全部面" : curV.name} · ${bound}/${list.length} 已标`;

    if (cs.drawerSortUnbound) {
      list.sort((a, b) => {
        const ab = (a.item.rightPin || a.item.leftPin) ? 1 : 0;
        const bb = (b.item.rightPin || b.item.leftPin) ? 1 : 0;
        if (ab !== bb) return ab - bb;
        return (a.item.globalIndex || 0) - (b.item.globalIndex || 0);
      });
    }

    const host = $("drawerList");
    const auditEl = $("drawerTolAudit");
    if (auditEl) {
      const defItems = curV.items.filter(it => it.tolSource === "default_machine" || it.tolSource === "default_fallback");
      const mmItems = curV.items.filter(it => it.tolWarning);
      const aiTolItems = curV.items.filter(it => it.bpTol && (it.tolSource === "default_machine" || it.tolSource === "default_fallback"));
      if (defItems.length || mmItems.length || aiTolItems.length) {
        auditEl.style.display = "flex";
        auditEl.classList.toggle("is-err", mmItems.length > 0);
        const parts = [];
        if (mmItems.length) {
          parts.push(`<div><strong>⚠ 疑似标称/实测错配 ${mmItems.length} 项：</strong>${esc(mmItems.slice(0, 3).map(x => `#${x.globalIndex} ${x.name}`).join("、"))}${mmItems.length > 3 ? " 等" : ""}，建议核对原程序。</div>`);
        }
        if (defItems.length) {
          const defLbl = defItems.every(x => x.tolSource === "default_fallback") ? "±0.05" : "±0.01";
          parts.push(`<div>检测到 <b>${defItems.length}</b> 项使用机台默认公差（${defLbl}），可按图纸快捷校准：</div>`);
        }
        const btns = [];
        if (aiTolItems.length) btns.push(`<button type="button" class="tab-btn ai" data-tolact="apply-ai">✦ 应用 AI 图纸公差 (${aiTolItems.length})</button>`);
        if (defItems.length) {
          btns.push(`<button type="button" class="tab-btn" data-tolact="0.02">设为 ±0.02</button>`);
          btns.push(`<button type="button" class="tab-btn" data-tolact="0.05">设为 ±0.05</button>`);
          btns.push(`<button type="button" class="tab-btn" data-tolact="0.10">设为 ±0.10</button>`);
          btns.push(`<button type="button" class="tab-btn" data-tolact="custom">自定义…</button>`);
        }
        if (btns.length) parts.push(`<div class="tab-row">${btns.join("")}</div>`);
        auditEl.innerHTML = parts.join("");
        auditEl.querySelectorAll("button[data-tolact]").forEach(btn => {
          btn.addEventListener("click", () => {
            const act = btn.dataset.tolact;
            if (act === "apply-ai") {
              let cnt = 0;
              curV.items.forEach(it => {
                if (it.bpTol && (it.tolSource === "default_machine" || it.tolSource === "default_fallback")) {
                  if (it.bpTol.nom != null) it.nom = it.bpTol.nom;
                  it.up = it.bpTol.up; it.low = it.bpTol.low; it.tolSource = "ai_blueprint";
                  recalcItem(it); cnt++;
                }
              });
              renderAll(); recordHistory(`应用 AI 图纸公差（${cnt} 项）`); schedulePreviewRefresh(); scheduleAutoSave();
              toast(`已将 ${cnt} 项默认公差更新为 AI 识别图纸公差`);
              return;
            }
            let tol = act === "custom" ? Number(window.prompt("请输入对称公差数值（mm，如 0.03 表示 ±0.03）：", "0.03")) : Number(act);
            if (!Number.isFinite(tol) || tol <= 0) return;
            const targets = curV.items.filter(it => it.tolSource === "default_machine" || it.tolSource === "default_fallback");
            if (!targets.length) return;
            const ok = window.confirm(`将仅修改使用默认公差的 ${targets.length} 项为 ±${tol} mm（保留手动改过的项），确认继续？`);
            if (!ok) return;
            targets.forEach(it => { it.up = round(tol, 4); it.low = round(-tol, 4); it.tolSource = "batch_manual"; recalcItem(it); });
            renderAll(); recordHistory(`批量校准默认公差 ±${tol}（${targets.length} 项）`); schedulePreviewRefresh(); scheduleAutoSave();
            toast(`已将 ${targets.length} 项默认公差更新为 ±${tol} mm`);
          });
        });
      } else {
        auditEl.style.display = "none";
        auditEl.innerHTML = "";
      }
    }
    if (!list.length) {
      host.innerHTML = `<div style="padding:24px 10px;text-align:center;color:var(--ink-3);font-size:var(--fs-sm);">暂无尺寸项 · 在上方粘贴/拖入表格，或点击画布自定义新增</div>`;
      return;
    }
    host.innerHTML = "";
    const bpOk = hasBlueprint();
    list.forEach(({ view, item }) => {
      const isBound = !!(item.rightPin || item.leftPin);
      const div = document.createElement("div");
      div.className = "it-row" + (!isBound ? " is-unbound" : "") + (item.id === cs.activeItemId ? " active" : "");
      const stOpts = Object.entries(STATUS_META).map(([k, v]) => `<option value="${k}"${item.status === k ? " selected" : ""}>${v.label}</option>`).join("");
      const u = item.unit || "mm";
      div.innerHTML = `
        <div class="it-top">
          <span class="it-num">#${item.globalIndex}</span>
          ${cs.drawerScope === "all" ? `<span class="pill pill-muted" style="padding:1px 7px;font-size:11.5px;">${esc(view.name)}</span>` : ""}
          <input class="it-name" value="${esc(item.name)}"/>
          <span style="display:inline-flex;gap:3px;flex:none;align-items:center;">
            ${item.tolWarning ? `<span class="tol-warn-badge" title="${esc(item.tolWarning)}">⚠错配</span>` : ((item.tolSource === "default_machine" || item.tolSource === "default_fallback") ? `<span class="tol-def-badge" title="当前使用机台/表格默认公差，请核对图纸">默±${Math.abs(item.up ?? 0.01)}</span>` : "")}
            ${!isBound ? `<span class="bp-pill">待标点</span>` : (bpOk
              ? `<span class="bp-pill${item.leftPin ? " ok" : ""}">L${item.leftPin ? "✓" : "○"}</span><span class="bp-pill${item.rightPin ? " ok" : ""}">R${item.rightPin ? "✓" : "○"}</span>`
              : `<span class="bp-pill ok">已标 ✓</span>`)}
          </span>
        </div>
        <div class="it-bot">
          <span class="it-nums">
            <span>实测 <b>${fmtNum(item.actual, 4)}</b> ${u}</span>
            <small>标 ${fmtNum(item.nom, 3)}${item.trials?.length >= 2 ? ` · R ${fmtNum(item.range, 4)}` : ""}${item.outOfTolCount ? ` · ⚠${item.outOfTolCount}超` : ""}</small>
          </span>
          <div style="display:flex;align-items:center;gap:4px;flex:none;">
            <select class="st-sel st-${item.status}">${stOpts}</select>
            <button type="button" class="mini-btn it-del" title="删除" style="height:28px;padding:0 8px;">×</button>
          </div>
        </div>
        <div class="it-edit">
          <div><label>标准值</label><input data-f="nom" value="${item.nom ?? ""}"/></div>
          <div><label>上公差</label><input data-f="up" value="${item.up ?? ""}"/></div>
          <div><label>下公差</label><input data-f="low" value="${item.low ?? ""}"/></div>
          <div><label>实测值</label><input data-f="actual" value="${item.actual ?? ""}"/></div>
        </div>`;

      div.addEventListener("click", e => {
        if (e.target.closest("input,select,button")) return;
        if (view.id !== activeView().id) switchActiveView(view.id);
        if (item.shotId && item.shotId !== view.activeShotId) selectShotInActiveView(item.shotId);
        cs.activeItemId = item.id;
        cs.selectedJxId = item.jxId || null;
        if (item.leftPin) focusLeftBlueprintForItem(item);
        if (item.rightPin) focusPin("right", item.rightPin);
        renderDrawer(); updateTransforms(); renderGuidanceUi();
      });
      div.querySelector(".it-name").addEventListener("input", e => {
        item.name = e.target.value; item.unit = detectUnit(item.name);
        recordHistory(`修改名称 #${item.globalIndex} ${item.name}`, "item-name:" + item.id);
        schedulePreviewRefresh(); scheduleAutoSave();
      });
      div.querySelector(".st-sel").addEventListener("change", e => {
        item.status = e.target.value; e.target.className = "st-sel st-" + item.status;
        updateTransforms();
        recordHistory(`修改状态 #${item.globalIndex} → ${(STATUS_META[item.status] || {}).label || item.status}`);
        schedulePreviewRefresh(); scheduleAutoSave();
      });
      div.querySelector(".it-del").addEventListener("click", e => {
        e.stopPropagation();
        const delLabel = `#${item.globalIndex} ${item.name}`;
        view.items = view.items.filter(x => x.id !== item.id);
        if (cs.activeItemId === item.id) cs.activeItemId = view.items[0]?.id || null;
        renderAll();
        recordHistory(`删除检测项 ${delLabel}`);
        scheduleAutoSave();
      });
      div.querySelectorAll(".it-edit input").forEach(inp => inp.addEventListener("change", () => {
        const val = toNum(inp.value);
        if (val !== null) {
          item[inp.dataset.f] = round(val, 4);
          if (inp.dataset.f === "actual" && (!item.trials || item.trials.length <= 1)) item.trials = [item.actual];
          recalcItem(item); renderDrawer(); updateTransforms();
          recordHistory(`修改数值 #${item.globalIndex} ${item.name}`);
          schedulePreviewRefresh(); scheduleAutoSave();
        }
      }));
      host.appendChild(div);
    });
  }

  const STATION_LS_KEY = "inspect_studio_station_cfg_v1";
  let stationCfg = { configured: false, defaultModel: "JX-SCC100X80-19X16", configuredAt: "" };
  let stationModalFirstLaunch = false;
  let stationModalDraftModel = "JX-SCC100X80-19X16";
  let modelPickerSeries = "sc";
  let modelPickerSub = "all";

  function getStationDefaultModel() {
    return resolveModelKey(stationCfg.defaultModel || "JX-SCC100X80-19X16");
  }

  async function loadStationConfig() {
    let loaded = null;
    if (bridge) {
      const r = await bridgeRequest({ type: "stationGetConfig" }, 5000);
      if (r && r.ok) loaded = r;
    }
    if (!loaded) {
      try {
        const raw = localStorage.getItem(STATION_LS_KEY);
        if (raw) loaded = JSON.parse(raw);
      } catch {}
    }
    if (loaded) {
      stationCfg = {
        configured: !!loaded.configured,
        defaultModel: resolveModelKey(loaded.defaultModel || "JX-SCC100X80-19X16"),
        configuredAt: loaded.configuredAt || ""
      };
    }
    return stationCfg;
  }

  async function saveStationConfig(modelKey) {
    const resolved = resolveModelKey(modelKey || stationModalDraftModel || "JX-SCC100X80-19X16");
    const nowStr = new Date().toLocaleString("zh-CN", { hour12: false });
    stationCfg = { configured: true, defaultModel: resolved, configuredAt: nowStr };
    try { localStorage.setItem(STATION_LS_KEY, JSON.stringify(stationCfg)); } catch {}
    if (bridge) {
      const r = await bridgeRequest({ type: "stationSaveConfig", defaultModel: resolved }, 5000);
      if (r && r.ok) stationCfg.configuredAt = r.configuredAt || nowStr;
    }
    return stationCfg;
  }

  function renderS3StationCard(modelKey) {
    const key = resolveModelKey(modelKey || cs.meta.model || getStationDefaultModel());
    const m = MODELS_DB[key] || MODELS_DB["JX-SCC100X80-19X16"];
    const sel = $("mModel");
    if (sel) sel.value = key;
    const defKey = getStationDefaultModel();
    const isFixed = stationCfg.configured && key === defKey;
    const badgeHtml = isFixed
      ? `<span class="pill pill-brand">本机默认</span>`
      : (stationCfg.configured ? `<span class="pill pill-warn">本次临时</span>` : `<span class="pill pill-muted">未固定</span>`);
    const card = $("s3StationCard");
    if (card && m) {
      card.innerHTML = `
        <span class="s3-st-thumb">
          <img src="assets/${esc(m.img || "sc-machine.webp")}" class="${m.img === "spt-machine.webp" ? "spt-crop" : ""}" alt="${esc(m.code)}"/>
        </span>
        <div class="s3-st-body">
          <div class="s3-st-top"><b title="${esc(m.code)}">${esc(m.code)}</b>${badgeHtml}</div>
          <div class="s3-st-title" title="${esc(m.title)}">${esc(m.title)}</div>
          <div class="s3-st-specs">
            <div><span>视野 / 行程</span><b title="${esc(m.rangeShort)}">${esc(m.rangeShort)}</b></div>
            <div><span>示值精度</span><b title="${esc(m.accShort)}">${esc(m.accShort)}</b></div>
          </div>
        </div>`;
    }
    const metaEl = $("moreStationMeta");
    if (metaEl) metaEl.textContent = stationCfg.configured ? defKey : "未绑定";
  }

  // 设备分类选择器同步（弹窗内编辑草稿型号，避免误改当前报告）
  function syncModelPickerUi(modelKeyOverride = null, forceSeries = null, forceSub = null) {
    const resolved = resolveModelKey(modelKeyOverride || stationModalDraftModel || cs.meta.model || getStationDefaultModel());
    const curSpec = MODELS_DB[resolved] || MODELS_DB["JX-SCC100X80-19X16"];
    modelPickerSeries = forceSeries || curSpec.series || "sc";
    if (forceSub != null) {
      modelPickerSub = forceSub;
    } else if ((modelPickerSeries === "sc" || modelPickerSeries === "ec") && !forceSeries) {
      if (modelPickerSub !== "all" && (curSpec.subGroup || "") !== modelPickerSub) modelPickerSub = "all";
    } else if (modelPickerSeries !== "sc" && modelPickerSeries !== "ec") {
      modelPickerSub = "all";
    }

    $("modelCatTabs")?.querySelectorAll(".mcat-btn").forEach(b => {
      b.classList.toggle("on", b.dataset.series === modelPickerSeries);
    });
    const subWrap = $("modelSubTabs");
    if (subWrap) {
      const grpList = modelPickerSeries === "sc" ? SC_SUBGROUPS : (modelPickerSeries === "ec" ? EC_SUBGROUPS : []);
      if (grpList.length) {
        subWrap.style.display = "flex";
        subWrap.innerHTML = `<button type="button" class="msub-btn${modelPickerSub === "all" ? " on" : ""}" data-sub="all">全部</button>` +
          grpList.map(g => `<button type="button" class="msub-btn${modelPickerSub === g.id ? " on" : ""}" data-sub="${esc(g.id)}">${esc(g.label)}</button>`).join("");
      } else {
        subWrap.style.display = "none";
      }
    }

    const candidates = Object.entries(MODELS_DB).filter(([, x]) => {
      if ((x.series || "sc") !== modelPickerSeries) return false;
      if ((modelPickerSeries === "sc" || modelPickerSeries === "ec") && modelPickerSub !== "all") return (x.subGroup || "") === modelPickerSub;
      return true;
    });

    let activeKey = resolved;
    if (!candidates.some(([k]) => k === activeKey) && candidates.length) {
      activeKey = candidates[0][0];
    }
    stationModalDraftModel = activeKey;

    const grid = $("modelCardGrid");
    if (grid) {
      grid.innerHTML = candidates.map(([k, x]) => `
        <button type="button" class="mitem-card${k === activeKey ? " on" : ""}" data-model="${esc(k)}" role="option" aria-selected="${k === activeKey ? "true" : "false"}" title="${esc(x.code)} · ${esc(x.title)}（${esc(x.rangeShort)}）">
          <span class="mitem-thumb">
            <img src="assets/${esc(x.img || "sc-machine.webp")}" class="${x.img === "spt-machine.webp" ? "spt-crop" : ""}" alt="${esc(x.code)}"/>
            ${x.displayOnly ? `<i class="mitem-disp">展示</i>` : ""}
            ${x.has3d ? `<i class="mitem-3d">3D</i>` : ""}
          </span>
          <span class="mitem-body">
            <b>${esc(x.code)}</b>
            <span>${esc(x.rangeShort)}</span>
          </span>
        </button>`).join("");
    }

    const brief = $("modelSpecBrief");
    const m = MODELS_DB[activeKey];
    if (brief && m) {
      brief.innerHTML = `<div class="msb-top"><b>${esc(m.code || activeKey)}</b><span class="pill ${m.has3d ? "pill-brand" : "pill-muted"}">${m.has3d ? "含 3D" : "规格详单"}</span></div><div class="msb-meta">${esc(m.title)}</div><div class="msb-grid"><div class="msb-kv"><span>视野 / 行程</span><b title="${esc(m.rangeShort)}">${esc(m.rangeShort)}</b></div><div class="msb-kv"><span>示值精度</span><b title="${esc(m.accShort)}">${esc(m.accShort)}</b></div></div>`;
    }
    return activeKey;
  }

  function openStationModal({ firstLaunch = false, initialModel = "" } = {}) {
    closeAllPopovers(false);
    stationModalFirstLaunch = !!firstLaunch;
    stationModalDraftModel = resolveModelKey(initialModel || cs.meta.model || getStationDefaultModel());
    const closeBtn = $("stationCloseBtn");
    const onceBtn = $("stationApplyOnceBtn");
    const saveBtn = $("stationSaveDefaultBtn");
    const eyebrow = $("stationModalEyebrow");
    const title = $("stationModalTitle");
    const hint = $("stationFootHint");
    if (firstLaunch) {
      if (closeBtn) closeBtn.style.display = "none";
      if (onceBtn) onceBtn.style.display = "none";
      if (eyebrow) eyebrow.textContent = "STATION SETUP / 首次初始化";
      if (title) title.textContent = "首次打开 · 设置本机固定测试设备";
      if (saveBtn) saveBtn.textContent = "确认设为本机固定机台并开始使用";
      if (hint) hint.textContent = "请先选择本台仪器型号，后续新建与导出报告均默认该设备";
    } else {
      if (closeBtn) closeBtn.style.display = "";
      if (onceBtn) onceBtn.style.display = "";
      if (eyebrow) eyebrow.textContent = "STATION DEVICE / 本机测试机台";
      if (title) title.textContent = "切换 / 修改测试机台";
      if (saveBtn) saveBtn.textContent = "设为本机固定默认机台";
      if (hint) hint.textContent = stationCfg.configured ? `当前固定机台：${getStationDefaultModel()}` : "尚未固定本机默认机台";
    }
    syncModelPickerUi(stationModalDraftModel);
    $("stationModal")?.classList.add("on");
  }

  function closeStationModal(force = false) {
    if (stationModalFirstLaunch && !force) return;
    stationModalFirstLaunch = false;
    $("stationModal")?.classList.remove("on");
  }

  function renderMeta() {
    if (document.activeElement !== $("docTitleInput")) $("docTitleInput").value = cs.title || "未命名检测报告";
    cs.meta.model = resolveModelKey(cs.meta.model || getStationDefaultModel());
    renderS3StationCard(cs.meta.model);
    [
      ["mCustomer", "customer"], ["mSample", "sample"],
      ["mEngineer", "engineer"], ["mCycle", "cycle"], ["mFixture", "fixture"],
      ["mUiStyle", "uiStyle"], ["mLabTitle", "labTitle"], ["mLabReq", "labReq"],
      ["mLabSensor", "labSensor"], ["mLabNote", "labNote"]
    ].forEach(([id, k]) => { const el = $(id); if (el && document.activeElement !== el) el.value = cs.meta[k] || (k === "uiStyle" ? "minimal" : ""); });
    $("fldCustomer")?.classList.toggle("is-missing", !(cs.meta.customer || "").trim());
    const e3d = $("mEmbed3d");
    if (e3d) e3d.checked = cs.meta.embed3d !== false;
    const appChk = $("mLabAppendix");
    if (appChk) appChk.checked = cs.meta.labIncludeAppendix !== false;
    renderLabSampleStrip();
  }

  let samplePhotoPickViewId = "";
  function renderLabSampleStrip() {
    const strip = $("labSampleStrip");
    if (!strip) return;
    strip.innerHTML = cs.views.map(v => {
      const hasPh = !!(v.samplePhoto && v.samplePhoto.length > 20);
      return `<div class="lab-sample-chip">
        <span class="lab-sample-thumb">${hasPh ? `<img src="${v.samplePhoto}" alt="${esc(v.name)}"/>` : "📷"}</span>
        <b title="${esc(v.name)}">${esc(v.name)}</b>
        <button type="button" class="mini-btn" data-sp-pick="${esc(v.id)}">${hasPh ? "更换" : "选实物图"}</button>
        ${hasPh ? `<button type="button" class="mini-btn" data-sp-del="${esc(v.id)}" title="清除样品实物图">✕</button>` : ""}
      </div>`;
    }).join("");
    strip.querySelectorAll("[data-sp-pick]").forEach(btn => btn.addEventListener("click", () => {
      samplePhotoPickViewId = btn.dataset.spPick || "";
      $("inSamplePhoto")?.click();
    }));
    strip.querySelectorAll("[data-sp-del]").forEach(btn => btn.addEventListener("click", () => {
      const v = cs.views.find(x => x.id === btn.dataset.spDel);
      if (v) { v.samplePhoto = ""; renderLabSampleStrip(); scheduleAutoSave(); }
    }));
  }

  function renderAll() {
    renderMeta();
    renderFaceTabs();
    renderMediaAndControls();
    renderControls();
    renderDrawer();
    updateTransforms();
    pushCollectorSync();
    schedulePreviewRefresh();
  }

  /* ========================================================================
     9. 双面双表样例（正面 5 项 + 侧面 4 项 + 共享工程图纸）
     ======================================================================== */
  function makeDemoBlueprintSvg() {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="680" viewBox="0 0 1000 680">
      <rect width="1000" height="680" fill="#ffffff"/>
      <rect x="20" y="20" width="960" height="640" fill="none" stroke="#1e293b" stroke-width="2.5"/>
      <text x="44" y="60" font-family="Microsoft YaHei,sans-serif" font-size="18" font-weight="700" fill="#0f172a">客户工程图纸 · 精密阶梯金属连接件（俯视图[正面] + 侧视图[侧面]）</text>
      <!-- 左侧：正面/俯视图 -->
      <g transform="translate(70,130)">
        <rect x="0" y="0" width="480" height="290" rx="40" fill="#f8fafc" stroke="#0f172a" stroke-width="3"/>
        <circle cx="130" cy="145" r="72" fill="#eff6ff" stroke="#0f172a" stroke-width="2.5"/>
        <circle cx="130" cy="145" r="40" fill="#fff" stroke="#1d4ed8" stroke-width="2" stroke-dasharray="5 3"/>
        <circle cx="350" cy="145" r="58" fill="#eff6ff" stroke="#0f172a" stroke-width="2.5"/>
        <rect x="216" y="114" width="50" height="62" rx="8" fill="#f1f5f9" stroke="#0f172a" stroke-width="2"/>
        <text x="190" y="330" font-family="Microsoft YaHei" font-size="15" font-weight="700" fill="#1e293b">正面视图（俯视）</text>
      </g>
      <!-- 右侧：侧面视图 -->
      <g transform="translate(620,160)">
        <path d="M0,180 L0,40 L75,40 L75,0 L225,0 L225,40 L300,40 L300,180 Z" fill="#f8fafc" stroke="#0f172a" stroke-width="3"/>
        <line x1="75" y1="40" x2="225" y2="40" stroke="#64748b" stroke-dasharray="6 4"/>
        <text x="108" y="232" font-family="Microsoft YaHei" font-size="15" font-weight="700" fill="#1e293b">侧面视图（台阶与角度）</text>
      </g>
    </svg>`;
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }
  function makeDemoFrontShotSvg() {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="860" viewBox="0 0 760 860">
      <rect width="760" height="860" fill="#0b1220"/>
      <rect width="760" height="44" fill="#1e293b"/>
      <text x="18" y="28" font-family="Microsoft YaHei" font-size="14" font-weight="700" fill="#e2e8f0">正面程序 · 闪测仪实景</text>
      <rect x="55" y="70" width="650" height="740" rx="16" fill="#d8e3ee"/>
      <g transform="translate(380,440) rotate(-90) translate(-240,-145)">
        <rect x="0" y="0" width="480" height="290" rx="40" fill="#1f2937" stroke="#0f172a" stroke-width="3"/>
        <circle cx="130" cy="145" r="72" fill="#dbeafe" stroke="#22c55e" stroke-width="3"/>
        <circle cx="130" cy="145" r="40" fill="#475569" stroke="#38bdf8" stroke-width="2.5"/>
        <circle cx="350" cy="145" r="58" fill="#dbeafe" stroke="#22c55e" stroke-width="3"/>
        <rect x="216" y="114" width="50" height="62" rx="8" fill="#cbd5e1" stroke="#f59e0b" stroke-width="2.5"/>
      </g></svg>`;
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }
  function makeDemoSideShotSvg() {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="840" height="580" viewBox="0 0 840 580">
      <rect width="840" height="580" fill="#0b1220"/>
      <rect width="840" height="44" fill="#1e293b"/>
      <text x="18" y="28" font-family="Microsoft YaHei" font-size="14" font-weight="700" fill="#e2e8f0">侧面程序 · 台阶高度与垂直度角度测量</text>
      <rect x="46" y="70" width="748" height="466" rx="16" fill="#dbe5ef"/>
      <g transform="translate(170,155) scale(1.65)">
        <path d="M0,180 L0,40 L75,40 L75,0 L225,0 L225,40 L300,40 L300,180 Z" fill="#1f2937" stroke="#22c55e" stroke-width="2.5"/>
        <line x1="0" y1="40" x2="75" y2="40" stroke="#f59e0b" stroke-width="2.5"/>
        <line x1="75" y1="0" x2="75" y2="40" stroke="#38bdf8" stroke-width="2.5"/>
      </g></svg>`;
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  function loadTwoFaceDemo() {
    cs.projectId = ""; cs.title = "精密连接件(正面+侧面)-检测报告";
    cs.folderScan = { path: "", name: "", matchedCount: 0, ignoredFiles: [], multiFace: false };
    cs.meta.customer = "廊坊精密五金示范客户"; cs.meta.sample = "阶梯连接件(正+侧)";
    cs.meta.model = getStationDefaultModel(); cs.meta.engineer = "应用工程师";
    cs.meta.cycle = "2.42 s / 面"; cs.meta.fixture = "正面免工装，侧面配简易 L 型靠山块";
    cs.meta.batchCode = "20261201";

    const vFront = createView("正面", "v_front");
    const frontSpecs = [
      { name: "正面外圆 R1", nom: 7.7966, up: 0.01, low: -0.01, base: 7.8001, amp: 0.0007, lp: { type: "point", u: 0.200, v: 0.404 }, rp: { type: "point", u: 0.500, v: 0.640 } },
      { name: "正面内孔 R2", nom: 3.9990, up: 0.01, low: -0.01, base: 4.0008, amp: 0.0020, lp: { type: "point", u: 0.200, v: 0.345 }, rp: { type: "point", u: 0.448, v: 0.640 } },
      { name: "正面右圆 R3", nom: 3.8461, up: 0.01, low: -0.01, base: 3.8470, amp: 0.0012, lp: { type: "point", u: 0.420, v: 0.404 }, rp: { type: "point", u: 0.500, v: 0.384 } },
      { name: "中槽定位宽", nom: 2.5579, up: 0.01, low: -0.01, base: 2.5570, amp: 0.0015 },
      { name: "正面总长 L", nom: 66.6188, up: 0.01, low: -0.01, base: 66.6178, amp: 0.0013 }
    ];
    const mkTsv = specs => {
      const ls = [
        ["序号", "内容", ...specs.map(s => s.name)].join("\t"),
        ["", "标准值", ...specs.map(s => s.nom)].join("\t"),
        ["", "上公差", ...specs.map(s => s.up)].join("\t"),
        ["", "下公差", ...specs.map(s => s.low)].join("\t")
      ];
      for (let t = 1; t <= 20; t++) {
        ls.push([String(t), "测量值", ...specs.map((s, si) => {
          let val = s.base + Math.sin(t * 0.9 + si * 1.6) * s.amp;
          if (s.dip && (t === 15 || t === 16)) val = s.dip;
          return val.toFixed(4);
        })].join("\t"));
      }
      return ls.join("\n");
    };
    parseTableIntoView(vFront, mkTsv(frontSpecs), false);
    vFront.tableName = "正面_20次实测.csv";
    vFront.shots = [{ id: "sh_f1", src: makeDemoFrontShotSvg(), name: "正面截图(-90°).svg", w: 760, h: 860 }];
    vFront.activeShotId = "sh_f1";
    vFront.right = { src: vFront.shots[0].src, name: vFront.shots[0].name, w: 760, h: 860, tx: 0, ty: 0, scale: 1, rot: 0, flipX: false };
    vFront.items.forEach((it, i) => {
      if (frontSpecs[i]?.lp) it.leftPin = frontSpecs[i].lp;
      if (frontSpecs[i]?.rp) { it.rightPin = frontSpecs[i].rp; it.shotId = "sh_f1"; }
    });

    const vSide = createView("侧面", "v_side");
    const sideSpecs = [
      { name: "侧面总高 H", nom: 8.5000, up: 0.01, low: -0.01, base: 8.5015, amp: 0.0016, lp: { type: "point", u: 0.770, v: 0.235 }, rp: { type: "point", u: 0.495, v: 0.270 } },
      { name: "台阶段差 8高度", nom: 2.0618, up: 0.01, low: -0.01, base: 2.0620, amp: 0.0015, dip: 2.0497, lp: { type: "point", u: 0.695, v: 0.295 }, rp: { type: "point", u: 0.350, v: 0.382 } },
      { name: "侧壁 9角度", nom: 89.9844, up: 0.01, low: -0.01, base: 89.9830, amp: 0.0040 },
      { name: "台阶 10角度", nom: 90.0438, up: 0.01, low: -0.01, base: 90.0468, amp: 0.0035, dip: 90.0560 }
    ];
    parseTableIntoView(vSide, mkTsv(sideSpecs), false);
    vSide.tableName = "侧面_20次实测.csv";
    vSide.shots = [{ id: "sh_s1", src: makeDemoSideShotSvg(), name: "侧面截图.svg", w: 840, h: 580 }];
    vSide.activeShotId = "sh_s1";
    vSide.right = { src: vSide.shots[0].src, name: vSide.shots[0].name, w: 840, h: 580, tx: 0, ty: 0, scale: 1, rot: 0, flipX: false };
    vSide.items.forEach((it, i) => {
      if (sideSpecs[i]?.lp) it.leftPin = sideSpecs[i].lp;
      if (sideSpecs[i]?.rp) { it.rightPin = sideSpecs[i].rp; it.shotId = "sh_s1"; }
    });

    cs.views = [vFront, vSide];
    cs.activeViewId = vFront.id;
    cs.activeItemId = vFront.items[0].id;
    cs.pendingPin = null; cs.ghostPin = null; cs.onionOpacity = 0;
    $("tablePaste").value = vFront.rawTableText;

    loadBlueprintImage(makeDemoBlueprintSvg(), "示例-正侧双视图图纸.svg", () => {
      resetUndoHistory("载入双面样例");
      setEdStep(2);
      toast("已载入「正面(5项) + 侧面(4项)」双面样例！在右侧图上点击即可标点绑定未绑尺寸");
    }, false);
  }

  async function resetBlankProject(saveBefore = true) {
    if (saveBefore) await saveProjectNow(true);
    cs.projectId = ""; cs.title = "未命名检测报告";
    cs.meta = { customer: "", sample: "", model: getStationDefaultModel(), engineer: "", cycle: "2.4 s / 件", fixture: "免定制工装，直接平放载物玻璃", batchCode: "", date: new Date().toISOString().slice(0, 10), uiStyle: "minimal", embed3d: true, labTitle: "", labReq: "", labSensor: "", labNote: "", labIncludeAppendix: true };
    cs.left = { src: "", name: "", diskPath: "", w: 0, h: 0, pdfPages: 1, pdfPage: 0, _pdfB64: "", tx: 0, ty: 0, scale: 1, rot: 0, flipX: false };
    const v1 = createView("正面", "v1");
    cs.views = [v1]; cs.activeViewId = v1.id;
    cs.activeItemId = null; cs.pendingPin = null; cs.ghostPin = null; cs.selectedJxId = null; cs.hoverJxId = null; cs.onionOpacity = 0;
    cs.folderScan = { path: "", name: "", matchedCount: 0, ignoredFiles: [], multiFace: false };
    $("tablePaste").value = "";
    closeAllPopovers(false);
    setSaveStatus("idle", "就绪");
    setEdStep(1);
    renderAll();
    resetUndoHistory("新建空白项目");
    refreshRecentProjects();
    toast("已新建空白检测项目");
  }

  /* ========================================================================
     10. 合并多测量面的单文件离线 H5 报告生成器（含首页总览 + 自动切面 + 默认公差全景 SPC）
     ======================================================================== */
  const safeJson = obj => JSON.stringify(obj).replace(/<\//g, "<\\/").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");

  function computeItemCapability(it) {
    const trials = Array.isArray(it.trials) ? it.trials.filter(v => Number.isFinite(v)) : [];
    const n = trials.length;
    const hasNom = it.nom != null && Number.isFinite(Number(it.nom));
    const hasTol = hasNom && it.up != null && it.low != null && Number(it.up) - Number(it.low) > 1e-12;
    const usl = hasTol ? Number(it.nom) + Number(it.up) : null;
    const lsl = hasTol ? Number(it.nom) + Number(it.low) : null;
    const tolWidth = hasTol ? (usl - lsl) : null;

    let mean = it.actual != null && Number.isFinite(Number(it.actual)) ? Number(it.actual) : null;
    let min = it.min != null && Number.isFinite(Number(it.min)) ? Number(it.min) : mean;
    let max = it.max != null && Number.isFinite(Number(it.max)) ? Number(it.max) : mean;
    let std = null;
    if (n >= 2) {
      mean = trials.reduce((s, v) => s + v, 0) / n;
      min = Math.min(...trials);
      max = Math.max(...trials);
      const vr = trials.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / (n - 1);
      std = Math.sqrt(Math.max(0, vr));
    }
    const sigma6 = std != null ? std * 6 : (it.sigma6 != null ? Number(it.sigma6) : null);
    const range = (n >= 2) ? (max - min) : (it.range != null ? Number(it.range) : null);
    const dev = (mean != null && hasNom) ? (mean - Number(it.nom)) : null;

    let cp = null, cpk = null, cpCapped = false;
    if (n >= 2 && hasTol && mean != null) {
      if (std < 1e-9) {
        cpCapped = true;
        if (mean >= lsl - 1e-9 && mean <= usl + 1e-9) { cp = 9.99; cpk = 9.99; }
        else { cp = 9.99; cpk = 0; }
      } else {
        cp = tolWidth / (6 * std);
        const cpu = (usl - mean) / (3 * std);
        const cpl = (mean - lsl) / (3 * std);
        cpk = Math.min(cpu, cpl);
      }
    }

    let grade = null;
    if (cpk != null) {
      if (cpk >= 1.67) grade = { code: "A+", label: "卓越", cls: "ok", color: "#059669" };
      else if (cpk >= 1.33) grade = { code: "A", label: "充足", cls: "ok", color: "#059669" };
      else if (cpk >= 1.00) grade = { code: "B", label: "临界", cls: "warn", color: "#d97706" };
      else grade = { code: "C", label: "不足", cls: "ng", color: "#dc2626" };
    }
    const cpStr = cp == null ? "—" : (cpCapped || cp > 9.99 ? ">9.99" : cp.toFixed(2));
    const cpkStr = cpk == null ? "—" : (cpCapped && cpk >= 9.99 ? ">9.99" : (cpk > 9.99 ? ">9.99" : cpk.toFixed(2)));
    return { n, mean, min, max, std, sigma6, range, dev, hasTol, usl, lsl, tolWidth, cp, cpk, cpStr, cpkStr, grade };
  }

  function buildItemAutoDescription(it, opts = {}) {
    const isEc = !!opts.isEc || isEcModel(cs?.meta?.model);
    const unit = it.unit || "mm";
    const viewName = it.viewName || "正面";
    const hasL = !!it.leftPin, hasR = !!it.rightPin;
    const locLabel = (hasL && hasR)
      ? `【${viewName}】图纸 + 实景双定位`
      : (hasR ? `【${viewName}】实景测点已标定` : (hasL ? `【${viewName}】图纸测点已标定` : `【${viewName}】全景面测量`));
    const locShort = (hasL && hasR) ? "图纸+实景双定位" : (hasR ? "实景已定位" : (hasL ? "图纸已定位" : "全景面"));

    const cap = computeItemCapability(it);
    const nTrials = cap.n;
    const hasVal = cap.mean != null && Number.isFinite(cap.mean);
    const devStr = cap.dev != null ? `${cap.dev >= 0 ? "+" : ""}${cap.dev.toFixed(4)} ${unit}` : "";

    let dataDesc = "";
    if (hasVal) {
      const valTxt = `${cap.mean.toFixed(4)} ${unit}`;
      const devPart = devStr ? `（偏离名义 ${devStr}）` : "";
      if (nTrials >= 2) {
        const rTxt = cap.range != null ? `极差 R=${cap.range.toFixed(4)} ${unit}` : "";
        const cpkTxt = (!isEc && cap.cpk != null) ? `Cp=${cap.cpStr} / Cpk=${cap.cpkStr}（${cap.grade.label}）` : "";
        const useTxt = it.tolUsagePct != null ? `占公差 ${Math.round(it.tolUsagePct)}%` : "";
        const stats = [rTxt, cpkTxt || (cap.sigma6 != null ? `6σ=${cap.sigma6.toFixed(4)} ${unit}` : ""), useTxt].filter(Boolean).join("，");
        dataDesc = `${nTrials} 次实测均值 ${valTxt}${devPart}${stats ? `；${stats}` : ""}。`;
      } else {
        const useTxt = it.tolUsagePct != null ? `，公差带占用 ${Math.round(it.tolUsagePct)}%` : "";
        dataDesc = `实测值 ${valTxt}${devPart}${useTxt}。`;
      }
    } else {
      dataDesc = "尚未采集该特征的实测数值。";
    }

    let verdictDesc = "";
    if (it.status === "OK") {
      verdictDesc = nTrials >= 2
        ? ((!isEc && cap.cpk != null && cap.cpk < 1.33)
          ? `${nTrials} 次实测全数在公差内，但 Cpk=${cap.cpkStr} 偏低，建议关注均值对中或稳定性。`
          : `${nTrials} 次测量全数落于公差带内，${isEc ? "误差在客户允许公差范围内" : "过程能力稳定"}，判定合格。`)
        : "实测落于公差范围内，判定合格。";
    } else if (it.status === "RISK") {
      verdictDesc = it.outOfTolCount > 0
        ? `连续测试出现 ${it.outOfTolCount} 次触及/超出公差边界，建议复核装夹贴平度或光源边缘阈值。`
        : "实测接近公差边界，建议量产前复核装夹与照明一致性。";
    } else if (it.status === "NG") {
      verdictDesc = `实测超出图纸公差要求${it.outOfTolCount > 0 ? `（${it.outOfTolCount} 次超差）` : ""}，建议重点排查加工偏差或装夹基准。`;
    } else if (it.status === "UNMEAS") {
      verdictDesc = "该特征位于 2D 光学平面不可直测区域，建议配合 3D 共焦/激光或专用翻面治具复测。";
    } else {
      verdictDesc = "待补录实测数据后完成公差判定。";
    }

    let manualNote = String(it.note || "").trim();
    if (/^\d+\s*次均值\s*[\d.\-]+/.test(manualNote)) {
      const parts = manualNote.split(/[；;]/).map(s => s.trim()).filter(Boolean);
      manualNote = parts.slice(1).join("；");
    }
    const warnStr = it.tolWarning && !manualNote.includes("错配") ? `⚠ ${it.tolWarning}` : "";
    if (warnStr) manualNote = manualNote ? `${manualNote}；${warnStr}` : warnStr;
    const fullDesc = `${dataDesc}${verdictDesc}${manualNote ? ` 备注：${manualNote}` : ""}`;
    const shortVerdict = it.status === "OK"
      ? ((!isEc && cap.cpk != null) ? `Cpk ${cap.cpkStr}(${cap.grade.label})` : (devStr ? `偏 ${devStr}，合格` : "稳定合格"))
      : (it.status === "RISK"
        ? (it.outOfTolCount ? `${it.outOfTolCount}次偶超，需复核` : "近边界，需关注")
        : (it.status === "NG" ? `超差${devStr ? `(${devStr})` : ""}` : (it.status === "UNMEAS" ? "2D不可测，需3D/工装" : "待实测")));
    const shortDesc = manualNote ? `${shortVerdict} · ${manualNote}` : shortVerdict;
    const cleanNote = manualNote.replace(/[。；;]+$/, "");
    let actionShort = "";
    if (it.status === "OK") {
      if (!isEc && cap.cpk != null && cap.cpk < 1.33) actionShort = "全数在公差内，建议优化对中/稳定性";
      else if (!isEc && cap.cpk != null && cap.cpk >= 1.67) actionShort = "居中稳定，制程能力卓越";
      else actionShort = "稳定落于公差带，判定合格";
    } else if (it.status === "RISK") {
      actionShort = cleanNote
        ? `${cleanNote}，建议复核装夹/阈值`
        : (it.outOfTolCount > 0 ? `${it.outOfTolCount} 次偶超，建议复核装夹/阈值` : "逼近公差边界，建议复核定位");
    } else if (it.status === "NG") {
      actionShort = cleanNote
        ? `${cleanNote}，需排查加工/基准`
        : (it.outOfTolCount > 0 ? `${it.outOfTolCount} 次超差，需排查加工/基准` : "超出图纸公差，需排查工艺基准");
    } else if (it.status === "UNMEAS") {
      actionShort = "2D 不可直测，需 3D 或翻面治具";
    } else {
      actionShort = "待补录实测数据";
    }
    return { locLabel, locShort, devStr, dataDesc, verdictDesc, shortDesc, fullDesc, actionShort, manualNote: cleanNote, cap };
  }

  function buildOverallReportNarrative({ items = [], views = [], modelInfo, cycle, fixture, customer, sample }) {
    const isEc = (modelInfo?.series || "") === "ec";
    const totalItems = items.length;
    const okCount = items.filter(i => i.status === "OK").length;
    const ngCount = items.filter(i => i.status === "NG").length;
    const riskCount = items.filter(i => i.status === "RISK").length;
    const unmeasItems = items.filter(i => i.status === "UNMEAS");
    const pendingCount = items.filter(i => i.status === "PENDING").length;
    const warnCount = ngCount + riskCount + unmeasItems.length;
    const passRate = totalItems > 0 ? Math.round((okCount / totalItems) * 100) : 0;
    const pinnedCount = items.filter(i => i.leftPin || i.rightPin).length;
    const maxTrials = items.reduce((m, i) => Math.max(m, (i.trials || []).length), 0);

    const mmRanges = items.filter(i => (i.trials || []).length >= 2 && (i.unit || "mm") === "mm" && i.range != null);
    const allRanges = items.filter(i => (i.trials || []).length >= 2 && i.range != null);
    const rangePool = mmRanges.length ? mmRanges : allRanges;
    const rangeUnit = mmRanges.length ? "mm" : (rangePool[0]?.unit || "mm");
    const rangeTxt = rangePool.length
      ? `${Math.min(...rangePool.map(x => x.range)).toFixed(4)} ~ ${Math.max(...rangePool.map(x => x.range)).toFixed(4)} ${rangeUnit}`
      : (totalItems > 0 ? "单次实测" : "—");
    const maxRangeItem = rangePool.length
      ? rangePool.reduce((best, x) => (!best || x.range > best.range ? x : best), null)
      : null;
    const usagePool = items.filter(i => i.tolUsagePct != null && Number.isFinite(i.tolUsagePct));
    const worstUsageItem = usagePool.length
      ? usagePool.reduce((best, x) => (!best || x.tolUsagePct > best.tolUsagePct ? x : best), null)
      : null;

    // 统计全项制程能力指数 Cp / Cpk 分布（二次元口径不宣传 CPK，置空）
    const cpkList = isEc ? [] : items.map(it => ({ it, cap: it.cap || computeItemCapability(it) })).filter(x => x.cap.cpk != null);
    const minCpkEntry = cpkList.length ? cpkList.reduce((best, x) => (!best || x.cap.cpk < best.cap.cpk ? x : best), null) : null;
    const avgCpk = cpkList.length ? (cpkList.reduce((s, x) => s + Math.min(9.99, x.cap.cpk), 0) / cpkList.length) : null;
    const cpkCounts = { aPlus: 0, a: 0, b: 0, c: 0, total: cpkList.length };
    cpkList.forEach(({ cap }) => {
      if (cap.cpk >= 1.67) cpkCounts.aPlus++;
      else if (cap.cpk >= 1.33) cpkCounts.a++;
      else if (cap.cpk >= 1.00) cpkCounts.b++;
      else cpkCounts.c++;
    });

    const faceSummaries = (views || []).map(v => {
      const fItems = items.filter(i => i.viewId === v.id);
      const fCpks = isEc ? [] : fItems.map(i => (i.cap || computeItemCapability(i)).cpk).filter(v2 => v2 != null);
      const fUsages = fItems.map(i => i.tolUsagePct).filter(v2 => v2 != null && Number.isFinite(v2));
      return {
        id: v.id,
        name: v.name,
        total: fItems.length,
        ok: fItems.filter(i => i.status === "OK").length,
        ng: fItems.filter(i => i.status === "NG").length,
        risk: fItems.filter(i => i.status === "RISK" || i.status === "UNMEAS").length,
        pinned: fItems.filter(i => i.leftPin || i.rightPin).length,
        maxTrials: fItems.reduce((m, i) => Math.max(m, (i.trials || []).length), 0),
        minCpk: fCpks.length ? Math.min(...fCpks) : null,
        maxTolPct: fUsages.length ? Math.round(Math.max(...fUsages)) : null
      };
    });

    const verdictCls = ngCount > 0 ? "is-ng" : (warnCount > 0 ? "is-warn" : "is-ok");
    const verdictBadge = ngCount > 0
      ? `发现 ${ngCount} 项超差 (NG)`
      : (warnCount > 0 ? `主体合格 · ${warnCount} 项需关注` : (totalItems > 0 ? "全项合格 PASS" : "待补充实测"));
    const verdictTitle = ngCount > 0
      ? `检测发现 ${ngCount} 项超差（NG）${riskCount ? ` · ${riskCount} 项风险/偶超` : ""}`
      : (warnCount > 0
        ? `主体合格（${okCount}/${totalItems}），另有 ${warnCount} 项需关注/边界复核`
        : (totalItems > 0 ? `全项合格 PASS（${okCount}/${totalItems} 项全部稳定落于公差带内）` : "待补齐实测数据表"));

    const faceNames = faceSummaries.map(f => f.name).join("、") || "正面";
    const statusParts = [];
    if (okCount) statusParts.push(`合格 ${okCount} 项`);
    if (ngCount) statusParts.push(`超差 ${ngCount} 项`);
    if (riskCount) statusParts.push(`风险/偶超 ${riskCount} 项`);
    if (unmeasItems.length) statusParts.push(`2D 不可测 ${unmeasItems.length} 项`);
    if (pendingCount) statusParts.push(`待实测 ${pendingCount} 项`);

    const introParagraph = totalItems > 0
      ? `本报告针对【${customer}】提供的「${sample}」开展精密光学全尺寸实测评估，共覆盖 ${faceNames}（${faceSummaries.length} 个测量面）、${totalItems} 项关键尺寸特征${maxTrials >= 2 ? `，每项执行 ${maxTrials} 次连续重复性测量` : ""}。实测结果：${statusParts.join("、")}，整体一次合格率 ${passRate}%（已标定测点定位 ${pinnedCount}/${totalItems} 项）。`
      : `本报告为【${customer}】「${sample}」生成的精密光学检测评估方案，覆盖 ${faceNames} 测量面，待导入实测数据表后自动生成全项公差与统计分析结论。`;

    let repeatabilityParagraph = "";
    if (rangePool.length) {
      repeatabilityParagraph = isEc
        ? `误差与稳定性分析：全项 ${maxTrials} 次实测极差 R 分布于 ${rangeTxt}`
        : `重复性与过程能力分析：全项 ${maxTrials} 次重复性极差 R 分布于 ${rangeTxt}`;
      if (!isEc && minCpkEntry) repeatabilityParagraph += `；全项最低 Cpk = ${minCpkEntry.cap.cpkStr}（#${minCpkEntry.it.index} ${minCpkEntry.it.name}，${minCpkEntry.cap.grade.label}），Cpk ≥ 1.33 达标率 ${Math.round(((cpkCounts.aPlus + cpkCounts.a) / cpkCounts.total) * 100)}%`;
      else if (maxRangeItem) repeatabilityParagraph += `，最大波动项为 #${maxRangeItem.index} ${maxRangeItem.name}（R = ${Number(maxRangeItem.range).toFixed(4)} ${maxRangeItem.unit || "mm"}）`;
      if (worstUsageItem) repeatabilityParagraph += `；公差带占用峰值 ${Math.round(worstUsageItem.tolUsagePct)}%（#${worstUsageItem.index} ${worstUsageItem.name}）`;
      repeatabilityParagraph += isEc ? "（按实测值与图纸公差误差直接评估）。" : "。";
    } else if (totalItems > 0) {
      repeatabilityParagraph = worstUsageItem
        ? `公差余量评估：当前已完成单次全项实测，公差带占用峰值为 #${worstUsageItem.index} ${worstUsageItem.name}（占用 ${Math.round(worstUsageItem.tolUsagePct)}%），按实测误差与客户公差对照判定。`
        : (isEc ? "当前为单次全尺寸实测数据，按实测值与图纸标称误差对照客户允许公差直接判定。" : "当前为单次全尺寸实测数据，导入多次重复实测表后可自动输出 Cp/Cpk、极差 R、6σ 与直方图趋势分析。");
    } else {
      repeatabilityParagraph = isEc ? "支持导入实测表格，自动输出标准偏差、极差 R 与公差带判定结论。" : "支持批量导入 20–36 次重复实测表格，自动完成 Cp/Cpk、极差 R、6σ、直方图与 SPC 过程趋势评估。";
    }

    const attentionItems = items.filter(i => i.status === "NG" || i.status === "RISK" || i.status === "UNMEAS");
    const attentionParagraph = attentionItems.length
      ? `重点关注特征（${attentionItems.length} 项）：${attentionItems.slice(0, 6).map(i => `#${i.index} ${i.name}（${(STATUS_META[i.status]?.label || i.status)}${i.outOfTolCount ? `·${i.outOfTolCount}次超差` : ""}）`).join("、")}${attentionItems.length > 6 ? " 等" : ""}，详情见后页逐项测点定位放大图与 SPC 双图分析。`
      : (totalItems > 0 ? "全项尺寸公差余量充足、重复稳定性优良，无超差及边界风险项，满足产线全检交付标准。" : "暂未发现异常特征项。");

    const recommendationParagraph = `推荐机型：${modelInfo.code}（${modelInfo.short}，${modelInfo.rangeShort}）；装夹工装方案：${fixture}；预估单件检测节拍 ${cycle}。`;

    // 最严公差项：优先取公差占比最高项（如 #9 距离9 · 10%），无占比时取公差带最窄项
    const tolBandPool = items
      .filter(i => i.up != null && i.low != null && Number.isFinite(i.up - i.low) && (i.up - i.low) > 1e-9)
      .sort((a, b) => (a.up - a.low) - (b.up - b.low));
    const tightestTolItem = worstUsageItem || tolBandPool[0] || null;
    const tightestTolPct = tightestTolItem && tightestTolItem.tolUsagePct != null && Number.isFinite(tightestTolItem.tolUsagePct)
      ? Math.round(tightestTolItem.tolUsagePct)
      : null;
    const tightestLabel = tightestTolItem
      ? `#${tightestTolItem.index} ${tightestTolItem.name}${tightestTolPct != null ? ` ${tightestTolPct}%` : ""}`
      : "—";
    const tightestMarginPct = tightestTolPct != null ? Math.max(0, 100 - tightestTolPct) : null;
    const tightestCap = tightestTolItem ? (tightestTolItem.cap || computeItemCapability(tightestTolItem)) : null;
    const tightestTone = !tightestTolItem ? "ok"
      : (tightestTolItem.status === "NG" || (tightestTolPct != null && tightestTolPct > 100) || (!isEc && tightestCap?.cpk != null && tightestCap.cpk < 1.0)) ? "ng"
      : (tightestTolItem.status === "RISK" || (tightestTolPct != null && tightestTolPct >= 75) || (!isEc && tightestCap?.cpk != null && tightestCap.cpk < 1.33)) ? "warn"
      : "ok";
    const tightestNote = !tightestTolItem ? "待导入公差"
      : (tightestTone === "ng" ? (isEc ? `超公差范围（占用 ${tightestTolPct ?? "—"}%）` : `偏移/Cpk 偏低（极差占 ${tightestTolPct ?? "—"}%）`)
      : (tightestTone === "warn" ? `边界关注 · 余量 ${tightestMarginPct ?? "—"}%`
      : (tightestMarginPct != null ? `余量 ${tightestMarginPct}% · 稳居公差带` : "公差最窄特征")));

    const anomalyItems = items.filter(i => i.status === "NG" || i.status === "RISK" || i.status === "UNMEAS");
    const anomalySummaryText = anomalyItems.length
      ? `${anomalyItems.length} 项需关注：${anomalyItems.slice(0, 3).map(i => `#${i.index} ${i.name}`).join("、")}${anomalyItems.length > 3 ? " 等" : ""}`
      : (totalItems > 0 ? "0 项异常（全项稳居公差带内）" : "待导入实测数据");

    const compactParts = [];
    if (totalItems > 0) compactParts.push(`${passRate}% 合格（${okCount}/${totalItems} 项）`);
    if (tightestTolItem) compactParts.push(`最严公差占用 ${tightestLabel}`);
    if (rangePool.length) compactParts.push(`${maxTrials} 次重复性极差 ${rangeTxt}`);
    const compactSummaryLine = compactParts.join(" · ") || "待补齐实测数据表";

    return {
      totalItems, okCount, ngCount, riskCount, unmeasItems, pendingCount, warnCount,
      passRate, pinnedCount, maxTrials, rangeTxt, maxRangeItem, worstUsageItem,
      tightestTolItem, tightestTolPct, tightestLabel, tightestMarginPct, tightestTone, tightestNote, anomalySummaryText, compactSummaryLine,
      minCpkEntry, avgCpk, cpkCounts,
      faceSummaries, verdictCls, verdictBadge, verdictTitle,
      introParagraph, repeatabilityParagraph, attentionItems, attentionParagraph, recommendationParagraph
    };
  }

  let _cachedThreeJsText = null;
  const _cachedMeshB64Map = {};
  const _cached3dGzMap = {};
  function uint8ToBase64(bytes) {
    const chunk = 0x8000;
    let bin = "";
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, Math.min(bytes.length, i + chunk)));
    }
    return btoa(bin);
  }
  const _cachedModelWebpMap = {};
  async function loadModelAssetDataUrlAsync(fileName) {
    const fn = fileName || "scc100-hero.webp";
    if (_cachedModelWebpMap[fn]) return _cachedModelWebpMap[fn];
    try {
      const url = new URL("assets/" + fn, window.location.href).href;
      const resp = await fetch(url);
      if (!resp.ok) return "";
      const buf = await resp.arrayBuffer();
      _cachedModelWebpMap[fn] = "data:image/webp;base64," + uint8ToBase64(new Uint8Array(buf));
      return _cachedModelWebpMap[fn];
    } catch (e) {
      console.warn("loadModelAssetDataUrlAsync failed:", fn, e);
      return "";
    }
  }
  async function loadHeroPosterDataUrlAsync() {
    return loadModelAssetDataUrlAsync("scc100-hero.webp");
  }
  const _cachedJonvisAssetMap = {};
  async function loadJonvisAssetDataUrlAsync(fileName) {
    if (!fileName) return "";
    if (_cachedJonvisAssetMap[fileName]) return _cachedJonvisAssetMap[fileName];
    try {
      const url = new URL("assets/jonvis/" + fileName, window.location.href).href;
      const resp = await fetch(url);
      if (!resp.ok) return "";
      const buf = await resp.arrayBuffer();
      const lower = fileName.toLowerCase();
      const mime = lower.endsWith(".png") ? "image/png" : (lower.endsWith(".webp") ? "image/webp" : "image/jpeg");
      _cachedJonvisAssetMap[fileName] = `data:${mime};base64,` + uint8ToBase64(new Uint8Array(buf));
      return _cachedJonvisAssetMap[fileName];
    } catch (e) {
      console.warn("loadJonvisAssetDataUrlAsync failed:", fileName, e);
      return "";
    }
  }
  async function load3dShowroomGzB64Async(modelKey) {
    const k = resolveModelKey(modelKey);
    const info = MODELS_DB[k];
    if (!info || !info.slug3d || !info.meshKey) return "";
    if (_cached3dGzMap[k]) return _cached3dGzMap[k];
    try {
      if (!_cachedThreeJsText) {
        const r3 = await fetch(new URL("assets/models3d/three.min.js", window.location.href).href);
        if (!r3.ok) return "";
        _cachedThreeJsText = await r3.text();
      }
      if (!_cachedMeshB64Map[info.meshKey]) {
        const rm = await fetch(new URL("assets/models3d/meshes/" + info.meshKey + ".bin.gz", window.location.href).href);
        if (!rm.ok) return "";
        _cachedMeshB64Map[info.meshKey] = uint8ToBase64(new Uint8Array(await rm.arrayBuffer()));
      }
      const rs = await fetch(new URL("assets/models3d/shells/" + info.slug3d + ".html", window.location.href).href);
      if (!rs.ok) return "";
      let shellHtml = await rs.text();
      shellHtml = shellHtml
        .replace(
          '<!--__THREE_SCRIPT__--><script src="../three.min.js"></script><!--__/THREE_SCRIPT__-->',
          () => {
            const ecCfgScript = info.series === "ec"
              ? `<script>window.__EC_INIT_CFG=${JSON.stringify({ lens: info.ecLens || "1x", confocal: !!info.ecConfocal, code: info.code })};</script>`
              : "";
            return ecCfgScript + "<script>" + _cachedThreeJsText + "</script>";
          }
        )
        .replace("/*__BIN_GZ_B64__*/", () => _cachedMeshB64Map[info.meshKey]);

      const rawBytes = new TextEncoder().encode(shellHtml);
      if (typeof CompressionStream === "function") {
        const csStream = new CompressionStream("gzip");
        const writer = csStream.writable.getWriter();
        writer.write(rawBytes);
        writer.close();
        const gzBuf = await new Response(csStream.readable).arrayBuffer();
        _cached3dGzMap[k] = "gz:" + uint8ToBase64(new Uint8Array(gzBuf));
      } else {
        _cached3dGzMap[k] = "raw:" + uint8ToBase64(rawBytes);
      }
      return _cached3dGzMap[k];
    } catch (e) {
      console.warn("load3dShowroomGzB64Async failed:", k, e);
      return "";
    }
  }

  async function buildStandaloneReportHtmlAsync(opts = {}) {
    const isPreview = !!opts.isPreview;
    const want3d = opts.embed3d !== undefined ? !!opts.embed3d : (cs.meta.embed3d !== false);
    const bpInline = await toDataUrl(cs.left.src);
    const exportViews = [];
    const exportItems = [];
    let gIdx = 0;

    for (const v of cs.views) {
      const inlinedShots = [];
      const shotList = v.shots.length ? v.shots : (v.right.src ? [{ id: "sh0", src: v.right.src, name: v.right.name }] : []);
      for (const s of shotList) {
        const isWf = /^二次元全视野矢量图_/.test(s.name || "");
        inlinedShots.push({
          id: s.id,
          name: s.name,
          kind: isWf ? "wf" : "camera",
          label: isWf ? "全景矢量" : (v.jx?.isStageCoords ? "镜头实拍" : "实测原图"),
          src: await toDataUrl(s.src)
        });
      }
      let samplePhotoInline = "";
      if (v.samplePhoto && v.samplePhoto.length > 20) {
        samplePhotoInline = await resizeDataUrlForPptxAsync(v.samplePhoto, 1400, 0.90) || await toDataUrl(v.samplePhoto);
        if (samplePhotoInline) {
          inlinedShots.push({
            id: "sh_sp_" + v.id,
            name: v.samplePhotoName || `${v.name}样品实物照`,
            kind: "sample",
            label: "样品实物",
            src: samplePhotoInline
          });
        }
      }
      exportViews.push({
        id: v.id, name: v.name, rot: v.right.rot || 0, flipX: !!v.right.flipX,
        activeShotId: v.activeShotId || (inlinedShots[0]?.id || ""),
        shots: inlinedShots,
        samplePhoto: samplePhotoInline,
        itemCount: v.items.length,
        jx: (v.jx && v.jx.elements?.length) ? {
          name: v.jx.name || "program.jx",
          refW: v.jx.refW || v.right.w || 5472,
          refH: v.jx.refH || v.right.h || 3648,
          mmPerPx: v.jx.mmPerPx || 0,
          isStageCoords: !!v.jx.isStageCoords,
          showLayer: v.jx.showLayer !== false,
          showLabels: v.jx.showLabels !== false,
          elements: v.jx.elements
        } : null
      });
      for (const it of v.items) {
        gIdx++;
        exportItems.push({
          index: gIdx, viewId: v.id, viewName: v.name,
          shotId: it.shotId || (inlinedShots[0]?.id || ""),
          name: it.name, unit: it.unit || detectUnit(it.name),
          nom: it.nom, up: it.up, low: it.low, actual: it.actual, mean: it.mean,
          min: it.min, max: it.max, range: it.range, sigma6: it.sigma6,
          tolUsagePct: it.tolUsagePct, outOfTolCount: it.outOfTolCount || 0,
          trials: it.trials || [], status: it.status || "PENDING", note: it.note || "",
          tolSource: it.tolSource || "table", tolWarning: it.tolWarning || "",
          leftPin: it.leftPin || null, rightPin: it.rightPin || null,
          jxId: it.jxId || null
        });
      }
    }

    const okCount = exportItems.filter(i => i.status === "OK").length;
    const warnCount = exportItems.filter(i => i.status === "NG" || i.status === "RISK" || i.status === "UNMEAS").length;
    const maxTrials = exportItems.reduce((m, i) => Math.max(m, (i.trials || []).length), 0);
    const mmRanges = exportItems.filter(i => (i.trials || []).length >= 2 && i.unit === "mm").map(i => i.range);
    const allRanges = exportItems.filter(i => (i.trials || []).length >= 2).map(i => i.range);
    const useR = mmRanges.length ? mmRanges : allRanges;

    const kpi2Label = useR.length ? `${maxTrials} 次重复性极差` : "实测合格覆盖";
    const kpi2Val = useR.length
      ? `${Math.min(...useR).toFixed(4)}–${Math.max(...useR).toFixed(4)} <small>${mmRanges.length ? "mm" : "°"}</small>`
      : `${okCount} / ${exportItems.length} <small>项合格</small>`;

    const hasAnyShot = exportViews.some(v => v.shots.length > 0);
    const hasBoth = !!(bpInline && hasAnyShot);
    const customer = cs.meta.customer || "客户";
    const sample = cs.meta.sample || "精密待测零件";
    const modelKey = resolveModelKey(cs.meta.model);
    const modelInfo = MODELS_DB[modelKey];
    const isEc = modelInfo.series === "ec";
    const engineer = cs.meta.engineer || "应用工程师";
    const dateStr = cs.meta.date || new Date().toISOString().slice(0, 10);
    const cycle = cs.meta.cycle || "≤ 2.5 s / 件";
    const fixture = cs.meta.fixture || "免定制工装，直接平放载物玻璃";
    const uiStyle = (cs.meta.uiStyle === "industrial" || cs.meta.uiStyle === "glass") ? cs.meta.uiStyle : "minimal";
    const assetFiles = [...new Set(Object.values(MODELS_DB).map(m => m.img).filter(Boolean))];
    const modelImgs = {};
    for (const fn of assetFiles) {
      modelImgs[fn] = isPreview
        ? new URL("assets/" + fn, window.location.href).href
        : await loadModelAssetDataUrlAsync(fn);
    }
    const jonvisLogoSrc = isPreview
      ? new URL("assets/jonvis/logo-blue.png", window.location.href).href
      : await loadJonvisAssetDataUrlAsync("logo-blue.png");
    const heroPosterSrc = modelImgs[modelInfo.img] || modelImgs["scc100-hero.webp"] || "";
    const model3dUrls = {};
    if (want3d && isPreview) {
      for (const [k, m] of Object.entries(MODELS_DB)) {
        if (m.slug3d) {
          const extra = m.series === "ec" ? `&lens=${m.ecLens || "1x"}&confocal=${m.ecConfocal ? "1" : "0"}` : "";
          model3dUrls[k] = new URL("assets/models3d/shells/" + m.slug3d + ".html", window.location.href).href + "#embed=1&ui=" + uiStyle + extra;
        }
      }
    }
    const model3dKey = (want3d && modelInfo.slug3d) ? modelKey : "";
    const model3dPayload = (want3d && !isPreview && model3dKey) ? await load3dShowroomGzB64Async(model3dKey) : "";
    const has3dAsset = !!(Object.keys(model3dUrls).length || model3dPayload);

    const payload = {
      customer, sample, model: modelKey, engineer, date: dateStr, cycle, fixture, uiStyle,
      hideCpk: modelInfo.series === "ec",
      batchCode: cs.meta.batchCode || "", maxTrials, items: exportItems, views: exportViews,
      series: MODEL_SERIES, scSubGroups: SC_SUBGROUPS, ecSubGroups: EC_SUBGROUPS, models: MODELS_DB, modelImgs,
      blueprint: { src: bpInline || "", name: cs.left.name || "客户图纸", rot: cs.left.rot || 0, flipX: !!cs.left.flipX },
      model3dUrls, model3dKey, has3dAsset
    };

    const spcTitle = maxTrials >= 2 ? `${maxTrials}次重复性SPC` : "实测偏差";
    const seriesBtns = Object.values(MODEL_SERIES).map(s =>
      `<button type="button" class="${s.id === modelInfo.series ? "active" : ""}" data-series="${esc(s.id)}">${esc(s.label)}</button>`
    ).join("");
    const overall = buildOverallReportNarrative({
      items: exportItems, views: exportViews, modelInfo, cycle, fixture, customer, sample
    });
    const homeFaceChipsHtml = overall.faceSummaries.map(f => {
      const warnTxt = (f.ng + f.risk) > 0 ? ` · ${f.ng + f.risk} 项关注` : (f.total > 0 ? " · 全部合格" : "");
      return `<button type="button" class="home-face-chip" data-go-face="${esc(f.id)}">
        <span class="hfc-name">${esc(f.name)}</span>
        <span class="hfc-meta mono">${f.total} 项${f.maxTrials >= 2 ? ` × ${f.maxTrials}次` : ""}${warnTxt}</span>
        <span class="hfc-arr">查看对照 →</span>
      </button>`;
    }).join("");

    return `<!DOCTYPE html>
<html lang="zh-CN" data-ui="${uiStyle}">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"/>
<meta name="theme-color" id="meta-theme-color" content="${uiStyle === "minimal" ? "#ffffff" : (uiStyle === "industrial" ? "#182230" : "#0f172a")}"/>
<title>${esc(customer)} · ${esc(sample)} 交互式检测报告</title>
<style>
:root{color-scheme:light;--navy:#0f172a;--blue:#1d4ed8;--blue-b:#2563eb;--blue-s:rgba(239,246,255,.84);--blue-l:rgba(147,197,253,.65);--ok:#059669;--ok-s:rgba(236,253,245,.88);--ok-l:rgba(110,231,183,.68);--ng:#dc2626;--ng-s:rgba(254,242,242,.90);--ng-l:rgba(252,165,165,.70);--warn:#b45309;--warn-s:rgba(255,251,235,.90);--warn-l:rgba(252,211,77,.74);--text:#0f172a;--text2:#334155;--muted:#475569;--bd:rgba(255,255,255,.72);--bds:rgba(148,163,184,.34);--lg:linear-gradient(135deg,rgba(255,255,255,.76) 0%,rgba(238,245,255,.56) 100%);--lg-strong:linear-gradient(140deg,rgba(255,255,255,.88) 0%,rgba(240,246,255,.74) 100%);--lg-dark:linear-gradient(155deg,rgba(15,23,42,.76) 0%,rgba(30,41,59,.62) 100%);--lg-sh:inset 0 1px 0 rgba(255,255,255,.95),inset 0 -1px 0 rgba(148,163,184,.16),0 14px 36px -10px rgba(15,23,42,.16),0 2px 8px rgba(15,23,42,.05);--lg-dark-sh:inset 0 1px 0 rgba(255,255,255,.32),0 14px 36px -10px rgba(2,6,23,.42);--ease:cubic-bezier(.22,1,.36,1)}
*{box-sizing:border-box}html,body{height:100%;margin:0;padding:0;overflow:hidden;-webkit-text-size-adjust:100%}
body{font-family:"Microsoft YaHei","PingFang SC",-apple-system,sans-serif;color:var(--text);font-size:14px;line-height:1.5;background:radial-gradient(circle at 12% 14%,rgba(56,189,248,.26),transparent 42%),radial-gradient(circle at 86% 18%,rgba(99,102,241,.22),transparent 42%),radial-gradient(circle at 52% 88%,rgba(14,165,233,.20),transparent 48%),linear-gradient(155deg,#e2ecf9 0%,#eef4fc 50%,#d9e6f7 100%);background-attachment:fixed}
button,input{font:inherit}button{-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.mono{font-family:Consolas,"Cascadia Mono",ui-monospace,monospace;font-variant-numeric:tabular-nums}
.badge{display:inline-flex;align-items:center;gap:4px;padding:2px 9px;border-radius:999px;font-size:12px;font-weight:700;white-space:nowrap;backdrop-filter:blur(8px)}
.badge-ok{background:var(--ok-s);color:var(--ok);border:1px solid var(--ok-l)}
.badge-ng{background:var(--ng-s);color:var(--ng);border:1px solid var(--ng-l)}
.badge-warn{background:var(--warn-s);color:var(--warn);border:1px solid var(--warn-l)}
.badge-blue{background:var(--blue-s);color:var(--blue);border:1px solid var(--blue-l)}
.glass-pin-btn{display:inline-flex;height:25px;padding:0 8px;border-radius:999px;border:1px solid rgba(148,163,184,.36);background:rgba(255,255,255,.74);color:var(--text2);font-size:12px;font-weight:700;cursor:pointer;align-items:center;justify-content:center;gap:3px;white-space:nowrap;flex:none;transition:background .15s,color .15s,border-color .15s}
.glass-pin-btn:hover{background:#fff;color:var(--text);border-color:rgba(148,163,184,.6)}
.glass-pin-btn.on{background:linear-gradient(135deg,#2563eb,#0ea5e9);border-color:rgba(147,197,253,.85);color:#fff;box-shadow:0 2px 10px rgba(37,99,235,.32)}

/* 顶部居中液态玻璃下拉导航：默认收起为极简向下箭头，鼠标靠近顺滑展开 4 页横向导航 */
.top-nav-tab{position:fixed;top:0;left:50%;transform:translateX(-50%);z-index:60;display:inline-flex;align-items:center;justify-content:center;gap:5px;min-width:64px;height:20px;padding:0 16px 2px;border-radius:0 0 13px 13px;background:rgba(255,255,255,.72);backdrop-filter:blur(22px) saturate(190%);-webkit-backdrop-filter:blur(22px) saturate(190%);border:1px solid rgba(255,255,255,.90);border-top:none;color:var(--navy);cursor:pointer;box-shadow:0 6px 18px -4px rgba(15,23,42,.18);transition:opacity .22s ease,transform .24s var(--ease),background .16s}
.top-nav-tab:hover{background:rgba(255,255,255,.94);color:var(--blue)}
.top-nav-tab svg{width:14px;height:14px;display:block;opacity:.78;transition:transform .2s}
.top-nav-tab:hover svg{transform:translateY(1.5px);opacity:1}
.top-nav-tab .tn-pg{font-family:Consolas,monospace;font-size:11px;font-weight:800;color:var(--muted)}
.top-nav-bar{position:fixed;top:8px;left:50%;transform:translate(-50%,calc(-100% - 18px));z-index:62;display:inline-flex;align-items:center;gap:10px;max-width:calc(100vw - 24px);padding:6px 8px 6px 14px;border-radius:999px;background:rgba(255,255,255,.86);backdrop-filter:blur(30px) saturate(195%);-webkit-backdrop-filter:blur(30px) saturate(195%);border:1px solid rgba(255,255,255,.94);box-shadow:inset 0 1px 0 #fff,0 18px 46px -10px rgba(15,23,42,.26);opacity:0;pointer-events:none;transition:transform .30s var(--ease),opacity .22s ease}
.top-nav-bar.is-open,.top-nav-bar.is-pinned{transform:translate(-50%,0);opacity:1;pointer-events:auto}
.top-nav-bar.is-open ~ .top-nav-tab,.top-nav-bar.is-pinned ~ .top-nav-tab{opacity:0;pointer-events:none;transform:translate(-50%,-10px)}
.tn-brand{display:flex;align-items:baseline;gap:6px;min-width:0;padding-right:8px;border-right:1px solid rgba(148,163,184,.28)}
.tn-title{font-size:13.5px;font-weight:800;color:var(--navy);white-space:nowrap;max-width:210px;overflow:hidden;text-overflow:ellipsis}
.tn-sub{font-size:11.5px;font-weight:600;color:var(--muted);white-space:nowrap}
.tn-tabs{display:inline-flex;align-items:center;gap:3px;background:rgba(226,232,240,.58);padding:3px;border-radius:999px}
.tn-tab{border:none;background:transparent;color:var(--text2);font-size:12.5px;font-weight:700;padding:5px 12px;border-radius:999px;cursor:pointer;white-space:nowrap;transition:background .16s,color .16s,box-shadow .16s}
.tn-tab:hover{color:var(--navy);background:rgba(255,255,255,.68)}
.tn-tab.active{background:linear-gradient(135deg,#2563eb,#0ea5e9);color:#fff;box-shadow:0 4px 12px rgba(37,99,235,.32)}
.tn-wheel-tip{font-size:11.5px;font-weight:700;color:#334155;background:#f8fafc;border:1px solid #cbd5e1;border-radius:4px;white-space:nowrap;padding:3px 9px;letter-spacing:.02em}
@media (max-width:1120px){.tn-wheel-tip{display:none}}

/* 5 页左右水平翻页容器 + 左右轻盈翻页箭头 */
.deck-viewport{position:fixed;inset:0;width:100vw;height:100vh;overflow:hidden}
.deck-track{display:flex;width:500%;height:100%;transform:translate3d(0,0,0);transition:transform .48s var(--ease);will-change:transform}
.deck-slide{width:20%;height:100%;flex:none;position:relative;overflow-y:auto;overflow-x:hidden;padding:12px 16px 18px}
.deck-slide.slide-stage{overflow:hidden;padding:8px 10px 10px;display:flex;flex-direction:column}
/* 第 0 页：首页封面与总体数据概览 */
.home-inner{max-width:1380px;margin:14px auto 0;padding:0 26px 28px;display:flex;flex-direction:column;gap:14px}
.home-hero{display:grid;grid-template-columns:minmax(0,1.28fr) minmax(300px,.72fr);gap:16px;align-items:stretch}
.home-main-card{display:flex;flex-direction:column;justify-content:space-between;gap:14px;padding:24px 26px}
.home-kicker-row{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.home-kicker{font-size:11.5px;font-weight:800;letter-spacing:.12em;color:var(--blue);text-transform:uppercase}
.home-meta-pill{font-size:11.5px;font-weight:700;color:var(--muted);padding:3px 10px;border-radius:999px;background:rgba(255,255,255,.72);border:1px solid var(--bds)}
.home-title{margin:4px 0 0;font-size:clamp(24px,2.8vw,36px);font-weight:900;line-height:1.18;letter-spacing:-.02em;color:var(--navy)}
.home-sub{margin:6px 0 0;font-size:14px;color:var(--text2);line-height:1.6}
.home-verdict{display:flex;align-items:flex-start;gap:12px;padding:13px 15px;border-radius:14px;border:1px solid var(--ok-l);background:var(--ok-s)}
.home-verdict.is-warn{border-color:var(--warn-l);background:var(--warn-s)}
.home-verdict.is-ng{border-color:var(--ng-l);background:var(--ng-s)}
.hv-dot{width:10px;height:10px;border-radius:50%;background:var(--ok);margin-top:5px;flex:none;box-shadow:0 0 0 4px rgba(5,150,105,.18)}
.home-verdict.is-warn .hv-dot{background:var(--warn);box-shadow:0 0 0 4px rgba(180,83,9,.16)}
.home-verdict.is-ng .hv-dot{background:var(--ng);box-shadow:0 0 0 4px rgba(220,38,38,.16)}
.hv-body{display:flex;flex-direction:column;gap:4px;min-width:0}
.hv-body strong{font-size:14.5px;font-weight:800;color:var(--navy)}
.hv-body p{margin:0;font-size:12.5px;color:var(--text2);line-height:1.62}
.home-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.home-kpi{padding:12px 13px;border-radius:12px;background:rgba(255,255,255,.86);border:1px solid #e2e8f0;display:flex;flex-direction:column;justify-content:space-between;gap:5px;text-align:left;min-height:92px}
button.home-kpi.is-link{cursor:pointer;border-color:#cbd5e1;transition:border-color .16s,background .16s,box-shadow .16s}
button.home-kpi.is-link:hover{background:#fff;border-color:#1456f0;box-shadow:0 0 0 1px rgba(20,86,240,.25)}
.rp-go-chip{display:inline-flex;align-items:center;padding:1px 6px;margin-left:4px;border-radius:3px;background:#eff6ff;border:1px solid #bfdbfe;color:#1456f0;font-size:10.5px;font-weight:700;white-space:nowrap}
.home-wheel-foot{text-align:center;font-size:12px;font-weight:600;color:#64748b;padding-top:4px;letter-spacing:.02em}
.rp-bp-spotlight{position:absolute;transform:translate(-50%,-50%);pointer-events:none;z-index:26;border:1.8px solid #1456f0;border-radius:50%;background:transparent;box-shadow:0 0 0 1px rgba(255,255,255,.92)}
.rp-bp-spotlight-lbl{position:absolute;z-index:40;isolation:isolate;padding:3px 9px;border-radius:2px;background:#1456f0;color:#fff;border:1px solid rgba(255,255,255,.94);font-family:Consolas,"Cascadia Mono",monospace;font-size:11.5px;line-height:1.35;font-weight:800;white-space:nowrap;box-shadow:0 4px 12px rgba(15,23,42,.24);transform-origin:center center}
#rp-stage-left:has(.rp-bp-spotlight) .rp-pin-dot:not(.is-act){opacity:.30!important}
.rp-bp-reset-float{position:absolute;left:12px;top:52px;z-index:28;display:none;align-items:center;gap:5px;height:28px;padding:0 11px;border-radius:3px;background:#111315;color:#fff;font-size:11.5px;font-weight:700;border:1px solid rgba(255,255,255,.22);cursor:pointer;box-shadow:0 4px 12px rgba(15,23,42,.22)}
.rp-bp-reset-float.on{display:inline-flex}
.rp-bp-reset-float:hover{background:#1456f0}
.rp-bp-miss-pill{position:absolute;top:10px;left:50%;transform:translateX(-50%);z-index:18;display:none;padding:4px 12px;border-radius:3px;background:rgba(180,83,9,.94);color:#fff;font-size:12px;font-weight:700;white-space:nowrap;pointer-events:none}
.rp-bp-miss-pill.on{display:block}
.home-kpi span.hk-lbl{font-size:11px;font-weight:700;color:var(--muted)}
.home-kpi strong{font-size:21px;font-weight:900;color:var(--navy);line-height:1.15;display:flex;align-items:baseline;gap:4px;white-space:nowrap}
.home-kpi strong em.hk-unit{font-style:normal;font-size:11.5px;font-weight:700;color:#64748b}
.home-kpi small{font-size:11px;color:#475569;font-weight:600;display:flex;align-items:center;flex-wrap:wrap;gap:2px}
.home-acts{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding-top:2px}
.home-btn-pri{border:none;padding:10px 20px;border-radius:999px;background:linear-gradient(135deg,#2563eb,#0ea5e9);color:#fff;font-size:13.5px;font-weight:800;cursor:pointer;box-shadow:0 10px 24px -8px rgba(37,99,235,.55);transition:transform .16s,filter .16s}
.home-btn-pri:hover{transform:translateY(-1px);filter:brightness(1.06)}
.home-btn-sec{border:1px solid var(--bds);padding:9px 16px;border-radius:999px;background:rgba(255,255,255,.82);color:var(--navy);font-size:13px;font-weight:700;cursor:pointer;transition:all .16s}
.home-btn-sec:hover{background:#fff;border-color:var(--blue-b);color:var(--blue)}
.home-side-card{display:flex;flex-direction:column;justify-content:space-between;gap:12px;padding:18px 20px}
.home-mach-box{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:12px 10px 8px;border-radius:15px;background:radial-gradient(circle at 50% 45%,rgba(219,234,254,.55),rgba(255,255,255,.85) 75%);border:1px solid rgba(255,255,255,.9);cursor:pointer;transition:transform .18s}
.home-mach-box:hover{transform:translateY(-2px)}
.home-mach-box img{max-height:190px;max-width:90%;object-fit:contain;filter:drop-shadow(0 12px 18px rgba(15,23,42,.15))}
.home-visual-pair{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.home-sample-box{display:flex;flex-direction:column;align-items:center;justify-content:space-between;gap:6px;padding:10px 10px 8px;border-radius:15px;background:linear-gradient(155deg,#f8fafc,#eef2f7);border:1px solid rgba(148,163,184,.28);cursor:pointer;overflow:hidden;transition:transform .18s,border-color .18s}
.home-sample-box:hover{transform:translateY(-2px);border-color:var(--blue-b)}
.home-sample-box img{width:100%;height:152px;object-fit:cover;border-radius:10px;box-shadow:0 6px 14px rgba(15,23,42,.12)}
.home-visual-pair .home-mach-box img{max-height:152px}
html[data-ui="industrial"] .home-sample-box{border-radius:7px;background:#f5f7fa;border-color:#d8dfe8}
.home-mach-cap{text-align:center}
.home-mach-cap strong{display:block;font-size:14.5px;font-weight:900;color:var(--navy)}
.home-mach-cap span{font-size:11.5px;color:var(--muted);font-weight:600}
.home-meta-tbl{display:grid;grid-template-columns:1fr 1fr;gap:7px 12px;padding-top:8px;border-top:1px solid rgba(148,163,184,.22)}
.home-meta-cell{display:flex;flex-direction:column;gap:1px;min-width:0}
.home-meta-cell span{font-size:10.5px;font-weight:700;color:var(--muted)}
.home-meta-cell strong{font-size:12px;font-weight:700;color:var(--navy);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.home-faces-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.home-faces-lbl{font-size:12px;font-weight:800;color:var(--muted);margin-right:4px}
.home-face-chip{display:inline-flex;align-items:center;gap:8px;padding:7px 13px;border-radius:999px;border:1px solid rgba(255,255,255,.9);background:rgba(255,255,255,.78);color:var(--navy);cursor:pointer;transition:all .16s}
.home-face-chip:hover{background:#fff;border-color:var(--blue-b);transform:translateY(-1px)}
.hfc-name{font-size:12.5px;font-weight:800;color:var(--navy)}
.hfc-meta{font-size:11.5px;color:var(--muted)}
.hfc-arr{font-size:11.5px;font-weight:700;color:var(--blue)}
.home-toc-card{padding:16px 20px;display:flex;flex-direction:column;gap:12px}
.home-toc-hd{display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding-bottom:9px;border-bottom:1.5px solid rgba(37,99,235,.22)}
.home-toc-hd-l{display:flex;align-items:baseline;gap:10px}
.home-toc-en{font-size:18px;font-weight:900;letter-spacing:.12em;color:var(--navy)}
.home-toc-cn{font-size:13px;font-weight:800;color:var(--blue);letter-spacing:.04em}
.home-toc-hint{font-size:11.5px;color:var(--muted);font-weight:700}
.home-dir-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 22px}
.home-dir-card{text-align:left;border:1px solid transparent;border-bottom-color:rgba(148,163,184,.26);border-radius:12px;padding:10px 12px;background:rgba(255,255,255,.52);cursor:pointer;display:flex;align-items:flex-start;gap:12px;transition:transform .16s,background .16s,border-color .16s}
.home-dir-card:hover{transform:translateY(-1px);background:#ffffff;border-color:var(--blue-b);box-shadow:0 6px 18px -10px rgba(37,99,235,.32)}
.hdc-num{flex:none;width:28px;height:28px;border-radius:8px;display:inline-grid;place-items:center;font-family:Consolas,monospace;font-size:12px;font-weight:900;color:#fff;background:linear-gradient(135deg,#2563eb,#0ea5e9);margin-top:1px}
.hdc-body{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.hdc-line{display:flex;align-items:baseline;gap:0}
.hdc-line h4{margin:0;font-size:14px;font-weight:800;color:var(--navy);white-space:nowrap}
.hdc-dots{flex:1;border-bottom:1.5px dotted rgba(100,116,139,.55);margin:0 10px 4px;min-width:16px}
.hdc-pg{font-family:Consolas,monospace;font-size:12.5px;font-weight:900;color:var(--blue);white-space:nowrap}
.home-dir-card p{margin:0;font-size:12px;color:var(--muted);line-height:1.45;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
html[data-ui="industrial"] .home-kpi,html[data-ui="industrial"] .home-face-chip{background:#ffffff;border:1px solid #d8dfe8;border-radius:7px;box-shadow:none;backdrop-filter:none}
html[data-ui="industrial"] .home-toc-hd{border-bottom-color:#111827}
html[data-ui="industrial"] .home-dir-card{background:#ffffff;border:1px solid #e2e8f0;border-radius:6px;box-shadow:none}
html[data-ui="industrial"] .home-dir-card:hover{border-color:#0f4c81;box-shadow:none}
html[data-ui="industrial"] .home-mach-box{background:#f5f7fa;border:1px solid #d8dfe8;border-radius:7px}
html[data-ui="industrial"] .home-btn-pri{background:#0f4c81;border-radius:6px;box-shadow:none}
html[data-ui="industrial"] .home-btn-sec{border-radius:6px;background:#ffffff}
html[data-ui="industrial"] .hdc-num{border-radius:4px;background:#111827}
.deck-arrow{position:fixed;top:50%;transform:translateY(-50%);z-index:44;width:30px;height:56px;border-radius:999px;background:rgba(255,255,255,.52);backdrop-filter:blur(18px) saturate(185%);-webkit-backdrop-filter:blur(18px) saturate(185%);border:1px solid rgba(255,255,255,.86);color:var(--navy);font-size:20px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 8px 22px -6px rgba(15,23,42,.18);opacity:.45;transition:opacity .2s,background .18s,transform .2s var(--ease)}
.deck-arrow:hover{opacity:1;background:rgba(255,255,255,.94);color:var(--blue);transform:translateY(-50%) scale(1.06)}
.deck-arrow.is-hidden{opacity:0;pointer-events:none}
.deck-arrow-l{left:5px}
.deck-arrow-r{right:5px}
.slide-inner{max-width:1460px;margin:14px auto 0;display:flex;flex-direction:column;gap:14px;padding:0 26px 24px}

/* 通用液态玻璃面板与控件 */
.card{background:var(--lg);backdrop-filter:blur(26px) saturate(185%);-webkit-backdrop-filter:blur(26px) saturate(185%);border:1px solid var(--bd);border-radius:20px;padding:16px 18px;box-shadow:var(--lg-sh);min-width:0}
.card.hero-stage{flex:1;min-height:0;padding:8px 10px 10px;display:flex;flex-direction:column;position:relative;overflow:hidden;background:linear-gradient(145deg,rgba(255,255,255,.64) 0%,rgba(234,243,255,.44) 100%)}
.card-head{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:7px;flex:none}
.card-head h2{margin:0;font-size:17px;font-weight:800;letter-spacing:-.01em;color:var(--navy);display:flex;align-items:center;gap:8px}
.page-num-pill{font-family:Consolas,monospace;font-size:12px;font-weight:800;padding:2px 8px;border-radius:999px;background:linear-gradient(135deg,#2563eb,#0ea5e9);color:#fff}
.seg{display:inline-flex;background:rgba(226,232,240,.62);backdrop-filter:blur(12px);border:1px solid rgba(255,255,255,.78);padding:3px;border-radius:999px;gap:3px;max-width:100%;overflow-x:auto;scrollbar-width:none}.seg::-webkit-scrollbar{display:none}
.seg button{border:none;background:transparent;padding:4px 11px;border-radius:999px;font-size:12.5px;font-weight:700;cursor:pointer;color:#475569;white-space:nowrap;flex-shrink:0;transition:background .15s,color .15s}
.seg button.active{background:rgba(255,255,255,.95);color:var(--text);box-shadow:0 2px 8px rgba(15,23,42,.10)}

/* 第 1 页：双图↔单图弹性伸缩动画 + 中央收起/展开液态玻璃手柄 + 高斯模糊画布 */
.visual-workspace{position:relative;flex:1;min-height:0;display:flex;flex-direction:column}
.dual-wrap{--split-l:50;--split-r:50;position:relative;flex:1;min-height:0;display:flex;gap:0;width:100%}
.rp-pane{flex:1 1 0%;min-width:0;min-height:0;border:1px solid rgba(255,255,255,.82);border-radius:18px;overflow:hidden;background:linear-gradient(150deg,rgba(255,255,255,.54) 0%,rgba(232,242,255,.38) 100%);backdrop-filter:blur(28px) saturate(185%);-webkit-backdrop-filter:blur(28px) saturate(185%);display:flex;flex-direction:column;box-shadow:inset 0 1px 0 rgba(255,255,255,.94),0 12px 32px -12px rgba(15,23,42,.14);opacity:1;transform:scale(1);transform-origin:center center;transition:flex-grow .44s var(--ease),flex-basis .44s var(--ease),opacity .28s ease,transform .44s var(--ease),border-width .28s ease}
.rp-pane-left{flex:var(--split-l,50) 1 0%}
.rp-pane-right{flex:var(--split-r,50) 1 0%}
.dual-wrap.single .rp-pane{flex:1 1 100%}
.dual-wrap.view-left .rp-pane-left{flex:100 1 0%}
.dual-wrap.view-left .rp-pane-right{flex:0 0 0%;opacity:0;transform:scale(.90);pointer-events:none;border-width:0}
.dual-wrap.view-right .rp-pane-right{flex:100 1 0%}
.dual-wrap.view-right .rp-pane-left{flex:0 0 0%;opacity:0;transform:scale(.90);pointer-events:none;border-width:0}
.dual-wrap.is-resizing .rp-pane,.dual-wrap.is-resizing .rp-splitter,.dual-wrap.is-resizing .rp-split-pill{transition:none!important}
.dual-wrap.is-resizing .rp-stage{pointer-events:none}
body.is-col-resizing,body.is-col-resizing *{cursor:col-resize!important;user-select:none!important}
/* 中央可拖拽分屏分隔条 + 收起/展开液态玻璃手柄（拖动调比例 · 双击回 50:50 · 箭头一键全屏） */
.rp-splitter{position:relative;flex:none;width:12px;z-index:28;display:flex;align-items:center;justify-content:center;cursor:col-resize;touch-action:none;user-select:none}
.rp-splitter::before{content:"";position:absolute;top:16px;bottom:16px;left:50%;width:3px;transform:translateX(-50%);border-radius:999px;background:rgba(148,163,184,.30);transition:background .16s ease,width .16s ease,box-shadow .16s ease}
.rp-splitter:hover::before,.dual-wrap.is-resizing .rp-splitter::before{width:4px;background:linear-gradient(180deg,rgba(37,99,235,.32),rgba(14,165,233,.92) 50%,rgba(37,99,235,.32));box-shadow:0 0 12px rgba(14,165,233,.44)}
.dual-wrap.view-left .rp-splitter,.dual-wrap.view-right .rp-splitter{width:0;cursor:default}
.dual-wrap.view-left .rp-splitter::before,.dual-wrap.view-right .rp-splitter::before{display:none}
.rp-split-pill{position:absolute;top:40%;left:50%;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:2px;padding:4px 3px;border-radius:999px;background:rgba(255,255,255,.88);backdrop-filter:blur(22px) saturate(195%);-webkit-backdrop-filter:blur(22px) saturate(195%);border:1px solid rgba(255,255,255,.96);box-shadow:inset 0 1px 0 #fff,0 10px 26px -4px rgba(15,23,42,.24);transition:transform .24s var(--ease),background .16s}
.rp-split-grip{display:flex;flex-direction:column;align-items:center;gap:2.5px;padding:3px 0;width:18px;cursor:col-resize}
.rp-split-grip i{display:block;width:3.5px;height:3.5px;border-radius:50%;background:rgba(100,116,139,.55);transition:background .15s}
.rp-splitter:hover .rp-split-grip i,.dual-wrap.is-resizing .rp-split-grip i{background:#2563eb}
.dual-wrap.view-left .rp-split-grip,.dual-wrap.view-right .rp-split-grip{display:none}
.rp-split-tip{position:absolute;top:calc(40% + 56px);left:50%;transform:translateX(-50%);padding:3px 8px;border-radius:999px;background:rgba(15,23,42,.86);color:#f8fafc;font-family:Consolas,"Cascadia Mono",monospace;font-size:10.5px;font-weight:700;white-space:nowrap;pointer-events:none;opacity:0;transition:opacity .12s;box-shadow:0 6px 18px rgba(15,23,42,.28);border:1px solid rgba(255,255,255,.22)}
.dual-wrap.is-resizing .rp-split-tip{opacity:1}
.dual-wrap.view-left .rp-split-pill{left:auto;right:6px;transform:translateY(-50%);background:var(--lg-dark);border-color:rgba(147,197,253,.55);padding:6px 4px}
.dual-wrap.view-right .rp-split-pill{left:6px;right:auto;transform:translateY(-50%);background:var(--lg-dark);border-color:rgba(147,197,253,.55);padding:6px 4px}
.rp-split-btn{width:22px;height:26px;border:none;border-radius:999px;background:rgba(226,232,240,.58);color:var(--navy);font-size:11px;font-weight:800;display:inline-flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;cursor:pointer;padding:0;transition:background .15s,color .15s,transform .15s}
.rp-split-btn:hover{background:linear-gradient(135deg,#2563eb,#0ea5e9);color:#fff;transform:scale(1.06)}
.rp-split-btn .sp-lbl{display:none;writing-mode:vertical-rl;font-size:11px;font-weight:700;letter-spacing:.08em}
.dual-wrap.view-left .rp-split-btn[data-dir="right"]{display:none}
.dual-wrap.view-right .rp-split-btn[data-dir="left"]{display:none}
.dual-wrap.view-left .rp-split-btn[data-dir="left"],.dual-wrap.view-right .rp-split-btn[data-dir="right"]{width:24px;height:auto;padding:7px 2px;background:transparent;color:#f8fafc}
.dual-wrap.view-left .rp-split-btn[data-dir="left"] .sp-lbl,.dual-wrap.view-right .rp-split-btn[data-dir="right"] .sp-lbl{display:inline}
.rp-pane-head{padding:5px 10px;background:rgba(255,255,255,.72);backdrop-filter:blur(20px) saturate(185%);-webkit-backdrop-filter:blur(20px) saturate(185%);border-bottom:1px solid rgba(148,163,184,.22);color:var(--navy);font-size:12.5px;font-weight:700;display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:nowrap;flex:none;min-height:36px}
.rp-pane-title{min-width:0;flex:1 1 auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--navy)}
.rp-pane-tools{display:inline-flex;align-items:center;gap:4px;flex:0 1 auto;min-width:0;overflow-x:auto;scrollbar-width:none}
.rp-pane-tools::-webkit-scrollbar{display:none}
.rp-global-tools{display:inline-flex;align-items:center;gap:4px;flex-shrink:0;padding-right:5px;margin-right:2px;border-right:1px solid rgba(148,163,184,.30)}
.rp-global-tools .seg{padding:2px;gap:2px}
.rp-global-tools .seg button{padding:2px 7px;font-size:11.5px}
.rp-zbtn{min-width:24px;height:24px;padding:0 7px;border:1px solid rgba(148,163,184,.34);background:rgba(255,255,255,.80);backdrop-filter:blur(10px);color:var(--text2);font-size:12px;font-weight:700;border-radius:999px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;transition:background .15s,color .15s,border-color .15s}
.rp-zbtn:hover{background:#2563eb;border-color:#2563eb;color:#fff}
.rp-zbtn.on{background:linear-gradient(135deg,#2563eb,#0ea5e9);border-color:rgba(147,197,253,.85);color:#fff;box-shadow:0 2px 8px rgba(37,99,235,.28)}
.rp-zval{min-width:42px;font-family:Consolas,"Cascadia Mono",monospace;font-size:11.5px}
.rp-zoom-btn{border:1px solid rgba(148,163,184,.34);background:rgba(255,255,255,.80);backdrop-filter:blur(10px);color:var(--text2);font-size:11.5px;font-weight:700;height:24px;padding:0 9px;border-radius:999px;cursor:pointer;transition:background .15s,color .15s,border-color .15s}
.rp-zoom-btn:hover{background:#2563eb;border-color:#2563eb;color:#fff}
.rp-sync-btn{border:1px solid rgba(148,163,184,.34);background:rgba(255,255,255,.80);backdrop-filter:blur(12px);color:var(--text2);height:24px;padding:0 8px;border-radius:999px;font-size:11.5px;font-weight:700;cursor:pointer;white-space:nowrap;display:inline-flex;align-items:center;gap:3px;transition:background .15s,color .15s,border-color .15s}
.rp-sync-btn:hover{background:#fff;border-color:rgba(59,130,246,.55);color:var(--blue)}
.rp-sync-btn.active{background:rgba(219,234,254,.92);border-color:rgba(59,130,246,.55);color:var(--blue)}
.rp-stage{position:relative;flex:1;min-height:0;display:flex;align-items:center;justify-content:center;overflow:hidden;padding:10px;cursor:grab;user-select:none;background:radial-gradient(circle at 26% 22%,rgba(255,255,255,.55),rgba(222,235,255,.28) 60%,rgba(208,224,250,.22) 100%);transition:box-shadow .15s}
.rp-stage.panning{cursor:grabbing}
.rp-cam{position:relative;display:inline-flex;align-items:center;justify-content:center;flex:none}
.rp-cam.is-anim{transition:transform .32s var(--ease)}
.rp-rot-box{position:relative;display:block;flex:none;line-height:0;transform-origin:center center}
.rp-rot-box.is-anim{transition:width .32s var(--ease),height .32s var(--ease)}
.rp-rot-box img{display:block;width:100%;height:100%;max-width:none;max-height:none;border-radius:6px;box-shadow:0 8px 28px rgba(15,23,42,.12);pointer-events:none;-webkit-user-drag:none;image-rendering:-webkit-optimize-contrast}
.rp-svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none;z-index:3}
.rp-jx-svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none;z-index:2}
.rp-jx-elem{pointer-events:all;cursor:pointer;transition:opacity .15s ease}
.rp-jx-svg.has-sel .rp-jx-elem:not(.is-act):not(:hover){opacity:.48}
.rp-jx-elem .rp-jx-halo-hov,.rp-jx-elem .rp-jx-halo-sel{opacity:0;pointer-events:none;transition:opacity .14s ease}
.rp-jx-elem .rp-jx-lbl{transition:opacity .14s ease}
.rp-jx-elem:not(.is-act):not(:hover) .rp-jx-lbl{opacity:0;pointer-events:none}
.rp-jx-elem:hover:not(.is-act) .rp-jx-halo-hov{opacity:1}
.rp-jx-elem.is-act .rp-jx-halo-sel{opacity:1}
@keyframes rpJxPulse{0%,100%{stroke-opacity:.52}50%{stroke-opacity:.20}}
.rp-jx-elem.is-act .rp-jx-pulse{animation:rpJxPulse 1.5s ease-in-out infinite}
.rp-pin-dot{position:absolute;transform-origin:center center;width:21px;height:21px;border-radius:50%;border:1.8px solid #fff;color:#fff;font-size:11px;font-weight:800;font-family:Consolas,"Cascadia Mono",monospace;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0;z-index:4;box-shadow:0 2px 6px rgba(15,23,42,.38);transition:width .12s,height .12s,box-shadow .12s,opacity .12s}
.rp-pin-dot:hover{z-index:7;opacity:1!important;box-shadow:0 0 0 5px rgba(37,99,235,.28),0 3px 10px rgba(15,23,42,.45)}
.rp-pin-dot.is-act{width:27px;height:27px;font-size:12.5px;z-index:9;opacity:1!important;box-shadow:0 0 0 6px rgba(37,99,235,.34),0 4px 14px rgba(15,23,42,.5)}
.rp-shot-seg{margin-left:0;flex:none}
.rp-shot-seg button{padding:2px 7px;font-size:11px;font-weight:700;white-space:nowrap}
.rp-pip-dock{position:absolute;right:12px;bottom:12px;z-index:18;display:flex;align-items:flex-end;gap:8px;pointer-events:auto}
.rp-pip-card{position:relative;display:flex;flex-direction:column;width:136px;padding:4px;border-radius:10px;background:rgba(15,23,42,.86);border:1.5px solid rgba(148,163,184,.48);box-shadow:0 10px 24px rgba(2,6,23,.48);cursor:pointer;transition:transform .16s,border-color .16s,box-shadow .16s;backdrop-filter:blur(10px);color:#f8fafc;text-align:left}
.rp-pip-card:hover{transform:translateY(-2px);border-color:#38bdf8;box-shadow:0 14px 28px rgba(14,165,233,.32)}
.rp-pip-card img{width:100%;height:84px;object-fit:cover;border-radius:6px;background:#0b1220;display:block}
.rp-pip-cap{display:flex;align-items:center;justify-content:space-between;gap:4px;padding:4px 3px 1px;font-size:11px;font-weight:700;color:#e2e8f0;white-space:nowrap}
.rp-pip-cap em{font-style:normal;color:#38bdf8;font-size:10px}
.rp-pip-back{display:inline-flex;align-items:center;gap:6px;padding:7px 13px;border-radius:999px;background:rgba(15,23,42,.88);border:1.5px solid rgba(56,189,248,.65);color:#f8fafc;font-size:12px;font-weight:800;cursor:pointer;box-shadow:0 8px 20px rgba(2,6,23,.40);backdrop-filter:blur(10px);transition:background .15s,transform .15s}
.rp-pip-back:hover{background:#2563eb;border-color:#93c5fd;transform:translateY(-1px)}
@keyframes rpJumpPing{0%{box-shadow:0 0 0 4px rgba(37,99,235,.65),0 0 0 0 rgba(56,189,248,.85)}65%{box-shadow:0 0 0 12px rgba(37,99,235,.18),0 0 0 24px rgba(56,189,248,0)}100%{box-shadow:0 0 0 6px rgba(37,99,235,.34),0 4px 14px rgba(15,23,42,.5)}}
.rp-pin-dot.is-jump-ping{animation:rpJumpPing .78s cubic-bezier(.16,1,.3,1)}

/* 顶部右侧液态玻璃尺寸清单下拉触发按钮 + 下拉浮层 */
.dim-dd-btn{display:inline-flex;align-items:center;gap:5px;height:24px;padding:0 8px 0 9px;border-radius:999px;background:var(--lg-dark);backdrop-filter:blur(20px) saturate(190%);-webkit-backdrop-filter:blur(20px) saturate(190%);border:1px solid rgba(255,255,255,.26);color:#f8fafc;font-size:11.5px;font-weight:700;cursor:pointer;white-space:nowrap;box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 3px 10px rgba(15,23,42,.20);transition:border-color .16s,filter .16s}
.dim-dd-btn:hover,.dim-dd-btn.is-open{border-color:rgba(147,197,253,.78);filter:brightness(1.06)}
.dim-dd-btn .dd-dot{width:6.5px;height:6.5px;border-radius:50%;background:#10b981;box-shadow:0 0 6px #10b981;flex:none}
.dim-dd-btn .dd-dot.is-warn{background:#f59e0b;box-shadow:0 0 6px #f59e0b}
.dim-dd-btn .dd-dot.is-ng{background:#ef4444;box-shadow:0 0 6px #ef4444}
.dim-dd-btn .dd-lbl{max-width:108px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dim-dd-btn .dd-cnt{font-family:Consolas,monospace;font-size:11px;font-weight:800;padding:0.5px 5.5px;border-radius:999px;background:linear-gradient(135deg,#2563eb,#0ea5e9);color:#fff}
.dim-dd-btn .dd-chev{font-size:10.5px;opacity:.85;transition:transform .2s ease}
.dim-dd-btn.is-open .dd-chev{transform:rotate(180deg)}
.dim-drawer{position:absolute;top:46px;right:14px;width:356px;max-width:calc(100% - 20px);max-height:min(62vh,460px);z-index:38;pointer-events:none;transform:translateY(-10px) scale(.98);transform-origin:top right;opacity:0;transition:transform .24s var(--ease),opacity .2s ease}
.dim-drawer.is-open,.dim-drawer.is-pinned{transform:translateY(0) scale(1);opacity:1;pointer-events:auto}
.dim-panel-box{width:100%;max-height:min(62vh,460px);border-radius:18px;background:var(--lg-strong);backdrop-filter:blur(28px) saturate(190%);-webkit-backdrop-filter:blur(28px) saturate(190%);border:1px solid rgba(255,255,255,.86);box-shadow:inset 0 1px 0 rgba(255,255,255,.95),0 22px 48px -12px rgba(15,23,42,.34);padding:10px;display:flex;flex-direction:column;min-width:0}
.dim-panel-head{display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px;flex:none}
.dim-panel-title{font-size:14px;font-weight:800;color:var(--text)}
.dim-panel-head .seg button{padding:3.5px 8px;font-size:12px}
.dim-list{flex:1;min-height:0;display:flex;flex-direction:column;gap:5px;overflow-y:auto;padding-right:2px}
.dim-row{border:1px solid rgba(255,255,255,.82);border-left:4px solid transparent;border-radius:11px;padding:8px 10px;cursor:pointer;background:rgba(255,255,255,.74);min-width:0;transition:border-color .14s,background .14s,transform .12s;box-shadow:0 2px 6px rgba(15,23,42,.04)}
.dim-row:hover{background:rgba(255,255,255,.96);transform:translateX(-2px)}
.dim-row.is-warn{border-left-color:#d97706;background:rgba(255,251,235,.86)}
.dim-row.is-ng{border-left-color:#dc2626;background:rgba(254,242,242,.88)}
.dim-row.active{background:linear-gradient(135deg,rgba(15,23,42,.92),rgba(30,41,59,.88));border-color:rgba(147,197,253,.45);border-left-color:#38bdf8;color:#fff;box-shadow:0 8px 18px -6px rgba(15,23,42,.44)}
.dim-row.active.is-warn{border-left-color:#f59e0b}.dim-row.active.is-ng{border-left-color:#ef4444}
.dim-top{display:flex;justify-content:space-between;align-items:center;gap:6px}
.dim-name-grp{display:flex;align-items:center;gap:6px;font-weight:700;font-size:13.5px;flex:1;min-width:0;overflow:hidden}
.dim-name-txt{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dim-num{display:inline-grid;place-items:center;width:23px;height:23px;border-radius:7px;background:rgba(226,232,240,.85);color:var(--navy);font-size:12px;font-weight:800;flex-shrink:0}
.dim-row.active .dim-num{background:linear-gradient(135deg,#2563eb,#0ea5e9);color:#fff}
.dim-row.is-warn:not(.active) .dim-num{background:#fef3c7;color:#b45309}
.dim-row.is-ng:not(.active) .dim-num{background:#fee2e2;color:#dc2626}
.face-tag{font-size:11.5px;font-weight:700;padding:1.5px 6px;border-radius:6px;background:rgba(241,245,249,.86);color:#475569;flex-shrink:0}
.dim-row.active .face-tag{background:rgba(255,255,255,.16);color:#e2e8f0}
.dim-val{font-size:13.5px;font-weight:800;color:var(--text)}
.dim-row.is-warn .dim-val{color:#b45309}.dim-row.is-ng .dim-val{color:#dc2626}
.dim-row.active .dim-val{color:#93c5fd}
.dim-row.active.is-warn .dim-val{color:#fcd34d}.dim-row.active.is-ng .dim-val{color:#fca5a5}
.dim-ok-quiet{font-size:11.5px;font-weight:700;padding:1.5px 7px;border-radius:999px;background:rgba(241,245,249,.85);color:#475569}
.dim-row.active .dim-ok-quiet{background:rgba(16,185,129,.22);color:#6ee7b7}

/* 底部超薄三栏液态玻璃 SPC 条（去掉顶部一整条，所有控件左置到折线图左侧，总高仅 ~148px） */
.spc-edge-dock{position:absolute;left:50%;bottom:8px;transform:translateX(-50%);z-index:31;display:inline-flex;align-items:center;gap:8px;padding:6px 14px;border-radius:999px;background:var(--lg-dark);backdrop-filter:blur(24px) saturate(190%);-webkit-backdrop-filter:blur(24px) saturate(190%);border:1px solid rgba(255,255,255,.28);color:#f8fafc;font-size:12.5px;font-weight:700;cursor:pointer;white-space:nowrap;max-width:calc(100% - 28px);box-shadow:var(--lg-dark-sh);transition:opacity .22s ease,transform .24s var(--ease)}
.spc-edge-dock:hover{transform:translateX(-50%) translateY(-2px);border-color:rgba(147,197,253,.72)}
.spc-edge-dock .dk-dot{width:7.5px;height:7.5px;border-radius:50%;background:#10b981;box-shadow:0 0 8px #10b981;flex:none}
.spc-edge-dock .dk-dot.is-warn{background:#f59e0b;box-shadow:0 0 8px #f59e0b}
.spc-edge-dock .dk-dot.is-ng{background:#ef4444;box-shadow:0 0 8px #ef4444}
.spc-edge-dock .dk-hint{font-size:11.5px;color:#93c5fd;font-weight:600;padding-left:6px;border-left:1px solid rgba(255,255,255,.20)}
.spc-drawer{position:absolute;left:10px;right:10px;bottom:8px;z-index:34;pointer-events:none;transform:translateY(calc(100% + 22px));opacity:0;transition:transform .28s var(--ease),opacity .22s ease}
.spc-drawer.is-open,.spc-drawer.is-pinned{transform:translateY(0);opacity:1;pointer-events:auto}
.spc-drawer.is-open ~ .spc-edge-dock,.spc-drawer.is-pinned ~ .spc-edge-dock{opacity:0;pointer-events:none;transform:translateX(-50%) translateY(14px)}
.spc-sheet{max-height:min(26vh,182px);overflow:hidden;border-radius:16px;background:var(--lg-strong);backdrop-filter:blur(28px) saturate(190%);-webkit-backdrop-filter:blur(28px) saturate(190%);border:1px solid rgba(255,255,255,.88);box-shadow:inset 0 1px 0 rgba(255,255,255,.96),0 -6px 32px -8px rgba(15,23,42,.26);padding:7px 9px}
.spc-grid{display:grid;grid-template-columns:clamp(196px,17%,228px) minmax(0,1fr) clamp(304px,28%,360px);gap:8px;align-items:stretch}
.spc-ctrl-col{display:flex;flex-direction:column;justify-content:space-between;gap:5px;padding:7px 9px;border-radius:12px;background:rgba(255,255,255,.76);border:1px solid rgba(255,255,255,.94);min-width:0;box-shadow:inset 0 1px 0 #fff,0 2px 6px rgba(15,23,42,.04)}
.spc-ctrl-top{display:flex;align-items:center;justify-content:space-between;gap:6px;min-width:0}
.spc-title{font-size:14px;font-weight:800;color:var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.spc-spec-chip{font-size:11.5px;font-weight:700;padding:2px 7px;border-radius:8px;background:rgba(241,245,249,.92);border:1px solid rgba(148,163,184,.24);color:var(--text2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.spc-ctrl-col .seg{width:100%;padding:2px;gap:2px}
.spc-ctrl-col .seg button{flex:1;padding:3px 6px;font-size:11.5px;text-align:center}
.spc-ctrl-acts{display:flex;align-items:center;gap:5px}
.spc-ctrl-acts .glass-pin-btn{flex:1;height:24px;font-size:11.5px;padding:0 6px}
.spc-svg-wrap{background:rgba(255,255,255,.92);border:1px solid rgba(255,255,255,.96);border-radius:12px;padding:3px 6px 2px;position:relative;display:flex;flex-direction:column;justify-content:center;min-width:0;box-shadow:inset 0 1px 0 #fff,0 2px 6px rgba(15,23,42,.04)}
.spc-svg{width:100%;height:auto;max-height:132px;display:block;cursor:crosshair}
.spc-metrics{display:flex;flex-direction:column;justify-content:space-between;gap:5px;min-width:0}
.spc-metrics.two{justify-content:center;gap:6px}
.hero-card{background:rgba(255,255,255,.82);backdrop-filter:blur(16px);border:1px solid rgba(255,255,255,.92);border-radius:10px;padding:5px 10px;min-width:0;min-height:39px;flex:1;display:flex;flex-direction:row;align-items:center;justify-content:space-between;gap:8px;box-shadow:inset 0 1px 0 rgba(255,255,255,.94),0 2px 6px rgba(15,23,42,.04)}
.hero-card.primary{background:linear-gradient(135deg,rgba(15,23,42,.90) 0%,rgba(30,41,59,.84) 100%);border-color:rgba(147,197,253,.35);color:#fff}
.hero-card.primary.is-warn{background:linear-gradient(135deg,rgba(69,26,3,.90) 0%,rgba(120,53,15,.84) 100%);border-color:rgba(252,211,77,.4)}
.hero-card.primary.is-ng{background:linear-gradient(135deg,rgba(69,10,10,.90) 0%,rgba(127,29,29,.84) 100%);border-color:rgba(252,165,165,.4)}
.hero-lbl{font-size:12px;font-weight:700;color:var(--muted);white-space:nowrap;flex-shrink:0}
.hero-card.primary .hero-lbl{color:#e2e8f0}
.hero-card.primary.is-warn .hero-lbl{color:#fde68a}.hero-card.primary.is-ng .hero-lbl{color:#fecaca}
.hero-val{font-size:clamp(15.5px,1.2vw,18px);font-weight:800;line-height:1.1;letter-spacing:-.02em;white-space:nowrap;margin-left:auto}
.hero-val small{font-size:11.5px;font-weight:700;opacity:.85}
.hero-val.range-val{font-size:clamp(12.5px,1vw,14px);color:var(--text)}
.hero-pill{font-size:11.5px;font-weight:700;padding:1.5px 7px;border-radius:999px;white-space:nowrap;flex-shrink:0}
.hero-pill.good{background:rgba(16,185,129,.22);color:#6ee7b7}
.hero-pill.warn{background:rgba(245,158,11,.25);color:#fde68a}
.hero-pill.bad{background:rgba(239,68,68,.28);color:#fecaca}
.hero-pill.soft{background:rgba(241,245,249,.88);color:var(--text2)}
.hero-pill.soft-ng{background:var(--ng-s);color:var(--ng)}
.spc-note{margin-top:4px;padding:4px 9px;border-radius:8px;background:rgba(255,251,235,.90);border:1px solid rgba(252,211,77,.65);color:#92400e;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

/* 第 2 页：极简视觉聚焦数据总表（单条结论看板 + 6 列清爽主表 + 点击行展开工程详情 + 静默合格/高亮异常） */
.p2-hero{display:grid;grid-template-columns:minmax(185px,.95fr) minmax(0,1.65fr) minmax(205px,1fr);align-items:center;gap:18px;margin-top:6px;padding:14px 18px;border-radius:16px;background:rgba(255,255,255,.84);backdrop-filter:blur(18px);border:1px solid rgba(255,255,255,.96);box-shadow:inset 0 1px 0 #fff,0 6px 20px -10px rgba(15,23,42,.10)}
.p2-hero-rate{display:flex;flex-direction:column;gap:7px;min-width:0;padding-right:16px;border-right:1px solid rgba(148,163,184,.22)}
.p2-hero-rate-row{display:flex;align-items:baseline;gap:9px;flex-wrap:wrap}
.p2-rate-val{font-size:28px;font-weight:900;line-height:1;letter-spacing:-.03em;color:var(--ok)}
.p2-rate-val.is-warn{color:var(--warn)}.p2-rate-val.is-ng{color:var(--ng)}
.p2-rate-cnt{font-size:13.5px;font-weight:700;color:var(--text2);white-space:nowrap}
.p2-rate-bar{display:flex;height:6px;border-radius:99px;overflow:hidden;background:rgba(203,213,225,.52);gap:1.5px}
.p2-rate-seg{height:100%;transition:width .35s var(--ease)}
.p2-rate-seg.s-ok{background:#10b981}
.p2-rate-seg.s-warn{background:#f59e0b}
.p2-rate-seg.s-ng{background:#ef4444}
.p2-rate-seg.s-oth{background:#94a3b8}

.p2-hero-focus{display:flex;flex-direction:column;gap:6px;min-width:0}
.p2-focus-title{font-size:13px;font-weight:800;color:var(--ok);display:flex;align-items:center;gap:6px}
.p2-focus-title.is-warn{color:var(--warn)}.p2-focus-title.is-ng{color:var(--ng)}
.p2-focus-chips{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.p2-alert-chip{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;border:1px solid rgba(245,158,11,.38);background:rgba(255,251,235,.95);color:#92400e;font-size:12.5px;font-weight:700;cursor:pointer;transition:background .15s,border-color .15s,transform .15s}
.p2-alert-chip:hover{background:#fef3c7;border-color:#d97706;transform:translateY(-1px)}
.p2-alert-chip.is-ng{border-color:rgba(239,68,68,.38);background:rgba(254,242,242,.95);color:#b91c1c}
.p2-alert-chip.is-ng:hover{background:#fee2e2;border-color:#dc2626}
.p2-alert-chip.is-ok{border-color:rgba(16,185,129,.28);background:rgba(236,253,245,.90);color:#047857}
.p2-alert-chip.is-ok:hover{background:#d1fae5}
.p2-alert-more{font-size:12px;font-weight:700;color:var(--blue);border:none;background:transparent;cursor:pointer;padding:2px 4px}
.p2-alert-more:hover{text-decoration:underline}

.p2-hero-cap{display:flex;flex-direction:column;align-items:flex-end;gap:4px;min-width:0;padding-left:16px;border-left:1px solid rgba(148,163,184,.22);text-align:right}
.p2-cap-lbl{font-size:12px;font-weight:700;color:var(--muted);white-space:nowrap}
.p2-cap-val{font-size:17.5px;font-weight:900;color:var(--navy);letter-spacing:-.02em;white-space:nowrap}
.p2-cap-val small{font-size:12px;font-weight:700;color:var(--muted);margin-left:2px}

.p2-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:10px;padding:0 2px}
.p2-bar-l,.p2-bar-r{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
.p2-seg-lite{display:inline-flex;background:rgba(226,232,240,.58);padding:2.5px;border-radius:999px;gap:2px}
.p2-seg-lite button{border:none;background:transparent;padding:4px 11px;border-radius:999px;font-size:12.5px;font-weight:700;color:#475569;cursor:pointer;white-space:nowrap;transition:background .14s,color .14s}
.p2-seg-lite button.active{background:#fff;color:var(--navy);box-shadow:0 1px 5px rgba(15,23,42,.10)}
.p2-seg-lite button.is-alert-btn.active{color:var(--warn)}
.p2-search{position:relative;display:inline-flex;align-items:center;width:186px;max-width:100%}
.p2-search-ico{position:absolute;left:10px;font-size:12px;color:var(--muted);pointer-events:none;opacity:.75}
.p2-search input{width:100%;height:30px;padding:0 24px 0 28px;border-radius:999px;border:1px solid rgba(148,163,184,.32);background:rgba(255,255,255,.82);color:var(--navy);font-size:12.5px;outline:none;transition:border-color .15s,background .15s,box-shadow .15s}
.p2-search input:focus{border-color:#2563eb;background:#fff;box-shadow:0 0 0 3px rgba(37,99,235,.12)}
.p2-search-clr{position:absolute;right:5px;width:18px;height:18px;border:none;border-radius:50%;background:rgba(148,163,184,.24);color:var(--text2);font-size:11px;cursor:pointer;display:none;place-items:center;padding:0}
.p2-search.has-val .p2-search-clr{display:inline-grid}
.p2-hm-legend{display:inline-flex;align-items:center;gap:7px;flex-wrap:wrap;font-size:12px;font-weight:700;color:var(--text2)}
.hm-lg{display:inline-flex;align-items:center;gap:4px;padding:2.5px 9px;border-radius:999px;font-size:11.5px}
.hm-lg.is-near{background:rgba(245,158,11,.14);color:#b45309;border:1px solid rgba(245,158,11,.30)}
.hm-lg.is-oot{background:rgba(239,68,68,.14);color:#dc2626;border:1px solid rgba(239,68,68,.30)}

.ind-tbl-wrap{overflow:auto;max-height:calc(100vh - 252px);min-height:260px;border:1px solid rgba(148,163,184,.26);border-radius:16px;background:rgba(255,255,255,.95);box-shadow:inset 0 1px 0 #fff,0 6px 22px -12px rgba(15,23,42,.10)}
.ind-tbl{width:100%;border-collapse:separate;border-spacing:0;font-size:13.5px;white-space:nowrap}
.ind-tbl th{position:sticky;top:0;z-index:4;background:#f4f7fc;color:#475569;font-weight:700;font-size:12px;letter-spacing:.02em;padding:11px 14px;border-bottom:1.5px solid rgba(148,163,184,.30);text-align:right}
.ind-tbl th:first-child,.ind-tbl th.col-l{text-align:left}
.ind-tbl th.col-c{text-align:center}
.ind-tbl th.th-sort{cursor:pointer;user-select:none;transition:color .14s,background .14s}
.ind-tbl th.th-sort:hover{background:#eaf1fc;color:var(--blue)}
.ind-tbl th.th-sort.is-on{color:var(--blue)}
.ind-tbl td{padding:12px 14px;border-bottom:1px solid rgba(148,163,184,.16);text-align:right;color:var(--text);vertical-align:middle}
.ind-tbl td:first-child,.ind-tbl td.col-l{text-align:left}
.ind-tbl td.col-c{text-align:center}
.ind-tbl tbody tr.p2-row{cursor:pointer;transition:background .12s ease}
.ind-tbl tbody tr.p2-row:hover{background:rgba(239,246,255,.72)}
.ind-tbl tbody tr.p2-row.is-warn{background:rgba(255,251,235,.86)}
.ind-tbl tbody tr.p2-row.is-warn td:first-child{box-shadow:inset 3.5px 0 0 #f59e0b}
.ind-tbl tbody tr.p2-row.is-ng{background:rgba(254,242,242,.88)}
.ind-tbl tbody tr.p2-row.is-ng td:first-child{box-shadow:inset 3.5px 0 0 #ef4444}
.ind-tbl tbody tr.p2-row.is-open{background:rgba(239,246,255,.88)}
.ind-tbl tbody tr.p2-row.is-open td{border-bottom-color:transparent}
.ind-tbl tbody tr.p2-row.is-open td:first-child{box-shadow:inset 3.5px 0 0 #2563eb}
.ind-tbl tbody tr.p2-row.is-sel{background:rgba(219,234,254,.68)!important}
.ind-tbl tbody tr.p2-row.is-flash{animation:p2RowFlash 1.4s ease}
@keyframes p2RowFlash{0%,100%{background:rgba(219,234,254,.18)}30%,60%{background:rgba(59,130,246,.22)}}

/* 表格主视觉层级：大实测值 + 清晰名称 + 柔和标称 + 静默合格/高亮异常 */
.p2-name-cell{display:inline-flex;align-items:center;gap:9px;min-width:0}
.p2-num-quiet{font-size:12.5px;font-weight:700;color:#94a3b8;min-width:20px;text-align:center}
.p2-row.is-warn .p2-num-quiet{color:#d97706}
.p2-row.is-ng .p2-num-quiet{color:#dc2626}
.p2-name-txt{font-size:14px;font-weight:800;color:var(--navy)}
.p2-loc-ico{display:inline-grid;place-items:center;width:24px;height:24px;border-radius:7px;border:none;background:transparent;color:#94a3b8;font-size:13px;cursor:pointer;transition:background .14s,color .14s;flex:none}
.p2-row:hover .p2-loc-ico,.p2-loc-ico:hover{background:rgba(37,99,235,.12);color:var(--blue)}
.p2-loc-ico:hover{background:#2563eb;color:#fff}
.p2-nom-cell{font-size:13px;font-weight:600;color:#64748b}
.p2-nom-cell .p2-tol-tag{margin-left:5px;color:#94a3b8;font-weight:600}
.p2-hero-num{font-size:15.5px;font-weight:800;color:var(--navy);letter-spacing:-.015em}
.p2-hero-num.is-warn{color:#b45309}
.p2-hero-num.is-ng{color:#dc2626}
.p2-r-cell{display:inline-flex;align-items:center;justify-content:flex-end;gap:8px}
.p2-r-val{font-size:13.5px;font-weight:700;color:var(--text2)}
.p2-r-pct{font-size:12px;font-weight:700;color:#64748b;min-width:34px;text-align:right}
.p2-r-pct.is-warn{color:#b45309}.p2-r-pct.is-ng{color:#dc2626}
.p2-ok-quiet{display:inline-flex;align-items:center;gap:4px;font-size:13px;font-weight:700;color:#059669}
.p2-status-wrap{display:inline-flex;align-items:center;justify-content:center;gap:7px}
.p2-chev{font-size:11px;color:#94a3b8;transition:transform .18s ease,color .14s}
.p2-row:hover .p2-chev{color:var(--blue)}
.p2-row.is-open .p2-chev{transform:rotate(180deg);color:var(--blue)}

/* 公差带落点图（清爽极简版：无下方小字干扰） */
.p2-gauge-cell{min-width:196px;padding-left:10px!important;padding-right:10px!important}
.p2-gauge-svg{width:178px;height:24px;display:block;margin:0 auto;overflow:visible}
.tg-bg-oot{fill:rgba(239,68,68,.10)}.tg-bg-warn{fill:rgba(245,158,11,.13)}.tg-bg-safe{fill:rgba(16,185,129,.13)}
.tg-lim{stroke:#cbd5e1;stroke-width:1.4}.tg-lim.is-hit{stroke:#dc2626;stroke-width:2}
.tg-nom{stroke:#94a3b8;stroke-width:1.1;stroke-dasharray:2 2}
.tg-rng{fill:#3b82f6;opacity:.70}.tg-rng.is-warn{fill:#d97706;opacity:.88}.tg-rng.is-ng{fill:#dc2626;opacity:.92}
.tg-dot{fill:#059669;stroke:#fff;stroke-width:1.7}.tg-dot.is-warn{fill:#d97706}.tg-dot.is-ng{fill:#dc2626}
.tg-arr{fill:#dc2626}

/* 点击任意行按需展开的工程详情面板（大字号清晰展示 Min/Max/6σ/偏差 + 宽幅 SPC 微图 + 操作） */
.ind-tbl tbody tr.p2-det-row td{padding:0;border-bottom:1.5px solid rgba(37,99,235,.22);background:linear-gradient(180deg,rgba(239,246,255,.55),rgba(248,250,252,.94));text-align:left}
.p2-det-box{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:12px 18px 14px 44px;flex-wrap:wrap;animation:p2DetIn .16s var(--ease)}
@keyframes p2DetIn{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}
.p2-det-grid{display:flex;align-items:center;gap:22px;flex-wrap:wrap}
.p2-det-kv{display:flex;flex-direction:column;gap:2px}
.p2-det-kv span{font-size:11.5px;font-weight:600;color:var(--muted)}
.p2-det-kv strong{font-size:13.5px;font-weight:800;color:var(--navy)}
.p2-det-kv strong.is-oot{color:#dc2626}
.p2-det-kv strong.is-warn{color:#b45309}
.p2-det-r{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.p2-det-spark{display:inline-flex;align-items:center;padding:5px 8px;border-radius:10px;border:1px solid rgba(148,163,184,.28);background:#fff;cursor:pointer;transition:border-color .15s,box-shadow .15s}
.p2-det-spark:hover{border-color:#2563eb;box-shadow:0 4px 12px -4px rgba(37,99,235,.25)}
.p2-spark-svg{width:176px;height:40px;display:block}
.sp-band{fill:rgba(16,185,129,.13)}.sp-lim{stroke:rgba(16,185,129,.42);stroke-width:.9}.sp-nom{stroke:rgba(100,116,139,.45);stroke-width:.9;stroke-dasharray:2 2}
.sp-line{fill:none;stroke:#2563eb;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.sp-line.is-warn{stroke:#d97706}.sp-line.is-ng{stroke:#dc2626}
.sp-pt-oot{fill:#dc2626;stroke:#fff;stroke-width:1}
.p2-det-acts{display:inline-flex;align-items:center;gap:8px}
.p2-det-btn{height:32px;padding:0 13px;border-radius:999px;border:1px solid rgba(148,163,184,.36);background:#fff;color:var(--navy);font-size:12.5px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:5px;transition:border-color .14s,color .14s,background .14s}
.p2-det-btn:hover{border-color:#2563eb;color:var(--blue);background:#eff6ff}
.p2-det-btn.primary{border:none;background:linear-gradient(135deg,#2563eb,#0ea5e9);color:#fff;box-shadow:0 4px 12px -2px rgba(37,99,235,.32)}
.p2-det-btn.primary:hover{filter:brightness(1.07);color:#fff}

/* 原始 N 次明细矩阵：清爽白底 + 仅高亮近限预警与超差 ↑↓ + 吸顶参考带与统计底栏 */
.ind-tbl.raw-mode{font-size:12.5px}
.ind-tbl.raw-mode th,.ind-tbl.raw-mode td{padding:7.5px 9px;border-right:1px solid rgba(148,163,184,.14)}
.ind-tbl.raw-mode th:first-child,.ind-tbl.raw-mode td:first-child{position:sticky;left:0;z-index:3;background:#f8fafc;font-weight:700;border-right:1px solid rgba(148,163,184,.34);text-align:center}
.ind-tbl.raw-mode thead tr.p2-raw-head th{top:0;z-index:5;background:#f1f5fb}
.ind-tbl.raw-mode thead tr.p2-raw-head th:first-child{z-index:7;background:#eaf1fb;color:var(--navy)}
.ind-tbl.raw-mode thead tr.p2-ref-row th{top:34px;z-index:4;padding:5px 9px;background:#f8fafc;color:var(--text2);font-weight:600;font-size:11px;border-bottom:2px solid rgba(148,163,184,.38);line-height:1.25}
.ind-tbl.raw-mode thead tr.p2-ref-row th:first-child{z-index:6;background:#f1f5f9;color:var(--muted);font-weight:700}
.ind-tbl.raw-mode thead tr.p2-ref-row small{display:block;font-size:10.5px;color:#94a3b8;font-weight:500}
.ind-tbl.raw-mode tbody tr{cursor:pointer}
.ind-tbl.raw-mode tbody tr:nth-child(even){background:#fafcff}
.ind-tbl.raw-mode tr.active-trial td{background:rgba(219,234,254,.58)!important;font-weight:700}
.ind-tbl.raw-mode tr.active-trial td:first-child{background:#dbeafe!important;color:var(--blue)!important;box-shadow:inset 3.5px 0 0 #2563eb}
.ind-tbl td.near-oot{background:rgba(254,243,199,.72)!important;color:#92400e;font-weight:700}
.ind-tbl td.oot{background:rgba(254,226,226,.94)!important;color:#dc2626!important;font-weight:800}
.oot-arr{display:inline-block;margin-left:2px;font-size:10.5px;font-weight:900;vertical-align:1px}
.ind-tbl.raw-mode tfoot tr.p2-raw-foot td{position:sticky;bottom:0;z-index:4;background:#eef4fc;border-top:2px solid rgba(37,99,235,.38);border-bottom:none;padding:8px 12px;font-size:12px;line-height:1.35;color:var(--navy);font-weight:700;box-shadow:0 -3px 10px -4px rgba(15,23,42,.12)}
.ind-tbl.raw-mode tfoot tr.p2-raw-foot td:first-child{z-index:6;background:#e4eefb}
.p2-raw-foot small{display:block;font-size:11px;color:var(--muted);font-weight:600}
.p2-raw-foot .rf-oot{color:#dc2626;font-weight:800}

.tbl-th-loc{border:none;background:transparent;color:var(--navy);font-weight:800;cursor:pointer;padding:0;display:inline-flex;align-items:center;gap:4px;font-size:12.5px}
.tbl-th-loc:hover{color:var(--blue);text-decoration:underline}
.tol-bar{display:inline-flex;align-items:center;gap:6px;justify-content:flex-end}
.tol-track{width:52px;height:6px;border-radius:99px;background:rgba(203,213,225,.60);overflow:hidden;display:inline-block;flex:none}
.tol-fill{display:block;height:100%;border-radius:99px;background:#10b981}
.tol-fill.is-warn{background:#f59e0b}.tol-fill.is-ng{background:#ef4444}
/* 点击名称弹出的检测位置液态玻璃悬浮预览卡 */
.tlp-metrics{display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:7px 11px;margin-bottom:9px;border-radius:10px;background:rgba(241,245,249,.78);border:1px solid rgba(148,163,184,.22);font-size:12px;color:var(--text2)}
.tlp-metrics b{color:var(--navy);font-weight:800}
.tbl-loc-pop{position:fixed;z-index:80;width:576px;max-width:calc(100vw - 24px);border-radius:18px;background:rgba(255,255,255,.92);backdrop-filter:blur(28px) saturate(195%);-webkit-backdrop-filter:blur(28px) saturate(195%);border:1px solid rgba(255,255,255,.96);box-shadow:inset 0 1px 0 #fff,0 24px 60px -12px rgba(15,23,42,.38);padding:11px 12px;display:none;color:var(--text)}
.tbl-loc-pop.on{display:block;animation:locPopIn .18s var(--ease)}
@keyframes locPopIn{from{opacity:0;transform:translateY(6px) scale(.97)}to{opacity:1;transform:none}}
.tlp-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:9px;flex-wrap:wrap}
.tlp-title{display:flex;align-items:center;gap:7px;font-size:14px;font-weight:800;min-width:0}
.tlp-acts{display:inline-flex;align-items:center;gap:6px;flex-shrink:0}
.tlp-jump{border:none;border-radius:999px;padding:4px 11px;background:linear-gradient(135deg,#2563eb,#0ea5e9);color:#fff;font-size:12px;font-weight:700;cursor:pointer;box-shadow:0 4px 12px rgba(37,99,235,.30)}
.tlp-jump:hover{filter:brightness(1.08)}
.tlp-close{width:24px;height:24px;border-radius:999px;border:none;background:rgba(148,163,184,.18);color:var(--muted);font-weight:700;cursor:pointer;display:inline-grid;place-items:center}
.tlp-close:hover{background:rgba(148,163,184,.34);color:var(--text)}
.tlp-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
.tlp-pane{border-radius:12px;border:1px solid rgba(148,163,184,.28);background:radial-gradient(circle at 30% 25%,rgba(255,255,255,.8),rgba(226,238,255,.45));overflow:hidden;display:flex;flex-direction:column}
.tlp-cap{padding:5px 9px;font-size:11.5px;font-weight:700;color:var(--text2);background:rgba(255,255,255,.78);border-bottom:1px solid rgba(148,163,184,.20);display:flex;justify-content:space-between;align-items:center}
.tlp-cvs{width:100%;height:186px;display:block}
.tlp-empty{height:186px;display:grid;place-items:center;font-size:12.5px;color:var(--muted)}

/* 第 3 页：科技官网旗舰级极简展厅（纯白满屏首屏海报 → 关键数字 → 360° 单机 3D → 极简规格） */
#slide-2{padding:0;background:#ffffff}
#slide-2 .p3-shell{width:100%;min-height:100%;background:#ffffff;color:#0f172a}
.p3-nav{position:sticky;top:0;z-index:20;height:54px;padding:0 clamp(20px,4vw,56px);background:rgba(255,255,255,.88);backdrop-filter:blur(20px) saturate(160%);-webkit-backdrop-filter:blur(20px) saturate(160%);border-bottom:1px solid rgba(15,23,42,.06);display:flex;align-items:center;justify-content:space-between;gap:16px}
.p3-nav-brand{display:inline-flex;align-items:baseline;gap:8px;white-space:nowrap;user-select:none}
.p3-nav-brand strong{font-size:16px;font-weight:900;letter-spacing:.04em;color:#0f172a}
.p3-nav-brand span{font-size:11px;font-weight:600;letter-spacing:.12em;color:#94a3b8}
.p3-nav-tabs{display:inline-flex;align-items:center;gap:clamp(14px,2.2vw,30px);background:transparent;border:none;padding:0;border-radius:0;overflow-x:auto;scrollbar-width:none}
.p3-nav-tabs::-webkit-scrollbar{display:none}
.p3-nav-tabs button{position:relative;border:none;background:transparent;padding:15px 2px;border-radius:0;font-size:13.5px;font-weight:500;color:#64748b;cursor:pointer;white-space:nowrap;box-shadow:none;transition:color .16s}
.p3-nav-tabs button:hover{color:#0f172a}
.p3-nav-tabs button.active{background:transparent;color:#0f172a;font-weight:700;box-shadow:none}
.p3-nav-tabs button.active::after{content:"";position:absolute;left:0;right:0;bottom:0;height:2px;background:#0f172a;border-radius:2px}
.p3-nav-tabs .m-rec-tag{display:none}
.p3-subbar{position:sticky;top:54px;z-index:19;padding:8px clamp(16px,3.5vw,48px);background:rgba(248,250,252,.92);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);border-bottom:1px solid rgba(15,23,42,.06);display:flex;align-items:center;justify-content:center;gap:7px;flex-wrap:wrap}
.p3-sub-grp{display:inline-flex;align-items:center;gap:2px;padding:2px;border-radius:999px;background:rgba(15,23,42,.06);border:1px solid rgba(15,23,42,.08)}
.p3-grp-btn{border:none;background:transparent;height:24px;padding:0 10px;border-radius:999px;font-size:11.5px;font-weight:700;color:#64748b;cursor:pointer;white-space:nowrap;transition:all .15s}
.p3-grp-btn:hover{color:#0f172a}
.p3-grp-btn.active{background:#ffffff;color:#0f172a;box-shadow:0 1px 3px rgba(15,23,42,.12)}
.p3-sub-sep{width:1px;height:16px;background:rgba(15,23,42,.14);margin:0 3px;flex-shrink:0}
.p3-var-btn{display:inline-flex;align-items:center;gap:5px;height:28px;padding:0 11px;border-radius:999px;border:1px solid #e2e8f0;background:#ffffff;color:#475569;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;transition:all .16s var(--ease)}
.p3-var-btn:hover{border-color:#94a3b8;color:#0f172a}
.p3-var-btn.active{background:#0f172a;border-color:#0f172a;color:#ffffff;box-shadow:0 4px 12px rgba(15,23,42,.18)}
.p3-var-rec{font-size:10px;font-weight:800;padding:1px 6px;border-radius:999px;background:rgba(37,99,235,.12);color:#2563eb}
.p3-var-btn.active .p3-var-rec{background:rgba(56,189,248,.24);color:#7dd3fc}
.p3-var-3d{font-style:normal;font-size:9.5px;font-weight:800;padding:1px 5px;border-radius:4px;background:rgba(14,165,233,.12);color:#0284c7;letter-spacing:.02em}
.p3-var-btn.active .p3-var-3d{background:rgba(56,189,248,.24);color:#7dd3fc}
.p3-cmp-3d{font-style:normal;font-size:9.5px;font-weight:800;padding:1px 5px;border-radius:4px;background:#e0f2fe;color:#0369a1}
.p3-cmp-wrap{margin-top:34px;padding-top:26px;border-top:1px solid #e2e8f0}
.p3-cmp-tbl{width:100%;border-collapse:collapse;font-size:13px;background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden}
.p3-cmp-tbl th{background:#f8fafc;color:#64748b;font-size:11.5px;font-weight:700;text-align:left;padding:10px 14px;border-bottom:1px solid #e2e8f0;white-space:nowrap}
.p3-cmp-tbl td{padding:11px 14px;border-bottom:1px solid #f1f5f9;color:#334155;vertical-align:middle}
.p3-cmp-tbl tbody tr{cursor:pointer;transition:background .14s}
.p3-cmp-tbl tbody tr:hover{background:#f8fafc}
.p3-cmp-tbl tbody tr.is-cur{background:#eff6ff}
.p3-cmp-tbl tbody tr.is-cur td{color:#0f172a;font-weight:600}
.p3-cmp-code{font-family:Consolas,monospace;font-weight:800;color:#0f172a;display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
.p3-cmp-tag{font-family:inherit;font-size:10.5px;font-weight:800;padding:1px 7px;border-radius:999px;background:#dbeafe;color:#1d4ed8}
.p3-hero-img.is-card{border-radius:16px;box-shadow:0 24px 48px -18px rgba(15,23,42,.24);filter:none}

/* Act 1：纯白满屏旗舰海报（仅 3 项极简排版 + 巨幅纯净实机，零贴纸零噪音） */
.p3-poster{position:relative;min-height:calc(100vh - 54px);display:flex;align-items:center;justify-content:center;background:linear-gradient(180deg,#ffffff 0%,#ffffff 76%,#f7f9fc 100%);overflow:hidden}
.p3-hero{width:100%;max-width:1280px;margin:0 auto;padding:20px clamp(24px,5vw,64px) 52px;display:grid;grid-template-columns:minmax(0,1.08fr) minmax(0,.92fr);align-items:center;gap:clamp(24px,4.5vw,72px)}
.p3-hero-art{position:relative;display:flex;align-items:center;justify-content:center;min-height:clamp(420px,72vh,660px)}
.p3-hero-shadow{position:absolute;bottom:10px;width:min(300px,62%);height:30px;border-radius:50%;background:radial-gradient(ellipse,rgba(15,23,42,.20) 0%,rgba(15,23,42,.06) 52%,transparent 76%);filter:blur(6px);pointer-events:none}
.p3-hero-img{position:relative;z-index:2;display:block;width:auto;max-width:100%;max-height:clamp(420px,74vh,650px);object-fit:contain;filter:drop-shadow(0 22px 32px rgba(15,23,42,.12));user-select:none;-webkit-user-drag:none;transition:transform .6s var(--ease)}
.p3-poster:hover .p3-hero-img{transform:translateY(-5px)}
.p3-hero-copy{display:flex;flex-direction:column;align-items:flex-start;padding-left:clamp(0px,2vw,28px);min-width:0}
.p3-title{margin:0;font-size:clamp(38px,4.4vw,58px);line-height:1.08;letter-spacing:-.02em;color:#0f172a;font-family:"Segoe UI","PingFang SC","Microsoft YaHei",-apple-system,sans-serif;display:flex;align-items:baseline;flex-wrap:wrap;gap:14px}
.p3-brand{font-weight:900;letter-spacing:.01em;color:#0f172a}
.p3-model{font-weight:300;letter-spacing:-.015em;color:#1e293b}
.p3-sub{margin:16px 0 0;font-size:clamp(20px,2vw,27px);font-weight:400;line-height:1.35;color:#334155;letter-spacing:.01em}
.p3-acts{display:flex;align-items:center;gap:30px;flex-wrap:wrap;margin-top:30px}
.p3-link-primary,.p3-link-sec{border:none;background:transparent;padding:4px 0;cursor:pointer;display:inline-flex;align-items:center;gap:6px;font-size:17px;transition:color .16s,opacity .16s}
.p3-link-primary{color:#2563eb;font-weight:700}
.p3-link-primary:hover{color:#1d4ed8}
.p3-link-sec{color:#475569;font-weight:500;font-size:16px}
.p3-link-sec:hover{color:#0f172a}
.p3-link-arr{display:inline-block;font-size:20px;line-height:1;font-weight:400;transition:transform .2s var(--ease)}
.p3-link-primary:hover .p3-link-arr,.p3-link-sec:hover .p3-link-arr{transform:translateX(4px)}
.p3-scroll-cue{position:absolute;bottom:20px;left:50%;transform:translateX(-50%);border:none;background:transparent;padding:6px 14px;color:#94a3b8;font-size:12.5px;font-weight:500;letter-spacing:.04em;cursor:pointer;display:inline-flex;align-items:center;gap:6px;transition:color .16s}
.p3-scroll-cue:hover{color:#334155}

/* Act 2：首屏之下的极简三大核心数字 + 360° 单机 3D 舞台 */
.p3-keynote{width:100%;background:#ffffff;border-top:1px solid #f1f5f9;padding:clamp(48px,7vh,84px) clamp(24px,5vw,64px)}
.p3-keynote-in{max-width:1120px;margin:0 auto;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px;text-align:center}
.p3-kn-item{display:flex;flex-direction:column;align-items:center;gap:8px}
.p3-kn-num{font-family:Consolas,"Segoe UI",monospace;font-size:clamp(32px,3.6vw,48px);font-weight:800;letter-spacing:-.03em;color:#0f172a;line-height:1.05}
.p3-kn-num small{font-size:.44em;font-weight:600;color:#64748b;margin-left:3px}
.p3-kn-lbl{font-size:14px;font-weight:500;color:#64748b;letter-spacing:.02em}

.p3-solo-sec{width:100%;background:#ffffff;padding:clamp(28px,5vh,56px) clamp(24px,5vw,64px) clamp(56px,7vh,84px)}
.p3-solo-head{max-width:1280px;margin:0 auto 26px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:10px}
.p3-solo-head h3{margin:0;font-size:clamp(26px,2.8vw,38px);font-weight:700;color:#0f172a;letter-spacing:-.02em}
.p3-solo-sub{margin:0;font-size:15px;color:#64748b;max-width:560px;line-height:1.6}
.p3-solo-acts{display:inline-flex;align-items:center;justify-content:center;gap:28px;flex-wrap:wrap;margin-top:6px}
.rp3d-wrap{position:relative;max-width:1280px;margin:0 auto;width:100%;height:clamp(500px,calc(100vh - 156px),660px);border-radius:20px;overflow:hidden;border:1px solid #e2e8f0;background:linear-gradient(180deg,#f8fafc 0%,#eef3f9 100%);box-shadow:0 20px 50px -24px rgba(15,23,42,.18)}
.rp3d-stage{position:relative;width:100%;height:100%}
.rp3d-frame{width:100%;height:100%;border:none;display:block;background:transparent;opacity:0;transition:opacity .32s ease}
.rp3d-wrap.is-ready .rp3d-frame{opacity:1}
.rp3d-cover{position:absolute;inset:0;z-index:4;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:24px;text-align:center;background:radial-gradient(circle at 50% 35%,rgba(255,255,255,.96),rgba(241,245,252,.92));transition:opacity .28s ease,visibility .28s ease}
.rp3d-wrap.is-ready .rp3d-cover{opacity:0;visibility:hidden;pointer-events:none}
.rp3d-cover-badge{display:inline-flex;align-items:center;gap:6px;padding:4px 12px;border-radius:999px;background:rgba(37,99,235,.08);color:var(--blue);font-size:12px;font-weight:700}
.rp3d-dot{width:7px;height:7px;border-radius:50%;background:#2563eb;animation:rp3dPulse 1.6s ease-in-out infinite}
@keyframes rp3dPulse{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(1.35);opacity:.45}}
.rp3d-cover-title{font-size:20px;font-weight:700;color:#0f172a;letter-spacing:-.01em}
.rp3d-cover-sub{font-size:13.5px;color:#64748b;max-width:480px;line-height:1.6}
.rp3d-cover-acts{display:flex;align-items:center;justify-content:center;gap:12px;flex-wrap:wrap;margin-top:8px}
.rp3d-launch-btn{border:none;border-radius:999px;padding:10px 24px;background:#0f172a;color:#fff;font-size:13.5px;font-weight:700;cursor:pointer;transition:background .16s,transform .16s}
.rp3d-launch-btn:hover{background:#2563eb;transform:translateY(-1px)}
.rp3d-launch-sec{border:1px solid #cbd5e1;border-radius:999px;padding:9px 20px;background:#ffffff;color:#0f172a;font-size:13.5px;font-weight:600;cursor:pointer;transition:border-color .15s,color .15s}
.rp3d-launch-sec:hover{border-color:#0f172a;color:#0f172a}

/* Act 3：下滑后的极简编辑式规格与本批实测匹配（纯发丝线排版，告别盒中盒堆砌） */
.p3-details-band{width:100%;background:#f8fafc;border-top:1px solid #e2e8f0;padding:clamp(48px,6vh,72px) clamp(24px,5vw,64px) 84px}
.p3-details-in{max-width:1180px;margin:0 auto;display:flex;flex-direction:column;gap:52px}
.p3-sec-hd{margin:0 0 22px;font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#64748b}
.kpi-strip{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:24px;padding-top:18px;border-top:1px solid #e2e8f0}
.kpi{background:transparent;border:none;border-radius:0;padding:0;min-width:0;display:flex;flex-direction:column;gap:6px;box-shadow:none;backdrop-filter:none}
.kpi.hl{border-left:none;background:transparent}
.kpi-top{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.kpi .k{font-size:12.5px;color:#64748b;font-weight:600}
.kpi-chip{font-size:11px;font-weight:700;padding:1.5px 7px;border-radius:999px;background:rgba(37,99,235,.09);color:#2563eb;white-space:nowrap}
.kpi-chip.neutral{background:#e2e8f0;color:#475569}
.kpi .v{font-size:21px;font-weight:800;line-height:1.25;color:#0f172a;letter-spacing:-.015em}
.kpi .v small{font-size:13px;font-weight:600;color:#64748b}
.kpi .v.v-text{font-size:15px;font-weight:600;line-height:1.45;color:#1e293b}

.p3-bento{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:32px;padding-top:22px;border-top:1px solid #e2e8f0}
.p3-bento-c{background:transparent;border:none;border-radius:0;padding:0;box-shadow:none;backdrop-filter:none;display:flex;flex-direction:column;gap:8px}
.p3-bento-num{font-family:Consolas,monospace;font-size:11.5px;font-weight:700;color:#94a3b8;letter-spacing:.08em}
.p3-bento-c h4{margin:0;font-size:17px;font-weight:700;color:#0f172a}
.p3-bento-c p{margin:0;font-size:13.5px;line-height:1.72;color:#64748b}

.p3-spec-head{display:flex;justify-content:space-between;align-items:baseline;gap:14px;flex-wrap:wrap;padding-bottom:16px;border-bottom:1px solid #cbd5e1}
.p3-spec-head h3{margin:0;font-size:24px;font-weight:700;color:#0f172a;letter-spacing:-.015em}
.p3-spec-sum{margin:14px 0 0;font-size:14.5px;color:#475569;line-height:1.7;max-width:760px}
.spec-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0;margin-top:22px;border-top:1px solid #e2e8f0}
.spec-c{background:transparent;backdrop-filter:none;border:none;border-bottom:1px solid #e2e8f0;border-radius:0;padding:18px 18px 18px 0;box-shadow:none}
.spec-c span{display:block;font-size:12.5px;color:#64748b;font-weight:500}
.spec-c strong{display:block;margin-top:5px;font-size:15.5px;font-weight:700;color:#0f172a}
.rp3d-jump-btn{border:none;background:transparent;color:#2563eb;padding:2px 0;font-size:14px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:4px}
.rp3d-jump-btn:hover{text-decoration:underline}

/* 非 SC 机型的纯净极简首屏抬头 */
.p3-alt-hero{min-height:42vh;display:flex;flex-direction:column;justify-content:center;max-width:1180px;margin:0 auto;padding:56px clamp(24px,5vw,64px) 44px;gap:14px}
.p3-alt-hero h1{margin:0;font-size:clamp(32px,3.8vw,48px);font-weight:800;letter-spacing:-.02em;color:#0f172a}
.p3-alt-hero p{margin:0;font-size:17px;color:#475569;max-width:680px;line-height:1.65}

/* 全屏 3D 体验仿真态 */
.deck-slide.rp3d-fs-active{overflow:hidden!important;padding:8px!important;background:#0f172a!important}
.deck-slide.rp3d-fs-active .p3-shell{height:100%!important;background:transparent!important;display:flex;flex-direction:column}
.deck-slide.rp3d-fs-active .p3-shell > :not(#p3-solo-sec){display:none!important}
.deck-slide.rp3d-fs-active #p3-solo-sec{height:100%!important;margin:0!important;padding:0!important;background:transparent!important;display:flex!important;flex-direction:column!important}
.deck-slide.rp3d-fs-active #p3-solo-sec > :not(#rp-3d-wrap){display:none!important}
.deck-slide.rp3d-fs-active #rp-3d-wrap{max-width:none!important;height:100%!important;min-height:0!important;margin:0!important;border-radius:14px!important;border:none!important}
body.rp3d-expanded .deck-arrow,body.rp3d-expanded .top-nav-tab,body.rp3d-expanded .top-nav-bar,body.rp3d-expanded .mob-top-bar,body.rp3d-expanded .mob-bottom-nav{display:none!important}
.maint-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.maint-card{background:rgba(255,255,255,.78);backdrop-filter:blur(18px);border:1px solid rgba(255,255,255,.90);border-radius:18px;padding:18px 20px;box-shadow:inset 0 1px 0 #fff,0 6px 18px rgba(15,23,42,.05);display:flex;flex-direction:column;gap:8px}
.maint-card-h{display:flex;align-items:center;gap:10px}
.maint-ico{width:36px;height:36px;border-radius:11px;background:linear-gradient(135deg,rgba(37,99,235,.14),rgba(14,165,233,.18));border:1px solid rgba(147,197,253,.5);color:var(--blue);display:inline-grid;place-items:center;font-size:18px;flex:none}
.maint-card h3{margin:0;font-size:15.5px;font-weight:800;color:var(--navy)}
.maint-card p{margin:0;font-size:13.5px;line-height:1.7;color:var(--text2)}
.maint-foot{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;padding:12px 16px;border-radius:14px;background:rgba(255,255,255,.68);border:1px solid rgba(255,255,255,.86);font-size:12.5px;color:var(--muted)}

/* 高清全屏看图器（液态玻璃毛玻璃暗底） */
.lb{position:fixed;inset:0;background:rgba(15,23,42,.72);backdrop-filter:blur(32px) saturate(160%);-webkit-backdrop-filter:blur(32px) saturate(160%);z-index:99;display:none;flex-direction:column}
.lb.on{display:flex}
.lb-top{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 14px;color:#fff;font-size:13.5px;background:rgba(15,23,42,.48);border-bottom:1px solid rgba(255,255,255,.14);flex:none;flex-wrap:wrap}
.lb-top-r{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.lb-top .rp-zbtn{background:rgba(255,255,255,.14);border-color:rgba(255,255,255,.26);color:#f8fafc}
.lb-top .rp-zbtn:hover{background:#2563eb;border-color:#60a5fa}
.lb-close-btn{border:1px solid rgba(147,197,253,.45);background:linear-gradient(135deg,#2563eb,#0ea5e9);color:#fff;padding:4.5px 14px;border-radius:999px;font-size:12.5px;font-weight:700;cursor:pointer}
.lb-tip{font-size:12px;color:#cbd5e1;margin-right:4px}
.lb-stage{flex:1;min-height:0;overflow:hidden;position:relative;display:flex;align-items:center;justify-content:center;cursor:grab;user-select:none;touch-action:none}
.lb-stage.panning{cursor:grabbing}
.lb-cam{position:relative;display:inline-flex;align-items:center;justify-content:center;flex:none}
.lb-box{position:relative;display:block;flex:none;line-height:0;transform-origin:center center}
.lb-box img{display:block;width:100%;height:100%;max-width:none;max-height:none;pointer-events:none;-webkit-user-drag:none;image-rendering:-webkit-optimize-contrast}

.mobile-chips{display:none;gap:7px;overflow-x:auto;padding:4px 0;scrollbar-width:none}.mobile-chips::-webkit-scrollbar{display:none}
.qchip{display:inline-flex;align-items:center;gap:5px;padding:5px 11px;border-radius:999px;border:1px solid rgba(255,255,255,.82);background:rgba(255,255,255,.76);color:var(--text2);font-size:12.5px;font-weight:700;white-space:nowrap;cursor:pointer;flex-shrink:0}
.qchip .dot{width:7px;height:7px;border-radius:50%;background:var(--ok)}.qchip.is-ng .dot{background:var(--ng)}.qchip.is-warn .dot{background:var(--warn)}
.qchip.active{background:linear-gradient(135deg,#2563eb,#0ea5e9);border-color:transparent;color:#fff}.qchip.active .dot{background:#fff}

/* 顶部导航风格切换胶囊（电脑端隐藏在悬停导航内，不改现有桌面主画面） */
.tn-style-seg{display:inline-flex;align-items:center;gap:2px;padding:2px;border-radius:999px;background:rgba(226,232,240,.66);border:1px solid rgba(255,255,255,.78);flex:none}
.tn-style-btn{border:none;background:transparent;color:var(--text2);font-size:11.5px;font-weight:700;padding:3.5px 9px;border-radius:999px;cursor:pointer;white-space:nowrap;transition:background .15s,color .15s,box-shadow .15s}
.tn-style-btn:hover{color:var(--navy);background:rgba(255,255,255,.65)}
.tn-style-btn.active{background:#fff;color:var(--navy);box-shadow:0 2px 6px rgba(15,23,42,.12)}

/* 移动端专用顶栏 / 底部导航 / 舞台快捷栏 / 弹层遮罩（桌面端完全隐藏） */
.mob-top-bar,.mob-bottom-nav,.mob-stage-bar,.mob-sheet-backdrop{display:none}
.mob-sheet-backdrop{position:fixed;inset:0;z-index:74;background:rgba(15,23,42,.44);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
.mob-sheet-backdrop.on{display:block}
.mob-dim-close{display:none}

/* ==========================================================================
   v2.0 极简亮白精密仪器风（data-ui="minimal" · 默认基调）
   纯白卡片 + 冷静浅灰画布 + 零毛玻璃 + 常驻清晰顶栏 + 15px 高对比大字
   ========================================================================== */
html[data-ui="minimal"]{
  --navy:#0f172a;--blue:#1b56b5;--blue-b:#1b56b5;--blue-s:#ebf2fc;--blue-l:#bfd4f6;
  --ok:#0d7a43;--ok-s:#e9f7ef;--ok-l:#a7e3c2;
  --ng:#c81e1e;--ng-s:#fdecec;--ng-l:#f5b4b4;
  --warn:#b45309;--warn-s:#fef5e6;--warn-l:#f5c97a;
  --text:#0f172a;--text2:#334155;--muted:#64748b;
  --bd:#e2e8f0;--bds:#cbd5e1;
  --lg:#ffffff;--lg-strong:#ffffff;--lg-dark:#0f172a;
  --lg-sh:0 1px 3px rgba(15,23,42,.05);
  --lg-dark-sh:0 10px 24px -6px rgba(15,23,42,.22);
}
html[data-ui="minimal"] body{background:#f5f7fa;background-image:none;font-size:15px}
html[data-ui="minimal"] .card,html[data-ui="minimal"] .rp-pane,html[data-ui="minimal"] .rp-pane-head,
html[data-ui="minimal"] .top-nav-bar,html[data-ui="minimal"] .deck-arrow,html[data-ui="minimal"] .rp-split-pill,
html[data-ui="minimal"] .dim-panel-box,html[data-ui="minimal"] .spc-sheet,html[data-ui="minimal"] .spc-edge-dock,
html[data-ui="minimal"] .hero-card,html[data-ui="minimal"] .kpi,html[data-ui="minimal"] .spec-c,
html[data-ui="minimal"] .maint-card,html[data-ui="minimal"] .tbl-loc-pop,html[data-ui="minimal"] .seg,
html[data-ui="minimal"] .badge,html[data-ui="minimal"] .dim-dd-btn,html[data-ui="minimal"] .rp-zbtn,
html[data-ui="minimal"] .rp-zoom-btn,html[data-ui="minimal"] .rp-sync-btn,html[data-ui="minimal"] .mob-top-bar,
html[data-ui="minimal"] .mob-bottom-nav,html[data-ui="minimal"] .mob-stage-bar{
  backdrop-filter:none!important;-webkit-backdrop-filter:none!important;
}
/* 桌面端常驻 56px 极简纯白顶栏（告别隐藏下拉箭头，一眼找到全部 5 页） */
@media(min-width:861px){
  html[data-ui="minimal"] .top-nav-tab{display:none!important}
  html[data-ui="minimal"] .top-nav-bar{
    position:fixed;top:0;left:0;right:0;transform:none!important;opacity:1!important;pointer-events:auto!important;
    width:100%;max-width:none;height:56px;padding:0 24px;border-radius:0;
    background:#ffffff;border:none;border-bottom:1.5px solid #e2e8f0;box-shadow:none;
    justify-content:space-between;
  }
  html[data-ui="minimal"] .deck-viewport{top:56px;height:calc(100vh - 56px)}
  html[data-ui="minimal"] #tn-pin{display:none!important}
}
html[data-ui="minimal"] .tn-brand{border-right:none;padding-right:0;min-width:0;overflow:hidden;display:flex;align-items:baseline;gap:8px;flex:1;max-width:440px}
html[data-ui="minimal"] .tn-title{font-size:15px;font-weight:800;color:#0f172a;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:280px}
html[data-ui="minimal"] .tn-sub{font-size:12.5px;color:#64748b;white-space:nowrap;flex:none}
@media(max-width:1180px){html[data-ui="minimal"] .tn-sub{display:none!important}}
html[data-ui="minimal"] .tn-tabs{background:#eef2f7;border:1px solid #e2e8f0;border-radius:9px;padding:3px;gap:4px}
html[data-ui="minimal"] .tn-tab{height:34px;padding:0 14px;border-radius:7px;font-size:14px;font-weight:700;color:#334155}
html[data-ui="minimal"] .tn-tab:hover{background:#fff;color:#0f172a}
html[data-ui="minimal"] .tn-tab.active{background:#1b56b5;color:#fff;box-shadow:none}
html[data-ui="minimal"] .tn-style-seg{background:#eef2f7;border:1px solid #e2e8f0;border-radius:8px;padding:3px}
html[data-ui="minimal"] .tn-style-btn{font-size:12.5px;padding:4px 10px;border-radius:6px;color:#475569}
html[data-ui="minimal"] .tn-style-btn.active{background:#fff;color:#1b56b5;box-shadow:0 1px 3px rgba(15,23,42,.10)}
html[data-ui="minimal"] .card{background:#ffffff;border:1.5px solid #e2e8f0;border-radius:12px;box-shadow:0 1px 3px rgba(15,23,42,.04)}
html[data-ui="minimal"] .card.hero-stage{background:#f5f7fa;border:1px solid #e2e8f0;border-radius:10px}
html[data-ui="minimal"] .page-num-pill{border-radius:6px;background:#1b56b5;color:#fff}
html[data-ui="minimal"] .home-main-card{border-left:5px solid #1b56b5;padding:24px 26px}
html[data-ui="minimal"] .home-title{font-size:28px;color:#0f172a;letter-spacing:-.02em}
html[data-ui="minimal"] .home-sub{font-size:15px;color:#334155}
html[data-ui="minimal"] .home-kpi{background:#f5f7fa;border:1px solid #e2e8f0;border-radius:10px;padding:15px 16px}
html[data-ui="minimal"] .home-kpi span{font-size:13px;color:#64748b}
html[data-ui="minimal"] .home-kpi strong{font-size:24px}
html[data-ui="minimal"] .home-kpi small{font-size:12.5px}
html[data-ui="minimal"] .home-btn-pri{background:#1b56b5;border-radius:8px;padding:11px 22px;font-size:14.5px;box-shadow:none}
html[data-ui="minimal"] .home-btn-pri:hover{background:#154696;transform:none}
html[data-ui="minimal"] .home-btn-sec{background:#fff;border:1.5px solid #cbd5e1;border-radius:8px;padding:10px 18px;font-size:14.5px}
html[data-ui="minimal"] .home-mach-box{background:#f5f7fa;border:1px solid #e2e8f0;border-radius:10px}
html[data-ui="minimal"] .home-face-chip{background:#fff;border:1.5px solid #e2e8f0;border-radius:8px;padding:8px 14px}
html[data-ui="minimal"] .home-dir-card{background:#f8fafc;border:1px solid #e2e8f0;border-radius:9px;padding:12px 14px}
html[data-ui="minimal"] .home-dir-card:hover{background:#ebf2fc;border-color:#1b56b5;box-shadow:none;transform:none}
html[data-ui="minimal"] .hdc-num{background:#1b56b5;border-radius:7px}
html[data-ui="minimal"] .hdc-line h4{font-size:15px}
html[data-ui="minimal"] .home-dir-card p{font-size:13px}
html[data-ui="minimal"] .p2-hero{background:#ffffff;border:1.5px solid #e2e8f0;border-radius:10px;box-shadow:none}
html[data-ui="minimal"] .ind-tbl-wrap{background:#ffffff;border:1.5px solid #e2e8f0;border-radius:10px;box-shadow:none}
html[data-ui="minimal"] .ind-tbl th{background:#f8fafc;color:#334155;font-size:13.5px;font-weight:800;padding:12px 14px;border-bottom:2px solid #0f172a}
html[data-ui="minimal"] .ind-tbl td{font-size:14.5px;padding:12px 14px;border-bottom:1px solid #e2e8f0}
html[data-ui="minimal"] .ind-tbl tbody tr.p2-row:hover{background:#ebf2fc}
html[data-ui="minimal"] .ind-tbl tbody tr.p2-row.is-open{background:#ebf2fc}
html[data-ui="minimal"] .ind-tbl tbody tr.p2-det-row td{background:#f8fafc}
html[data-ui="minimal"] .rp-pane{border-radius:10px;background:#fff;border:1.5px solid #e2e8f0;box-shadow:none}
html[data-ui="minimal"] .rp-pane-head{background:#fff;border-bottom:1px solid #e2e8f0}
html[data-ui="minimal"] .rp-stage{background:#f5f7fa;background-image:none}
html[data-ui="minimal"] .rp-pane-right .rp-stage{background:#111827}
html[data-ui="minimal"] .dim-dd-btn{border-radius:8px;background:#1b56b5;border:none;color:#fff;box-shadow:none}
html[data-ui="minimal"] .dim-panel-box{border-radius:10px;background:#fff;border:1.5px solid #cbd5e1;box-shadow:0 14px 34px rgba(15,23,42,.15)}
html[data-ui="minimal"] .spc-edge-dock{border-radius:8px;background:#0f172a;border:none}
html[data-ui="minimal"] .spc-sheet{border-radius:10px;background:#fff;border:1.5px solid #cbd5e1}
html[data-ui="minimal"] .maint-card{background:#fff;border:1.5px solid #e2e8f0;border-radius:10px;box-shadow:none}
html[data-ui="minimal"] .maint-ico{background:#ebf2fc;border-color:#bfd4f6;color:#1b56b5;border-radius:9px}
html[data-ui="minimal"] .maint-card h3{font-size:16.5px}
html[data-ui="minimal"] .maint-card p{font-size:14.5px}
html[data-ui="minimal"] .deck-arrow{border-radius:8px;background:#fff;border:1.5px solid #cbd5e1;color:#0f172a;box-shadow:0 4px 12px rgba(15,23,42,.10)}
html[data-ui="minimal"] .deck-arrow:hover{background:#1b56b5;border-color:#1b56b5;color:#fff}
html[data-ui="minimal"] .mob-top-bar{background:#fff;border-bottom:1.5px solid #e2e8f0}
html[data-ui="minimal"] .mob-bottom-nav{background:#fff;border-top:1.5px solid #e2e8f0;box-shadow:none}
html[data-ui="minimal"] .mbn-btn.active{color:#1b56b5;background:#ebf2fc}
html[data-ui="minimal"] .p3-link-primary,html[data-ui="minimal"] .rp3d-launch-btn{background:#1b56b5;border-radius:8px}
html[data-ui="minimal"] .p3-link-primary{background:transparent;color:#1b56b5}

/* ==========================================================================
   第二套视觉风格：工业冷静（Precision Metrology · 瑞士/蔡司建筑级哑光灰白）
   克制、无噪点、无反光、无厚重黑栏，以发丝灰线 + 阳极氧化浅灰 + 精密钢蓝建立秩序
   ========================================================================== */
html[data-ui="industrial"]{
  --navy:#111827;--blue:#0f4c81;--blue-b:#0284c7;--blue-s:#eaf2fa;--blue-l:#a8c5e2;
  --ok:#0f766e;--ok-s:#eaf7f5;--ok-l:#97d3cb;
  --ng:#b91c1c;--ng-s:#fdf0f0;--ng-l:#ebb2b2;
  --warn:#a16207;--warn-s:#fcf6e6;--warn-l:#e5cc8d;
  --text:#111827;--text2:#374151;--muted:#64748b;
  --bd:#d8dfe8;--bds:#c4cedb;
  --lg:#ffffff;--lg-strong:#f8fafc;--lg-dark:#1b2432;
  --lg-sh:0 1px 2px rgba(15,23,42,.05);
  --lg-dark-sh:0 8px 22px -6px rgba(15,23,42,.24);
}
html[data-ui="industrial"] body{
  background:#edf0f4;
  background-image:none;
}
html[data-ui="industrial"] .card,
html[data-ui="industrial"] .rp-pane,
html[data-ui="industrial"] .rp-pane-head,
html[data-ui="industrial"] .top-nav-tab,
html[data-ui="industrial"] .top-nav-bar,
html[data-ui="industrial"] .deck-arrow,
html[data-ui="industrial"] .rp-split-pill,
html[data-ui="industrial"] .dim-panel-box,
html[data-ui="industrial"] .spc-sheet,
html[data-ui="industrial"] .spc-edge-dock,
html[data-ui="industrial"] .hero-card,
html[data-ui="industrial"] .kpi,
html[data-ui="industrial"] .spec-c,
html[data-ui="industrial"] .maint-card,
html[data-ui="industrial"] .tbl-loc-pop,
html[data-ui="industrial"] .seg,
html[data-ui="industrial"] .badge,
html[data-ui="industrial"] .dim-dd-btn,
html[data-ui="industrial"] .rp-zbtn,
html[data-ui="industrial"] .rp-zoom-btn,
html[data-ui="industrial"] .rp-sync-btn,
html[data-ui="industrial"] .mob-top-bar,
html[data-ui="industrial"] .mob-bottom-nav,
html[data-ui="industrial"] .mob-stage-bar{
  backdrop-filter:none!important;-webkit-backdrop-filter:none!important;
}
html[data-ui="industrial"] .card{background:#ffffff;border:1px solid #d8dfe8;border-radius:8px;box-shadow:0 1px 2px rgba(15,23,42,.05)}
html[data-ui="industrial"] .card.hero-stage{background:#f3f5f8;border:1px solid #d8dfe8;border-radius:8px}
html[data-ui="industrial"] .page-num-pill{border-radius:4px;background:#111827;color:#f8fafc;letter-spacing:.05em}
html[data-ui="industrial"] .badge{border-radius:4px;font-weight:700}
html[data-ui="industrial"] .glass-pin-btn{border-radius:4px;background:#f4f6f9;border-color:#d1d9e4;color:#374151}
html[data-ui="industrial"] .glass-pin-btn:hover{background:#e7ecf2;color:#111827;border-color:#94a3b8}
html[data-ui="industrial"] .glass-pin-btn.on{background:#111827;border-color:#111827;color:#fff;box-shadow:none}

/* 顶部下拉导航：洁净哑光白板 + 精密石墨激活态（与画布头清晰分层，不打架） */
html[data-ui="industrial"] .top-nav-tab{border-radius:0 0 6px 6px;background:#ffffff;border:1px solid #cbd5e1;border-top:none;color:#111827;box-shadow:0 3px 10px rgba(15,23,42,.08)}
html[data-ui="industrial"] .top-nav-tab:hover{background:#111827;color:#fff;border-color:#111827}
html[data-ui="industrial"] .top-nav-tab:hover .tn-pg{color:#93c5fd}
html[data-ui="industrial"] .top-nav-tab .tn-pg{color:#0f4c81}
html[data-ui="industrial"] .top-nav-bar{border-radius:8px;background:#ffffff;border:1px solid #cbd5e1;box-shadow:0 12px 32px -8px rgba(15,23,42,.18)}
html[data-ui="industrial"] .tn-brand{border-right-color:#e2e8f0}
html[data-ui="industrial"] .tn-title{color:#111827}
html[data-ui="industrial"] .tn-sub{color:#64748b}
html[data-ui="industrial"] .tn-tabs{background:#eef1f5;border-radius:5px;padding:2px}
html[data-ui="industrial"] .tn-tab{border-radius:4px;color:#475569}
html[data-ui="industrial"] .tn-tab:hover{background:#ffffff;color:#111827}
html[data-ui="industrial"] .tn-tab.active{background:#111827;color:#ffffff;box-shadow:none}
html[data-ui="industrial"] .tn-style-seg{background:#eef1f5;border-color:#d8dfe8;border-radius:5px}
html[data-ui="industrial"] .tn-style-btn{border-radius:4px;color:#64748b}
html[data-ui="industrial"] .tn-style-btn:hover{background:#ffffff;color:#111827}
html[data-ui="industrial"] .tn-style-btn.active{background:#0f4c81;color:#ffffff;box-shadow:none}
html[data-ui="industrial"] .deck-arrow{border-radius:6px;background:#ffffff;border:1px solid #cbd5e1;color:#1e293b;opacity:.75;box-shadow:0 4px 12px rgba(15,23,42,.10)}
html[data-ui="industrial"] .deck-arrow:hover{background:#111827;border-color:#111827;color:#fff;opacity:1}
html[data-ui="industrial"] .seg{background:#edf0f5;border:1px solid #d5dde7;border-radius:5px;padding:2px}
html[data-ui="industrial"] .seg button{border-radius:3px;color:#475569}
html[data-ui="industrial"] .seg button.active{background:#ffffff;color:#111827;box-shadow:0 1px 2px rgba(15,23,42,.10)}

/* 第 1 页画布：阳极氧化浅灰栏头 + 极细左精密色标 + 纯净哑光灰检视底垫 */
html[data-ui="industrial"] .rp-pane{border-radius:6px;background:#ffffff;border:1px solid #d1d9e4;box-shadow:0 1px 2px rgba(15,23,42,.04)}
html[data-ui="industrial"] .rp-pane-head{background:#f5f7fa;border-bottom:1px solid #d8dfe8;color:#111827;position:relative;padding-left:13px}
html[data-ui="industrial"] .rp-pane-head::before{content:"";position:absolute;left:0;top:6px;bottom:6px;width:3px;border-radius:0 2px 2px 0;background:#0f4c81}
html[data-ui="industrial"] .rp-pane-right .rp-pane-head::before{background:#0284c7}
html[data-ui="industrial"] .rp-pane-title{color:#111827;font-size:12px;font-weight:700;letter-spacing:.01em}
html[data-ui="industrial"] .rp-global-tools{border-right-color:#d8dfe8}
html[data-ui="industrial"] .rp-zbtn,html[data-ui="industrial"] .rp-zoom-btn,html[data-ui="industrial"] .rp-sync-btn{border-radius:4px;background:#ffffff;border:1px solid #cfd8e3;color:#334155}
html[data-ui="industrial"] .rp-zbtn:hover,html[data-ui="industrial"] .rp-zoom-btn:hover,html[data-ui="industrial"] .rp-sync-btn:hover{background:#111827;border-color:#111827;color:#fff}
html[data-ui="industrial"] .rp-zbtn.on,html[data-ui="industrial"] .rp-sync-btn.active{background:#eaf2fa;border-color:#93b7dc;color:#0f4c81;box-shadow:none}
html[data-ui="industrial"] .dim-dd-btn{border-radius:4px;background:#111827;border:1px solid #111827;color:#f8fafc;box-shadow:none}
html[data-ui="industrial"] .dim-dd-btn .dd-cnt{border-radius:3px;background:#0284c7}
html[data-ui="industrial"] .rp-stage{background:#e5eaf0;background-image:none}
html[data-ui="industrial"] .rp-rot-box img{border-radius:2px;box-shadow:0 2px 10px rgba(15,23,42,.12)}
html[data-ui="industrial"] .rp-splitter::before{width:2px;border-radius:1px;background:#cbd5e1}
html[data-ui="industrial"] .rp-splitter:hover::before,html[data-ui="industrial"] .dual-wrap.is-resizing .rp-splitter::before{width:3px;background:#0f4c81;box-shadow:none}
html[data-ui="industrial"] .rp-splitter:hover .rp-split-grip i,html[data-ui="industrial"] .dual-wrap.is-resizing .rp-split-grip i{background:#0f4c81}
html[data-ui="industrial"] .rp-split-tip{border-radius:4px;background:#111827;border-color:#334155}
html[data-ui="industrial"] .rp-split-pill{border-radius:6px;background:#ffffff;border:1px solid #cbd5e1;box-shadow:0 4px 14px rgba(15,23,42,.14)}
html[data-ui="industrial"] .dual-wrap.view-left .rp-split-pill,html[data-ui="industrial"] .dual-wrap.view-right .rp-split-pill{background:#111827;border-color:#334155}
html[data-ui="industrial"] .rp-split-btn{border-radius:4px;background:#f1f5f9;color:#1e293b}
html[data-ui="industrial"] .rp-split-btn:hover{background:#0f4c81;color:#fff}

/* 尺寸清单 & SPC：建筑级发丝边框 + 沉稳石墨主极差卡 */
html[data-ui="industrial"] .dim-panel-box{border-radius:8px;background:#ffffff;border:1px solid #c4cedb;box-shadow:0 16px 36px -8px rgba(15,23,42,.18)}
html[data-ui="industrial"] .dim-row{border-radius:5px;background:#f8fafc;border:1px solid #e2e8f0;border-left:3px solid #cbd5e1;box-shadow:none}
html[data-ui="industrial"] .dim-row:hover{background:#eef4fa;border-color:#b8c8db;transform:none}
html[data-ui="industrial"] .dim-row.is-warn{border-left-color:#b45309;background:#fdfaf0}
html[data-ui="industrial"] .dim-row.is-ng{border-left-color:#b91c1c;background:#fdf3f3}
html[data-ui="industrial"] .dim-row.active{background:#111827;border-color:#111827;border-left:3px solid #0284c7;color:#fff;box-shadow:none}
html[data-ui="industrial"] .dim-num{border-radius:3px;background:#e5eaf0;color:#1e293b}
html[data-ui="industrial"] .dim-row.active .dim-num{background:#0284c7;color:#fff}
html[data-ui="industrial"] .spc-edge-dock{border-radius:6px;background:#111827;border:1px solid #334155;box-shadow:0 8px 20px -4px rgba(15,23,42,.26)}
html[data-ui="industrial"] .spc-sheet{border-radius:8px;background:#ffffff;border:1px solid #cbd5e1;box-shadow:0 -4px 20px -6px rgba(15,23,42,.12)}
html[data-ui="industrial"] .spc-ctrl-col,html[data-ui="industrial"] .spc-svg-wrap{border-radius:5px;background:#f8fafc;border:1px solid #e2e8f0;box-shadow:none}
html[data-ui="industrial"] .spc-spec-chip{border-radius:4px;background:#eef1f5;border-color:#d8dfe8}
html[data-ui="industrial"] .hero-card{border-radius:5px;background:#f8fafc;border:1px solid #e2e8f0;box-shadow:none}
html[data-ui="industrial"] .hero-card.primary{background:#182230;border-color:#182230;border-left:3px solid #0284c7}
html[data-ui="industrial"] .hero-card.primary.is-warn{background:#3a280a;border-color:#a16207;border-left:3px solid #f59e0b}
html[data-ui="industrial"] .hero-card.primary.is-ng{background:#3b1414;border-color:#b91c1c;border-left:3px solid #ef4444}
html[data-ui="industrial"] .hero-pill{border-radius:4px}

/* 第 2 页精密计量证书表格（工业冷静：冷灰哑光 + 2px 深钢底线 + 锐利直角） */
html[data-ui="industrial"] .p2-hero{border-radius:6px;background:#ffffff;border:1px solid #cbd5e1;box-shadow:none;backdrop-filter:none}
html[data-ui="industrial"] .p2-hero-rate{border-right-color:#e2e8f0}
html[data-ui="industrial"] .p2-hero-cap{border-left-color:#e2e8f0}
html[data-ui="industrial"] .p2-rate-bar{border-radius:3px}
html[data-ui="industrial"] .p2-alert-chip,html[data-ui="industrial"] .hm-lg{border-radius:4px}
html[data-ui="industrial"] .p2-alert-chip:hover{transform:none}
html[data-ui="industrial"] .p2-seg-lite{border-radius:5px;background:#e6ebf1}
html[data-ui="industrial"] .p2-seg-lite button{border-radius:4px}
html[data-ui="industrial"] .p2-search input{border-radius:5px;background:#fff;border-color:#cbd5e1}
html[data-ui="industrial"] .p2-search input:focus{border-color:#0f4c81;box-shadow:0 0 0 2px rgba(15,76,129,.14)}
html[data-ui="industrial"] .ind-tbl-wrap{border-radius:6px;background:#ffffff;border:1px solid #cbd5e1;box-shadow:none}
html[data-ui="industrial"] .ind-tbl th{background:#eef2f7;color:#111827;border-bottom:2px solid #1e293b;font-weight:800}
html[data-ui="industrial"] .ind-tbl th.th-sort:hover{background:#e2eaf4;color:#0f4c81}
html[data-ui="industrial"] .ind-tbl th.th-sort.is-on{color:#0f4c81}
html[data-ui="industrial"] .ind-tbl.raw-mode thead tr.p2-raw-head th{background:#eef2f7}
html[data-ui="industrial"] .ind-tbl.raw-mode thead tr.p2-raw-head th:first-child{background:#eef2f7;color:#111827}
html[data-ui="industrial"] .ind-tbl.raw-mode thead tr.p2-ref-row th{background:#f8fafc;border-bottom-color:#cbd5e1}
html[data-ui="industrial"] .ind-tbl.raw-mode tfoot tr.p2-raw-foot td{background:#eef2f7;border-top-color:#1e293b}
html[data-ui="industrial"] .tbl-th-loc{color:#0f4c81}
html[data-ui="industrial"] .ind-tbl td{border-bottom-color:#e5eaf0}
html[data-ui="industrial"] .ind-tbl tbody tr.p2-row:hover{background:#edf4fb}
html[data-ui="industrial"] .ind-tbl tbody tr.p2-row.is-warn td:first-child{box-shadow:inset 3px 0 0 #a16207}
html[data-ui="industrial"] .ind-tbl tbody tr.p2-row.is-ng td:first-child{box-shadow:inset 3px 0 0 #b91c1c}
html[data-ui="industrial"] .ind-tbl tbody tr.p2-row.is-open{background:#eaf2fa}
html[data-ui="industrial"] .ind-tbl tbody tr.p2-row.is-open td:first-child{box-shadow:inset 3.5px 0 0 #0f4c81}
html[data-ui="industrial"] .ind-tbl tbody tr.p2-det-row td{background:#f5f8fc;border-bottom-color:#b6cde6}
html[data-ui="industrial"] .p2-det-spark{border-radius:4px;border-color:#cbd5e1}
html[data-ui="industrial"] .p2-det-btn{border-radius:4px;border-color:#cbd5e1}
html[data-ui="industrial"] .p2-det-btn.primary{background:#0f4c81;box-shadow:none}
html[data-ui="industrial"] .p2-det-btn.primary:hover{background:#111827;filter:none}
html[data-ui="industrial"] .p2-loc-ico{border-radius:4px}
html[data-ui="industrial"] .p2-loc-ico:hover{background:#0f4c81;color:#fff}
html[data-ui="industrial"] .tg-rng:not(.is-warn):not(.is-ng){fill:#0f4c81}
html[data-ui="industrial"] .tg-dot:not(.is-warn):not(.is-ng){fill:#0f766e}
html[data-ui="industrial"] .sp-line:not(.is-warn):not(.is-ng){stroke:#0f4c81}
html[data-ui="industrial"] .tlp-metrics{border-radius:5px;background:#f4f6f9;border-color:#dce3ec}
html[data-ui="industrial"] .tbl-loc-pop{border-radius:8px;background:#ffffff;border:1px solid #cbd5e1;box-shadow:0 20px 44px -10px rgba(15,23,42,.24)}
html[data-ui="industrial"] .tlp-pane{border-radius:5px;background:#e6ebf1;border-color:#d8dfe8}
html[data-ui="industrial"] .tlp-cap{background:#f5f7fa;border-bottom-color:#dce3ec}
html[data-ui="industrial"] .tlp-jump{border-radius:4px;background:#111827;box-shadow:none}

/* 第 3 页（极简官网工业风微调）& 第 4 页 */
html[data-ui="industrial"] .p3-link-primary,html[data-ui="industrial"] .rp3d-jump-btn{color:#0f4c81}
html[data-ui="industrial"] .p3-link-primary:hover{color:#111827}
html[data-ui="industrial"] .p3-nav-tabs button.active::after{background:#0f4c81}
html[data-ui="industrial"] .rp3d-wrap{border-radius:8px;border-color:#cbd5e1;box-shadow:none}
html[data-ui="industrial"] .rp3d-dot{background:#0f4c81}
html[data-ui="industrial"] .rp3d-launch-btn{border-radius:5px;background:#0f4c81}
html[data-ui="industrial"] .rp3d-launch-btn:hover{background:#111827;transform:none}
html[data-ui="industrial"] .rp3d-launch-sec{border-radius:5px}
html[data-ui="industrial"] .kpi-chip{border-radius:4px;background:#eaf2fa;color:#0f4c81}
html[data-ui="industrial"] .deck-slide.rp3d-fs-active #rp-3d-wrap{border-radius:6px!important}
html[data-ui="industrial"] .maint-card{border-radius:6px;background:#f8fafc;border:1px solid #dce3ec;box-shadow:none}
html[data-ui="industrial"] .maint-ico{border-radius:5px;background:#eaf2fa;border-color:#c6d9ec;color:#0f4c81}
html[data-ui="industrial"] .maint-foot{border-radius:6px;background:#f4f6f9;border-color:#dce3ec}
html[data-ui="industrial"] .qchip{border-radius:4px;background:#ffffff;border:1px solid #d1d9e4;color:#374151}
html[data-ui="industrial"] .qchip.active{background:#111827;border-color:#111827;color:#fff}
html[data-ui="industrial"] .lb{background:rgba(15,23,42,.92)}
html[data-ui="industrial"] .lb-top{background:#182230;border-bottom:1px solid #334155}
html[data-ui="industrial"] .lb-close-btn{border-radius:4px;background:#0f4c81;border-color:#38bdf8}
html[data-ui="industrial"] .emo-pfx{display:none}

/* 线性 SVG 图标统一样式 */
.svg-ico{width:16px;height:16px;display:block;flex:none}
.maint-ico .svg-ico{width:18px;height:18px}
.maint-num{font-family:Consolas,monospace;font-size:11px;font-weight:800;color:var(--muted);margin-left:auto;letter-spacing:.04em}
.tlp-foot-mob{display:none}
.p2-mob-cards{display:none}
.mob-face-row{display:none}

@media(max-width:1240px){
  .kpi-strip{grid-template-columns:repeat(2,minmax(0,1fr))}
  .spc-grid{grid-template-columns:clamp(180px,18%,210px) minmax(0,1fr) clamp(276px,29%,330px)}
}
@media(max-width:1020px){
  .spc-grid{grid-template-columns:1fr}
  .spc-sheet{max-height:min(42vh,320px);overflow-y:auto}
  .spec-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
}

/* ==========================================================================
   移动端专属自适应排版（<= 860px）：去冗余嵌套边框 + 高颜值原生级信息层级
   ========================================================================== */
@media(max-width:860px){
  .top-nav-tab,.top-nav-bar,.rp-splitter,.rp-global-tools,.spc-edge-dock,.deck-arrow,.spc-ctrl-acts{display:none!important}

  /* 移动端极简顶栏 */
  .mob-top-bar{
    position:fixed;top:0;left:0;right:0;z-index:62;height:46px;padding:0 12px;
    display:flex;align-items:center;justify-content:space-between;gap:8px;
    background:rgba(255,255,255,.88);backdrop-filter:blur(24px) saturate(190%);-webkit-backdrop-filter:blur(24px) saturate(190%);
    border-bottom:1px solid rgba(148,163,184,.22);
  }
  .mtb-brand{display:flex;align-items:center;gap:6px;min-width:0;flex:1}
  .mtb-title{font-size:13.5px;font-weight:800;color:var(--navy);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;letter-spacing:-.01em}
  .mtb-sub{font-size:10.5px;font-weight:700;padding:2px 6px;border-radius:999px;background:var(--blue-s);color:var(--blue);flex-shrink:0;white-space:nowrap}
  .mob-land-tabs{display:none;align-items:center;gap:3px;flex-shrink:0}
  .mob-land-tabs button{border:none;background:transparent;color:var(--text2);font-size:11.5px;font-weight:700;padding:4px 9px;border-radius:999px;cursor:pointer;white-space:nowrap}
  .mob-land-tabs button.active{background:linear-gradient(135deg,#2563eb,#0ea5e9);color:#fff}
  .mtb-ui-btn{
    display:inline-flex;align-items:center;gap:5px;height:28px;padding:0 10px;border-radius:999px;flex-shrink:0;
    border:1px solid rgba(148,163,184,.34);background:rgba(255,255,255,.88);color:var(--navy);
    font-size:11.5px;font-weight:700;cursor:pointer;white-space:nowrap;
  }
  .mtb-ui-btn .svg-ico{width:13px;height:13px;color:var(--blue)}
  html[data-ui="industrial"] .mob-top-bar{background:#ffffff;border-bottom:1px solid #d8dfe8}
  html[data-ui="industrial"] .mtb-sub{border-radius:3px;background:#eaf2fa;color:#0f4c81}
  html[data-ui="industrial"] .mtb-ui-btn{border-radius:4px;background:#f4f6f9;border-color:#cbd5e1;color:#111827}
  html[data-ui="industrial"] .mob-land-tabs button{border-radius:3px;color:#475569}
  html[data-ui="industrial"] .mob-land-tabs button.active{background:#111827;color:#fff}

  /* 移动端底部 5 页导航（统一 1.75px 线性 SVG 图标 + 顶部细微激活指示线） */
  .mob-bottom-nav{
    position:fixed;left:0;right:0;bottom:0;z-index:62;
    display:grid;grid-template-columns:repeat(5,minmax(0,1fr));
    padding:4px 4px calc(5px + env(safe-area-inset-bottom));
    background:rgba(255,255,255,.92);backdrop-filter:blur(26px) saturate(190%);-webkit-backdrop-filter:blur(26px) saturate(190%);
    border-top:1px solid rgba(148,163,184,.22);box-shadow:0 -4px 16px -6px rgba(15,23,42,.10);
  }
  .mbn-btn{
    position:relative;border:none;background:transparent;color:#64748b;padding:5px 2px 3px;border-radius:10px;
    display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;
    font-size:10.5px;font-weight:700;cursor:pointer;transition:background .15s,color .15s;
  }
  .mbn-btn .svg-ico{width:18px;height:18px;stroke-width:1.85}
  .mbn-btn.active{color:var(--blue);background:rgba(37,99,235,.09)}
  html[data-ui="industrial"] .mob-bottom-nav{background:#ffffff;border-top:1px solid #d8dfe8;box-shadow:none}
  html[data-ui="industrial"] .mbn-btn{border-radius:4px;color:#64748b}
  html[data-ui="industrial"] .mbn-btn.active{background:#f1f5f9;color:#111827}
  html[data-ui="industrial"] .mbn-btn.active::before{content:"";position:absolute;top:-4px;left:22%;right:22%;height:2.5px;background:#0f4c81;border-radius:0 0 2px 2px}

  /* 视口与满宽无嵌套外框 */
  .deck-viewport{top:46px;bottom:calc(54px + env(safe-area-inset-bottom));height:auto}
  .deck-slide{padding:10px 10px 28px;-webkit-overflow-scrolling:touch}
  .deck-slide.slide-stage{overflow-y:auto;padding:8px 10px 26px}
  .slide-inner{padding:0;margin-top:0;gap:10px}
  .card{padding:12px;border-radius:14px}
  .card.hero-stage,#slide-1 .card,#sec-boundary{flex:none;height:auto;overflow:visible;padding:0;background:transparent!important;border:none!important;box-shadow:none!important}
  .card-head{margin-bottom:8px;gap:8px}
  .card-head h2{font-size:15.5px}

  /* 首页封面手机端单栏清爽布局 */
  .home-inner{padding:0 2px 20px;margin-top:0;gap:10px;width:100%;max-width:100%;overflow-x:hidden}
  .home-hero{grid-template-columns:minmax(0,1fr);gap:10px}
  .home-main-card,.home-side-card{padding:13px 13px;gap:10px;min-width:0}
  .home-title{font-size:20px;word-break:break-word}
  .home-sub{font-size:12.5px}
  .home-kpis{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
  .home-kpi{min-width:0;padding:9px 10px}
  .home-kpi strong{font-size:14px!important;word-break:break-word}
  .home-acts{gap:7px}
  .home-btn-pri,.home-btn-sec{padding:8px 13px;font-size:12px}
  .home-toc-card{padding:12px}
  .home-toc-en{font-size:15px}
  .home-dir-grid{grid-template-columns:1fr;gap:7px}
  .home-dir-card{padding:9px 10px;min-width:0}
  .home-dir-card p{white-space:normal}
  .home-mach-box img{max-height:132px}

  /* 第 1 页：紧凑单行控制条 + 独立精简多面条（永不折行留空） */
  .mob-stage-bar{
    display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:nowrap;
    margin-bottom:6px;padding:4px 6px;border-radius:12px;
    background:rgba(255,255,255,.82);border:1px solid rgba(255,255,255,.94);
    box-shadow:0 2px 8px rgba(15,23,42,.05);
  }
  .mob-stage-bar .seg{padding:2px;gap:2px}
  .mob-stage-bar .seg button{padding:4px 10px;font-size:12px}
  .mob-bar-r{display:inline-flex;align-items:center;gap:5px;margin-left:auto;flex-shrink:0}
  .mob-act-btn{
    display:inline-flex;align-items:center;gap:4px;height:28px;padding:0 9px;border-radius:999px;
    border:1px solid rgba(148,163,184,.34);background:rgba(255,255,255,.92);color:var(--navy);
    font-size:11.5px;font-weight:700;cursor:pointer;white-space:nowrap;
  }
  .mob-act-btn.primary{background:var(--lg-dark);border-color:transparent;color:#f8fafc}
  .mob-face-row{display:flex;align-items:center;gap:6px;margin-bottom:7px;overflow-x:auto;scrollbar-width:none}
  .mob-face-row::-webkit-scrollbar{display:none}
  .mob-face-row .seg{width:100%;padding:2px;display:grid;grid-auto-flow:column;grid-auto-columns:1fr}
  .mob-face-row .seg button{padding:4px 8px;font-size:11.5px;text-align:center}
  html[data-ui="industrial"] .mob-stage-bar{border-radius:6px;background:#ffffff;border:1px solid #d8dfe8;box-shadow:none}
  html[data-ui="industrial"] .mob-act-btn{border-radius:4px;background:#f4f6f9;border-color:#d1d9e4;color:#111827}
  html[data-ui="industrial"] .mob-act-btn.primary{background:#111827;border-color:#111827;color:#fff}

  /* 第 1 页画布：双图紧凑首屏可见 SPC，单图宽阔高清晰 */
  .dual-wrap{flex-direction:column;gap:8px}
  .rp-pane{flex:none!important;height:clamp(176px,25vh,228px);border-radius:12px}
  .dual-wrap.single .rp-pane,.dual-wrap.view-left .rp-pane-left,.dual-wrap.view-right .rp-pane-right{height:clamp(296px,46vh,420px)}
  .dual-wrap.view-left .rp-pane-right,.dual-wrap.view-right .rp-pane-left{height:0!important;min-height:0;margin:0;border-width:0;opacity:0;overflow:hidden}
  .rp-pane-head{padding:4px 8px;min-height:30px;font-size:11.5px}
  html[data-ui="industrial"] .rp-pane-head{padding-left:11px}
  .rp-zbtn{min-width:24px;height:22px;padding:0 6px;font-size:11.5px}
  .rp-zoom-btn{height:22px;padding:0 8px;font-size:11px}
  .rp-stage{padding:5px}

  /* 横向尺寸胶囊 */
  .mobile-chips{display:flex;padding:8px 0 2px;gap:6px;scroll-snap-type:x proximity}
  .qchip{scroll-snap-align:center;padding:5px 10px;font-size:11.5px}

  /* 底部滑出尺寸清单弹层 */
  .dim-drawer{
    position:fixed;left:8px;right:8px;bottom:calc(62px + env(safe-area-inset-bottom));top:auto;
    width:auto;max-width:none;max-height:66vh;z-index:76;
    transform:translateY(115%);transform-origin:bottom center;opacity:0;pointer-events:none;
  }
  .dim-drawer.is-open{transform:translateY(0);opacity:1;pointer-events:auto}
  .dim-panel-box{max-height:66vh;border-radius:14px}
  #rp-dim-pin{display:none!important}
  .mob-dim-close{display:inline-flex!important}

  /* 手机端一体化 SPC 遥测卡（消除 5 层套框，1+2 指标排版） */
  .spc-drawer{position:static;transform:none!important;opacity:1!important;pointer-events:auto!important;width:100%;max-width:none;margin-top:8px}
  .spc-sheet{max-height:none;overflow:visible;padding:10px;border-radius:14px}
  .spc-grid{grid-template-columns:1fr;gap:8px}
  .spc-ctrl-col{
    flex-direction:row;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px;
    padding:0 0 8px;background:transparent!important;border:none!important;border-bottom:1px solid rgba(148,163,184,.22)!important;border-radius:0!important;box-shadow:none!important;
  }
  #rp-spc-meta{min-width:0;flex:1 1 155px}
  .spc-title{font-size:14.5px}
  .spc-spec-chip{padding:1px 0;background:transparent!important;border:none!important;font-size:11px;color:var(--muted)}
  .spc-ctrl-col .seg{width:auto;flex:none}
  .spc-svg-wrap{padding:4px 2px 2px;background:transparent!important;border:none!important;box-shadow:none!important}
  .spc-svg{max-height:156px}
  .spc-metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
  .spc-metrics.two{grid-template-columns:1fr}
  .hero-card.primary{grid-column:1/-1;padding:8px 11px;min-height:40px}
  .hero-card.secondary{flex-direction:column;align-items:flex-start;justify-content:center;gap:4px;padding:8px 10px;min-height:58px}
  .hero-card.secondary .hero-val{margin-left:0;font-size:15px}
  .hero-card.secondary .hero-val.range-val{font-size:12px}
  .hero-card.secondary .hero-pill{font-size:10.5px;padding:1px 6px}
  .spc-note{white-space:normal;line-height:1.45}

  /* 第 2 页手机端：极简单卡总览 + 大字号清爽测量卡片（一屏直读 2-3 项，点开看定位与全部明细） */
  .p2-hero{grid-template-columns:1fr;gap:10px;padding:12px 13px;border-radius:14px}
  .p2-hero-rate{padding-right:0;border-right:none}
  .p2-rate-val{font-size:24px}
  .p2-hero-cap{display:none}
  .p2-bar{margin-top:8px;gap:7px}
  .p2-search,#p2-sort-seg{display:none!important}
  .ind-tbl-wrap.is-mob-cards{border:none!important;background:transparent!important;box-shadow:none!important;overflow:visible!important;min-height:0}
  .ind-tbl-wrap.is-mob-cards .ind-tbl{display:none}
  .ind-tbl-wrap.is-mob-cards .p2-mob-cards{display:flex;flex-direction:column;gap:9px}
  .p2-mc{
    background:rgba(255,255,255,.92);border:1px solid rgba(255,255,255,.96);border-left:3.5px solid transparent;
    border-radius:14px;padding:12px 13px;display:flex;flex-direction:column;gap:9px;cursor:pointer;
    box-shadow:0 4px 14px -6px rgba(15,23,42,.08);
  }
  .p2-mc.is-warn{border-left-color:var(--warn);background:rgba(255,251,235,.95)}
  .p2-mc.is-ng{border-left-color:var(--ng);background:rgba(254,242,242,.95)}
  html[data-ui="industrial"] .p2-mc{background:#ffffff;border:1px solid #d8dfe8;border-left:3px solid transparent;border-radius:6px;box-shadow:none}
  html[data-ui="industrial"] .p2-mc.is-warn{border-left-color:#a16207;background:#fdfaf0}
  html[data-ui="industrial"] .p2-mc.is-ng{border-left-color:#b91c1c;background:#fdf3f3}
  .p2-mc-top{display:flex;align-items:center;justify-content:space-between;gap:8px}
  .p2-mc-name{display:flex;align-items:center;gap:6px;min-width:0;flex:1;font-weight:800;font-size:14.5px;color:var(--navy)}
  .p2-mc-name span:last-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .p2-mc-hero{display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex-wrap:wrap}
  .p2-mc-val{font-size:21px;font-weight:900;color:var(--navy);letter-spacing:-.02em;line-height:1.1}
  .p2-mc-val small{font-size:12px;font-weight:700;color:var(--muted);margin-left:3px}
  .p2-mc-val.is-warn{color:#b45309}.p2-mc-val.is-ng{color:#dc2626}
  .p2-mc-spec{font-size:12.5px;font-weight:600;color:#64748b}
  .p2-mc-gauge .p2-gauge-svg{width:100%;height:22px}
  .p2-mc-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;color:#64748b;padding-top:2px}
  .p2-mc-loc{color:var(--blue);font-weight:700;flex-shrink:0}
  .ind-tbl-wrap{max-height:none;-webkit-overflow-scrolling:touch}
  .ind-tbl{font-size:12.5px}
  .ind-tbl th,.ind-tbl td{padding:7.5px 9px}

  /* 定位预览弹窗：手机端右上角固定关闭 ×，底部通栏跳转按钮 */
  .tbl-loc-pop{
    left:10px!important;right:10px!important;top:50%!important;transform:translateY(-50%)!important;
    width:auto!important;max-width:none!important;max-height:82vh;overflow-y:auto;z-index:82;padding:12px;
  }
  .tlp-head{flex-wrap:nowrap;align-items:center;margin-bottom:10px}
  .tlp-title{flex:1;min-width:0;font-size:13.5px;flex-wrap:wrap;gap:5px}
  .tlp-acts .tlp-jump{display:none}
  .tlp-grid{grid-template-columns:1fr;gap:8px}
  .tlp-cvs,.tlp-empty{height:146px}
  .tlp-foot-mob{display:block;margin-top:10px}
  .tlp-foot-mob .tlp-jump{width:100%;height:36px;font-size:13px;border-radius:8px;display:inline-flex;align-items:center;justify-content:center}
  html[data-ui="industrial"] .tlp-foot-mob .tlp-jump{border-radius:5px}

  /* 第 3 页选型（手机端极简官网风：居中巨幅产品 + 极简 3 行排版，零卡片拥挤） */
  #slide-2{padding:0 0 20px!important;background:#ffffff!important}
  .p3-nav{height:44px;padding:0 14px;position:sticky;top:0}
  .p3-nav-brand{display:none}
  .p3-nav-tabs{width:100%;justify-content:space-around;gap:8px}
  .p3-nav-tabs button{padding:11px 4px;font-size:12.5px}
  .p3-poster{min-height:calc(100vh - 144px)}
  .p3-hero{grid-template-columns:1fr;padding:12px 20px 44px;gap:18px;text-align:center}
  .p3-hero-art{min-height:0;padding-top:4px}
  .p3-hero-img{max-height:46vh}
  .p3-hero-shadow{width:160px;bottom:0}
  .p3-hero-copy{align-items:center;padding-left:0}
  .p3-title{font-size:30px;justify-content:center;gap:8px}
  .p3-sub{font-size:16px;margin-top:8px}
  .p3-acts{justify-content:center;gap:22px;margin-top:18px}
  .p3-link-primary,.p3-link-sec{font-size:15px}
  .p3-scroll-cue{bottom:10px;font-size:11.5px}
  .p3-keynote{padding:36px 18px}
  .p3-keynote-in{grid-template-columns:1fr;gap:24px}
  .p3-kn-num{font-size:32px}
  .p3-solo-sec{padding:28px 16px 40px}
  .p3-solo-head{margin-bottom:16px;gap:6px}
  .p3-solo-head h3{font-size:22px}
  .p3-solo-sub{font-size:13px}
  .p3-solo-acts{display:none}
  .rp3d-wrap{height:auto;min-height:210px;border-radius:14px}
  .rp3d-cover{position:relative;padding:22px 16px;gap:8px}
  .rp3d-cover-title{font-size:15.5px}
  .rp3d-cover-sub{font-size:12px}
  .rp3d-launch-btn,.rp3d-launch-sec{padding:8px 16px;font-size:12.5px}
  .rp3d-wrap:not(.is-ready) .rp3d-frame{display:none}
  .deck-slide.rp3d-fs-active .rp3d-wrap.is-ready .rp3d-cover{display:none}
  .p3-details-band{padding:32px 18px 44px}
  .p3-details-in{gap:32px}
  .kpi-strip{grid-template-columns:repeat(2,minmax(0,1fr));gap:18px 14px;padding-top:14px}
  .kpi .v{font-size:17px}
  .kpi .v.v-text{font-size:13px}
  .p3-bento{grid-template-columns:1fr;gap:20px;padding-top:16px}
  .p3-bento-c h4{font-size:15.5px}
  .p3-bento-c p{font-size:13px}
  .p3-spec-head h3{font-size:19px}
  .spec-grid{grid-template-columns:1fr;margin-top:14px}
  .spec-c{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding:12px 0}
  .spec-c strong{margin-top:0;font-size:13.5px;text-align:right}
  .p3-alt-hero{min-height:0;padding:28px 18px 20px}
  .p3-alt-hero h1{font-size:26px}
  .p3-alt-hero p{font-size:14px}

  /* 第 4 页维护：去外框，4 卡片呼吸舒展 + 底部足量留白防遮挡 */
  .maint-grid{grid-template-columns:1fr;gap:10px}
  .maint-card{padding:13px 14px;border-radius:12px}
  .maint-ico{width:32px;height:32px}
  .maint-card h3{font-size:14px}
  .maint-card p{font-size:12.5px;line-height:1.65}
  .maint-foot{flex-direction:column;align-items:flex-start;gap:4px;padding:11px 13px;font-size:11.5px;margin-bottom:8px}
  .lb-tip{display:none!important}
  .lb-top{padding:8px 10px;font-size:12.5px}
}
@media(max-width:440px){
  .rp-zval{display:none!important}
  .mtb-sub{display:none}
}
/* 手机横屏（如 844×390）：收起底栏释放纵高，4 页入口并入 38px 顶栏，双图左右并排 */
@media(max-height:500px) and (max-width:920px){
  .mob-top-bar{height:38px;padding:0 10px}
  .mob-land-tabs{display:inline-flex}
  .mob-bottom-nav{display:none!important}
  .deck-viewport{top:38px;bottom:0}
  .dual-wrap{flex-direction:row;gap:8px}
  .rp-pane{flex:1 1 50%!important;height:clamp(200px,60vh,285px)!important}
  .dual-wrap.single .rp-pane,.dual-wrap.view-left .rp-pane-left,.dual-wrap.view-right .rp-pane-right{flex:1 1 100%!important;height:clamp(220px,66vh,310px)!important}
  .dual-wrap.view-left .rp-pane-right,.dual-wrap.view-right .rp-pane-left{flex:0 0 0%!important;width:0;height:0!important}
  .dim-drawer{bottom:10px;max-height:80vh}
  .tlp-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  .tlp-cvs,.tlp-empty{height:126px}
}

/* ==========================================================================
   JONVIS 官方皇家蓝 PPTX 演示报告规范（大字号高可读 · 去冗余小字）
   #1B56B5 皇家蓝 × #0EA5E9 光学青 × #FFFFFF 纯白建筑网格 + 48px 常驻底部导航栏
   ========================================================================== */
:root{
  --brand-blue:#1b56b5;--brand-blue-dark:#133e87;--brand-blue-soft:#ebf2fc;
  --brand-cyan:#0ea5e9;--brand-cyan-soft:#e0f2fe;
  --rule:#dce4f0;--rule-strong:#cbd5e1;--bg-soft:#f5f7fa;--foot-h:48px;
}
html[data-ui="industrial"]{
  --brand-blue:#182230;--brand-blue-dark:#0f172a;--brand-blue-soft:#eef2f7;
  --brand-cyan:#0284c7;--brand-cyan-soft:#e0f2fe;
}
body{background:#e8eef5;background-image:none;font-size:15px}
.slide-accent-bar{
  height:4px;flex-shrink:0;
  background:linear-gradient(90deg,var(--brand-blue) 0%,var(--brand-blue) 74%,var(--brand-cyan) 74%,var(--brand-cyan) 100%);
}
.slide-hd{
  padding:13px 32px 11px;border-bottom:1px solid var(--rule);background:#ffffff;
  display:flex;align-items:center;justify-content:space-between;gap:16px;flex-shrink:0;
}
.slide-hd.compact{padding:8px 24px}
.slide-hd-left{display:flex;flex-direction:column;min-width:0}
.slide-kicker{font-family:Consolas,"Cascadia Mono",monospace;font-size:12px;font-weight:700;letter-spacing:.08em;color:var(--brand-blue);line-height:1.2}
.slide-h2{margin:2px 0 0;font-size:22px;font-weight:800;color:#0f172a;letter-spacing:-.01em;line-height:1.2}
.slide-hd.compact .slide-h2{font-size:18px}
.slide-cyan-bar{width:44px;height:3.5px;background:var(--brand-cyan);margin-top:5px}
.slide-hd.compact .slide-cyan-bar{display:none}
.slide-hd-right{display:flex;align-items:center;gap:14px;flex-shrink:0}
.slide-logo{height:22px;width:auto;object-fit:contain;display:block}
.slide-body{
  flex:1;min-height:0;overflow-y:auto;padding:18px 32px 20px;
  display:flex;flex-direction:column;gap:14px;background:#ffffff;
}
.slide-body.flush{padding:0;gap:0;overflow:hidden}
#p3-scroll{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;background:#ffffff}
.deck-slide{padding:0!important;display:flex;flex-direction:column;overflow:hidden;background:#ffffff}

/* 桌面端切换为 PPTX 满屏演示框 + 48px 皇家蓝常驻底栏 */
@media(min-width:861px){
  .top-nav-bar,.top-nav-tab,.deck-arrow,.home-wheel-foot{display:none!important}
  .deck-viewport{top:0!important;left:0;right:0;bottom:var(--foot-h)!important;height:auto!important;background:#ffffff}
  .deck-footer{
    position:fixed;left:0;right:0;bottom:0;height:var(--foot-h);z-index:80;
    background:var(--brand-blue);color:#ffffff;padding:0 20px;
    display:flex;align-items:center;justify-content:space-between;gap:12px;
    box-shadow:0 -2px 10px rgba(15,23,42,.12);
  }
  .df-left{display:flex;align-items:center;gap:12px;min-width:0}
  .df-toc-btn{
    display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:3px;
    background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.28);
    color:#ffffff;font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap;flex-shrink:0;
  }
  .df-toc-btn:hover,.df-toc-btn.open{background:rgba(255,255,255,.28)}
  .df-corp{font-size:13px;font-weight:500;color:rgba(255,255,255,.90);white-space:nowrap}
  @media(max-width:1280px){.df-corp{display:none}}
  .df-stages{display:flex;align-items:center;gap:4px;min-width:0;overflow-x:auto;scrollbar-width:none}
  .df-stages::-webkit-scrollbar{display:none}
  .df-stage-btn{
    position:relative;padding:7px 11px;font-size:13.5px;font-weight:600;border:none;background:transparent;
    color:rgba(255,255,255,.78);white-space:nowrap;flex-shrink:0;border-radius:2px;cursor:pointer;
    transition:color .14s,background .14s;
  }
  .df-stage-btn:hover{color:#fff;background:rgba(255,255,255,.12)}
  .df-stage-btn.active{color:#fff;font-weight:700;background:rgba(255,255,255,.18)}
  .df-stage-btn.active::after{content:"";position:absolute;left:8px;right:8px;bottom:0;height:3px;background:#38bdf8}
  .df-right{display:flex;align-items:center;gap:7px;flex-shrink:0}
  .df-nav-btn{
    display:inline-flex;align-items:center;gap:5px;padding:6px 13px;border-radius:3px;cursor:pointer;
    background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.26);
    color:#fff;font-size:13px;font-weight:700;white-space:nowrap;transition:all .14s;
  }
  .df-nav-btn:hover:not(:disabled){background:#fff;color:var(--brand-blue)}
  .df-nav-btn:disabled{opacity:.38;cursor:not-allowed}
  .df-nav-btn.next-pri{background:var(--brand-cyan);border-color:#38bdf8;color:#fff}
  .df-nav-btn.next-pri:hover:not(:disabled){background:#fff;color:var(--brand-blue)}
  .df-counter{font-family:Consolas,"Cascadia Mono",monospace;font-size:13px;font-weight:700;color:#e0f2fe;padding:0 6px;white-space:nowrap}
  .df-icon-btn{
    padding:6px 11px;border-radius:3px;border:1px solid rgba(255,255,255,.26);
    background:rgba(255,255,255,.10);color:#fff;font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap;
  }
  .df-icon-btn:hover{background:rgba(255,255,255,.24)}
}
@media(max-width:860px){
  .deck-footer,.toc-drawer,.slide-accent-bar,.slide-hd,.cover-top-strip{display:none!important}
  .deck-slide{overflow-y:auto!important}
  .slide-body{overflow:visible!important;padding:10px 10px 26px!important}
  .slide-body.flush{padding:0!important;overflow:visible!important}
  #p3-scroll{overflow:visible!important}
  html[data-ui="minimal"] .mbn-btn.active{color:#1b56b5;background:#ebf2fc}
  html[data-ui="minimal"] .mob-top-bar{border-bottom:2px solid #1b56b5}
}

/* 左下角弹出式 5 页目录抽屉 */
.toc-drawer{
  position:fixed;left:16px;bottom:calc(var(--foot-h) + 10px);width:min(420px,calc(100vw - 32px));
  max-height:calc(100vh - 110px);background:#fff;border:1px solid var(--brand-blue);border-top:3px solid var(--brand-blue);
  box-shadow:0 18px 44px rgba(15,23,42,.22);z-index:150;display:flex;flex-direction:column;
  opacity:0;visibility:hidden;transform:translateY(12px);
  transition:opacity .2s ease,transform .22s var(--ease),visibility 0s linear .22s;
}
.toc-drawer.open{opacity:1;visibility:visible;transform:none;transition:opacity .2s ease,transform .22s var(--ease),visibility 0s linear 0s}
.toc-drawer-hd{padding:12px 16px;border-bottom:1px solid var(--rule);display:flex;align-items:center;justify-content:space-between;background:var(--bg-soft)}
.toc-drawer-hd strong{font-size:14.5px;color:#0f172a}
.toc-drawer-close{padding:4px 10px;border:1px solid var(--rule-strong);border-radius:3px;background:#fff;font-size:13px;font-weight:700;color:#334155;cursor:pointer}
.toc-drawer-close:hover{border-color:var(--brand-blue);color:var(--brand-blue)}
.toc-drawer-list{overflow-y:auto;padding:8px;display:flex;flex-direction:column;gap:4px}
.toc-drawer-item{
  display:grid;grid-template-columns:36px 1fr auto;align-items:center;gap:10px;
  padding:11px 12px;border-radius:2px;text-align:left;border:1px solid transparent;background:transparent;cursor:pointer;
}
.toc-drawer-item:hover{background:var(--brand-blue-soft);border-color:rgba(27,86,181,.24)}
.toc-drawer-item.active{background:var(--brand-blue);color:#fff}
.toc-drawer-num{font-family:Consolas,monospace;font-size:13px;font-weight:800;color:var(--brand-blue)}
.toc-drawer-item.active .toc-drawer-num{color:#bae6fd}
.toc-drawer-name{font-size:14.5px;font-weight:700}
.toc-drawer-tag{font-family:Consolas,monospace;font-size:12px;font-weight:700;padding:2px 8px;border:1px solid var(--rule-strong);color:#475569;border-radius:2px}
.toc-drawer-item.active .toc-drawer-tag{border-color:rgba(255,255,255,.4);color:#e0f2fe}

/* Slide 0：皇家蓝 PPTX 封面（高字号 · 极简零碎小字） */
.cover-top-strip{
  padding:10px 32px;border-bottom:1px solid var(--rule);background:var(--bg-soft);
  display:flex;align-items:center;justify-content:space-between;gap:16px;flex-shrink:0;
}
.cover-brand-row{display:flex;align-items:center;gap:14px}
.cover-logo{height:26px;width:auto;object-fit:contain;display:block}
.cover-model-badge{
  padding:3px 10px;border:1px solid var(--rule-strong);background:#fff;
  font-family:Consolas,monospace;font-size:13px;font-weight:700;color:var(--brand-blue);border-radius:2px;
}
.cover-meta-chips{display:flex;align-items:center;gap:20px;font-size:14px;color:#475569}
.cover-meta-chips strong{color:#0f172a;font-weight:700;margin-left:5px}
.cover-grid{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1.28fr) minmax(350px,.84fr);overflow:hidden}
.cover-left{
  padding:26px 36px 22px;border-right:1px solid var(--rule);background:#fff;
  display:flex;flex-direction:column;justify-content:space-between;gap:16px;overflow-y:auto;
}
.cover-kicker{
  display:inline-flex;align-items:center;font-size:13px;font-weight:800;letter-spacing:.06em;
  color:var(--brand-blue);background:var(--brand-blue-soft);padding:5px 12px;
  border-left:3px solid var(--brand-cyan);width:fit-content;
}
.cover-title{margin:12px 0 0;font-size:clamp(28px,2.8vw,38px);font-weight:800;color:#0f172a;line-height:1.18;letter-spacing:-.02em}
.cover-title .line-2{display:block;color:var(--brand-blue);margin-top:4px}
.cover-verdict{
  margin-top:14px;display:flex;align-items:center;gap:11px;padding:11px 16px;
  background:#e9f7ef;border:1px solid rgba(13,122,67,.28);border-left:4px solid #0d7a43;
  font-size:15px;font-weight:700;color:#0f172a;border-radius:2px;
}
.cover-verdict.is-warn{background:#fef5e6;border-color:rgba(180,83,9,.28);border-left-color:#b45309}
.cover-verdict.is-ng{background:#fdecec;border-color:rgba(200,30,30,.28);border-left-color:#c81e1e}
.cv-dot{width:9px;height:9px;border-radius:50%;background:#0d7a43;flex:none}
.cover-verdict.is-warn .cv-dot{background:#b45309}
.cover-verdict.is-ng .cv-dot{background:#c81e1e}
.metric-strip{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
.metric-cell{
  background:var(--bg-soft);border:1px solid var(--rule);border-top:3px solid var(--brand-blue);
  padding:14px 15px;border-radius:2px;text-align:left;display:flex;flex-direction:column;gap:5px;
}
.metric-cell:nth-child(2){border-top-color:var(--brand-cyan)}
button.metric-cell.is-link{cursor:pointer;transition:background .14s,border-color .14s}
button.metric-cell.is-link:hover{background:var(--brand-blue-soft);border-color:var(--brand-blue)}
.metric-val{font-family:Consolas,"Cascadia Mono",monospace;font-size:26px;font-weight:800;color:#0f172a;line-height:1.1;white-space:nowrap}
.metric-val.is-range{font-size:clamp(14px,1.08vw,16px);padding-top:6px}
.metric-val .unit{font-size:13px;font-weight:600;color:#475569;margin-left:3px}
.metric-lbl{font-size:13.5px;font-weight:600;color:#475569;line-height:1.3}
.toc-box{border:1px solid var(--rule);background:#fff;border-radius:2px;overflow:hidden}
.toc-box-hd{
  padding:9px 16px;background:var(--brand-blue);color:#fff;
  display:flex;justify-content:space-between;align-items:center;font-size:13.5px;font-weight:700;
}
.toc-grid{display:grid;grid-template-columns:1fr 1fr;gap:1px;background:var(--rule)}
.toc-card{
  background:#fff;padding:13px 16px;display:flex;align-items:center;gap:12px;
  text-align:left;border:none;cursor:pointer;transition:background .14s;
}
.toc-card:hover{background:var(--brand-blue-soft)}
.toc-num{
  width:30px;height:30px;flex-shrink:0;background:var(--brand-blue);color:#fff;border-radius:2px;
  font-family:Consolas,monospace;font-size:13px;font-weight:800;display:flex;align-items:center;justify-content:center;
}
.toc-card.is-3d .toc-num{background:var(--brand-cyan)}
.toc-card-main{display:flex;align-items:center;justify-content:space-between;gap:8px;flex:1;min-width:0}
.toc-card-name{font-size:15px;font-weight:700;color:#0f172a;white-space:nowrap}
.toc-tag{font-size:12.5px;font-weight:600;padding:2px 8px;border:1px solid rgba(14,165,233,.45);color:var(--brand-blue);background:var(--brand-cyan-soft);border-radius:2px;white-space:nowrap}
.cover-right{padding:22px 28px;background:var(--bg-soft);display:flex;flex-direction:column;justify-content:space-between;gap:14px;min-height:0}
.hero-plate{flex:1;min-height:0;background:#fff;border:1px solid var(--rule-strong);display:flex;flex-direction:column;overflow:hidden;border-radius:2px}
.hero-plate-hd{padding:10px 16px;border-bottom:1px solid var(--rule);display:flex;justify-content:space-between;align-items:center;font-size:13.5px;font-weight:700;color:#0f172a;background:#fff}
.hero-plate-stage{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:14px;cursor:pointer;background:#fff;overflow:hidden}
.hero-plate-stage img{max-width:100%;max-height:100%;object-fit:contain}
.hero-plate-ft{padding:10px 16px;border-top:1px solid var(--rule);display:flex;justify-content:space-between;align-items:center;gap:10px;background:var(--bg-soft);font-size:13.5px;font-weight:600;color:#334155}
.hero-plate-ft span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cover-cta-row{display:grid;grid-template-columns:1fr 1fr;gap:10px;flex-shrink:0}
.cov-btn{
  height:46px;border-radius:3px;font-size:14.5px;font-weight:700;border:1px solid transparent;
  display:inline-flex;align-items:center;justify-content:center;cursor:pointer;transition:all .14s;white-space:nowrap;
}
.cov-btn-pri{background:var(--brand-blue);color:#fff}
.cov-btn-pri:hover{background:var(--brand-blue-dark)}
.cov-btn-cyan{background:var(--brand-cyan);color:#fff}
.cov-btn-cyan:hover{background:#0284c7}
@media(max-width:860px){
  .cover-grid{display:block!important;flex:none!important;overflow:visible!important}
  .cover-left{padding:16px!important;border-right:none!important;overflow:visible!important;gap:14px!important}
  .metric-strip{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:9px!important}
  .toc-grid{grid-template-columns:1fr!important}
  .cover-right{padding:14px 16px 24px!important;flex:none!important}
  .hero-plate{flex:none!important}
  .hero-plate-stage{min-height:190px}
  .cover-cta-row{grid-template-columns:1fr!important}
}

/* Slide 1：图纸对照框与工具栏皇家蓝对齐 */
html[data-ui="minimal"] .card.hero-stage,html[data-ui="industrial"] .card.hero-stage{
  flex:1;min-height:0;border:none!important;border-radius:0!important;padding:8px 12px 10px!important;background:var(--bg-soft)!important;box-shadow:none!important;
}
html[data-ui="minimal"] .rp-pane,html[data-ui="industrial"] .rp-pane{
  border-radius:2px!important;border:1px solid var(--rule-strong)!important;box-shadow:none!important;
}
html[data-ui="minimal"] .rp-pane-head{
  background:#f5f7fa!important;border-bottom:1px solid var(--rule)!important;position:relative;padding-left:14px!important;font-size:13.5px!important;
}
html[data-ui="minimal"] .rp-pane-head::before{content:"";position:absolute;left:0;top:5px;bottom:5px;width:3px;background:var(--brand-blue)}
html[data-ui="minimal"] .rp-pane-right .rp-pane-head::before{background:var(--brand-cyan)}
html[data-ui="minimal"] .rp-pane-right .rp-stage{background:#0a0e16!important}
html[data-ui="minimal"] .rp-zbtn,html[data-ui="minimal"] .rp-zoom-btn,html[data-ui="minimal"] .rp-sync-btn{border-radius:2px!important;font-size:12.5px!important}
html[data-ui="minimal"] .dim-dd-btn{border-radius:2px!important;background:var(--brand-blue)!important;font-size:12.5px!important;height:26px!important}
html[data-ui="minimal"] .spc-edge-dock{border-radius:2px!important;background:var(--brand-blue)!important;border:1px solid var(--brand-cyan)!important;font-size:13px!important;bottom:10px!important}
html[data-ui="minimal"] .spc-sheet{border-radius:2px!important;border:1px solid var(--brand-blue)!important;border-top:3px solid var(--brand-blue)!important}
html[data-ui="minimal"] .hero-card{border-radius:2px!important}
html[data-ui="minimal"] .dim-panel-box{border-radius:2px!important;border:1px solid var(--brand-blue)!important;border-top:3px solid var(--brand-blue)!important}
html[data-ui="minimal"] .dim-row{border-radius:2px!important;font-size:14px}

/* Slide 2：皇家蓝表头 + 大字高对比数据表 */
html[data-ui="minimal"] .p2-hero,html[data-ui="industrial"] .p2-hero{
  border-radius:2px!important;border:1px solid var(--rule)!important;border-top:3px solid var(--brand-blue)!important;
  background:var(--bg-soft)!important;box-shadow:none!important;margin-top:0!important;padding:15px 20px!important;
}
html[data-ui="minimal"] .p2-rate-val{font-size:32px!important}
html[data-ui="minimal"] .p2-rate-cnt,html[data-ui="minimal"] .p2-focus-title,html[data-ui="minimal"] .p2-cap-lbl{font-size:14px!important}
html[data-ui="minimal"] .p2-alert-chip{font-size:13.5px!important;border-radius:2px!important}
html[data-ui="minimal"] .p2-seg-lite{border-radius:2px!important}
html[data-ui="minimal"] .p2-seg-lite button{border-radius:2px!important;font-size:13.5px!important;padding:5px 13px!important}
html[data-ui="minimal"] .p2-search input{border-radius:2px!important;font-size:13.5px!important;height:34px!important}
html[data-ui="minimal"] .ind-tbl-wrap,html[data-ui="industrial"] .ind-tbl-wrap{
  border-radius:2px!important;border:1px solid var(--rule-strong)!important;box-shadow:none!important;max-height:none!important;flex:1;min-height:240px;
}
html[data-ui="minimal"] .ind-tbl th,html[data-ui="industrial"] .ind-tbl th{
  background:var(--brand-blue)!important;color:#ffffff!important;font-size:14px!important;font-weight:700!important;
  padding:12px 14px!important;border-bottom:2px solid var(--brand-blue-dark)!important;
}
html[data-ui="minimal"] .ind-tbl th.th-sort:hover,html[data-ui="industrial"] .ind-tbl th.th-sort:hover{background:var(--brand-blue-dark)!important;color:#e0f2fe!important}
html[data-ui="minimal"] .ind-tbl th.th-sort.is-on,html[data-ui="industrial"] .ind-tbl th.th-sort.is-on{color:#bae6fd!important}
html[data-ui="minimal"] .ind-tbl td{font-size:14.5px!important;padding:12px 14px!important;border-bottom:1px solid var(--rule)!important}
html[data-ui="minimal"] .p2-name-txt{font-size:15px!important}
html[data-ui="minimal"] .p2-hero-num{font-size:16px!important}
html[data-ui="minimal"] .p2-nom-cell,html[data-ui="minimal"] .p2-r-val,html[data-ui="minimal"] .p2-ok-quiet{font-size:14px!important}
html[data-ui="minimal"] .p2-r-pct{font-size:13px!important}

/* Slide 3：3D 展厅与皇家蓝参数对照表 */
.p3-cta-btn{
  height:42px;padding:0 22px;border-radius:3px;font-size:14.5px;font-weight:700;cursor:pointer;
  border:1px solid transparent;display:inline-flex;align-items:center;gap:6px;transition:all .14s;
}
.p3-cta-btn.pri{background:var(--brand-blue);color:#fff}
.p3-cta-btn.pri:hover{background:var(--brand-blue-dark)}
.p3-cta-btn.sec{background:var(--brand-cyan);color:#fff}
.p3-cta-btn.sec:hover{background:#0284c7}
.p3-series-inline{display:inline-flex;align-items:center;gap:4px}
.p3-series-inline button{
  padding:6px 14px;border:1px solid var(--rule-strong);border-radius:2px;background:#fff;
  font-size:13.5px;font-weight:700;color:#334155;cursor:pointer;transition:all .14s;
}
.p3-series-inline button:hover{border-color:var(--brand-blue);color:var(--brand-blue)}
.p3-series-inline button.active{background:var(--brand-blue);border-color:var(--brand-blue);color:#fff}
html[data-ui="minimal"] .p3-subbar{top:0!important;background:var(--bg-soft)!important;border-bottom:1px solid var(--rule)!important}
html[data-ui="minimal"] .p3-var-btn{border-radius:2px!important;font-size:13px!important}
html[data-ui="minimal"] .p3-var-btn.active{background:var(--brand-blue)!important;border-color:var(--brand-blue)!important}
html[data-ui="minimal"] .p3-poster{min-height:calc(100vh - 150px)!important}
html[data-ui="minimal"] .p3-kn-lbl{font-size:14.5px!important;color:#334155!important}
html[data-ui="minimal"] .p3-bento-c p{font-size:14.5px!important}
html[data-ui="minimal"] .p3-cmp-tbl th{background:var(--brand-blue)!important;color:#fff!important;font-size:13.5px!important}
html[data-ui="minimal"] .p3-cmp-tbl td{font-size:14px!important}
html[data-ui="minimal"] .rp3d-wrap{border-radius:2px!important;border:1px solid var(--rule-strong)!important;box-shadow:none!important}
html[data-ui="minimal"] .rp3d-launch-btn{border-radius:3px!important;background:var(--brand-blue)!important}
html[data-ui="minimal"] .rp3d-launch-sec{border-radius:3px!important}

/* Slide 4：2×2 大字号维护说明卡片 */
.maint-grid-v2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;flex:1;align-content:start}
.maint-card-v2{
  background:#fff;border:1px solid var(--rule);border-top:3px solid var(--brand-blue);
  border-radius:2px;padding:24px 26px;display:flex;flex-direction:column;gap:12px;
}
.maint-card-v2:nth-child(even){border-top-color:var(--brand-cyan)}
.mc2-head{display:flex;align-items:center;gap:12px}
.mc2-num{
  width:34px;height:34px;flex:none;background:var(--brand-blue);color:#fff;border-radius:2px;
  font-family:Consolas,monospace;font-size:14px;font-weight:800;display:grid;place-items:center;
}
.maint-card-v2:nth-child(even) .mc2-num{background:var(--brand-cyan)}
.mc2-head h3{margin:0;font-size:18px;font-weight:800;color:#0f172a}
.maint-card-v2 p{margin:0;font-size:15px;line-height:1.7;color:#334155}
.maint-foot-v2{
  padding:13px 20px;background:var(--bg-soft);border:1px solid var(--rule);border-left:4px solid var(--brand-blue);
  border-radius:2px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;
  font-size:14.5px;color:#0f172a;margin-top:auto;
}
@media(max-width:860px){.maint-grid-v2{grid-template-columns:1fr!important}}
body.rp3d-expanded .deck-footer,body.rp3d-expanded .toc-drawer,body.rp3d-expanded .slide-hd,body.rp3d-expanded .slide-accent-bar{display:none!important}
body.rp3d-expanded .deck-viewport{bottom:0!important}
</style>
</head>
<body>
<!-- 顶部居中液态玻璃导航（默认收起为下拉箭头，鼠标靠近自动展开 5 页导航） -->
<nav class="top-nav-bar" id="rp-top-nav" aria-label="报告页面导航">
  <div class="tn-brand">
    <span class="tn-title">${esc(customer)} · ${esc(sample)}</span>
    <span class="tn-sub">${esc(modelKey)} · ${esc(dateStr)}</span>
  </div>
  <div class="tn-tabs" id="tn-tabs">
    <button type="button" class="tn-tab active" data-page="0">首页总览</button>
    <button type="button" class="tn-tab" data-page="1">1 · 图纸对照</button>
    <button type="button" class="tn-tab" data-page="2">2 · 检测数据表</button>
    <button type="button" class="tn-tab" data-page="3">3 · 选型与3D</button>
    <button type="button" class="tn-tab" data-page="4">4 · 维护与边界</button>
  </div>
  <div class="tn-style-seg" id="tn-style-seg" title="切换界面视觉风格（极简亮白 / 工业冷静）">
    <button type="button" class="tn-style-btn${uiStyle === "minimal" ? " active" : ""}" data-ui="minimal">极简亮白</button>
    <button type="button" class="tn-style-btn${uiStyle === "industrial" ? " active" : ""}" data-ui="industrial">工业冷静</button>
  </div>
  <span class="tn-wheel-tip" title="鼠标滚轮上下滚动即可切换页面">↕ 滚轮翻页</span>
  <button type="button" class="glass-pin-btn" id="tn-pin" title="固定 / 取消固定顶部导航">📌</button>
</nav>
<button type="button" class="top-nav-tab" id="rp-top-tab" title="鼠标靠近或点击展开导航菜单 · 支持滚轮上下翻页">
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 6l4.5 4.5L12.5 6"/></svg>
  <span class="tn-pg" id="tn-pg-ind">1/5 · 滚轮翻页</span>
</button>

<!-- 移动端专属极简顶栏 + 横屏内联导航 + 底部 5 页拇指导航（桌面端完全隐藏） -->
<header class="mob-top-bar" id="mob-top-bar">
  <div class="mtb-brand">
    <span class="mtb-title">${esc(customer)} · ${esc(sample)}</span>
    <span class="mtb-sub">${esc(modelKey)}</span>
  </div>
  <div class="mob-land-tabs" id="mob-land-tabs">
    <button type="button" class="active" data-page="0">首页</button>
    <button type="button" data-page="1">对照</button>
    <button type="button" data-page="2">数据</button>
    <button type="button" data-page="3">选型</button>
    <button type="button" data-page="4">维护</button>
  </div>
  <button type="button" class="mtb-ui-btn" id="mob-ui-toggle" title="切换极简亮白 / 工业冷静风格"><svg class="svg-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="8" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/></svg><span id="mob-ui-lbl">${uiStyle === "industrial" ? "工业冷静" : "极简亮白"}</span></button>
</header>
<nav class="mob-bottom-nav" id="mob-bottom-nav" aria-label="移动端页面切换">
  <button type="button" class="mbn-btn active" data-page="0"><svg class="svg-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/></svg><span>首页</span></button>
  <button type="button" class="mbn-btn" data-page="1"><svg class="svg-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="8" height="16" rx="1.5"/><rect x="13" y="4" width="8" height="16" rx="1.5"/></svg><span>对照</span></button>
  <button type="button" class="mbn-btn" data-page="2"><svg class="svg-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M3 10h18M9 4v16"/></svg><span>数据</span></button>
  <button type="button" class="mbn-btn" data-page="3"><svg class="svg-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"/><circle cx="12" cy="12" r="3.5"/><path d="M12 4v2M12 18v2M4 12h2M18 12h2"/></svg><span>选型</span></button>
  <button type="button" class="mbn-btn" data-page="4"><svg class="svg-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z"/><path d="M9.5 12.2l1.8 1.8 3.6-3.8"/></svg><span>维护</span></button>
</nav>
<div class="mob-sheet-backdrop" id="mob-sheet-backdrop"></div>

<!-- 左右边缘轻盈翻页按钮 -->
<button type="button" class="deck-arrow deck-arrow-l is-hidden" id="deck-prev" title="上一页 (←)">‹</button>
<button type="button" class="deck-arrow deck-arrow-r" id="deck-next" title="下一页 (→)">›</button>

<div class="deck-viewport" id="deck-vp">
  <div class="deck-track" id="deck-track">

    <!-- ==================== 第 0 页：JONVIS 皇家蓝 PPTX 封面与目录 ==================== -->
    <div class="deck-slide" id="slide-home">
      <div class="slide-accent-bar"></div>
      <div class="cover-top-strip">
        <div class="cover-brand-row">
          ${jonvisLogoSrc ? `<img class="cover-logo" src="${jonvisLogoSrc}" alt="JONVIS 匠选"/>` : `<strong>JONVIS 匠选</strong>`}
          <span class="cover-model-badge">${esc(modelInfo.code)}</span>
        </div>
        <div class="cover-meta-chips">
          <span>客户<strong>${esc(customer)}</strong></span>
          <span>日期<strong class="mono">${esc(dateStr)}</strong></span>
        </div>
      </div>

      <div class="cover-grid">
        <div class="cover-left">
          <div>
            <div class="cover-kicker">JONVIS 光学精密检测方案报告</div>
            <h1 class="cover-title">
              <span>${esc(customer)}</span>
              <span class="line-2">${esc(sample)}</span>
            </h1>
            <div class="cover-verdict ${overall.verdictCls}">
              <span class="cv-dot"></span>
              <span>${esc(overall.verdictTitle)}${overall.maxTrials >= 2 ? ` · ${overall.maxTrials} 次极差 ${esc(overall.rangeTxt)}` : ""}</span>
            </div>
          </div>

          <div class="metric-strip">
            <div class="metric-cell">
              <div class="metric-val" style="color:${overall.ngCount > 0 ? "#c81e1e" : (overall.warnCount > 0 ? "#b45309" : "#0d7a43")};">${overall.passRate}%</div>
              <div class="metric-lbl">一次合格率 · ${overall.okCount}/${overall.totalItems} 项</div>
            </div>
            <button type="button" class="metric-cell is-link"${overall.tightestTolItem ? ` data-go-item="${overall.tightestTolItem.index}" title="点击直达第 1 页定位到该项"` : ""}>
              <div class="metric-val" style="color:${overall.tightestTone === "ng" ? "#c81e1e" : (overall.tightestTone === "warn" ? "#b45309" : "#0d7a43")};">${overall.tightestTolPct != null ? `${overall.tightestTolPct}%` : "—"}</div>
              <div class="metric-lbl">${overall.tightestTolItem ? `最严公差 · #${overall.tightestTolItem.index} ${esc(overall.tightestTolItem.name)} →` : "最严公差"}</div>
            </button>
            <button type="button" class="metric-cell is-link"${overall.attentionItems.length ? ` data-go-item="${overall.attentionItems[0].index}"` : ` data-go-page="2"`}>
              <div class="metric-val" style="color:${overall.ngCount > 0 ? "#c81e1e" : (overall.warnCount > 0 ? "#b45309" : "#0d7a43")};">${overall.warnCount} 项异常</div>
              <div class="metric-lbl">${overall.attentionItems.length ? "异常项汇总 · 点击查看 →" : "异常项汇总 · 全项合格"}</div>
            </button>
            <div class="metric-cell">
              <div class="metric-val is-range">${overall.maxTrials >= 2 ? `${esc(String(overall.rangeTxt || "—").replace(/\s*mm$/i, ""))}<span class="unit">mm</span>` : (() => {
                const devs = exportItems.filter(i => i.actual != null && i.nom != null && i.unit === "mm").map(i => Math.abs(i.actual - i.nom));
                return devs.length ? `${Math.max(...devs).toFixed(4)}<span class="unit">mm</span>` : "单次";
              })()}</div>
              <div class="metric-lbl">${overall.maxTrials >= 2 ? `${overall.maxTrials} 次重复性极差` : "最大实测偏差 |Δ|"}</div>
            </div>
          </div>

          <div class="toc-box">
            <div class="toc-box-hd">
              <span>报告目录</span>
              <span class="mono">共 5 页 · 点击或滚轮翻页</span>
            </div>
            <div class="toc-grid">
              <button type="button" class="toc-card" data-go-page="1">
                <span class="toc-num">01</span>
                <div class="toc-card-main"><span class="toc-card-name">图纸与实测对照</span><span class="toc-tag">双屏定位 · SPC</span></div>
              </button>
              <button type="button" class="toc-card" data-go-page="2">
                <span class="toc-num">02</span>
                <div class="toc-card-main"><span class="toc-card-name">实测数据总表</span><span class="toc-tag">共 ${overall.totalItems} 项</span></div>
              </button>
              <button type="button" class="toc-card is-3d" data-go-page="3">
                <span class="toc-num">03</span>
                <div class="toc-card-main"><span class="toc-card-name">推荐机型与 3D 展厅</span><span class="toc-tag">${esc(modelInfo.code)}</span></div>
              </button>
              <button type="button" class="toc-card" data-go-page="4">
                <span class="toc-num">04</span>
                <div class="toc-card-main"><span class="toc-card-name">现场边界与设备维护</span><span class="toc-tag">装夹与保养</span></div>
              </button>
            </div>
          </div>
        </div>

        <div class="cover-right">
          <div class="hero-plate">
            <div class="hero-plate-hd">
              <span class="mono">${esc(modelInfo.code)}</span>
              <span class="toc-tag">${modelInfo.has3d && has3dAsset ? "3D 交互展厅" : "推荐机型"}</span>
            </div>
            <div class="hero-plate-stage" data-go-page="3" title="点击进入推荐机型与 3D 展厅">
              ${heroPosterSrc ? `<img src="${heroPosterSrc}" alt="${esc(modelInfo.title)}"/>` : ""}
            </div>
            <div class="hero-plate-ft">
              <span title="${esc(modelInfo.rangeShort)}">${esc(modelInfo.rangeShort)}</span>
              <span class="mono" style="color:var(--brand-blue);flex-shrink:0;">${overall.faceSummaries.length} 面 · ${overall.totalItems} 项</span>
            </div>
          </div>
          <div class="cover-cta-row">
            <button type="button" class="cov-btn cov-btn-pri" data-go-page="1">开始演示 · 图纸对照 →</button>
            <button type="button" class="cov-btn cov-btn-cyan" data-go-page="${modelInfo.has3d && has3dAsset ? 3 : 2}">${modelInfo.has3d && has3dAsset ? "进入 3D 设备展厅 ↗" : "查看实测数据表 →"}</button>
          </div>
        </div>
      </div>
    </div>

    <!-- ==================== 第 1 页：全屏图纸实测对照 & 超薄三栏 SPC ==================== -->
    <div class="deck-slide slide-stage" id="slide-0">
      <div class="slide-accent-bar"></div>
      <header class="slide-hd compact">
        <div class="slide-hd-left">
          <span class="slide-kicker">01 · BLUEPRINT &amp; MEASUREMENT COMPARE</span>
          <h2 class="slide-h2">图纸与实测对照</h2>
        </div>
        <div class="slide-hd-right">
          ${jonvisLogoSrc ? `<img class="slide-logo" src="${jonvisLogoSrc}" alt="JONVIS 匠选"/>` : ""}
        </div>
      </header>
      <div class="slide-body flush">
      <section class="card hero-stage" id="sec-compare">
        <div class="mob-stage-bar" id="mob-stage-bar">
          ${hasBoth ? `<div class="seg" id="mob-view-seg">
            <button type="button" class="active" data-vm="dual">双图</button>
            <button type="button" data-vm="left">图纸</button>
            <button type="button" data-vm="right">实测</button>
          </div>` : `<span style="font-size:12px;font-weight:800;color:var(--navy);padding-left:4px;">单图对照视图</span>`}
          <div class="mob-bar-r">
            <button type="button" class="mob-act-btn primary" id="mob-dim-btn">☰ 清单 (${exportItems.length})</button>
            <button type="button" class="mob-act-btn" id="mob-reset-btn" title="复位视野">↺</button>
          </div>
        </div>
        <div class="mob-face-row" id="mob-face-row" style="display:none;"><div class="seg" id="mob-face-seg"></div></div>
        <div class="visual-workspace${(bpInline || hasAnyShot) ? "" : " no-visual"}">
          ${(bpInline || hasAnyShot) ? `<div class="dual-wrap${hasBoth ? "" : " single"}" id="rp-dual">
            <div class="rp-pane rp-pane-left" id="rp-pane-left" style="${bpInline ? "" : "display:none"}">
              <div class="rp-pane-head">
                <span class="rp-pane-title" title="共享客户图纸 · ${esc(cs.left.name || "")}"><span class="emo-pfx">📐 </span>图纸 · ${esc(cs.left.name || "")}</span>
                <div class="rp-pane-tools" id="rp-tools-left">
                  ${!hasAnyShot ? `<div class="rp-global-tools" id="rp-global-tools">
                    <div class="seg" id="rp-face-seg"></div>
                    <button type="button" class="rp-sync-btn" id="rp-reset-btn" title="恢复 100% 原始视野">↺ 复位</button>
                    <button type="button" class="dim-dd-btn" id="rp-dim-trigger" aria-expanded="false" title="悬停或点击展开尺寸清单">
                      <span class="dd-dot" id="rp-dd-dot"></span>
                      <span class="dd-lbl" id="rp-dd-lbl">尺寸清单</span>
                      <span class="dd-cnt">${exportItems.length}</span>
                      <span class="dd-chev">▾</span>
                    </button>
                  </div>` : ""}
                  <button type="button" class="rp-zbtn" id="rp-bp-rotl" title="图纸逆时针旋转 90°">↺</button>
                  <button type="button" class="rp-zbtn" id="rp-bp-rotr" title="图纸顺时针旋转 90°">↻</button>
                  <button type="button" class="rp-zbtn" data-zact="out" data-side="left" title="缩小">−</button>
                  <button type="button" class="rp-zbtn rp-zval" id="rp-zval-left" data-zact="reset" data-side="left" title="点击复位 100%">100%</button>
                  <button type="button" class="rp-zbtn" data-zact="in" data-side="left" title="放大">+</button>
                  <button type="button" class="rp-zoom-btn" data-lb="left">全屏</button>
                </div>
              </div>
              <div class="rp-stage" id="rp-stage-left"></div>
              <div class="rp-bp-miss-pill" id="rp-bp-miss-pill"></div>
              <button type="button" class="rp-bp-reset-float" id="rp-bp-reset-float" title="恢复左侧图纸 100% 全图视野（快捷键 ESC）">↺ 复位全图 (ESC)</button>
            </div>
            ${hasBoth ? `<div class="rp-splitter" id="rp-splitter" title="左右拖动调整分屏宽度 · 双击恢复 50:50">
              <div class="rp-split-pill">
                <button type="button" class="rp-split-btn" data-dir="left" title="收起左侧图纸 / 展开实测对照"><span>◀</span><span class="sp-lbl">实测</span></button>
                <span class="rp-split-grip" aria-hidden="true"><i></i><i></i><i></i></span>
                <button type="button" class="rp-split-btn" data-dir="right" title="收起右侧实测 / 展开图纸对照"><span>▶</span><span class="sp-lbl">图纸</span></button>
              </div>
              <div class="rp-split-tip" id="rp-split-tip">50% : 50%</div>
            </div>` : ""}
            <div class="rp-pane rp-pane-right" id="rp-pane-right" style="${hasAnyShot ? "" : "display:none"}">
              <div class="rp-pane-head">
                <span class="rp-pane-title" id="rp-right-head">📷 测量实景</span>
                <div class="seg rp-shot-seg" id="rp-shot-seg" style="display:none;"></div>
                <div class="rp-pane-tools" id="rp-tools-right">
                  <div class="rp-global-tools" id="rp-global-tools">
                    <div class="seg" id="rp-face-seg"></div>
                    ${hasBoth ? `<button type="button" class="rp-sync-btn active" id="rp-sync-btn" title="开关左右图同步缩放与拖动">🔗 同步</button>` : ""}
                    <button type="button" class="rp-sync-btn" id="rp-reset-btn" title="恢复 100% 原始视野">↺ 复位</button>
                    <button type="button" class="dim-dd-btn" id="rp-dim-trigger" aria-expanded="false" title="悬停或点击展开尺寸清单">
                      <span class="dd-dot" id="rp-dd-dot"></span>
                      <span class="dd-lbl" id="rp-dd-lbl">尺寸清单</span>
                      <span class="dd-cnt">${exportItems.length}</span>
                      <span class="dd-chev">▾</span>
                    </button>
                  </div>
                  <button type="button" class="rp-zbtn on" id="rp-jx-toggle" style="display:none;" title="显示或隐藏 .jx 矢量测量层">📐 矢量</button>
                  <button type="button" class="rp-zbtn" data-zact="out" data-side="right" title="缩小">−</button>
                  <button type="button" class="rp-zbtn rp-zval" id="rp-zval-right" data-zact="reset" data-side="right" title="点击复位 100%">100%</button>
                  <button type="button" class="rp-zbtn" data-zact="in" data-side="right" title="放大">+</button>
                  <button type="button" class="rp-zoom-btn" data-lb="right">全屏</button>
                </div>
              </div>
              <div class="rp-stage" id="rp-stage-right"></div>
            </div>
          </div>` : ""}
        </div>
        <div class="mobile-chips" id="rp-qchips"></div>
        <!-- 顶部下拉液态玻璃尺寸清单 -->
        <div class="dim-drawer" id="rp-dim-drawer" aria-label="检测项列表">
          <div class="dim-panel-box">
            <div class="dim-panel-head">
              <div style="display:flex;align-items:center;gap:6px;">
                <strong class="dim-panel-title">尺寸清单 (${exportItems.length})</strong>
                <button type="button" class="glass-pin-btn" id="rp-dim-pin" title="固定 / 取消固定尺寸清单">📌 固定</button>
                <button type="button" class="glass-pin-btn mob-dim-close" id="mob-dim-close" title="关闭尺寸清单">✕ 收起</button>
              </div>
              <div class="seg" id="rp-filter">
                <button type="button" class="active" data-f="ALL">全部</button>
                <button type="button" data-f="OK">合格 (${okCount})</button>
                <button type="button" data-f="WARN">关注 (${warnCount})</button>
              </div>
            </div>
            <div class="dim-list" id="rp-dim-list"></div>
          </div>
        </div>
        <!-- 底部超薄三栏液态玻璃 SPC 条（控件全部移至左侧列，去掉顶部独立横条） -->
        <div class="spc-drawer" id="rp-spc-drawer" aria-label="重复性 SPC 面板">
          <div class="spc-sheet">
            <div class="spc-grid">
              <div class="spc-ctrl-col">
                <div id="rp-spc-meta"></div>
                <div class="seg" id="spc-scale-seg" style="display:none;">
                  <button type="button" data-scale="zoom">放大波动</button>
                  <button type="button" class="active" data-scale="tol">公差全景</button>
                </div>
                <div class="spc-ctrl-acts">
                  <button type="button" class="glass-pin-btn" id="rp-spc-pin" title="固定 / 取消固定底部 SPC 面板">📌 固定</button>
                  <button type="button" class="glass-pin-btn" id="rp-spc-close" title="收起底部 SPC 面板 (Esc)">✕ 收起</button>
                </div>
              </div>
              <div class="spc-svg-wrap" id="spc-chart-host"></div>
              <div class="spc-metrics" id="spc-metrics-host"></div>
            </div>
            <div id="spc-note-host"></div>
          </div>
        </div>
        <button type="button" class="spc-edge-dock" id="rp-spc-dock" title="鼠标靠近或点选尺寸展开 SPC 曲线">
          <span class="dk-dot" id="rp-dock-dot"></span>
          <span id="rp-dock-txt">查看重复性 SPC 分析</span>
          <span class="dk-hint">悬停或选尺寸展开 ▲</span>
        </button>
      </section>
      </div>
    </div>

    <!-- ==================== 第 2 页：皇家蓝 PPTX 实测数据总表 ==================== -->
    <div class="deck-slide" id="slide-1">
      <div class="slide-accent-bar"></div>
      <header class="slide-hd">
        <div class="slide-hd-left">
          <span class="slide-kicker">02 · MEASUREMENT DATA SUMMARY</span>
          <h2 class="slide-h2">实测数据总表</h2>
          <div class="slide-cyan-bar"></div>
        </div>
        <div class="slide-hd-right">
          ${maxTrials >= 2 ? `<div class="seg" id="p2-mode-seg">
            <button type="button" class="active" data-m="summary">结果总览</button>
            <button type="button" data-m="raw">原始 ${maxTrials} 次明细</button>
          </div>` : ""}
          ${jonvisLogoSrc ? `<img class="slide-logo" src="${jonvisLogoSrc}" alt="JONVIS 匠选"/>` : ""}
        </div>
      </header>
      <div class="slide-body">
        <div class="p2-hero" id="p2-dash"></div>
        <div class="p2-bar" id="p2-toolbar"></div>
        <div class="ind-tbl-wrap" id="p2-tbl-host"></div>
      </div>
    </div>

    <!-- ==================== 第 3 页：推荐机型与 3D 交互展厅 ==================== -->
    <div class="deck-slide" id="slide-2">
      <div class="slide-accent-bar"></div>
      <header class="slide-hd compact">
        <div class="slide-hd-left">
          <span class="slide-kicker">03 · EQUIPMENT &amp; 3D SHOWCASE</span>
          <h2 class="slide-h2">推荐机型与 3D 展厅</h2>
        </div>
        <div class="slide-hd-right">
          <nav class="p3-series-inline" id="series-seg" aria-label="产品系列切换">${seriesBtns}</nav>
          ${jonvisLogoSrc ? `<img class="slide-logo" src="${jonvisLogoSrc}" alt="JONVIS 匠选"/>` : ""}
        </div>
      </header>
      <div id="p3-scroll">
      <div class="p3-shell" id="sec-model">
        <div class="p3-subbar" id="model-seg" aria-label="同系列细分型号切换"></div>

        <!-- Act 1：满屏纯净旗舰海报（全系 12 款机型统一旗舰视觉：左高清实机 · 右极简排版） -->
        <section class="p3-poster" id="p3-poster">
          <div class="p3-hero">
            <div class="p3-hero-art">
              <div class="p3-hero-shadow" aria-hidden="true"></div>
              <img class="p3-hero-img" id="p3-hero-img" src="${heroPosterSrc}" alt="${esc(modelInfo.title)}"/>
            </div>
            <div class="p3-hero-copy">
              <h1 class="p3-title" id="p3-hero-title"><span class="p3-brand">WTX</span><span class="p3-model">${esc(modelInfo.code)}</span></h1>
              <p class="p3-sub" id="p3-hero-sub">${esc(modelInfo.slogan)}</p>
              <div class="p3-acts" id="p3-hero-acts"></div>
            </div>
          </div>
          <button type="button" class="p3-scroll-cue" id="p3-btn-scroll-3d">向下滑动 · 探索详细规格 ↓</button>
        </section>

        <!-- Act 2A：三大核心指标留白声明（按所选型号动态更新，零卡片框） -->
        <section class="p3-keynote" id="p3-keynote">
          <div class="p3-keynote-in" id="p3-keynote-in"></div>
        </section>

        <!-- Act 2B：下滑进入 360° 单机 3D 实机鉴赏 -->
        ${has3dAsset ? `<section class="p3-solo-sec" id="p3-solo-sec" style="display:none;">
          <div class="p3-solo-head">
            <h3 id="p3-solo-title">360° 近观机身工艺</h3>
            <p class="p3-solo-sub" id="p3-solo-sub">自由拖拽旋转机身，随时进入实机交互仿真工作台</p>
            <div class="p3-solo-acts">
              <button type="button" class="p3-link-primary" id="p3-btn-solo-try">体验使用 <span class="p3-link-arr">›</span></button>
              <button type="button" class="p3-link-sec" id="p3-btn-solo-demo">自动演示 <span class="p3-link-arr">›</span></button>
            </div>
          </div>
          <div class="rp3d-wrap" id="rp-3d-wrap">
            <div class="rp3d-stage" id="rp-3d-stage">
              <div class="rp3d-cover" id="rp-3d-cover">
                <div class="rp3d-cover-badge"><span class="rp3d-dot"></span>3D 交互展厅</div>
                <div class="rp3d-cover-title" id="rp-3d-cover-title">${esc(modelInfo.title)}</div>
                <div class="rp3d-cover-sub" id="rp-3d-cover-sub">支持单机 360° 旋转、光路剖视与一键进入全屏仿真操作</div>
                <div class="rp3d-cover-acts">
                  <button type="button" class="rp3d-launch-sec" id="rp-3d-launch">360° 鉴赏单机</button>
                  <button type="button" class="rp3d-launch-sec" id="rp-3d-launch-demo">▶ 自动演示</button>
                  <button type="button" class="rp3d-launch-btn" id="rp-3d-launch-trial">体验使用</button>
                </div>
              </div>
              <iframe class="rp3d-frame" id="rp-3d-frame" title="WTX 3D 交互展厅" allow="fullscreen"></iframe>
            </div>
          </div>
        </section>` : ""}

        <!-- Act 3：下滑底部的极简编辑式实测匹配与完整技术规格 -->
        <section class="p3-details-band">
          <div class="p3-details-in">
            <div>
              <div class="p3-sec-hd">本案实测匹配</div>
              <div class="kpi-strip">
                <div class="kpi hl">
                  <div class="kpi-top"><span class="k">推荐检测机型</span><span class="kpi-chip mono">节拍 ${esc(cycle)}</span></div>
                  <div class="v">${esc(modelKey)}</div>
                </div>
                <div class="kpi">
                  <div class="kpi-top"><span class="k">${esc(kpi2Label)}</span></div>
                  <div class="v mono">${kpi2Val}</div>
                </div>
                <div class="kpi">
                  <div class="kpi-top"><span class="k">全项检测结论</span><span class="kpi-chip neutral">共 ${exportItems.length} 项</span></div>
                  <div class="v" style="color:${warnCount ? "var(--warn)" : "var(--ok)"}">${warnCount ? `${okCount} 合格 · ${warnCount} 关注` : `${okCount} 项全部合格`}</div>
                </div>
                <div class="kpi">
                  <div class="kpi-top"><span class="k">工装与装夹</span>${exportViews.length > 1 ? `<span class="kpi-chip neutral">${exportViews.length} 个测量面</span>` : ""}</div>
                  <div class="v v-text">${esc(fixture)}</div>
                </div>
              </div>
            </div>

            <div id="p3-bento-wrap">
              <div class="p3-sec-hd">核心光学架构</div>
              <div class="p3-bento" id="p3-bento">
                <div class="p3-bento-c">
                  <span class="p3-bento-num">01</span>
                  <h4>同轴双视野双远心光学</h4>
                  <p>内置四级消色差双远心镜组，消除透视畸变，工件厚度微变不影响成像倍率与尺寸稳定性。</p>
                </div>
                <div class="p3-bento-c">
                  <span class="p3-bento-num">02</span>
                  <h4>金晶五线超白玻 + 平行背光</h4>
                  <p>120×120×8 mm 高透光学载物玻璃搭配 Ø115 mm 准直平行底光，轮廓边缘锐利无重影。</p>
                </div>
                <div class="p3-bento-c">
                  <span class="p3-bento-num">03</span>
                  <h4>一键全尺寸秒级批量判定</h4>
                  <p>工件任意角度平放自动定位寻边，轻按 OPEN 键 1–3 秒输出全项公差判定与 SPC 曲线。</p>
                </div>
              </div>
            </div>

            <div id="model-body"></div>
          </div>
        </section>
      </div>
      </div>
    </div>

    <!-- ==================== 第 4 页：现场边界与设备维护（大字精简版） ==================== -->
    <div class="deck-slide" id="slide-3">
      <div class="slide-accent-bar"></div>
      <header class="slide-hd">
        <div class="slide-hd-left">
          <span class="slide-kicker">04 · BOUNDARY &amp; MAINTENANCE</span>
          <h2 class="slide-h2">现场边界与设备维护</h2>
          <div class="slide-cyan-bar"></div>
        </div>
        <div class="slide-hd-right">
          <span class="toc-tag mono">${esc(modelKey)}</span>
          ${jonvisLogoSrc ? `<img class="slide-logo" src="${jonvisLogoSrc}" alt="JONVIS 匠选"/>` : ""}
        </div>
      </header>
      <div class="slide-body" id="sec-boundary">
        <div class="maint-grid-v2">
          <div class="maint-card-v2">
            <div class="mc2-head"><span class="mc2-num">01</span><h3>工装装夹与定位</h3></div>
            <p>${esc(fixture)}。<br/>覆盖 ${exportViews.map(v => esc(v.name)).join("、")}（${exportViews.length} 面），上料贴平基准边即可稳定测控。</p>
          </div>
          <div class="maint-card-v2">
            <div class="mc2-head"><span class="mc2-num">02</span><h3>公差边界与复核</h3></div>
            <p>${warnCount ? `当前 <strong>${warnCount} 项</strong> 需关注，已在第 2 页与 SPC 图中标红。` : `全部 <strong>${okCount} 项</strong> 稳定位于公差带内。`}<br/>倒角与高反光面建议核对环光角度与提取阈值。</p>
          </div>
          <div class="maint-card-v2">
            <div class="mc2-head"><span class="mc2-num">03</span><h3>日常清洁保养</h3></div>
            <p>工件垂直轻放避免划伤载物玻璃；每日无尘布轻拭玻璃与物镜前端，禁用强腐蚀溶剂。</p>
          </div>
          <div class="maint-card-v2">
            <div class="mc2-head"><span class="mc2-num">04</span><h3>周期校准与环境</h3></div>
            <p>定期以标准玻璃线纹尺复核精度；建议 20℃ ± 2℃ 恒温、无强震动与杂散光环境运行。</p>
          </div>
        </div>
        <div class="maint-foot-v2">
          <span><strong>${esc(customer)}</strong> · ${esc(sample)}</span>
          <span class="mono">工程师：${esc(engineer)} ｜ ${esc(dateStr)}</span>
        </div>
      </div>
    </div>

  </div>
</div>

<!-- 桌面端常驻 48px JONVIS 皇家蓝 PPTX 演示底栏 -->
<footer class="deck-footer" id="deckFooter" aria-label="方案演示导航栏">
  <div class="df-left">
    <button type="button" class="df-toc-btn" id="dfTocBtn" aria-expanded="false">☰ 目录</button>
    <span class="df-corp">浙江匠选科技有限公司 ｜ 专注自动化领域16年</span>
  </div>
  <nav class="df-stages" id="dfStages" aria-label="页面快速切换">
    <button type="button" class="df-stage-btn active" data-page="0">首页封面</button>
    <button type="button" class="df-stage-btn" data-page="1">图纸对照</button>
    <button type="button" class="df-stage-btn" data-page="2">实测数据</button>
    <button type="button" class="df-stage-btn" data-page="3">3D 选型</button>
    <button type="button" class="df-stage-btn" data-page="4">维护说明</button>
  </nav>
  <div class="df-right">
    <button type="button" class="df-nav-btn" id="dfPrev" disabled>← 上一页</button>
    <span class="df-counter" id="dfCounter">01 / 05</span>
    <button type="button" class="df-nav-btn next-pri" id="dfNext">下一页：图纸对照 →</button>
    <button type="button" class="df-icon-btn" id="dfFullscreen">全屏</button>
  </div>
</footer>

<!-- 弹出式完整目录抽屉 -->
<aside class="toc-drawer" id="tocDrawer" aria-label="报告页面目录">
  <div class="toc-drawer-hd">
    <strong>报告目录（点击直达）</strong>
    <button type="button" class="toc-drawer-close" id="tocDrawerClose">关闭 ×</button>
  </div>
  <div class="toc-drawer-list" id="tocDrawerList">
    <button type="button" class="toc-drawer-item active" data-page="0">
      <span class="toc-drawer-num">01</span><span class="toc-drawer-name">方案封面与核心结论</span><span class="toc-drawer-tag">COVER</span>
    </button>
    <button type="button" class="toc-drawer-item" data-page="1">
      <span class="toc-drawer-num">02</span><span class="toc-drawer-name">图纸与实测对照（SPC）</span><span class="toc-drawer-tag">COMPARE</span>
    </button>
    <button type="button" class="toc-drawer-item" data-page="2">
      <span class="toc-drawer-num">03</span><span class="toc-drawer-name">实测数据总表</span><span class="toc-drawer-tag">DATA</span>
    </button>
    <button type="button" class="toc-drawer-item" data-page="3">
      <span class="toc-drawer-num">04</span><span class="toc-drawer-name">推荐机型与 3D 展厅</span><span class="toc-drawer-tag">3D SHOW</span>
    </button>
    <button type="button" class="toc-drawer-item" data-page="4">
      <span class="toc-drawer-num">05</span><span class="toc-drawer-name">现场边界与设备维护</span><span class="toc-drawer-tag">GUIDE</span>
    </button>
  </div>
</aside>

<!-- 第 2 页点击名称弹出的检测位置液态玻璃悬浮预览卡 -->
<div class="tbl-loc-pop" id="tbl-loc-pop" role="dialog" aria-label="检测位置预览">
  <div class="tlp-head">
    <div class="tlp-title" id="tlp-title"></div>
    <div class="tlp-acts">
      <button type="button" class="tlp-jump" id="tlp-jump">去对照页查看 →</button>
      <button type="button" class="tlp-close" id="tlp-close" title="关闭 (Esc)">✕</button>
    </div>
  </div>
  <div class="tlp-metrics mono" id="tlp-metrics"></div>
  <div class="tlp-grid">
    <div class="tlp-pane">
      <div class="tlp-cap"><span><span class="emo-pfx">📐 </span>图纸定位</span><span class="mono" id="tlp-cap-l"></span></div>
      <div id="tlp-body-l"></div>
    </div>
    <div class="tlp-pane">
      <div class="tlp-cap"><span><span class="emo-pfx">📷 </span>实景测量位置</span><span class="mono" id="tlp-cap-r"></span></div>
      <div id="tlp-body-r"></div>
    </div>
  </div>
  <div class="tlp-foot-mob"><button type="button" class="tlp-jump" id="tlp-jump-mob">去图纸对照页查看详细 SPC →</button></div>
</div>

<div class="lb" id="lb" role="dialog" aria-label="高清全屏看图">
  <div class="lb-top">
    <strong id="lb-cap" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"></strong>
    <div class="lb-top-r">
      <span class="lb-tip">滚轮直接缩放 · 左键拖拽平移 · 双击切换 250% · Esc 关闭</span>
      <button type="button" class="rp-zbtn" id="lb-zout" title="缩小">−</button>
      <button type="button" class="rp-zbtn rp-zval" id="lb-zval" title="点击复位 100%">100%</button>
      <button type="button" class="rp-zbtn" id="lb-zin" title="放大">+</button>
      <button type="button" class="lb-close-btn" id="lb-close">关闭</button>
    </div>
  </div>
  <div class="lb-stage" id="lb-stage">
    <div class="lb-cam" id="lb-cam"><div class="lb-box" id="lb-box"><img id="lb-img" alt="高清全屏预览" draggable="false"/></div></div>
  </div>
</div>
${model3dPayload ? `<script type="application/octet-stream" id="rp-3d-gz">${model3dPayload}</script>` : ""}
<script>
const D = ${safeJson(payload)};
const ST = { OK:{l:"OK",c:"#059669",cls:"badge-ok"}, NG:{l:"NG",c:"#dc2626",cls:"badge-ng"}, RISK:{l:"风险/偶超",c:"#b45309",cls:"badge-warn"}, UNMEAS:{l:"2D不可测",c:"#475569",cls:"badge-blue"}, PENDING:{l:"待实测",c:"#2563eb",cls:"badge-blue"} };
let activeIdx = 0, activeViewId = (D.items[0]?.viewId) || (D.views[0]?.id) || "", activeShotId = (D.items[0]?.shotId) || "", filterMode = "ALL", spcScale = "tol", trialIdx = Math.max(0, (D.maxTrials || 1) - 1), syncZoom = true, suppressStageClick = false, showJxLayer = true, activeJxId = (D.items[0]?.jxId) || null, curPage = 0, viewMode = "dual", p2Filter = "ALL", p2Mode = "summary", p2Face = "ALL", p2Sort = "idx", p2Query = "", p2ExpandIdx = -1, locPopIdx = -1;
const cam = { left: { tx: 0, ty: 0, scale: 1, baseW: 0, baseH: 0, rot: 0, flip: false }, right: { tx: 0, ty: 0, scale: 1, baseW: 0, baseH: 0, rot: 0, flip: false } };
const lbCam = { tx: 0, ty: 0, scale: 1, baseW: 0, baseH: 0, rot: 0, flip: false };
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const fmt = v => (v == null || isNaN(v)) ? "—" : Number(v).toFixed(4);
const curView = () => D.views.find(v => v.id === activeViewId) || D.views[0];
const curShot = v => (v?.shots || []).find(s => s.id === activeShotId) || (v?.shots || [])[0] || null;
const dispName = it => String(it.name || "").trim() === String(it.index) ? \`尺寸 \${it.name}\` : it.name;
const jxFmt = (e, jx) => {
  const pre = e.type === "Circle" ? "Φ" : (e.type === "Angle" ? "∠" : "");
  if (e.mmVal != null && isFinite(e.mmVal)) return pre + Number(e.mmVal).toFixed(4) + (e.unit || " mm");
  if (e.pxVal != null && jx?.mmPerPx > 0) return pre + (e.pxVal * jx.mmPerPx).toFixed(4) + " mm";
  if (e.pxVal != null) return pre + Number(e.pxVal).toFixed(1) + " px";
  return e.type || "";
};
const isDualVisible = () => {
  const w = $("#rp-dual");
  return !!(w && !w.classList.contains("single") && !w.classList.contains("view-left") && !w.classList.contains("view-right") && D.blueprint.src && curShot(curView()));
};

function calcFitSize(nw, nh, availW, availH, rot) {
  const w = Math.max(1, nw || 1000), h = Math.max(1, nh || 700);
  const rad = (Math.abs(rot || 0) * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad)), sin = Math.abs(Math.sin(rad));
  const bboxW = w * cos + h * sin, bboxH = w * sin + h * cos;
  const fit = Math.min(Math.max(120, availW) / Math.max(1, bboxW), Math.max(120, availH) / Math.max(1, bboxH));
  return { baseW: w * fit, baseH: h * fit };
}

let camAnimTimer = null, pendingFocusReq = null;
function cancelCamAnim() {
  clearTimeout(camAnimTimer); camAnimTimer = null;
  ["left", "right"].forEach(s => {
    $("#rp-cam-" + s)?.classList.remove("is-anim");
    $("#rp-rot-" + s)?.classList.remove("is-anim");
  });
}

function computeRightAutoFrame() {
  const v = curView(), sh = curShot(v), c = cam.right;
  if (!v || !sh || sh.kind !== "camera" || !c.baseW || !c.baseH || Math.abs(c.rot || 0) > 1) return null;
  const jx = v.jx;
  if (!jx || jx.isStageCoords) return null;
  const rw = Math.max(1, jx.refW || 5472), rh = Math.max(1, jx.refH || 3648);
  let u0 = Infinity, v0 = Infinity, u1 = -Infinity, v1 = -Infinity;
  const addUV = (u, vv) => {
    if (!Number.isFinite(u) || !Number.isFinite(vv)) return;
    if (u < u0) u0 = u; if (u > u1) u1 = u;
    if (vv < v0) v0 = vv; if (vv > v1) v1 = vv;
  };
  for (const el of (jx.elements || [])) {
    if (/Distance|Coordinates/i.test(el.type)) continue;
    for (const pt of (el.points || [])) addUV(pt.x / rw, pt.y / rh);
  }
  for (const it of D.items) {
    if (it.viewId !== v.id || !it.rightPin) continue;
    const p = it.rightPin;
    if (p.type === "line" && p.u1 != null) {
      addUV(p.u1, p.v1); addUV(p.u2, p.v2);
      if (p.a1u != null) { addUV(p.a1u, p.a1v); addUV(p.a2u, p.a2v); }
    } else if (p.u != null) addUV(p.u, p.v);
  }
  if (!Number.isFinite(u0) || u1 <= u0) return null;
  const spanU = u1 - u0, spanV = Math.max(0.02, v1 - v0);
  if (spanU >= 0.48 || spanV >= 0.48) return null;
  const targetS = clamp(Math.min(0.68 / Math.max(0.08, spanU * 1.35), 0.62 / Math.max(0.08, spanV * 2.1)), 1.25, 3.6);
  const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
  const dx = (cu - 0.5) * c.baseW * (c.flip ? -1 : 1);
  const dy = (cv - 0.5) * c.baseH;
  return { scale: targetS, tx: -dx * targetS, ty: -dy * targetS };
}

function measureStageBase(side) {
  const stage = $("#rp-stage-" + side), img = $("#rp-img-" + side);
  if (!stage || !img || !stage.clientWidth || !stage.clientHeight) return;
  const nw = img.naturalWidth, nh = img.naturalHeight;
  if (!nw || !nh) return;
  const c = cam[side];
  const fitted = calcFitSize(nw, nh, stage.clientWidth - 20, stage.clientHeight - 20, c.rot);
  c.baseW = fitted.baseW;
  c.baseH = fitted.baseH;
  if (side === "right" && c._autoFramedSrc !== c._src) {
    c._autoFramedSrc = c._src;
    const af = computeRightAutoFrame();
    if (af) { c.scale = af.scale; c.tx = af.tx; c.ty = af.ty; }
  }
  applyCamTransforms();
  if (pendingFocusReq && (pendingFocusReq.focusTarget === "both" || pendingFocusReq.focusTarget === side)) {
    const req = pendingFocusReq; pendingFocusReq = null;
    requestAnimationFrame(() => focusSidesForActivePin(req.focusTarget, req.syncScaleFrom));
  }
}

function rpEstW(txt, fs) {
  let u = 0;
  for (const ch of String(txt || "")) u += /[\\u4e00-\\u9fff\\u3000-\\u303f\\uff00-\\uffef]/.test(ch) ? 1.04 : 0.62;
  return Math.max(36, Math.ceil(u * fs) + 16);
}

function updateJxTextScale() {
  const jxSvg = $("#rp-jx-svg"), v = curView(), jx = v?.jx;
  if (!jxSvg || !jx) return;
  const c = cam.right;
  const dispW = Math.max(120, c.baseW * c.scale || 600);
  const uPerPx = (jx.refW || 5472) / dispW;
  const flip = c.flip ? -1 : 1, rot = c.rot || 0;
  jxSvg.querySelectorAll(".rp-jx-lbl").forEach(g => {
    const lx = g.dataset.lx || "0", ly = g.dataset.ly || "0";
    g.setAttribute("transform", \`translate(\${lx},\${ly}) scale(\${flip},1) rotate(\${-rot}) scale(\${uPerPx.toFixed(4)})\`);
  });
}

function applyCamTransforms() {
  ["left", "right"].forEach(side => {
    const c = cam[side];
    const camEl = $("#rp-cam-" + side);
    const rotEl = $("#rp-rot-" + side);
    if (rotEl && c.baseW > 0 && c.baseH > 0) {
      rotEl.style.width = (c.baseW * c.scale).toFixed(2) + "px";
      rotEl.style.height = (c.baseH * c.scale).toFixed(2) + "px";
    }
    if (camEl) camEl.style.transform = \`translate3d(\${c.tx.toFixed(1)}px,\${c.ty.toFixed(1)}px,0)\`;
    const zv = $("#rp-zval-" + side);
    if (zv) zv.textContent = Math.round(c.scale * 100) + "%";
    const stageEl = $("#rp-stage-" + side);
    if (stageEl) {
      stageEl.style.touchAction = c.scale > 1.02 ? "none" : "pan-y pinch-zoom";
    }
  });
  const rstBtn = $("#rp-bp-reset-float");
  if (rstBtn) rstBtn.classList.toggle("on", cam.left.scale > 1.08);
  updateJxTextScale();
}

function resetCam(side = "both") {
  cancelCamAnim();
  const applyRightDefault = () => {
    const af = computeRightAutoFrame();
    if (af) { cam.right.scale = af.scale; cam.right.tx = af.tx; cam.right.ty = af.ty; }
    else { cam.right.tx = 0; cam.right.ty = 0; cam.right.scale = 1; }
  };
  if (side === "both" || syncZoom) {
    cam.left.tx = 0; cam.left.ty = 0; cam.left.scale = 1;
    applyRightDefault();
  } else if (side === "right") {
    applyRightDefault();
  } else {
    cam[side].tx = 0; cam[side].ty = 0; cam[side].scale = 1;
  }
  applyCamTransforms();
}

function zoomOneAt(side, factor, vx, vy) {
  const stage = $("#rp-stage-" + side);
  if (!stage) return 1;
  const c = cam[side];
  const oldS = c.scale, newS = clamp(oldS * factor, 0.5, 8);
  const ratio = newS / oldS;
  if (Math.abs(ratio - 1) < 1e-4) return 1;
  const cx = (vx != null ? vx : stage.clientWidth / 2) - stage.clientWidth / 2;
  const cy = (vy != null ? vy : stage.clientHeight / 2) - stage.clientHeight / 2;
  c.tx = cx - (cx - c.tx) * ratio;
  c.ty = cy - (cy - c.ty) * ratio;
  c.scale = newS;
  return ratio;
}

function zoomStage(side, factor, vx, vy) {
  cancelCamAnim();
  const stage = $("#rp-stage-" + side);
  const ratio = zoomOneAt(side, factor, vx, vy);
  if (syncZoom && isDualVisible() && Math.abs(ratio - 1) > 1e-4) {
    const other = side === "left" ? "right" : "left";
    const oStage = $("#rp-stage-" + other);
    if (oStage) {
      // 跟随鼠标在当前画布中的相对位置同步缩放另一侧（不再死锁在中心点！）
      const ox = (vx != null && stage && stage.clientWidth) ? (vx / stage.clientWidth) * oStage.clientWidth : oStage.clientWidth / 2;
      const oy = (vy != null && stage && stage.clientHeight) ? (vy / stage.clientHeight) * oStage.clientHeight : oStage.clientHeight / 2;
      zoomOneAt(other, ratio, ox, oy);
    }
  }
  applyCamTransforms();
}

function panStage(side, dx, dy) {
  cancelCamAnim();
  cam[side].tx += dx;
  cam[side].ty += dy;
  if (syncZoom && isDualVisible()) {
    const other = side === "left" ? "right" : "left";
    cam[other].tx += dx;
    cam[other].ty += dy;
  }
  applyCamTransforms();
}

function focusSidesForActivePin(focusTarget = "both", syncScaleFrom = null, autoZoomLeft = true) {
  const it = D.items[activeIdx];
  if (!it) return;
  const sides = focusTarget === "both" ? ["left", "right"] : (focusTarget === "left" || focusTarget === "right" ? [focusTarget] : []);
  if (!sides.length) return;

  const targetScale = (syncScaleFrom === "left" || syncScaleFrom === "right")
    ? cam[syncScaleFrom].scale
    : (focusTarget === "both" && syncZoom ? Math.max(cam.left.scale, cam.right.scale) : null);

  const spcDr = $("#rp-spc-drawer");
  const spcVis = spcDr && window.innerWidth > 860 && (spcDr.classList.contains("is-open") || spcDr.classList.contains("is-pinned"));
  const spcTop = spcVis ? (window.innerHeight - (spcDr.offsetHeight || 190) - 8) : window.innerHeight;

  cancelCamAnim();
  let anyAnim = false;
  const pingEls = [];

  sides.forEach(side => {
    const stage = $("#rp-stage-" + side), camEl = $("#rp-cam-" + side), rotEl = $("#rp-rot-" + side);
    if (!stage || !camEl || !rotEl || !stage.clientWidth || !stage.clientHeight) return;
    const c = cam[side];
    if (!(c.baseW > 0 && c.baseH > 0)) {
      measureStageBase(side);
      if (!(c.baseW > 0 && c.baseH > 0)) {
        pendingFocusReq = { focusTarget, syncScaleFrom };
        return;
      }
    }

    let marker = stage.querySelector(\`.rp-pin-dot[data-idx="\${activeIdx}"]\`);
    if (!marker && side === "right" && it.jxId != null) {
      const jxG = stage.querySelector(\`.rp-jx-elem[data-jxid="\${it.jxId}"]\`);
      marker = jxG?.querySelector("circle, line, polyline, polygon") || jxG;
    }

    const prevScale = c.scale, prevTx = c.tx, prevTy = c.ty;
    let nextScale = targetScale != null ? clamp(targetScale, 0.5, 8) : prevScale;
    let nextTx = prevTx, nextTy = prevTy;

    if (marker) {
      // 点击右侧或检测项联动定位左侧图纸时，自动局部放大并高亮聚焦框
      if (side === "left" && autoZoomLeft !== false && it.leftPin && nextScale < 2.0) {
        const lp = it.leftPin;
        let dz = 2.6;
        if (lp.type === "line" && lp.u1 != null && lp.u2 != null) {
          const span = Math.max(Math.abs(lp.u2 - lp.u1), Math.abs(lp.v2 - lp.v1), 0.06);
          dz = clamp(0.42 / span, 2.0, 4.0);
        }
        nextScale = clamp(Math.max(prevScale, dz), 0.5, 8);
      }
      // 同步测量目标缩放下的真实坐标，确保任意旋转/翻转/缩放倍率下像素级精确居中
      rotEl.style.width = (c.baseW * nextScale).toFixed(2) + "px";
      rotEl.style.height = (c.baseH * nextScale).toFixed(2) + "px";
      camEl.style.transform = \`translate3d(\${prevTx.toFixed(1)}px,\${prevTy.toFixed(1)}px,0)\`;
      void rotEl.offsetWidth;

      const sr = stage.getBoundingClientRect();
      const visTop = sr.top + 8;
      const visBot = Math.max(visTop + 80, Math.min(sr.bottom - 8, spcTop));
      const targetX = sr.left + sr.width / 2;
      const targetY = (visTop + visBot) / 2;

      if (nextScale > 1.03) {
        const mr = marker.getBoundingClientRect();
        nextTx = prevTx + (targetX - (mr.left + mr.width / 2));
        nextTy = prevTy + (targetY - (mr.top + mr.height / 2));
      } else {
        camEl.style.transform = "translate3d(0px,0px,0)";
        void rotEl.offsetWidth;
        const mr0 = marker.getBoundingClientRect();
        const mcy = mr0.top + mr0.height / 2;
        nextTx = 0;
        nextTy = (mcy > visBot - 22) ? (targetY - mcy) : 0;
      }
      if (marker.classList?.contains("rp-pin-dot")) pingEls.push(marker);
    } else if (nextScale <= 1.03) {
      nextTx = 0; nextTy = 0;
    }

    if (side === "left") {
      const mp = $("#rp-bp-miss-pill");
      if (mp) {
        if (!it.leftPin && D.blueprint.src) {
          mp.textContent = \`#\${it.index} \${dispName(it)} 尚未在图纸标点\`;
          mp.classList.add("on");
          clearTimeout(mp._t);
          mp._t = setTimeout(() => mp.classList.remove("on"), 2400);
        } else {
          mp.classList.remove("on");
        }
      }
      const oldSpot = rotEl.querySelector(".rp-bp-spotlight");
      if (oldSpot) oldSpot.remove();
      if (it.leftPin) {
        const lp = it.leftPin;
        const u = lp.type === "line" ? (lp.u1 + lp.u2) / 2 : lp.u;
        const vv = lp.type === "line" ? (lp.v1 + lp.v2) / 2 : lp.v;
        const spanW = lp.type === "line" ? Math.max(72, Math.abs(lp.u2 - lp.u1) * c.baseW * nextScale + 44) : 84;
        const spanH = lp.type === "line" ? Math.max(72, Math.abs(lp.v2 - lp.v1) * c.baseH * nextScale + 44) : 84;
        const spot = document.createElement("div");
        spot.className = "rp-bp-spotlight";
        spot.style.left = (u * 100).toFixed(3) + "%";
        spot.style.top = (vv * 100).toFixed(3) + "%";
        spot.style.width = Math.min(260, spanW).toFixed(0) + "px";
        spot.style.height = Math.min(220, spanH).toFixed(0) + "px";
        const rNorm = ((((c.rot || 0) % 360) + 360) % 360);
        let lblStyle = "left:50%;top:-34px;transform:translate(-50%,-50%)";
        if (rNorm === 270) lblStyle = "left:calc(100% + 34px);top:50%;transform:translate(-50%,-50%) rotate(90deg)";
        else if (rNorm === 90) lblStyle = "left:-34px;top:50%;transform:translate(-50%,-50%) rotate(-90deg)";
        else if (rNorm === 180) lblStyle = "left:50%;top:calc(100% + 34px);transform:translate(-50%,-50%) rotate(180deg)";
        if (c.flip) lblStyle += " scaleX(-1)";
        spot.innerHTML = \`<div class="rp-bp-spotlight-lbl" style="\${lblStyle}">#\${it.index} \${esc(dispName(it))} · \${fmt(it.actual)}</div>\`;
        rotEl.appendChild(spot);
      }
    }

    const changed = Math.abs(nextScale - prevScale) > 1e-3 || Math.abs(nextTx - prevTx) > 1.5 || Math.abs(nextTy - prevTy) > 1.5;
    if (changed) {
      // FLIP 平滑过渡：恢复起点 -> 强制重排 -> 开启动画 -> 滑向目标位置与缩放大小
      rotEl.style.width = (c.baseW * prevScale).toFixed(2) + "px";
      rotEl.style.height = (c.baseH * prevScale).toFixed(2) + "px";
      camEl.style.transform = \`translate3d(\${prevTx.toFixed(1)}px,\${prevTy.toFixed(1)}px,0)\`;
      void rotEl.offsetWidth;
      camEl.classList.add("is-anim");
      rotEl.classList.add("is-anim");
      anyAnim = true;
    }
    c.scale = nextScale; c.tx = nextTx; c.ty = nextTy;
  });

  applyCamTransforms();
  pingEls.forEach(el => {
    el.classList.remove("is-jump-ping");
    void el.offsetWidth;
    el.classList.add("is-jump-ping");
  });
  if (anyAnim || pingEls.length) {
    camAnimTimer = setTimeout(() => {
      cancelCamAnim();
      pingEls.forEach(el => el.classList.remove("is-jump-ping"));
      updateJxTextScale();
    }, 360);
  }
}

function renderFaceSeg() {
  const html = D.views.length > 1
    ? D.views.map(v => \`<button type="button" class="\${v.id===activeViewId?"active":""}" data-vid="\${v.id}">\${esc(v.name)} (\${v.itemCount})</button>\`).join("")
    : "";
  const mobRow = $("#mob-face-row");
  if (mobRow) mobRow.style.display = D.views.length > 1 ? "" : "none";
  ["#rp-face-seg", "#mob-face-seg"].forEach(sel => {
    const seg = $(sel);
    if (!seg) return;
    if (D.views.length <= 1) { seg.style.display = "none"; return; }
    seg.style.display = "";
    seg.innerHTML = html;
    seg.querySelectorAll("button").forEach(b => b.addEventListener("click", () => {
      activeViewId = b.dataset.vid;
      const v = curView(); activeShotId = v?.activeShotId || v?.shots?.[0]?.id || "";
      const first = D.items.findIndex(x => x.viewId === activeViewId);
      if (first >= 0) activeIdx = first;
      activeJxId = first >= 0 ? (D.items[first]?.jxId || null) : null;
      resetCam("both");
      renderAllRp();
    }));
  });
}

function renderShotSeg() {
  const seg = $("#rp-shot-seg"), head = $("#rp-right-head"), v = curView();
  if (!seg || !v) return;
  const shots = v.shots || [];
  if (shots.length <= 1) {
    seg.style.display = "none"; seg.innerHTML = "";
    if (head) head.style.display = "";
    return;
  }
  const cur = curShot(v);
  if (head) head.style.display = "none";
  seg.style.display = "inline-flex";
  seg.innerHTML = shots.map((s, idx) => {
    const lbl = s.kind === "wf" ? "矢量" : (s.kind === "sample" ? "实物" : (v.jx?.isStageCoords ? "实拍" : "原图"));
    const fullLbl = s.label || s.name;
    return \`<button type="button" class="\${cur && s.id === cur.id ? "active" : ""}" data-shid="\${esc(s.id)}" title="\${esc(v.name)} · \${esc(fullLbl)} (\${esc(s.name)})">\${esc(lbl)}</button>\`;
  }).join("");
  seg.querySelectorAll("button").forEach(b => b.addEventListener("click", () => {
    activeShotId = b.dataset.shid || "";
    cam.right.tx = 0; cam.right.ty = 0; cam.right.scale = 1; cam.right._autoFramedSrc = "";
    renderStages();
  }));
}

function renderStages() {
  const v = curView(), sh = curShot(v);
  renderShotSeg();
  const canOverlayJx = !!(v?.jx?.elements?.length && sh && sh.kind !== "sample" && (!v.jx.isStageCoords || sh.kind === "wf"));
  const jxBtn = $("#rp-jx-toggle");
  if (jxBtn) {
    jxBtn.style.display = canOverlayJx ? "inline-flex" : "none";
    jxBtn.classList.toggle("on", showJxLayer);
  }
  if (D.blueprint.src) renderOneStage("left", D.blueprint.src, D.blueprint.name, D.blueprint.rot || 0, !!D.blueprint.flipX, "#rp-stage-left");
  if (sh) {
    const tagTxt = sh.label || sh.name;
    $("#rp-right-head").innerHTML = \`<span class="emo-pfx">\${sh.kind === "wf" ? "📐 " : (sh.kind === "sample" ? "🖼 " : "📷 ")}</span>\${esc(v.name)} · \${esc(tagTxt)}\${sh.kind === "camera" && v.rot ? \`（已旋 \${v.rot}°）\` : ""}\${sh.kind === "camera" && v.flipX ? "（镜像）" : ""}\`;
    renderOneStage("right", sh.src, sh.name, sh.kind === "camera" ? (v.rot || 0) : 0, sh.kind === "camera" ? !!v.flipX : false, "#rp-stage-right");
  }
  applyCamTransforms();
}

function renderOneStage(side, src, name, rot, flip, hostSel) {
  const host = $(hostSel); if (!host || !src) return;
  const v = curView(), sh = curShot(v);
  cam[side].rot = rot || 0;
  cam[side].flip = !!flip;
  let lineSvgs = "", dotsHtml = "", jxSvgHtml = "";
  D.items.forEach((it, idx) => {
    const p = side === "left" ? it.leftPin : it.rightPin;
    if (!p) return;
    if (side === "right" && (it.viewId !== v.id || (it.shotId && sh && it.shotId !== sh.id))) return;
    const isAct = idx === activeIdx, sameFace = it.viewId === v.id;
    const isAlert = it.status === "NG" || it.status === "RISK";
    const color = isAct ? "#2563eb" : (it.status === "NG" ? "#dc2626" : (it.status === "RISK" ? "#d97706" : "#475569"));
    const baseOp = !sameFace ? 0.30 : (isAct || isAlert ? 1 : 0.80);
    const u = p.type === "line" ? (p.u1 + p.u2) / 2 : p.u;
    const vv = p.type === "line" ? (p.v1 + p.v2) / 2 : p.v;
    if (p.type === "line") {
      if (p.a1u != null && p.a2u != null) {
        lineSvgs += \`<line x1="\${p.a1u*1000}" y1="\${p.a1v*1000}" x2="\${p.u1*1000}" y2="\${p.v1*1000}" stroke="\${color}" stroke-width="\${isAct?1.8:1.1}" stroke-dasharray="5 4" vector-effect="non-scaling-stroke" opacity="\${isAct?0.85:0.45}"/>
          <line x1="\${p.a2u*1000}" y1="\${p.a2v*1000}" x2="\${p.u2*1000}" y2="\${p.v2*1000}" stroke="\${color}" stroke-width="\${isAct?1.8:1.1}" stroke-dasharray="5 4" vector-effect="non-scaling-stroke" opacity="\${isAct?0.85:0.45}"/>\`;
      }
      lineSvgs += \`<line x1="\${p.u1*1000}" y1="\${p.v1*1000}" x2="\${p.u2*1000}" y2="\${p.v2*1000}" stroke="\${color}" stroke-width="\${isAct?3.5:2.0}" vector-effect="non-scaling-stroke" stroke-linecap="round" opacity="\${baseOp}"/>\`;
    }
    const baseTf = \`translate(-50%,-50%) scaleX(\${flip?-1:1}) rotate(\${-rot}deg)\`;
    dotsHtml += \`<button type="button" class="rp-pin-dot\${isAct?" is-act":""}" data-side="\${side}" data-idx="\${idx}" title="#\${it.index} \${esc(dispName(it))} · 实测 \${fmt(it.actual)} \${it.unit||"mm"}" style="left:\${(u*100).toFixed(3)}%;top:\${(vv*100).toFixed(3)}%;background:\${color};opacity:\${baseOp};transform:\${baseTf};">\${it.index}</button>\`;
  });

  const canOverlayJx = side === "right" && showJxLayer && v?.jx?.elements?.length && sh?.kind !== "sample" && (!v.jx.isStageCoords || sh?.kind === "wf");
  if (canOverlayJx) {
    const jx = v.jx, rw = jx.refW || 5472, rh = jx.refH || 3648;
    const actItem = D.items[activeIdx];
    const curActJx = activeJxId || (actItem && actItem.viewId === v.id ? actItem.jxId : null);
    const crossR = Math.max(12, rw * 0.0055);
    const hitW = Math.max(40, rw * 0.028);
    const ordered = [...jx.elements].sort((a, b) => (a.id === curActJx ? 1 : 0) - (b.id === curActJx ? 1 : 0));
    let jxBody = "";
    ordered.forEach(e => {
      const boundIdx = D.items.findIndex(it => it.viewId === v.id && it.jxId === e.id);
      const boundIt = boundIdx >= 0 ? D.items[boundIdx] : null;
      const isAct = e.id === curActJx;
      const col = e.color || "#33d17a";
      const pts = e.points || [];
      let shSvg = "", haloHov = "", haloSel = "", lx = e.cx || 0, ly = e.cy || 0;
      if ((e.type === "Circle" || e.type === "CircleArc") && pts.length >= 1 && (e.radius || 0) > 0) {
        const cx = pts[0].x, cy = pts[0].y, r = e.radius || 0, crS = crossR * 1.5;
        shSvg = \`<circle cx="\${cx.toFixed(1)}" cy="\${cy.toFixed(1)}" r="\${r.toFixed(1)}" fill="none" stroke="\${col}" stroke-width="2.6" vector-effect="non-scaling-stroke"/>
          <line x1="\${(cx-crossR).toFixed(1)}" y1="\${cy.toFixed(1)}" x2="\${(cx+crossR).toFixed(1)}" y2="\${cy.toFixed(1)}" stroke="\${col}" stroke-width="1.6" vector-effect="non-scaling-stroke"/>
          <line x1="\${cx.toFixed(1)}" y1="\${(cy-crossR).toFixed(1)}" x2="\${cx.toFixed(1)}" y2="\${(cy+crossR).toFixed(1)}" stroke="\${col}" stroke-width="1.6" vector-effect="non-scaling-stroke"/>
          <circle cx="\${cx.toFixed(1)}" cy="\${cy.toFixed(1)}" r="\${Math.max(r, crossR * 2.5).toFixed(1)}" fill="rgba(0,0,0,0)" stroke="rgba(0,0,0,0)" stroke-width="\${hitW.toFixed(1)}"/>\`;
        haloHov = \`<g class="rp-jx-halo-hov">
          <circle cx="\${cx.toFixed(1)}" cy="\${cy.toFixed(1)}" r="\${r.toFixed(1)}" fill="rgba(56,189,248,0.14)" stroke="rgba(56,189,248,0.45)" stroke-width="11" vector-effect="non-scaling-stroke"/>
          <circle cx="\${cx.toFixed(1)}" cy="\${cy.toFixed(1)}" r="\${r.toFixed(1)}" fill="none" stroke="#38bdf8" stroke-width="3.6" vector-effect="non-scaling-stroke"/>
        </g>\`;
        haloSel = \`<g class="rp-jx-halo-sel">
          <circle class="rp-jx-pulse" cx="\${cx.toFixed(1)}" cy="\${cy.toFixed(1)}" r="\${r.toFixed(1)}" fill="rgba(37,99,235,0.24)" stroke="#38bdf8" stroke-opacity="0.52" stroke-width="18" vector-effect="non-scaling-stroke"/>
          <circle cx="\${cx.toFixed(1)}" cy="\${cy.toFixed(1)}" r="\${r.toFixed(1)}" fill="none" stroke="#ffffff" stroke-width="8.2" vector-effect="non-scaling-stroke"/>
          <circle cx="\${cx.toFixed(1)}" cy="\${cy.toFixed(1)}" r="\${r.toFixed(1)}" fill="none" stroke="#2563eb" stroke-width="4.6" vector-effect="non-scaling-stroke"/>
          <line x1="\${(cx-crS).toFixed(1)}" y1="\${cy.toFixed(1)}" x2="\${(cx+crS).toFixed(1)}" y2="\${cy.toFixed(1)}" stroke="#ffffff" stroke-width="4.2" vector-effect="non-scaling-stroke"/>
          <line x1="\${cx.toFixed(1)}" y1="\${(cy-crS).toFixed(1)}" x2="\${cx.toFixed(1)}" y2="\${(cy+crS).toFixed(1)}" stroke="#ffffff" stroke-width="4.2" vector-effect="non-scaling-stroke"/>
          <line x1="\${(cx-crS).toFixed(1)}" y1="\${cy.toFixed(1)}" x2="\${(cx+crS).toFixed(1)}" y2="\${cy.toFixed(1)}" stroke="#2563eb" stroke-width="2.2" vector-effect="non-scaling-stroke"/>
          <line x1="\${cx.toFixed(1)}" y1="\${(cy-crS).toFixed(1)}" x2="\${cx.toFixed(1)}" y2="\${(cy+crS).toFixed(1)}" stroke="#2563eb" stroke-width="2.2" vector-effect="non-scaling-stroke"/>
        </g>\`;
        lx = cx + r * 1.06 + crossR * 0.6; ly = cy - r * 0.45;
      } else if ((e.type === "Distance" || e.type === "XDistance" || e.type === "YDistance") && pts.length >= 4) {
        const p0 = pts[0], p1 = pts[1], p2 = pts[2], p3 = pts[3];
        const inS = q => q && q.x >= rw * 0.04 && q.x <= rw * 0.96 && q.y >= rh * 0.04 && q.y <= rh * 0.96;
        const d23 = Math.hypot(p3.x - p2.x, p3.y - p2.y);
        const ux = d23 >= 2 ? (p3.x - p2.x) / d23 : 1, uy = d23 >= 2 ? (p3.y - p2.y) / d23 : 0;
        const nx = -uy, ny = ux;
        const proj = Math.abs((p1.x - p0.x) * ux + (p1.y - p0.y) * uy);
        const s0 = p0.x * nx + p0.y * ny, s1 = p1.x * nx + p1.y * ny, sBar = p2.x * nx + p2.y * ny;
        const clearD = Math.abs(sBar - (sBar >= (s0 + s1) / 2 ? Math.max(s0, s1) : Math.min(s0, s1)));
        const useCad = inS(p2) && inS(p3) && d23 >= 2 && Math.abs(proj - d23) <= Math.max(10, d23 * 0.08) && clearD <= Math.max(960, Math.min(rw, rh) * 0.28);
        const rpSeg = (stroke, w, op = 1) => useCad
          ? \`<line x1="\${p2.x.toFixed(1)}" y1="\${p2.y.toFixed(1)}" x2="\${p3.x.toFixed(1)}" y2="\${p3.y.toFixed(1)}" stroke="\${stroke}" stroke-opacity="\${op}" stroke-width="\${w}" stroke-linecap="round" vector-effect="non-scaling-stroke"/>\`
          : \`<line x1="\${p0.x.toFixed(1)}" y1="\${p0.y.toFixed(1)}" x2="\${p1.x.toFixed(1)}" y2="\${p1.y.toFixed(1)}" stroke="\${stroke}" stroke-opacity="\${op}" stroke-width="\${w}" stroke-linecap="round" vector-effect="non-scaling-stroke"/>\`;
        const rpExt = useCad
          ? \`<line x1="\${p0.x.toFixed(1)}" y1="\${p0.y.toFixed(1)}" x2="\${p2.x.toFixed(1)}" y2="\${p2.y.toFixed(1)}" stroke="\${col}" stroke-opacity="0.38" stroke-width="1.2" stroke-dasharray="5 4" vector-effect="non-scaling-stroke"/>
          <line x1="\${p1.x.toFixed(1)}" y1="\${p1.y.toFixed(1)}" x2="\${p3.x.toFixed(1)}" y2="\${p3.y.toFixed(1)}" stroke="\${col}" stroke-opacity="0.38" stroke-width="1.2" stroke-dasharray="5 4" vector-effect="non-scaling-stroke"/>\`
          : "";
        shSvg = \`\${rpSeg(col, 2.0, boundIt ? 0.35 : 0.92)}\${rpExt}\${rpSeg("rgba(0,0,0,0)", hitW.toFixed(1))}\`;
        haloHov = \`<g class="rp-jx-halo-hov">\${rpSeg("#38bdf8", 11, 0.45)}\${rpSeg("#38bdf8", 3.6)}</g>\`;
        haloSel = \`<g class="rp-jx-halo-sel"><g class="rp-jx-pulse">\${rpSeg("#38bdf8", 18, 0.52)}</g>\${rpSeg("#ffffff", 8.2)}\${rpSeg("#2563eb", 4.6)}</g>\`;
        if (useCad) { lx = (p2.x + p3.x) / 2; ly = (p2.y + p3.y) / 2; }
      } else if (pts.length >= 2) {
        const isClosed = (e.type === "Rectangle" || e.type === "Ring") && pts.length > 2;
        const tag = isClosed ? "polygon" : "polyline";
        const dStr = pts.map(q => \`\${q.x.toFixed(1)},\${q.y.toFixed(1)}\`).join(" ");
        shSvg = \`<\${tag} points="\${dStr}" fill="none" stroke="\${col}" stroke-width="2.4" vector-effect="non-scaling-stroke"/>
          <\${tag} points="\${dStr}" fill="none" stroke="rgba(0,0,0,0)" stroke-width="\${hitW.toFixed(1)}"/>\`;
        haloHov = \`<g class="rp-jx-halo-hov">
          <\${tag} points="\${dStr}" fill="\${isClosed?"rgba(56,189,248,0.14)":"none"}" stroke="rgba(56,189,248,0.45)" stroke-width="11" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
          <\${tag} points="\${dStr}" fill="none" stroke="#38bdf8" stroke-width="3.6" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
        </g>\`;
        haloSel = \`<g class="rp-jx-halo-sel">
          <\${tag} class="rp-jx-pulse" points="\${dStr}" fill="\${isClosed?"rgba(37,99,235,0.24)":"none"}" stroke="#38bdf8" stroke-opacity="0.52" stroke-width="18" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
          <\${tag} points="\${dStr}" fill="none" stroke="#ffffff" stroke-width="8.2" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
          <\${tag} points="\${dStr}" fill="none" stroke="#2563eb" stroke-width="4.6" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
        </g>\`;
      } else if (pts.length === 1) {
        shSvg = \`<circle cx="\${pts[0].x.toFixed(1)}" cy="\${pts[0].y.toFixed(1)}" r="\${(crossR*0.6).toFixed(1)}" fill="\${col}" stroke="#fff" stroke-width="1.5" vector-effect="non-scaling-stroke"/>
          <circle cx="\${pts[0].x.toFixed(1)}" cy="\${pts[0].y.toFixed(1)}" r="\${(crossR*2.5).toFixed(1)}" fill="rgba(0,0,0,0)"/>\`;
        haloHov = \`<g class="rp-jx-halo-hov"><circle cx="\${pts[0].x.toFixed(1)}" cy="\${pts[0].y.toFixed(1)}" r="\${(crossR*1.5).toFixed(1)}" fill="rgba(56,189,248,0.25)" stroke="#38bdf8" stroke-width="3.2" vector-effect="non-scaling-stroke"/></g>\`;
        haloSel = \`<g class="rp-jx-halo-sel">
          <circle class="rp-jx-pulse" cx="\${pts[0].x.toFixed(1)}" cy="\${pts[0].y.toFixed(1)}" r="\${(crossR*1.8).toFixed(1)}" fill="rgba(37,99,235,0.32)" stroke="#38bdf8" stroke-opacity="0.55" stroke-width="12" vector-effect="non-scaling-stroke"/>
          <circle cx="\${pts[0].x.toFixed(1)}" cy="\${pts[0].y.toFixed(1)}" r="\${(crossR*1.5).toFixed(1)}" fill="none" stroke="#ffffff" stroke-width="5.5" vector-effect="non-scaling-stroke"/>
          <circle cx="\${pts[0].x.toFixed(1)}" cy="\${pts[0].y.toFixed(1)}" r="\${(crossR*1.5).toFixed(1)}" fill="none" stroke="#2563eb" stroke-width="3.2" vector-effect="non-scaling-stroke"/>
        </g>\`;
      }
      let lbl = "";
      if (jx.showLabels !== false) {
        const txt = boundIt ? \`#\${boundIt.index} \${dispName(boundIt)} \${fmt(boundIt.actual)}\` : \`\${e.name} \${jxFmt(e, jx)}\`;
        if (isAct) {
          const pw = rpEstW(txt, 13.5);
          lbl = \`<g class="rp-jx-lbl" data-lx="\${lx.toFixed(1)}" data-ly="\${ly.toFixed(1)}" transform="translate(\${lx.toFixed(1)},\${ly.toFixed(1)}) scale(6)">
            <rect x="-8" y="-17" width="\${pw}" height="25" rx="7" fill="#2563eb" stroke="#ffffff" stroke-width="2"/>
            <text x="0" y="0.5" fill="#ffffff" font-size="13.5" font-weight="800" font-family="Microsoft YaHei,Consolas,sans-serif">\${esc(txt)}</text>
          </g>\`;
        } else {
          lbl = \`<g class="rp-jx-lbl" data-lx="\${lx.toFixed(1)}" data-ly="\${ly.toFixed(1)}" transform="translate(\${lx.toFixed(1)},\${ly.toFixed(1)}) scale(6)">
            <text x="0" y="0" fill="\${boundIt?"#93c5fd":col}" font-size="13" font-weight="700" font-family="Microsoft YaHei,Consolas,sans-serif" paint-order="stroke" stroke="#0b0e12" stroke-width="3.8" stroke-linejoin="round">\${esc(txt)}</text>
          </g>\`;
        }
      }
      jxBody += \`<g class="rp-jx-elem\${isAct?" is-act":""}" data-jxid="\${e.id}"><title>\${esc(e.name)} · \${esc(jxFmt(e, jx))}</title>\${shSvg}\${haloHov}\${haloSel}\${lbl}</g>\`;
    });
    jxSvgHtml = \`<svg class="rp-jx-svg\${curActJx!=null?" has-sel":""}" id="rp-jx-svg" viewBox="0 0 \${rw} \${rh}" preserveAspectRatio="none">\${jxBody}</svg>\`;
  }

  const tf = (rot || flip) ? \`transform:rotate(\${rot}deg) scaleX(\${flip?-1:1});\` : "";
  const c = cam[side];
  if (c._src !== src) { c._src = src; c.baseW = 0; c.baseH = 0; }
  const szStyle = (c.baseW > 0 && c.baseH > 0) ? \`width:\${(c.baseW*c.scale).toFixed(2)}px;height:\${(c.baseH*c.scale).toFixed(2)}px;\` : "";
  let pipHtml = "";
  if (side === "right" && v && (v.shots || []).length > 1) {
    if (sh?.kind === "wf") {
      const realShots = v.shots.filter(s => s.kind === "camera" || s.kind === "sample");
      if (realShots.length) {
        pipHtml = \`<div class="rp-pip-dock">\${realShots.map(rs => \`<button type="button" class="rp-pip-card" data-pip-sh="\${esc(rs.id)}" title="点击放大查看：\${esc(rs.name)}"><img src="\${rs.src}" alt="\${esc(rs.label || rs.name)}"/><span class="rp-pip-cap"><span>\${rs.kind === "sample" ? "🖼 样品实拍" : "📷 镜头实拍"}</span><em>查看 →</em></span></button>\`).join("")}</div>\`;
      }
    } else if (v.shots.some(s => s.kind === "wf")) {
      const wfSh = v.shots.find(s => s.kind === "wf");
      pipHtml = \`<div class="rp-pip-dock"><button type="button" class="rp-pip-back" data-pip-sh="\${esc(wfSh.id)}" title="切回 1:1 全视野测量矢量图与测点联动">← 返回全景测点矢量</button></div>\`;
    }
  }
  host.innerHTML = \`<div class="rp-cam" id="rp-cam-\${side}" style="transform:translate3d(\${c.tx.toFixed(1)}px,\${c.ty.toFixed(1)}px,0)"><div class="rp-rot-box" id="rp-rot-\${side}" style="\${szStyle}\${tf}"><img id="rp-img-\${side}" src="\${src}" alt="\${esc(name)}" draggable="false"/>\${jxSvgHtml}<svg class="rp-svg" viewBox="0 0 1000 1000" preserveAspectRatio="none">\${lineSvgs}</svg>\${dotsHtml}</div></div>\${pipHtml}\`;
  host.querySelectorAll("[data-pip-sh]").forEach(btn => btn.addEventListener("click", e => {
    e.stopPropagation();
    activeShotId = btn.dataset.pipSh || "";
    cam.right.tx = 0; cam.right.ty = 0; cam.right.scale = 1; cam.right._autoFramedSrc = "";
    renderStages();
  }));
  const imgEl = $("#rp-img-" + side);
  if (imgEl) {
    imgEl.addEventListener("load", () => measureStageBase(side));
    if (imgEl.complete && imgEl.naturalWidth) measureStageBase(side);
  }
  host.querySelectorAll(".rp-pin-dot").forEach(el => el.addEventListener("click", e => {
    e.stopPropagation();
    const idx = Number(el.dataset.idx);
    const srcSide = el.dataset.side || side;
    const otherSide = srcSide === "left" ? "right" : "left";
    activeJxId = D.items[idx]?.jxId || null;
    selectItem(idx, otherSide, true, srcSide);
  }));
  host.querySelectorAll(".rp-jx-elem").forEach(el => el.addEventListener("click", e => {
    if (suppressStageClick) return;
    e.stopPropagation();
    const jxId = Number(el.dataset.jxid);
    activeJxId = jxId;
    const boundIdx = D.items.findIndex(it => it.viewId === v.id && it.jxId === jxId);
    if (boundIdx >= 0) {
      selectItem(boundIdx, "left", true, "right");
    } else {
      renderStages();
    }
  }));
}

function bindStageInteractions(side) {
  const stage = $("#rp-stage-" + side);
  if (!stage) return;
  const activePtrs = new Map();
  let pan = null, pinch = null;

  let wheelEdgeGuardUntil = 0;
  stage.addEventListener("wheel", e => {
    if (window.innerWidth <= 860 && !e.ctrlKey && !e.metaKey) return;
    const isZoomGesture = e.ctrlKey || e.metaKey;
    // 默认 100% 未放大且未按 Ctrl 时，把滚轮让给全局翻页器（上下滚即可翻页）
    if (!isZoomGesture && cam[side].scale <= 1.03) return;
    e.preventDefault();
    e.stopPropagation();
    const r = stage.getBoundingClientRect();
    const step = Math.abs(e.deltaY) < 40 ? 1.08 : 1.16;
    const prevS = cam[side].scale;
    zoomStage(side, e.deltaY < 0 ? step : 1 / step, e.clientX - r.left, e.clientY - r.top);
    if (prevS > 1.03 && cam[side].scale <= 1.03) wheelEdgeGuardUntil = Date.now() + 450;
  }, { passive: false });
  stage._getEdgeGuardUntil = () => wheelEdgeGuardUntil;

  stage.addEventListener("dblclick", e => {
    if (e.target.closest(".rp-pin-dot, .rp-jx-elem")) return;
    const r = stage.getBoundingClientRect();
    if (cam[side].scale > 1.15) resetCam(side);
    else zoomStage(side, 2.2 / cam[side].scale, e.clientX - r.left, e.clientY - r.top);
  });

  stage.addEventListener("pointerdown", e => {
    if (e.target.closest(".rp-pin-dot, .rp-jx-elem, .rp-pip-dock")) return;
    if (e.pointerType === "mouse" && e.button !== 0 && e.button !== 1) return;
    activePtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePtrs.size === 2) {
      pan = null;
      const pts = [...activePtrs.values()];
      pinch = { dist: Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y), mx: (pts[0].x + pts[1].x) / 2, my: (pts[0].y + pts[1].y) / 2 };
      try { stage.setPointerCapture(e.pointerId); } catch {}
      return;
    }
    if (e.pointerType === "touch" && cam[side].scale <= 1.02) return;
    pan = { id: e.pointerId, lx: e.clientX, ly: e.clientY, sx: e.clientX, sy: e.clientY, moved: false };
    stage.classList.add("panning");
    try { stage.setPointerCapture(e.pointerId); } catch {}
  });

  stage.addEventListener("pointermove", e => {
    if (activePtrs.has(e.pointerId)) activePtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && activePtrs.size >= 2) {
      const pts = [...activePtrs.values()];
      const nd = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      if (pinch.dist > 8 && nd > 8) {
        const r = stage.getBoundingClientRect();
        zoomStage(side, nd / pinch.dist, (pts[0].x + pts[1].x) / 2 - r.left, (pts[0].y + pts[1].y) / 2 - r.top);
        pinch.dist = nd;
      }
      return;
    }
    if (!pan || pan.id !== e.pointerId) return;
    const dx = e.clientX - pan.lx, dy = e.clientY - pan.ly;
    if (!pan.moved && Math.hypot(e.clientX - pan.sx, e.clientY - pan.sy) > 4) pan.moved = true;
    pan.lx = e.clientX; pan.ly = e.clientY;
    if (pan.moved) panStage(side, dx, dy);
  });

  const endPtr = e => {
    activePtrs.delete(e.pointerId);
    if (activePtrs.size < 2) pinch = null;
    if (pan && pan.id === e.pointerId) {
      if (pan.moved) { suppressStageClick = true; setTimeout(() => { suppressStageClick = false; }, 60); }
      pan = null;
      stage.classList.remove("panning");
    }
    try { stage.releasePointerCapture(e.pointerId); } catch {}
  };
  stage.addEventListener("pointerup", endPtr);
  stage.addEventListener("pointercancel", endPtr);
}

function renderListAndChips() {
  const chipsHtml = D.items.map((x, i) => \`<button type="button" class="qchip \${x.status==="NG"?"is-ng":(x.status==="RISK"?"is-warn":"")} \${i===activeIdx?"active":""}" data-i="\${i}"><span class="dot"></span>#\${x.index} \${D.views.length>1?"["+esc(x.viewName)+"] ":""}\${esc(dispName(x))}</button>\`).join("");
  const qc = $("#rp-qchips");
  if (qc) {
    qc.innerHTML = chipsHtml;
    qc.querySelectorAll(".qchip").forEach(b => b.addEventListener("click", () => selectItem(Number(b.dataset.i), true, true)));
    const actChip = qc.querySelector(".qchip.active");
    if (actChip && !isDesktopHud()) actChip.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }
  const list = $("#rp-dim-list");
  const filtered = D.items.map((x, i) => ({ x, i })).filter(({ x }) => filterMode === "ALL" ? true : (filterMode === "OK" ? x.status === "OK" : x.status !== "OK"));
  list.innerHTML = filtered.map(({ x, i }) => {
    const st = ST[x.status] || ST.PENDING;
    const isWarn = x.status === "RISK", isNg = x.status === "NG";
    const badgeHtml = isNg
      ? \`<span class="badge badge-ng">NG</span>\`
      : (isWarn ? \`<span class="badge badge-warn">\${x.outOfTolCount ? "⚠️" + x.outOfTolCount + "超" : "风险"}</span>\` : \`<span class="dim-ok-quiet">OK</span>\`);
    return \`<div class="dim-row\${i===activeIdx?" active":""}\${isWarn?" is-warn":""}\${isNg?" is-ng":""}" data-i="\${i}">
      <div class="dim-top">
        <span class="dim-name-grp"><span class="dim-num">\${x.index}</span>\${D.views.length>1?\`<span class="face-tag">\${esc(x.viewName)}</span>\`:""}<span class="dim-name-txt">\${esc(dispName(x))}</span></span>
        <span style="display:inline-flex;align-items:center;gap:8px;flex-shrink:0;"><strong class="dim-val mono">\${fmt(x.actual)} \${x.unit||"mm"}</strong>\${badgeHtml}</span>
      </div>
    </div>\`;
  }).join("") || '<div style="color:var(--muted);font-size:14px;padding:16px;text-align:center;">暂无匹配检测项</div>';
  list.querySelectorAll(".dim-row").forEach(el => el.addEventListener("click", () => {
    selectItem(Number(el.dataset.i), true, true);
    if (typeof closeDimDropdown === "function" && (!rightPinned || !isDesktopHud())) closeDimDropdown(true);
  }));
}

function updateSpcDock() {
  const it = D.items[activeIdx], dot = $("#rp-dock-dot"), txt = $("#rp-dock-txt");
  const ddDot = $("#rp-dd-dot"), ddLbl = $("#rp-dd-lbl");
  if (!it) {
    if (txt) txt.textContent = "暂无检测项数据";
    if (ddLbl) ddLbl.textContent = "尺寸清单";
    return;
  }
  const st = ST[it.status] || ST.PENDING, u = it.unit || "mm";
  const stCls = it.status === "NG" ? " is-ng" : (it.status === "RISK" ? " is-warn" : "");
  if (dot) dot.className = "dk-dot" + stCls;
  if (txt) txt.innerHTML = \`#\${it.index} \${esc(dispName(it))} · <span class="mono" style="color:#93c5fd;">\${fmt(it.actual)} \${u}</span> · \${st.l}\`;
  if (ddDot) ddDot.className = "dd-dot" + stCls;
  if (ddLbl) ddLbl.textContent = \`#\${it.index} \${dispName(it)}\`;
  const ddCnt = $("#rp-dim-trigger .dd-cnt");
  if (ddCnt) ddCnt.textContent = \`\${it.index}/\${D.items.length}\`;
}

function renderSpc() {
  updateSpcDock();
  const metaHost = $("#rp-spc-meta"), chartHost = $("#spc-chart-host"), metHost = $("#spc-metrics-host"), noteHost = $("#spc-note-host"), scaleSeg = $("#spc-scale-seg"), it = D.items[activeIdx];
  if (!it) {
    if (metaHost) metaHost.innerHTML = "";
    if (scaleSeg) scaleSeg.style.display = "none";
    if (chartHost) chartHost.innerHTML = '<div style="color:var(--muted);padding:12px;">暂无检测数据</div>';
    if (metHost) metHost.innerHTML = "";
    if (noteHost) noteHost.innerHTML = "";
    return;
  }
  const st = ST[it.status] || ST.PENDING, trials = it.trials || [], u = it.unit || "mm";
  const dev = (it.actual != null && it.nom != null) ? (it.actual - it.nom) : null;
  const isAutoSummaryNote = /^\\d+\\s*次均值\\s/.test(it.note || "") || /^实测\\s/.test(it.note || "");
  const noteHtml = (it.note && (!isAutoSummaryNote || it.outOfTolCount > 0)) ? \`<div class="spc-note">\${esc(it.note)}</div>\` : "";
  const isWarn = it.status === "RISK", isNg = it.status === "NG";
  const tolStr = Math.abs(it.up + it.low) < 1e-6
    ? \`±\${Math.abs(it.up)}\`
    : \`\${it.low>=0?"+":""}\${it.low}/+\${Math.abs(it.up)}\`;
  const devStr = dev == null ? "—" : (dev >= 0 ? "+" : "") + dev.toFixed(4);

  // 左侧紧凑控制列：尺寸名称/结论 + 标称公差 + 切换控件 + 固定/收起（去掉顶部一整条）
  if (metaHost) {
    metaHost.innerHTML = \`<div class="spc-ctrl-top"><strong class="spc-title" title="#\${it.index} \${esc(dispName(it))}">#\${it.index} \${esc(dispName(it))}</strong><span class="badge \${st.cls}">\${st.l}</span></div>
      <div class="spc-spec-chip mono" style="margin-top:4px;" title="标称 \${fmt(it.nom)} (\${tolStr} \${u})">标称 \${fmt(it.nom)} (\${tolStr} \${u})</div>\`;
  }
  if (scaleSeg) {
    scaleSeg.style.display = trials.length >= 2 ? "inline-flex" : "none";
    scaleSeg.querySelectorAll("button").forEach(b => b.classList.toggle("active", b.dataset.scale === spcScale));
  }
  if (noteHost) noteHost.innerHTML = noteHtml;

  if (trials.length < 2) {
    const rows = D.items.filter(x => x.actual != null).map(x => {
      const span = Math.max(1e-6, x.up - x.low), pct = Math.max(0, Math.min(100, ((x.actual - (x.nom + x.low)) / span) * 100));
      const xst = ST[x.status] || ST.PENDING;
      return \`<div style="display:grid;grid-template-columns:130px 1fr 100px;align-items:center;gap:8px;padding:5px 0;border-bottom:1px solid rgba(226,232,240,.8);font-size:12.5px;">
        <strong style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">#\${x.index} \${esc(dispName(x))}</strong>
        <div style="position:relative;height:10px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:99px;"><div style="position:absolute;left:50%;top:0;bottom:0;border-left:1px dashed #64748b;"></div><div style="position:absolute;left:\${pct}%;top:50%;width:9px;height:9px;border-radius:50%;background:\${xst.c};transform:translate(-50%,-50%);border:2px solid #fff;box-shadow:0 0 0 1px \${xst.c};"></div></div>
        <span class="mono" style="text-align:right;font-weight:700;color:\${xst.c}">\${fmt(x.actual)} \${x.unit||"mm"}</span></div>\`;
    }).join("");
    if (chartHost) chartHost.innerHTML = \`<div style="padding:4px 8px;max-height:126px;overflow-y:auto;">\${rows || '<div style="color:var(--muted);font-size:13px;">尚未导入实测数值</div>'}</div>\`;
    if (metHost) {
      metHost.className = "spc-metrics two";
      metHost.innerHTML = \`<div class="hero-card primary\${isNg?" is-ng":(isWarn?" is-warn":"")}">
          <span class="hero-lbl">实测值</span>
          <div class="hero-val mono">\${fmt(it.actual)} <small>\${u}</small></div>
          <span class="hero-pill \${isNg?"bad":(isWarn?"warn":"good")}">偏差 \${devStr}</span>
        </div>
        <div class="hero-card secondary">
          <span class="hero-lbl">公差范围</span>
          <div class="hero-val mono" style="color:var(--text);">\${tolStr} <small>\${u}</small></div>
          <span class="hero-pill soft mono">标称 \${fmt(it.nom)}</span>
        </div>\`;
    }
    return;
  }

  trialIdx = Math.max(0, Math.min(trials.length - 1, trialIdx));
  const isP = window.innerWidth <= 560, W = isP ? 360 : 680, H = isP ? 148 : 132;
  const padL = isP ? 62 : 78, plotL = padL + 8, padR = 14, padT = 22, padB = 18, plotW = W - plotL - padR, plotH = H - padT - padB;
  const usl = it.nom + it.up, lsl = it.nom + it.low, dMin = Math.min(...trials), dMax = Math.max(...trials);
  let maxIdx = 0, minIdx = 0;
  for (let i = 1; i < trials.length; i++) {
    if (trials[i] > trials[maxIdx]) maxIdx = i;
    if (trials[i] < trials[minIdx]) minIdx = i;
  }
  let yMin, yMax;
  if (spcScale === "tol") { const lo = Math.min(lsl, dMin), hi = Math.max(usl, dMax), pad = Math.max((hi - lo) * 0.26, 0.002); yMin = lo - pad; yMax = hi + pad; }
  else { const sp = Math.max(dMax - dMin, 0.002); yMin = dMin - sp * 0.66; yMax = dMax + sp * 0.66; }
  const mapX = i => plotL + (trials.length === 1 ? plotW / 2 : (i / (trials.length - 1)) * plotW);
  const mapY = v => padT + (1 - (v - yMin) / Math.max(1e-9, yMax - yMin)) * plotH;
  const yU = mapY(usl), yL = mapY(lsl), yN = mapY(it.nom), yM = mapY(it.mean);
  const pts = trials.map((v, i) => \`\${mapX(i).toFixed(1)},\${mapY(v).toFixed(1)}\`).join(" ");
  const curX = mapX(trialIdx), curY = mapY(trials[trialIdx]);
  const tipX = Math.max(plotL + 54, Math.min(W - padR - 54, curX));
  const isInd = document.documentElement.getAttribute("data-ui") === "industrial";
  const lineStroke = isInd ? "#0f4c81" : "#2563eb";
  const bandFill = isInd ? "#eef4fa" : "#ecfdf5";
  const tolPx = Math.abs(yL - yU);
  const tolLabels = tolPx >= 24
    ? \`<text x="\${padL-5}" y="\${yU+3.5}" text-anchor="end" font-size="\${isP?9.5:11}" font-weight="700" fill="#dc2626">U \${usl.toFixed(4)}</text>
       <text x="\${padL-5}" y="\${yL+3.5}" text-anchor="end" font-size="\${isP?9.5:11}" font-weight="700" fill="#dc2626">L \${lsl.toFixed(4)}</text>
       <text x="\${padL-5}" y="\${yN+3.5}" text-anchor="end" font-size="\${isP?9.5:11}" font-weight="600" fill="#475569">\${it.nom.toFixed(4)}</text>\`
    : (tolPx >= 11
      ? \`<text x="\${padL-5}" y="\${yU+2.5}" text-anchor="end" font-size="\${isP?9.5:11}" font-weight="700" fill="#dc2626">U \${usl.toFixed(4)}</text>
         <text x="\${padL-5}" y="\${yL+5.5}" text-anchor="end" font-size="\${isP?9.5:11}" font-weight="700" fill="#dc2626">L \${lsl.toFixed(4)}</text>\`
      : \`<text x="\${padL-5}" y="\${yN+3.5}" text-anchor="end" font-size="\${isP?9.5:10.5}" font-weight="700" fill="#dc2626">公差 \${it.nom.toFixed(4)}</text>\`);
  const tolBand = spcScale === "tol"
    ? \`<rect x="\${padL}" y="\${Math.min(yU,yL)}" width="\${W-padL-padR}" height="\${tolPx}" fill="\${bandFill}"/>
       <line x1="\${padL}" y1="\${yU}" x2="\${W-padR}" y2="\${yU}" stroke="#dc2626" stroke-width="1.3" stroke-dasharray="5 3"/>
       <line x1="\${padL}" y1="\${yL}" x2="\${W-padR}" y2="\${yL}" stroke="#dc2626" stroke-width="1.3" stroke-dasharray="5 3"/>
       <line x1="\${padL}" y1="\${yN}" x2="\${W-padR}" y2="\${yN}" stroke="#94a3b8" stroke-dasharray="4 4"/>
       \${tolLabels}\`
    : \`<line x1="\${padL}" y1="\${yM}" x2="\${W-padR}" y2="\${yM}" stroke="\${lineStroke}" stroke-dasharray="4 4" opacity=".65"/>
       <text x="\${padL-5}" y="\${mapY(dMax)+3.5}" text-anchor="end" font-size="\${isP?9.5:11}" font-weight="700" fill="#c2410c">\${dMax.toFixed(4)}</text>
       <text x="\${padL-5}" y="\${yM+3.5}" text-anchor="end" font-size="\${isP?9.5:11}" font-weight="700" fill="\${lineStroke}">\${it.mean.toFixed(4)}</text>
       <text x="\${padL-5}" y="\${mapY(dMin)+3.5}" text-anchor="end" font-size="\${isP?9.5:11}" font-weight="700" fill="#0369a1">\${dMin.toFixed(4)}</text>\`;
  const xTicks = [0, Math.floor((trials.length - 1) / 4), Math.floor((trials.length - 1) / 2), Math.floor((trials.length - 1) * 3 / 4), trials.length - 1]
    .filter((v, i, a) => a.indexOf(v) === i).map(i => \`<text x="\${mapX(i)}" y="\${H-3.5}" text-anchor="middle" font-size="\${isP?9.5:11}" font-weight="600" fill="#475569">#\${i+1}</text>\`).join("");
  const dots = trials.map((v, i) => {
    const act = i === trialIdx, oot = v > usl + 1e-9 || v < lsl - 1e-9;
    const isExt = (i === maxIdx || i === minIdx) && dMax > dMin + 1e-9;
    const halo = oot
      ? \`<circle cx="\${mapX(i)}" cy="\${mapY(v)}" r="7" fill="rgba(220,38,38,.20)"/>\`
      : (isExt ? \`<circle cx="\${mapX(i)}" cy="\${mapY(v)}" r="7.2" fill="\${i===maxIdx?"rgba(234,88,12,.22)":"rgba(2,132,199,.22)"}"/>\` : "");
    const fillCol = act ? (oot ? "#dc2626" : "#0f172a") : (oot ? "#dc2626" : (isExt ? (i === maxIdx ? "#ea580c" : "#0284c7") : lineStroke));
    return halo + \`<circle cx="\${mapX(i)}" cy="\${mapY(v)}" r="\${act?5.0:(oot||isExt?4.2:2.8)}" fill="\${fillCol}" stroke="#fff" stroke-width="1.4" style="cursor:pointer" data-t="\${i}"/>\`;
  }).join("");

  let extremaSvg = "";
  if (dMax > dMin + 1e-9) {
    const bw = isP ? 88 : 102, bh = 17;
    const drawPin = (idx, val, preferAbove, label, bg, bd, fg) => {
      const px = mapX(idx), py = mapY(val);
      const bx = Math.max(plotL + bw / 2, Math.min(W - padR - bw / 2, px));
      let above = preferAbove;
      let by = above ? (py - 19) : (py + 19);
      if (above && by - bh / 2 < 20) {
        if (Math.abs(bx - tipX) > bw / 2 + 54) by = Math.max(9.5, py - 17);
        else { above = false; by = Math.min(H - padB - 8, py + 19); }
      }
      if (!above && by + bh / 2 > H - padB + 3) {
        above = true;
        by = Math.max(20, py - 19);
      }
      const ay = above ? (by + bh / 2) : (by - bh / 2);
      const ty = above ? (py - 5.2) : (py + 5.2);
      const arrowPts = above
        ? \`\${px.toFixed(1)},\${ty.toFixed(1)} \${(px-3.3).toFixed(1)},\${(ty-4.0).toFixed(1)} \${(px+3.3).toFixed(1)},\${(ty-4.0).toFixed(1)}\`
        : \`\${px.toFixed(1)},\${ty.toFixed(1)} \${(px-3.3).toFixed(1)},\${(ty+4.0).toFixed(1)} \${(px+3.3).toFixed(1)},\${(ty+4.0).toFixed(1)}\`;
      const stemEndY = above ? (ty - 3.6) : (ty + 3.6);
      return \`<g style="cursor:pointer" data-t="\${idx}">
        <line x1="\${bx.toFixed(1)}" y1="\${ay.toFixed(1)}" x2="\${px.toFixed(1)}" y2="\${stemEndY.toFixed(1)}" stroke="\${bd}" stroke-width="1.2"/>
        <polygon points="\${arrowPts}" fill="\${bd}"/>
        <g transform="translate(\${bx.toFixed(1)},\${by.toFixed(1)})">
          <rect x="\${(-bw/2).toFixed(1)}" y="\${(-bh/2).toFixed(1)}" width="\${bw}" height="\${bh}" rx="5" fill="\${bg}" stroke="\${bd}" stroke-width="1.2"/>
          <text y="3.3" text-anchor="middle" fill="\${fg}" font-size="\${isP?9.2:10.5}" font-weight="800" font-family="Microsoft YaHei,Consolas,sans-serif">\${label} \${val.toFixed(4)}</text>
        </g>
      </g>\`;
    };
    extremaSvg = drawPin(maxIdx, dMax, true, "最大", "#fff7ed", "#ea580c", "#c2410c")
               + drawPin(minIdx, dMin, false, "最小", "#f0f9ff", "#0284c7", "#0369a1");
  }

  const curOot = trials[trialIdx] > usl + 1e-9 || trials[trialIdx] < lsl - 1e-9;
  const pct = it.tolUsagePct ?? 0;
  const repCls = (it.outOfTolCount || isNg) ? "bad" : (pct <= 30 ? "good" : "warn");
  const repTxt = it.outOfTolCount ? \`⚠️ \${it.outOfTolCount}次超差 · \${pct}%\` : \`占公差 \${pct}%\`;

  if (chartHost) {
    chartHost.innerHTML = \`<svg class="spc-svg" id="spc-svg" viewBox="0 0 \${W} \${H}">
        \${tolBand}
        <line x1="\${curX.toFixed(1)}" y1="\${padT}" x2="\${curX.toFixed(1)}" y2="\${H-padB}" stroke="#94a3b8" stroke-width="1" stroke-dasharray="3 3"/>
        <polyline fill="none" stroke="\${lineStroke}" stroke-width="2.0" points="\${pts}"/>
        \${dots}
        \${extremaSvg}
        <g transform="translate(\${tipX},10)"><rect x="-52" y="-9.5" width="104" height="19" rx="6" fill="\${curOot?"#dc2626":"#0f172a"}"/><text y="3" text-anchor="middle" fill="#fff" font-size="11" font-weight="700" font-family="Consolas,monospace">#\${trialIdx+1}: \${trials[trialIdx].toFixed(4)}</text></g>
        \${xTicks}
      </svg>\`;
  }
  if (metHost) {
    metHost.className = "spc-metrics";
    metHost.innerHTML = \`<div class="hero-card primary\${isNg?" is-ng":(isWarn?" is-warn":"")}">
        <span class="hero-lbl">\${trials.length}次极差</span>
        <div class="hero-val mono">\${fmt(it.range)} <small>\${u}</small></div>
        <span class="hero-pill \${repCls}">\${repTxt}</span>
      </div>
      <div class="hero-card secondary">
        <span class="hero-lbl">实测均值</span>
        <div class="hero-val mono" style="color:\${isNg?"var(--ng)":(isWarn?"var(--warn)":"var(--navy)")};">\${fmt(it.mean)} <small>\${u}</small></div>
        <span class="hero-pill \${isNg?"soft-ng":"soft"} mono">偏差 \${devStr}</span>
      </div>
      <div class="hero-card secondary">
        <span class="hero-lbl">实测范围</span>
        <div class="hero-val range-val mono">\${fmt(it.min)} ~ \${fmt(it.max)}</div>
        <span class="hero-pill soft mono">6σ \${fmt(it.sigma6)}</span>
      </div>\`;
  }

  const svgEl = $("#spc-svg");
  const pickFromClientX = cx => {
    const r = svgEl.getBoundingClientRect();
    if (!r.width) return;
    const svgX = ((cx - r.left) / r.width) * W;
    const ratio = Math.max(0, Math.min(1, (svgX - plotL) / Math.max(1, plotW)));
    const next = Math.round(ratio * (trials.length - 1));
    if (next !== trialIdx) { trialIdx = next; renderSpc(); highlightRawRow(); }
  };
  svgEl?.addEventListener("pointermove", e => { if (e.pointerType === "mouse" || e.buttons === 1) pickFromClientX(e.clientX); });
  svgEl?.addEventListener("click", e => {
    const dt = e.target.closest("[data-t]");
    if (dt) {
      const next = Number(dt.dataset.t);
      if (Number.isFinite(next) && next !== trialIdx) { trialIdx = next; renderSpc(); highlightRawRow(); }
      return;
    }
    pickFromClientX(e.clientX);
  });
}

/* ==================== 第 2 页：工业级纯数据表 + 点击名称悬浮定位图 ==================== */
const locImgCache = new Map();
function loadImgCached(src) {
  if (!src) return Promise.resolve(null);
  if (locImgCache.has(src)) return locImgCache.get(src);
  const p = new Promise(res => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => res(null);
    im.src = src;
  });
  locImgCache.set(src, p);
  return p;
}

async function drawLocCrop(canvas, src, pin, rot, flip, labelIdx, statusCol, jxElem, jxRef) {
  const ctx = canvas.getContext("2d");
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  const img = await loadImgCached(src);
  if (!img || !img.naturalWidth) return;
  const nw = img.naturalWidth, nh = img.naturalHeight;

  let cx = nw / 2, cy = nh / 2, hasPt = false;
  if (pin) {
    const u = pin.type === "line" ? (pin.u1 + pin.u2) / 2 : pin.u;
    const v = pin.type === "line" ? (pin.v1 + pin.v2) / 2 : pin.v;
    cx = u * nw; cy = v * nh; hasPt = true;
  } else if (jxElem && jxRef) {
    cx = ((jxElem.cx || 0) / (jxRef.refW || nw)) * nw;
    cy = ((jxElem.cy || 0) / (jxRef.refH || nh)) * nh;
    hasPt = true;
  }

  let cropSpan = Math.min(nw, nh) * (hasPt ? 0.34 : 1.0);
  if (pin && pin.type === "line") {
    const dist = Math.hypot((pin.u2 - pin.u1) * nw, (pin.v2 - pin.v1) * nh);
    cropSpan = Math.max(cropSpan, dist * 1.9);
  }
  if (jxElem && jxElem.type === "Circle" && jxElem.radius && jxRef) {
    const rPx = jxElem.radius * (nw / (jxRef.refW || nw));
    cropSpan = Math.max(cropSpan * 0.72, rPx * 3.2);
  }
  const zoom = hasPt ? Math.min(Math.max(W / cropSpan, H / cropSpan), 5.5) : Math.min(W / nw, H / nh) * 0.94;

  ctx.save();
  ctx.translate(W / 2, H / 2);
  if (rot) ctx.rotate((rot * Math.PI) / 180);
  if (flip) ctx.scale(-1, 1);
  ctx.scale(zoom, zoom);
  ctx.translate(-cx, -cy);
  ctx.drawImage(img, 0, 0);

  if (pin && pin.type === "line") {
    ctx.strokeStyle = "#2563eb";
    ctx.lineWidth = Math.max(3 / zoom, 1.5);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(pin.u1 * nw, pin.v1 * nh);
    ctx.lineTo(pin.u2 * nw, pin.v2 * nh);
    ctx.stroke();
  }
  if (jxElem && jxRef) {
    const sx = nw / (jxRef.refW || nw), sy = nh / (jxRef.refH || nh), pts = jxElem.points || [];
    ctx.save();
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = Math.max(7 / zoom, 2);
    if (jxElem.type === "Circle" && pts.length >= 1) {
      ctx.beginPath();
      ctx.arc(pts[0].x * sx, pts[0].y * sy, (jxElem.radius || 0) * sx, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(37,99,235,0.18)";
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "#2563eb";
      ctx.lineWidth = Math.max(3 / zoom, 1.5);
      ctx.stroke();
    } else if (pts.length >= 2) {
      ctx.beginPath();
      pts.forEach((p, idx) => idx === 0 ? ctx.moveTo(p.x * sx, p.y * sy) : ctx.lineTo(p.x * sx, p.y * sy));
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();

  if (hasPt) {
    // 绘制精准十字准星 + 编号定位徽章
    ctx.save();
    ctx.strokeStyle = "rgba(37,99,235,.55)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(W / 2, 10); ctx.lineTo(W / 2, H - 10);
    ctx.moveTo(10, H / 2); ctx.lineTo(W - 10, H / 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, 26, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(37,99,235,.18)";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, 16, 0, Math.PI * 2);
    ctx.fillStyle = statusCol || "#2563eb";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 16px Consolas, Microsoft YaHei, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(labelIdx), W / 2, H / 2 + 1);
    ctx.restore();
  }
}

function closeLocPopover() {
  locPopIdx = -1;
  $("#tbl-loc-pop")?.classList.remove("on");
  if (!$("#rp-dim-drawer")?.classList.contains("is-open") || isDesktopHud()) {
    $("#mob-sheet-backdrop")?.classList.remove("on");
  }
  document.querySelectorAll("#p2-tbl-host tr.is-sel").forEach(tr => tr.classList.remove("is-sel"));
}

function openLocPopover(idx, anchorEl) {
  const pop = $("#tbl-loc-pop"), it = D.items[idx];
  if (!pop || !it) return;
  locPopIdx = idx;
  document.querySelectorAll("#p2-tbl-host tr.is-sel").forEach(tr => tr.classList.remove("is-sel"));
  anchorEl?.closest("tr")?.classList.add("is-sel");

  const st = ST[it.status] || ST.PENDING, u = it.unit || "mm";
  const v = D.views.find(x => x.id === it.viewId) || D.views[0];
  const sh = (v?.shots || []).find(s => s.id === it.shotId) || (v?.shots || [])[0] || null;
  const jxElem = (it.jxId != null && v?.jx?.elements) ? v.jx.elements.find(e => e.id === it.jxId) : null;

  const m = getTolMetrics(it);
  const tolStr = !m.hasTol ? "—" : (Math.abs(it.up + it.low) < 1e-6 ? \`±\${Math.abs(it.up)}\` : \`\${it.low>=0?"+":""}\${it.low}/+\${Math.abs(it.up)}\`);
  const devStr = m.dev == null ? "—" : (m.dev >= 0 ? "+" : "") + m.dev.toFixed(4);
  $("#tlp-title").innerHTML = \`<span class="dim-num" style="background:\${st.c};color:#fff;">\${it.index}</span><span>\${esc(dispName(it))}</span><span class="badge \${st.cls}">\${it.outOfTolCount ? \`\${it.outOfTolCount}次超差\` : st.l}</span>\`;
  const tlpMet = $("#tlp-metrics");
  if (tlpMet) {
    tlpMet.innerHTML = \`<span>标称 <b>\${fmt(it.nom)} \${tolStr}</b> \${u}</span><span>实测 <b>\${fmt(m.val)}</b>（Δ \${devStr}）</span>\${m.hasRep && it.range != null ? \`<span>极差 R <b>\${fmt(it.range)}</b></span><span>区间 <b>\${fmt(it.min)} ~ \${fmt(it.max)}</b></span>\` : ""}\`;
  }
  $("#tlp-cap-l").textContent = it.leftPin ? "已定位" : "未标点";
  $("#tlp-cap-r").textContent = (it.rightPin || jxElem) ? (v ? v.name : "已定位") : "未标点";

  const bodyL = $("#tlp-body-l"), bodyR = $("#tlp-body-r");
  if (D.blueprint.src) {
    bodyL.innerHTML = '<canvas class="tlp-cvs" id="tlp-cvs-l" width="520" height="372"></canvas>';
    drawLocCrop($("#tlp-cvs-l"), D.blueprint.src, it.leftPin, D.blueprint.rot || 0, !!D.blueprint.flipX, it.index, st.c, null, null);
  } else {
    bodyL.innerHTML = '<div class="tlp-empty">未导入客户图纸</div>';
  }
  if (sh && sh.src) {
    bodyR.innerHTML = '<canvas class="tlp-cvs" id="tlp-cvs-r" width="520" height="372"></canvas>';
    drawLocCrop($("#tlp-cvs-r"), sh.src, it.rightPin, v?.rot || 0, !!v?.flipX, it.index, st.c, jxElem, v?.jx || null);
  } else {
    bodyR.innerHTML = '<div class="tlp-empty">未导入测量实景图</div>';
  }

  pop.classList.add("on");
  if (!isDesktopHud()) {
    pop.style.left = "";
    pop.style.top = "";
    $("#mob-sheet-backdrop")?.classList.add("on");
    return;
  }
  const pw = pop.offsetWidth || 576, ph = pop.offsetHeight || 268;
  const ar = anchorEl ? anchorEl.getBoundingClientRect() : { left: 100, right: 200, top: 120, bottom: 150 };
  let left = Math.min(window.innerWidth - pw - 12, Math.max(12, ar.left + 12));
  let top = ar.bottom + 8;
  if (top + ph > window.innerHeight - 12) top = Math.max(12, ar.top - ph - 8);
  pop.style.left = left + "px";
  pop.style.top = top + "px";
}

function getTolMetrics(x) {
  const hasRep = D.maxTrials >= 2;
  const val = hasRep ? (x.mean ?? x.actual) : x.actual;
  const hasTol = x.nom != null && x.up != null && x.low != null && isFinite(x.up - x.low) && (x.up - x.low) > 1e-12;
  const lsl = hasTol ? (x.nom + x.low) : null;
  const usl = hasTol ? (x.nom + x.up) : null;
  const span = hasTol ? (usl - lsl) : 0;
  const dev = (val != null && x.nom != null) ? (val - x.nom) : null;
  let edgeRatio = 0;
  if (hasTol && val != null) {
    if (val >= x.nom) edgeRatio = (val - x.nom) / Math.max(1e-9, usl - x.nom);
    else edgeRatio = (x.nom - val) / Math.max(1e-9, x.nom - lsl);
  }
  const loVal = (hasRep && x.min != null) ? x.min : val;
  const hiVal = (hasRep && x.max != null) ? x.max : val;
  const loBreach = hasTol && loVal != null && loVal < lsl - 1e-9;
  const hiBreach = hasTol && hiVal != null && hiVal > usl + 1e-9;
  const valOot = hasTol && val != null && (val < lsl - 1e-9 || val > usl + 1e-9);
  return { hasRep, val, hasTol, lsl, usl, span, dev, edgeRatio, loVal, hiVal, loBreach, hiBreach, valOot };
}

function buildTolGaugeSvg(x, isMob = false) {
  const m = getTolMetrics(x);
  const W = isMob ? 260 : 178, H = isMob ? 22 : 24;
  const xL = isMob ? 30 : 24, xU = W - xL, bandW = xU - xL;
  const cy = H / 2, ty = cy - 4, th = 8;
  const cW = bandW * 0.16;
  if (!m.hasTol || m.val == null) {
    const lbl = x.status === "UNMEAS" ? "2D不可测" : (m.val == null ? "待实测" : "无公差限");
    return \`<svg class="p2-gauge-svg" viewBox="0 0 \${W} \${H}" aria-hidden="true"><rect x="\${xL}" y="\${ty}" width="\${bandW}" height="\${th}" rx="4" fill="rgba(148,163,184,.18)"/><text x="\${W/2}" y="\${cy+3.5}" text-anchor="middle" font-size="10" font-weight="700" fill="#64748b">\${lbl}</text></svg>\`;
  }
  const mapX = v => clamp(xL + ((v - m.lsl) / m.span) * bandW, 5.5, W - 5.5);
  const xNom = clamp(xL + ((x.nom - m.lsl) / m.span) * bandW, xL, xU);
  const dotX = mapX(m.val);
  let rngSvg = "";
  if (m.hasRep && x.min != null && x.max != null) {
    const x1 = mapX(x.min), x2 = mapX(x.max);
    const rw = Math.max(5, x2 - x1);
    const rx = clamp(Math.min(x1, x2) - (rw - (x2 - x1)) / 2, 4, W - 4 - rw);
    const rCls = (m.loBreach || m.hiBreach || x.status === "NG") ? " is-ng" : ((x.status === "RISK" || (x.tolUsagePct ?? 0) > 45) ? " is-warn" : "");
    rngSvg = \`<rect class="tg-rng\${rCls}" x="\${rx.toFixed(1)}" y="\${(cy-2.8).toFixed(1)}" width="\${rw.toFixed(1)}" height="5.6" rx="2.8"/>\`;
  }
  const dCls = (m.valOot || x.status === "NG") ? " is-ng" : ((x.status === "RISK" || m.loBreach || m.hiBreach || m.edgeRatio >= 0.75) ? " is-warn" : "");
  const arrL = m.loBreach ? \`<polygon class="tg-arr" points="1.5,\${cy} 7,\${cy-3.8} 7,\${cy+3.8}"/>\` : "";
  const arrR = m.hiBreach ? \`<polygon class="tg-arr" points="\${W-1.5},\${cy} \${W-7},\${cy-3.8} \${W-7},\${cy+3.8}"/>\` : "";
  const tip = \`LSL \${fmt(m.lsl)} · 标称 \${fmt(x.nom)} · USL \${fmt(m.usl)} | 实测 \${fmt(m.val)}\${m.hasRep && x.min != null ? \` (区间 \${fmt(x.min)} ~ \${fmt(x.max)})\` : ""}\`;
  return \`<svg class="p2-gauge-svg" viewBox="0 0 \${W} \${H}" role="img" aria-label="\${esc(tip)}">
    <title>\${esc(tip)}</title>
    <rect class="tg-bg-oot" x="2" y="\${ty}" width="\${(xL-2).toFixed(1)}" height="\${th}" rx="4"/>
    <rect class="tg-bg-oot" x="\${xU}" y="\${ty}" width="\${(W-2-xU).toFixed(1)}" height="\${th}" rx="4"/>
    <rect class="tg-bg-warn" x="\${xL}" y="\${ty}" width="\${cW.toFixed(1)}" height="\${th}"/>
    <rect class="tg-bg-safe" x="\${(xL+cW).toFixed(1)}" y="\${ty}" width="\${(bandW-2*cW).toFixed(1)}" height="\${th}"/>
    <rect class="tg-bg-warn" x="\${(xU-cW).toFixed(1)}" y="\${ty}" width="\${cW.toFixed(1)}" height="\${th}"/>
    <line class="tg-lim\${m.loBreach?" is-hit":""}" x1="\${xL}" y1="3" x2="\${xL}" y2="\${H-3}"/>
    <line class="tg-lim\${m.hiBreach?" is-hit":""}" x1="\${xU}" y1="3" x2="\${xU}" y2="\${H-3}"/>
    <line class="tg-nom" x1="\${xNom.toFixed(1)}" y1="4" x2="\${xNom.toFixed(1)}" y2="\${H-4}"/>
    \${rngSvg}
    <circle class="tg-dot\${dCls}" cx="\${dotX.toFixed(1)}" cy="\${cy}" r="4.3"/>
    \${arrL}\${arrR}
  </svg>\`;
}

function buildMiniSparkSvg(x) {
  const trials = x.trials || [];
  if (trials.length < 2) return "";
  const m = getTolMetrics(x);
  const W = 176, H = 40, px = 5, py = 4.5;
  let yLo = Math.min(...trials), yHi = Math.max(...trials);
  if (m.hasTol) { yLo = Math.min(yLo, m.lsl); yHi = Math.max(yHi, m.usl); }
  const pad = Math.max((yHi - yLo) * 0.14, m.hasTol ? m.span * 0.08 : 1e-4);
  yLo -= pad; yHi += pad;
  const mapX = k => px + (k / (trials.length - 1)) * (W - px * 2);
  const mapY = v => H - py - ((v - yLo) / Math.max(1e-9, yHi - yLo)) * (H - py * 2);
  let bandSvg = "";
  if (m.hasTol) {
    const yU = mapY(m.usl), yL = mapY(m.lsl), yN = mapY(x.nom);
    bandSvg = \`<rect class="sp-band" x="\${px}" y="\${yU.toFixed(1)}" width="\${W-px*2}" height="\${Math.max(1,yL-yU).toFixed(1)}" rx="2"/>
      <line class="sp-lim" x1="\${px}" y1="\${yU.toFixed(1)}" x2="\${W-px}" y2="\${yU.toFixed(1)}"/>
      <line class="sp-lim" x1="\${px}" y1="\${yL.toFixed(1)}" x2="\${W-px}" y2="\${yL.toFixed(1)}"/>
      <line class="sp-nom" x1="\${px}" y1="\${yN.toFixed(1)}" x2="\${W-px}" y2="\${yN.toFixed(1)}"/>\`;
  }
  const pts = trials.map((v, k) => \`\${mapX(k).toFixed(1)},\${mapY(v).toFixed(1)}\`).join(" ");
  let ootPts = "";
  if (m.hasTol) {
    trials.forEach((v, k) => {
      if (v > m.usl + 1e-9 || v < m.lsl - 1e-9) {
        ootPts += \`<circle class="sp-pt-oot" cx="\${mapX(k).toFixed(1)}" cy="\${mapY(v).toFixed(1)}" r="2.8"/>\`;
      }
    });
  }
  const lineCls = x.status === "NG" ? " is-ng" : (x.status === "RISK" || x.outOfTolCount ? " is-warn" : "");
  return \`<svg class="p2-spark-svg" viewBox="0 0 \${W} \${H}" aria-hidden="true">\${bandSvg}<polyline class="sp-line\${lineCls}" points="\${pts}"/>\${ootPts}</svg>\`;
}

function jumpToSpcFromTable(idx) {
  closeLocPopover();
  goPage(1);
  setTimeout(() => selectItem(idx, "both", true, null), 120);
}

function setP2Filter(f) {
  p2Filter = f;
  syncPage2Toolbar();
  closeLocPopover();
  renderPage2Table();
}

function focusP2Item(idx) {
  if (idx < 0 || !D.items[idx]) return;
  if (p2Mode !== "summary") {
    p2Mode = "summary";
    $("#p2-mode-seg")?.querySelectorAll("button[data-m]").forEach(b => b.classList.toggle("active", b.dataset.m === "summary"));
  }
  if (p2Filter !== "ALL" || p2Face !== "ALL" || p2Query) {
    p2Filter = "ALL"; p2Face = "ALL"; p2Query = "";
    syncPage2Toolbar();
  }
  p2ExpandIdx = idx;
  renderPage2Table();
  const row = document.querySelector(\`#p2-tbl-host tr.p2-row[data-idx="\${idx}"]\`);
  const host = $("#p2-tbl-host");
  if (row && host && isDesktopHud()) {
    const top = Math.max(0, row.offsetTop - 54);
    host.scrollTo({ top, behavior: "smooth" });
    row.classList.remove("is-flash");
    void row.offsetWidth;
    row.classList.add("is-flash");
  } else {
    const card = document.querySelector(\`#p2-tbl-host .p2-mc[data-loc="\${idx}"]\`);
    openLocPopover(idx, card || null);
  }
}

function renderPage2Dash() {
  const dash = $("#p2-dash");
  if (!dash) return;
  const total = D.items.length || 0;
  const okC = D.items.filter(x => x.status === "OK").length;
  const riskC = D.items.filter(x => x.status === "RISK").length;
  const ngC = D.items.filter(x => x.status === "NG").length;
  const othC = Math.max(0, total - okC - riskC - ngC);
  const rate = total ? ((okC / total) * 100) : 0;
  const rateStr = total ? (rate === 100 ? "100%" : rate.toFixed(1) + "%") : "—";
  const rateCls = ngC > 0 ? " is-ng" : (riskC > 0 ? " is-warn" : "");

  // 异常项列表（NG 在前，RISK 在后）
  const issues = D.items.map((x, i) => ({ x, i })).filter(({ x }) => x.status === "NG" || x.status === "RISK")
    .sort((a, b) => (a.x.status === "NG" ? 0 : 1) - (b.x.status === "NG" ? 0 : 1) || ((b.x.outOfTolCount || 0) - (a.x.outOfTolCount || 0)));

  let focusHtml = "";
  if (issues.length) {
    const headCls = ngC > 0 ? " is-ng" : " is-warn";
    const chips = issues.slice(0, 3).map(({ x, i }) => \`<button type="button" class="p2-alert-chip\${x.status==="NG"?" is-ng":""}" data-focus="\${i}">#\${x.index} \${esc(dispName(x))}\${x.outOfTolCount ? \` · \${x.outOfTolCount}次超\` : ""}</button>\`).join("");
    const more = issues.length > 3 ? \`<button type="button" class="p2-alert-more" id="p2-only-warn-btn">查看全部 \${issues.length} 项 →</button>\` : "";
    focusHtml = \`<div class="p2-focus-title\${headCls}">⚠ \${issues.length} 项需重点关注</div><div class="p2-focus-chips">\${chips}\${more}</div>\`;
  } else {
    let tightIdx = -1, tightVal = -1;
    D.items.forEach((x, i) => {
      const sc = D.maxTrials >= 2 ? (x.tolUsagePct ?? 0) : (getTolMetrics(x).edgeRatio * 100);
      if (sc > tightVal) { tightVal = sc; tightIdx = i; }
    });
    const ti = tightIdx >= 0 ? D.items[tightIdx] : null;
    focusHtml = \`<div class="p2-focus-title">✓ 全项均在公差安全区内</div>
      <div class="p2-focus-chips">\${ti ? \`<button type="button" class="p2-alert-chip is-ok" data-focus="\${tightIdx}">最严公差：#\${ti.index} \${esc(dispName(ti))} (\${Math.round(tightVal)}%)</button>\` : ""}</div>\`;
  }

  // 右侧：唯一核心能力数值（多轮展示极差区间，单次展示最大偏差）
  const hasRep = D.maxTrials >= 2;
  const mmReps = D.items.filter(x => (x.trials || []).length >= 2 && (x.unit || "mm") === "mm" && x.range != null);
  const anyReps = D.items.filter(x => (x.trials || []).length >= 2 && x.range != null);
  const repPool = mmReps.length ? mmReps : anyReps;
  let capLbl = hasRep ? \`\${D.maxTrials} 次重复性极差 R\` : "全项最大实测偏差", capVal = "—";
  if (hasRep && repPool.length) {
    const rVals = repPool.map(x => x.range);
    const u = mmReps.length ? "mm" : (repPool[0].unit || "mm");
    capVal = \`\${Math.min(...rVals).toFixed(4)} ~ \${Math.max(...rVals).toFixed(4)}<small>\${u}</small>\`;
  } else {
    let maxD = -1, best = null;
    D.items.forEach(x => { if (x.actual != null && x.nom != null) { const d = Math.abs(x.actual - x.nom); if (d > maxD) { maxD = d; best = x; } } });
    if (best) {
      const s = best.actual - best.nom;
      capVal = \`\${s >= 0 ? "+" : ""}\${s.toFixed(4)}<small>\${best.unit || "mm"}</small>\`;
    }
  }

  dash.innerHTML = \`
    <div class="p2-hero-rate">
      <div class="p2-hero-rate-row">
        <span class="p2-rate-val mono\${rateCls}">\${rateStr}</span>
        <span class="p2-rate-cnt">\${okC} / \${total} 项合格</span>
      </div>
      <div class="p2-rate-bar" aria-label="整批合格占比">
        \${okC ? \`<div class="p2-rate-seg s-ok" style="width:\${(okC/total*100).toFixed(1)}%"></div>\` : ""}
        \${riskC ? \`<div class="p2-rate-seg s-warn" style="width:\${(riskC/total*100).toFixed(1)}%"></div>\` : ""}
        \${ngC ? \`<div class="p2-rate-seg s-ng" style="width:\${(ngC/total*100).toFixed(1)}%"></div>\` : ""}
        \${othC ? \`<div class="p2-rate-seg s-oth" style="width:\${(othC/total*100).toFixed(1)}%"></div>\` : ""}
      </div>
    </div>
    <div class="p2-hero-focus">\${focusHtml}</div>
    <div class="p2-hero-cap">
      <span class="p2-cap-lbl">\${capLbl}</span>
      <span class="p2-cap-val mono">\${capVal}</span>
    </div>\`;

  dash.querySelectorAll("[data-focus]").forEach(b => b.addEventListener("click", e => {
    e.stopPropagation();
    focusP2Item(Number(b.dataset.focus));
  }));
  $("#p2-only-warn-btn")?.addEventListener("click", () => setP2Filter("WARN"));
}

function initPage2Toolbar() {
  const tb = $("#p2-toolbar");
  if (!tb) return;
  const hasMultiFace = D.views.length > 1;
  const warnC = D.items.filter(x => x.status !== "OK").length;
  const faceBtns = hasMultiFace
    ? \`<div class="p2-seg-lite" id="p2-face-seg"><button type="button" class="active" data-face="ALL">全部面</button>\${D.views.map(v => \`<button type="button" data-face="\${esc(v.id)}">\${esc(v.name)}</button>\`).join("")}</div>\`
    : "";
  const filterBtns = warnC > 0
    ? \`<div class="p2-seg-lite" id="p2-filter-seg"><button type="button" class="active" data-f="ALL">全部 (\${D.items.length})</button><button type="button" class="is-alert-btn" data-f="WARN">仅看异常 (\${warnC})</button></div>\`
    : "";
  tb.innerHTML = \`
    <div class="p2-bar-l">
      \${filterBtns}
      \${faceBtns}
    </div>
    <div class="p2-bar-r">
      <div class="p2-seg-lite" id="p2-sort-seg">
        <button type="button" class="active" data-sort="idx">表序</button>
        <button type="button" data-sort="risk">异常优先</button>
      </div>
      <div class="p2-hm-legend" id="p2-hm-legend" style="display:none;">
        <span class="hm-lg is-near">近限预警</span>
        <span class="hm-lg is-oot">超差 ↑↓</span>
      </div>
      <div class="p2-search" id="p2-search-box">
        <span class="p2-search-ico">🔍</span>
        <input type="text" id="p2-search-inp" placeholder="搜检测项..." autocomplete="off"/>
        <button type="button" class="p2-search-clr" id="p2-search-clr" title="清空">✕</button>
      </div>
    </div>\`;

  $("#p2-filter-seg")?.addEventListener("click", e => {
    const b = e.target.closest("button[data-f]"); if (!b) return;
    setP2Filter(b.dataset.f);
  });
  $("#p2-face-seg")?.addEventListener("click", e => {
    const b = e.target.closest("button[data-face]"); if (!b) return;
    p2Face = b.dataset.face;
    syncPage2Toolbar();
    closeLocPopover();
    renderPage2Table();
  });
  $("#p2-sort-seg")?.addEventListener("click", e => {
    const b = e.target.closest("button[data-sort]"); if (!b) return;
    p2Sort = b.dataset.sort;
    syncPage2Toolbar();
    closeLocPopover();
    renderPage2Table();
  });
  const inp = $("#p2-search-inp"), box = $("#p2-search-box"), clr = $("#p2-search-clr");
  inp?.addEventListener("input", () => {
    p2Query = inp.value.trim();
    box?.classList.toggle("has-val", !!p2Query);
    closeLocPopover();
    renderPage2Table();
  });
  clr?.addEventListener("click", () => {
    p2Query = "";
    if (inp) { inp.value = ""; inp.focus(); }
    box?.classList.remove("has-val");
    renderPage2Table();
  });
  syncPage2Toolbar();
}

function syncPage2Toolbar() {
  $("#p2-filter-seg")?.querySelectorAll("button[data-f]").forEach(b => b.classList.toggle("active", b.dataset.f === p2Filter));
  $("#p2-face-seg")?.querySelectorAll("button[data-face]").forEach(b => b.classList.toggle("active", b.dataset.face === p2Face));
  $("#p2-sort-seg")?.querySelectorAll("button[data-sort]").forEach(b => b.classList.toggle("active", b.dataset.sort === p2Sort));
  const inp = $("#p2-search-inp"), box = $("#p2-search-box");
  if (inp && inp.value !== p2Query) inp.value = p2Query;
  box?.classList.toggle("has-val", !!p2Query);
  const isRaw = p2Mode === "raw" && D.maxTrials >= 2;
  const sortSeg = $("#p2-sort-seg"), hm = $("#p2-hm-legend");
  if (sortSeg) sortSeg.style.display = isRaw ? "none" : "inline-flex";
  if (hm) hm.style.display = isRaw ? "inline-flex" : "none";
}

function getFilteredSortedP2Items() {
  const q = p2Query.toLowerCase();
  const list = D.items.map((x, i) => ({ x, i, m: getTolMetrics(x) })).filter(({ x }) => {
    if (p2Filter === "OK" && x.status !== "OK") return false;
    if (p2Filter === "WARN" && x.status === "OK") return false;
    if (p2Face !== "ALL" && x.viewId !== p2Face) return false;
    if (q) {
      const hay = \`#\${x.index} \${x.index} \${dispName(x)} \${x.viewName || ""}\`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  if (p2Mode !== "raw") {
    const rank = st => st === "NG" ? 0 : (st === "RISK" ? 1 : (st === "UNMEAS" ? 2 : (st === "PENDING" ? 3 : 4)));
    if (p2Sort === "risk") {
      list.sort((a, b) => (rank(a.x.status) - rank(b.x.status)) || ((b.x.outOfTolCount || 0) - (a.x.outOfTolCount || 0)) || ((b.x.tolUsagePct ?? -1) - (a.x.tolUsagePct ?? -1)) || (b.m.edgeRatio - a.m.edgeRatio));
    } else if (p2Sort === "usage") {
      list.sort((a, b) => (((b.x.outOfTolCount || 0) > 0 ? 1 : 0) - ((a.x.outOfTolCount || 0) > 0 ? 1 : 0)) || ((b.x.tolUsagePct ?? -1) - (a.x.tolUsagePct ?? -1)) || (b.m.edgeRatio - a.m.edgeRatio));
    } else if (p2Sort === "dev") {
      list.sort((a, b) => (b.m.edgeRatio - a.m.edgeRatio) || ((b.x.outOfTolCount || 0) - (a.x.outOfTolCount || 0)));
    }
  }
  return list;
}

function renderPage2Table() {
  const host = $("#p2-tbl-host");
  if (!host) return;
  syncPage2Toolbar();
  const filtered = getFilteredSortedP2Items();

  if (p2Mode === "raw" && D.maxTrials >= 2) {
    host.classList.remove("is-mob-cards");
    if (!filtered.length) {
      host.innerHTML = '<div style="text-align:center;padding:32px;color:var(--muted);">暂无匹配检测项</div>';
      return;
    }
    const th1 = '<tr class="p2-raw-head"><th>轮次</th>' + filtered.map(({ x, i }) => \`<th><button type="button" class="tbl-th-loc" data-loc="\${i}" title="点击查看 #\${x.index} 测量位置">⌖ #\${x.index} \${esc(dispName(x))}</button></th>\`).join("") + '</tr>';
    const th2 = '<tr class="p2-ref-row"><th>标称 / 限值</th>' + filtered.map(({ x, m }) => {
      const limTxt = m.hasTol ? \`[\${fmt(m.lsl)} ~ \${fmt(m.usl)}]\` : "无公差限";
      return \`<th class="mono">\${fmt(x.nom)} <span style="opacity:.7;">\${x.unit||"mm"}</span><small>\${limTxt}</small></th>\`;
    }).join("") + '</tr>';
    let tb = "";
    for (let r = 0; r < D.maxTrials; r++) {
      tb += \`<tr data-tr="\${r}" class="\${r===trialIdx?"active-trial":""}"><td class="mono">#\${r+1}</td>\` + filtered.map(({ x, m }) => {
        const val = (x.trials || [])[r];
        if (val == null) return '<td class="mono" style="color:var(--muted);">—</td>';
        let cls = "", arr = "";
        if (m.hasTol) {
          if (val > m.usl + 1e-9) { cls = " oot"; arr = '<span class="oot-arr">↑</span>'; }
          else if (val < m.lsl - 1e-9) { cls = " oot"; arr = '<span class="oot-arr">↓</span>'; }
          else {
            const er = val >= x.nom ? (val - x.nom) / Math.max(1e-9, m.usl - x.nom) : (x.nom - val) / Math.max(1e-9, x.nom - m.lsl);
            if (er >= 0.80) cls = " near-oot";
          }
        }
        return \`<td class="mono\${cls}">\${val.toFixed(4)}\${arr}</td>\`;
      }).join("") + "</tr>";
    }
    const tf = '<tr class="p2-raw-foot"><td>统计汇总</td>' + filtered.map(({ x }) => {
      const ootTxt = x.outOfTolCount ? \` · <span class="rf-oot">\${x.outOfTolCount}超</span>\` : "";
      return \`<td class="mono">μ \${fmt(x.mean)}<small>R \${fmt(x.range)}\${ootTxt}</small></td>\`;
    }).join("") + '</tr>';
    host.innerHTML = \`<table class="ind-tbl raw-mode"><thead>\${th1}\${th2}</thead><tbody>\${tb}</tbody><tfoot>\${tf}</tfoot></table>\`;
    host.querySelectorAll(".tbl-th-loc").forEach(b => b.addEventListener("click", e => { e.stopPropagation(); openLocPopover(Number(b.dataset.loc), b); }));
    host.querySelectorAll("tbody tr[data-tr]").forEach(tr => tr.addEventListener("click", () => {
      const next = Number(tr.dataset.tr);
      if (Number.isFinite(next)) { trialIdx = next; highlightRawRow(); renderSpc(); }
    }));
    return;
  }

  host.classList.add("is-mob-cards");
  const hasMultiFace = D.views.length > 1;
  const hasRep = D.maxTrials >= 2;
  const sMark = k => p2Sort === k ? " ↓" : "";
  const th = \`<tr>
    <th class="col-l th-sort\${p2Sort==="idx"?" is-on":""}" data-thsort="idx">检测项</th>
    <th>标称 / 公差</th>
    <th class="th-sort\${p2Sort==="dev"?" is-on":""}" data-thsort="dev">\${hasRep ? "实测均值" : "实测值"}\${sMark("dev")}</th>
    \${hasRep ? \`<th class="th-sort\${p2Sort==="usage"?" is-on":""}" data-thsort="usage">极差 R\${sMark("usage")}</th>\` : \`<th class="th-sort\${p2Sort==="dev"?" is-on":""}" data-thsort="dev">偏差\${sMark("dev")}</th>\`}
    <th class="col-c th-sort\${p2Sort==="risk"?" is-on":""}" data-thsort="risk">判定\${sMark("risk")}</th>
  </tr>\`;

  const mobCards = [];
  const rowsHtml = filtered.map(({ x, i, m }) => {
    const st = ST[x.status] || ST.PENDING, u = x.unit || "mm";
    const devStr = m.dev == null ? "—" : (m.dev >= 0 ? "+" : "") + m.dev.toFixed(4);
    const tolStr = !m.hasTol ? "—" : (Math.abs(x.up + x.low) < 1e-6 ? \`±\${Math.abs(x.up)}\` : \`\${x.low>=0?"+":""}\${x.low}/+\${Math.abs(x.up)}\`);
    const isWarn = x.status === "RISK", isNg = x.status === "NG", isOk = x.status === "OK";
    const rowCls = isNg ? "is-ng" : (isWarn ? "is-warn" : "");
    const valCls = isNg ? " is-ng" : (isWarn ? " is-warn" : "");
    const valMain = fmt(m.val);
    const pct = hasRep ? clamp(Math.round(x.tolUsagePct ?? 0), 0, 100) : clamp(Math.round(m.edgeRatio * 100), 0, 100);
    const pctCls = (isNg || x.outOfTolCount) ? " is-ng" : ((hasRep ? pct > 30 : pct >= 75) ? " is-warn" : "");
    const statusHtml = isOk
      ? '<span class="p2-ok-quiet">✓ 合格</span>'
      : \`<span class="badge \${st.cls}">\${x.outOfTolCount ? \`⚠ \${x.outOfTolCount}次超差\` : st.l}</span>\`;
    const isOpen = p2ExpandIdx === i;

    mobCards.push(\`<div class="p2-mc\${isNg?" is-ng":(isWarn?" is-warn":"")}" data-loc="\${i}">
      <div class="p2-mc-top">
        <div class="p2-mc-name"><span class="p2-num-quiet mono">#\${x.index}</span>\${hasMultiFace?\`<span class="face-tag">\${esc(x.viewName)}</span>\`:""}<span>\${esc(dispName(x))}</span></div>
        \${statusHtml}
      </div>
      <div class="p2-mc-hero">
        <span class="p2-mc-val mono\${valCls}">\${valMain}<small>\${u}</small></span>
        <span class="p2-mc-spec mono">标称 \${fmt(x.nom)} \${tolStr}</span>
      </div>
      <div class="p2-mc-foot">
        <span class="mono">\${hasRep ? \`极差 R \${fmt(x.range)} (\${x.tolUsagePct ?? 0}%)\` : \`偏差 \${devStr} \${u}\`}</span>
        <span class="p2-mc-loc">位置与详情 ›</span>
      </div>
    </div>\`);

    let detHtml = "";
    if (isOpen) {
      const limStr = m.hasTol ? \`\${fmt(m.lsl)} ~ \${fmt(m.usl)} \${u}\` : "—";
      const rngStr = (hasRep && x.min != null && x.max != null) ? \`\${fmt(x.min)} ~ \${fmt(x.max)}\` : "—";
      const rngCls = (m.loBreach || m.hiBreach) ? " is-oot" : "";
      const devCls = m.valOot ? " is-oot" : (m.edgeRatio >= 0.75 ? " is-warn" : "");
      const sparkHtml = hasRep ? \`<button type="button" class="p2-det-spark" data-spc="\${i}" title="点击查看第 1 页完整 SPC 曲线">\${buildMiniSparkSvg(x)}</button>\` : "";
      detHtml = \`<tr class="p2-det-row"><td colspan="5"><div class="p2-det-box">
        <div class="p2-det-grid">
          <div class="p2-det-kv"><span>实测偏差 Δ</span><strong class="mono\${devCls}">\${devStr} \${u}</strong></div>
          \${hasRep ? \`<div class="p2-det-kv"><span>最小 ~ 最大</span><strong class="mono\${rngCls}">\${rngStr}</strong></div>
            <div class="p2-det-kv"><span>6σ 过程波动</span><strong class="mono">\${fmt(x.sigma6)} \${u}</strong></div>
            <div class="p2-det-kv"><span>公差占比</span><strong class="mono\${pctCls}">\${x.tolUsagePct ?? 0}%</strong></div>\` : ""}
          <div class="p2-det-kv"><span>公差限 [LSL ~ USL]</span><strong class="mono">\${limStr}</strong></div>
        </div>
        <div class="p2-det-r">
          \${sparkHtml}
          <div class="p2-det-acts">
            <button type="button" class="p2-det-btn" data-loc="\${i}">⌖ 查看图纸与实景位置</button>
            <button type="button" class="p2-det-btn primary" data-spc="\${i}">↗ 前往对照页 SPC</button>
          </div>
        </div>
      </div></td></tr>\`;
    }

    return \`<tr data-idx="\${i}" class="p2-row \${rowCls}\${isOpen?" is-open":""}\${i===locPopIdx?" is-sel":""}" title="点击展开详细指标与 SPC 趋势">
      <td class="col-l">
        <div class="p2-name-cell">
          <span class="p2-num-quiet mono">\${x.index}</span>
          <span class="p2-name-txt">\${esc(dispName(x))}</span>
          \${hasMultiFace ? \`<span class="face-tag">\${esc(x.viewName)}</span>\` : ""}
          <button type="button" class="p2-loc-ico" data-loc="\${i}" title="悬浮预览图纸与实景测量位置">⌖</button>
        </div>
      </td>
      <td class="p2-nom-cell mono">\${fmt(x.nom)}<span class="p2-tol-tag">\${tolStr} \${u}</span></td>
      <td class="p2-hero-num mono\${valCls}">\${valMain}</td>
      \${hasRep
        ? \`<td><div class="p2-r-cell mono"><span class="p2-r-val">\${fmt(x.range)}</span><span class="p2-r-pct\${pctCls}">\${x.tolUsagePct ?? 0}%</span></div></td>\`
        : \`<td class="mono p2-r-val\${valCls}">\${devStr}</td>\`}
      <td class="col-c"><div class="p2-status-wrap">\${statusHtml}<span class="p2-chev">▾</span></div></td>
    </tr>\${detHtml}\`;
  }).join("") || '<tr><td colspan="5" style="text-align:center;padding:32px;color:var(--muted);">暂无匹配检测项</td></tr>';

  const mobHtml = mobCards.length ? \`<div class="p2-mob-cards">\${mobCards.join("")}</div>\` : '<div class="p2-mob-cards"><div style="text-align:center;padding:28px;color:var(--muted);">暂无匹配检测项</div></div>';
  host.innerHTML = \`<table class="ind-tbl"><thead>\${th}</thead><tbody>\${rowsHtml}</tbody></table>\${mobHtml}\`;
  host.querySelectorAll("tr.p2-row").forEach(tr => tr.addEventListener("click", e => {
    if (e.target.closest("[data-loc], [data-spc]")) return;
    const idx = Number(tr.dataset.idx);
    p2ExpandIdx = (p2ExpandIdx === idx) ? -1 : idx;
    renderPage2Table();
  }));
  host.querySelectorAll("[data-loc]").forEach(b => b.addEventListener("click", e => { e.stopPropagation(); openLocPopover(Number(b.dataset.loc), b); }));
  host.querySelectorAll("[data-spc]").forEach(b => b.addEventListener("click", e => { e.stopPropagation(); jumpToSpcFromTable(Number(b.dataset.spc)); }));
  host.querySelectorAll("th[data-thsort]").forEach(thEl => thEl.addEventListener("click", () => {
    const k = thEl.dataset.thsort;
    p2Sort = (p2Sort === k && k !== "idx") ? "idx" : k;
    syncPage2Toolbar();
    renderPage2Table();
  }));
}
function highlightRawRow() { document.querySelectorAll("#p2-tbl-host tr[data-tr]").forEach(tr => tr.classList.toggle("active-trial", Number(tr.dataset.tr) === trialIdx)); }
let curModelKey = D.model || Object.keys(D.models)[0] || "JX-SCC100X80-19X16";
let rp3dMountedKey = "", rp3dLoading = false, rp3dReady = false, rp3dExpanded = false, rp3dInView = false, rp3dPendingTrial = false, rp3dPendingDemo = false, rp3dInTrial = false;
function getCurUiStyle() { return document.documentElement.getAttribute("data-ui") === "industrial" ? "industrial" : "glass"; }
function has3dForModel(k) {
  if (!D.has3dAsset || !k) return false;
  if (D.model3dUrls && D.model3dUrls[k]) return true;
  if (D.model3dKey === k) {
    const gzEl = $("#rp-3d-gz");
    return !!(gzEl && gzEl.textContent.trim());
  }
  return false;
}
function getFallback3dKey() {
  if (D.model3dKey && has3dForModel(D.model3dKey)) return D.model3dKey;
  if (D.model3dUrls) {
    const ks = Object.keys(D.model3dUrls);
    if (ks.length) return ks[0];
  }
  return "";
}
function postRp3d(msg) {
  const f = $("#rp-3d-frame");
  if (!f || !f.contentWindow) return;
  try { f.contentWindow.postMessage(msg, "*"); } catch {}
}
async function decodeRp3dPayload(raw) {
  const isGz = raw.startsWith("gz:");
  const b64 = raw.replace(/^(gz:|raw:)/, "");
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  if (isGz && typeof DecompressionStream === "function") {
    const ds = new DecompressionStream("gzip");
    const w = ds.writable.getWriter();
    w.write(bytes);
    w.close();
    return await new Response(ds.readable).text();
  }
  return new TextDecoder("utf-8").decode(bytes);
}
function resetRp3dFrame() {
  const wrap = $("#rp-3d-wrap"), frame = $("#rp-3d-frame");
  rp3dMountedKey = "";
  rp3dReady = false;
  rp3dInTrial = false;
  rp3dPendingTrial = false;
  rp3dPendingDemo = false;
  wrap?.classList.remove("is-ready");
  if (frame) {
    try { frame.removeAttribute("srcdoc"); } catch {}
    frame.src = "about:blank";
  }
  const btn = $("#rp-3d-launch"), btnT = $("#rp-3d-launch-trial"), btnD = $("#rp-3d-launch-demo");
  if (btn) btn.disabled = false;
  if (btnD) btnD.disabled = false;
  if (btnT) { btnT.disabled = false; btnT.textContent = "体验使用"; }
}
async function mountRp3d(expandAfter = false, startTrial = false, startDemo = false) {
  const wrap = $("#rp-3d-wrap"), frame = $("#rp-3d-frame");
  const targetKey = curModelKey;
  if (!wrap || !frame || !has3dForModel(targetKey)) return;
  if (startDemo) { rp3dPendingDemo = true; rp3dPendingTrial = false; }
  else if (startTrial) { rp3dPendingTrial = true; rp3dPendingDemo = false; }
  if (expandAfter) toggleRp3dExpand(true);
  if (rp3dMountedKey === targetKey || rp3dLoading) {
    if (rp3dMountedKey === targetKey && rp3dReady) {
      postRp3d({ type: "rp3dSyncUi", ui: getCurUiStyle() });
      postRp3d({ type: "rp3dSetActive", active: true });
      postRp3d({ type: "rp3dExpandState", expanded: rp3dExpanded });
      if (startDemo) {
        rp3dPendingDemo = false;
        postRp3d({ type: "rp3dStartDemo" });
      } else if (startTrial) {
        rp3dPendingTrial = false;
        postRp3d({ type: "rp3dEnterTrial" });
      }
    }
    return;
  }
  if (rp3dMountedKey && rp3dMountedKey !== targetKey) {
    resetRp3dFrame();
    if (startDemo) rp3dPendingDemo = true;
    else if (startTrial) rp3dPendingTrial = true;
  }
  rp3dLoading = true;
  const m = D.models[targetKey] || {};
  const btn = $("#rp-3d-launch"), btnT = $("#rp-3d-launch-trial"), btnD = $("#rp-3d-launch-demo"), sub = $("#rp-3d-cover-sub");
  if (btn) btn.disabled = true;
  if (btnD) btnD.disabled = true;
  if (btnT) { btnT.disabled = true; btnT.textContent = "正在加载 3D 引擎…"; }
  if (sub) sub.textContent = startDemo
    ? \`正在启动 \${m.code || targetKey} 全流程自动演示模式…\`
    : (startTrial ? \`正在启动 \${m.code || targetKey} 交互仿真工作台…\` : \`正在初始化 \${m.title || targetKey} 3D PBR 模型与光路…\`);
  try {
    const ui = getCurUiStyle();
    const url3d = D.model3dUrls && D.model3dUrls[targetKey];
    if (url3d) {
      try { frame.removeAttribute("srcdoc"); } catch {}
      frame.src = url3d.replace(/([#&]ui=)(glass|industrial)/, "$1" + ui);
    } else if (D.model3dKey === targetKey) {
      const gzEl = $("#rp-3d-gz");
      if (!gzEl || !gzEl.textContent.trim()) throw new Error("未嵌入 3D 展厅数据");
      let html3d = await decodeRp3dPayload(gzEl.textContent.trim());
      html3d = html3d.replace('<html lang="zh-CN">', '<html lang="zh-CN" data-ui="' + ui + '">');
      frame.removeAttribute("src");
      frame.srcdoc = html3d;
    } else {
      throw new Error("当前型号未绑定离线 3D 模型");
    }
    rp3dMountedKey = targetKey;
  } catch (err) {
    if (sub) sub.textContent = "3D 展厅加载失败：" + (err?.message || err);
    if (btn) btn.disabled = false;
    if (btnD) btnD.disabled = false;
    if (btnT) { btnT.disabled = false; btnT.textContent = "↻ 重试加载"; }
  } finally {
    rp3dLoading = false;
  }
}
function enterRp3dTrial() {
  if (!D.has3dAsset) return;
  if (!has3dForModel(curModelKey)) {
    const fb = getFallback3dKey();
    if (!fb) return;
    renderModel(fb);
  }
  mountRp3d(true, true, false);
}
function enterRp3dDemo() {
  if (!D.has3dAsset) return;
  if (!has3dForModel(curModelKey)) {
    const fb = getFallback3dKey();
    if (!fb) return;
    renderModel(fb);
  }
  mountRp3d(true, false, true);
}
function toggleRp3dExpand(force) {
  const slide2 = $("#slide-2"), wrap = $("#rp-3d-wrap");
  if (!slide2 || !wrap) return;
  const next = force !== undefined ? !!force : !rp3dExpanded;
  if (next === rp3dExpanded) return;
  rp3dExpanded = next;
  if (rp3dExpanded) slide2.scrollTop = 0;
  slide2.classList.toggle("rp3d-fs-active", rp3dExpanded);
  document.body.classList.toggle("rp3d-expanded", rp3dExpanded);
  postRp3d({ type: "rp3dExpandState", expanded: rp3dExpanded });
  if (!rp3dExpanded && rp3dInTrial) {
    rp3dInTrial = false;
    postRp3d({ type: "rp3dExitTrial" });
  }
}
function syncRp3dVisibility() {
  const soloSec = $("#p3-solo-sec");
  const show3d = has3dForModel(curModelKey);
  if (soloSec) soloSec.style.display = show3d ? "" : "none";
  if (!show3d && rp3dExpanded) toggleRp3dExpand(false);
  const onPage3 = curPage === 3 && show3d;
  if (onPage3) {
    const shouldRun = rp3dExpanded || (window.innerWidth > 860 && rp3dInView);
    if (shouldRun && rp3dMountedKey !== curModelKey && !rp3dLoading) {
      mountRp3d(false, false);
    }
    if (rp3dMountedKey === curModelKey && rp3dReady) {
      postRp3d({ type: "rp3dSyncUi", ui: getCurUiStyle() });
      postRp3d({ type: "rp3dSetActive", active: shouldRun });
    }
  } else if (rp3dReady) {
    postRp3d({ type: "rp3dSetActive", active: false });
  }
}
if (typeof IntersectionObserver !== "undefined" && $("#rp-3d-wrap")) {
  const io3d = new IntersectionObserver(entries => {
    rp3dInView = entries.some(en => en.isIntersecting);
    syncRp3dVisibility();
  }, { root: $("#p3-scroll") || $("#slide-2"), threshold: 0.14 });
  io3d.observe($("#rp-3d-wrap"));
}
function scrollSlide2ToSolo(smooth = true) {
  const s2 = $("#p3-scroll") || $("#slide-2"), sec = $("#p3-solo-sec");
  if (!s2 || !sec) return;
  const dvp = $("#deck-vp"); if (dvp) dvp.scrollLeft = 0;
  const s2r = s2.getBoundingClientRect(), secr = sec.getBoundingClientRect();
  const top = Math.max(0, s2.scrollTop + (secr.top - s2r.top) - 24);
  s2.scrollTo({ top, behavior: smooth ? "smooth" : "instant" });
}
$("#p3-btn-scroll-3d")?.addEventListener("click", () => {
  if (has3dForModel(curModelKey)) {
    scrollSlide2ToSolo(true);
    if (window.innerWidth > 860) { rp3dInView = true; mountRp3d(false, false); }
  } else {
    const s2 = $("#p3-scroll") || $("#slide-2"), kn = $("#p3-keynote") || $("#model-body");
    if (s2 && kn) {
      const top = Math.max(0, s2.scrollTop + (kn.getBoundingClientRect().top - s2.getBoundingClientRect().top) - 40);
      s2.scrollTo({ top, behavior: "smooth" });
    }
  }
});
$("#p3-btn-try")?.addEventListener("click", enterRp3dTrial);
$("#p3-btn-demo")?.addEventListener("click", enterRp3dDemo);
$("#p3-btn-solo-try")?.addEventListener("click", enterRp3dTrial);
$("#p3-btn-solo-demo")?.addEventListener("click", enterRp3dDemo);
$("#rp-3d-launch")?.addEventListener("click", () => mountRp3d(window.innerWidth <= 860, false, false));
$("#rp-3d-launch-demo")?.addEventListener("click", enterRp3dDemo);
$("#rp-3d-launch-trial")?.addEventListener("click", enterRp3dTrial);
window.addEventListener("message", ev => {
  const d = ev.data;
  if (!d || typeof d !== "object") return;
  if (d.type === "rp3dReady") {
    if (!rp3dMountedKey) return;
    rp3dReady = true;
    $("#rp-3d-wrap")?.classList.add("is-ready");
    postRp3d({ type: "rp3dSyncUi", ui: getCurUiStyle() });
    postRp3d({ type: "rp3dExpandState", expanded: rp3dExpanded });
    const activeNow = curPage === 3 && has3dForModel(curModelKey) && (rp3dExpanded || rp3dInView || rp3dPendingTrial || rp3dPendingDemo);
    postRp3d({ type: "rp3dSetActive", active: activeNow });
    if (rp3dPendingDemo) {
      rp3dPendingDemo = false;
      postRp3d({ type: "rp3dStartDemo" });
    } else if (rp3dPendingTrial) {
      rp3dPendingTrial = false;
      postRp3d({ type: "rp3dEnterTrial" });
    }
  } else if (d.type === "rp3dTrialState") {
    rp3dInTrial = !!d.active;
    if (rp3dInTrial && !rp3dExpanded) {
      toggleRp3dExpand(true);
    } else if (!rp3dInTrial && rp3dExpanded) {
      toggleRp3dExpand(false);
      setTimeout(() => scrollSlide2ToSolo(false), 60);
    }
  } else if (d.type === "rp3dToggleExpand") {
    toggleRp3dExpand();
  } else if (d.type === "rp3dExitExpand") {
    if (rp3dExpanded) toggleRp3dExpand(false);
    setTimeout(() => scrollSlide2ToSolo(false), 60);
  }
});

function renderModel(key) {
  curModelKey = D.models[key] ? key : (Object.keys(D.models)[0] || key);
  const m = D.models[curModelKey] || Object.values(D.models)[0]; if (!m) return;
  const serId = m.series || "sc";
  const serInfo = (D.series && D.series[serId]) || { label: serId, fullLabel: m.title, bento: [] };
  const can3dNow = has3dForModel(curModelKey);

  // 若已挂载其它机型的 3D 展厅，立即卸载旧 WebGL 释放显存并重置封面文案
  if (rp3dMountedKey && rp3dMountedKey !== curModelKey) resetRp3dFrame();
  const soloTitleEl = $("#p3-solo-title"), soloSubEl = $("#p3-solo-sub"), covTitleEl = $("#rp-3d-cover-title"), covSubEl = $("#rp-3d-cover-sub");
  if (soloTitleEl) soloTitleEl.textContent = \`360° 近观 \${m.code || curModelKey} 机身工艺\`;
  if (soloSubEl) soloSubEl.textContent = serId === "ec"
    ? "自由拖拽旋转花岗岩 CNC 机身，随时进入三轴测量与光谱共焦仿真工作台"
    : "自由拖拽旋转机身，随时进入实机交互仿真工作台";
  if (covTitleEl) covTitleEl.textContent = m.title || curModelKey;
  if (covSubEl) covSubEl.textContent = serId === "ec"
    ? "支持三轴 CNC 实机演示、8 路环光与光谱共焦测高仿真"
    : "支持单机 360° 旋转、光路剖视与一键进入全屏仿真操作";

  // 1. 同步顶栏大系列标签 + 二级同系列型号胶囊（SC 12款按子分组整洁单行呈现）
  document.querySelectorAll("#series-seg button[data-series]").forEach(b => b.classList.toggle("active", b.dataset.series === serId));
  const siblings = Object.entries(D.models).filter(([, x]) => x.series === serId);
  const mSeg = $("#model-seg");
  if (mSeg) {
    let grpHtml = "";
    let visibleSibs = siblings;
    if (serId === "sc" && Array.isArray(D.scSubGroups) && D.scSubGroups.length) {
      const curGrp = m.subGroup || "std";
      grpHtml = \`<div class="p3-sub-grp">\${D.scSubGroups.map(g =>
        \`<button type="button" class="p3-grp-btn\${g.id === curGrp ? " active" : ""}" data-scgrp="\${esc(g.id)}">\${esc(g.label)}</button>\`
      ).join("")}</div><span class="p3-sub-sep" aria-hidden="true"></span>\`;
      visibleSibs = siblings.filter(([, x]) => (x.subGroup || "std") === curGrp);
    } else if (serId === "ec" && Array.isArray(D.ecSubGroups) && D.ecSubGroups.length) {
      const curGrp = m.subGroup || "fixed_std";
      grpHtml = \`<div class="p3-sub-grp">\${D.ecSubGroups.map(g =>
        \`<button type="button" class="p3-grp-btn\${g.id === curGrp ? " active" : ""}" data-ecgrp="\${esc(g.id)}">\${esc(g.label)}</button>\`
      ).join("")}</div><span class="p3-sub-sep" aria-hidden="true"></span>\`;
      visibleSibs = siblings.filter(([, x]) => (x.subGroup || "fixed_std") === curGrp);
    }
    mSeg.innerHTML = grpHtml + visibleSibs.map(([k, x]) =>
      \`<button type="button" class="p3-var-btn\${k === curModelKey ? " active" : ""}" data-model="\${esc(k)}"><span>\${esc(x.short)}</span>\${x.displayOnly ? '<span class="p3-var-disp">仅展示</span>' : ""}\${has3dForModel(k) ? '<i class="p3-var-3d">3D</i>' : ""}\${k === D.model ? '<span class="p3-var-rec">本案推荐</span>' : ""}</button>\`
    ).join("");
  }

  // 2. 更新满屏旗舰首屏海报（真机图、型号大字、定位语与动作链接）
  const heroImg = $("#p3-hero-img");
  if (heroImg) {
    const src = (D.modelImgs && D.modelImgs[m.img]) || "";
    heroImg.src = src;
    heroImg.alt = m.title || curModelKey;
    heroImg.style.display = src ? "block" : "none";
    heroImg.classList.toggle("is-card", m.img === "spt-machine.webp");
  }
  const titleEl = $("#p3-hero-title");
  if (titleEl) {
    const cleanCode = (m.heroCode || m.code || curModelKey).replace(/^WTX-/, "");
    titleEl.innerHTML = \`<span class="p3-brand">WTX</span><span class="p3-model">\${esc(cleanCode)}</span>\`;
  }
  const subEl = $("#p3-hero-sub");
  if (subEl) subEl.textContent = m.slogan || m.summary || "";
  const actsEl = $("#p3-hero-acts");
  if (actsEl) {
    if (can3dNow) {
      actsEl.innerHTML = \`<button type="button" class="p3-cta-btn pri" id="p3-btn-try-dyn">体验使用 ↗</button><button type="button" class="p3-cta-btn sec" id="p3-btn-demo-dyn">▶ 自动演示</button>\`;
      $("#p3-btn-try-dyn")?.addEventListener("click", enterRp3dTrial);
      $("#p3-btn-demo-dyn")?.addEventListener("click", enterRp3dDemo);
    } else {
      const fbKey = getFallback3dKey();
      const jump3d = fbKey ? \`<button type="button" class="p3-cta-btn sec" id="rp-3d-jump-sc">查看 \${esc(fbKey)} 3D 展厅 ↗</button>\` : "";
      actsEl.innerHTML = \`<button type="button" class="p3-cta-btn pri" id="p3-btn-spec-jump">查看完整技术规格 ↓</button>\${jump3d}\`;
      $("#p3-btn-spec-jump")?.addEventListener("click", () => {
        const s2 = $("#p3-scroll") || $("#slide-2"), mb = $("#model-body");
        if (s2 && mb) s2.scrollTo({ top: Math.max(0, s2.scrollTop + mb.getBoundingClientRect().top - s2.getBoundingClientRect().top - 24), behavior: "smooth" });
      });
      $("#rp-3d-jump-sc")?.addEventListener("click", () => { if (fbKey) renderModel(fbKey); });
    }
  }
  const cueEl = $("#p3-btn-scroll-3d");
  if (cueEl) cueEl.textContent = can3dNow ? \`向下滑动 · 探索 \${m.code || curModelKey} 3D 单机 ↓\` : \`向下滑动 · 查看 \${m.code || curModelKey} 参数与同系列对比 ↓\`;

  // 3. 更新三大 Keynote 核心数字 + 系列架构亮点
  const knIn = $("#p3-keynote-in");
  if (knIn && Array.isArray(m.keynotes)) {
    knIn.innerHTML = m.keynotes.map(([num, unit, lbl]) =>
      \`<div class="p3-kn-item"><span class="p3-kn-num">\${esc(num)}\${unit ? \`<small>\${esc(unit)}</small>\` : ""}</span><span class="p3-kn-lbl">\${esc(lbl)}</span></div>\`
    ).join("");
  }
  const bentoEl = $("#p3-bento");
  if (bentoEl && Array.isArray(serInfo.bento) && serInfo.bento.length) {
    bentoEl.innerHTML = serInfo.bento.map(([n, h, p]) =>
      \`<div class="p3-bento-c"><span class="p3-bento-num">\${esc(n)}</span><h4>\${esc(h)}</h4><p>\${esc(p)}</p></div>\`
    ).join("");
  }

  // 4. 完整技术规格 + 同系列全型号交互选型对照表
  const cmpRows = siblings.map(([k, x]) =>
    \`<tr class="\${k === curModelKey ? "is-cur" : ""}" data-cmp-model="\${esc(k)}">
      <td><span class="p3-cmp-code">\${esc(x.code || k)}\${has3dForModel(k) ? '<i class="p3-cmp-3d">3D</i>' : ""}\${k === D.model ? '<span class="p3-cmp-tag">本案推荐</span>' : ""}</span></td>
      <td class="mono">\${esc(x.rangeShort || "—")}</td>
      <td class="mono">\${esc(x.accShort || "—")}</td>
      <td class="mono">\${esc(x.cycleShort || "—")}</td>
      <td>\${esc(x.fitScene || x.slogan || "—")}</td>
    </tr>\`
  ).join("");

  $("#model-body").innerHTML = \`
    <div class="p3-spec-head"><h3>技术规格 · \${esc(m.title)}</h3><span class="badge badge-blue">\${esc(m.badge)}</span></div>
    <p class="p3-spec-sum">\${esc(m.summary)}</p>
    <div class="spec-grid">\${m.specs.map(([k,v]) => \`<div class="spec-c"><span>\${esc(k)}</span><strong>\${esc(v)}</strong></div>\`).join("")}</div>
    <div class="p3-cmp-wrap">
      <div class="p3-sec-hd">\${esc(serInfo.fullLabel)} · 全型号选型对照（共 \${siblings.length} 款 · 点击任意型号切换展示）</div>
      <div style="overflow-x:auto;">
        <table class="p3-cmp-tbl">
          <thead><tr><th>型号</th><th>视野 / 行程范围</th><th>测量精度</th><th>典型节拍</th><th>推荐适用场景</th></tr></thead>
          <tbody>\${cmpRows}</tbody>
        </table>
      </div>
    </div>\`;
  $("#model-body").querySelectorAll("tr[data-cmp-model]").forEach(tr => {
    tr.addEventListener("click", () => {
      renderModel(tr.dataset.cmpModel);
      $("#slide-2")?.scrollTo({ top: 0, behavior: "smooth" });
    });
  });
  syncRp3dVisibility();
}
function selectItem(idx, focusTarget = "both", revealSpc = false, syncScaleFrom = null) {
  activeIdx = Math.max(0, Math.min(D.items.length - 1, idx));
  const it = D.items[activeIdx];
  const prevViewId = activeViewId;
  if (it) {
    activeViewId = it.viewId;
    activeShotId = it.shotId || "";
    activeJxId = it.jxId || null;
    const ts = it.trials || [];
    if (ts.length >= 2) {
      const ootIdx = ts.findIndex(v => v > it.nom + it.up + 1e-9 || v < it.nom + it.low - 1e-9);
      trialIdx = ootIdx >= 0 ? ootIdx : ts.length - 1;
    }
  }
  if (prevViewId && activeViewId !== prevViewId) resetCam("both");
  renderAllRp();
  if (revealSpc && typeof openBottomDrawer === "function") openBottomDrawer(true);
  const ft = focusTarget === true ? "both" : focusTarget;
  if (ft) requestAnimationFrame(() => focusSidesForActivePin(ft, syncScaleFrom));
}
function renderAllRp() { renderFaceSeg(); renderStages(); renderListAndChips(); renderSpc(); }

let splitAnimTimer = null;
function setViewMode(mode) {
  const w = $("#rp-dual");
  if (!w) return;
  viewMode = mode === "left" || mode === "right" ? mode : "dual";
  w.classList.remove("view-left", "view-right");
  if (viewMode === "left") w.classList.add("view-left");
  if (viewMode === "right") w.classList.add("view-right");
  document.querySelectorAll("#mob-view-seg button[data-vm]").forEach(b => b.classList.toggle("active", b.dataset.vm === viewMode));

  // 单图全屏时将顶部工具组（复位 + 尺寸清单下拉）无缝停靠到当前可见画布顶栏
  const gTools = $("#rp-global-tools"), syncBtn = $("#rp-sync-btn");
  if (gTools) {
    const targetHost = viewMode === "left" ? $("#rp-tools-left") : ($("#rp-tools-right") || $("#rp-tools-left"));
    if (targetHost && gTools.parentElement !== targetHost) targetHost.prepend(gTools);
  }
  if (syncBtn) syncBtn.style.display = viewMode === "dual" ? "inline-flex" : "none";

  clearTimeout(splitAnimTimer);
  requestAnimationFrame(() => { measureStageBase("left"); measureStageBase("right"); });
  splitAnimTimer = setTimeout(() => { measureStageBase("left"); measureStageBase("right"); updateJxTextScale(); }, 470);
}
let splitPct = 50, splitDrag = null, splitRaf = 0, suppressSplitClick = false;
function applySplitPct(pct) {
  const w = $("#rp-dual");
  if (!w) return;
  splitPct = clamp(pct, 18, 82);
  w.style.setProperty("--split-l", splitPct.toFixed(2));
  w.style.setProperty("--split-r", (100 - splitPct).toFixed(2));
  const tip = $("#rp-split-tip");
  if (tip) tip.textContent = Math.round(splitPct) + "% : " + Math.round(100 - splitPct) + "%";
}
function scheduleSplitMeasure() {
  if (splitRaf) return;
  splitRaf = requestAnimationFrame(() => {
    splitRaf = 0;
    measureStageBase("left");
    measureStageBase("right");
  });
}
const splitterEl = $("#rp-splitter");
splitterEl?.addEventListener("pointerdown", e => {
  if (e.button !== 0 || viewMode !== "dual") return;
  const w = $("#rp-dual");
  if (!w) return;
  const fromBtn = !!e.target.closest("button[data-dir]");
  splitDrag = { id: e.pointerId, startX: e.clientX, active: !fromBtn };
  if (!fromBtn) {
    e.preventDefault();
    w.classList.add("is-resizing");
    document.body.classList.add("is-col-resizing");
    try { splitterEl.setPointerCapture(e.pointerId); } catch {}
  }
});
window.addEventListener("pointermove", e => {
  if (!splitDrag || e.pointerId !== splitDrag.id) return;
  const w = $("#rp-dual");
  if (!w) return;
  if (!splitDrag.active) {
    if (Math.abs(e.clientX - splitDrag.startX) < 5) return;
    splitDrag.active = true;
    w.classList.add("is-resizing");
    document.body.classList.add("is-col-resizing");
    try { splitterEl?.setPointerCapture(e.pointerId); } catch {}
  }
  const rect = w.getBoundingClientRect();
  if (rect.width > 40) {
    applySplitPct(((e.clientX - rect.left) / rect.width) * 100);
    scheduleSplitMeasure();
  }
});
function endSplitDrag(e) {
  if (!splitDrag || (e && e.pointerId !== splitDrag.id)) return;
  const wasActive = splitDrag.active;
  const pid = splitDrag.id;
  splitDrag = null;
  $("#rp-dual")?.classList.remove("is-resizing");
  document.body.classList.remove("is-col-resizing");
  try { splitterEl?.releasePointerCapture(pid); } catch {}
  if (wasActive) {
    suppressSplitClick = true;
    setTimeout(() => { suppressSplitClick = false; }, 0);
    measureStageBase("left");
    measureStageBase("right");
    updateJxTextScale();
  }
}
window.addEventListener("pointerup", endSplitDrag);
window.addEventListener("pointercancel", endSplitDrag);
splitterEl?.addEventListener("dblclick", e => {
  if (viewMode !== "dual" || e.target.closest("button[data-dir]")) return;
  applySplitPct(50);
  clearTimeout(splitAnimTimer);
  requestAnimationFrame(() => { measureStageBase("left"); measureStageBase("right"); });
  splitAnimTimer = setTimeout(() => { measureStageBase("left"); measureStageBase("right"); updateJxTextScale(); }, 470);
});
splitterEl?.addEventListener("click", e => {
  if (suppressSplitClick) return;
  const b = e.target.closest("button[data-dir]"); if (!b) return;
  const dir = b.dataset.dir;
  if (viewMode !== "dual") setViewMode("dual");
  else setViewMode(dir === "left" ? "right" : "left");
});
$("#rp-sync-btn")?.addEventListener("click", e => {
  syncZoom = !syncZoom;
  e.currentTarget.classList.toggle("active", syncZoom);
});
$("#rp-reset-btn")?.addEventListener("click", () => resetCam("both"));
$("#rp-bp-reset-float")?.addEventListener("click", () => resetCam("left"));
$("#rp-bp-rotl")?.addEventListener("click", () => {
  D.blueprint.rot = (D.blueprint.rot || 0) - 90;
  while (D.blueprint.rot <= -180) D.blueprint.rot += 360;
  cam.left.tx = 0; cam.left.ty = 0; cam.left.scale = 1;
  renderStages();
  measureStageBase("left");
});
$("#rp-bp-rotr")?.addEventListener("click", () => {
  D.blueprint.rot = (D.blueprint.rot || 0) + 90;
  while (D.blueprint.rot > 180) D.blueprint.rot -= 360;
  cam.left.tx = 0; cam.left.ty = 0; cam.left.scale = 1;
  renderStages();
  measureStageBase("left");
});
$("#rp-jx-toggle")?.addEventListener("click", () => { showJxLayer = !showJxLayer; renderStages(); });
document.querySelectorAll(".rp-zbtn[data-zact]").forEach(b => b.addEventListener("click", () => {
  const act = b.dataset.zact, side = b.dataset.side || "left";
  if (act === "in") zoomStage(side, 1.28);
  else if (act === "out") zoomStage(side, 1 / 1.28);
  else resetCam(side);
}));
$("#rp-dual")?.addEventListener("click", e => {
  if (suppressStageClick) return;
  if (!e.target.closest(".rp-pin-dot, .rp-jx-elem")) {
    if (typeof closeBottomDrawer === "function") closeBottomDrawer(true);
  }
});
bindStageInteractions("left");
bindStageInteractions("right");
$("#rp-filter")?.addEventListener("click", e => { const b = e.target.closest("button[data-f]"); if (!b) return; filterMode = b.dataset.f; $("#rp-filter").querySelectorAll("button").forEach(x => x.classList.toggle("active", x === b)); renderListAndChips(); });
$("#spc-scale-seg")?.addEventListener("click", e => { const b = e.target.closest("button[data-scale]"); if (!b) return; spcScale = b.dataset.scale; renderSpc(); });
$("#series-seg")?.addEventListener("click", e => {
  const b = e.target.closest("button[data-series]"); if (!b) return;
  const ser = b.dataset.series;
  const preferred = (D.models[D.model]?.series === ser) ? D.model : Object.keys(D.models).find(k => D.models[k].series === ser);
  if (preferred) renderModel(preferred);
});
$("#model-seg")?.addEventListener("click", e => {
  const g = e.target.closest("button[data-scgrp]");
  if (g) {
    const grp = g.dataset.scgrp;
    const hit = Object.keys(D.models).find(k => D.models[k].series === "sc" && (D.models[k].subGroup || "std") === grp);
    if (hit) renderModel(hit);
    return;
  }
  const ge = e.target.closest("button[data-ecgrp]");
  if (ge) {
    const grp = ge.dataset.ecgrp;
    const hit = Object.keys(D.models).find(k => D.models[k].series === "ec" && (D.models[k].subGroup || "fixed_std") === grp);
    if (hit) renderModel(hit);
    return;
  }
  const b = e.target.closest("button[data-model]");
  if (b) renderModel(b.dataset.model);
});
$("#p2-mode-seg")?.addEventListener("click", e => { const b = e.target.closest("button[data-m]"); if (!b) return; p2Mode = b.dataset.m; $("#p2-mode-seg").querySelectorAll("button").forEach(x => x.classList.toggle("active", x === b)); closeLocPopover(); renderPage2Table(); });
$("#tlp-close")?.addEventListener("click", closeLocPopover);
const jumpFromLocPop = () => {
  const targetIdx = locPopIdx;
  closeLocPopover();
  if (targetIdx >= 0) {
    goPage(1);
    setTimeout(() => selectItem(targetIdx, "both", true, null), 120);
  }
};
$("#tlp-jump")?.addEventListener("click", jumpFromLocPop);
$("#tlp-jump-mob")?.addEventListener("click", jumpFromLocPop);

/* 高清全屏看图器（无翻页冲突，滚轮直接缩放至 1000% + 左键拖拽） */
function lbApply() {
  const box = $("#lb-box"), camEl = $("#lb-cam"), zv = $("#lb-zval");
  if (box && lbCam.baseW > 0 && lbCam.baseH > 0) {
    box.style.width = (lbCam.baseW * lbCam.scale).toFixed(2) + "px";
    box.style.height = (lbCam.baseH * lbCam.scale).toFixed(2) + "px";
    box.style.transform = (lbCam.rot || lbCam.flip) ? \`rotate(\${lbCam.rot}deg) scaleX(\${lbCam.flip?-1:1})\` : "";
  }
  if (camEl) camEl.style.transform = \`translate3d(\${lbCam.tx.toFixed(1)}px,\${lbCam.ty.toFixed(1)}px,0)\`;
  if (zv) zv.textContent = Math.round(lbCam.scale * 100) + "%";
}
function lbMeasureBase() {
  const st = $("#lb-stage"), img = $("#lb-img");
  if (!st || !img || !st.clientWidth || !st.clientHeight || !img.naturalWidth) return;
  const f = calcFitSize(img.naturalWidth, img.naturalHeight, st.clientWidth - 28, st.clientHeight - 28, lbCam.rot);
  lbCam.baseW = f.baseW; lbCam.baseH = f.baseH;
  lbApply();
}
function lbZoomAt(factor, vx, vy) {
  const st = $("#lb-stage"); if (!st) return;
  const oldS = lbCam.scale, newS = clamp(oldS * factor, 0.5, 10), ratio = newS / oldS;
  if (Math.abs(ratio - 1) < 1e-4) return;
  const cx = (vx != null ? vx : st.clientWidth / 2) - st.clientWidth / 2;
  const cy = (vy != null ? vy : st.clientHeight / 2) - st.clientHeight / 2;
  lbCam.tx = cx - (cx - lbCam.tx) * ratio;
  lbCam.ty = cy - (cy - lbCam.ty) * ratio;
  lbCam.scale = newS;
  lbApply();
}
function lbReset() { lbCam.tx = 0; lbCam.ty = 0; lbCam.scale = 1; lbApply(); }
$("#lb-img")?.addEventListener("load", lbMeasureBase);
$("#lb-zin")?.addEventListener("click", () => lbZoomAt(1.3));
$("#lb-zout")?.addEventListener("click", () => lbZoomAt(1 / 1.3));
$("#lb-zval")?.addEventListener("click", lbReset);
(() => {
  const st = $("#lb-stage"); if (!st) return;
  let pan = null;
  st.addEventListener("wheel", e => {
    e.preventDefault();
    const r = st.getBoundingClientRect();
    const step = Math.abs(e.deltaY) < 40 ? 1.08 : 1.18;
    lbZoomAt(e.deltaY < 0 ? step : 1 / step, e.clientX - r.left, e.clientY - r.top);
  }, { passive: false });
  st.addEventListener("dblclick", e => {
    const r = st.getBoundingClientRect();
    if (lbCam.scale > 1.15) lbReset();
    else lbZoomAt(2.5 / lbCam.scale, e.clientX - r.left, e.clientY - r.top);
  });
  st.addEventListener("pointerdown", e => {
    if (e.pointerType === "mouse" && e.button !== 0 && e.button !== 1) return;
    pan = { id: e.pointerId, lx: e.clientX, ly: e.clientY };
    st.classList.add("panning");
    try { st.setPointerCapture(e.pointerId); } catch {}
  });
  st.addEventListener("pointermove", e => {
    if (!pan || pan.id !== e.pointerId) return;
    lbCam.tx += e.clientX - pan.lx; lbCam.ty += e.clientY - pan.ly;
    pan.lx = e.clientX; pan.ly = e.clientY;
    lbApply();
  });
  const endLb = e => {
    if (pan && pan.id === e.pointerId) { pan = null; st.classList.remove("panning"); }
    try { st.releasePointerCapture(e.pointerId); } catch {}
  };
  st.addEventListener("pointerup", endLb);
  st.addEventListener("pointercancel", endLb);
})();
document.querySelectorAll(".rp-zoom-btn").forEach(b => b.addEventListener("click", () => {
  const v = curView(), sh = curShot(v), isLeft = b.dataset.lb === "left";
  const src = isLeft ? D.blueprint.src : sh?.src;
  if (!src) return;
  lbCam.rot = isLeft ? (D.blueprint.rot || 0) : (v?.rot || 0);
  lbCam.flip = isLeft ? !!(D.blueprint.flipX) : !!(v?.flipX);
  lbCam.tx = 0; lbCam.ty = 0; lbCam.scale = 1; lbCam.baseW = 0; lbCam.baseH = 0;
  const img = $("#lb-img");
  img.src = src;
  $("#lb-cap").textContent = isLeft ? ("📐 " + D.blueprint.name) : \`📷 \${v.name} · \${sh.name}\`;
  $("#lb").classList.add("on");
  requestAnimationFrame(lbMeasureBase);
}));
$("#lb-close").addEventListener("click", () => $("#lb").classList.remove("on"));
/* 4 页左右翻页引擎 + 顶部悬停下拉导航 + 顶部尺寸下拉 + 底部超薄三栏 SPC */
let topNavPinned = false, rightPinned = false, bottomPinned = false, spcLatched = false;
let tTopNav = null, tRight = null, tBottom = null;
const isDesktopHud = () => window.innerWidth > 860;
const topNavEl = $("#rp-top-nav"), topTabEl = $("#rp-top-tab"), deckTrack = $("#deck-track"), prevBtn = $("#deck-prev"), nextBtn = $("#deck-next");
const dimDr = $("#rp-dim-drawer"), dimTrigger = $("#rp-dim-trigger"), spcDr = $("#rp-spc-drawer"), spcDock = $("#rp-spc-dock"), heroSec = $("#sec-compare");

const DF_STAGE_NAMES = ["首页封面", "图纸对照", "实测数据", "3D 选型", "维护说明"];
function setTocDrawerOpen(open) {
  const dr = $("#tocDrawer"), btn = $("#dfTocBtn");
  const on = !!open;
  dr?.classList.toggle("open", on);
  btn?.classList.toggle("open", on);
  btn?.setAttribute("aria-expanded", String(on));
}
function goPage(p) {
  curPage = clamp(Number(p) || 0, 0, 4);
  const dvp = $("#deck-vp"); if (dvp) dvp.scrollLeft = 0;
  if (deckTrack) deckTrack.style.transform = \`translate3d(-\${curPage * 20}%,0,0)\`;
  document.querySelectorAll("#tn-tabs .tn-tab").forEach(b => b.classList.toggle("active", Number(b.dataset.page) === curPage));
  document.querySelectorAll("#mob-bottom-nav .mbn-btn, #mob-land-tabs button").forEach(b => b.classList.toggle("active", Number(b.dataset.page) === curPage));
  document.querySelectorAll("#dfStages .df-stage-btn, #tocDrawer .toc-drawer-item").forEach(b => b.classList.toggle("active", Number(b.dataset.page) === curPage));
  const pgInd = $("#tn-pg-ind");
  if (pgInd) pgInd.textContent = \`\${curPage + 1}/5 · 滚轮翻页\`;
  const dfCnt = $("#dfCounter");
  if (dfCnt) dfCnt.textContent = \`0\${curPage + 1} / 05\`;
  const dfPrev = $("#dfPrev"), dfNext = $("#dfNext");
  if (dfPrev) dfPrev.disabled = curPage <= 0;
  if (dfNext) {
    if (curPage >= 4) { dfNext.textContent = "返回首页 ↺"; }
    else { dfNext.textContent = \`下一页：\${DF_STAGE_NAMES[curPage + 1]} →\`; }
  }
  prevBtn?.classList.toggle("is-hidden", curPage <= 0);
  nextBtn?.classList.toggle("is-hidden", curPage >= 4);
  setTocDrawerOpen(false);
  closeLocPopover();
  if (curPage !== 1) closeDimDropdown(true);
  if (curPage !== 3 && rp3dExpanded) toggleRp3dExpand(false);
  if (curPage === 1) {
    setTimeout(() => { measureStageBase("left"); measureStageBase("right"); updateJxTextScale(); }, 220);
  }
  syncRp3dVisibility();
}

function applyUiStyle(nextStyle) {
  const s = (nextStyle === "industrial" || nextStyle === "glass") ? nextStyle : "minimal";
  document.documentElement.setAttribute("data-ui", s);
  document.querySelectorAll("#tn-style-seg .tn-style-btn").forEach(b => b.classList.toggle("active", b.dataset.ui === s));
  const mobLbl = $("#mob-ui-lbl");
  if (mobLbl) mobLbl.textContent = s === "industrial" ? "工业冷静" : "极简亮白";
  const mtc = $("#meta-theme-color");
  if (mtc) mtc.setAttribute("content", s === "minimal" ? "#ffffff" : (s === "industrial" ? "#edf0f4" : "#0f172a"));
  renderSpc();
  if (rp3dReady) postRp3d({ type: "rp3dSyncUi", ui: s });
}

function openTopNav() {
  if (!isDesktopHud() || !topNavEl) return;
  clearTimeout(tTopNav);
  topNavEl.classList.add("is-open");
}
function schedCloseTopNav() {
  if (!isDesktopHud() || !topNavEl || topNavPinned) return;
  clearTimeout(tTopNav);
  tTopNav = setTimeout(() => { if (!topNavPinned) topNavEl.classList.remove("is-open"); }, 260);
}
function openDimDropdown(forceMobile = false) {
  if (!dimDr) return;
  if (!isDesktopHud() && !forceMobile) return;
  clearTimeout(tRight);
  dimDr.classList.add("is-open");
  dimTrigger?.classList.add("is-open");
  dimTrigger?.setAttribute("aria-expanded", "true");
  if (!isDesktopHud()) $("#mob-sheet-backdrop")?.classList.add("on");
}
function closeDimDropdown(force = false) {
  if (!dimDr || (rightPinned && isDesktopHud() && !force)) return;
  clearTimeout(tRight);
  dimDr.classList.remove("is-open");
  dimTrigger?.classList.remove("is-open");
  dimTrigger?.setAttribute("aria-expanded", "false");
  if (locPopIdx < 0) $("#mob-sheet-backdrop")?.classList.remove("on");
}
function schedCloseDimDropdown() {
  if (!isDesktopHud() || !dimDr || rightPinned) return;
  clearTimeout(tRight);
  tRight = setTimeout(closeDimDropdown, 260);
}
function openBottomDrawer(latch = false) {
  if (!isDesktopHud() || !spcDr) return;
  clearTimeout(tBottom);
  if (latch) spcLatched = true;
  spcDr.classList.add("is-open");
}
function closeBottomDrawer(forceUnlatch = false) {
  if (!spcDr) return;
  if (forceUnlatch) spcLatched = false;
  if (bottomPinned || spcLatched) return;
  clearTimeout(tBottom);
  spcDr.classList.remove("is-open");
}
function schedCloseBottom() {
  if (!isDesktopHud() || !spcDr || bottomPinned || spcLatched) return;
  clearTimeout(tBottom);
  tBottom = setTimeout(() => closeBottomDrawer(false), 280);
}

topTabEl?.addEventListener("mouseenter", openTopNav);
topTabEl?.addEventListener("click", openTopNav);
topNavEl?.addEventListener("mouseenter", openTopNav);
topNavEl?.addEventListener("mouseleave", schedCloseTopNav);
$("#tn-tabs")?.addEventListener("click", e => {
  const b = e.target.closest("button[data-page]"); if (!b) return;
  goPage(Number(b.dataset.page));
  if (!topNavPinned && isDesktopHud()) schedCloseTopNav();
});
$("#tn-style-seg")?.addEventListener("click", e => {
  const b = e.target.closest("button[data-ui]"); if (!b) return;
  applyUiStyle(b.dataset.ui);
});
$("#mob-ui-toggle")?.addEventListener("click", () => {
  const cur = document.documentElement.getAttribute("data-ui") || "minimal";
  applyUiStyle(cur === "industrial" ? "minimal" : "industrial");
});
$("#mob-bottom-nav")?.addEventListener("click", e => {
  const b = e.target.closest("button[data-page]"); if (!b) return;
  goPage(Number(b.dataset.page));
});
$("#mob-land-tabs")?.addEventListener("click", e => {
  const b = e.target.closest("button[data-page]"); if (!b) return;
  goPage(Number(b.dataset.page));
});
$("#mob-view-seg")?.addEventListener("click", e => {
  const b = e.target.closest("button[data-vm]"); if (!b) return;
  setViewMode(b.dataset.vm);
});
$("#mob-dim-btn")?.addEventListener("click", e => {
  e.stopPropagation();
  if (dimDr?.classList.contains("is-open")) closeDimDropdown(true);
  else openDimDropdown(true);
});
$("#mob-dim-close")?.addEventListener("click", () => closeDimDropdown(true));
$("#mob-reset-btn")?.addEventListener("click", () => resetCam("both"));
$("#mob-sheet-backdrop")?.addEventListener("click", () => {
  closeDimDropdown(true);
  closeLocPopover();
});
$("#tn-pin")?.addEventListener("click", e => {
  e.stopPropagation();
  topNavPinned = !topNavPinned;
  topNavEl?.classList.toggle("is-pinned", topNavPinned);
  topNavEl?.classList.toggle("is-open", topNavPinned);
  e.currentTarget.classList.toggle("on", topNavPinned);
});
prevBtn?.addEventListener("click", () => goPage(curPage - 1));
nextBtn?.addEventListener("click", () => goPage(curPage + 1));
$("#dfTocBtn")?.addEventListener("click", e => { e.stopPropagation(); setTocDrawerOpen(!$("#tocDrawer")?.classList.contains("open")); });
$("#tocDrawerClose")?.addEventListener("click", () => setTocDrawerOpen(false));
$("#dfStages")?.addEventListener("click", e => { const b = e.target.closest("button[data-page]"); if (b) goPage(Number(b.dataset.page)); });
$("#tocDrawerList")?.addEventListener("click", e => { const b = e.target.closest("button[data-page]"); if (b) goPage(Number(b.dataset.page)); });
$("#dfPrev")?.addEventListener("click", () => goPage(curPage - 1));
$("#dfNext")?.addEventListener("click", () => goPage(curPage >= 4 ? 0 : curPage + 1));
$("#dfFullscreen")?.addEventListener("click", () => {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
  else document.exitFullscreen?.().catch(() => {});
});

dimTrigger?.addEventListener("mouseenter", openDimDropdown);
dimTrigger?.addEventListener("mouseleave", schedCloseDimDropdown);
dimTrigger?.addEventListener("click", e => {
  e.stopPropagation();
  if (dimDr?.classList.contains("is-open") && !rightPinned) closeDimDropdown();
  else openDimDropdown();
});
dimDr?.addEventListener("mouseenter", openDimDropdown);
dimDr?.addEventListener("mouseleave", schedCloseDimDropdown);
$("#rp-dim-pin")?.addEventListener("click", e => {
  e.stopPropagation();
  rightPinned = !rightPinned;
  dimDr?.classList.toggle("is-pinned", rightPinned);
  dimDr?.classList.toggle("is-open", rightPinned);
  dimTrigger?.classList.toggle("is-open", rightPinned);
  dimTrigger?.setAttribute("aria-expanded", String(rightPinned));
  e.currentTarget.classList.toggle("on", rightPinned);
});

document.addEventListener("click", e => {
  if (dimDr?.classList.contains("is-open") && (!rightPinned || !isDesktopHud()) && !e.target.closest("#rp-dim-drawer, #rp-dim-trigger, #mob-dim-btn")) {
    closeDimDropdown(true);
  }
  if (locPopIdx >= 0 && !e.target.closest("#tbl-loc-pop, [data-loc], .tbl-th-loc, .p2-mc, [data-focus]")) {
    closeLocPopover();
  }
  if ($("#tocDrawer")?.classList.contains("open") && !e.target.closest("#tocDrawer, #dfTocBtn")) {
    setTocDrawerOpen(false);
  }
});

spcDock?.addEventListener("mouseenter", () => openBottomDrawer(false));
spcDock?.addEventListener("click", () => openBottomDrawer(true));
spcDr?.addEventListener("mouseenter", () => openBottomDrawer(false));
spcDr?.addEventListener("mouseleave", schedCloseBottom);
$("#rp-spc-pin")?.addEventListener("click", e => {
  e.stopPropagation();
  bottomPinned = !bottomPinned;
  spcDr?.classList.toggle("is-pinned", bottomPinned);
  spcDr?.classList.toggle("is-open", bottomPinned);
  e.currentTarget.classList.toggle("on", bottomPinned);
});
$("#rp-spc-close")?.addEventListener("click", e => {
  e.stopPropagation();
  bottomPinned = false; spcLatched = false;
  $("#rp-spc-pin")?.classList.remove("on");
  spcDr?.classList.remove("is-pinned", "is-open");
});

// 鼠标靠近顶边居中热区展开顶部导航；靠近第 1 页底边热区展开底部 SPC 条
document.addEventListener("mousemove", e => {
  if (!isDesktopHud() || e.buttons) return;
  if (e.clientY <= 14 && e.clientX >= window.innerWidth * 0.22 && e.clientX <= window.innerWidth * 0.78) {
    openTopNav();
  }
  if (curPage === 1 && heroSec) {
    const r = heroSec.getBoundingClientRect();
    const inHero = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (inHero && r.bottom - e.clientY <= 22 && e.clientX >= r.left + 60 && e.clientX <= r.right - 60) {
      openBottomDrawer(false);
    }
  }
});

// 移动端横向滑动翻页（图缩放中或表格横滚时不干扰）
(() => {
  let sx = 0, sy = 0, swiping = false;
  $("#deck-vp")?.addEventListener("touchstart", e => {
    if (e.touches.length !== 1) return;
    if (e.target.closest(".ind-tbl-wrap, .mobile-chips, .spc-svg-wrap, .seg, .rp3d-wrap")) return;
    if (e.target.closest(".rp-stage") && (cam.left.scale > 1.05 || cam.right.scale > 1.05)) return;
    sx = e.touches[0].clientX; sy = e.touches[0].clientY; swiping = true;
  }, { passive: true });
  $("#deck-vp")?.addEventListener("touchend", e => {
    if (!swiping || !e.changedTouches.length) return;
    swiping = false;
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 68 && Math.abs(dx) > Math.abs(dy) * 1.6) {
      goPage(curPage + (dx < 0 ? 1 : -1));
    }
  }, { passive: true });
})();

// 全局鼠标滚轮上下翻页（保留顶部导航点击切换 + 兼容内滚页面边缘与放大态画布）
(() => {
  const WHEEL_THRESH = 42, COOLDOWN_MS = 560;
  let acc = 0, accTimer = null, lockUntil = 0;
  $("#deck-vp")?.addEventListener("wheel", e => {
    if (e.ctrlKey || e.metaKey) return;
    if (rp3dExpanded || $("#lb")?.classList.contains("on")) return;
    if (e.target.closest("#rp-dim-drawer, #rp-spc-drawer, #tbl-loc-pop, .rp3d-wrap")) return;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.2) return;
    const now = Date.now();
    if (now < lockUntil) { e.preventDefault(); return; }

    // 第 1 页图纸对照：若画布处于放大态或刚缩回 100% 的保护期内，不触发翻页
    if (curPage === 1) {
      const sl = $("#rp-stage-left"), sr = $("#rp-stage-right");
      const guardMax = Math.max(sl?._getEdgeGuardUntil?.() || 0, sr?._getEdgeGuardUntil?.() || 0);
      if (now < guardMax) return;
      if (e.target.closest(".rp-stage") && (cam.left.scale > 1.03 || cam.right.scale > 1.03)) return;
    } else {
      // 可滚动容器/页面（0/2/3/4）：先让内部（如数据表）自然滚动，抵达顶部/底部边缘继续滚动再翻页
      const tblWrap = e.target.closest(".ind-tbl-wrap");
      if (tblWrap && tblWrap.scrollHeight > tblWrap.clientHeight + 4) {
        const atTop = tblWrap.scrollTop <= 1;
        const atBot = tblWrap.scrollTop + tblWrap.clientHeight >= tblWrap.scrollHeight - 2;
        if ((e.deltaY < 0 && !atTop) || (e.deltaY > 0 && !atBot)) return;
      }
      const slide = document.querySelectorAll(".deck-slide")[curPage];
      const scroller = slide?.querySelector("#p3-scroll, .slide-body") || slide;
      if (scroller && scroller.scrollHeight > scroller.clientHeight + 4) {
        const atTop = scroller.scrollTop <= 1;
        const atBot = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2;
        if ((e.deltaY < 0 && !atTop) || (e.deltaY > 0 && !atBot)) return;
      }
    }

    const dir = e.deltaY > 0 ? 1 : (e.deltaY < 0 ? -1 : 0);
    if (!dir) return;
    const next = clamp(curPage + dir, 0, 4);
    if (next === curPage) return;

    e.preventDefault();
    acc += e.deltaY;
    clearTimeout(accTimer);
    accTimer = setTimeout(() => { acc = 0; }, 180);
    if (Math.abs(acc) >= WHEEL_THRESH) {
      acc = 0;
      lockUntil = now + COOLDOWN_MS;
      goPage(next);
    }
  }, { passive: false });
})();

document.addEventListener("keydown", e => {
  if (e.key === "Escape") {
    if ($("#tocDrawer")?.classList.contains("open")) { setTocDrawerOpen(false); return; }
    if (rp3dExpanded) { toggleRp3dExpand(false); return; }
    if ($("#lb")?.classList.contains("on")) { $("#lb").classList.remove("on"); return; }
    if (locPopIdx >= 0) { closeLocPopover(); return; }
    if (dimDr?.classList.contains("is-open") && !rightPinned) closeDimDropdown();
    if (spcDr?.classList.contains("is-open") && !bottomPinned) closeBottomDrawer(true);
    if (curPage === 1 && cam.left.scale > 1.08) { resetCam("left"); return; }
    return;
  }
  if (rp3dExpanded || $("#lb")?.classList.contains("on") || e.target.closest("input, textarea")) return;
  if (e.key === "ArrowRight" || e.key === "PageDown") goPage(curPage + 1);
  else if (e.key === "ArrowLeft" || e.key === "PageUp") goPage(curPage - 1);
});

window.addEventListener("resize", () => {
  if (isDesktopHud()) $("#mob-sheet-backdrop")?.classList.remove("on");
  const dvp = $("#deck-vp"); if (dvp) dvp.scrollLeft = 0;
  measureStageBase("left"); measureStageBase("right");
  if ($("#lb")?.classList.contains("on")) lbMeasureBase();
  renderSpc();
});
if (typeof ResizeObserver !== "undefined") {
  const ro = new ResizeObserver(() => {
    measureStageBase("left"); measureStageBase("right");
  });
  ["#rp-stage-left", "#rp-stage-right"].forEach(s => { const el = $(s); if (el) ro.observe(el); });
}
document.querySelectorAll("[data-go-page]").forEach(el => el.addEventListener("click", () => {
  goPage(Number(el.dataset.goPage));
}));
document.querySelectorAll("[data-go-item]").forEach(el => el.addEventListener("click", () => {
  const targetNum = Number(el.dataset.goItem);
  const idx = D.items.findIndex(x => x.index === targetNum);
  goPage(1);
  if (idx >= 0) setTimeout(() => selectItem(idx, "both", false, null), 140);
}));
document.querySelectorAll("[data-go-sample]").forEach(el => el.addEventListener("click", () => {
  const sid = el.dataset.goSample;
  if (sid) {
    const owner = D.views.find(v => (v.shots || []).some(s => s.id === sid));
    if (owner) activeViewId = owner.id;
    activeShotId = sid;
    cam.right.tx = 0; cam.right.ty = 0; cam.right.scale = 1; cam.right._autoFramedSrc = "";
    renderAllRp();
  }
  goPage(1);
}));
document.querySelectorAll("[data-go-face]").forEach(el => el.addEventListener("click", () => {
  const fid = el.dataset.goFace;
  if (fid) {
    activeViewId = fid;
    const hitIdx = D.items.findIndex(x => x.viewId === fid);
    if (hitIdx >= 0) activeIdx = hitIdx;
    renderAllRp();
  }
  goPage(1);
}));
renderAllRp(); renderPage2Dash(); initPage2Toolbar(); renderPage2Table(); renderModel(D.model); goPage(0);
</script>
</body>
</html>`;
  }

  let metaExportMode = "lab";

  function applyExportModalMode(mode) {
    metaExportMode = (mode === "h5" || mode === "pdf") ? mode : "lab";
    const all = allItemsWithView();
    const maxT = all.reduce((m, { item }) => Math.max(m, (item.trials || []).length), 0);
    const sub = $("metaExportSummary");

    $("exportModeTabs")?.querySelectorAll("button[data-em]").forEach(b => {
      b.classList.toggle("on", b.dataset.em === metaExportMode);
    });

    if ($("metaLabOpts")) $("metaLabOpts").style.display = "block";
    if ($("metaH5Opts")) $("metaH5Opts").style.display = "block";

    if ($("labPrevTabs")) $("labPrevTabs").style.display = metaExportMode === "lab" ? "inline-flex" : "none";
    if ($("previewDevices")) $("previewDevices").style.display = metaExportMode === "h5" ? "inline-flex" : "none";
    $("s3LabPreview")?.classList.toggle("on", metaExportMode === "lab");
    $("previewStage")?.classList.toggle("on", metaExportMode === "h5");
    $("s3PdfPreview")?.classList.toggle("on", metaExportMode === "pdf");

    if (sub) {
      sub.textContent = `${cs.views.length} 面 · ${all.length} 项${maxT >= 2 ? ` (${maxT}次)` : ""}`;
    }
    renderGuidanceUi();
    if (cs.edStep === 3) {
      if (metaExportMode === "h5") schedulePreviewRefresh();
      else renderStep3Preview();
    }
  }

  function renderStep3Readiness() {
    const rd = $("metaReadiness");
    if (!rd) return;
    const pr = getProjectReadiness();
    if (pr.missingReq.length === 0) {
      const hasUnpinned = pr.allCount > 0 && pr.unboundCnt > 0;
      rd.className = "meta-readiness " + (hasUnpinned ? "is-warn" : "is-ok");
      const pinTip = hasUnpinned
        ? `<button type="button" class="mr-fix" data-mview="${esc(activeView().id)}" data-mkind="pin">去标点 (${pr.unboundCnt}) →</button>`
        : "";
      rd.innerHTML = `<div class="mr-row"><span class="mr-head">${hasUnpinned ? `素材已齐 · ${pr.unboundCnt} 项待标` : `✓ 素材齐备 · ${cs.views.length} 面 ${pr.allCount} 项`}</span>${pinTip}</div>`;
    } else {
      rd.className = "meta-readiness is-warn";
      const btns = pr.missingReq.slice(0, 2).map(m =>
        `<button type="button" class="mr-fix" data-mview="${esc(m.viewId)}" data-mkind="${esc(m.kind)}">补${esc(m.short)}</button>`
      ).join("");
      rd.innerHTML = `<div class="mr-row"><span class="mr-head">⚠ 缺少：${esc(pr.missingReq.map(m => `${m.viewName}${m.short}`).join("、"))}</span><span style="display:flex;gap:5px;">${btns}</span></div>`;
    }
    rd.querySelectorAll(".mr-fix").forEach(b => b.addEventListener("click", () => {
      if (b.dataset.mkind === "pin") setEdStep(2);
      else triggerMissingFix(b.dataset.mview, b.dataset.mkind);
    }));
  }

  function renderStep3Preview() {
    const all = allItemsWithView();
    const cust = (cs.meta.customer || "").trim() || "（待填客户名称）";
    const sample = (cs.meta.sample || "").trim() || "精密待测零件";
    const mKey = resolveModelKey(cs.meta.model);
    const ecPreview = isEcModel(mKey);
    const modelObj = (typeof MODEL_CATALOG !== "undefined" && MODEL_CATALOG[mKey]) || { name: mKey, badge: "一键式闪测仪", fov: "100×80 / 19×16 mm", acc: "±1.5 μm", hero: "assets/scc100-hero.webp" };
    const title = (cs.meta.labTitle || "").trim() || `${cust} ${sample}检测方案`;
    const okCnt = all.filter(x => x.item.status === "OK").length;
    const ngCnt = all.filter(x => x.item.status === "NG" || x.item.status === "RISK").length;
    const passRate = all.length ? ((okCnt / all.length) * 100).toFixed(1) + "%" : "—";
    const cpks = ecPreview ? [] : all.map(x => computeItemCapability(x.item).cpk).filter(v => v != null && Number.isFinite(v));
    const avgCpk = cpks.length ? (cpks.reduce((a, b) => a + b, 0) / cpks.length).toFixed(2) : "—";
    const minCpk = cpks.length ? Math.min(...cpks).toFixed(2) : "—";
    const maxT = all.reduce((m, x) => Math.max(m, (x.item.trials || []).length), 0);

    // 实验室方案 4 页实时预看
    const host = $("s3SlideHost");
    if (host && metaExportMode === "lab") {
      const idx = cs.labPrevSlide || 0;
      $("labPrevTabs")?.querySelectorAll("button").forEach(b => b.classList.toggle("on", Number(b.dataset.lslide) === idx));
      if (idx === 0) {
        const mInfo = MODELS_DB[mKey] || MODELS_DB["JX-SCC100X80-19X16"];
        const coverMach = `assets/${mInfo.img || (mInfo.series === "ec" ? "ec-machine.webp" : (mInfo.series === "spt" ? "spt-machine.webp" : "sc-machine.webp"))}`;
        const isSptPoster = mInfo.img === "spt-machine.webp" || (!mInfo.img && mInfo.series === "spt");
        host.innerHTML = `<div style="flex:1;position:relative;background:#0a1220;color:#fff;display:flex;align-items:center;justify-content:space-between;padding:38px 42px;overflow:hidden;">
          <img src="assets/jonvis/cover-building.jpg" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;"/>
          <div style="position:absolute;inset:0;background:linear-gradient(90deg, rgba(10,18,32,0.94) 0%, rgba(10,18,32,0.74) 58%, rgba(10,18,32,0.18) 100%);"></div>
          <div style="position:relative;z-index:2;max-width:490px;">
            <img src="assets/jonvis/logo-white.png" style="height:22px;margin-bottom:12px;"/>
            <div style="font-size:12px;letter-spacing:1.8px;color:#7dd3fc;font-weight:700;margin-bottom:8px;">MEASUREMENT SOLUTION · V2.0</div>
            <div style="font-size:31px;font-weight:800;line-height:1.22;margin-bottom:14px;">${esc(title)}</div>
            <div style="width:72px;height:3px;background:#0ea5e9;margin-bottom:14px;"></div>
            <div style="display:inline-flex;flex-direction:column;gap:4px;padding:10px 14px;background:rgba(12,38,82,.86);border-left:3px solid #0ea5e9;font-size:13px;">
              <b style="color:#7dd3fc;">推荐机型：${esc(mKey)}</b>
              <span>检测规模：${cs.views.length} 面 · ${all.length} 项${maxT >= 2 ? `（${maxT} 次重复）` : ""} · ${esc(cs.meta.engineer || "应用工程师")} · ${esc(cs.meta.date || "")}</span>
            </div>
          </div>
          <div style="position:relative;z-index:2;width:196px;padding:12px;background:rgba(255,255,255,0.95);border:1px solid rgba(255,255,255,0.8);display:flex;flex-direction:column;align-items:center;gap:6px;box-shadow:0 10px 26px rgba(0,0,0,.32);margin-top:auto;">
            <img src="${coverMach}" style="width:100%;height:142px;object-fit:${isSptPoster ? "cover" : "contain"};object-position:${isSptPoster ? "54% 86%" : "center"};" alt="${esc(mKey)}"/>
            <div class="mono" style="font-size:11.5px;font-weight:800;color:#111315;text-align:center;">${esc(mKey)}</div>
            <div style="font-size:10px;color:#4a4f55;text-align:center;">${esc(mInfo.rangeShort || "")}</div>
          </div>
        </div>`;
      } else if (idx === 1) {
        const flat = all.map(x => ({ ...x.item, viewId: x.view.id, viewName: x.view.name }));
        const ov = buildOverallReportNarrative({
          items: flat, views: cs.views, modelInfo: MODELS_DB[mKey] || MODELS_DB["JX-SCC100X80-19X16"],
          cycle: cs.meta.cycle || "2.4 s / 件", fixture: cs.meta.fixture || "免定制工装，直接平放载物玻璃",
          customer: cust, sample
        });
        host.innerHTML = `<div style="flex:1;display:flex;flex-direction:column;background:#fff;">
          <div style="height:3px;background:#0b5fff;"></div>
          <div style="padding:18px 28px 10px;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #e4e4df;">
            <div><div style="font-family:Consolas,monospace;font-size:10.5px;font-weight:700;color:#0b5fff;letter-spacing:.12em;">00 EXECUTIVE SUMMARY</div><div style="font-size:20px;font-weight:800;color:#111315;">一页看懂：检测综合结论与方案目录</div></div>
            <img src="assets/jonvis/logo-blue.png" style="height:20px;"/>
          </div>
          <div style="flex:1;padding:12px 28px 16px;display:flex;flex-direction:column;justify-content:space-between;gap:12px;">
            <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;">
              ${[["01","样品与需求"],["02","实测与 SPC"],["03","放大与选型"],["04","环境与明细"]].map(([n,t])=>`<div style="padding:7px 11px;background:#fafaf8;border:1px solid #e4e4df;display:flex;align-items:center;gap:8px;"><b class="mono" style="color:#0b5fff;font-size:14px;">${n}</b><span style="font-size:12.5px;font-weight:700;color:#111315;">${t}</span></div>`).join("")}
            </div>
            <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;">
              <div style="padding:14px;background:#fff;border:1px solid #c9c9c1;border-top:2px solid ${ov.ngCount ? "#e5392a" : (ov.warnCount ? "#b86500" : "#137a4b")};display:flex;flex-direction:column;justify-content:space-between;min-height:96px;"><div style="font-size:11px;color:#7a7f86;font-weight:700;">一次合格率</div><div class="mono" style="font-size:24px;font-weight:800;color:${ov.ngCount ? "#e5392a" : (ov.warnCount ? "#b86500" : "#137a4b")};margin:4px 0 2px;">${ov.passRate}%</div><div style="font-size:11.5px;color:#4a4f55;">${ov.okCount} / ${ov.totalItems} 项合格</div></div>
              <div style="padding:14px;background:#fff;border:1px solid #c9c9c1;border-top:2px solid ${ov.tightestTone === "ng" ? "#e5392a" : (ov.tightestTone === "warn" ? "#b86500" : "#137a4b")};display:flex;flex-direction:column;justify-content:space-between;min-height:96px;"><div style="font-size:11px;color:#7a7f86;font-weight:700;">最严公差占用</div><div class="mono" style="font-size:24px;font-weight:800;color:${ov.tightestTone === "ng" ? "#e5392a" : (ov.tightestTone === "warn" ? "#b86500" : "#137a4b")};margin:4px 0 2px;">${ov.tightestTolPct != null ? `${ov.tightestTolPct}%` : "—"}</div><div style="font-size:11.5px;color:#4a4f55;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${esc(ov.tightestNote)}">${ov.tightestTolItem ? `#${ov.tightestTolItem.index} ${esc(ov.tightestTolItem.name)} · ${esc(ov.tightestTone === "ng" ? "偏移风险" : (ov.tightestTone === "warn" ? "边界关注" : `余量 ${ov.tightestMarginPct ?? "—"}%`))}` : "待导入公差"}</div></div>
              <div style="padding:14px;background:${ov.warnCount ? "#fdf4e6" : "#ecf6f1"};border:1px solid ${ov.warnCount ? "#eac285" : "#9ed4ba"};border-top:2px solid ${ov.ngCount ? "#e5392a" : (ov.warnCount ? "#b86500" : "#137a4b")};display:flex;flex-direction:column;justify-content:space-between;min-height:96px;"><div style="font-size:11px;color:#7a7f86;font-weight:700;">异常项汇总</div><div class="mono" style="font-size:22px;font-weight:800;color:${ov.ngCount ? "#e5392a" : (ov.warnCount ? "#b86500" : "#137a4b")};margin:4px 0 2px;">${ov.warnCount} 项异常</div><div style="font-size:11.5px;color:#4a4f55;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${ov.attentionItems.length ? esc(ov.attentionItems.slice(0,2).map(i=>`#${i.index} ${i.name}`).join("、")) : "全项稳居公差带"}</div></div>
              <div style="padding:14px;background:#fff;border:1px solid #c9c9c1;border-top:2px solid #111315;display:flex;flex-direction:column;justify-content:space-between;min-height:96px;"><div style="font-size:11px;color:#7a7f86;font-weight:700;">${ov.maxTrials >= 2 ? `${ov.maxTrials}次重复性极差` : (ecPreview ? "公差符合评估" : "制程能力")}</div><div class="mono" style="font-size:16px;font-weight:800;color:#111315;margin:4px 0 2px;white-space:nowrap;">${ecPreview && ov.maxTrials < 2 ? (ov.tightestTolPct != null ? `${ov.tightestTolPct}%` : "按公差") : `${esc(String(ov.rangeTxt || "—").replace(/\s*mm$/i, ""))}<span style="font-size:11px;color:#7a7f86;margin-left:3px;">mm</span>`}</div><div style="font-size:11.5px;color:${!ecPreview && Number(minCpk) < 1.0 ? "#e5392a" : "#4a4f55"};">${ecPreview ? "按实测误差与客户公差对照" : `最低 Cpk ${minCpk}${Number(minCpk) < 1.0 ? "（偏低）" : ""}`}</div></div>
            </div>
            <div style="padding:12px 16px;background:#111315;color:#fff;border-left:3px solid #0b5fff;">
              <div style="font-family:Consolas,monospace;font-size:10.5px;color:#93c5fd;font-weight:700;margin-bottom:3px;">SUMMARY · 核心结论与工装说明</div>
              <div style="font-size:12.5px;font-weight:600;line-height:1.45;">${esc(ov.compactSummaryLine)} · ${esc(cs.meta.fixture || "免定制工装，直接平放载物玻璃")}</div>
            </div>
          </div>
        </div>`;
      } else if (idx === 2) {
        const v0 = activeView();
        const rows = (v0.items || []).slice(0, 6);
        host.innerHTML = `<div style="flex:1;display:flex;flex-direction:column;background:#fff;">
          <div style="height:4px;background:#1b56b5;"></div>
          <div style="padding:16px 28px 8px;display:flex;justify-content:space-between;align-items:center;">
            <div><div style="font-size:11px;font-weight:800;color:#1b56b5;">02 MEASUREMENT RESULTS</div><div style="font-size:20px;font-weight:800;">${esc(v0.name)}实测效果与核心数据（5 列大字表）</div></div>
            <img src="assets/jonvis/logo-blue.png" style="height:22px;"/>
          </div>
          <div style="flex:1;padding:6px 28px 14px;display:grid;grid-template-columns:230px 1fr;gap:18px;min-height:0;">
            <div style="background:#141c2b;border-radius:8px;overflow:hidden;display:flex;align-items:center;justify-content:center;padding:8px;">
              ${v0.right.src ? `<img src="${v0.right.src}" style="max-width:100%;max-height:100%;object-fit:contain;"/>` : `<span style="color:#94a3b8;font-size:13px;">待导入实测截图</span>`}
            </div>
            <div style="display:flex;flex-direction:column;justify-content:space-between;min-height:0;overflow:hidden;">
              <table style="width:100%;border-collapse:collapse;font-size:13px;">
                <thead><tr style="border-bottom:2px solid #0f172a;text-align:left;color:#334155;"><th style="padding:7px 6px;">编号/特征</th><th style="padding:7px 6px;">标准公差</th><th style="padding:7px 6px;">实测均值</th><th style="padding:7px 6px;">极差 R</th><th style="padding:7px 6px;">判定</th></tr></thead>
                <tbody>${rows.length ? rows.map(it => {
                  const cap = computeItemCapability(it);
                  const ok = it.status === "OK";
                  return `<tr style="border-bottom:1px solid #e2e8f0;"><td style="padding:8px 6px;font-weight:700;">#${it.globalIndex} ${esc(it.name)}</td><td class="mono" style="padding:8px 6px;">${fmtNum(it.nom, 3)}</td><td class="mono" style="padding:8px 6px;font-weight:800;">${fmtNum(it.actual, 4)}</td><td class="mono" style="padding:8px 6px;">${fmtNum(it.range, 4)}</td><td style="padding:8px 6px;"><span class="pill ${ok ? "pill-ok" : "pill-warn"}" style="padding:1px 8px;font-size:11.5px;">${it.status}${!ecPreview && cap.cpk != null ? " · " + cap.cpkStr : ""}</span></td></tr>`;
                }).join("") : `<tr><td colspan="5" style="padding:28px;text-align:center;color:#64748b;">暂无实测数据行，请在 ① 放素材导入表格</td></tr>`}</tbody>
              </table>
              <div style="padding:9px 12px;background:#e9f7ef;border-radius:7px;font-size:12.5px;font-weight:700;color:#0d7a43;">完整 ${maxT || 1} 次逐次原始明细将自动排入末尾附页，主表只展示 5 列核心大字指标</div>
            </div>
          </div>
        </div>`;
      } else {
        const heroSrc = modelObj.hero || "assets/scc100-hero.webp";
        host.innerHTML = `<div style="flex:1;display:flex;flex-direction:column;background:#fff;">
          <div style="height:4px;background:#1b56b5;"></div>
          <div style="padding:16px 28px 8px;display:flex;justify-content:space-between;align-items:center;">
            <div><div style="font-size:11px;font-weight:800;color:#1b56b5;">03 MODEL SELECTION</div><div style="font-size:20px;font-weight:800;">推荐机型选型与核心参数</div></div>
            <img src="assets/jonvis/logo-blue.png" style="height:22px;"/>
          </div>
          <div style="flex:1;padding:6px 28px 16px;display:grid;grid-template-columns:1fr 220px;gap:18px;align-items:stretch;">
            <div style="background:#1b56b5;color:#fff;border-radius:9px;padding:22px;display:flex;flex-direction:column;justify-content:center;gap:14px;">
              <div>
                <div style="font-size:12px;color:#b7d4ff;font-weight:700;">推荐主推型号</div>
                <div style="font-size:24px;font-weight:800;margin-top:4px;">${esc(mKey)}</div>
                <div style="font-size:13.5px;color:#dcebff;margin-top:4px;">${esc(modelObj.sub || modelObj.name || "高精度光学影像测量设备")}</div>
              </div>
              <div style="font-size:13.5px;line-height:1.55;">
                <div>✓ 工装配置：${esc(cs.meta.fixture || "免定制工装，直接平放")}</div>
                <div>✓ 实测节拍：${esc(cs.meta.cycle || "2.4 s / 件")}</div>
                ${cs.meta.labSensor ? `<div>✓ 选配附件：${esc(cs.meta.labSensor)}</div>` : ""}
              </div>
            </div>
            <div style="background:#f5f7fa;border:1px solid #e2e8f0;border-radius:9px;padding:16px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;">
              <img src="${esc(heroSrc)}" style="max-width:100%;max-height:240px;object-fit:contain;" onerror="this.style.display='none'"/>
              <span class="mono" style="font-size:12px;font-weight:800;color:#334155;">${esc(mKey)}</span>
            </div>
          </div>
        </div>`;
      }
    }

    // A4 检验成绩书摘要预看
    const pdfHost = $("s3PdfPreview");
    if (pdfHost && metaExportMode === "pdf") {
      pdfHost.innerHTML = `<div style="width:100%;max-width:640px;background:#fff;border:1.5px solid var(--border);border-top:6px solid var(--brand);border-radius:10px;padding:26px 28px;box-shadow:0 12px 32px rgba(15,23,42,.10);display:flex;flex-direction:column;gap:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <img src="assets/jonvis/logo-blue.png" style="height:26px;"/>
          <span class="pill pill-brand">A4 横向矢量检验成绩书</span>
        </div>
        <h2 style="font-size:22px;font-weight:800;">${esc(cust)} · ${esc(sample)} 精密尺寸检验成绩书</h2>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;">
          <div style="background:var(--bg-canvas);padding:12px;border-radius:8px;"><div style="font-size:12px;color:var(--ink-3);">测量规模</div><b class="mono" style="font-size:20px;">${cs.views.length} 面 · ${all.length} 项</b></div>
          <div style="background:var(--bg-canvas);padding:12px;border-radius:8px;"><div style="font-size:12px;color:var(--ink-3);">综合合格率</div><b class="mono" style="font-size:20px;color:${ngCnt ? "var(--warn)" : "var(--ok)"};">${passRate}</b></div>
          <div style="background:var(--bg-canvas);padding:12px;border-radius:8px;"><div style="font-size:12px;color:var(--ink-3);">${ecPreview ? "公差符合评估" : "平均制程能力"}</div><b class="mono" style="font-size:20px;color:var(--brand);">${ecPreview ? (all.length ? `${okCnt}/${all.length} 合格` : "—") : `Cpk ${avgCpk}`}</b></div>
        </div>
        <p style="font-size:var(--fs-sm);color:var(--ink-2);line-height:1.6;">${ecPreview ? "包含硬壳封面、点线目录、全项实测偏差与公差判定总表、逐项局部高清放大对照与检验/复核/批准三签栏（按实测值与客户公差误差直接对照评估）。" : "包含硬壳封面、点线目录、Cp/Cpk 完整总表、逐项局部高清放大对照、异常项 SPC 趋势+正态直方图双图与检验/复核/批准三签栏，适合品质部验收与正式归档。"}</p>
      </div>`;
    }
  }

  function openExportMetaModal(mode = "lab") {
    const anyData = hasBlueprint() || cs.views.some(v => v.right.src || v.items.length || v.jx?.elements?.length);
    if (!anyData) {
      const v = activeView();
      toast(`还缺必需文件：【${v.name}】实测截图（BMP/PNG）与实测数据表（CSV/XLSX）`);
      setEdStep(1);
      ["gsShot", "gsTable"].forEach(id => {
        const el = $(id);
        if (el) { el.classList.remove("pulse-miss"); void el.offsetWidth; el.classList.add("pulse-miss"); }
      });
      return;
    }
    setEdStep(3, mode);
    if (!(cs.meta.customer || "").trim()) setTimeout(() => $("mCustomer")?.focus(), 80);
  }

  function applyWinMaximizedState(isMax) {
    const btn = $("btnWinMax");
    if (!btn) return;
    btn.classList.toggle("is-max", !!isMax);
    btn.title = isMax ? "还原窗口" : "最大化";
  }

  /* ============ GitHub Releases 自动更新弹窗 ============ */
  let lastUpdateState = null;

  function renderUpdateState(st) {
    if (!st) return;
    lastUpdateState = st;
    const phase = st.phase || "idle";
    const curVer = st.currentVersion || "2.0.0";
    const latest = st.latest || null;
    const isBusy = phase === "checking" || phase === "downloading" || phase === "verifying" || phase === "installing";
    const hasNew = phase === "available" || phase === "downloading" || phase === "verifying" || phase === "installing";

    const btn = $("btnUpdate");
    const tip = phase === "available" && latest
      ? `发现新版本 v${latest.version} · 点击立即下载并静默升级`
      : phase === "downloading"
        ? `正在下载新版本（${st.progress || 0}%）`
        : `当前版本 v${curVer} · 点击检查 GitHub 自动更新`;
    if (btn) {
      btn.classList.toggle("has-update", hasNew);
      btn.classList.toggle("is-busy", isBusy);
      btn.title = tip;
    }
    $("btnUpdateDot")?.classList.toggle("on", hasNew);
    const meta = $("moreUpdMeta");
    if (meta) {
      meta.textContent = phase === "available" && latest ? `新 v${latest.version}` : `v${curVer}`;
    }
    const verPill = $("topVerPill");
    if (verPill) {
      verPill.classList.toggle("has-update", hasNew);
      verPill.textContent = phase === "available" && latest
        ? `⬆ v${latest.version}`
        : phase === "downloading"
          ? `⬇ ${st.progress || 0}%`
          : `v${curVer}`;
      verPill.title = tip;
    }

    if ($("updRepoTag")) $("updRepoTag").textContent = st.repo || "2892698098/WTX-AutoPage";
    if ($("updCurVer")) $("updCurVer").textContent = "v" + curVer;
    if ($("updLatestVer")) {
      $("updLatestVer").textContent = latest && latest.version
        ? "v" + latest.version
        : (phase === "checking" ? "检查中…" : "待检查");
    }
    $("updLatestCard")?.classList.toggle("has-new", hasNew);

    const dot = $("updPhaseDot");
    if (dot) {
      dot.className = "upd-phase-dot" + (
        phase === "up_to_date" || phase === "installing" ? " ok" :
        phase === "available" ? " new" :
        phase === "error" ? " err" :
        isBusy ? " busy" : ""
      );
    }
    if ($("updStatusMsg")) {
      $("updStatusMsg").textContent = st.message || (
        phase === "up_to_date" ? `当前已是最新版本（v${curVer}）` : "点击「检查更新」获取最新版本"
      );
    }

    const showProg = phase === "downloading" || phase === "verifying" || phase === "installing";
    if ($("updProgWrap")) $("updProgWrap").style.display = showProg ? "" : "none";
    if ($("updProgBar")) $("updProgBar").style.width = `${Math.max(0, Math.min(100, st.progress || 0))}%`;
    if ($("updPctTxt")) {
      $("updPctTxt").textContent = showProg ? `${st.progress || 0}%` : (st.checkedAt ? `检查于 ${st.checkedAt}` : "");
    }

    const notesWrap = $("updNotesWrap");
    const notesBody = $("updNotesBody");
    if (notesWrap && notesBody) {
      const notes = (latest && latest.notes || "").trim();
      notesWrap.style.display = notes ? "" : "none";
      if (notes) notesBody.textContent = notes;
    }

    const sel = $("updMirrorSelect");
    if (sel && typeof st.mirrorPrefix === "string") {
      const val = st.mirrorPrefix;
      const exists = Array.from(sel.options).some(o => o.value === val);
      if (!exists && val) {
        const opt = document.createElement("option");
        opt.value = val;
        opt.textContent = `自定义镜像 (${val})`;
        sel.appendChild(opt);
      }
      sel.value = val;
      sel.disabled = isBusy;
    }
    if ($("updAutoCheck")) $("updAutoCheck").checked = st.autoCheck !== false;

    const checkBtn = $("updCheckBtn");
    const installBtn = $("updInstallBtn");
    const cancelBtn = $("updCancelBtn");
    if (checkBtn) {
      checkBtn.disabled = isBusy;
      checkBtn.textContent = phase === "checking" ? "检查中…" : "↻ 检查更新";
      checkBtn.style.display = (phase === "downloading" || phase === "verifying" || phase === "installing") ? "none" : "";
    }
    if (installBtn) {
      installBtn.style.display = (phase === "available" && latest) ? "" : "none";
      installBtn.disabled = isBusy;
      installBtn.textContent = latest ? `⬇ 升级到 v${latest.version}` : "⬇ 立即下载并静默升级";
    }
    if (cancelBtn) {
      cancelBtn.style.display = phase === "downloading" ? "" : "none";
    }
  }

  async function openUpdateModal(initialState = null) {
    closeAllPopovers(false);
    $("updateModal")?.classList.add("on");
    if (initialState) renderUpdateState(initialState);
    if (!bridge) {
      renderUpdateState({
        currentVersion: "2.0.0",
        repo: "2892698098/WTX-AutoPage",
        mirrorPrefix: "https://gh-proxy.com/",
        autoCheck: true,
        phase: "idle",
        message: "请在桌面端运行以检查并下载 GitHub Releases 自动更新"
      });
      return;
    }
    const r = await bridgeRequest({ type: "updateGetState" });
    if (r && r.state) {
      renderUpdateState(r.state);
      if (r.state.phase === "idle" || r.state.phase === "error") {
        const cr = await bridgeRequest({ type: "updateCheck" });
        if (cr && cr.state) renderUpdateState(cr.state);
      }
    }
  }

  async function exportHtmlReport(openAfter = false) {
    const anyData = hasBlueprint() || cs.views.some(v => v.right.src || v.items.length || v.jx?.elements?.length);
    if (!anyData) { toast("请先收集软件截图、.jx 程序或数据表格（或点标题栏下拉「⚡ 双面样例」体验）"); return; }
    if (cs.meta.embed3d !== false) toast("正在打包高清图纸、SPC 数据与离线 3D 智能展厅…");
    const html = await buildStandaloneReportHtmlAsync({ isPreview: false });
    const fileName = `${cs.meta.customer || cs.title || "JONVIS"}-${cs.meta.sample || "交互式检测报告"}.html`;
    await saveProjectNow(true, bridge ? {} : { reportHtml: html });
    if (bridge) {
      const res = await bridgeRequest({ type: "exportHtml", html, fileName, openAfter, projectId: cs.projectId || "" }, 45000);
      if (res && res.ok) {
        toast((openAfter ? "已导出并用浏览器打开：" : "已导出离线 H5 报告：") + res.path);
        refreshRecentProjects();
      } else if (res && !res.cancelled) {
        toast("导出失败：" + (res.message || "未知错误"));
      }
      return;
    }
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = fileName; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    toast("已下载离线 H5 报告：" + fileName);
  }

  /* ========================================================================
     10B. A4 横向印刷级 PDF 报告生成（含首页封面、总数据解读、逐项测点定位放大图、SPC 与产品彩页）
     ======================================================================== */
  function loadHtmlImageAsync(src) {
    return new Promise(resolve => {
      if (!src) return resolve(null);
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function drawJxElementsOnCtx(ctx, jx, nw, nh, baseScale, highlightJxId = null) {
    if (!jx || jx.showLayer === false || !Array.isArray(jx.elements) || !jx.elements.length) return;
    const sx = nw / Math.max(1, jx.refW || nw);
    const sy = nh / Math.max(1, jx.refH || nh);
    const baseLw = Math.max(1.8 / Math.max(0.25, baseScale), Math.min(nw, nh) / 380);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const ptX = p => (Array.isArray(p) ? p[0] : p.x) * sx;
    const ptY = p => (Array.isArray(p) ? p[1] : p.y) * sy;

    jx.elements.forEach(el => {
      const isHi = highlightJxId != null && el.id === highlightJxId;
      const t = String(el.type || "").toLowerCase();
      ctx.save();
      ctx.strokeStyle = isHi ? "#38bdf8" : (el.color || "#10b981");
      ctx.lineWidth = isHi ? baseLw * 2.2 : baseLw;
      ctx.globalAlpha = highlightJxId != null ? (isHi ? 1 : 0.42) : 0.92;
      ctx.beginPath();
      if ((t === "circle" || t === "circlearc") && el.radius > 0) {
        if (t === "circlearc" && el.startRadian != null && el.endRadian != null) {
          ctx.arc(el.cx * sx, el.cy * sy, el.radius * ((sx + sy) / 2), el.startRadian, el.endRadian);
        } else {
          ctx.arc(el.cx * sx, el.cy * sy, el.radius * ((sx + sy) / 2), 0, Math.PI * 2);
        }
        ctx.stroke();
      } else if ((t === "distance" || t === "xdistance" || t === "ydistance") && Array.isArray(el.points) && el.points.length >= 4) {
        // 仅在静态底图上绘制基础提取边缘与圆孔；标准错层尺寸线由彩色标点层带箭头与 #编号 统一绘制，避免重复画空橙线造成视觉干扰
        const rw0 = Math.max(1, jx.refW || nw), rh0 = Math.max(1, jx.refH || nh);
        if (isCleanJxCadBar(el, rw0, rh0)) {
          ctx.globalAlpha = 0.24;
          ctx.strokeStyle = "#475569";
          ctx.lineWidth = Math.max(0.9, baseLw * 0.45);
          ctx.setLineDash([5 / Math.max(0.1, baseScale), 4 / Math.max(0.1, baseScale)]);
          ctx.moveTo(ptX(el.points[0]), ptY(el.points[0])); ctx.lineTo(ptX(el.points[2]), ptY(el.points[2]));
          ctx.moveTo(ptX(el.points[1]), ptY(el.points[1])); ctx.lineTo(ptX(el.points[3]), ptY(el.points[3]));
          ctx.stroke();
        }
      } else if (t === "distance" || t === "xdistance" || t === "ydistance") {
        // 二次元 2 点距离已由彩色测点层绘制，底图略过以免重叠
      } else if (Array.isArray(el.points) && el.points.length >= 2) {
        ctx.moveTo(ptX(el.points[0]), ptY(el.points[0]));
        for (let k = 1; k < el.points.length; k++) ctx.lineTo(ptX(el.points[k]), ptY(el.points[k]));
        if (t === "polygon" || t === "rect") ctx.closePath();
        ctx.stroke();
      }
      ctx.restore();
    });
  }

  function createRotatedBaseForPdf(img, { rot = 0, flipX = false, jx = null, bg = "#f8fafc", maxSide = 1500 }) {
    if (!img) return null;
    const nw = Math.max(1, img.naturalWidth || img.width || 1);
    const nh = Math.max(1, img.naturalHeight || img.height || 1);
    const rad = ((Number(rot) || 0) * Math.PI) / 180;
    const cos = Math.cos(rad), sin = Math.sin(rad);
    const rotW = Math.abs(nw * cos) + Math.abs(nh * sin);
    const rotH = Math.abs(nw * sin) + Math.abs(nh * cos);
    const s = Math.min(1, maxSide / Math.max(1, rotW, rotH));
    const cw = Math.max(1, Math.round(rotW * s));
    const ch = Math.max(1, Math.round(rotH * s));

    const cv = document.createElement("canvas");
    cv.width = cw; cv.height = ch;
    const ctx = cv.getContext("2d");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, cw, ch);

    ctx.save();
    ctx.translate(cw / 2, ch / 2);
    ctx.rotate(rad);
    ctx.scale(flipX ? -s : s, s);
    ctx.translate(-nw / 2, -nh / 2);
    ctx.drawImage(img, 0, 0, nw, nh);
    drawJxElementsOnCtx(ctx, jx, nw, nh, s, null);
    ctx.restore();

    const mapPt = (u, v) => {
      const dx = (u - 0.5) * nw * (flipX ? -1 : 1);
      const dy = (v - 0.5) * nh;
      return {
        x: cw / 2 + (dx * cos - dy * sin) * s,
        y: ch / 2 + (dx * sin + dy * cos) * s
      };
    };
    return { cv, cw, ch, nw, nh, rad, cos, sin, s, flipX, mapPt };
  }

  function bakeAnnotatedImageForPdf({ src, img = null, rot = 0, flipX = false, pins = [], jx = null, bg = "#f8fafc", baseObj = null, autoCropSmall = false, insetShotSrc = "", insetLabel = "二次元镜头实拍" }) {
    return new Promise(async resolve => {
      try {
        const base = baseObj || createRotatedBaseForPdf(img || await loadHtmlImageAsync(src), { rot, flipX, jx, bg, maxSide: 1800 });
        if (!base) return resolve(src || "");
        const { cw: bw, ch: bh, mapPt } = base;

        // 智能小工件自动取景：在大视野（如 5472×3648）中若被测工件仅占画面不足 55%，自动放大居中裁切，确保每个轮廓与标点清晰可辨
        let cropX = 0, cropY = 0, cropW = bw, cropH = bh;
        if (autoCropSmall && (pins || []).length >= 1) {
          let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
          const expand = pt => {
            if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) return;
            if (pt.x < x0) x0 = pt.x; if (pt.x > x1) x1 = pt.x;
            if (pt.y < y0) y0 = pt.y; if (pt.y > y1) y1 = pt.y;
          };
          for (const p of pins) {
            const pin = p.pin;
            if (!pin) continue;
            if (pin.type === "line" && pin.u1 != null && pin.u2 != null) {
              expand(mapPt(pin.u1, pin.v1)); expand(mapPt(pin.u2, pin.v2));
              if (pin.a1u != null && pin.a2u != null) {
                expand(mapPt(pin.a1u, pin.a1v)); expand(mapPt(pin.a2u, pin.a2v));
              }
            } else if (pin.u != null) {
              expand(mapPt(pin.u, pin.v));
            }
          }
          if (jx && !jx.isStageCoords && Array.isArray(jx.elements)) {
            const rw = Math.max(1, jx.refW || base.nw), rh = Math.max(1, jx.refH || base.nh);
            for (const el of jx.elements) {
              if (/Distance|Coordinates/i.test(el.type)) continue;
              for (const pt of (el.points || [])) expand(mapPt(pt.x / rw, pt.y / rh));
            }
          }
          if (Number.isFinite(x0) && x1 > x0) {
            const spanW = x1 - x0, spanH = Math.max(1, y1 - y0);
            if (spanW < bw * 0.62 && spanH < bh * 0.62) {
              const targetAsp = 1.42;
              let w = Math.max(spanW * 1.32, bw * 0.34);
              let h = Math.max(spanH * 1.38, w / targetAsp, bh * 0.34);
              w = Math.max(w, h * targetAsp);
              if (w < bw * 0.90 && h < bh * 0.90) {
                cropW = Math.min(bw, w); cropH = Math.min(bh, h);
                cropX = clamp((x0 + x1) / 2 - cropW / 2, 0, Math.max(0, bw - cropW));
                cropY = clamp((y0 + y1) / 2 - cropH / 2, 0, Math.max(0, bh - cropH));
              }
            }
          }
        }

        const outW = Math.min(1440, Math.max(960, Math.round(cropW)));
        const outH = Math.round(outW * (cropH / Math.max(1, cropW)));
        const drawSc = outW / Math.max(1, cropW);
        const toOut = pt => ({ x: (pt.x - cropX) * drawSc, y: (pt.y - cropY) * drawSc });

        const cv = document.createElement("canvas");
        cv.width = outW; cv.height = outH;
        const ctx = cv.getContext("2d");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, outW, outH);
        ctx.drawImage(base.cv, cropX, cropY, cropW, cropH, 0, 0, outW, outH);

        const pinR = clamp(Math.round(Math.min(outW, outH) * 0.0185), 11, 15);
        const fontPx = Math.max(10, Math.round(pinR * 0.94));

        const drawArrowHead = (tip, from, col, len = 10, wid = 4.2) => {
          const dx = tip.x - from.x, dy = tip.y - from.y;
          const d = Math.hypot(dx, dy);
          if (d < 6) return;
          const ux = dx / d, uy = dy / d, nx = -uy, ny = ux;
          ctx.beginPath();
          ctx.moveTo(tip.x, tip.y);
          ctx.lineTo(tip.x - ux * len + nx * wid, tip.y - uy * len + ny * wid);
          ctx.lineTo(tip.x - ux * len - nx * wid, tip.y - uy * len - ny * wid);
          ctx.closePath();
          ctx.fillStyle = col;
          ctx.fill();
        };

        // 第一步：先画所有 CAD 尺寸界线、带箭头标注线与工件实测锚点
        const badges = [];
        (pins || []).forEach(p => {
          const color = (STATUS_META[p.status] || {}).color || "#2563eb";
          const pin = p.pin;
          if (!pin) return;
          let ax = 0, ay = 0, barP1 = null, barP2 = null;

          if (pin.type === "line" && pin.u1 != null && pin.v1 != null && pin.u2 != null && pin.v2 != null) {
            const p1 = toOut(mapPt(pin.u1, pin.v1));
            const p2 = toOut(mapPt(pin.u2, pin.v2));
            barP1 = p1; barP2 = p2;
            const hasExt = pin.a1u != null && pin.a2u != null;
            ctx.save();
            if (hasExt) {
              const a1 = toOut(mapPt(pin.a1u, pin.a1v));
              const a2 = toOut(mapPt(pin.a2u, pin.a2v));
              // 标准机械制图尺寸界线（从工件实测边缘垂直引出至标注线，并做 6px 规范出头）
              const extOver = (src, dst) => {
                const d = Math.hypot(dst.x - src.x, dst.y - src.y) || 1;
                return { x: dst.x + ((dst.x - src.x) / d) * 6, y: dst.y + ((dst.y - src.y) / d) * 6 };
              };
              const e1 = extOver(a1, p1), e2 = extOver(a2, p2);
              ctx.strokeStyle = color;
              ctx.globalAlpha = 0.52;
              ctx.lineWidth = 1.35;
              ctx.setLineDash([5, 3.5]);
              ctx.beginPath();
              ctx.moveTo(a1.x, a1.y); ctx.lineTo(e1.x, e1.y);
              ctx.moveTo(a2.x, a2.y); ctx.lineTo(e2.x, e2.y);
              ctx.stroke();
              ctx.setLineDash([]);
              ctx.globalAlpha = 0.92;
              // 工件真实边缘/圆心精密锚点
              [a1, a2].forEach(ap => {
                ctx.beginPath(); ctx.arc(ap.x, ap.y, 3.0, 0, Math.PI * 2);
                ctx.fillStyle = color; ctx.fill();
                ctx.lineWidth = 1.2; ctx.strokeStyle = "#ffffff"; ctx.stroke();
              });
            }
            ctx.globalAlpha = 1;
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = Math.max(3.6, pinR * 0.28);
            ctx.lineCap = "round";
            ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
            ctx.strokeStyle = color;
            ctx.lineWidth = Math.max(2.0, pinR * 0.16);
            ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
            const barLen = Math.hypot(p2.x - p1.x, p2.y - p1.y);
            const isNarrowCad = hasExt && barLen > 1 && barLen <= pinR * 2.6;
            if (isNarrowCad) {
              // 极窄尺寸（如 1.43mm 阶差）：采用机械制图外置对向箭头 →| |←，并将编号牌错开到外侧引出，避免遮盖狭小标注段
              const ux = (p2.x - p1.x) / barLen, uy = (p2.y - p1.y) / barLen;
              const o1 = { x: p1.x - ux * 18, y: p1.y - uy * 18 };
              const o2 = { x: p2.x + ux * 18, y: p2.y + uy * 18 };
              ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3.2;
              ctx.beginPath(); ctx.moveTo(o1.x, o1.y); ctx.lineTo(p1.x, p1.y); ctx.moveTo(o2.x, o2.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
              ctx.strokeStyle = color; ctx.lineWidth = 1.8;
              ctx.beginPath(); ctx.moveTo(o1.x, o1.y); ctx.lineTo(p1.x, p1.y); ctx.moveTo(o2.x, o2.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
              drawArrowHead(p1, o1, color, 8.5, 3.6);
              drawArrowHead(p2, o2, color, 8.5, 3.6);
            } else if (hasExt && barLen > 24) {
              drawArrowHead(p1, p2, color, 10, 4.0);
              drawArrowHead(p2, p1, color, 10, 4.0);
            } else {
              [p1, p2].forEach(ep => {
                ctx.beginPath(); ctx.arc(ep.x, ep.y, Math.max(3.2, pinR * 0.24), 0, Math.PI * 2);
                ctx.fillStyle = color; ctx.fill();
                ctx.lineWidth = 1.5; ctx.strokeStyle = "#ffffff"; ctx.stroke();
              });
            }
            ctx.restore();
            ax = (p1.x + p2.x) / 2;
            ay = (p1.y + p2.y) / 2;
            if (isNarrowCad) {
              const ux = (p2.x - p1.x) / barLen, uy = (p2.y - p1.y) / barLen;
              const sideX = clamp(p2.x + ux * (pinR * 1.9 + 14), pinR + 8, outW - pinR - 8);
              const sideY = clamp(p2.y + uy * (pinR * 1.9 + 14), pinR + 8, outH - pinR - 8);
              badges.push({ index: p.index, color, ax: p2.x, ay: p2.y, bx: sideX, by: sideY, p1: barP1, p2: barP2 });
              return;
            }
          } else if (pin.u != null && pin.v != null) {
            const pt = toOut(mapPt(pin.u, pin.v));
            ax = pt.x; ay = pt.y;
          } else {
            return;
          }
          badges.push({ index: p.index, color, ax, ay, bx: ax, by: ay, p1: barP1, p2: barP2 });
        });

        // 轻量碰撞避让：优先沿当前尺寸标注线左右/上下滑动（保持圆牌牢牢压在对应尺寸线上），绝不轻易脱离标注线
        const minDist = pinR * 2.10;
        for (let i = 0; i < badges.length; i++) {
          const b = badges[i];
          const collides = (cx, cy) => badges.slice(0, i).some(o => Math.hypot(o.bx - cx, o.by - cy) < minDist);
          if (!collides(b.bx, b.by)) continue;
          let placed = false;
          if (b.p1 && b.p2 && Math.hypot(b.p2.x - b.p1.x, b.p2.y - b.p1.y) > pinR * 3.5) {
            for (const t of [0.36, 0.64, 0.25, 0.75, 0.18, 0.82]) {
              const cx = b.p1.x + (b.p2.x - b.p1.x) * t;
              const cy = b.p1.y + (b.p2.y - b.p1.y) * t;
              if (!collides(cx, cy)) { b.bx = cx; b.by = cy; b.ax = cx; b.ay = cy; placed = true; break; }
            }
          }
          if (!placed) {
            let tries = 0;
            while (tries < 12) {
              if (!collides(b.bx, b.by)) break;
              tries++;
              const ring = Math.ceil(tries / 2);
              const sign = (tries % 2 === 1) ? -1 : 1;
              b.by = clamp(b.ay + sign * ring * (pinR * 2.15), pinR + 6, outH - pinR - 6);
            }
          }
        }

        // 第二步：绘制引线与高对比编号圆牌
        for (const b of badges) {
          ctx.save();
          if (Math.hypot(b.bx - b.ax, b.by - b.ay) > pinR * 0.8) {
            ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.6;
            ctx.beginPath(); ctx.moveTo(b.ax, b.ay); ctx.lineTo(b.bx, b.by); ctx.stroke();
            ctx.strokeStyle = b.color; ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.moveTo(b.ax, b.ay); ctx.lineTo(b.bx, b.by); ctx.stroke();
          }
          ctx.beginPath();
          ctx.arc(b.bx, b.by, pinR + 2.5, 0, Math.PI * 2);
          ctx.fillStyle = b.color + "33";
          ctx.fill();

          ctx.beginPath();
          ctx.arc(b.bx, b.by, pinR, 0, Math.PI * 2);
          ctx.fillStyle = b.color;
          ctx.shadowColor = "rgba(15,23,42,0.32)";
          ctx.shadowBlur = 5;
          ctx.shadowOffsetY = 2;
          ctx.fill();
          ctx.shadowColor = "transparent";
          ctx.lineWidth = Math.max(1.8, pinR * 0.15);
          ctx.strokeStyle = "#ffffff";
          ctx.stroke();

          ctx.fillStyle = "#ffffff";
          ctx.font = `800 ${fontPx}px "Segoe UI","Microsoft YaHei",sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(String(b.index), b.bx, b.by + 0.5);
          ctx.restore();
        }

        // 若提供了真实光学镜头实拍画中画（如二次元大行程 CAD 全览图附带高倍镜头抓拍），自动选最空闲的角落嵌帧，兼顾 1:1 全景与实拍质感
        if (insetShotSrc) {
          const insetImg = await loadHtmlImageAsync(insetShotSrc);
          if (insetImg && (insetImg.naturalWidth || insetImg.width) > 0) {
            const iw = Math.round(outW * 0.25);
            const ih = Math.round(iw * 0.72);
            const pad = 16;
            const cands = [
              { x: outW - iw - pad, y: outH - ih - pad },
              { x: pad, y: outH - ih - pad },
              { x: outW - iw - pad, y: pad + 56 },
              { x: pad, y: pad + 56 }
            ];
            let best = cands[0], bestHits = Infinity;
            for (const cand of cands) {
              let hits = 0;
              for (const b of badges) {
                if (b.bx >= cand.x - 24 && b.bx <= cand.x + iw + 24 && b.by >= cand.y - 24 && b.by <= cand.y + ih + 24) hits++;
              }
              if (hits < bestHits) { bestHits = hits; best = cand; }
            }
            ctx.save();
            ctx.fillStyle = "rgba(15,23,42,0.92)";
            ctx.shadowColor = "rgba(2,6,23,0.48)";
            ctx.shadowBlur = 14;
            ctx.shadowOffsetY = 4;
            ctx.fillRect(best.x - 5, best.y - 5, iw + 10, ih + 10);
            ctx.shadowColor = "transparent";
            ctx.strokeStyle = "rgba(56,189,248,0.75)";
            ctx.lineWidth = 2;
            ctx.strokeRect(best.x - 5, best.y - 5, iw + 10, ih + 10);
            // 居中裁切铺满画中画框
            const snw = insetImg.naturalWidth || insetImg.width, snh = insetImg.naturalHeight || insetImg.height;
            const scCover = Math.max(iw / snw, ih / snh);
            const swC = iw / scCover, shC = ih / scCover;
            ctx.drawImage(insetImg, (snw - swC) / 2, (snh - shC) / 2, swC, shC, best.x, best.y, iw, ih);
            // 底部半透明角标
            ctx.fillStyle = "rgba(15,23,42,0.82)";
            ctx.fillRect(best.x, best.y + ih - 24, iw, 24);
            ctx.fillStyle = "#93c5fd";
            ctx.font = `700 12px "Microsoft YaHei",sans-serif`;
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";
            ctx.fillText(`📷 ${insetLabel}`, best.x + 8, best.y + ih - 12);
            ctx.restore();
          }
        }

        resolve(cv.toDataURL("image/jpeg", 0.92));
      } catch {
        resolve(src || "");
      }
    });
  }

  function bakeItemLocationCropForPdf({ baseObj, pin, index, status, outW = 420, outH = 220, bg = "#f8fafc" }) {
    if (!baseObj || !pin) return "";
    try {
      const { cv: srcCv, cw: bw, ch: bh, mapPt } = baseObj;
      const color = (STATUS_META[status] || {}).color || "#2563eb";
      const aspect = outW / outH;
      let cx = bw / 2, cy = bh / 2, p1 = null, p2 = null, a1 = null, a2 = null;
      let cropH = clamp(Math.min(bw, bh) * 0.26, 140, bh);
      let cropW = cropH * aspect;

      if (pin.type === "line" && pin.u1 != null && pin.v1 != null && pin.u2 != null && pin.v2 != null) {
        p1 = mapPt(pin.u1, pin.v1);
        p2 = mapPt(pin.u2, pin.v2);
        if (pin.a1u != null && pin.a2u != null) {
          a1 = mapPt(pin.a1u, pin.a1v);
          a2 = mapPt(pin.a2u, pin.a2v);
        }
        const xs = a1 && a2 ? [p1.x, p2.x, a1.x, a2.x] : [p1.x, p2.x];
        const ys = a1 && a2 ? [p1.y, p2.y, a1.y, a2.y] : [p1.y, p2.y];
        const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
        cx = (minX + maxX) / 2;
        cy = (minY + maxY) / 2;
        const dx = maxX - minX, dy = maxY - minY;
        cropW = Math.max(cropW, dx * 1.45 + 70);
        cropH = Math.max(cropH, dy * 1.55 + 70, cropW / aspect);
        cropW = cropH * aspect;
      } else if (pin.u != null && pin.v != null) {
        const pt = mapPt(pin.u, pin.v);
        cx = pt.x; cy = pt.y;
      } else {
        return "";
      }

      if (cropW > bw) { cropW = bw; cropH = Math.min(bh, cropW / aspect); }
      if (cropH > bh) { cropH = bh; cropW = Math.min(bw, cropH * aspect); }
      const sx = clamp(cx - cropW / 2, 0, Math.max(0, bw - cropW));
      const sy = clamp(cy - cropH / 2, 0, Math.max(0, bh - cropH));

      const cv = document.createElement("canvas");
      cv.width = outW; cv.height = outH;
      const ctx = cv.getContext("2d");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, outW, outH);

      // 等比绘制局部放大区域（防止拉伸变形）
      const drawScale = Math.min(outW / Math.max(1, cropW), outH / Math.max(1, cropH));
      const dw = cropW * drawScale, dh = cropH * drawScale;
      const dx0 = (outW - dw) / 2, dy0 = (outH - dh) / 2;
      ctx.drawImage(srcCv, sx, sy, cropW, cropH, dx0, dy0, dw, dh);

      const toOut = pt => ({ x: dx0 + (pt.x - sx) * drawScale, y: dy0 + (pt.y - sy) * drawScale });
      const oc = p1 && p2 ? toOut({ x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 }) : toOut({ x: cx, y: cy });
      const uiSc = clamp(outW / 500, 1, 1.8);

      if (p1 && p2) {
        const o1 = toOut(p1), o2 = toOut(p2);
        ctx.save();
        if (a1 && a2) {
          const oa1 = toOut(a1), oa2 = toOut(a2);
          ctx.strokeStyle = color; ctx.globalAlpha = 0.78; ctx.lineWidth = 1.6 * uiSc;
          ctx.setLineDash([6 * uiSc, 3.5 * uiSc]);
          ctx.beginPath();
          ctx.moveTo(oa1.x, oa1.y); ctx.lineTo(o1.x, o1.y);
          ctx.moveTo(oa2.x, oa2.y); ctx.lineTo(o2.x, o2.y);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.globalAlpha = 1;
          [oa1, oa2].forEach(ap => {
            ctx.beginPath(); ctx.arc(ap.x, ap.y, 4.0 * uiSc, 0, Math.PI * 2);
            ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = 1.5 * uiSc; ctx.strokeStyle = "#ffffff"; ctx.stroke();
          });
        }
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 5.4 * uiSc; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(o1.x, o1.y); ctx.lineTo(o2.x, o2.y); ctx.stroke();
        ctx.strokeStyle = color; ctx.lineWidth = 2.8 * uiSc;
        ctx.beginPath(); ctx.moveTo(o1.x, o1.y); ctx.lineTo(o2.x, o2.y); ctx.stroke();
        if (a1 && a2 && Math.hypot(o2.x - o1.x, o2.y - o1.y) > 26 * uiSc) {
          const drawArr = (tip, frm) => {
            const dx = tip.x - frm.x, dy = tip.y - frm.y, d = Math.hypot(dx, dy) || 1;
            const ux = dx / d, uy = dy / d, nx = -uy, ny = ux;
            const al = 11 * uiSc, aw = 4.4 * uiSc;
            ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
            ctx.lineTo(tip.x - ux * al + nx * aw, tip.y - uy * al + ny * aw);
            ctx.lineTo(tip.x - ux * al - nx * aw, tip.y - uy * al - ny * aw);
            ctx.closePath(); ctx.fillStyle = color; ctx.fill();
          };
          drawArr(o1, o2); drawArr(o2, o1);
        } else {
          [o1, o2].forEach(ep => {
            ctx.beginPath(); ctx.arc(ep.x, ep.y, 4.4 * uiSc, 0, Math.PI * 2);
            ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = 1.6 * uiSc; ctx.strokeStyle = "#ffffff"; ctx.stroke();
          });
        }
        ctx.restore();
      } else {
        // 空心精密定位环 + 十字准星（绝不遮挡中心微孔/边缘！）
        ctx.save();
        ctx.strokeStyle = "rgba(255,255,255,0.92)";
        ctx.lineWidth = 5 * uiSc;
        ctx.beginPath(); ctx.arc(oc.x, oc.y, 22 * uiSc, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.6 * uiSc;
        ctx.beginPath(); ctx.arc(oc.x, oc.y, 22 * uiSc, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = color + "cc";
        ctx.lineWidth = 1.6 * uiSc;
        const rIn = 14 * uiSc, rOut = 32 * uiSc;
        [[oc.x - rOut, oc.y, oc.x - rIn, oc.y], [oc.x + rIn, oc.y, oc.x + rOut, oc.y],
         [oc.x, oc.y - rOut, oc.x, oc.y - rIn], [oc.x, oc.y + rIn, oc.x, oc.y + rOut]].forEach(([x1, y1, x2, y2]) => {
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        });
        ctx.beginPath(); ctx.arc(oc.x, oc.y, 2.8 * uiSc, 0, Math.PI * 2);
        ctx.fillStyle = color; ctx.fill();
        ctx.restore();
      }

      // 引出式编号标签（避开右下角小地图与画布边缘）
      const bx = oc.x > outW * 0.65 ? oc.x - 42 * uiSc : oc.x + 42 * uiSc;
      const by = oc.y < outH * 0.30 ? oc.y + 34 * uiSc : oc.y - 34 * uiSc;
      const clampBx = clamp(bx, 30 * uiSc, outW - 30 * uiSc);
      const clampBy = clamp(by, 24 * uiSc, outH - 24 * uiSc);
      ctx.save();
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3.2 * uiSc;
      ctx.beginPath(); ctx.moveTo(oc.x, oc.y); ctx.lineTo(clampBx, clampBy); ctx.stroke();
      ctx.strokeStyle = color; ctx.lineWidth = 1.6 * uiSc;
      ctx.beginPath(); ctx.moveTo(oc.x, oc.y); ctx.lineTo(clampBx, clampBy); ctx.stroke();
      const tagTxt = `#${index}`;
      const tagFs = Math.round(14 * uiSc);
      ctx.font = `800 ${tagFs}px "Segoe UI","Microsoft YaHei",sans-serif`;
      const tw = Math.max(36 * uiSc, ctx.measureText(tagTxt).width + 16 * uiSc);
      const th = 24 * uiSc;
      ctx.fillStyle = color;
      ctx.shadowColor = "rgba(15,23,42,0.34)"; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
      ctx.beginPath();
      ctx.roundRect(clampBx - tw / 2, clampBy - th / 2, tw, th, th / 2);
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.lineWidth = 1.8 * uiSc; ctx.strokeStyle = "#ffffff"; ctx.stroke();
      ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(tagTxt, clampBx, clampBy + 0.5);
      ctx.restore();

      // 右下角全景定位小地图（直观显示当前放大窗口位于整件的哪个方位！）
      const mmMaxW = Math.round(76 * uiSc), mmMaxH = Math.round(52 * uiSc);
      const mmScale = Math.min(mmMaxW / bw, mmMaxH / bh);
      const mmW = Math.max(28, Math.round(bw * mmScale));
      const mmH = Math.max(20, Math.round(bh * mmScale));
      const mmX = outW - mmW - Math.round(10 * uiSc), mmY = outH - mmH - Math.round(10 * uiSc);
      ctx.save();
      ctx.fillStyle = "rgba(15,23,42,0.68)";
      ctx.beginPath(); ctx.roundRect(mmX - 3, mmY - 3, mmW + 6, mmH + 6, 5); ctx.fill();
      ctx.drawImage(srcCv, 0, 0, bw, bh, mmX, mmY, mmW, mmH);
      ctx.strokeStyle = "#ef4444";
      ctx.lineWidth = 1.6;
      ctx.fillStyle = "rgba(239,68,68,0.18)";
      const rx = mmX + (sx / bw) * mmW, ry = mmY + (sy / bh) * mmH;
      const rw = Math.max(5, (cropW / bw) * mmW), rh = Math.max(4, (cropH / bh) * mmH);
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeRect(rx, ry, rw, rh);
      ctx.restore();

      return cv.toDataURL("image/jpeg", 0.89);
    } catch {
      return "";
    }
  }

  // ZEISS PiWeb / 基恩士中心零点双向偏差条 (-100% LSL ← 0 → +100% USL)
  function buildPdfBulletSvg(it, W = 128, H = 22) {
    if (it.nom == null || it.actual == null || it.up == null || it.low == null || (it.up - it.low) <= 0) {
      return `<span class="pdf-muted">—</span>`;
    }
    const pad = 8;
    const usl = Number(it.nom) + Number(it.up), lsl = Number(it.nom) + Number(it.low);
    const mid = (usl + lsl) / 2, half = (usl - lsl) / 2;
    const toNorm = v => (v - mid) / half; // -1 = LSL, 0 = Center, +1 = USL
    const dom = 1.35;
    const toX = z => clamp(pad + ((z + dom) / (dom * 2)) * (W - pad * 2), 2, W - 2);
    const xL = toX(-1), xU = toX(1), xW1 = toX(-0.75), xW2 = toX(0.75), x0 = toX(0);
    const zA = toNorm(Number(it.actual));
    const xA = toX(zA);
    const xMin = it.min != null ? toX(toNorm(Number(it.min))) : xA;
    const xMax = it.max != null ? toX(toNorm(Number(it.max))) : xA;
    const absZ = Math.abs(zA);
    const barCol = (it.status === "NG" || absZ > 1.0001) ? "#dc2626"
      : ((it.status === "RISK" || absZ >= 0.75) ? "#d97706" : "#059669");
    const bx = Math.min(x0, xA), bw = Math.max(1.5, Math.abs(xA - x0));
    return `<svg class="pdf-bullet" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
      <rect x="${pad}" y="7" width="${W - pad * 2}" height="8" rx="3" fill="#fee2e2"/>
      <rect x="${xL.toFixed(1)}" y="7" width="${Math.max(2, xU - xL).toFixed(1)}" height="8" fill="#fef3c7"/>
      <rect x="${xW1.toFixed(1)}" y="7" width="${Math.max(2, xW2 - xW1).toFixed(1)}" height="8" fill="#dcfce7"/>
      <line x1="${xL.toFixed(1)}" y1="4" x2="${xL.toFixed(1)}" y2="18" stroke="#dc2626" stroke-width="1.2"/>
      <line x1="${xU.toFixed(1)}" y1="4" x2="${xU.toFixed(1)}" y2="18" stroke="#dc2626" stroke-width="1.2"/>
      <line x1="${x0.toFixed(1)}" y1="3.5" x2="${x0.toFixed(1)}" y2="18.5" stroke="#475569" stroke-width="1"/>
      <rect x="${bx.toFixed(1)}" y="8.5" width="${bw.toFixed(1)}" height="5" rx="1.5" fill="${barCol}" opacity="0.88"/>
      ${xMax - xMin > 1.5 ? `<line x1="${xMin.toFixed(1)}" y1="11" x2="${xMax.toFixed(1)}" y2="11" stroke="#0f172a" stroke-width="1.4" opacity="0.55"/>
        <line x1="${xMin.toFixed(1)}" y1="8.5" x2="${xMin.toFixed(1)}" y2="13.5" stroke="#0f172a" stroke-width="1.1" opacity="0.65"/>
        <line x1="${xMax.toFixed(1)}" y1="8.5" x2="${xMax.toFixed(1)}" y2="13.5" stroke="#0f172a" stroke-width="1.1" opacity="0.65"/>` : ""}
      <circle cx="${xA.toFixed(1)}" cy="11" r="3.1" fill="${barCol}" stroke="#ffffff" stroke-width="1.1"/>
    </svg>`;
  }

  // 基恩士 IM-8000 风格：时序趋势图 (Trend Graph) — 宽松清晰高对比版
  function buildPdfSpcSvg(it, height = 186, W = 390) {
    const trials = Array.isArray(it.trials) ? it.trials.filter(v => Number.isFinite(v)) : [];
    if (trials.length < 2) return "";
    const H = height, pl = 52, pr = 14, pt = 22, pb = 24;
    const pw = W - pl - pr, ph = H - pt - pb;
    const hasTol = it.nom != null && it.up != null && it.low != null && (it.up - it.low) > 0;
    const usl = hasTol ? Number(it.nom) + Number(it.up) : null;
    const lsl = hasTol ? Number(it.nom) + Number(it.low) : null;
    const meanVal = trials.reduce((s, v) => s + v, 0) / trials.length;
    const vals = trials.slice();
    if (hasTol) vals.push(usl, lsl, Number(it.nom));
    let yMin = Math.min(...vals), yMax = Math.max(...vals);
    const padY = Math.max((yMax - yMin) * 0.16, hasTol ? (usl - lsl) * 0.15 : 0.002);
    yMin -= padY; yMax += padY;
    const toX = idx => pl + (trials.length <= 1 ? pw / 2 : (idx / (trials.length - 1)) * pw);
    const toY = v => pt + (1 - (v - yMin) / Math.max(1e-9, yMax - yMin)) * ph;

    const pts = trials.map((v, i) => `${toX(i).toFixed(1)},${toY(v).toFixed(1)}`).join(" ");
    const dots = trials.map((v, i) => {
      const oot = hasTol && (v > usl + 1e-9 || v < lsl - 1e-9);
      return `<circle cx="${toX(i).toFixed(1)}" cy="${toY(v).toFixed(1)}" r="${oot ? 4.3 : 2.5}" fill="${oot ? "#dc2626" : "#2563eb"}" stroke="#fff" stroke-width="${oot ? 1.2 : 0.8}"/>`;
    }).join("");

    return `<svg class="pdf-spc-svg" viewBox="0 0 ${W} ${H}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
      ${hasTol ? `<rect x="${pl}" y="${toY(usl).toFixed(1)}" width="${pw}" height="${Math.max(1, toY(lsl) - toY(usl)).toFixed(1)}" fill="#ecfdf5" opacity="0.78"/>` : ""}
      <line x1="${pl}" y1="${pt}" x2="${pl}" y2="${H - pb}" stroke="#94a3b8" stroke-width="1.1"/>
      <line x1="${pl}" y1="${H - pb}" x2="${W - pr}" y2="${H - pb}" stroke="#94a3b8" stroke-width="1.1"/>
      ${hasTol ? `
        <line x1="${pl}" y1="${toY(usl).toFixed(1)}" x2="${W - pr}" y2="${toY(usl).toFixed(1)}" stroke="#dc2626" stroke-width="1.25" stroke-dasharray="4,3"/>
        <line x1="${pl}" y1="${toY(lsl).toFixed(1)}" x2="${W - pr}" y2="${toY(lsl).toFixed(1)}" stroke="#dc2626" stroke-width="1.25" stroke-dasharray="4,3"/>
        <line x1="${pl}" y1="${toY(Number(it.nom)).toFixed(1)}" x2="${W - pr}" y2="${toY(Number(it.nom)).toFixed(1)}" stroke="#64748b" stroke-width="1" stroke-dasharray="2,3"/>
        <text x="${pl - 5}" y="${(toY(usl) + 3.5).toFixed(1)}" text-anchor="end" font-size="9.5" font-weight="700" fill="#dc2626" font-family="Consolas,monospace">${usl.toFixed(3)}</text>
        <text x="${pl - 5}" y="${(toY(lsl) + 3.5).toFixed(1)}" text-anchor="end" font-size="9.5" font-weight="700" fill="#dc2626" font-family="Consolas,monospace">${lsl.toFixed(3)}</text>
      ` : `
        <text x="${pl - 5}" y="${pt + 8}" text-anchor="end" font-size="9.5" fill="#64748b" font-family="Consolas,monospace">${Math.max(...trials).toFixed(3)}</text>
        <text x="${pl - 5}" y="${H - pb}" text-anchor="end" font-size="9.5" fill="#64748b" font-family="Consolas,monospace">${Math.min(...trials).toFixed(3)}</text>
      `}
      <line x1="${pl}" y1="${toY(meanVal).toFixed(1)}" x2="${W - pr}" y2="${toY(meanVal).toFixed(1)}" stroke="#0284c7" stroke-width="1.15" stroke-dasharray="5,3" opacity="0.85"/>
      <polyline fill="none" stroke="#2563eb" stroke-width="1.85" points="${pts}"/>
      ${dots}
      <text x="${pl}" y="13" font-size="10.5" font-weight="800" fill="#1e293b">时序趋势图 Trend (N=${trials.length})</text>
      <text x="${W - pr}" y="13" text-anchor="end" font-size="9" font-weight="700" fill="#0284c7">虚线=均值 μ · 红虚线=公差限</text>
      <text x="${pl}" y="${H - 6}" font-size="9.5" fill="#64748b" font-family="Consolas,monospace">#1</text>
      <text x="${pl + pw / 2}" y="${H - 6}" text-anchor="middle" font-size="9.5" fill="#64748b" font-family="Consolas,monospace">#${Math.round(trials.length / 2)}</text>
      <text x="${W - pr}" y="${H - 6}" text-anchor="end" font-size="9.5" fill="#64748b" font-family="Consolas,monospace">#${trials.length}</text>
    </svg>`;
  }

  // 基恩士 IM-8000 风格：频数直方图 + 正态分布拟合曲线 — 宽松清晰高对比版
  function buildPdfHistogramSvg(it, height = 186, W = 295) {
    const trials = Array.isArray(it.trials) ? it.trials.filter(v => Number.isFinite(v)) : [];
    if (trials.length < 2) return "";
    const cap = it.cap || computeItemCapability(it);
    const H = height, pl = 28, pr = 14, pt = 22, pb = 24;
    const pw = W - pl - pr, ph = H - pt - pb;
    const hasTol = cap.hasTol;
    const usl = cap.usl, lsl = cap.lsl;
    const vals = trials.slice();
    if (hasTol) vals.push(usl, lsl);
    let xMin = Math.min(...vals), xMax = Math.max(...vals);
    const span = Math.max(1e-6, xMax - xMin);
    xMin -= span * 0.14; xMax += span * 0.14;
    const toX = v => pl + ((v - xMin) / Math.max(1e-9, xMax - xMin)) * pw;

    const kBins = clamp(Math.round(Math.sqrt(trials.length)) + 3, 7, 10);
    const binW = (xMax - xMin) / kBins;
    const counts = new Array(kBins).fill(0);
    trials.forEach(v => {
      const bi = clamp(Math.floor((v - xMin) / binW), 0, kBins - 1);
      counts[bi]++;
    });
    const maxCnt = Math.max(1, ...counts);

    const bars = counts.map((c, bi) => {
      if (!c) return "";
      const bx0 = xMin + bi * binW, bx1 = bx0 + binW, bMid = (bx0 + bx1) / 2;
      const out = hasTol && (bMid > usl + 1e-9 || bMid < lsl - 1e-9);
      const x = toX(bx0) + 1.5;
      const bw = Math.max(3, toX(bx1) - toX(bx0) - 3);
      const bh = (c / maxCnt) * (ph * 0.86);
      const y = H - pb - bh;
      return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="2.5" fill="${out ? "#ef4444" : "#3b82f6"}" opacity="0.82"/>`;
    }).join("");

    // 叠加正态分布拟合钟形曲线 N(μ, σ²)
    let bellPath = "";
    if (cap.std != null && cap.std > 1e-9) {
      const steps = 40;
      const pts = [];
      for (let s = 0; s <= steps; s++) {
        const vx = xMin + (s / steps) * (xMax - xMin);
        const z = (vx - cap.mean) / cap.std;
        const density = Math.exp(-0.5 * z * z);
        const py = H - pb - density * (ph * 0.88);
        pts.push(`${toX(vx).toFixed(1)},${py.toFixed(1)}`);
      }
      bellPath = `<polyline fill="none" stroke="#0f172a" stroke-width="1.8" points="${pts.join(" ")}"/>`;
    }

    return `<svg class="pdf-spc-svg" viewBox="0 0 ${W} ${H}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
      ${hasTol ? `<rect x="${toX(lsl).toFixed(1)}" y="${pt}" width="${Math.max(1, toX(usl) - toX(lsl)).toFixed(1)}" height="${ph}" fill="#ecfdf5" opacity="0.78"/>` : ""}
      <line x1="${pl}" y1="${pt}" x2="${pl}" y2="${H - pb}" stroke="#94a3b8" stroke-width="1.1"/>
      <line x1="${pl}" y1="${H - pb}" x2="${W - pr}" y2="${H - pb}" stroke="#94a3b8" stroke-width="1.1"/>
      ${bars}
      ${bellPath}
      ${hasTol ? `
        <line x1="${toX(lsl).toFixed(1)}" y1="${pt}" x2="${toX(lsl).toFixed(1)}" y2="${H - pb}" stroke="#dc2626" stroke-width="1.3" stroke-dasharray="4,3"/>
        <line x1="${toX(usl).toFixed(1)}" y1="${pt}" x2="${toX(usl).toFixed(1)}" y2="${H - pb}" stroke="#dc2626" stroke-width="1.3" stroke-dasharray="4,3"/>
        <text x="${toX(lsl).toFixed(1)}" y="${H - 6}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#dc2626" font-family="Consolas,monospace">LSL</text>
        <text x="${toX(usl).toFixed(1)}" y="${H - 6}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#dc2626" font-family="Consolas,monospace">USL</text>
      ` : ""}
      ${cap.mean != null ? `<line x1="${toX(cap.mean).toFixed(1)}" y1="${pt}" x2="${toX(cap.mean).toFixed(1)}" y2="${H - pb}" stroke="#0284c7" stroke-width="1.2" stroke-dasharray="3,2"/>
        <text x="${toX(cap.mean).toFixed(1)}" y="${H - 6}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#0284c7" font-family="Consolas,monospace">μ</text>` : ""}
      <text x="${pl}" y="13" font-size="10.5" font-weight="800" fill="#1e293b">分布直方图 + 正态拟合</text>
      <text x="${pl - 5}" y="${pt + 9}" text-anchor="end" font-size="9.5" fill="#64748b" font-family="Consolas,monospace">${maxCnt}</text>
      <text x="${pl - 5}" y="${H - pb}" text-anchor="end" font-size="9.5" fill="#64748b" font-family="Consolas,monospace">0</text>
    </svg>`;
  }

  async function buildPrintablePdfHtmlAsync() {
    const customer = cs.meta.customer || "客户";
    const sample = cs.meta.sample || "精密待测零件";
    const modelKey = resolveModelKey(cs.meta.model);
    const modelInfo = MODELS_DB[modelKey];
    const isEc = modelInfo.series === "ec";
    const engineer = cs.meta.engineer || "应用工程师";
    const dateStr = cs.meta.date || new Date().toISOString().slice(0, 10);
    const cycle = cs.meta.cycle || "≤ 2.5 s / 件";
    const fixture = cs.meta.fixture || "免定制工装，直接平放载物玻璃";
    const uiStyle = (cs.meta.uiStyle === "industrial" || cs.meta.uiStyle === "glass") ? cs.meta.uiStyle : "minimal";
    const isInd = uiStyle === "industrial";

    const bpSrc = await toDataUrl(cs.left.src);
    const bpImg = await loadHtmlImageAsync(bpSrc);
    const bpBase = bpImg ? createRotatedBaseForPdf(bpImg, { rot: cs.left.rot || 0, flipX: !!cs.left.flipX, bg: "#ffffff", maxSide: 1500 }) : null;
    const heroPosterSrc = await loadModelAssetDataUrlAsync(modelInfo.img || "scc100-hero.webp");

    // 整理全部测量面与编号后的检测项，并将每个面的图纸、实测图及逐项局部放大图静态烘焙
    const pdfItems = [];
    const facePages = [];
    const faceThumbMap = {};
    let gIdx = 0;

    for (let vi = 0; vi < cs.views.length; vi++) {
      const v = cs.views[vi];
      const shotRaw = await toDataUrl(v.right?.src || (v.shots?.[0]?.src || ""));
      const shotImg = await loadHtmlImageAsync(shotRaw);
      const rightBase = shotImg
        ? createRotatedBaseForPdf(shotImg, { rot: v.right?.rot || 0, flipX: !!v.right?.flipX, jx: v.jx || null, bg: "#0f172a", maxSide: 1500 })
        : null;

      // 多图场景按 shotId 缓存各实测图基底，确保绑定在非首图的测点同样精准放大
      const shotBaseMap = {};
      if (rightBase) shotBaseMap[v.activeShotId || ""] = rightBase;
      const getShotBaseFor = async (shotId) => {
        if (!shotId || shotBaseMap[shotId]) return shotBaseMap[shotId] || rightBase;
        const hit = (v.shots || []).find(s => s.id === shotId);
        if (!hit || !hit.src) return rightBase;
        const durl = await toDataUrl(hit.src);
        const im = await loadHtmlImageAsync(durl);
        const b = im ? createRotatedBaseForPdf(im, { rot: v.right?.rot || 0, flipX: !!v.right?.flipX, jx: v.jx || null, bg: "#0f172a", maxSide: 1500 }) : null;
        shotBaseMap[shotId] = b || rightBase;
        return shotBaseMap[shotId];
      };

      const faceItems = [];
      for (const it of v.items) {
        gIdx++;
        const rec = {
          index: gIdx, viewId: v.id, viewName: v.name,
          shotId: it.shotId || "",
          name: it.name, unit: it.unit || detectUnit(it.name),
          nom: it.nom, up: it.up, low: it.low, actual: it.actual, mean: it.mean,
          min: it.min, max: it.max, range: it.range, sigma6: it.sigma6,
          tolUsagePct: it.tolUsagePct, outOfTolCount: it.outOfTolCount || 0,
          trials: it.trials || [], status: it.status || "PENDING", note: it.note || "",
          tolSource: it.tolSource || "table", tolWarning: it.tolWarning || "",
          leftPin: it.leftPin || null, rightPin: it.rightPin || null,
          jxId: it.jxId || null
        };
        rec.cap = computeItemCapability(rec);
        rec.autoDesc = buildItemAutoDescription(rec);
        const itemShotBase = await getShotBaseFor(rec.shotId);
        const dualCrop = !!(bpBase && rec.leftPin && itemShotBase && rec.rightPin);
        rec.cropLeft = (bpBase && rec.leftPin)
          ? bakeItemLocationCropForPdf({ baseObj: bpBase, pin: rec.leftPin, index: rec.index, status: rec.status, outW: dualCrop ? 440 : 700, outH: 290, bg: "#ffffff" })
          : "";
        rec.cropRight = (itemShotBase && rec.rightPin)
          ? bakeItemLocationCropForPdf({ baseObj: itemShotBase, pin: rec.rightPin, index: rec.index, status: rec.status, outW: dualCrop ? 440 : 700, outH: 290, bg: "#0f172a" })
          : "";
        pdfItems.push(rec);
        faceItems.push(rec);
      }

      const leftPins = faceItems.filter(x => x.leftPin).map(x => ({ index: x.index, status: x.status, pin: x.leftPin }));
      const rightPins = faceItems.filter(x => x.rightPin).map(x => ({ index: x.index, status: x.status, pin: x.rightPin }));

      const bakedLeft = bpBase
        ? await bakeAnnotatedImageForPdf({ baseObj: bpBase, pins: leftPins, bg: "#ffffff" })
        : "";
      const realCamShotPdf = v.jx?.isStageCoords
        ? (v.shots || []).find(s => s.src && !/^二次元全视野矢量图_/.test(s.name || ""))
        : null;
      const realCamPdfUrl = realCamShotPdf ? await toDataUrl(realCamShotPdf.src) : "";
      const bakedRight = rightBase
        ? await bakeAnnotatedImageForPdf({ baseObj: rightBase, pins: rightPins, jx: v.jx || null, bg: "#0f172a", autoCropSmall: true, insetShotSrc: realCamPdfUrl, insetLabel: "二次元镜头实拍" })
        : "";
      faceThumbMap[v.id] = bakedRight || bakedLeft || "";

      facePages.push({
        id: v.id, idx: vi + 1, total: cs.views.length, name: v.name,
        shotName: v.right?.name || (v.shots?.[0]?.name || ""),
        bpName: cs.left?.name || "客户图纸",
        bakedLeft, bakedRight, items: faceItems, maxTrials: v.maxTrials || 0,
        jxCount: v.jx?.elements?.length || 0
      });
    }

    const overall = buildOverallReportNarrative({
      items: pdfItems, views: facePages, modelInfo, cycle, fixture, customer, sample
    });
    const {
      totalItems, okCount, ngCount, riskCount, unmeasItems, warnCount,
      maxTrials, rangeTxt, passRate, verdictCls, verdictTitle
    } = overall;

    // 挑选重点 SPC 趋势 + 直方图双图项（每页 2 项全景大卡，优先 NG / RISK / Cpk<1.33，最多 8 项）
    const spcCandidates = pdfItems
      .filter(it => (it.trials || []).length >= 2)
      .sort((a, b) => {
        const rank = s => s === "NG" ? 0 : (s === "RISK" ? 1 : 2);
        if (rank(a.status) !== rank(b.status)) return rank(a.status) - rank(b.status);
        if (!isEc) {
          const ca = a.cap?.cpk ?? 99, cb = b.cap?.cpk ?? 99;
          if (Math.abs(ca - cb) > 1e-4) return ca - cb;
        }
        return (b.tolUsagePct || 0) - (a.tolUsagePct || 0);
      });
    const highlightSpc = spcCandidates.filter(it => it.status === "NG" || it.status === "RISK" || it.outOfTolCount > 0 || (!isEc && it.cap?.cpk != null && it.cap.cpk < 1.33));
    const spcToShow = (highlightSpc.length ? highlightSpc : spcCandidates).slice(0, 8);
    const spcChunks = [];
    for (let i = 0; i < spcToShow.length; i += 2) spcChunks.push(spcToShow.slice(i, i + 2));

    // 显式宽松分页全项成绩总表（首页 9 行，续页 11 行），更大字号、更清晰易读
    const tblChunks = [];
    if (!pdfItems.length) {
      tblChunks.push([]);
    } else {
      tblChunks.push(pdfItems.slice(0, 9));
      for (let i = 9; i < pdfItems.length; i += 11) tblChunks.push(pdfItems.slice(i, i + 11));
    }

    // 逐项测点定位放大卡：每页 2 项全景横卡（图纸+实景大图面积近翻倍，右侧核心大字聚焦）
    const itemChunks = [];
    for (let i = 0; i < pdfItems.length; i += 2) itemChunks.push(pdfItems.slice(i, i + 2));

    // 精确预计算每一章节编号、页码与总页数（第 1 页正式封面 + 第 2 页目录总览 + 各业务章节）
    let secSeq = 2;
    const itemSecNum = itemChunks.length ? String(++secSeq).padStart(2, "0") : "";
    const spcSecNum = spcChunks.length ? String(++secSeq).padStart(2, "0") : "";
    const prodSecNum = String(++secSeq).padStart(2, "0");
    const maintSecNum = String(++secSeq).padStart(2, "0");

    const pFaceStart = 3;
    const pFaceEnd = pFaceStart + facePages.length - 1;
    const pTblStart = pFaceEnd + 1;
    const pTblEnd = pTblStart + tblChunks.length - 1;
    const pItemStart = pTblEnd + 1;
    const pItemEnd = itemChunks.length ? (pItemStart + itemChunks.length - 1) : pTblEnd;
    const pSpcStart = pItemEnd + 1;
    const pSpcEnd = spcChunks.length ? (pSpcStart + spcChunks.length - 1) : pItemEnd;
    const pProdPage = pSpcEnd + 1;
    const pMaintPage = pProdPage + 1;
    const totalPdfPages = pMaintPage;
    const fmtPgRange = (a, b) => a === b ? `P.${String(a).padStart(2, "0")}` : `P.${String(a).padStart(2, "0")}–${String(b).padStart(2, "0")}`;
    const reportDocNo = `WTX-RPT-${dateStr.replace(/-/g, "")}-${(cs.meta.batchCode || String(totalItems).padStart(2, "0") + "01").replace(/[^0-9A-Za-z]/g, "").slice(-6).toUpperCase()}`;

    const accent = isInd ? "#1e3a5f" : "#1d4ed8";
    const accent2 = isInd ? "#0f172a" : "#0284c7";
    const accentSoft = isInd ? "#f1f5f9" : "#eff6ff";

    const pageHeader = (secNum, secTitle, rightTag) => `
      <header class="pdf-hdr">
        <div class="pdf-hdr-l">
          <span class="pdf-sec-pill">${secNum}</span>
          <div class="pdf-hdr-titles">
            <strong>${esc(secTitle)}</strong>
            <span>${esc(customer)} · ${esc(sample)}</span>
          </div>
        </div>
        <div class="pdf-hdr-r">
          <span class="mono">${esc(reportDocNo)}</span>
          <span>${esc(rightTag)}</span>
          <span class="mono">${esc(dateStr)}</span>
        </div>
      </header>`;

    const pageFooter = (secHint, pageNum) => `
      <footer class="pdf-ftr">
        <span>WTX METROLOGY 检验成绩书 · ${esc(modelKey)} · <span class="mono">${esc(reportDocNo)}</span></span>
        <span>${esc(secHint)}</span>
        <span class="mono ftr-pg">第 ${pageNum} 页 / 共 ${totalPdfPages} 页</span>
      </footer>`;

    const badgeOf = (st) => {
      const m = STATUS_META[st] || { label: st, cls: "badge-blue" };
      const c = st === "OK" ? "ok" : (st === "NG" ? "ng" : (st === "RISK" ? "warn" : "muted"));
      return `<span class="pdf-badge ${c}">${esc(m.label)}</span>`;
    };
    const cpkPillOf = (cap) => {
      if (!cap || cap.cpk == null) return `<span class="pdf-muted">—</span>`;
      return `<span class="cpk-pill ${cap.grade.cls}"><b>${esc(cap.cpkStr)}</b><i>${esc(cap.grade.label)}</i></span>`;
    };

    // 第 1 页：正式报告封面页（尊享工程档案封面：左侧书脊色带 + 标题与判定印章 + 受控档案信息表 + 右侧实机展示台）
    const sealTxt = ngCount > 0 ? { en: "FAIL / NG", cn: "存在超差项", cls: "is-ng" }
      : (warnCount > 0 ? { en: "CONDITIONAL", cn: "主体合格·需关注", cls: "is-warn" }
      : { en: "PASSED", cn: "全项检验合格", cls: "is-ok" });
    const passColor = ngCount > 0 ? "#dc2626" : (warnCount > 0 ? "#b45309" : "#059669");

    const coverPageHtml = `
      <section class="pdf-page pdf-cover">
        <div class="cov-spine"></div>
        <div class="cov-top-bar">
          <div class="cov-brand"><strong>WTX</strong><span>METROLOGY · 精密光学检验成绩书 INSPECTION CERTIFICATE</span></div>
          <div class="cov-top-meta mono">NO. ${esc(reportDocNo)}</div>
        </div>

        <div class="cov-main">
          <div class="cov-editorial">
            <div class="cov-ed-top">
              <span class="cov-kicker">FIRST ARTICLE &amp; REPEATABILITY INSPECTION REPORT</span>
              <div class="cov-doc-type">精密光学全尺寸检验成绩书</div>
              <h1>${esc(customer)}</h1>
              <div class="cov-sample">待测样品：<strong>${esc(sample)}</strong>${cs.meta.batchCode ? ` <span class="cov-lot mono">LOT ${esc(cs.meta.batchCode)}</span>` : ""}</div>
            </div>

            <div class="cov-verdict-row">
              <div class="cov-seal ${sealTxt.cls}">
                <b>${sealTxt.en}</b>
                <span>${sealTxt.cn}</span>
              </div>
              <div class="cov-quick-pills">
                <div class="cqp"><span>一次合格率</span><strong class="mono" style="color:${passColor};">${passRate}%</strong></div>
                <div class="cqp"><span>${isEc ? "最严公差占用" : "最低 Cpk"}</span><strong class="mono" style="color:${isEc ? (overall.tightestTone === "ng" ? "#dc2626" : (overall.tightestTone === "warn" ? "#b45309" : "#059669")) : (overall.minCpkEntry ? overall.minCpkEntry.cap.grade.color : "#0f172a")};">${isEc ? (overall.tightestTolPct != null ? `${overall.tightestTolPct}%` : "—") : (overall.minCpkEntry ? esc(overall.minCpkEntry.cap.cpkStr) : "—")}</strong></div>
                <div class="cqp"><span>实测覆盖</span><strong class="mono">${overall.faceSummaries.length}面${maxTrials >= 2 ? `×${maxTrials}次` : ""}</strong></div>
              </div>
            </div>

            <div class="cov-doc-grid">
              <div><span>报告编号</span><strong class="mono">${esc(reportDocNo)}</strong></div>
              <div><span>报告日期</span><strong class="mono">${esc(dateStr)}</strong></div>
              <div><span>推荐机型</span><strong class="mono">${esc(modelInfo.code)}</strong></div>
              <div><span>示值精度</span><strong class="mono">${esc(modelInfo.accShort)}</strong></div>
              <div><span>评估节拍</span><strong class="mono">${esc(cycle)}</strong></div>
              <div><span>计量环境</span><strong class="mono">20℃±2℃ · 45–65%RH</strong></div>
              <div><span>装夹方案</span><strong>${esc(fixture)}</strong></div>
              <div><span>应用工程师</span><strong>${esc(engineer)}</strong></div>
            </div>
          </div>

          <aside class="cov-stage">
            <div class="cov-stage-corner tl"></div>
            <div class="cov-stage-corner tr"></div>
            <div class="cov-stage-corner bl"></div>
            <div class="cov-stage-corner br"></div>
            <div class="cov-stage-art">
              ${heroPosterSrc ? `<img class="${modelInfo.img === "spt-machine.webp" ? "is-card" : ""}" src="${heroPosterSrc}" alt="${esc(modelInfo.title)}"/>` : ""}
            </div>
            <div class="cov-stage-cap">
              <span class="cov-mach-tag">推荐检测设备 · ${esc(modelInfo.series.toUpperCase())}</span>
              <strong>${esc(modelInfo.code)}</strong>
              <span>${esc(modelInfo.short)} · ${esc(modelInfo.rangeShort)}</span>
            </div>
          </aside>
        </div>

        <footer class="pdf-ftr cov-ftr">
          <span>CONFIDENTIAL · 仅供客户质量验收与技术评估使用</span>
          <span>WTX METROLOGY 光学计量应用中心</span>
          <span class="mono ftr-pg">第 1 页 / 共 ${totalPdfPages} 页</span>
        </footer>
      </section>`;

    // 第 2 页：正式报告目录（点线引导目录样式）+ 执行摘要总览页
    const coverFaceRows = overall.faceSummaries.map(f => `
      <tr>
        <td><strong>${esc(f.name)}</strong></td>
        <td class="mono"><b style="color:#059669;">${f.ok}</b> / ${f.total} 项</td>
        <td class="mono" style="color:${(f.ng + f.risk) ? "#b45309" : "#94a3b8"};font-weight:${(f.ng + f.risk) ? "800" : "500"};">${f.ng ? `${f.ng} 超差` : ""}${f.ng && f.risk ? " · " : ""}${f.risk ? `${f.risk} 关注` : (!f.ng ? "无异常" : "")}</td>
        <td class="mono" style="font-weight:800;color:${isEc ? "#0f172a" : (f.minCpk != null && f.minCpk < 1 ? "#dc2626" : (f.minCpk != null && f.minCpk < 1.33 ? "#b45309" : "#047857"))};">${isEc ? (f.maxTolPct != null ? `${f.maxTolPct}%` : "—") : (f.minCpk != null ? (f.minCpk > 9.99 ? ">9.99" : f.minCpk.toFixed(2)) : "—")}</td>
      </tr>`).join("");

    const cpkBarHtml = (!isEc && overall.cpkCounts.total > 0) ? `
      <div class="cov-cpk-bar">
        <span class="ccb-lbl">Cpk</span>
        <span class="ccb-chip ok"><b>${overall.cpkCounts.aPlus}</b> 卓越</span>
        <span class="ccb-chip ok2"><b>${overall.cpkCounts.a}</b> 充足</span>
        <span class="ccb-chip warn"><b>${overall.cpkCounts.b}</b> 临界</span>
        <span class="ccb-chip ng"><b>${overall.cpkCounts.c}</b> 不足</span>
      </div>` : "";

    const covBullet1 = overall.attentionItems.length
      ? `<b>重点关注（${overall.attentionItems.length} 项）：</b>${overall.attentionItems.slice(0, 4).map(i => `#${i.index} ${esc(i.name)}`).join("、")}${overall.attentionItems.length > 4 ? " 等" : ""}，详见成绩总表（${fmtPgRange(pTblStart, pTblEnd)}）${spcChunks.length ? `与 SPC 双图（${fmtPgRange(pSpcStart, pSpcEnd)}）` : ""}。`
      : `<b>全项稳定达标：</b>全部 ${okCount} 项尺寸居中落于公差带内，${isEc ? "误差满足图纸公差要求" : "过程能力优良"}，满足产线全检交付要求。`;
    const covBullet2 = `<b>落地配置建议：</b>推荐 ${esc(modelInfo.code)}（${esc(modelInfo.short)}），评估节拍 ${esc(cycle)}；${esc(fixture)}。`;

    const faceNamesBrief = facePages.map(f => f.name).join("、") || "正面";
    const tocItems = [
      {
        num: "01",
        title: "图纸与实测全景对照",
        desc: `${faceNamesBrief}共 ${facePages.length} 个测量面 · 工程图纸与实测双图定位标点`,
        pg: fmtPgRange(pFaceStart, pFaceEnd)
      },
      {
        num: "02",
        title: isEc ? "全项检验成绩总表与公差判定" : "全项检验成绩总表与制程能力",
        desc: isEc ? `${totalItems} 项尺寸实测值、标称偏差、公差占比与 OK/NG 判定` : `${totalItems} 项尺寸均值、极差 R、6σ、Cp/Cpk 与中零式双向偏差条`,
        pg: fmtPgRange(pTblStart, pTblEnd)
      }
    ];
    if (itemChunks.length) {
      tocItems.push({
        num: itemSecNum,
        title: "逐项测点定位放大卡",
        desc: `每页 2 项局部高清放大、方位缩略小地图与单尺寸判定结论`,
        pg: fmtPgRange(pItemStart, pItemEnd)
      });
    }
    if (spcChunks.length) {
      tocItems.push({
        num: spcSecNum,
        title: `${highlightSpc.length ? "重点项" : "关键项"} SPC 趋势与频数直方图`,
        desc: `精选 ${spcToShow.length} 项 · ${maxTrials} 次时序漂移趋势 + 正态分布拟合曲线`,
        pg: fmtPgRange(pSpcStart, pSpcEnd)
      });
    }
    tocItems.push(
      {
        num: prodSecNum,
        title: "推荐检测机型与方案介绍",
        desc: `${modelInfo.code} 光学规格参数、落地节拍结论与同系列选型`,
        pg: fmtPgRange(pProdPage, pProdPage)
      },
      {
        num: maintSecNum,
        title: "现场边界、维护规范与三级签核",
        desc: `多面装夹要求、日常光学保养、计量周期校准与质量签章栏`,
        pg: fmtPgRange(pMaintPage, pMaintPage)
      }
    );

    const tocSummaryPageHtml = `
      <section class="pdf-page pdf-toc-page">
        ${pageHeader("00", "报告目录与检测总览", "CONTENTS & EXECUTIVE SUMMARY")}
        <div class="toc-split">
          <div class="toc-panel">
            <div class="toc-hd">
              <div>
                <div class="toc-en">CONTENTS</div>
                <div class="toc-cn">报告目录</div>
              </div>
              <span class="toc-count mono">共 ${tocItems.length} 章 · ${totalPdfPages} 页</span>
            </div>
            <div class="toc-list">
              ${tocItems.map(t => `
                <div class="toc-row">
                  <span class="toc-num">${t.num}</span>
                  <div class="toc-body">
                    <div class="toc-line">
                      <strong>${esc(t.title)}</strong>
                      <span class="toc-dots"></span>
                      <b class="toc-pg-num mono">${t.pg}</b>
                    </div>
                    <div class="toc-desc">${esc(t.desc)}</div>
                  </div>
                </div>`).join("")}
            </div>
          </div>

          <aside class="sum-panel">
            <div class="sum-hd">EXECUTIVE SUMMARY · 核心检测总览</div>
            <div class="sum-kpi-grid">
              <div class="cov-kpi-hero">
                <span>一次合格率</span>
                <strong class="mono" style="color:${passColor};">${passRate}%</strong>
                <small>${okCount} / ${totalItems} 项合格${warnCount ? ` · ${warnCount} 关注` : ""}</small>
              </div>
              <div class="cov-kpi-hero">
                <span>${isEc ? "最严公差占用" : "最低过程能力 Cpk"}</span>
                <strong class="mono" style="color:${isEc ? (overall.tightestTone === "ng" ? "#dc2626" : (overall.tightestTone === "warn" ? "#b45309" : "#059669")) : (overall.minCpkEntry ? overall.minCpkEntry.cap.grade.color : "#0f172a")};">${isEc ? (overall.tightestTolPct != null ? `${overall.tightestTolPct}%` : "—") : (overall.minCpkEntry ? esc(overall.minCpkEntry.cap.cpkStr) : "—")}</strong>
                <small>${isEc ? (overall.tightestTolItem ? `#${overall.tightestTolItem.index} ${esc(overall.tightestTolItem.name)} · 按公差判定` : "按客户公差判定") : (overall.minCpkEntry ? `#${overall.minCpkEntry.it.index} ${esc(overall.minCpkEntry.cap.grade.label)} · ${overall.cpkCounts.aPlus + overall.cpkCounts.a}/${overall.cpkCounts.total} 充足` : "单次实测")}</small>
              </div>
              <div class="cov-kpi-hero is-wide">
                <div>
                  <span>重复性极差 R 分布</span>
                  <strong class="mono is-rng">${esc(rangeTxt)}</strong>
                </div>
                <small class="mono">${overall.faceSummaries.length} 个测量面${maxTrials >= 2 ? ` × ${maxTrials} 次` : " · 单次"}</small>
              </div>
            </div>

            ${cpkBarHtml}

            <div class="cov-summary-clean ${verdictCls}">
              <div class="cov-box-hd">核心检测结论</div>
              <ul>
                <li>${covBullet1}</li>
                <li>${covBullet2}</li>
              </ul>
            </div>

            ${overall.faceSummaries.length >= 2 ? `<div class="cov-face-wrap">
              <div class="cov-box-hd">分面实测概览</div>
              <table class="cov-face-tbl">
                <thead><tr><th>测量面</th><th>合格 / 总项</th><th>关注 / 超差</th><th>${isEc ? "最严公差占用" : "最低 Cpk"}</th></tr></thead>
                <tbody>${coverFaceRows}</tbody>
              </table>
            </div>` : ""}
          </aside>
        </div>
        ${pageFooter("第 00 节 · 报告目录与执行摘要", 2)}
      </section>`;

    // 第 1 节：每个测量面独立占 1 页 A4 横版（双图对照 / 单图全景 + 清爽编号速查条）
    const facePagesHtml = facePages.map((fp, fi) => {
      const hasBoth = !!(fp.bakedLeft && fp.bakedRight);
      const imgArea = hasBoth
        ? `<div class="pdf-dual">
            <div class="pdf-img-card">
              <div class="pdf-img-cap"><span>📐 客户工程图纸（已烘焙定位标点）</span><span class="mono">${esc(fp.bpName)}</span></div>
              <div class="pdf-img-box light"><img src="${fp.bakedLeft}" alt="客户图纸"/></div>
            </div>
            <div class="pdf-img-card">
              <div class="pdf-img-cap"><span>📷 ${esc(fp.name)}实测截图${fp.jxCount ? ` · 含 .jx ${fp.jxCount} 矢量层` : ""}</span><span class="mono">${esc(fp.shotName)}</span></div>
              <div class="pdf-img-box dark"><img src="${fp.bakedRight}" alt="实测截图"/></div>
            </div>
          </div>`
        : `<div class="pdf-single">
            <div class="pdf-img-card">
              <div class="pdf-img-cap"><span>${fp.bakedRight ? `📷 ${esc(fp.name)}实测截图（已烘焙测量编号）` : "📐 客户工程图纸"}</span><span class="mono">${esc(fp.bakedRight ? fp.shotName : fp.bpName)}</span></div>
              <div class="pdf-img-box ${fp.bakedRight ? "dark" : "light"}">
                ${(fp.bakedRight || fp.bakedLeft) ? `<img src="${fp.bakedRight || fp.bakedLeft}" alt="检测图像"/>` : `<div class="pdf-img-empty">本测量面尚未导入截图或图纸</div>`}
              </div>
            </div>
          </div>`;

      const legendHtml = fp.items.length
        ? `<div class="pdf-legend">
            ${fp.items.slice(0, 15).map(it => {
              const col = (STATUS_META[it.status] || {}).color || "#2563eb";
              const valStr = it.actual != null ? `${Number(it.actual).toFixed(3)} ${it.unit}` : "待测";
              return `<div class="pdf-leg-chip">
                <i style="background:${col}">${it.index}</i>
                <span class="leg-name">${esc(it.name)}</span>
                <b class="mono">${esc(valStr)}</b>
              </div>`;
            }).join("")}
            ${fp.items.length > 15 ? `<div class="pdf-leg-more">其余 ${fp.items.length - 15} 项见第 02 节检验成绩总表</div>` : ""}
          </div>`
        : "";

      return `
        <section class="pdf-page">
          ${pageHeader("01", `图纸与实测全景对照 · ${fp.name}（${fp.idx}/${fp.total}）`, `共 ${fp.items.length} 项${fp.maxTrials >= 2 ? ` · ${fp.maxTrials}次重复` : ""}`)}
          <div class="pdf-face-body">
            ${imgArea}
            ${legendHtml}
          </div>
          ${pageFooter(`第 01 节 · 图纸实测对照（${fp.name}）`, pFaceStart + fi)}
        </section>`;
    }).join("");

    // 第 2 节：对标基恩士 / 蔡司 8 列精密检验成绩总表（疏朗字号 + 异常项一眼跳出）
    const renderTblRow = (it) => {
      const unit = it.unit || "mm";
      const cap = it.cap || computeItemCapability(it);
      const nomStr = it.nom != null ? `${Number(it.nom).toFixed(3)}` : "—";
      const tolStr = (it.up != null && it.low != null) ? `+${Number(it.up).toFixed(3)} / ${Number(it.low).toFixed(3)}` : "—";
      const actStr = cap.mean != null ? `${cap.mean.toFixed(4)}` : "—";
      const devStr = cap.dev != null ? `${cap.dev >= 0 ? "+" : ""}${cap.dev.toFixed(4)}` : "—";
      const rngStr = cap.range != null ? cap.range.toFixed(4) : "—";
      const s6Str = cap.sigma6 != null ? cap.sigma6.toFixed(4) : "—";
      const rowCls = it.status === "NG" ? "row-ng" : (it.status === "RISK" ? "row-warn" : "");
      const autoInfo = it.autoDesc || buildItemAutoDescription(it);
      // OK 行保持清爽不重复印 Cpk 文字；仅异常/风险/不可测行展示高亮短评，让视觉重点瞬间跳出
      const resSubHtml = it.status === "OK"
        ? (autoInfo.manualNote ? `<div class="td-note">${esc(autoInfo.manualNote)}</div>` : "")
        : `<div class="td-note is-hl">${esc(autoInfo.manualNote || autoInfo.shortDesc)}</div>`;
      return `<tr class="${rowCls}">
        <td><div class="td-feat"><span class="td-num">#${it.index}</span><div><strong>${esc(it.name)}</strong><div class="td-sub">${esc(it.viewName)} · ${esc(autoInfo.locShort)}${it.outOfTolCount ? ` · <span class="txt-ng">${it.outOfTolCount}次超差</span>` : ""}</div></div></div></td>
        <td class="mono"><div>${nomStr} <small>${esc(unit)}</small></div><div class="td-sub">${tolStr}</div></td>
        <td class="mono"><div class="td-act ${it.status === "NG" ? "txt-ng" : ""}">${actStr}</div><div class="td-sub">偏 ${devStr}</div></td>
        <td class="mono td-mm"><div>${cap.min != null && cap.n >= 2 ? cap.min.toFixed(4) : "—"}</div><div class="td-sub">${cap.max != null && cap.n >= 2 ? cap.max.toFixed(4) : "单次"}</div></td>
        <td class="mono"><div>R ${rngStr}</div><div class="td-sub">6σ ${s6Str}</div></td>
        <td class="mono td-cpk">${isEc ? `<div>${esc(devStr)}</div><div class="td-sub">${it.tolUsagePct != null ? `${Math.round(it.tolUsagePct)}%` : "—"}</div>` : `<div>Cp ${esc(cap.cpStr)}</div><div>${cpkPillOf(cap)}</div>`}</td>
        <td class="td-gauge">${buildPdfBulletSvg(it, 122, 24)}</td>
        <td class="td-res">${badgeOf(it.status)}${resSubHtml}</td>
      </tr>`;
    };

    const dataPagesHtml = tblChunks.map((chunk, ti) => {
      const isFirst = ti === 0;
      const rowsHtml = chunk.map(renderTblRow).join("");
      const focusTags = overall.attentionItems.length
        ? `关注项：${overall.attentionItems.slice(0, 5).map(i => `#${i.index} ${i.name}`).join("、")}${overall.attentionItems.length > 5 ? " 等" : ""}`
        : `全部 ${okCount} 项稳定居中，无超差/边界风险项`;
      const verdictStrip = isFirst ? `
        <div class="pdf-verdict-slim ${verdictCls}">
          <div class="pvs-l">
            <span class="pv-dot"></span>
            <strong>${esc(verdictTitle)}</strong>
            <span class="pvs-sep">|</span>
            <span class="pvs-sub">${esc(focusTags)}</span>
          </div>
          <div class="pvs-r mono">
            <span>极差 R <b>${esc(rangeTxt)}</b></span>
            ${isEc ? `<span>最严公差 <b>${overall.tightestTolPct != null ? `${overall.tightestTolPct}%` : "—"}</b></span>` : `<span>最低 Cpk <b style="color:${overall.minCpkEntry ? overall.minCpkEntry.cap.grade.color : "#0f172a"};">${overall.minCpkEntry ? esc(overall.minCpkEntry.cap.cpkStr) : "—"}</b></span>`}
          </div>
        </div>` : "";
      return `
        <section class="pdf-page">
          <div class="pdf-flow-main">
            ${pageHeader("02", `${isEc ? "全项检验成绩总表与公差判定" : "全项检验成绩总表与制程能力评估"}${tblChunks.length > 1 ? `（第 ${ti + 1}/${tblChunks.length} 页）` : ""}`, `${totalItems} 项 · ${maxTrials >= 2 ? `${maxTrials} 次重复统计` : "单次实测"}`)}
            ${verdictStrip}
            <table class="pdf-tbl">
              <thead>
                <tr>
                  <th style="width:19.5%;">序号 / 特征与定位</th>
                  <th style="width:12%;">标称 / 公差</th>
                  <th style="width:11%;">均值 / 偏差</th>
                  <th style="width:9.5%;">极小 / 极大</th>
                  <th style="width:10.5%;">极差 R / 6σ</th>
                  <th style="width:10%;">${isEc ? "偏差 / 占比" : "Cp / Cpk"}</th>
                  <th style="width:14%;">偏差条 (-100% 0 +100%)</th>
                  <th style="width:13.5%;">判定与关注</th>
                </tr>
              </thead>
              <tbody>
                ${rowsHtml || `<tr><td colspan="8" style="text-align:center;padding:24px;color:#64748b;">暂无实测数据表</td></tr>`}
              </tbody>
            </table>
          </div>
          ${pageFooter(`第 02 节 · 全项检验成绩总表（逐项放大见 ${itemChunks.length ? fmtPgRange(pItemStart, pItemEnd) : "后页"}）`, pTblStart + ti)}
        </section>`;
    }).join("");

    // 第 3 节：逐项测点定位放大（每页 2 项全景横卡：大图加倍清晰 + 右侧大字聚焦 + 1 句行动结论）
    const itemDetailPagesHtml = itemChunks.map((chunk, pi) => {
      const startIdx = chunk[0].index, endIdx = chunk[chunk.length - 1].index;
      const cardsHtml = chunk.map(it => {
        const unit = it.unit || "mm";
        const cap = it.cap || computeItemCapability(it);
        const auto = it.autoDesc || buildItemAutoDescription(it);
        const stCls = it.status === "NG" ? "is-ng" : (it.status === "RISK" ? "is-warn" : (it.status === "OK" ? "is-ok" : "is-muted"));
        const nomStr = it.nom != null ? `${Number(it.nom).toFixed(3)} ${unit}` : "—";
        const tolStr = (it.up != null && it.low != null) ? `+${Number(it.up).toFixed(3)} / ${Number(it.low).toFixed(3)}` : "—";
        const actNumStr = cap.mean != null ? cap.mean.toFixed(4) : "—";
        const rngStr = cap.range != null ? cap.range.toFixed(4) : "单次";
        const valColor = it.status === "NG" ? "#dc2626" : (it.status === "RISK" ? "#b45309" : "#0f172a");
        const actIcon = it.status === "OK" ? "✓ " : "⚠ ";

        let visHtml = "";
        if (it.cropLeft && it.cropRight) {
          visHtml = `<div class="pic-vis dual">
            <div class="pic-crop light"><span class="pic-ctag">📐 图纸定位</span><img src="${it.cropLeft}" alt="图纸定位"/></div>
            <div class="pic-crop dark"><span class="pic-ctag">📷 ${esc(it.viewName)}实景</span><img src="${it.cropRight}" alt="实景测点"/></div>
          </div>`;
        } else if (it.cropRight || it.cropLeft) {
          const isR = !!it.cropRight;
          visHtml = `<div class="pic-vis single">
            <div class="pic-crop ${isR ? "dark" : "light"}"><span class="pic-ctag">${isR ? `📷 ${esc(it.viewName)}实景局部放大` : "📐 图纸局部放大"}</span><img src="${isR ? it.cropRight : it.cropLeft}" alt="测点定位"/></div>
          </div>`;
        } else {
          const fbThumb = faceThumbMap[it.viewId] || "";
          visHtml = `<div class="pic-vis single">
            <div class="pic-crop light pic-unpinned">
              <span class="pic-ctag">📍 ${esc(it.viewName)}全景（未单独标点）</span>
              ${fbThumb ? `<img src="${fbThumb}" alt="测量面全景"/>` : `<div class="pic-noimg">未导入对应测量面图片</div>`}
            </div>
          </div>`;
        }

        return `<article class="pdf-item-row ${stCls}">
          <div class="pir-vis">${visHtml}</div>
          <div class="pir-side">
            <div class="pir-top">
              <div class="pir-title-row">
                <span class="td-num">#${it.index}</span>
                <strong>${esc(it.name)}</strong>
                ${badgeOf(it.status)}
              </div>
              <span class="pir-loc">${esc(auto.locLabel)}</span>
            </div>

            <div class="pir-hero">
              <span class="pir-lbl">实测均值${cap.n >= 2 ? `（${cap.n}次）` : ""}</span>
              <div class="pir-val mono" style="color:${valColor};">${esc(actNumStr)} <small>${esc(unit)}</small></div>
              <div class="pir-nom mono">标称 ${esc(nomStr)} · 公差 ${esc(tolStr)}</div>
            </div>

            <div class="pir-gauge-box">
              <div class="pir-g-hd"><span>公差偏差条</span><b class="mono">${esc(auto.devStr || "—")}</b></div>
              ${buildPdfBulletSvg(it, 214, 24)}
            </div>

            <div class="pir-kv">
              <div><span>极差 R</span><strong class="mono">${esc(rngStr)}</strong></div>
              <div><span>${isEc ? "实测偏差" : "制程能力"}</span><div>${isEc ? `<strong class="mono">${esc(auto.devStr || "—")}</strong>` : cpkPillOf(cap)}</div></div>
            </div>

            <div class="pir-verdict ${stCls}">${actIcon}${esc(auto.actionShort)}</div>
          </div>
        </article>`;
      }).join("");

      return `
        <section class="pdf-page">
          ${pageHeader(itemSecNum, `逐项测点定位放大（#${startIdx}${endIdx !== startIdx ? `–#${endIdx}` : ""} · 第 ${pi + 1}/${itemChunks.length} 页）`, `局部高清放大 + 方位小地图`)}
          <div class="pdf-item-rows">${cardsHtml}</div>
          ${pageFooter(`第 ${itemSecNum} 节 · 逐项测点定位放大（#${startIdx}${endIdx !== startIdx ? `–#${endIdx}` : ""}）`, pItemStart + pi)}
        </section>`;
    }).join("");

    // 第 4 节：基恩士风格双图 SPC（每页 2 项全景大卡：左侧超大 Cpk 主视觉 + 4 格精炼数 + 1 句行动建议，右侧双大图！）
    const spcPageHtml = spcChunks.map((chunk, si) => {
      return `
        <section class="pdf-page">
          ${pageHeader(spcSecNum, `${highlightSpc.length ? "重点项" : "关键项"} SPC 趋势与直方图${spcChunks.length > 1 ? `（${si + 1}/${spcChunks.length}）` : ""}`, `红点/柱=超差 · 绿带=公差区`)}
          <div class="pdf-spc-rows">
            ${chunk.map(it => {
              const unit = it.unit || "mm";
              const cap = it.cap || computeItemCapability(it);
              const auto = it.autoDesc || buildItemAutoDescription(it);
              const stCls = it.status === "NG" ? "is-ng" : (it.status === "RISK" ? "is-warn" : (!isEc && cap.cpk != null && cap.cpk < 1.33 ? "is-warn" : "is-ok"));
              const meanS = cap.mean != null ? `${cap.mean.toFixed(4)} ${unit}` : "—";
              const devS = cap.dev != null ? `${cap.dev >= 0 ? "+" : ""}${cap.dev.toFixed(4)}` : "—";
              const rngS = cap.range != null ? cap.range.toFixed(4) : "—";
              const cpS6 = isEc ? (cap.sigma6 != null ? `6σ ${cap.sigma6.toFixed(3)}` : "—") : `${cap.cpStr} / ${cap.sigma6 != null ? cap.sigma6.toFixed(3) : "—"}`;
              const cpkCol = cap.grade ? cap.grade.color : "#0f172a";
              const actIcon = (it.status === "OK" && (isEc || cap.cpk == null || cap.cpk >= 1.33)) ? "✓ " : "⚠ ";
              return `<article class="pdf-spc-row ${stCls}">
                <div class="spc-focus">
                  <div class="spc-f-head">
                    <div class="spc-f-title"><span class="td-num">#${it.index}</span><strong>${esc(it.name)}</strong></div>
                    ${badgeOf(it.status)}
                  </div>
                  <div class="spc-f-sub">${esc(it.viewName)} · 标称 ${it.nom ?? "—"} ${esc(unit)}</div>

                  <div class="spc-cpk-hero">
                    <span class="sch-lbl">${isEc ? "极差 R" : "制程能力 Cpk"}</span>
                    <div class="sch-main">
                      <strong class="mono" style="color:${isEc ? "#0f172a" : cpkCol};">${esc(isEc ? rngS : cap.cpkStr)}</strong>
                      ${!isEc && cap.grade ? `<span class="sch-grade ${cap.grade.cls}">${esc(cap.grade.label)}</span>` : ""}
                    </div>
                  </div>

                  <div class="spc-kv">
                    <div><span>均值 μ</span><strong class="mono">${esc(meanS)}</strong></div>
                    <div><span>偏离名义</span><strong class="mono">${esc(devS)}</strong></div>
                    <div><span>极差 R</span><strong class="mono">${esc(rngS)}</strong></div>
                    <div><span>${isEc ? "离散 6σ" : "Cp / 6σ"}</span><strong class="mono">${esc(cpS6)}</strong></div>
                  </div>

                  <div class="spc-action ${stCls}">${actIcon}${esc(auto.actionShort)}</div>
                </div>

                <div class="spc-chart-pane">${buildPdfSpcSvg(it, 196, 390)}</div>
                <div class="spc-chart-pane">${buildPdfHistogramSvg(it, 196, 300)}</div>
              </article>`;
            }).join("")}
          </div>
          ${pageFooter(`第 ${spcSecNum} 节 · SPC 趋势图与频数直方图分析（共 ${spcToShow.length} 项重点项）`, pSpcStart + si)}
        </section>`;
    }).join("");

    const dataSectionHtml = `${dataPagesHtml}${itemDetailPagesHtml}${spcPageHtml}`;

    // 第 3 节：推荐检测机型彩页（全系 19 款机型均配备实机渲染图 + 核心参数 + 同系列规格速览）
    const serObj = MODEL_SERIES[modelInfo.series] || MODEL_SERIES.sc;
    const allSeriesModels = Object.values(MODELS_DB).filter(x => x.series === modelInfo.series);
    const siblingList = (modelInfo.series === "sc" && modelInfo.subGroup)
      ? allSeriesModels.filter(x => x.subGroup === modelInfo.subGroup)
      : allSeriesModels;
    const pdfGrpObj = (modelInfo.series === "sc" && modelInfo.subGroup)
      ? SC_SUBGROUPS.find(g => g.id === modelInfo.subGroup)
      : null;
    const pdfFamilyLbl = pdfGrpObj
      ? `${serObj.label} · ${pdfGrpObj.label.replace(/\s*\(\d+\)$/, "")}（全系共 ${allSeriesModels.length} 款）`
      : `${serObj.label}全系型号`;
    const pdfBadgeClean = (modelInfo.badge || "推荐主力机型").replace(/\s*·\s*3D\s*可交互/g, "");
    const p3HeadingHtml = `<h2>${esc(modelInfo.code || modelKey)}</h2><div class="pdf-p3-subhead">${esc(modelInfo.slogan || modelInfo.title)}</div>`;
    const isCardImg = modelInfo.img === "spt-machine.webp";
    const heroArtHtml = heroPosterSrc
      ? `<div class="pdf-p3-art"><img class="${isCardImg ? "is-card" : ""}" src="${heroPosterSrc}" alt="${esc(modelInfo.title)}"/>${isCardImg ? "" : `<div class="pdf-p3-shadow"></div>`}</div>`
      : `<div class="pdf-p3-art pdf-p3-card-art">
          <div class="pdf-p3-emblem">${esc(modelKey)}</div>
          <div class="pdf-p3-emblem-sub">${esc(modelInfo.short)}</div>
          <div class="pdf-p3-emblem-tag">${esc(pdfBadgeClean)}</div>
        </div>`;

    const kn0 = (modelInfo.keynotes && modelInfo.keynotes[0]) || [modelInfo.rangeShort || "—", "", "测量范围"];
    const kn1 = (modelInfo.keynotes && modelInfo.keynotes[1]) || [modelInfo.accShort || "—", "", "测量精度"];

    const siblingBarHtml = siblingList.length > 1 ? `
      <div class="pdf-p3-family">
        <span class="pf-lbl">${esc(pdfFamilyLbl)}</span>
        <div class="pf-chips">
          ${siblingList.map(x => `<span class="pf-chip${x.code === modelInfo.code ? " on" : ""}"><b>${esc(x.code)}</b><i>${esc(x.rangeShort)}</i></span>`).join("")}
        </div>
      </div>` : "";

    const productPageHtml = `
      <section class="pdf-page pdf-p3">
        ${pageHeader(prodSecNum, "推荐检测机型与方案介绍", `${modelKey} · ${serObj.label}`)}
        <div class="pdf-p3-body">
          ${heroArtHtml}
          <div class="pdf-p3-copy">
            <span class="pdf-kicker">WTX METROLOGY · ${esc(pdfBadgeClean)}</span>
            ${p3HeadingHtml}
            <p class="pdf-p3-summary">${esc(modelInfo.summary)}</p>
            <div class="pdf-p3-stats">
              <div><strong class="mono">${esc(kn0[0])}${kn0[1] ? " " + esc(kn0[1]) : ""}</strong><span>${esc(kn0[2])}</span></div>
              <div><strong class="mono">${esc(kn1[0])}${kn1[1] ? " " + esc(kn1[1]) : ""}</strong><span>${esc(kn1[2])}</span></div>
              <div><strong class="mono">${esc(cycle)}</strong><span>本案实测评估节拍</span></div>
            </div>
            <div class="pdf-spec-grid">
              ${(modelInfo.specs || []).map(([k, val]) => `<div class="pdf-spec-row"><span>${esc(k)}</span><strong>${esc(val)}</strong></div>`).join("")}
            </div>
            <div class="pdf-p3-fit">
              <b>本案工装与节拍落地结论：</b>${esc(fixture)}；预估单件全尺寸检测节拍 <b>${esc(cycle)}</b>。
            </div>
            ${siblingBarHtml}
          </div>
        </div>
        ${pageFooter(`第 ${prodSecNum} 节 · ${modelInfo.code} 推荐方案与同系列选型（PDF 静态彩页版）`, pProdPage)}
      </section>`;

    // 末节：检测边界、维护规范与正式签核确认栏
    const unmeasNote = unmeasItems.length
      ? `本案共标记 <strong>${unmeasItems.length} 项 2D 不可测特征</strong>（${unmeasItems.slice(0, 5).map(x => `#${x.index} ${esc(x.name)}`).join("、")}${unmeasItems.length > 5 ? "等" : ""}），建议配合 3D 激光/共焦或翻面专用治具复测。`
      : `本案全部检测特征均在 2D 光学平面清晰可测范围内，无需额外引入复杂 3D 传感器。`;

    const boundaryPageHtml = `
      <section class="pdf-page pdf-p4">
        ${pageHeader(maintSecNum, "现场检测边界、维护规范与交付签核", `${modelKey} · 客户交付归档`)}
        <div class="pdf-p4-body">
          <div class="pdf-maint-grid">
            <div class="pdf-maint-card">
              <div class="pm-h"><span>01</span><h3>工装装夹与多面定位</h3></div>
              <p><strong>装夹结论：</strong>${esc(fixture)}。</p>
              <p>本方案覆盖 <strong>${facePages.map(f => esc(f.name)).join("、")}</strong> 共 ${facePages.length} 个测量面；批量上料或翻面测量时，建议沿基准边轻靠贴平，避免工件微倾引起余弦误差与局部离焦。</p>
            </div>
            <div class="pdf-maint-card">
              <div class="pm-h"><span>02</span><h3>公差边界与光学复核</h3></div>
              <p>${warnCount ? `当前共有 <strong>${warnCount} 项</strong> 标记为超差/风险/边界复核（详见第 02 节成绩总表${spcChunks.length ? `及第 ${spcSecNum} 节 SPC 趋势与直方图` : "及第 03 节逐项解读"}）。` : `当前 <strong>${okCount} 项</strong> 全部稳定落于公差带内，${isEc ? "误差满足图纸公差要求" : "过程能力良好"}。`}</p>
              <p>${unmeasNote}</p>
            </div>
            <div class="pdf-maint-card">
              <div class="pm-h"><span>03</span><h3>日常清洁与光学保养</h3></div>
              <p>上下料保持垂直轻拿轻放，防止硬质金属毛刺划伤高透载物玻璃；每日班前用无尘布配合专用镜头清洁液轻拭载物玻璃与远心物镜前端，严禁使用丙酮或强腐蚀性溶剂。</p>
            </div>
            <div class="pdf-maint-card">
              <div class="pm-h"><span>04</span><h3>周期校准与运行环境</h3></div>
              <p>建议按企业计量周期使用标准玻璃线纹尺复核像素当量与全视野畸变；设备推荐运行于 20℃ ± 2℃ 恒温、无强震动及强侧向杂散光的计量环境，定期检查光源亮度一致性与散热风道。</p>
            </div>
          </div>

          <div class="pdf-sign-box">
            <div class="pdf-sign-head">三级质量审核与交付签核栏 · QUALITY APPROVAL &amp; SIGN-OFF · ${esc(reportDocNo)}</div>
            <div class="pdf-sign-grid">
              <div class="pdf-sign-cell"><span>测量员 Prepared By</span><strong>${esc(engineer)}</strong><small class="mono">日期：${esc(dateStr)}</small></div>
              <div class="pdf-sign-cell"><span>品质审核 Checked By</span><strong class="sign-line"></strong><small>日期：____-__-__</small></div>
              <div class="pdf-sign-cell"><span>主管批准 Approved By</span><strong class="sign-line"></strong><small>日期：____-__-__</small></div>
              <div class="pdf-sign-cell"><span>客户确认 / 签章 Customer</span><strong class="sign-line"></strong><small>${esc(customer)}</small></div>
            </div>
          </div>
        </div>
        ${pageFooter(`第 ${maintSecNum} 节 · 现场检测边界、维护规范与交付签核`, pMaintPage)}
      </section>`;

    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8"/>
<title>${esc(customer)} · ${esc(sample)} 检测报告 (A4 PDF)</title>
<style>
@page { size: 297mm 210mm; margin: 0; }
* { box-sizing: border-box; margin: 0; padding: 0; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
html, body { width: 297mm; background: #ffffff; color: #0f172a; font-family: "Microsoft YaHei", "Segoe UI", "PingFang SC", sans-serif; font-size: 11px; line-height: 1.48; }
.mono { font-family: "Cascadia Mono", Consolas, ui-monospace, monospace; font-variant-numeric: tabular-nums; }

.pdf-page {
  width: 297mm; height: 210mm; padding: 9.5mm 12mm 8.5mm;
  display: flex; flex-direction: column; justify-content: space-between;
  background: #ffffff; overflow: hidden;
  page-break-after: always; break-after: page;
}
.pdf-page:last-child { page-break-after: auto; break-after: auto; }
.pdf-flow-page {
  width: 297mm; min-height: 210mm; padding: 9.5mm 12mm 8.5mm;
  display: flex; flex-direction: column; justify-content: space-between;
  background: #ffffff;
  page-break-after: always; break-after: page;
}
.pdf-flow-main { flex: 1; }

.pdf-hdr {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding-bottom: 6.5px; margin-bottom: 9px;
  border-bottom: 1.5px solid ${accent}; flex: none;
}
.pdf-hdr-l { display: flex; align-items: center; gap: 9px; min-width: 0; }
.pdf-sec-pill {
  display: inline-grid; place-items: center; min-width: 28px; height: 22px; padding: 0 7px; border-radius: 6px;
  background: linear-gradient(135deg, ${accent}, ${accent2}); color: #ffffff;
  font-family: Consolas, monospace; font-size: 11.5px; font-weight: 800;
}
.pdf-hdr-titles { display: flex; align-items: baseline; gap: 10px; min-width: 0; }
.pdf-hdr-titles strong { font-size: 15px; font-weight: 800; color: #0f172a; letter-spacing: -.01em; white-space: nowrap; flex: none; }
.pdf-hdr-titles span { font-size: 11px; color: #475569; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pdf-hdr-r { display: flex; align-items: center; gap: 12px; font-size: 10.5px; color: #475569; font-weight: 700; flex: none; }

.pdf-ftr {
  margin-top: 8px; padding-top: 5px; border-top: 1px solid #e2e8f0;
  display: flex; justify-content: space-between; align-items: center; gap: 10px;
  font-size: 9.2px; color: #64748b; flex: none;
}
.ftr-pg { font-weight: 800; color: #334155; }

/* 第 1 节：图纸与实测对照 */
.pdf-face-body { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 8px; }
.pdf-dual { flex: 1; min-height: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 9px; }
.pdf-single { flex: 1; min-height: 0; display: flex; }
.pdf-img-card {
  flex: 1; min-height: 0; min-width: 0; display: flex; flex-direction: column;
  border: 1px solid #cbd5e1; border-radius: 10px; overflow: hidden; background: #ffffff;
}
.pdf-img-cap {
  padding: 5px 10px; background: ${accentSoft}; border-bottom: 1px solid #e2e8f0;
  display: flex; justify-content: space-between; align-items: center; gap: 8px;
  font-size: 10.5px; font-weight: 700; color: #1e293b; flex: none;
}
.pdf-img-box {
  flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center; padding: 6px; overflow: hidden;
}
.pdf-img-box.light { background: #ffffff; }
.pdf-img-box.dark { background: #0f172a; }
.pdf-img-box img { max-width: 100%; max-height: 100%; object-fit: contain; display: block; border-radius: 4px; }
.pdf-img-empty { color: #94a3b8; font-size: 12px; }

.pdf-legend {
  flex: none; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px;
  padding: 7px 9px; border-radius: 8px; background: #f8fafc; border: 1px solid #e2e8f0;
}
.pdf-leg-chip {
  display: flex; align-items: center; gap: 6px; font-size: 10.2px; min-width: 0;
  padding: 3.5px 7px; border-radius: 6px; background: #ffffff; border: 1px solid #e2e8f0;
}
.pdf-leg-chip i {
  font-style: normal; width: 17px; height: 17px; border-radius: 50%; flex: none;
  display: inline-grid; place-items: center; color: #fff; font-weight: 800; font-size: 9.5px;
}
.pdf-leg-chip .leg-name { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: #1e293b; font-weight: 700; }
.pdf-leg-chip b { flex: none; font-size: 10.2px; color: #0f172a; }
.pdf-leg-more { grid-column: 1/-1; text-align: center; font-size: 10px; color: #64748b; }

/* 第 2 节：疏朗 8 列精密成绩总表 + 一行聚焦结论条 */
.pdf-verdict-slim {
  display: flex; align-items: center; justify-content: space-between; gap: 14px;
  padding: 9px 14px; border-radius: 10px; margin-bottom: 11px;
  border: 1px solid #cbd5e1; background: #f8fafc;
}
.pdf-verdict-slim.is-ok { background: #f0fdf4; border-color: #86efac; }
.pdf-verdict-slim.is-warn { background: #fffbeb; border-color: #fcd34d; }
.pdf-verdict-slim.is-ng { background: #fef2f2; border-color: #fca5a5; }
.pvs-l { display: flex; align-items: center; gap: 8px; min-width: 0; flex: 1; }
.pvs-l strong { font-size: 13px; font-weight: 800; color: #0f172a; white-space: nowrap; }
.pvs-sep { color: #cbd5e1; }
.pvs-sub { font-size: 11px; color: #475569; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pvs-r { display: flex; align-items: center; gap: 16px; flex: none; font-size: 11px; color: #475569; }
.pvs-r b { font-size: 12.5px; font-weight: 800; color: #0f172a; margin-left: 4px; }
.pv-dot { width: 10px; height: 10px; border-radius: 50%; background: #059669; flex: none; }
.pdf-verdict-slim.is-warn .pv-dot { background: #d97706; }
.pdf-verdict-slim.is-ng .pv-dot { background: #dc2626; }

.pdf-tbl { width: 100%; border-collapse: collapse; font-size: 11px; }
.pdf-tbl thead { display: table-header-group; }
.pdf-tbl tr { break-inside: avoid; page-break-inside: avoid; }
.pdf-tbl th {
  background: #f1f5f9; color: #334155; font-weight: 800; text-align: left;
  padding: 7.5px 8px; border-top: 1.5px solid #94a3b8; border-bottom: 1.5px solid #94a3b8;
  white-space: nowrap; font-size: 10.5px;
}
.pdf-tbl td {
  padding: 8px 8px; border-bottom: 1px solid #e2e8f0; vertical-align: middle; color: #0f172a;
}
.pdf-tbl tbody tr:nth-child(even) { background: #fafcff; }
.pdf-tbl tbody tr.row-ng { background: #fef2f2; }
.pdf-tbl tbody tr.row-warn { background: #fffbeb; }
.td-feat { display: flex; align-items: center; gap: 8px; }
.td-feat strong { font-size: 11.5px; font-weight: 800; color: #0f172a; }
.td-num {
  display: inline-grid; place-items: center; min-width: 26px; height: 22px; padding: 0 5px; border-radius: 6px;
  background: ${accentSoft}; color: ${accent}; font-family: Consolas, monospace; font-size: 10.5px; font-weight: 800; flex: none;
}
.td-sub { font-size: 10px; color: #64748b; margin-top: 1.5px; }
.td-act { font-size: 12.2px; font-weight: 800; }
.txt-ng { color: #dc2626 !important; font-weight: 800; }
.td-gauge { padding: 4px 6px !important; }
.pdf-bullet { display: block; }
.td-note { font-size: 10px; color: #64748b; line-height: 1.38; margin-top: 2.5px; }
.td-note.is-hl { color: #b45309; font-weight: 700; }
.row-ng .td-note.is-hl { color: #dc2626; }
.pdf-muted { color: #94a3b8; }

.pdf-badge {
  display: inline-block; padding: 2.5px 9px; border-radius: 999px; font-size: 10px; font-weight: 800; white-space: nowrap;
}
.pdf-badge.ok { background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; }
.pdf-badge.ng { background: #fef2f2; color: #dc2626; border: 1px solid #fca5a5; }
.pdf-badge.warn { background: #fffbeb; color: #b45309; border: 1px solid #fcd34d; }
.pdf-badge.muted { background: #f1f5f9; color: #475569; border: 1px solid #cbd5e1; }
.cpk-pill { display: inline-flex; align-items: baseline; gap: 3.5px; padding: 2px 7px; border-radius: 6px; font-family: Consolas, monospace; font-size: 10.2px; white-space: nowrap; }
.cpk-pill b { font-weight: 800; }
.cpk-pill i { font-style: normal; font-size: 9px; font-family: "Microsoft YaHei", sans-serif; font-weight: 700; }
.cpk-pill.ok { background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; }
.cpk-pill.warn { background: #fffbeb; color: #b45309; border: 1px solid #fcd34d; }
.cpk-pill.ng { background: #fef2f2; color: #dc2626; border: 1px solid #fca5a5; }
.td-mm, .td-cpk { line-height: 1.42; }
.td-res { vertical-align: middle; }

/* 第 4 节：基恩士双图 SPC（每页 2 项全景大卡：左侧超大 Cpk 锚点 + 右侧双大图，彻底去冗余小字） */
.pdf-spc-rows { flex: 1; min-height: 0; display: grid; grid-template-columns: 1fr; grid-template-rows: repeat(2, minmax(0, 1fr)); gap: 14px; }
.pdf-spc-row {
  border: 1px solid #cbd5e1; border-left: 4.5px solid ${accent}; border-radius: 12px; padding: 13px 15px; background: #ffffff;
  display: grid; grid-template-columns: 238px 1.24fr 1fr; gap: 13px; align-items: stretch; min-height: 0; overflow: hidden;
  break-inside: avoid; page-break-inside: avoid;
}
.pdf-spc-row.is-ok { border-left-color: #059669; }
.pdf-spc-row.is-warn { border-left-color: #d97706; background: #fffefb; }
.pdf-spc-row.is-ng { border-left-color: #dc2626; background: #fffbfb; }
.spc-focus { display: flex; flex-direction: column; justify-content: space-between; gap: 8px; padding-right: 12px; border-right: 1px solid #e2e8f0; min-width: 0; }
.spc-f-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.spc-f-title { display: inline-flex; align-items: center; gap: 6px; min-width: 0; }
.spc-f-title strong { font-size: 14.5px; font-weight: 900; color: #0f172a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.spc-f-sub { font-size: 10.5px; color: #64748b; font-weight: 600; margin-top: -5px; }
.spc-cpk-hero {
  padding: 9px 11px; border-radius: 9px; background: #f8fafc; border: 1px solid #e2e8f0;
  display: flex; flex-direction: column; gap: 2px;
}
.sch-lbl { font-size: 10px; font-weight: 700; color: #64748b; }
.sch-main { display: flex; align-items: baseline; gap: 8px; }
.sch-main strong { font-size: 28px; font-weight: 900; line-height: 1.08; letter-spacing: -.02em; }
.sch-grade { padding: 2px 8px; border-radius: 6px; font-size: 11px; font-weight: 800; }
.sch-grade.ok { background: #dcfce7; color: #047857; }
.sch-grade.warn { background: #fef3c7; color: #b45309; }
.sch-grade.ng { background: #fee2e2; color: #dc2626; }
.spc-kv { display: grid; grid-template-columns: 1fr 1fr; gap: 7px 10px; }
.spc-kv > div { display: flex; flex-direction: column; gap: 1px; }
.spc-kv span { font-size: 9.8px; color: #64748b; font-weight: 700; }
.spc-kv strong { font-size: 11.5px; color: #0f172a; font-weight: 800; white-space: nowrap; }
.spc-action {
  padding: 6px 9px; border-radius: 7px; font-size: 10.5px; font-weight: 700; line-height: 1.4;
  background: #f1f5f9; color: #334155;
}
.spc-action.is-ok { background: #ecfdf5; color: #047857; }
.spc-action.is-warn { background: #fffbeb; color: #b45309; }
.spc-action.is-ng { background: #fef2f2; color: #dc2626; }
.spc-chart-pane {
  border: 1px solid #e2e8f0; border-radius: 9px; padding: 6px 8px; background: #fcfdff;
  display: flex; align-items: center; justify-content: center; min-height: 0; overflow: hidden;
}
.pdf-spc-svg { display: block; width: 100%; height: 100%; }

/* 第 3 节：旗舰产品彩页 */
.pdf-p3-body {
  flex: 1; min-height: 0; display: grid; grid-template-columns: 42% 58%; gap: 22px; align-items: center;
  padding: 6px 8px;
}
.pdf-p3-art {
  position: relative; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center;
  background: radial-gradient(circle at 50% 45%, ${accentSoft}, #ffffff 74%); border-radius: 16px; padding: 14px;
}
.pdf-p3-art img { max-width: 96%; max-height: 146mm; object-fit: contain; position: relative; z-index: 2; }
.pdf-p3-art img.is-card { border-radius: 12px; box-shadow: 0 12px 28px rgba(15,23,42,.18); }
.pdf-p3-shadow { width: 58%; height: 14px; border-radius: 50%; background: radial-gradient(ellipse, rgba(15,23,42,.18), transparent 72%); margin-top: -4px; }
.pdf-p3-card-art { border: 1.5px solid #cbd5e1; text-align: center; gap: 8px; }
.pdf-p3-emblem { font-size: 32px; font-weight: 900; color: ${accent}; letter-spacing: -.02em; }
.pdf-p3-emblem-sub { font-size: 15px; font-weight: 700; color: #334155; }
.pdf-p3-emblem-tag { padding: 4px 12px; border-radius: 999px; background: ${accentSoft}; color: ${accent}; font-weight: 700; font-size: 11px; }

.pdf-p3-copy { display: flex; flex-direction: column; gap: 11px; }
.pdf-kicker { font-size: 10px; font-weight: 800; letter-spacing: .12em; color: ${accent}; text-transform: uppercase; }
.pdf-p3-copy h2 { font-size: 27px; font-weight: 900; color: #0f172a; line-height: 1.15; letter-spacing: -.02em; }
.pdf-p3-subhead { font-size: 15px; font-weight: 700; color: #334155; margin-top: -6px; }
.pdf-p3-summary { font-size: 11.5px; color: #334155; line-height: 1.62; }
.pdf-p3-stats {
  display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px;
  padding: 10px 0; border-top: 1px solid #e2e8f0; border-bottom: 1px solid #e2e8f0;
}
.pdf-p3-stats strong { display: block; font-size: 15.5px; font-weight: 900; color: #0f172a; }
.pdf-p3-stats span { font-size: 9.5px; color: #64748b; font-weight: 600; }
.pdf-spec-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 7px 14px; }
.pdf-spec-row { display: flex; flex-direction: column; gap: 1.5px; padding-bottom: 5px; border-bottom: 1px dashed #e2e8f0; }
.pdf-spec-row span { font-size: 9.5px; color: #64748b; font-weight: 700; }
.pdf-spec-row strong { font-size: 10.8px; color: #0f172a; font-weight: 700; }
.pdf-p3-fit {
  padding: 8px 11px; border-radius: 9px; background: ${accentSoft}; border-left: 3.5px solid ${accent};
  font-size: 10.5px; color: #1e293b;
}
.pdf-p3-family {
  display: flex; flex-direction: column; gap: 5px; padding-top: 4px; border-top: 1px solid #e2e8f0;
}
.pf-lbl { font-size: 9px; font-weight: 800; color: #64748b; letter-spacing: .04em; }
.pf-chips { display: flex; flex-wrap: wrap; gap: 5px; }
.pf-chip {
  display: inline-flex; align-items: baseline; gap: 4px; padding: 2.5px 7px; border-radius: 6px;
  border: 1px solid #e2e8f0; background: #f8fafc; font-size: 9px; color: #475569;
}
.pf-chip b { font-family: Consolas, monospace; font-weight: 700; color: #334155; }
.pf-chip i { font-style: normal; font-size: 8.5px; color: #64748b; }
.pf-chip.on { background: ${accentSoft}; border-color: ${accent}; }
.pf-chip.on b { color: ${accent}; font-weight: 800; }
.pf-chip.on i { color: #1e293b; }

/* 第 4 节：维护边界与签核栏 */
.pdf-p4-body { flex: 1; min-height: 0; display: flex; flex-direction: column; justify-content: space-between; gap: 12px; padding-top: 4px; }
.pdf-maint-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; flex: 1; }
.pdf-maint-card {
  border: 1px solid #cbd5e1; border-radius: 12px; padding: 13px 15px; background: #fafcff;
  display: flex; flex-direction: column; gap: 7px;
}
.pm-h { display: flex; align-items: center; gap: 8px; padding-bottom: 6px; border-bottom: 1px solid #e2e8f0; }
.pm-h span {
  font-family: Consolas, monospace; font-size: 11px; font-weight: 800; color: #fff;
  background: ${accent}; padding: 1px 7px; border-radius: 5px;
}
.pm-h h3 { font-size: 13.5px; font-weight: 800; color: #0f172a; }
.pdf-maint-card p { font-size: 12px; color: #334155; line-height: 1.72; }

.pdf-sign-box {
  border: 1.2px solid #94a3b8; border-radius: 10px; overflow: hidden; background: #ffffff; flex: none;
}
.pdf-sign-head {
  padding: 5px 12px; background: #f1f5f9; border-bottom: 1px solid #cbd5e1;
  font-size: 10px; font-weight: 800; letter-spacing: .08em; color: #334155;
}
.pdf-sign-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); }
.pdf-sign-cell { padding: 9px 11px; border-right: 1px solid #e2e8f0; display: flex; flex-direction: column; gap: 5px; }
.pdf-sign-cell:last-child { border-right: none; }
.pdf-sign-cell span { font-size: 9.2px; color: #64748b; font-weight: 700; }
.pdf-sign-cell strong { font-size: 11.5px; color: #0f172a; font-weight: 800; min-height: 17px; }
.pdf-sign-cell small { font-size: 8.8px; color: #64748b; }
.pdf-sign-cell .sign-line { border-bottom: 1px dashed #94a3b8; margin-top: 6px; }

/* 第 1 页：正式报告封面页（书脊色带 + 尊享标题区 + 档案受控表 + 右侧实机展示台） */
.pdf-cover {
  position: relative; padding: 10mm 13mm 9mm 18mm !important;
  justify-content: space-between; gap: 12px;
  background: linear-gradient(180deg, #ffffff 0%, #f8fafd 100%);
}
.cov-spine {
  position: absolute; left: 0; top: 0; bottom: 0; width: 6.5mm;
  background: linear-gradient(180deg, ${accent} 0%, ${accent2} 100%);
}
.cov-top-bar { display: flex; align-items: center; justify-content: space-between; padding-bottom: 8px; border-bottom: 2px solid ${accent}; flex: none; }
.cov-brand { display: flex; align-items: baseline; gap: 10px; }
.cov-brand strong { font-size: 20px; font-weight: 900; letter-spacing: .05em; color: ${accent}; }
.cov-brand span { font-size: 10.5px; font-weight: 700; letter-spacing: .08em; color: #475569; }
.cov-top-meta { font-size: 11px; font-weight: 800; color: #334155; letter-spacing: .03em; }
.cov-main {
  flex: 1; min-height: 0; display: grid; grid-template-columns: 55.5% 41.5%;
  justify-content: space-between; gap: 18px; align-items: stretch; padding: 8px 0 4px;
}
.cov-editorial { display: flex; flex-direction: column; justify-content: space-between; gap: 16px; min-height: 0; padding: 6px 0; }
.cov-ed-top { display: flex; flex-direction: column; gap: 4px; }
.cov-kicker { font-size: 10px; font-weight: 800; letter-spacing: .12em; color: ${accent}; }
.cov-doc-type { font-size: 15.5px; font-weight: 800; color: #334155; margin-top: 2px; }
.cov-ed-top h1 { font-size: 32px; font-weight: 900; color: #0f172a; line-height: 1.16; margin-top: 4px; letter-spacing: -.02em; }
.cov-sample { font-size: 15.5px; color: #334155; margin-top: 6px; }
.cov-sample strong { color: #0f172a; font-weight: 800; }
.cov-lot { display: inline-block; margin-left: 8px; padding: 2px 9px; border-radius: 5px; background: #f1f5f9; border: 1px solid #cbd5e1; font-size: 11px; color: #475569; font-weight: 700; vertical-align: middle; }
.cov-verdict-row { display: flex; align-items: center; gap: 14px; }
.cov-seal { flex: none; padding: 8px 16px; border-radius: 10px; border: 2.2px solid #059669; background: #ecfdf5; text-align: center; transform: rotate(-2deg); }
.cov-seal b { display: block; font-family: Consolas, monospace; font-size: 15px; font-weight: 900; letter-spacing: .08em; color: #047857; line-height: 1.15; }
.cov-seal span { font-size: 10.5px; font-weight: 800; color: #065f46; }
.cov-seal.is-warn { border-color: #d97706; background: #fffbeb; }
.cov-seal.is-warn b { color: #b45309; }
.cov-seal.is-warn span { color: #92400e; }
.cov-seal.is-ng { border-color: #dc2626; background: #fef2f2; }
.cov-seal.is-ng b { color: #dc2626; }
.cov-seal.is-ng span { color: #991b1b; }
.cov-quick-pills { flex: 1; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 9px; }
.cqp { padding: 8px 11px; border-radius: 9px; background: #ffffff; border: 1px solid #cbd5e1; display: flex; flex-direction: column; gap: 2px; }
.cqp span { font-size: 9.8px; color: #64748b; font-weight: 700; }
.cqp strong { font-size: 17px; font-weight: 900; color: #0f172a; line-height: 1.15; }
.cov-doc-grid {
  display: grid; grid-template-columns: 1fr 1fr; gap: 9px 18px;
  padding: 14px 16px; border-radius: 11px; background: #ffffff; border: 1px solid #cbd5e1;
}
.cov-doc-grid > div { display: flex; flex-direction: column; gap: 2px; padding-bottom: 7px; border-bottom: 1px dashed #e2e8f0; min-width: 0; }
.cov-doc-grid > div:nth-last-child(-n+2) { border-bottom: none; padding-bottom: 0; }
.cov-doc-grid span { font-size: 9.8px; font-weight: 700; color: #64748b; }
.cov-doc-grid strong { font-size: 11.5px; font-weight: 800; color: #0f172a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cov-stage {
  position: relative; border: 1px solid #cbd5e1; border-radius: 14px; padding: 18px 18px 16px;
  background: radial-gradient(circle at 50% 42%, ${accentSoft} 0%, #ffffff 74%);
  display: flex; flex-direction: column; align-items: center; justify-content: space-between; text-align: center;
}
.cov-stage-corner { position: absolute; width: 14px; height: 14px; border-color: ${accent}; border-style: solid; opacity: .45; }
.cov-stage-corner.tl { top: 10px; left: 10px; border-width: 2px 0 0 2px; }
.cov-stage-corner.tr { top: 10px; right: 10px; border-width: 2px 2px 0 0; }
.cov-stage-corner.bl { bottom: 10px; left: 10px; border-width: 0 0 2px 2px; }
.cov-stage-corner.br { bottom: 10px; right: 10px; border-width: 0 2px 2px 0; }
.cov-stage-art { flex: 1; min-height: 0; width: 100%; display: flex; align-items: center; justify-content: center; }
.cov-stage-art img { max-width: 92%; max-height: 114mm; object-fit: contain; }
.cov-stage-art img.is-card { border-radius: 11px; box-shadow: 0 12px 26px rgba(15,23,42,.15); }
.cov-stage-cap { display: flex; flex-direction: column; align-items: center; gap: 3px; padding-top: 8px; border-top: 1px solid #e2e8f0; width: 100%; }
.cov-mach-tag { font-size: 9.8px; font-weight: 800; padding: 2px 10px; border-radius: 999px; background: ${accentSoft}; color: ${accent}; }
.cov-stage-cap strong { font-size: 18px; font-weight: 900; color: #0f172a; letter-spacing: -.01em; }
.cov-stage-cap span:last-child { font-size: 11px; color: #475569; font-weight: 700; }
.cov-ftr { margin-top: 0; }

/* 第 2 页：正式报告目录（点线引导目录样式）+ 执行摘要总览 */
.pdf-toc-page { background: linear-gradient(180deg, #ffffff 0%, #f8fafd 100%); }
.toc-split {
  flex: 1; min-height: 0; display: grid; grid-template-columns: 54% 43.2%;
  justify-content: space-between; gap: 18px; align-items: stretch; padding: 4px 0;
}
.toc-panel {
  border: 1px solid #cbd5e1; border-radius: 13px; padding: 18px 20px; background: #ffffff;
  display: flex; flex-direction: column; justify-content: flex-start; gap: 14px;
}
.toc-hd { display: flex; align-items: flex-end; justify-content: space-between; padding-bottom: 10px; border-bottom: 2px solid ${accent}; }
.toc-en { font-size: 24px; font-weight: 900; letter-spacing: .12em; color: #0f172a; line-height: 1.05; }
.toc-cn { font-size: 12.5px; font-weight: 800; color: ${accent}; margin-top: 3px; letter-spacing: .06em; }
.toc-count { font-size: 11px; font-weight: 800; color: #475569; padding: 3px 10px; border-radius: 999px; background: ${accentSoft}; }
.toc-list { flex: 1; display: flex; flex-direction: column; justify-content: space-evenly; gap: 8px; }
.toc-row { display: flex; align-items: flex-start; gap: 12px; padding: 6px 2px; border-bottom: 1px solid #f1f5f9; }
.toc-row:last-child { border-bottom: none; }
.toc-num {
  flex: none; width: 30px; height: 30px; border-radius: 8px;
  background: linear-gradient(135deg, ${accent}, ${accent2}); color: #ffffff;
  display: inline-grid; place-items: center; font-family: Consolas, monospace; font-size: 13px; font-weight: 900;
  margin-top: 1px;
}
.toc-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.toc-line { display: flex; align-items: baseline; gap: 0; }
.toc-line strong { font-size: 13.5px; font-weight: 800; color: #0f172a; white-space: nowrap; }
.toc-dots { flex: 1; border-bottom: 1.6px dotted #94a3b8; margin: 0 10px 4px; min-width: 16px; }
.toc-pg-num { font-size: 13.5px; font-weight: 900; color: ${accent}; white-space: nowrap; }
.toc-desc { font-size: 10.5px; color: #64748b; line-height: 1.4; }

.sum-panel { display: flex; flex-direction: column; justify-content: space-between; gap: 10px; min-height: 0; }
.sum-hd { font-size: 10.5px; font-weight: 800; letter-spacing: .08em; color: ${accent}; padding-bottom: 5px; border-bottom: 1.5px solid #cbd5e1; }
.sum-kpi-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.cov-kpi-hero {
  border: 1px solid #cbd5e1; border-radius: 10px; padding: 10px 12px; background: #ffffff;
  display: flex; flex-direction: column; justify-content: space-between; gap: 3px;
}
.cov-kpi-hero.is-wide { grid-column: 1 / -1; flex-direction: row; align-items: center; justify-content: space-between; padding: 9px 13px; }
.cov-kpi-hero span { font-size: 10px; font-weight: 700; color: #64748b; display: block; }
.cov-kpi-hero strong { font-size: 25px; font-weight: 900; color: #0f172a; line-height: 1.12; letter-spacing: -.02em; }
.cov-kpi-hero strong.is-rng { font-size: 15.5px; white-space: nowrap; line-height: 1.3; margin-top: 2px; display: block; }
.cov-kpi-hero small { font-size: 10px; color: #475569; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cov-cpk-bar { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; padding: 6.5px 10px; border-radius: 9px; background: #f8fafc; border: 1px solid #cbd5e1; font-size: 10px; }
.ccb-lbl { font-weight: 800; color: #334155; margin-right: 2px; }
.ccb-chip { display: inline-flex; align-items: center; gap: 3px; padding: 2px 8px; border-radius: 999px; font-weight: 700; }
.ccb-chip b { font-family: Consolas, monospace; font-size: 11px; font-weight: 900; }
.ccb-chip.ok { background: #dcfce7; color: #047857; }
.ccb-chip.ok2 { background: #ecfdf5; color: #0f766e; }
.ccb-chip.warn { background: #fef3c7; color: #b45309; }
.ccb-chip.ng { background: #fee2e2; color: #dc2626; }
.cov-summary-clean {
  border: 1px solid #cbd5e1; border-left: 4px solid ${accent}; border-radius: 10px; padding: 10px 13px; background: #ffffff;
  display: flex; flex-direction: column; gap: 5px;
}
.cov-summary-clean.is-ok { border-left-color: #059669; }
.cov-summary-clean.is-warn { border-left-color: #d97706; background: #fffefb; }
.cov-summary-clean.is-ng { border-left-color: #dc2626; background: #fffbfb; }
.cov-box-hd { font-size: 10px; font-weight: 800; letter-spacing: .06em; color: ${accent}; }
.cov-summary-clean ul { list-style: none; display: flex; flex-direction: column; gap: 5px; }
.cov-summary-clean li { font-size: 11px; color: #1e293b; line-height: 1.5; padding-left: 11px; position: relative; }
.cov-summary-clean li::before { content: "•"; position: absolute; left: 0; color: ${accent}; font-weight: 900; }
.cov-summary-clean b { color: #0f172a; }
.cov-face-wrap { border: 1px solid #cbd5e1; border-radius: 10px; padding: 8px 12px; background: #ffffff; }
.cov-face-tbl { width: 100%; border-collapse: collapse; font-size: 10.8px; margin-top: 3px; }
.cov-face-tbl th { text-align: left; font-size: 9.8px; color: #64748b; padding: 3.5px 5px; border-bottom: 1px solid #cbd5e1; background: #f8fafc; }
.cov-face-tbl td { padding: 5px 5px; border-bottom: 1px solid #f1f5f9; color: #1e293b; }
.cov-face-tbl tr:last-child td { border-bottom: none; }

/* 第 3 节：逐项测点定位放大（每页 2 项全景横卡：大图加倍清晰 + 右侧大字聚焦） */
.pdf-item-rows { flex: 1; min-height: 0; display: grid; grid-template-columns: 1fr; grid-template-rows: repeat(2, minmax(0, 1fr)); gap: 13px; }
.pdf-item-row {
  border: 1px solid #cbd5e1; border-left: 4.5px solid ${accent}; border-radius: 12px; padding: 11px 13px; background: #ffffff;
  display: grid; grid-template-columns: 1fr 252px; gap: 13px; overflow: hidden; min-height: 0;
}
.pdf-item-row.is-ok { border-left-color: #059669; }
.pdf-item-row.is-warn { border-left-color: #d97706; background: #fffefb; }
.pdf-item-row.is-ng { border-left-color: #dc2626; background: #fffbfb; }
.pir-vis { min-height: 0; min-width: 0; display: flex; }
.pic-vis { flex: 1; min-height: 0; min-width: 0; display: grid; gap: 9px; }
.pic-vis.dual { grid-template-columns: 1fr 1fr; }
.pic-vis.single { grid-template-columns: 1fr; }
.pic-crop { position: relative; border: 1px solid #cbd5e1; border-radius: 9px; overflow: hidden; display: flex; align-items: center; justify-content: center; min-height: 0; }
.pic-crop.light { background: #ffffff; }
.pic-crop.dark { background: #0f172a; }
.pic-crop img { width: 100%; height: 100%; object-fit: contain; display: block; }
.pic-unpinned img { object-fit: contain; padding-top: 22px; }
.pic-noimg { font-size: 11px; color: #94a3b8; }
.pic-ctag { position: absolute; top: 6px; left: 7px; z-index: 2; padding: 2px 8px; border-radius: 6px; background: rgba(15,23,42,.80); color: #f8fafc; font-size: 9.5px; font-weight: 700; }
.pir-side { display: flex; flex-direction: column; justify-content: space-between; gap: 7px; padding-left: 12px; border-left: 1px solid #e2e8f0; min-width: 0; }
.pir-top { display: flex; flex-direction: column; gap: 3px; }
.pir-title-row { display: flex; align-items: center; gap: 6px; min-width: 0; }
.pir-title-row strong { flex: 1; font-size: 14px; font-weight: 900; color: #0f172a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pir-loc { font-size: 10px; font-weight: 700; color: ${accent}; }
.pir-hero { padding: 8px 10px; border-radius: 9px; background: #f8fafc; border: 1px solid #e2e8f0; }
.pir-lbl { display: block; font-size: 9.5px; color: #64748b; font-weight: 700; }
.pir-val { font-size: 22px; font-weight: 900; line-height: 1.15; margin-top: 1px; letter-spacing: -.02em; }
.pir-val small { font-size: 11.5px; font-weight: 700; color: #475569; }
.pir-nom { font-size: 10px; color: #64748b; margin-top: 2px; }
.pir-gauge-box { display: flex; flex-direction: column; gap: 3px; }
.pir-g-hd { display: flex; justify-content: space-between; align-items: center; font-size: 10px; color: #64748b; font-weight: 700; }
.pir-g-hd b { color: #0f172a; font-size: 10.5px; }
.pir-kv { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; align-items: center; padding-top: 4px; border-top: 1px dashed #e2e8f0; }
.pir-kv > div { display: flex; flex-direction: column; gap: 2px; }
.pir-kv span { font-size: 9.8px; color: #64748b; font-weight: 700; }
.pir-kv strong { font-size: 12px; color: #0f172a; font-weight: 800; }
.pir-verdict { padding: 6px 9px; border-radius: 7px; font-size: 10.5px; font-weight: 700; line-height: 1.38; background: #f1f5f9; color: #334155; }
.pir-verdict.is-ok { background: #ecfdf5; color: #047857; }
.pir-verdict.is-warn { background: #fffbeb; color: #b45309; }
.pir-verdict.is-ng { background: #fef2f2; color: #dc2626; }
</style>
</head>
<body>
${coverPageHtml}
${tocSummaryPageHtml}
${facePagesHtml}
${dataSectionHtml}
${productPageHtml}
${boundaryPageHtml}
<script>
(async () => {
  try { if (document.fonts && document.fonts.ready) await document.fonts.ready; } catch {}
  const imgs = Array.from(document.images || []);
  await Promise.all(imgs.map(im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; setTimeout(r, 3500); })));
  window.__pdfReady = true;
})();
</script>
</body>
</html>`;
  }

  async function exportPdfReport(openAfter = true) {
    const anyData = hasBlueprint() || cs.views.some(v => v.right.src || v.items.length || v.jx?.elements?.length);
    if (!anyData) {
      toast("请先收集软件截图、.jx 程序或数据表格（或点标题栏下拉「⚡ 双面样例」体验）");
      return;
    }
    toast("正在排版 A4 印刷级 PDF（烘焙图纸标点、矢量 SPC 与产品彩页）…");
    const html = await buildPrintablePdfHtmlAsync();
    const fileName = `${cs.meta.customer || cs.title || "JONVIS"}-${cs.meta.sample || "检测报告"}_A4.pdf`;
    await saveProjectNow(true);

    if (bridge) {
      const res = await bridgeRequest({ type: "exportPdf", html, fileName, openAfter }, 90000);
      if (res && res.ok) {
        const kb = res.sizeBytes ? ` (${(res.sizeBytes / 1024).toFixed(0)} KB)` : "";
        toast((openAfter ? "已导出并打开 A4 PDF：" : "已导出 A4 PDF：") + res.path + kb);
      } else if (res && !res.cancelled) {
        toast("PDF 导出失败：" + (res.message || "未知错误"));
      }
      return;
    }

    // 浏览器预览模式兜底：新标签页打开 A4 排版并拉起系统打印另存为 PDF
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const w = window.open(url, "_blank");
    if (w) {
      w.addEventListener("load", () => setTimeout(() => { try { w.print(); } catch {} }, 350));
      toast("已打开 A4 PDF 打印预览（在打印目标中选择「另存为 PDF」）");
    } else {
      const a = document.createElement("a"); a.href = url; a.download = fileName.replace(/\.pdf$/i, ".print.html"); a.click();
      toast("浏览器拦截了打印窗口，已下载 A4 打印版 HTML");
    }
    setTimeout(() => URL.revokeObjectURL(url), 15000);
  }

  /* ========================================================================
     10B. JONVIS 匠选「实验室检测方案」数据打包 + 原生 PPTX / 16:9 PDF 输出
     ======================================================================== */
  async function resizeDataUrlForPptxAsync(src, maxSide = 1000, quality = 0.88) {
    if (!src) return "";
    try {
      const durl = await toDataUrl(src);
      const img = await loadHtmlImageAsync(durl);
      if (!img) return "";
      const nw = img.naturalWidth || img.width || 1;
      const nh = img.naturalHeight || img.height || 1;
      const sc = Math.min(1, maxSide / Math.max(nw, nh));
      const cw = Math.max(1, Math.round(nw * sc));
      const ch = Math.max(1, Math.round(nh * sc));
      const cv = document.createElement("canvas");
      cv.width = cw; cv.height = ch;
      const ctx = cv.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, cw, ch);
      ctx.drawImage(img, 0, 0, cw, ch);
      return cv.toDataURL("image/jpeg", quality);
    } catch { return ""; }
  }

  function renderLabRepeatabilityChartDataUrl(faceName, faceItems, maxTrials) {
    const repItems = (faceItems || []).filter(x => (x.trials || []).length >= 2 && x.range != null && Number.isFinite(Number(x.range)));
    if (!repItems.length) return "";
    try {
      const W = 1040, H = 316;
      const cv = document.createElement("canvas");
      cv.width = W; cv.height = H;
      const ctx = cv.getContext("2d");

      // 背景与双子图容器
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, W, H);

      const drawPanelBox = (x, y, w, h, title, sub) => {
        ctx.save();
        ctx.fillStyle = "#f8fafc";
        ctx.strokeStyle = "#dce4f0";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#132b4f";
        ctx.font = '700 17px "Microsoft YaHei","Segoe UI",sans-serif';
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        ctx.fillText(title, x + 14, y + 11);
        if (sub) {
          ctx.fillStyle = "#5a6b82";
          ctx.font = '600 13px "Microsoft YaHei","Segoe UI",sans-serif';
          ctx.textAlign = "right";
          ctx.fillText(sub, x + w - 14, y + 14);
        }
        ctx.restore();
      };

      const p1 = { x: 2, y: 2, w: 504, h: H - 4 };
      const p2 = { x: 520, y: 2, w: W - 522, h: H - 4 };

      /* --- 左图：极差 / 占公差百分比横向条形图 --- */
      const usePct = repItems.some(x => x.tolUsagePct != null && Number.isFinite(x.tolUsagePct));
      let barItems = repItems.slice();
      if (barItems.length > 7) {
        barItems.sort((a, b) => (b.tolUsagePct ?? b.range ?? 0) - (a.tolUsagePct ?? a.range ?? 0));
        barItems = barItems.slice(0, 7);
      }
      drawPanelBox(
        p1.x, p1.y, p1.w, p1.h,
        usePct ? `重复性极差占公差比（${maxTrials}次）` : `重复性极差对比（${maxTrials}次）`,
        usePct ? "绿<30% · 橙30-60% · 红>60%" : "单位 mm / °"
      );

      const bx0 = p1.x + 126, bx1 = p1.x + p1.w - 108;
      const bwMax = Math.max(80, bx1 - bx0);
      const by0 = p1.y + 48, by1 = p1.y + p1.h - 24;
      const maxVal = usePct
        ? Math.max(100, ...barItems.map(x => Number(x.tolUsagePct || 0)))
        : Math.max(0.001, ...barItems.map(x => Number(x.range || 0))) * 1.15;

      // 网格与工程安全线
      ctx.save();
      if (usePct) {
        [30, 60, 100].forEach(pct => {
          if (pct > maxVal) return;
          const gx = bx0 + (pct / maxVal) * bwMax;
          ctx.strokeStyle = pct === 100 ? "rgba(217,48,37,0.45)" : (pct === 60 ? "rgba(180,83,9,0.4)" : "rgba(21,128,61,0.35)");
          ctx.lineWidth = 1.2;
          ctx.setLineDash([4, 4]);
          ctx.beginPath(); ctx.moveTo(gx, by0 - 4); ctx.lineTo(gx, by1); ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = "#64748b";
          ctx.font = '600 11px "Consolas","Microsoft YaHei",sans-serif';
          ctx.textAlign = "center";
          ctx.textBaseline = "top";
          ctx.fillText(pct + "%", gx, by1 + 3);
        });
      }
      const stepH = (by1 - by0) / Math.max(1, barItems.length);
      const barH = Math.min(22, Math.max(13, stepH * 0.56));
      barItems.forEach((it, idx) => {
        const cy = by0 + stepH * (idx + 0.5);
        const val = usePct ? Number(it.tolUsagePct || 0) : Number(it.range || 0);
        const frac = clamp(val / maxVal, 0.02, 1);
        const barW = Math.max(4, frac * bwMax);
        const col = it.status === "NG" || (usePct && val >= 60)
          ? "#d93025"
          : (it.status === "RISK" || (usePct && val >= 30) ? "#d97706" : "#1b56b5");

        // 左侧标签
        ctx.fillStyle = "#1e293b";
        ctx.font = '600 13px "Microsoft YaHei","Segoe UI",sans-serif';
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        const lbl = `#${it.index} ${String(it.name || "").slice(0, 7)}`;
        ctx.fillText(lbl, bx0 - 8, cy);

        // 背景槽
        ctx.fillStyle = "#e6edf7";
        ctx.beginPath(); ctx.roundRect(bx0, cy - barH / 2, bwMax, barH, 4); ctx.fill();

        // 实心条
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.roundRect(bx0, cy - barH / 2, barW, barH, 4); ctx.fill();

        // 右侧数值
        ctx.fillStyle = col === "#1b56b5" ? "#132b4f" : col;
        ctx.font = '700 12.5px "Consolas","Microsoft YaHei",sans-serif';
        ctx.textAlign = "left";
        const valTxt = usePct
          ? `${Number(it.range).toFixed(4)} (${Math.round(val)}%)`
          : `${Number(it.range).toFixed(4)}${it.unit || ""}`;
        ctx.fillText(valTxt, bx1 + 8, cy);
      });
      ctx.restore();

      /* --- 右图：焦点项 SPC 时序波动趋势图 --- */
      const scored = repItems.slice().sort((a, b) => {
        const sevA = (a.status === "NG" ? 4 : a.status === "RISK" ? 3 : 0) + (a.outOfTolCount > 0 ? 2 : 0);
        const sevB = (b.status === "NG" ? 4 : b.status === "RISK" ? 3 : 0) + (b.outOfTolCount > 0 ? 2 : 0);
        if (sevA !== sevB) return sevB - sevA;
        if (a.cpk != null && b.cpk != null) return a.cpk - b.cpk;
        return (b.tolUsagePct ?? b.range ?? 0) - (a.tolUsagePct ?? a.range ?? 0);
      });
      const focus = scored[0];
      const trials = (focus.trials || []).map(Number).filter(Number.isFinite);
      const badgeTxt = focus.cpk != null
        ? `Cpk ${focus.cpkText} (${focus.cpkGrade || ""})`
        : `极差 R=${focus.rangeText}${focus.unit || ""}`;
      drawPanelBox(
        p2.x, p2.y, p2.w, p2.h,
        `焦点项 SPC 趋势 · #${focus.index} ${String(focus.name || "").slice(0, 12)}`,
        badgeTxt
      );

      const gx0 = p2.x + 68, gx1 = p2.x + p2.w - 22;
      const gy0 = p2.y + 52, gy1 = p2.y + p2.h - 34;
      const gw = gx1 - gx0, gh = gy1 - gy0;

      const hasTol = focus.lsl != null && focus.usl != null && focus.usl > focus.lsl;
      const tMin = Math.min(...trials), tMax = Math.max(...trials);
      let yLo = hasTol ? Math.min(focus.lsl, tMin) : tMin;
      let yHi = hasTol ? Math.max(focus.usl, tMax) : tMax;
      const pad = Math.max((yHi - yLo) * 0.18, 0.0008);
      yLo -= pad; yHi += pad;
      const mapY = v => gy1 - ((v - yLo) / Math.max(1e-9, yHi - yLo)) * gh;
      const mapX = i => trials.length <= 1 ? (gx0 + gw / 2) : (gx0 + (i / (trials.length - 1)) * gw);

      ctx.save();
      // 图表底框
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 1;
      ctx.fillRect(gx0, gy0, gw, gh);
      ctx.strokeRect(gx0, gy0, gw, gh);

      // 公差绿色安全带 + USL/LSL 虚线
      if (hasTol) {
        const yU = mapY(focus.usl), yL = mapY(focus.lsl);
        ctx.fillStyle = "rgba(16, 185, 129, 0.09)";
        ctx.fillRect(gx0, yU, gw, Math.max(1, yL - yU));

        [[focus.usl, "USL", yU], [focus.lsl, "LSL", yL]].forEach(([val, tag, yy]) => {
          ctx.strokeStyle = "#dc2626";
          ctx.lineWidth = 1.4;
          ctx.setLineDash([5, 4]);
          ctx.beginPath(); ctx.moveTo(gx0, yy); ctx.lineTo(gx1, yy); ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = "#dc2626";
          ctx.font = '700 11px "Consolas","Microsoft YaHei",sans-serif';
          ctx.textAlign = "right";
          ctx.textBaseline = "middle";
          ctx.fillText(val.toFixed(4), gx0 - 6, yy);
        });
      } else {
        [[tMax, mapY(tMax)], [tMin, mapY(tMin)]].forEach(([val, yy]) => {
          ctx.fillStyle = "#64748b";
          ctx.font = '600 11px "Consolas",sans-serif';
          ctx.textAlign = "right";
          ctx.textBaseline = "middle";
          ctx.fillText(val.toFixed(4), gx0 - 6, yy);
        });
      }

      // 均值虚线
      if (focus.mean != null) {
        const yM = mapY(focus.mean);
        ctx.strokeStyle = "#1da1db";
        ctx.lineWidth = 1.3;
        ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.moveTo(gx0, yM); ctx.lineTo(gx1, yM); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "#1b56b5";
        ctx.font = '700 11px "Consolas",sans-serif';
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText("μ " + Number(focus.mean).toFixed(4), gx0 - 6, yM);
      }

      // 折线
      ctx.strokeStyle = "#1b56b5";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      trials.forEach((v, i) => {
        const px = mapX(i), py = mapY(v);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.stroke();

      // 散点 + 超差标红编号
      let ootLabeled = 0;
      trials.forEach((v, i) => {
        const px = mapX(i), py = mapY(v);
        const isOut = hasTol && (v > focus.usl + 1e-9 || v < focus.lsl - 1e-9);
        ctx.beginPath();
        ctx.arc(px, py, isOut ? 5.2 : 3.4, 0, Math.PI * 2);
        ctx.fillStyle = isOut ? "#dc2626" : "#1b56b5";
        ctx.fill();
        if (isOut) {
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = "#ffffff";
          ctx.stroke();
          if (ootLabeled < 4) {
            ootLabeled++;
            ctx.fillStyle = "#dc2626";
            ctx.font = '700 11px "Consolas",sans-serif';
            ctx.textAlign = "center";
            ctx.textBaseline = py < gy0 + 20 ? "top" : "bottom";
            ctx.fillText(`#${i + 1}`, px, py < gy0 + 20 ? py + 7 : py - 7);
          }
        }
      });

      // X 轴标注
      ctx.fillStyle = "#64748b";
      ctx.font = '600 11.5px "Consolas","Microsoft YaHei",sans-serif';
      ctx.textBaseline = "top";
      ctx.textAlign = "left";
      ctx.fillText("#1", gx0, gy1 + 6);
      ctx.textAlign = "center";
      ctx.fillText(`共 ${trials.length} 次连续重复测量（${faceName}）`, gx0 + gw / 2, gy1 + 6);
      ctx.textAlign = "right";
      ctx.fillText(`#${trials.length}`, gx1, gy1 + 6);
      ctx.restore();

      return cv.toDataURL("image/png");
    } catch {
      return "";
    }
  }

  function renderSingleItemSpcChartDataUrl(it) {
    try {
      const trials = (it?.trials || []).map(Number).filter(Number.isFinite);
      if (trials.length < 2) return "";
      const W = 740, H = 264;
      const cv = document.createElement("canvas");
      cv.width = W; cv.height = H;
      const ctx = cv.getContext("2d");
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(1, 1, W - 2, H - 2);

      const hasTol = it.lsl != null && it.usl != null && it.usl > it.lsl;
      let minIdx = 0, maxIdx = 0;
      for (let i = 1; i < trials.length; i++) {
        if (trials[i] < trials[minIdx]) minIdx = i;
        if (trials[i] > trials[maxIdx]) maxIdx = i;
      }
      const dMin = trials[minIdx], dMax = trials[maxIdx];
      const meanV = it.mean != null ? it.mean : (trials.reduce((s, v) => s + v, 0) / trials.length);

      ctx.fillStyle = "#0f172a";
      ctx.font = '700 16px "Microsoft YaHei",sans-serif';
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(`连续 ${trials.length} 次实测波动趋势 (SPC)`, 18, 12);

      // 右上角极值图例（清晰标示 Max / Min / 均值）
      ctx.font = '700 13px "Consolas","Microsoft YaHei",sans-serif';
      ctx.textAlign = "right";
      ctx.fillStyle = "#475569";
      ctx.fillText(`▲ Max #${maxIdx + 1}: ${dMax.toFixed(4)}   ▼ Min #${minIdx + 1}: ${dMin.toFixed(4)}`, W - 18, 14);

      let lo = hasTol ? Math.min(dMin, it.lsl) : dMin;
      let hi = hasTol ? Math.max(dMax, it.usl) : dMax;
      const span = Math.max(1e-5, hi - lo);
      lo -= span * 0.18; hi += span * 0.18;

      const gx0 = 92, gy0 = 44, gx1 = W - 22, gy1 = H - 36;
      const gw = gx1 - gx0, gh = gy1 - gy0;
      const mapX = i => gx0 + (trials.length > 1 ? (i / (trials.length - 1)) * gw : gw / 2);
      const mapY = v => gy1 - ((v - lo) / (hi - lo)) * gh;

      // 网格与公差绿带
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(gx0, gy0, gw, gh);
      if (hasTol) {
        const yU = mapY(it.usl), yL = mapY(it.lsl);
        ctx.fillStyle = "rgba(16, 185, 129, 0.11)";
        ctx.fillRect(gx0, yU, gw, Math.max(2, yL - yU));
        ctx.save();
        ctx.strokeStyle = "#dc2626";
        ctx.lineWidth = 1.4;
        ctx.setLineDash([6, 4]);
        [yU, yL].forEach(yy => { ctx.beginPath(); ctx.moveTo(gx0, yy); ctx.lineTo(gx1, yy); ctx.stroke(); });
        ctx.restore();
        ctx.fillStyle = "#dc2626";
        ctx.font = '700 13px "Consolas",sans-serif';
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText(it.usl.toFixed(4), gx0 - 8, yU);
        ctx.fillText(it.lsl.toFixed(4), gx0 - 8, yL);
      } else {
        ctx.fillStyle = "#64748b";
        ctx.font = '700 13px "Consolas",sans-serif';
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText(dMax.toFixed(4), gx0 - 8, mapY(dMax));
        ctx.fillText(dMin.toFixed(4), gx0 - 8, mapY(dMin));
      }

      // 均值虚线
      const yM = mapY(meanV);
      ctx.save();
      ctx.strokeStyle = "#1b56b5";
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(gx0, yM); ctx.lineTo(gx1, yM); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = "#1b56b5";
      ctx.font = '700 13px "Consolas",sans-serif';
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      if (!hasTol || (Math.abs(yM - mapY(it.usl)) > 15 && Math.abs(yM - mapY(it.lsl)) > 15)) {
        ctx.fillText(meanV.toFixed(4), gx0 - 8, yM);
      }

      // 边框
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 1;
      ctx.strokeRect(gx0, gy0, gw, gh);

      // 折线与数据点（高亮 Max / Min 极值点）
      ctx.beginPath();
      trials.forEach((v, i) => {
        const px = mapX(i), py = mapY(v);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.strokeStyle = "#1b56b5";
      ctx.lineWidth = 2.6;
      ctx.stroke();

      trials.forEach((v, i) => {
        const px = mapX(i), py = mapY(v);
        const isOut = hasTol && (v > it.usl + 1e-9 || v < it.lsl - 1e-9);
        const isExt = i === maxIdx || i === minIdx;
        ctx.beginPath();
        ctx.arc(px, py, isOut ? 5.5 : (isExt ? 5.2 : 3.4), 0, Math.PI * 2);
        ctx.fillStyle = isOut ? "#dc2626" : (i === maxIdx ? "#d97706" : (i === minIdx ? "#0ea5e9" : "#1b56b5"));
        ctx.fill();
        if (isOut || isExt) { ctx.lineWidth = 1.8; ctx.strokeStyle = "#ffffff"; ctx.stroke(); }
      });

      ctx.fillStyle = "#475569";
      ctx.font = '700 13px "Consolas","Microsoft YaHei",sans-serif';
      ctx.textBaseline = "top";
      ctx.textAlign = "left"; ctx.fillText("#1", gx0, gy1 + 9);
      const sigPart = it.stdText && it.stdText !== "—" ? ` · σ ${it.stdText}` : "";
      ctx.textAlign = "center"; ctx.fillText(`均值 ${meanV.toFixed(4)} · Max ${dMax.toFixed(4)} · Min ${dMin.toFixed(4)} · R ${it.rangeText || "—"}${sigPart}`, gx0 + gw / 2, gy1 + 9);
      ctx.textAlign = "right"; ctx.fillText(`#${trials.length}`, gx1, gy1 + 9);
      return cv.toDataURL("image/png");
    } catch {
      return "";
    }
  }

  function buildLabModelSpecPayload(modelInfo, series, sensorOption, fixture, cycle, summary) {
    const serMeta = MODEL_SERIES[series] || MODEL_SERIES.sc;
    const rawSpecs = Array.isArray(modelInfo?.specs) ? modelInfo.specs : [];
    const specs = rawSpecs.map(([k, v]) => ({ key: String(k || ""), val: String(v || "") }));
    if (sensorOption) {
      specs.push({ key: "推荐选配", val: sensorOption });
    }
    specs.push({ key: "分析软件", val: "JONVIS 精密影像测量软件（一键批量 / CAD 导入 / 实时 SPC / Excel·PDF 报表）" });
    specs.push({ key: "电源环境", val: "AC 220V / 50Hz · 推荐运行温度 25±2℃ · 湿度 40%–60% RH" });

    const keynotes = (modelInfo?.keynotes || []).slice(0, 3).map(([val, unit, desc]) => ({
      val: String(val || ""),
      unit: String(unit || ""),
      desc: String(desc || "")
    }));
    const bento = (serMeta?.bento || []).slice(0, 3).map(([no, title, desc]) => ({
      no: String(no || ""),
      title: String(title || ""),
      desc: String(desc || "")
    }));

    const configRows = series === "ec"
      ? [
          { item: `${modelInfo?.code || "JX-EC"} 影像测量主机`, spec: `${modelInfo?.rangeShort || "三轴 CNC 行程"} · 花岗岩高稳基台 + 0.5 μm 光栅尺`, qty: "1 套", kind: "标配" },
          { item: "光学成像与变倍模组", spec: "高分辨率工业相机 + 自动变倍远心物镜", qty: "1 套", kind: "标配" },
          { item: "程控复合照明系统", spec: "八分区独立程控环形上光源 + 准直平行底光", qty: "1 套", kind: "标配" },
          { item: "JONVIS 影像测量软件", spec: "自动寻边、CAD 导入编程、OK/NG 判定与 SPC 报表", qty: "1 套", kind: "标配" },
          { item: "工控主机与标准标定片", spec: "高性能工控机 + 高清显示器 + 玻璃标准标定板", qty: "1 套", kind: "标配" },
          { item: sensorOption ? sensorOption : "3D 测高 / 专用限位治具", spec: sensorOption ? "2D + Z 轴高度/段差同步复合测量" : fixture, qty: "按需", kind: "选配" }
        ]
      : (series === "spt"
        ? [
            { item: `${modelInfo?.code || "WTX-SPT"} 精密 3D 平台主机`, spec: `${modelInfo?.rangeShort || "精密移动行程"} · 天然花岗岩大理石抗震基台`, qty: "1 套", kind: "标配" },
            { item: "3D 轮廓 / 光谱共焦传感模组", spec: "高速激光三角 / 共焦位移传感器，Z 轴微米级精度", qty: "1 套", kind: "标配" },
            { item: "精密运动控制与伺服模组", spec: "高重复定位直线模组 + 多工位自动扫描控制", qty: "1 套", kind: "标配" },
            { item: "JONVIS 3D 点云分析软件", spec: "实时点云/深度图、平面度/段差/共面度与报表导出", qty: "1 套", kind: "标配" },
            { item: "工控系统与标准量块", spec: "高性能工控机 + 高清显示器 + 标准台阶校对块", qty: "1 套", kind: "标配" },
            { item: sensorOption ? sensorOption : "专用载具 / 产线对接", spec: sensorOption ? sensorOption : `${fixture} · 支持 MES / PLC-IO 通讯`, qty: "按需", kind: "选配" }
          ]
        : [
            { item: `${modelInfo?.code || "JX-SCC100X80-19X16"} 闪测仪主机`, spec: `${modelInfo?.rangeShort || "双远心大视野"} · 超白光学载物玻璃 + CNC 一键触发`, qty: "1 套", kind: "标配" },
            { item: "双远心光学镜头与工业相机", spec: modelInfo?.accShort ? `示值精度 ${modelInfo.accShort}，超低畸变四级消色差光路` : "双远心超低畸变镜头 + 高分辨率工业相机", qty: "1 套", kind: "标配" },
            { item: "平行背光 + 环形表面光源", spec: "高准直平行底光 + 程控表面正光（支持多角度消影）", qty: "1 套", kind: "标配" },
            { item: "JONVIS 一键闪测软件", spec: "工件任意摆放自动定位、批量多件全测、实时 SPC 与报表", qty: "1 套", kind: "标配" },
            { item: "一体化工控与标准标定板", spec: "内置工控系统 + 24\" 显示器 + 精密玻璃标准标定片", qty: "1 套", kind: "标配" },
            { item: sensorOption ? sensorOption : "专用定位工装 / 产线通讯", spec: sensorOption ? sensorOption : `${fixture} · 可扩展 MES / PLC 信号输出`, qty: "按需", kind: "选配" }
          ]);

    const selectionReasons = [
      `视野与精度匹配：${modelInfo?.rangeShort || "视野覆盖工件"}，精度 ${modelInfo?.accShort || "微米级"}，满足本件${summary.tightestTolText !== "—" ? `最严 ${summary.tightestTolText} 公差` : "全轮廓尺寸"}检测需求`,
      `节拍与装夹高效：实测节拍 ${cycle}，${fixture}，显著降低人工抽检误差与换型时间`,
      summary.maxRangeText !== "—"
        ? `实测稳定性验证：实验室连续实测最大极差 ${summary.maxRangeText}${series !== "ec" && summary.avgCpkText !== "—" ? `，平均 Cpk ${summary.avgCpkText}` : ""}，数据清晰可追溯`
        : `扩展与追溯完备：支持自动导出 Excel / PDF / 质检报表，并可平滑对接产线 MES / PLC`
    ];

    return {
      title: modelInfo?.title || modelInfo?.code || "",
      slogan: modelInfo?.slogan || "",
      badge: modelInfo?.badge || "",
      rangeShort: modelInfo?.rangeShort || "",
      accShort: modelInfo?.accShort || "",
      cycleShort: modelInfo?.cycleShort || cycle,
      fitScene: modelInfo?.fitScene || "",
      summary: modelInfo?.summary || "",
      keynotes,
      specs,
      bento,
      configRows,
      selectionReasons
    };
  }

  function buildLabItemConclusionLine(it, series) {
    const unit = it.unit || detectUnit(it.name) || "mm";
    const equipShort = series === "ec" ? "二次元" : (series === "spt" ? "3D平台" : "闪测仪");
    const namePart = it.name ? `（${it.name}）` : "";
    if (it.status === "UNMEAS") {
      return `零件尺寸${it.index}${namePart}为 2D 光学不可测特征，建议选配光谱共焦传感器或专用测头`;
    }
    const trials = it.trials || [];
    const val = it.mean != null ? it.mean : it.actual;
    const valTxt = val != null && !Number.isNaN(Number(val)) ? Number(val).toFixed(4) : "—";
    if (trials.length >= 2 && it.range != null && !Number.isNaN(Number(it.range))) {
      const rng = Number(it.range);
      const rngTxt = rng < 0.001 ? rng.toFixed(4) : rng.toFixed(3);
      return `零件尺寸${it.index}${namePart}实测均值 ${valTxt}${unit}，视觉检测误差（极差）约 ${rngTxt}${unit}`;
    }
    return `零件尺寸${it.index}${namePart}的${equipShort}测量值为 ${valTxt}${unit}`;
  }

  async function buildLabProposalPayloadAsync() {
    const customer = (cs.meta.customer || "").trim() || "客户";
    const sample = (cs.meta.sample || "").trim() || "精密零件";
    const engineer = (cs.meta.engineer || "").trim() || "应用工程师";
    const dateRaw = (cs.meta.date || new Date().toISOString().slice(0, 10)).trim();
    const date = dateRaw.replace(/-/g, ".");
    const modelKey = resolveModelKey(cs.meta.model);
    const modelInfo = MODELS_DB[modelKey] || Object.values(MODELS_DB)[0];
    const series = (modelInfo?.series || "sc").toLowerCase();
    const seriesLabel = series === "ec" ? "高精度二次元影像测量仪" : (series === "spt" ? "大理石精密3D测量平台" : "一键式闪测仪");
    const equipShort = series === "ec" ? "二次元" : (series === "spt" ? "3D测量平台" : "闪测仪");

    const proposalTitle = (cs.meta.labTitle || "").trim() || `${customer} ${sample}${equipShort}尺寸检测方案`;
    const fixture = (cs.meta.fixture || "").trim() || "免定制工装，直接平放载物玻璃";
    const cycle = (cs.meta.cycle || "").trim() || (modelInfo?.cycleShort || "≤ 2.5 s / 件");
    const sensorOption = (cs.meta.labSensor || "").trim();
    const labNote = (cs.meta.labNote || "").trim();
    const includeAppendix = cs.meta.labIncludeAppendix !== false;

    const reqRaw = (cs.meta.labReq || "").trim();
    const requirementBullets = reqRaw
      ? reqRaw.split(/[;；\n]+/).map(s => s.trim()).filter(Boolean)
      : [hasBlueprint() ? "依据图纸测量关键尺寸" : "依据客户需求测量尺寸"];

    const bpSrc = await toDataUrl(cs.left.src);
    const bpImg = await loadHtmlImageAsync(bpSrc);
    const bpBase = bpImg ? createRotatedBaseForPdf(bpImg, { rot: cs.left.rot || 0, flipX: !!cs.left.flipX, bg: "#ffffff", maxSide: 1400 }) : null;

    const faces = [];
    const allItemsFlat = [];
    let gIdx = 0;

    for (let vi = 0; vi < cs.views.length; vi++) {
      const v = cs.views[vi];
      const shotRaw = await toDataUrl(v.right?.src || (v.shots?.[0]?.src || ""));
      const shotImg = await loadHtmlImageAsync(shotRaw);
      const rightBase = shotImg
        ? createRotatedBaseForPdf(shotImg, { rot: v.right?.rot || 0, flipX: !!v.right?.flipX, jx: v.jx || null, bg: "#0f172a", maxSide: 2200 })
        : null;

      // 预缓存本面其他截图（若个别测项绑定了其他 shotId）
      const extraShotBases = {};
      const faceItems = [];
      for (const it of (v.items || [])) {
        gIdx++;
        const unit = it.unit || detectUnit(it.name) || "mm";
        const hasNom = it.nom != null && it.nom !== "" && !Number.isNaN(Number(it.nom));
        const hasUp = it.up != null && it.up !== "" && !Number.isNaN(Number(it.up));
        const hasLow = it.low != null && it.low !== "" && !Number.isNaN(Number(it.low));
        const cap = computeItemCapability(it);
        const autoDesc = buildItemAutoDescription({ ...it, viewName: v.name || `面${vi + 1}` }, { isEc: series === "ec" });
        const val = cap.mean != null ? cap.mean : (it.mean != null ? it.mean : it.actual);
        const valTxt = (val != null && !Number.isNaN(Number(val))) ? Number(val).toFixed(4) : "—";
        const nomTxt = hasNom ? Number(it.nom).toFixed(4) : "—";
        let tolTxt = "—";
        let tolBandWidth = null;
        if (hasUp || hasLow) {
          const uNum = hasUp ? Number(it.up) : 0;
          const lNum = hasLow ? (Number(it.low) > 0 ? -Number(it.low) : Number(it.low)) : 0;
          if (Math.abs(uNum + lNum) < 1e-6 && uNum > 0) {
            tolTxt = `±${uNum.toFixed(3)}`;
          } else {
            tolTxt = `+${uNum.toFixed(3)} / ${lNum.toFixed(3)}`;
          }
          if (uNum - lNum > 1e-9) tolBandWidth = uNum - lNum;
        }
        const trialsClean = (it.trials || []).map(Number).filter(Number.isFinite);
        const hasRep = trialsClean.length >= 2;
        const rngNum = hasRep && cap.range != null ? cap.range : null;
        const rngTxt = rngNum != null ? rngNum.toFixed(4) : "—";
        const minTxt = cap.min != null && Number.isFinite(cap.min) ? cap.min.toFixed(4) : "—";
        const maxTxt = cap.max != null && Number.isFinite(cap.max) ? cap.max.toFixed(4) : "—";
        const minMaxTxt = hasRep && minTxt !== "—" && maxTxt !== "—" ? `${minTxt}~${maxTxt}` : "—";
        const stdTxt = cap.std != null && Number.isFinite(cap.std) ? cap.std.toFixed(4) : "—";
        const sixSigmaTxt = cap.sigma6 != null && Number.isFinite(cap.sigma6) ? cap.sigma6.toFixed(4) : "—";
        const cpTxt = cap.cpStr || "—";
        const lslTxt = cap.lsl != null && Number.isFinite(cap.lsl) ? cap.lsl.toFixed(4) : "—";
        const uslTxt = cap.usl != null && Number.isFinite(cap.usl) ? cap.usl.toFixed(4) : "—";
        const devTxt = cap.dev != null && Number.isFinite(cap.dev) ? `${cap.dev >= 0 ? "+" : ""}${cap.dev.toFixed(4)}` : "—";
        const tolUsagePct = (tolBandWidth && rngNum != null)
          ? (rngNum / tolBandWidth) * 100
          : (it.tolUsagePct != null && Number.isFinite(Number(it.tolUsagePct)) ? Number(it.tolUsagePct) : null);
        const tolUsageTxt = tolUsagePct != null ? `${tolUsagePct.toFixed(1)}%` : "—";
        const cpkTxt = series === "ec" ? "—" : (cap.cpkStr || "—");
        const cpkGrade = series === "ec" ? "" : (cap.grade ? cap.grade.label : "");

        let cleanLabNote = String(it.note || "").trim();
        if (/^\d+\s*次均值\s*[\d.\-]+/.test(cleanLabNote)) {
          const parts = cleanLabNote.split(/[；;]/).map(s => s.trim()).filter(Boolean);
          cleanLabNote = parts.slice(1).join("；").replace(/[。；;]+$/, "");
        } else if (/^实测\s*[\d.\-]+[^；;。]*偏差/.test(cleanLabNote) || cleanLabNote === "待绑定实测数据。") {
          cleanLabNote = "";
        }

        const st = it.status || (hasNom ? "OK" : "INFO");
        const stLabel = st === "OK" ? "OK" : (st === "RISK" ? "风险" : (st === "NG" ? "NG" : (st === "UNMEAS" ? "不可测" : "实测")));

        // 局部高清放大切片（用于「逐项测点局部高清放大对照页」，清晰体现每项测的哪里！）
        let itemShotBase = rightBase;
        if (it.shotId && it.shotId !== v.activeShotId) {
          if (extraShotBases[it.shotId] === undefined) {
            const sh = (v.shots || []).find(s => s.id === it.shotId);
            if (sh?.src) {
              const shRaw = await toDataUrl(sh.src);
              const shImg = await loadHtmlImageAsync(shRaw);
              extraShotBases[it.shotId] = shImg
                ? createRotatedBaseForPdf(shImg, { rot: v.right?.rot || 0, flipX: !!v.right?.flipX, jx: null, bg: "#0f172a", maxSide: 1400 })
                : rightBase;
            } else {
              extraShotBases[it.shotId] = rightBase;
            }
          }
          itemShotBase = extraShotBases[it.shotId] || rightBase;
        }
        const dualCrop = !!(bpBase && it.leftPin && itemShotBase && it.rightPin);
        const leftCropDataUrl = (bpBase && it.leftPin)
          ? bakeItemLocationCropForPdf({ baseObj: bpBase, pin: it.leftPin, index: gIdx, status: st, outW: dualCrop ? 520 : 960, outH: 620, bg: "#ffffff" })
          : "";
        const rightCropDataUrl = (itemShotBase && it.rightPin)
          ? bakeItemLocationCropForPdf({ baseObj: itemShotBase, pin: it.rightPin, index: gIdx, status: st, outW: dualCrop ? 520 : 960, outH: 620, bg: "#0f172a" })
          : "";
        const itemChartDataUrl = hasRep
          ? renderSingleItemSpcChartDataUrl({ trials: trialsClean, lsl: cap.lsl, usl: cap.usl, mean: cap.mean, rangeText: rngTxt, stdText: stdTxt, unit })
          : "";

        const rec = {
          index: gIdx,
          faceName: v.name || `面${vi + 1}`,
          name: it.name || `尺寸${gIdx}`,
          unit,
          hasNominal: hasNom,
          nomText: nomTxt,
          tolText: tolTxt,
          tolBandWidth,
          actualText: valTxt,
          devText: devTxt,
          minText: minTxt,
          maxText: maxTxt,
          minMaxText: minMaxTxt,
          stdText: stdTxt,
          sixSigmaText: sixSigmaTxt,
          cpText: cpTxt,
          lslText: lslTxt,
          uslText: uslTxt,
          rangeText: rngTxt,
          tolUsagePct,
          tolUsageText: tolUsageTxt,
          cpk: series === "ec" ? null : cap.cpk,
          cpkText: cpkTxt,
          cpkGrade,
          status: st,
          statusLabel: stLabel,
          outOfTolCount: it.outOfTolCount || 0,
          locShort: autoDesc.locShort || "全景面",
          actionShort: cleanLabNote || autoDesc.actionShort || "",
          note: cleanLabNote,
          trials: trialsClean,
          lsl: cap.lsl,
          usl: cap.usl,
          mean: cap.mean,
          actual: it.actual,
          range: rngNum,
          leftPin: it.leftPin || null,
          rightPin: it.rightPin || null,
          leftCropDataUrl,
          rightCropDataUrl,
          itemChartDataUrl
        };
        rec.conclusionLine = buildLabItemConclusionLine(rec, series);
        faceItems.push(rec);
        allItemsFlat.push(rec);
      }

      const leftPins = faceItems.filter(x => x.leftPin).map(x => ({ index: x.index, status: x.status, pin: x.leftPin }));
      const rightPins = faceItems.filter(x => x.rightPin).map(x => ({ index: x.index, status: x.status, pin: x.rightPin }));

      const realCamShotLab = v.jx?.isStageCoords
        ? (v.shots || []).find(s => s.src && !/^二次元全视野矢量图_/.test(s.name || ""))
        : null;
      const realCamLabUrl = realCamShotLab ? await toDataUrl(realCamShotLab.src) : "";
      const bakedBp = bpBase ? await bakeAnnotatedImageForPdf({ baseObj: bpBase, pins: leftPins, bg: "#ffffff" }) : "";
      const bakedShot = rightBase ? await bakeAnnotatedImageForPdf({ baseObj: rightBase, pins: rightPins, jx: v.jx || null, bg: "#0f172a", autoCropSmall: true, insetShotSrc: realCamLabUrl, insetLabel: "二次元镜头实拍" }) : "";
      const samplePhoto = v.samplePhoto ? await resizeDataUrlForPptxAsync(v.samplePhoto, 960, 0.88) : "";

      const faceMaxTrials = v.maxTrials || faceItems.reduce((m, x) => Math.max(m, (x.trials || []).length), 0);
      const okCnt = faceItems.filter(x => x.status === "OK").length;
      const riskCnt = faceItems.filter(x => x.status === "RISK").length;
      const ngCnt = faceItems.filter(x => x.status === "NG").length;
      const unmeasCnt = faceItems.filter(x => x.status === "UNMEAS").length;
      const judgedCnt = okCnt + riskCnt + ngCnt;
      const facePassTxt = judgedCnt > 0 ? `${((okCnt / judgedCnt) * 100).toFixed(1)}% (${okCnt}/${judgedCnt})` : `${faceItems.length} 项已测`;
      const fRanges = faceItems.filter(x => x.range != null && x.unit !== "°").map(x => x.range);
      const fRangesAny = faceItems.filter(x => x.range != null).map(x => ({ r: x.range, u: x.unit }));
      const fMaxRngObj = fRanges.length
        ? { r: Math.max(...fRanges), u: "mm" }
        : (fRangesAny.length ? fRangesAny.reduce((a, b) => b.r > a.r ? b : a) : null);
      const faceMaxRngTxt = fMaxRngObj ? `${fMaxRngObj.r.toFixed(4)} ${fMaxRngObj.u}` : "—";
      const fCpks = series === "ec" ? [] : faceItems.filter(x => x.cpk != null && Number.isFinite(x.cpk)).map(x => x.cpk);
      const fMinCpk = fCpks.length ? Math.min(...fCpks) : null;
      const faceMinCpkTxt = fMinCpk != null ? (fMinCpk > 9.99 ? ">9.99" : fMinCpk.toFixed(2)) : "—";
      const fTols = faceItems.filter(x => x.tolBandWidth != null && x.unit !== "°").map(x => x.tolBandWidth);
      const faceTightTol = fTols.length ? `±${(Math.min(...fTols) / 2).toFixed(3)} mm` : "—";

      const opticalNotes = series === "ec"
        ? [
            "成像光路：高分辨率工业相机 + 自动变倍远心物镜，自动对焦提取同一平面轮廓边缘",
            "打光策略：八分区独立程控环形表面光 + 准直背光组合，消除金属反光与阴影干扰",
            `装夹定位：${fixture}（同一程序重复测量需保持基准面一致）`
          ]
        : (series === "spt"
          ? [
              "成像原理：高速激光三角 / 光谱共焦 3D 扫描，同步输出高精度点云与深度图",
              "抗噪策略：硬件内置滤波算法抑制高反光噪点，精准提取平面度与台阶段差",
              `装夹定位：${fixture}（花岗岩大理石平台保障微米级扫描基准）`
            ]
          : [
              "成像光路：四级消色差双远心光学镜头，消除透视畸变，工件位置微变不影响倍率",
              "打光策略：准直平行底光清晰勾勒外轮廓，台阶与表面特征联动环形正光精准寻边",
              `装夹定位：${fixture}（支持工件任意角度平放，按 OPEN 键秒级出全项）`
            ]);

      const chartImageDataUrl = renderLabRepeatabilityChartDataUrl(v.name || `面${vi + 1}`, faceItems, faceMaxTrials);

      faces.push({
        index: vi + 1,
        name: v.name || `面${vi + 1}`,
        samplePhotoDataUrl: samplePhoto,
        annotatedBlueprintDataUrl: bakedBp || bakedShot,
        annotatedShotDataUrl: bakedShot || bakedBp,
        chartImageDataUrl,
        maxTrials: faceMaxTrials,
        okCount: okCnt,
        riskCount: riskCnt,
        ngCount: ngCnt,
        unmeasCount: unmeasCnt,
        passRateText: facePassTxt,
        maxRangeText: faceMaxRngTxt,
        minCpkText: faceMinCpkTxt,
        tightestTolText: faceTightTol,
        opticalNotes,
        items: faceItems.map(x => ({
          index: x.index,
          faceName: x.faceName,
          name: x.name,
          unit: x.unit,
          hasNominal: x.hasNominal,
          nomText: x.nomText,
          tolText: x.tolText,
          actualText: x.actualText,
          devText: x.devText,
          minText: x.minText,
          maxText: x.maxText,
          minMaxText: x.minMaxText,
          stdText: x.stdText,
          sixSigmaText: x.sixSigmaText,
          cpText: x.cpText,
          lslText: x.lslText,
          uslText: x.uslText,
          rangeText: x.rangeText,
          tolUsageText: x.tolUsageText,
          cpkText: x.cpkText,
          cpkGrade: x.cpkGrade,
          status: x.status,
          statusLabel: x.statusLabel,
          locShort: x.locShort,
          actionShort: x.actionShort,
          conclusionLine: x.conclusionLine,
          note: x.note,
          leftCropDataUrl: x.leftCropDataUrl,
          rightCropDataUrl: x.rightCropDataUrl,
          itemChartDataUrl: x.itemChartDataUrl || "",
          trials: x.trials,
          lsl: x.lsl,
          usl: x.usl
        }))
      });
    }

    // 全项目综合汇总 KPI（用于目录页 KPI 总览条 + 综合结论选型页）
    const totalItems = allItemsFlat.length;
    const maxTrialsAll = faces.reduce((m, f) => Math.max(m, f.maxTrials || 0), 0);
    const okAll = allItemsFlat.filter(x => x.status === "OK").length;
    const riskAll = allItemsFlat.filter(x => x.status === "RISK").length;
    const ngAll = allItemsFlat.filter(x => x.status === "NG").length;
    const unmeasAll = allItemsFlat.filter(x => x.status === "UNMEAS").length;
    const infoAll = allItemsFlat.filter(x => x.status === "INFO").length;
    const judgedAll = okAll + riskAll + ngAll;
    const passRateText = judgedAll > 0
      ? `${((okAll / judgedAll) * 100).toFixed(1)}%（${okAll}/${judgedAll} 合格）`
      : `${totalItems} 项已完成实测`;
    const mmRanges = allItemsFlat.filter(x => x.range != null && x.unit !== "°").map(x => x.range);
    const allRanges = allItemsFlat.filter(x => x.range != null).map(x => ({ r: x.range, u: x.unit }));
    const maxRngObj = mmRanges.length
      ? { r: Math.max(...mmRanges), u: "mm" }
      : (allRanges.length ? allRanges.reduce((a, b) => b.r > a.r ? b : a) : null);
    const maxRangeText = maxRngObj ? `${maxRngObj.r.toFixed(4)} ${maxRngObj.u}` : "—";
    const avgRangeText = mmRanges.length
      ? `${(mmRanges.reduce((s, v) => s + v, 0) / mmRanges.length).toFixed(4)} mm`
      : "—";
    const finiteCpks = series === "ec" ? [] : allItemsFlat.filter(x => x.cpk != null && Number.isFinite(x.cpk)).map(x => Math.min(x.cpk, 9.99));
    const avgCpk = finiteCpks.length ? finiteCpks.reduce((s, v) => s + v, 0) / finiteCpks.length : null;
    const minCpk = finiteCpks.length ? Math.min(...finiteCpks) : null;
    const cpkGradeOf = v => v >= 1.67 ? "卓越" : (v >= 1.33 ? "充足" : (v >= 1.0 ? "临界" : "不足"));
    const avgCpkText = avgCpk != null ? `${avgCpk.toFixed(2)}（${cpkGradeOf(avgCpk)}）` : "—";
    const minCpkText = minCpk != null ? `${minCpk.toFixed(2)}（${cpkGradeOf(minCpk)}）` : "—";
    const usageAll = allItemsFlat.map(x => x.tolUsagePct).filter(v => v != null && Number.isFinite(v));
    const maxTolUsageText = usageAll.length ? `${Math.round(Math.max(...usageAll))}%` : "—";
    const mmTols = allItemsFlat.filter(x => x.tolBandWidth != null && x.unit !== "°").map(x => x.tolBandWidth);
    const tightestTolText = mmTols.length ? `±${(Math.min(...mmTols) / 2).toFixed(3)} mm` : "—";

    const issueItems = allItemsFlat.filter(x => x.status === "NG" || x.status === "RISK" || x.status === "UNMEAS");
    const overallHeadline = judgedAll > 0
      ? `本次实验共评估 ${faces.length} 个测量面 / ${totalItems} 项尺寸${maxTrialsAll >= 2 ? `（连续 ${maxTrialsAll} 次重复）` : ""}：${okAll} 项稳定合格${riskAll ? `、${riskAll} 项风险/偶超` : ""}${ngAll ? `、${ngAll} 项超差` : ""}${unmeasAll ? `、${unmeasAll} 项需 3D/选配` : ""}${maxRangeText !== "—" ? `，最大极差 ${maxRangeText}` : ""}。`
      : `本次实验共完成 ${faces.length} 个测量面 / ${totalItems} 项特征实测${maxTrialsAll >= 2 ? `（${maxTrialsAll} 次重复，最大极差 ${maxRangeText}）` : ""}，未提供图纸公差真值，实际误差需结合产线标准判定。`;

    const riskRecommendation = issueItems.length
      ? `重点关注：${issueItems.slice(0, 4).map(x => `#${x.index} ${x.name}${x.outOfTolCount ? `(${x.outOfTolCount}次超差)` : `(${x.statusLabel})`}`).join("、")}${issueItems.length > 4 ? ` 等共 ${issueItems.length} 项` : ""}；建议量产前复核装夹基准贴平度与表面正光边缘阈值。`
      : (judgedAll > 0
        ? `全部 ${okAll} 项受评尺寸均稳定落于图纸公差带内，${modelInfo?.code || modelKey} 可直接导入产线一键批量全检。`
        : `设备边缘抓取清晰稳定，建议结合客户图纸公差带进一步确认验收阈值与首件比对标准。`);

    const summary = {
      totalFaces: faces.length,
      totalItems,
      maxTrials: maxTrialsAll,
      okCount: okAll,
      riskCount: riskAll,
      ngCount: ngAll,
      unmeasCount: unmeasAll,
      infoCount: infoAll,
      passRateText,
      maxRangeText,
      avgRangeText,
      avgCpkText,
      minCpkText,
      maxTolUsageText,
      tightestTolText,
      overallHeadline,
      riskRecommendation
    };

    const modelSpec = buildLabModelSpecPayload(modelInfo, series, sensorOption, fixture, cycle, summary);

    const principleSummary = series === "ec"
      ? "使用二次元自动对焦光学系统，对同一平面外形尺寸进行自动边缘提取，快速完成尺寸、角度、直径等测量。"
      : (series === "spt"
        ? "基于激光三角 3D 轮廓扫描原理，自动获取高精度点云与深度数据，完成平面度、高度差及复杂外形尺寸测量。"
        : "使用一键式闪测仪双远心光学系统，工件平放载物台即可自动提取全轮廓边缘，秒级完成尺寸、直径与角度等批量测量。");

    return {
      customer, sample, engineer, date,
      modelCode: modelInfo?.code || modelKey,
      modelSeries: series,
      modelTitle: modelInfo?.title || modelKey,
      modelSeriesLabel: seriesLabel,
      proposalTitle,
      subtitle: `为${sample}尺寸检测提供清晰\n可复现的影像测量方案`,
      cycle, fixture, requirementBullets, sensorOption, principleSummary, labNote,
      consistencyNote: "同一程序重复使用时需确保零件一致性",
      includeAppendix,
      hasBlueprint: hasBlueprint(),
      modelPosterDataUrl: "",
      summary,
      modelSpec,
      faces
    };
  }

  async function buildLabProposalPdfHtmlAsync(prePayload = null) {
    const p = prePayload || await buildLabProposalPayloadAsync();
    const [
      coverBg, logoW, logoB, div1, div2, div3, envBg,
      hwScL, hwScR, hwEcL, hwEcR, posterSc, posterEc, posterSpt
    ] = await Promise.all([
      loadJonvisAssetDataUrlAsync("cover-building.jpg"),
      loadJonvisAssetDataUrlAsync("logo-white.png"),
      loadJonvisAssetDataUrlAsync("logo-blue.png"),
      loadJonvisAssetDataUrlAsync("divider-01.jpg"),
      loadJonvisAssetDataUrlAsync("divider-02.jpg"),
      loadJonvisAssetDataUrlAsync("divider-03.jpg"),
      loadJonvisAssetDataUrlAsync("env-banner.jpg"),
      loadJonvisAssetDataUrlAsync("hw-sc-left.png"),
      loadJonvisAssetDataUrlAsync("hw-sc-right.png"),
      loadJonvisAssetDataUrlAsync("hw-ec-left.jpg"),
      loadJonvisAssetDataUrlAsync("hw-ec-right.jpg"),
      loadJonvisAssetDataUrlAsync("poster-sc.jpg"),
      loadJonvisAssetDataUrlAsync("poster-ec.jpg"),
      loadJonvisAssetDataUrlAsync("poster-spt.jpg")
    ]);

    const appendixImgs = p.includeAppendix
      ? await Promise.all([1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => loadJonvisAssetDataUrlAsync(`appendix-0${i}.webp`)))
      : [];

    const cnNum = n => (["", "一", "二", "三", "四", "五", "六", "七", "八", "九", "十"][n] || String(n));
    const trunc = (s, n) => { const t = String(s || ""); return t.length <= n ? t : t.slice(0, n - 1) + "…"; };
    const chunkArr = (arr, sz) => {
      if (!arr || !arr.length) return [[]];
      const out = [];
      for (let i = 0; i < arr.length; i += sz) out.push(arr.slice(i, i + sz));
      return out;
    };
    const stCls = st => st === "OK" ? "st-ok" : (st === "RISK" ? "st-risk" : ((st === "NG" || st === "UNMEAS") ? "st-ng" : "st-info"));
    const posterSrc = p.modelSeries === "ec" ? posterEc : (p.modelSeries === "spt" ? posterSpt : posterSc);
    const shortPrinciple = p.modelSeries === "ec"
      ? "使用二次元自动对焦，对同一平面外形进行自动边缘提取。"
      : (p.modelSeries === "spt" ? "基于激光 3D 轮廓扫描原理，输出高精度点云与高度尺寸。" : "使用一键式闪测仪双远心光学系统，对平面轮廓自动提取测量。");

    const sum = p.summary || {
      totalFaces: Math.max(1, (p.faces || []).length), totalItems: 0, maxTrials: 0,
      okCount: 0, riskCount: 0, ngCount: 0, unmeasCount: 0,
      passRateText: "—", maxRangeText: "—", avgRangeText: "—", avgCpkText: "—", minCpkText: "—", tightestTolText: "—",
      overallHeadline: "", riskRecommendation: ""
    };
    const ms = p.modelSpec || { keynotes: [], specs: [], bento: [], configRows: [], selectionReasons: [] };
    const faces = p.faces.length ? p.faces : [{ index: 1, name: "正面", items: [], maxTrials: 0, opticalNotes: [] }];

    let pageNo = 0;
    const slides = [];
    const chrome = (kicker, title, bodyHtml, opts = {}) => {
      pageNo++;
      const idAttr = opts.id ? ` id="${esc(opts.id)}"` : "";
      return `<section class="slide std"${idAttr}>
        <div class="top-cyan"></div>
        <div class="std-hd">
          <div>
            <div class="kicker">${esc(kicker)}</div>
            <h2 class="stitle">${esc(title)}</h2>
            <div class="cyan-bar"></div>
          </div>
          <div class="hd-r">${logoB ? `<img class="hd-logo" src="${logoB}" alt="JONVIS"/>` : ""}</div>
        </div>
        <div class="std-body">${bodyHtml}</div>
        <div class="std-ft"><span>浙江匠选科技有限公司｜专注自动化领域16年</span><span>${String(pageNo).padStart(2, "0")}</span></div>
      </section>`;
    };
    const divider = (no, titleHtml, en, sub, photo, id = "") => {
      pageNo++;
      const idAttr = id ? ` id="${esc(id)}"` : "";
      return `<section class="slide div-slide"${idAttr}>
        <div class="div-l">
          <div class="div-vline"></div>
          <div class="div-cnt">
            <div class="div-no">${esc(no)}</div>
            <div class="div-t">${titleHtml}</div>
            <div class="div-en">${esc(en)}</div>
            <div class="div-sub">${esc(sub)}</div>
            <div class="div-hbar"></div>
          </div>
          ${logoW ? `<img class="div-logo" src="${logoW}" alt="JONVIS"/>` : ""}
        </div>
        <div class="div-r">${photo ? `<img src="${photo}" alt=""/>` : ""}</div>
      </section>`;
    };

    // 1. 封面
    pageNo++;
    slides.push(`<section class="slide cover-slide" id="slide-cover">
      ${coverBg ? `<img class="cover-bg" src="${coverBg}" alt=""/>` : ""}
      <div class="cover-cnt">
        ${logoW ? `<img class="cover-logo" src="${logoW}" alt="JONVIS"/>` : ""}
        <div class="cover-en">MEASUREMENT SOLUTION</div>
        <h1 class="cover-h1" style="font-size:${p.proposalTitle.length > 18 ? 44 : 52}px;">${esc(p.proposalTitle)}</h1>
        <div class="cover-bar"></div>
        <div class="cover-sub">${esc(p.subtitle).replace(/\n/g, "<br/>")}</div>
        <div class="cover-meta">
          <div class="cm-hi">推荐机型：<b>${esc(p.modelCode)}</b>（${esc(p.modelSeriesLabel)}）</div>
          <div>检测规模：${sum.totalFaces} 个测量面 · ${sum.totalItems} 项尺寸${sum.maxTrials >= 2 ? `（${sum.maxTrials} 次重复实测）` : ""}</div>
          <div>工程师：<b>${esc(p.engineer)}</b> &nbsp;&nbsp;&nbsp; 方案日期：${esc(p.date)}</div>
        </div>
      </div>
    </section>`);

    // 2. 方案总目录占位（全部章节页码确定后再精准回填跳转链接与页码！）
    const tocSlideIdx = slides.length;
    pageNo++;
    const tocPageNo = pageNo;
    slides.push("");

    // 3. Divider 01
    const sec01PageNo = pageNo + 1;
    slides.push(divider("01", "客户样品图片和<br/>客户检测需求", "SAMPLE & REQUIREMENT", "客户样品、图纸与重点检测尺寸", div1, "slide-sec01"));

    // 4. 每面样品与检测需求（填实右侧概况与重点测项清单）
    for (const f of faces) {
      const sampleImg = f.samplePhotoDataUrl || f.annotatedShotDataUrl || f.annotatedBlueprintDataUrl || "";
      const bpImg = f.annotatedBlueprintDataUrl || f.annotatedShotDataUrl || "";
      const cap = faces.length > 1 ? `样品${cnNum(f.index)}｜${esc(p.sample)}<br/>（${esc(f.name)}）` : `样品一｜${esc(p.sample)}`;
      const trialMeta = f.maxTrials >= 2 ? `${f.maxTrials} 次重复` : "单次精测";
      const tolMeta = f.tightestTolText && f.tightestTolText !== "—" ? `最严 ${f.tightestTolText}` : "未提供公差";
      const reqs = [...p.requirementBullets.slice(0, 3), `评估装夹方式（${trunc(p.fixture, 18)}）与节拍`];
      const previewItems = (f.items || []).slice(0, 6);
      slides.push(chrome("01  SAMPLE & REQUIREMENT", "客户样品与检测需求", `
        <div class="req-grid">
          <div class="wcard req-sample">
            <div class="img-stage">${sampleImg ? `<img src="${sampleImg}" alt=""/>` : `<span class="empty-ph">待补充样品实物图</span>`}</div>
            <div class="sample-cap">${cap}</div>
            <div class="sample-pill">本面 ${f.items.length} 项尺寸 · ${trialMeta}<br/>${esc(tolMeta)}</div>
          </div>
          <div class="wcard req-bp">
            <div class="img-stage">${bpImg ? `<img src="${bpImg}" alt=""/>` : `<span class="empty-ph">暂无图纸示意</span>`}</div>
            <div class="bp-cap">
              <div class="bp-cap-h">${p.hasBlueprint ? "客户图纸｜重点检测点位" : "检测点位示意"}</div>
              <div class="bp-cap-s">${p.hasBlueprint ? `图纸中的标号尺寸为本面重点评估项（共 ${f.items.length} 项）` : `依据软件实测图标记重点检测项（共 ${f.items.length} 项）`}</div>
              ${p.hasBlueprint ? "" : `<div class="bp-missing">未提供客户图纸</div>`}
            </div>
          </div>
          <div class="bcard req-blue">
            <div class="bcard-h">检测需求与本面指标</div>
            <div class="bcard-bar"></div>
            <ul>${reqs.map(r => `<li>${esc(r)}</li>`).join("")}</ul>
            <div class="req-meta-box">
              <div><b>本面测项：</b>${f.items.length} 项</div>
              <div><b>测试次数：</b>${trialMeta}</div>
              <div><b>最严公差：</b>${esc(f.tightestTolText || "—")}</div>
              <div><b>目标节拍：</b>${esc(trunc(p.cycle, 12))}</div>
            </div>
            <div class="req-items-hd">本面重点评估尺寸一览</div>
            <div class="req-items-list">
              ${previewItems.length ? previewItems.map(it => `<div>#${it.index} ${esc(trunc(it.name, 11))} · ${it.hasNominal ? `${esc(it.nomText)} ${esc(it.tolText)} ${esc(it.unit)}` : `实测参考 ${esc(it.actualText)} ${esc(it.unit)}`}</div>`).join("") : `<div>待导入本面实测尺寸表</div>`}
              ${(f.items || []).length > 6 ? `<div class="req-more">… 共计 ${f.items.length} 项，详见后续测试数据表</div>` : ""}
            </div>
          </div>
        </div>`));
    }

    // 5. Divider 02
    const sec02PageNo = pageNo + 1;
    slides.push(divider("02", "检测方案与结论", "SOLUTION & CONCLUSION", "软件检测效果、精度分析、逐项测点详解与设备选型", div2, "slide-sec02"));

    // 6. 每面软件检测效果（每页最多 6~7 行大字精简表，点击特征直达单项详情页）+ 测量数据与重复性/SPC双图
    for (const f of faces) {
      const items = f.items || [];
      const rowsPerTbl = items.length <= 7 ? Math.max(1, items.length) : 6;
      const tblChunks = chunkArr(items, rowsPerTbl);
      const hasRep = f.maxTrials >= 2 || items.some(x => x.rangeText && x.rangeText !== "—");
      const hasNom = items.some(x => x.hasNominal);

      tblChunks.forEach((ck, ci) => {
        const hdrs = hasRep && hasNom ? (p.modelSeries === "ec" ? ["编号 / 特征", "标准与公差", "均值", "最小值", "最大值", "极差 R", "判定"] : ["编号 / 特征", "标准与公差", "均值", "最小值", "最大值", "极差 R", "判定 / Cpk"])
          : (hasRep ? ["编号 / 特征", "实测均值", "最小值", "最大值", "极差 R"]
            : (hasNom ? ["编号 / 特征", "标准与公差", "实测值", "偏差", "判定"] : ["序号", "测量特征", "实测值", "单位"]));
        const rowsHtml = ck.map(it => {
          const itemLink = `<a class="tbl-jump-link" href="#slide-item-${it.index}" title="点击查看 #${it.index} 独立高清详情页">${esc(trunc(`#${it.index} ${it.name}`, 10))} →</a>`;
          if (hasRep && hasNom) {
            const verdictCol = (p.modelSeries !== "ec" && it.cpkText && it.cpkText !== "—") ? `${it.statusLabel} · ${it.cpkText}` : it.statusLabel;
            return `<tr><td class="tl bld">${itemLink}</td><td class="tc mono sm-nom">${esc(it.nomText)}<br/><span>${esc(it.tolText)}</span></td><td class="tr mono bld">${esc(it.actualText)}</td><td class="tr mono">${esc(it.minText || "—")}</td><td class="tr mono">${esc(it.maxText || "—")}</td><td class="tr mono c-blue bld">${esc(it.rangeText)}</td><td class="tc ${stCls(it.status)}">${esc(verdictCol)}</td></tr>`;
          }
          if (hasRep) {
            return `<tr><td class="tl bld">${itemLink}</td><td class="tr mono bld">${esc(it.actualText)}</td><td class="tr mono">${esc(it.minText || "—")}</td><td class="tr mono">${esc(it.maxText || "—")}</td><td class="tr mono c-blue bld">${esc(it.rangeText)}</td></tr>`;
          }
          if (hasNom) {
            return `<tr><td class="tl bld">${itemLink}</td><td class="tc mono" style="color:#64748b;">${esc(it.nomText)} ${esc(it.tolText)}</td><td class="tr mono bld">${esc(it.actualText)}</td><td class="tr mono">${esc(it.devText)}</td><td class="tc ${stCls(it.status)}">${esc(it.statusLabel)}</td></tr>`;
          }
          return `<tr><td class="tc">${it.index}</td><td class="tl bld">${itemLink}</td><td class="tr mono bld">${esc(it.actualText)}</td><td class="tc">${esc(it.unit)}</td></tr>`;
        }).join("");
        const shot = f.annotatedShotDataUrl || f.annotatedBlueprintDataUrl || "";
        const fWarn = (f.ngCount || 0) > 0 || (f.riskCount || 0) > 0;
        const effTitle = tblChunks.length > 1 ? `软件检测效果与实测数据 (${ci + 1}/${tblChunks.length})` : "软件检测效果与实测数据";
        slides.push(chrome("02  SOLUTION & CONCLUSION", effTitle, `
          <div class="eff-grid">
            <div class="wcard eff-l">
              <div class="eff-hd">
                <b>${faces.length > 1 ? `${esc(f.name)}  软件界面` : "软件实测界面"}</b>
                <span class="mini-pill">${esc(f.passRateText || "—")}${f.maxRangeText && f.maxRangeText !== "—" ? ` · R≤${esc(f.maxRangeText)}` : " · 单次实测"}</span>
              </div>
              <div class="img-stage dark">${shot ? `<img src="${shot}" alt=""/>` : `<span class="empty-ph">暂无软件截图</span>`}</div>
              <div class="eff-cap">图中 #编号与右侧表一一对应；点击右侧任意测项可直达独立详解页</div>
            </div>
            <div class="wcard eff-r">
              <div class="eff-hd">
                <b>${tblChunks.length > 1 ? `实测数据总表 (${ci + 1}/${tblChunks.length})` : "实测数据总表"}</b>
                <span class="eff-sub">${hasRep ? `连续 ${Math.max(2, f.maxTrials)} 次重复 · 单位 mm / °` : "实验室实测 · 单位 mm / °"}</span>
              </div>
              ${ck.length ? `<table class="jv-tbl v2-core-tbl"><thead><tr>${hdrs.map((h, i) => `<th class="${i === 0 ? "tl" : "tc"}">${esc(h)}</th>`).join("")}</tr></thead><tbody>${rowsHtml}</tbody></table>` : `<div class="empty-ph">暂无测试数据</div>`}
              <div class="eff-sum-strip ${f.ngCount > 0 ? "is-red" : (fWarn ? "is-amb" : "is-ok")}">
                <b>${fWarn ? "⚠" : "✓"} ${esc(f.name)} ${esc(f.passRateText || "—")}${f.maxRangeText && f.maxRangeText !== "—" ? ` · 最大极差 ${esc(f.maxRangeText)}` : " · 单次全尺寸实测"}</b>
                <span class="mono">${p.modelSeries !== "ec" && f.minCpkText && f.minCpkText !== "—" ? `最低 Cpk ${esc(f.minCpkText)}` : `公差 ${esc(f.tightestTolText || "—")}`}</span>
              </div>
              <div class="tbl-foot">${p.modelSeries === "ec" ? "注：点击左侧蓝字测项直达「一页一项」高清详页；二次元以实测值与真值/图纸公差误差直接对照判定。" : (hasRep ? `注：点击左侧蓝字测项直达「一页一项」高清详页；连续测试 ${Math.max(2, f.maxTrials)} 次，Cpk ≥ 1.33 表示过程能力充足。` : "注：点击左侧蓝字测项直达「一页一项」高清详页；单位默认 mm（角度为 °）。")}</div>
            </div>
          </div>`));
      });

      const hasChart = !!f.chartImageDataUrl;
      const topHighlights = [...items]
        .sort((a, b) => (a.status === "NG" ? 0 : (a.status === "RISK" ? 1 : (a.status === "UNMEAS" ? 2 : 3))) - (b.status === "NG" ? 0 : (b.status === "RISK" ? 1 : (b.status === "UNMEAS" ? 2 : 3))))
        .slice(0, hasChart ? 4 : 6);
      const concChunks = [topHighlights];
      concChunks.forEach((ck, ci) => {
        const diag = f.annotatedBlueprintDataUrl || f.annotatedShotDataUrl || "";
        const showChartHere = hasChart && ci === 0;
        const optLines = (f.opticalNotes && f.opticalNotes.length) ? f.opticalNotes : [shortPrinciple, `装夹建议：${p.fixture}`];
        slides.push(chrome("02  SOLUTION & CONCLUSION", "测量数据、原理说明与精度分析", `
          <div class="dp-grid">
            <div class="wcard dp-l">
              <div class="img-stage dp-img">${diag ? `<img src="${diag}" alt=""/>` : ""}</div>
              <div class="dp-cap-h">${p.hasBlueprint ? `产品图纸｜${esc(f.name)}检测点位示意` : `未提供产品图纸｜${esc(f.name)}点位示意`}</div>
              <div class="dp-opt-box">
                <div class="dp-opt-h">成像光路、打光策略与装夹要点</div>
                <ul>${optLines.map(l => `<li>${esc(l)}</li>`).join("")}</ul>
              </div>
            </div>
            <div class="wcard dp-r">
              <div class="dp-rhead">
                <b>测量结论与精度趋势（${esc(f.name)}${concChunks.length > 1 ? ` · ${ci + 1}/${concChunks.length}` : ""}）</b>
                <div class="dp-pills">
                  <span class="${f.ngCount > 0 ? "st-ng" : (f.riskCount > 0 ? "st-risk" : "st-ok")}">${esc(trunc(f.passRateText || "—", 14))}</span>
                  <span class="st-info">R≤${esc(f.maxRangeText || "—")}</span>
                  ${p.modelSeries !== "ec" ? `<span class="st-gray">Cpk ${esc(f.minCpkText || "—")}</span>` : `<span class="st-gray">公差 ${esc(f.tightestTolText || "—")}</span>`}
                </div>
              </div>
              ${!showChartHere ? `<p class="dp-intro">${esc(p.principleSummary)}</p>` : ""}
              <div class="dp-lines ${showChartHere ? "compact" : (ck.length >= 9 ? "tight" : "")}">
                ${ck.map(it => {
                  const cls = (it.status === "UNMEAS" || it.status === "NG") ? "is-red" : (it.status === "RISK" ? "is-amb" : "");
                  const noteStr = it.note && !(it.conclusionLine || "").includes(it.note) ? `（${it.note}）` : "";
                  return `<div class="dp-line ${cls}">▸ ${esc((it.conclusionLine || "") + noteStr)}</div>`;
                }).join("")}
              </div>
              ${!hasNom && ck.length ? `<div class="dp-notruth">未提供真值，实际误差需自行判断。</div>` : ""}
              ${p.labNote ? `<div class="dp-labnote">现场补充：${esc(p.labNote)}</div>` : ""}
              ${items.length > ck.length ? `<div class="dp-labnote"><a class="tbl-jump-link" href="#slide-item-toc">→ 共 ${items.length} 项完整图文详解，点击直达「逐项测点快速跳转目录」</a></div>` : ""}
              ${showChartHere ? `<div class="dp-chart-box"><img src="${f.chartImageDataUrl}" alt="重复性与SPC趋势图"/></div>` : ""}
            </div>
          </div>`));
      });
    }

    // 7. 逐项测点快速跳转目录 + 一页一项大字高清详情页
    const detailItems = faces.flatMap(f => (f.items || []).map(it => ({ it, face: f })));
    let itemTocPageNo = 0;
    if (detailItems.length) {
      itemTocPageNo = pageNo + 1;
      const tocChunks = chunkArr(detailItems, 12);
      const firstItemPageNo = pageNo + tocChunks.length + 1;
      const itemPageMap = new Map();
      detailItems.forEach(({ it }, idx) => itemPageMap.set(it.index, firstItemPageNo + idx));

      tocChunks.forEach((ck, ti) => {
        const tTitle = tocChunks.length > 1 ? `逐项测点快速跳转目录（${ti + 1}/${tocChunks.length}）` : "逐项测点快速跳转目录";
        slides.push(chrome("02  ITEM INDEX", tTitle, `
          <div class="idx-hint">点击任意测项卡片即可直达该项「一页一图」高清实测详解；每页底部可一键返回目录或切换上下项。</div>
          <div class="idx-grid">
            ${ck.map(({ it }) => {
              const stTxt = (p.modelSeries !== "ec" && it.cpkText && it.cpkText !== "—") ? `${it.statusLabel} · ${it.cpkText}` : it.statusLabel;
              const pg = itemPageMap.get(it.index) || 0;
              return `<a class="idx-card ${stCls(it.status).replace("st-", "il-")}" href="#slide-item-${it.index}">
                <div class="idx-top">
                  <b>#${it.index} ${esc(trunc(it.name, 12))}</b>
                  <span class="idx-badge ${stCls(it.status)}">${esc(stTxt)}</span>
                </div>
                <div class="idx-bot">
                  <span class="mono">${(it.minText && it.minText !== "—" && it.maxText && it.maxText !== "—" && it.trials && it.trials.length >= 2) ? `均值 ${esc(it.actualText)} · ${esc(it.minText)}~${esc(it.maxText)}` : `实测 ${esc(it.actualText)} ${esc(it.unit)}${it.devText && it.devText !== "—" ? ` · 偏差 ${esc(it.devText)}` : ""}`}</span>
                  <em>P.${String(pg).padStart(2, "0")} →</em>
                </div>
              </a>`;
            }).join("")}
          </div>
          ${tocChunks.length > 1 ? `<div class="sp-nav-bar">
            ${ti > 0 ? `<a class="sp-nav-btn soft" href="#slide-item-toc-${ti - 1}">← 上一页目录</a>` : `<span class="sp-nav-gap"></span>`}
            <span></span>
            ${ti + 1 < tocChunks.length ? `<a class="sp-nav-btn pri" href="#slide-item-toc-${ti + 1}">下一页目录 →</a>` : `<span class="sp-nav-gap"></span>`}
          </div>` : ""}`, { id: ti === 0 ? "slide-item-toc" : `slide-item-toc-${ti}` }));
      });

      detailItems.forEach(({ it, face }, ii) => {
        const dual = !!(it.leftCropDataUrl && it.rightCropDataUrl);
        const shotImg = it.rightCropDataUrl || it.leftCropDataUrl || face.annotatedShotDataUrl || "";
        const badgeTxt = (p.modelSeries !== "ec" && it.cpkText && it.cpkText !== "—") ? `${it.statusLabel} · Cpk ${it.cpkText}` : it.statusLabel;
        const valLbl = (it.trials && it.trials.length >= 2) ? `实测均值（连续 ${it.trials.length} 次）` : "实验室实测值";
        const limFrag = (it.lslText && it.lslText !== "—" && it.uslText && it.uslText !== "—") ? ` &nbsp;|&nbsp; 限值 ${esc(it.lslText)}~${esc(it.uslText)}` : "";
        const specStr = it.hasNominal
          ? `标称 ${esc(it.nomText)} &nbsp; 公差 ${esc(it.tolText)} ${esc(it.unit)}${limFrag}`
          : "未提供图纸名义公差（仅输出实测参考值）";
        const prevBtn = ii > 0
          ? `<a class="sp-nav-btn soft" href="#slide-item-${detailItems[ii - 1].it.index}">← 上一项</a>`
          : `<span class="sp-nav-gap"></span>`;
        const nextBtn = ii + 1 < detailItems.length
          ? `<a class="sp-nav-btn pri" href="#slide-item-${detailItems[ii + 1].it.index}">下一项 →</a>`
          : `<span class="sp-nav-gap"></span>`;
        const faceSuffix = it.faceName ? `（${it.faceName}）` : "";
        const cpkLbl = (p.modelSeries !== "ec" && it.cpkText && it.cpkText !== "—") ? "制程能力 Cpk" : (it.tolUsageText && it.tolUsageText !== "—" ? "公差占比" : "公差判定");
        const cpkVal = (p.modelSeries !== "ec" && it.cpkText && it.cpkText !== "—") ? it.cpkText : (it.tolUsageText && it.tolUsageText !== "—" ? it.tolUsageText : it.statusLabel);

        slides.push(chrome(`02  ITEM DETAIL  ·  第 ${ii + 1} / ${detailItems.length} 项`, `#${it.index}  ${it.name}${faceSuffix}`, `
          <div class="spot-grid">
            <div class="wcard spot-left">
              ${dual ? `<div class="spot-dual">
                <div class="spot-pane light"><img src="${it.leftCropDataUrl}" alt=""/><em class="z-tag dark">图纸标注位置</em></div>
                <div class="spot-pane dark"><img src="${it.rightCropDataUrl}" alt=""/><em class="z-tag blue">实测边缘抓拍</em></div>
              </div>` : `<div class="spot-pane ${it.rightCropDataUrl || !it.leftCropDataUrl ? "dark" : "light"}">
                ${shotImg ? `<img src="${shotImg}" alt=""/>` : `<span class="empty-ph">本项暂无局部定位截图</span>`}
                <em class="z-tag blue">${it.rightCropDataUrl ? "实测边缘局部高清抓拍" : "图纸测点局部放大"}</em>
              </div>`}
            </div>
            <div class="spot-right">
              <div class="spot-hero ${stCls(it.status).replace("st-", "sh-")}">
                <div class="sh-top">
                  <span>${esc(valLbl)}</span>
                  <b class="sh-pill ${stCls(it.status).replace("st-", "shp-")}">${esc(badgeTxt)}</b>
                </div>
                <div class="sh-val mono">${esc(it.actualText)} <small>${esc(it.unit)}</small></div>
                <div class="sh-spec">${specStr}</div>
              </div>
              ${it.itemChartDataUrl ? `
                <div class="spot-kpis6">
                  <div class="sk-card"><span>最大值 Max</span><b class="mono">${esc(it.maxText || "—")}</b></div>
                  <div class="sk-card"><span>最小值 Min</span><b class="mono">${esc(it.minText || "—")}</b></div>
                  <div class="sk-card bg-info"><span>极差 R</span><b class="mono c-blue">${esc(it.rangeText || "—")}</b></div>
                  <div class="sk-card"><span>实测偏差</span><b class="mono ${it.status === "NG" || it.status === "RISK" ? stCls(it.status).replace("st-", "c-") : ""}">${esc(it.devText || "—")}</b></div>
                  <div class="sk-card"><span>标准差 σ</span><b class="mono">${esc(it.stdText || "—")}</b></div>
                  <div class="sk-card ${stCls(it.status).replace("st-", "bg-")}"><span>${esc(cpkLbl)}</span><b class="mono ${stCls(it.status).replace("st-", "c-")}">${esc(cpkVal)}</b></div>
                </div>
                <div class="spot-spc"><img src="${it.itemChartDataUrl}" alt="单项 SPC 趋势"/></div>
              ` : `
                <div class="spot-kpis2-3">
                  <div class="sk-card big"><span>图纸标称值</span><b class="mono">${it.hasNominal ? `${esc(it.nomText)} ${esc(it.unit)}` : "未提供"}</b></div>
                  <div class="sk-card big"><span>实测偏差</span><b class="mono ${it.status === "NG" || it.status === "RISK" ? stCls(it.status).replace("st-", "c-") : ""}">${it.devText !== "—" ? `${esc(it.devText)} ${esc(it.unit)}` : "—"}</b></div>
                  <div class="sk-card big"><span>公差上限 USL</span><b class="mono">${it.uslText && it.uslText !== "—" ? `${esc(it.uslText)} ${esc(it.unit)}` : "—"}</b></div>
                  <div class="sk-card big"><span>公差下限 LSL</span><b class="mono">${it.lslText && it.lslText !== "—" ? `${esc(it.lslText)} ${esc(it.unit)}` : "—"}</b></div>
                  <div class="sk-card big bg-info"><span>公差带要求</span><b class="mono c-blue">${it.tolText && it.tolText !== "—" ? `${esc(it.tolText)} ${esc(it.unit)}` : "仅实测参考"}</b></div>
                  <div class="sk-card big ${stCls(it.status).replace("st-", "bg-")}"><span>公差判定结果</span><b class="${stCls(it.status).replace("st-", "c-")}">${esc(it.statusLabel)}</b></div>
                </div>
              `}
            </div>
          </div>
          <div class="sp-nav-bar">
            ${prevBtn}
            <a class="sp-nav-btn info" href="#slide-item-toc">☰ 返回测项目录</a>
            ${nextBtn}
          </div>`, { id: `slide-item-${it.index}` }));
      });
    }

    // 8. 方案综合结论与设备选型
    const hasIssues = (sum.ngCount || 0) > 0 || (sum.riskCount || 0) > 0;
    const modelPageNo = pageNo + 1;
    const firstThumb = faces.map(f => f.samplePhotoDataUrl).find(Boolean) || faces[0]?.annotatedShotDataUrl || "";
    const anyNomAll = faces.some(f => (f.items || []).some(x => x.hasNominal));
    slides.push(chrome("02  SOLUTION & CONCLUSION", "方案综合结论与设备选型", `
      <div class="con-grid">
        <div class="wcard con-l">
          ${firstThumb ? `<div class="con-thumb"><img src="${firstThumb}" alt=""/></div>` : ""}
          <div class="con-lhd"><b>综合检测结论</b><span>${esc(p.sample)} · 共 ${sum.totalItems} 项</span></div>
          <div class="con-lines">
            <div class="con-lead">${esc(sum.overallHeadline)}</div>
            ${faces.slice(0, 4).map(f => `<div>● ${esc(f.name)}（${f.items.length}项）：${esc(f.passRateText || "—")}${f.maxRangeText && f.maxRangeText !== "—" ? `，最大极差 ${esc(f.maxRangeText)}` : ""}${f.minCpkText && f.minCpkText !== "—" ? `，最低 Cpk ${esc(f.minCpkText)}` : ""}</div>`).join("")}
            <div class="con-risk ${hasIssues ? "c-amb" : "c-ok"}">● ${esc(sum.riskRecommendation)}</div>
            ${p.labNote ? `<div class="blue">现场补充：${esc(p.labNote)}</div>` : ""}
            ${!anyNomAll && sum.totalItems ? `<div class="muted"><b>提示：未提供图纸公差真值，实际误差需自行判断。</b></div>` : ""}
          </div>
        </div>
        <div class="bcard con-m">
          <div class="con-mk">推荐检测机型</div>
          <div class="con-mc" style="font-size:${p.modelCode.length > 15 ? 23 : 29}px;">${esc(p.modelCode)}</div>
          <div class="con-ml">${esc(p.modelSeriesLabel)} · ${esc(ms.rangeShort || "")}</div>
          <div class="bcard-bar" style="margin:10px 0 12px;width:150px;"></div>
          ${p.sensorOption ? `<div class="con-ms" style="color:#7dd3fc;font-weight:700;">选配传感器：${esc(p.sensorOption)}</div>` : ""}
          <div class="con-mf">工装装夹：${esc(p.fixture)}</div>
          <div class="con-ms">实测节拍：${esc(p.cycle)} &nbsp; 精度：${esc(ms.accShort || "")}</div>
          <div class="con-reasons">
            <div class="cr-h">核心选型依据</div>
            ${(ms.selectionReasons || []).slice(0, 3).map(r => `<div>✓ ${esc(r)}</div>`).join("")}
          </div>
          <div class="con-mn">${esc(p.consistencyNote)}</div>
        </div>
        <div class="con-r ${p.modelSeries === "spt" ? "light" : "dark"}">
          ${posterSrc ? `<img src="${posterSrc}" alt="${esc(p.modelCode)}"/>` : ""}
        </div>
      </div>`, { id: "slide-model" }));

    // 9. 推荐机型核心技术参数与标准/选配清单（新增！）
    slides.push(chrome("02  SOLUTION & CONCLUSION", "推荐机型核心技术参数与配置清单", `
      <div class="spec-grid">
        <div class="wcard spec-l">
          <div class="eff-hd">
            <b>${esc(p.modelCode)} 核心技术规格</b>
            ${ms.badge ? `<span class="mini-pill">${esc(ms.badge)}</span>` : ""}
          </div>
          ${(ms.keynotes && ms.keynotes.length) ? `<div class="kn-row">${ms.keynotes.slice(0, 3).map(k => `<div class="kn-card"><b>${esc((k.val + " " + k.unit).trim())}</b><span>${esc(trunc(k.desc, 22))}</span></div>`).join("")}</div>` : ""}
          <table class="jv-tbl spec-tbl">
            <thead><tr><th class="tl" style="width:24%">技术参数项</th><th class="tl">指标与规格说明</th></tr></thead>
            <tbody>${(ms.specs || []).slice(0, 8).map(s => `<tr><td class="tl bld">${esc(s.key)}</td><td class="tl">${esc(s.val)}</td></tr>`).join("")}</tbody>
          </table>
        </div>
        <div class="wcard spec-r">
          <div class="eff-hd"><b>标准配置与选配清单</b></div>
          <table class="jv-tbl cfg-tbl">
            <thead><tr><th class="tl" style="width:29%">配置项目</th><th class="tl">规格与功能说明</th><th class="tc" style="width:11%">数量</th><th class="tc" style="width:12%">类别</th></tr></thead>
            <tbody>${(ms.configRows || []).slice(0, 6).map(c => {
              const isOpt = String(c.kind || "").includes("选配");
              return `<tr><td class="tl bld">${esc(c.item)}</td><td class="tl">${esc(c.spec)}</td><td class="tc">${esc(c.qty)}</td><td class="tc ${isOpt ? "st-risk" : "st-info"}">${esc(c.kind)}</td></tr>`;
            }).join("")}</tbody>
          </table>
          <div class="spec-scene">
            <b>适用场景：${esc(ms.fitScene || "")}</b>
            <p>${esc(ms.summary || "")}</p>
          </div>
        </div>
      </div>`));

    // 10. 设备外观与核心硬件结构（含底部 3 格硬件亮点条）
    const bentoHtml = (ms.bento && ms.bento.length)
      ? `<div class="hw-bento">${ms.bento.slice(0, 3).map(b => `<div class="wcard hb-card"><div class="hb-hd"><span>${esc(b.no)}</span><b>${esc(b.title)}</b></div><p>${esc(b.desc)}</p></div>`).join("")}</div>`
      : "";
    if (p.modelSeries === "ec") {
      slides.push(chrome("02  SOLUTION & CONCLUSION", "设备外观与核心硬件结构", `
        <div class="hw-ec-grid">
          <div class="hw-box">${hwEcL ? `<img src="${hwEcL}" alt=""/>` : ""}</div>
          <div class="hw-box">${hwEcR ? `<img src="${hwEcR}" alt=""/>` : ""}</div>
        </div>
        ${bentoHtml}
        <div class="hw-note">注：此页为二次元硬件原理说明，不代表选型二次元型号最终外观。</div>`));
    } else if (p.modelSeries === "spt") {
      slides.push(chrome("02  SOLUTION & CONCLUSION", "设备外观与核心硬件结构", `
        <div class="hw-spt-grid">
          <div class="hw-spt-img">${posterSpt ? `<img src="${posterSpt}" alt=""/>` : ""}</div>
          <div class="hw-spt-list">
            ${[
              ["01", "大理石高稳床身", "天然花岗岩精密基准平台，热膨胀系数极低，保障微米级运动稳定性"],
              ["02", "激光 3D 轮廓传感器", "基于激光三角测量原理，实时输出高帧率点云、深度图与亮度图"],
              ["03", "精密直线运动模组", "最大移动行程可达 400mm，载重 15kg，支持多工位自动扫描"],
              ["04", "工业视觉测量软件", "自动完成平面度、台阶高度、轮廓度及 GD&T 批量判定与报表导出"]
            ].map(([n, t, d]) => `<div class="wcard spt-row"><span class="sp-badge sm">${n}</span><div><b>${t}</b><p>${d}</p></div></div>`).join("")}
          </div>
        </div>
        ${bentoHtml}
        <div class="hw-note">注：此页为 3D 精密测量平台硬件原理说明，不代表最终定制型号外观。</div>`));
    } else {
      slides.push(chrome("02  SOLUTION & CONCLUSION", "设备外观与核心硬件结构", `
        <div class="hw-sc-wrap">
          <div class="hw-sc-col">
            ${hwScL ? `<img src="${hwScL}" alt=""/>` : ""}
            <span class="callout cl-l" style="top:39%;left:2%;--cw:122px;"><b>设备正光</b><i></i></span>
            <span class="callout cl-l" style="top:70%;left:2%;--cw:126px;"><b>测量按钮</b><i></i></span>
            <span class="callout cl-r" style="top:21%;right:2%;--cw:118px;"><i></i><b>钣金外壳</b></span>
            <span class="callout cl-r" style="top:58%;right:2%;--cw:136px;"><i></i><b>检测平台</b></span>
          </div>
          <div class="hw-sc-col">
            ${hwScR ? `<img src="${hwScR}" alt=""/>` : ""}
            <span class="callout cl-l" style="top:22%;left:3%;--cw:174px;"><b>相机</b><i></i></span>
            <span class="callout cl-r" style="top:38%;right:0%;--cw:122px;"><i></i><b>双远心镜头</b></span>
          </div>
        </div>
        ${bentoHtml}
        <div class="hw-note">注：此页为闪测仪硬件原理说明，不代表选型闪测仪型号最终外观。</div>`));
    }

    // 11. 设备检测流程与软件能力（上下填实零留白）
    const isEc = p.modelSeries === "ec";
    const wfSteps = [
      ["01", "工件上料", "平放超白载物玻璃，免繁琐精定位", "约 1.0 s"],
      ["02", "一键触发", "轻按机身 OPEN 键 / 脚踏 / 外部信号", "约 0.2 s"],
      ["03", "自动成像提取", isEc ? "三轴 CNC 寻边聚焦与特征拟合" : "双远心光学成像与全轮廓自动寻边", isEc ? "按程序路径" : "约 1.5 s"],
      ["04", "公差自动判定", "全项实时比对公差，红绿高亮预警", "约 0.2 s"],
      ["05", "报表与追溯", "自动存盘并输出 Excel / PDF / SPC", "约 0.3 s"]
    ];
    slides.push(chrome("02  SOLUTION & CONCLUSION", "设备检测流程与软件能力", `
      <div class="wf-wrap">
        <div class="wf-row">
          ${wfSteps.map(([n, t, d, tm], i) => `
            <div class="wcard wf-step">
              <div class="wf-st-top"><span class="wf-no">${n}</span><span class="wf-t">${t}</span></div>
              <div class="wf-st-d">${d}</div>
              <div class="wf-st-tm">典型耗时：${tm}</div>
            </div>
            ${i < 4 ? `<div class="wf-arr">➜</div>` : ""}
          `).join("")}
        </div>
        <div class="wf-bot-grid">
          <div class="wcard wf-load-card">
            <h3>上料方式与工装节拍适配</h3>
            <ul>
              <li>上料方式：支持人工随放随测，亦可对接机械手/流水线自动化上下料</li>
              <li class="hl">本项目工装：${esc(p.fixture)}</li>
              <li>单件实测节拍：${esc(p.cycle)}（一次触发同步输出全部测量项）</li>
              <li>换型效率：调用已保存产品程序，3 秒内一键切线，零门槛上手</li>
            </ul>
          </div>
          <div class="wcard wf-sw-card">
            <h3>JONVIS 测量软件核心功能与产线集成</h3>
            <div class="wf-sw-grid">
              ${[
                ["F1", "一键同屏批量全检", "支持多件同时摆放，自动识别方向与角度，一次按键完成全部零件与全尺寸并行测量。"],
                ["F2", "CAD 图纸导入快速编程", "支持直接导入 DXF / CAD 工程图纸提取名义值与公差带，大幅缩短新零件编程周期。"],
                ["F3", p.modelSeries === "ec" ? "全尺寸公差判定与报表追溯" : "实时 SPC 制程能力追溯", p.modelSeries === "ec" ? "自动输出标称、实测值、偏差与公差占比判定，支持异常项高亮与历史批次完整追溯。" : "自动统计均值、极差、Cp / Cpk 与趋势直方图，异常漂移即时声光提醒并留存历史批次。"],
                ["F4", "多格式报表与 MES 对接", "一键导出 Excel / CSV / PDF 品质报告，支持 TCP/IP、RS232、PLC-IO 及工厂 MES 数据上传。"]
              ].map(([no, t, d]) => `<div class="wf-feat"><div><span class="wf-fb">${no}</span><b>${t}</b></div><p>${d}</p></div>`).join("")}
            </div>
          </div>
        </div>
      </div>`));

    // 12. Divider 03
    const sec03PageNo = pageNo + 1;
    slides.push(divider("03", "系统安装要求", "INSTALLATION", "运行环境、交付保障与日常维护要求", div3, "slide-sec03"));

    // 13. 特殊说明与交付保障
    const spNotes = [
      ["工装与装夹边界", `本方案样品（${p.sample}）工装要求：${p.fixture}。`],
      ["检测范围约定", "技术调试仅对方案内约定的可测尺寸、可检缺陷负责；实际产线测试产品需与寄送样品状态一致。"],
      ["来料表面洁净度", "产品存在油污、灰尘、明显毛刺或严重变形等不符合测试条件情况时，光学检测效果无法保证。"],
      ["环境与光学维护", "避免恶劣粉尘环境与外界强直射光干扰，定期使用专用无尘拭镜纸清洁镜头及载物玻璃面。"],
      ["取放料操作规范", "上下料时请垂直轻拿轻放，严禁金属零件在光学载物玻璃表面拖拽滑动造成划伤。"]
    ];
    slides.push(chrome("03  INSTALLATION", "特殊说明与交付保障", `
      <div class="sp-list">
        ${spNotes.map(([h, b], i) => `<div class="wcard sp-card"><span class="sp-badge">0${i + 1}</span><div class="sp-body"><b>${esc(h)}</b><p>${esc(b)}</p></div></div>`).join("")}
      </div>
      <div class="deliv-bar">
        <div class="db-hd">项目交付与售后服务保障</div>
        <div class="db-grid">
          ${[
            ["STEP 1", "免费寄样实测验证", "复刻产线工况，出据真实数据与精度报告"],
            ["STEP 2", "上门安装与精密校准", "现场水平校正、标准标定与首件程序联调"],
            ["STEP 3", "操作与编程专项培训", "手把手交付建模编程、维护与报表导出"],
            ["STEP 4", "整机质保 · 快速响应", "长三角/珠三角服务网点，24h 技术响应支持"]
          ].map(([s, t, d]) => `<div class="db-item"><div><span>${s}</span><b>${t}</b></div><p>${d}</p></div>`).join("")}
        </div>
      </div>`));

    // 14. 系统安装与运行环境
    slides.push(chrome("03  INSTALLATION", "系统安装与运行环境", `
      <div class="env-metrics">
        ${[
          ["25±2℃", "环境温度"], ["40%–60% RH", "空气湿度"], ["AC 220V / 50Hz", "供电要求"], ["避免大幅度震动", "环境要求"]
        ].map(([v, l]) => `<div class="wcard env-m"><b>${v}</b><span>${l}</span></div>`).join("")}
      </div>
      <div class="env-banner">
        ${envBg ? `<img src="${envBg}" alt=""/>` : ""}
        <div class="env-scrim">
          <h3>空间与维护要求</h3>
          <ul>
            <li>设备摆放位置平稳，不可晃动</li>
            <li>避免外部强光与较强电子干扰</li>
            <li>定期清理镜头及零件摆放玻璃面</li>
            <li>避免玻璃表面划伤与磕碰</li>
          </ul>
        </div>
      </div>`));

    // 15. 04 多次重复测试原始明细表（大字宽松版：每页最多 6 次 × 7 项！）
    const repeatItems = faces.flatMap(f => (f.items || []).filter(it => Array.isArray(it.trials) && it.trials.length >= 2));
    let firstRawPageNo = 0;
    if (repeatItems.length) {
      firstRawPageNo = pageNo + 1;
      const maxT = repeatItems.reduce((m, x) => Math.max(m, x.trials.length), 0);
      const tPerBlk = 6;
      const blkCnt = Math.ceil(maxT / tPerBlk);
      const renderRawTable = (its, sT, eT) => {
        const tHdrs = [];
        for (let t = sT; t < eT; t++) tHdrs.push(`#${t + 1}`);
        const body = its.map(it => {
          const hasTol = it.lsl != null && it.usl != null && it.usl > it.lsl;
          const tCells = [];
          for (let t = sT; t < eT; t++) {
            if (t < it.trials.length && Number.isFinite(it.trials[t])) {
              const v = it.trials[t];
              const isOut = hasTol && (v < it.lsl - 1e-9 || v > it.usl + 1e-9);
              tCells.push(`<td class="tr mono ${isOut ? "oot-cell" : ""}">${v.toFixed(4)}</td>`);
            } else {
              tCells.push(`<td class="tc">—</td>`);
            }
          }
          return `<tr><td class="tl bld"><a class="tbl-jump-link" href="#slide-item-${it.index}">${esc(trunc(`#${it.index} ${it.name}`, 10))}</a></td>${tCells.join("")}<td class="tr mono bld">${esc(it.actualText)}</td><td class="tr mono">${esc(it.rangeText)}</td><td class="tc ${stCls(it.status)}">${esc(it.statusLabel)}</td></tr>`;
        }).join("");
        return `<table class="jv-tbl v2-core-tbl raw-tbl"><thead><tr><th class="tl" style="width:17%">编号 / 特征</th>${tHdrs.map(h => `<th class="tc">${h}</th>`).join("")}<th class="tc">均值</th><th class="tc">极差 R</th><th class="tc">判定</th></tr></thead><tbody>${body}</tbody></table>`;
      };
      const itPages = chunkArr(repeatItems, 7);
      const totRaw = itPages.length * blkCnt;
      let rIdx = 0;
      for (let bi = 0; bi < blkCnt; bi++) {
        const sT = bi * tPerBlk, eT = Math.min(maxT, sT + tPerBlk);
        for (const ck of itPages) {
          rIdx++;
          const rt = totRaw > 1 ? `重复性测试原始明细表（第 #${sT + 1}–#${eT} 次 · ${rIdx}/${totRaw}）` : `重复性测试原始明细表（共 ${maxT} 次）`;
          slides.push(chrome("04  RAW DATA & RECORD", rt, `
            ${renderRawTable(ck, sT, eT)}
            <div class="tbl-foot">注：表中为连续 ${maxT} 次重复测量逐次原始数值（单位 mm / °）；浅红高亮表示超出公差，点击左侧特征名可直达该项详情页。</div>`, { id: rIdx === 1 ? "slide-raw" : "" }));
        }
      }
    }

    // 16. 04 修改记录
    slides.push(chrome("04  NOTES & RECORD", "修改记录", `
      <table class="jv-tbl rev-tbl">
        <thead><tr><th style="width:8%">序号</th><th style="width:15%">变更日期</th><th style="width:45%">变更内容</th><th style="width:18%">变更理由</th><th style="width:14%">责任人</th></tr></thead>
        <tbody>
          <tr><td class="tc">1</td><td class="tc mono">${esc(p.date)}</td><td class="tc">${esc(p.sample)}检测方案初版（${esc(p.modelCode)} · ${sum.totalFaces}面 ${sum.totalItems}项）</td><td class="tc">方案编写</td><td class="tc">${esc(p.engineer)}</td></tr>
          ${[2, 3, 4, 5, 6, 7, 8].map(n => `<tr><td class="tc">${n}</td><td></td><td></td><td></td><td></td></tr>`).join("")}
        </tbody>
      </table>`));

    // 回填 Slide 2 实验综合结论总览（去除冗余旧总目录条）
    const passCls = sum.ngCount > 0 ? "c-red" : (sum.riskCount > 0 ? "c-amb" : "c-ok");
    const avgCpkCls = String(sum.avgCpkText || "").includes("不足") ? "c-red" : (String(sum.avgCpkText || "").includes("临界") ? "c-amb" : (sum.avgCpkText === "—" ? "c-blue" : "c-ok"));
    const minCpkSubCls = String(sum.minCpkText || "").includes("不足") ? "c-red bld" : (String(sum.minCpkText || "").includes("临界") ? "c-amb bld" : "");
    const passSub = (sum.okCount + sum.riskCount + sum.ngCount) > 0
      ? `合格 ${sum.okCount} · 风险 ${sum.riskCount} · 超差 ${sum.ngCount}`
      : "未提供图纸公差（输出实测）";
    const passShort = String(sum.passRateText || "—").split(/\s*[(（]/)[0].trim();
    const avgCpkShort = String(sum.avgCpkText || "—").split(/\s*[(（]/)[0].trim();
    slides[tocSlideIdx] = `<section class="slide std" id="slide-toc">
      <div class="top-cyan"></div>
      <div class="std-hd">
        <div>
          <div class="kicker">00  EXECUTIVE SUMMARY</div>
          <h2 class="stitle">实验综合结论总览</h2>
          <div class="cyan-bar"></div>
        </div>
        <div class="hd-r">${logoB ? `<img class="hd-logo" src="${logoB}" alt="JONVIS"/>` : ""}</div>
      </div>
      <div class="std-body">
        <div class="kpi-row v2-kpi4 v2-kpi4-tall">
          <div class="kpi-card v2-kcard bg-soft"><div class="kpi-bar b-blue"></div><div class="kpi-k">评估规模</div><div class="kpi-v mono">${sum.totalFaces}面 · ${sum.totalItems}项</div><div class="kpi-s">${sum.maxTrials >= 2 ? `连续 ${sum.maxTrials} 次重复性实测` : "实验室单次精密实测"}</div></div>
          <div class="kpi-card v2-kcard ${sum.ngCount > 0 ? "bg-red" : (sum.riskCount > 0 ? "bg-amb" : "bg-ok")}"><div class="kpi-bar ${passCls.replace("c-", "b-")}"></div><div class="kpi-k ${passCls}">综合合格率</div><div class="kpi-v mono ${passCls}">${esc(passShort)}</div><div class="kpi-s">${esc(passSub)}</div></div>
          <div class="kpi-card v2-kcard ${p.modelSeries === "ec" ? (sum.ngCount > 0 ? "bg-red" : "bg-ok") : (avgCpkCls === "c-red" ? "bg-red" : (avgCpkCls === "c-amb" ? "bg-amb" : "bg-ok"))}"><div class="kpi-bar ${p.modelSeries === "ec" ? (sum.ngCount > 0 ? "b-red" : "b-ok") : avgCpkCls.replace("c-", "b-")}"></div><div class="kpi-k ${p.modelSeries === "ec" ? (sum.ngCount > 0 ? "c-red" : "c-ok") : avgCpkCls}">${p.modelSeries === "ec" ? "公差符合评估" : "平均制程能力"}</div><div class="kpi-v mono ${p.modelSeries === "ec" ? (sum.ngCount > 0 ? "c-red" : "c-ok") : avgCpkCls}">${p.modelSeries === "ec" ? (sum.maxTolUsageText && sum.maxTolUsageText !== "—" ? `占用 ${esc(sum.maxTolUsageText)}` : esc(sum.tightestTolText || "—")) : (avgCpkShort !== "—" ? `Cpk ${esc(avgCpkShort)}` : esc(sum.maxRangeText))}</div><div class="kpi-s ${p.modelSeries === "ec" ? "" : minCpkSubCls}">${p.modelSeries === "ec" ? "按客户公差带直接判定（误差对照）" : (sum.minCpkText !== "—" ? `最低项 Cpk ${esc(sum.minCpkText)}` : `最大极差 ${esc(sum.maxRangeText)}`)}</div></div>
          <div class="kpi-card v2-kcard bg-blue"><div class="kpi-bar b-blue"></div><div class="kpi-k c-blue">单面实测节拍</div><div class="kpi-v mono c-blue">${esc(trunc(p.cycle, 12))}</div><div class="kpi-s">推荐 ${esc(p.modelCode)}</div></div>
        </div>
        <div class="kpi-verdict-dark ${hasIssues ? "is-warn" : ""}">
          <div class="kvd-h">核心结论与工艺建议</div>
          <div class="kvd-m">${esc(sum.overallHeadline)}</div>
          <div class="kvd-s">${esc(sum.riskRecommendation)}</div>
        </div>
      </div>
      <div class="std-ft"><span>浙江匠选科技有限公司｜专注自动化领域16年</span><span>${String(tocPageNo).padStart(2, "0")}</span></div>
    </section>`;

    // 17. 官方 9 页企业简介与核心产品矩阵附录
    appendixImgs.forEach(src => {
      if (src) slides.push(`<section class="slide app-slide"><img src="${src}" alt="JONVIS 企业介绍"/></section>`);
    });

    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8"/>
<title>${esc(p.proposalTitle)}</title>
<style>
  @page { size: 338.67mm 190.5mm; margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  html, body { background: #e2e8f0; font-family: "Microsoft YaHei", "PingFang SC", "Segoe UI", sans-serif; color: #1e293b; }
  .slide {
    width: 1280px; height: 720px; position: relative; overflow: hidden;
    background: #ffffff; page-break-after: always; break-after: page;
  }
  .slide:last-of-type { page-break-after: auto; break-after: auto; }
  .mono { font-family: "Consolas", "SFMono-Regular", monospace; font-variant-numeric: tabular-nums; }
  .bld { font-weight: 800; color: #0f172a; }
  .tl { text-align: left !important; }
  .tc { text-align: center !important; }
  .tr { text-align: right !important; }
  .c-ok { color: #0d7a43 !important; }
  .c-amb, .c-risk { color: #b45309 !important; }
  .c-red, .c-ng { color: #c81e1e !important; }
  .c-blue { color: #1b56b5 !important; }
  .c-cyan { color: #0ea5e9 !important; }
  .st-ok { background: #e9f7ef !important; color: #0d7a43 !important; font-weight: 800; }
  .st-risk { background: #fef5e6 !important; color: #b45309 !important; font-weight: 800; }
  .st-ng { background: #fdecec !important; color: #c81e1e !important; font-weight: 800; }
  .st-info { background: #ebf2fc !important; color: #1b56b5 !important; font-weight: 800; }
  .st-gray { background: #f5f7fa !important; color: #0f172a !important; font-weight: 800; }
  .oot-cell { background: #fdecec !important; color: #c81e1e !important; font-weight: 800; }

  /* 封面 */
  .cover-slide { background: #10294e; color: #fff; }
  .cover-bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .cover-cnt { position: relative; z-index: 2; padding: 84px 62px 0; max-width: 820px; }
  .cover-logo { height: 28px; display: block; margin-bottom: 10px; }
  .cover-en { font-size: 18px; letter-spacing: 1.5px; color: #63c7f7; margin-bottom: 12px; }
  .cover-h1 { font-weight: 800; line-height: 1.2; color: #fff; text-shadow: 0 4px 20px rgba(7,22,48,.35); }
  .cover-bar { width: 116px; height: 6px; background: #1da1db; margin: 18px 0 16px; }
  .cover-sub { font-size: 18.5px; line-height: 1.42; color: #e8f2ff; margin-bottom: 22px; }
  .cover-meta {
    display: inline-flex; flex-direction: column; gap: 6px; min-width: 440px;
    padding: 13px 18px; background: rgba(12, 38, 82, 0.76);
    border: 1px solid rgba(136, 184, 245, 0.65); border-left: 5px solid #1da1db;
    font-size: 14.5px; color: #e2eeff;
  }
  .cover-meta .cm-hi { color: #7dd3fc; font-size: 15.5px; }

  /* 标准页脚页眉 */
  .std { display: flex; flex-direction: column; }
  .top-cyan { height: 7px; background: #1da1db; flex: none; }
  .std-hd { padding: 44px 50px 12px; display: flex; justify-content: space-between; align-items: flex-start; flex: none; }
  .kicker { font-size: 20px; color: #1b56b5; letter-spacing: 0.4px; line-height: 1.15; }
  .stitle { font-size: 28px; font-weight: 800; color: #132b4f; margin: 4px 0 8px; line-height: 1.15; }
  .cyan-bar { width: 88px; height: 5px; background: #1da1db; }
  .hd-r { display: flex; align-items: center; gap: 16px; }
  .hd-back-btn {
    display: inline-flex; align-items: center; justify-content: center;
    padding: 7px 16px; border-radius: 9px; background: #ebf2fc; border: 1.5px solid #1b56b5;
    color: #1b56b5; font-size: 13.5px; font-weight: 800; text-decoration: none; white-space: nowrap;
  }
  .hd-logo { height: 50px; object-fit: contain; margin-top: 2px; }
  .std-body { flex: 1; padding: 10px 50px 16px; min-height: 0; display: flex; flex-direction: column; }
  .std-ft {
    height: 31px; background: #1b56b5; color: #fff; flex: none;
    padding: 0 50px; display: flex; align-items: center; justify-content: space-between;
    font-size: 13px; letter-spacing: 0.3px;
  }

  /* 通用卡 */
  .wcard { background: #fff; border: 1px solid #dce4f0; padding: 14px; display: flex; flex-direction: column; min-height: 0; }
  .bcard { background: #1b56b5; color: #fff; padding: 20px 22px; display: flex; flex-direction: column; }
  .bcard-h { font-size: 23px; font-weight: 800; text-align: center; }
  .bcard-bar { width: 100px; height: 4px; background: #1da1db; margin: 10px auto 14px; }
  .img-stage { flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center; overflow: hidden; }
  .img-stage.dark { background: #0f172a; border-radius: 3px; }
  .img-stage img { max-width: 100%; max-height: 100%; object-fit: contain; display: block; }
  .empty-ph { color: #94a3b8; font-size: 14px; }
  .mini-pill { padding: 3px 10px; border-radius: 99px; background: #e8f1fd; border: 1px solid #bfd7f8; color: #1b56b5; font-size: 11px; font-weight: 700; white-space: nowrap; }

  /* 可点击目录卡片 + 4 格大字 KPI + 深墨结论条 */
  .toc-pills { display: grid; grid-template-columns: repeat(4, 1fr); gap: 18px; margin-bottom: 10px; }
  .toc-pill {
    background: #ebf2fc; border: 1.5px solid #1b56b5; border-left: 7px solid #1b56b5;
    border-radius: 9px; padding: 12px 16px; display: flex; align-items: center; gap: 12px;
    text-decoration: none; color: inherit;
  }
  .toc-pill b { font-size: 22px; color: #1b56b5; font-weight: 800; flex: none; }
  .toc-pill .tp-txt { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
  .toc-pill span { font-size: 15.5px; font-weight: 800; color: #0f172a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .toc-pill em { font-style: normal; font-size: 12.5px; font-weight: 800; color: #1b56b5; }
  .toc-tip { font-size: 12.5px; color: #64748b; margin-bottom: 16px; }
  .kpi-row.v2-kpi4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; margin-bottom: 24px; }
  .kpi-row.v2-kpi4-tall { margin-top: 18px; margin-bottom: 28px; }
  .kpi-row.v2-kpi4-tall .v2-kcard { padding: 30px 24px 28px; min-height: 222px; display: flex; flex-direction: column; justify-content: space-between; }
  .kpi-row.v2-kpi4-tall .kpi-v { font-size: 34px; }
  .v2-kcard { position: relative; border-radius: 10px; border: 1px solid #e2e8f0; padding: 24px 22px 22px; overflow: hidden; }
  .v2-kcard.bg-soft { background: #f5f7fa; } .v2-kcard.bg-ok { background: #e9f7ef; } .v2-kcard.bg-amb { background: #fef5e6; } .v2-kcard.bg-red { background: #fdecec; } .v2-kcard.bg-blue { background: #ebf2fc; }
  .v2-kcard .kpi-k { font-size: 14px; font-weight: 800; color: #64748b; margin-bottom: 10px; }
  .v2-kcard .kpi-v { font-size: 30px; font-weight: 800; color: #0f172a; line-height: 1.15; margin-bottom: 10px; white-space: nowrap; }
  .v2-kcard .kpi-s { font-size: 13px; color: #334155; font-weight: 600; }
  .kpi-verdict-dark {
    margin-top: auto; background: #0f172a; color: #fff; border-radius: 10px; border-left: 8px solid #0ea5e9;
    padding: 24px 28px; display: flex; flex-direction: column; justify-content: center; gap: 8px; min-height: 148px;
  }
  .kpi-verdict-dark.is-warn { border-left-color: #b45309; }
  .kvd-h { font-size: 13px; font-weight: 800; color: #7dd3fc; }
  .kvd-m { font-size: 19px; font-weight: 800; color: #fff; line-height: 1.38; }
  .kvd-s { font-size: 14px; color: #cbd5e1; line-height: 1.45; }
  .kpi-bar { position: absolute; top: 0; left: 0; right: 0; height: 5px; }
  .b-blue { background: #1b56b5; } .b-cyan { background: #0ea5e9; } .b-ok { background: #0d7a43; } .b-amb { background: #b45309; } .b-red { background: #c81e1e; }

  /* 分隔页 */
  .div-slide { display: grid; grid-template-columns: 418px 1fr; background: #0f172a; }
  .div-l { background: #1b56b5; color: #fff; position: relative; padding: 116px 34px 44px 92px; display: flex; flex-direction: column; justify-content: space-between; }
  .div-vline { position: absolute; left: 60px; top: 116px; bottom: 146px; width: 7px; background: #1da1db; }
  .div-no { font-size: 38px; color: #5bc8f8; margin-bottom: 18px; }
  .div-t { font-size: 36px; font-weight: 800; line-height: 1.24; margin-bottom: 16px; }
  .div-en { font-size: 12px; color: #b7d4ff; letter-spacing: 0.6px; margin-bottom: 10px; }
  .div-sub { font-size: 17px; color: #e8f2ff; line-height: 1.45; }
  .div-hbar { width: 120px; height: 6px; background: #1da1db; margin-top: 26px; }
  .div-logo { height: 26px; align-self: flex-start; margin-left: -30px; }
  .div-r { overflow: hidden; }
  .div-r img { width: 100%; height: 100%; object-fit: cover; display: block; }

  /* 01 样品与需求 */
  .req-grid { flex: 1; display: grid; grid-template-columns: 282px 1fr 378px; gap: 16px; min-height: 0; }
  .sample-cap { padding-top: 10px; text-align: center; font-size: 16px; font-weight: 700; color: #132b4f; line-height: 1.28; }
  .sample-pill { margin-top: 8px; padding: 7px 10px; border-radius: 8px; background: #f1f6fc; border: 1px solid #dce4f0; text-align: center; font-size: 11.5px; font-weight: 700; color: #1b56b5; line-height: 1.35; }
  .bp-cap { padding-top: 8px; text-align: center; }
  .bp-cap-h { font-size: 22px; font-weight: 800; color: #132b4f; }
  .bp-cap-s { font-size: 13.5px; color: #1b56b5; margin-top: 3px; }
  .bp-missing { font-size: 20px; font-weight: 800; color: #d93025; margin-top: 3px; }
  .req-blue ul { list-style: none; display: flex; flex-direction: column; gap: 7px; font-size: 13.5px; line-height: 1.4; color: #eef5ff; }
  .req-blue li::before { content: "●  "; color: #7dd3fc; }
  .req-meta-box { margin: 12px 0 10px; padding: 10px 12px; border-radius: 8px; background: #103b84; border: 1px solid #4b83d8; display: grid; grid-template-columns: 1fr 1fr; gap: 6px 10px; font-size: 12px; color: #dcebff; }
  .req-meta-box b { color: #fff; }
  .req-items-hd { font-size: 13px; font-weight: 700; color: #7dd3fc; margin-bottom: 6px; }
  .req-items-list { display: flex; flex-direction: column; gap: 4px; font-size: 11.8px; color: #f1f7ff; line-height: 1.38; }
  .req-more { color: #a8ccff; font-style: italic; }

  /* 02 软件检测效果 + 完整表 */
  .eff-grid { flex: 1; display: grid; grid-template-columns: 496px 1fr; gap: 16px; min-height: 0; }
  .eff-hd { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; flex: none; }
  .eff-hd b { font-size: 19px; color: #132b4f; }
  .eff-sub { font-size: 13px; color: #5a6b82; }
  .eff-cap { padding-top: 8px; text-align: center; font-size: 12.5px; color: #5a6b82; }
  .tbl-jump-link { color: #1b56b5; font-weight: 800; text-decoration: none; }
  .jv-tbl { width: 100%; border-collapse: collapse; font-size: 13.5px; }
  .jv-tbl.wide8 { font-size: 11.5px; }
  .jv-tbl.dense { font-size: 11px; }
  .jv-tbl th { background: #143a6e; color: #fff; font-weight: 700; padding: 8px 6px; border: 1px solid #cfdceb; white-space: nowrap; }
  .jv-tbl td { padding: 7px 6px; border: 1px solid #cfdceb; color: #1e293b; background: #fff; }
  .jv-tbl.dense th, .jv-tbl.dense td { padding: 5px 5px; }
  .jv-tbl tbody tr:nth-child(even) td { background: #f2f6fc; }
  .jv-tbl.v2-core-tbl { font-size: 14.5px; }
  .jv-tbl.v2-core-tbl th { background: #f8fafc; color: #334155; font-weight: 800; padding: 11px 7px; border: none; border-bottom: 2px solid #0f172a; }
  .jv-tbl.v2-core-tbl td { padding: 10px 7px; border: none; border-bottom: 1px solid #e2e8f0; background: #fff !important; color: #0f172a; }
  .jv-tbl.v2-core-tbl td.sm-nom { font-size: 12.5px; line-height: 1.25; color: #475569; }
  .jv-tbl.v2-core-tbl td.sm-nom span { color: #64748b; }
  .eff-sum-strip {
    margin-top: auto; padding: 12px 16px; border-radius: 8px; border-left: 5px solid #0d7a43;
    background: #e9f7ef; color: #0d7a43; display: flex; justify-content: space-between; align-items: center; gap: 12px;
    font-size: 14.5px;
  }
  .eff-sum-strip.is-amb { background: #fef5e6; border-left-color: #b45309; color: #b45309; }
  .eff-sum-strip.is-red { background: #fdecec; border-left-color: #c81e1e; color: #c81e1e; }
  .eff-sum-strip span { font-weight: 800; white-space: nowrap; flex: none; }
  .tbl-foot { margin-top: 8px; font-size: 12.5px; color: #5a6b82; flex: none; }

  /* 02 测量数据、原理与 SPC 图 */
  .dp-grid { flex: 1; display: grid; grid-template-columns: 496px 1fr; gap: 16px; min-height: 0; }
  .dp-img { max-height: 266px; }
  .dp-cap-h { text-align: center; font-size: 17px; font-weight: 800; color: #132b4f; margin: 8px 0 8px; }
  .dp-opt-box { flex: 1; background: #f1f6fc; border: 1px solid #dce4f0; border-left: 5px solid #1da1db; border-radius: 6px; padding: 10px 14px; }
  .dp-opt-h { font-size: 13px; font-weight: 800; color: #1b56b5; margin-bottom: 6px; }
  .dp-opt-box ul { list-style: none; display: flex; flex-direction: column; gap: 5px; font-size: 11.2px; color: #1e293b; line-height: 1.4; }
  .dp-opt-box li::before { content: "● "; color: #1da1db; }
  .dp-r { padding: 14px 18px; gap: 6px; }
  .dp-rhead { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex: none; }
  .dp-rhead b { font-size: 18px; color: #132b4f; }
  .dp-pills { display: flex; gap: 6px; }
  .dp-pills span { padding: 3px 8px; border-radius: 99px; font-size: 10.5px; }
  .dp-intro { font-size: 12.5px; color: #5a6b82; line-height: 1.45; }
  .dp-lines { display: flex; flex-direction: column; gap: 5px; font-size: 12.8px; line-height: 1.36; color: #1e293b; }
  .dp-lines.compact { gap: 3.5px; font-size: 11.8px; }
  .dp-lines.tight { gap: 4px; font-size: 12px; }
  .dp-line.is-red { color: #d93025; font-weight: 700; }
  .dp-line.is-amb { color: #b45309; font-weight: 700; }
  .dp-notruth { font-size: 12px; font-weight: 700; color: #5a6b82; }
  .dp-labnote { padding: 5px 10px; background: #eff6ff; border-left: 3px solid #1b56b5; font-size: 11.5px; color: #1b56b5; }
  .dp-chart-box { margin-top: auto; height: 212px; display: flex; align-items: center; justify-content: center; overflow: hidden; }
  .dp-chart-box img { max-width: 100%; max-height: 100%; object-fit: contain; display: block; }

  /* 02 逐项测点快速跳转目录 & 一页一项独立详解页 */
  .idx-hint { font-size: 13.5px; color: #64748b; margin-bottom: 12px; }
  .idx-grid { flex: 1; display: grid; grid-template-columns: repeat(3, 1fr); grid-auto-rows: 94px; gap: 14px 18px; align-content: start; }
  .idx-card {
    display: flex; flex-direction: column; justify-content: space-between; padding: 12px 16px;
    background: #fff; border: 1.2px solid #dce4f0; border-left: 7px solid #1b56b5; border-radius: 9px;
    text-decoration: none; color: inherit;
  }
  .idx-card.il-ok { border-left-color: #0d7a43; } .idx-card.il-risk { border-left-color: #b45309; } .idx-card.il-ng { border-left-color: #c81e1e; }
  .idx-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .idx-top b { font-size: 16.5px; font-weight: 800; color: #0f172a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .idx-badge { padding: 3px 10px; border-radius: 99px; font-size: 12.5px; white-space: nowrap; }
  .idx-bot { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 13.5px; color: #334155; }
  .idx-bot em { font-style: normal; font-weight: 800; color: #1b56b5; white-space: nowrap; }

  .spot-grid { flex: 1; display: grid; grid-template-columns: 696px 1fr; gap: 18px; min-height: 0; }
  .spot-left { padding: 10px; }
  .spot-dual { flex: 1; display: grid; grid-template-columns: 1fr 1fr; gap: 10px; min-height: 0; }
  .spot-pane { position: relative; flex: 1; min-height: 0; border: 1px solid #dce4f0; border-radius: 6px; display: flex; align-items: center; justify-content: center; overflow: hidden; }
  .spot-pane.light { background: #fff; } .spot-pane.dark { background: #0f172a; }
  .spot-pane img { max-width: 100%; max-height: 100%; object-fit: contain; display: block; }
  .z-tag { position: absolute; top: 10px; left: 10px; font-style: normal; padding: 4px 12px; border-radius: 99px; font-size: 12.5px; font-weight: 700; color: #fff; }
  .z-tag.dark { background: rgba(19,43,79,.86); } .z-tag.blue { background: rgba(27,86,181,.90); }
  .spot-right { display: flex; flex-direction: column; gap: 10px; min-height: 0; }
  .spot-hero { padding: 14px 18px; border-radius: 9px; border: 1.2px solid #dce4f0; border-left: 7px solid #0d7a43; background: #e9f7ef; }
  .spot-hero.sh-risk { background: #fef5e6; border-left-color: #b45309; }
  .spot-hero.sh-ng { background: #fdecec; border-left-color: #c81e1e; }
  .spot-hero.sh-info { background: #ebf2fc; border-left-color: #1b56b5; }
  .sh-top { display: flex; align-items: center; justify-content: space-between; font-size: 14px; font-weight: 800; color: #0d7a43; margin-bottom: 4px; }
  .spot-hero.sh-risk .sh-top { color: #b45309; } .spot-hero.sh-ng .sh-top { color: #c81e1e; } .spot-hero.sh-info .sh-top { color: #1b56b5; }
  .sh-pill { padding: 3px 12px; border-radius: 99px; font-size: 13px; color: #fff; background: #0d7a43; }
  .sh-pill.shp-risk { background: #b45309; } .sh-pill.shp-ng { background: #c81e1e; } .sh-pill.shp-info { background: #1b56b5; }
  .sh-val { font-size: 36px; font-weight: 800; color: #0f172a; line-height: 1.15; }
  .sh-val small { font-size: 20px; font-weight: 700; color: #334155; }
  .sh-spec { font-size: 14px; color: #1e293b; margin-top: 4px; }
  .spot-kpis6 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 9px; }
  .spot-kpis2-3 { flex: 1; display: grid; grid-template-columns: 1fr 1fr; gap: 11px; align-content: stretch; }
  .sk-card { background: #f5f7fa; border: 1px solid #e2e8f0; border-radius: 8px; padding: 9px 11px; display: flex; flex-direction: column; gap: 3px; }
  .sk-card.bg-info { background: #ebf2fc; } .sk-card.bg-ok { background: #e9f7ef; } .sk-card.bg-risk { background: #fef5e6; } .sk-card.bg-ng { background: #fdecec; }
  .sk-card span { font-size: 12px; font-weight: 700; color: #64748b; }
  .sk-card b { font-size: 18px; font-weight: 800; color: #0f172a; white-space: nowrap; }
  .sk-card.big { padding: 14px 16px; gap: 6px; justify-content: center; }
  .sk-card.big span { font-size: 13.5px; }
  .sk-card.big b { font-size: 22px; }
  .spot-spc { flex: 1; min-height: 158px; background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 5px; display: flex; align-items: center; justify-content: center; overflow: hidden; }
  .spot-spc img { max-width: 100%; max-height: 100%; object-fit: contain; display: block; }
  .sp-nav-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 12px; flex: none; }
  .sp-nav-gap { width: 170px; flex: none; }
  .sp-nav-btn {
    display: inline-flex; align-items: center; justify-content: center; min-width: 170px; height: 38px; padding: 0 18px;
    border-radius: 8px; font-size: 14px; font-weight: 800; text-decoration: none; white-space: nowrap;
  }
  .sp-nav-btn.soft { background: #f5f7fa; border: 1.2px solid #cbd5e1; color: #0f172a; }
  .sp-nav-btn.info { background: #ebf2fc; border: 1.2px solid #1b56b5; color: #1b56b5; }
  .sp-nav-btn.pri { background: #1b56b5; color: #ffffff; }

  /* 02 综合结论与设备选型 */
  .con-grid { flex: 1; display: grid; grid-template-columns: 396px 404px 1fr; gap: 0; min-height: 0; }
  .con-l { margin-right: 16px; padding: 14px 16px; }
  .con-thumb { height: 88px; display: flex; justify-content: center; margin-bottom: 8px; }
  .con-thumb img { max-height: 100%; max-width: 100%; object-fit: contain; }
  .con-lhd { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 8px; }
  .con-lhd b { font-size: 20px; color: #132b4f; }
  .con-lhd span { font-size: 12.5px; color: #1b56b5; font-weight: 700; }
  .con-lines { display: flex; flex-direction: column; gap: 6px; font-size: 12px; line-height: 1.42; color: #1e293b; }
  .con-lead { font-weight: 700; color: #132b4f; font-size: 12.6px; }
  .con-risk { font-weight: 700; }
  .con-lines .muted { color: #5a6b82; }
  .con-lines .blue { color: #1b56b5; }
  .con-m { padding: 24px 26px; justify-content: flex-start; }
  .con-mk { font-size: 16px; color: #b7d4ff; margin-bottom: 6px; }
  .con-mc { font-weight: 800; color: #fff; line-height: 1.15; }
  .con-ml { font-size: 14px; font-weight: 700; color: #d6ecff; margin-top: 4px; }
  .con-mf { font-size: 13.5px; color: #fff; line-height: 1.4; margin-bottom: 6px; }
  .con-ms { font-size: 13px; color: #dcebff; margin-bottom: 6px; }
  .con-reasons { margin-top: 8px; padding: 11px 14px; border-radius: 8px; background: #103b84; border: 1px solid #4b83d8; display: flex; flex-direction: column; gap: 6px; font-size: 11.6px; color: #f1f7ff; line-height: 1.38; }
  .cr-h { font-size: 13px; font-weight: 800; color: #7dd3fc; }
  .con-mn { margin-top: auto; font-size: 11px; color: #a8ccff; }
  .con-r { overflow: hidden; display: flex; align-items: center; justify-content: center; }
  .con-r.dark { background: #1e293b; } .con-r.light { background: #d4dee9; }
  .con-r img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .con-r.light img { object-fit: contain; }

  /* 02 机型技术参数与配置清单 */
  .spec-grid { flex: 1; display: grid; grid-template-columns: 680px 1fr; gap: 16px; min-height: 0; }
  .kn-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 10px; }
  .kn-card { background: #f1f6fc; border: 1px solid #dce4f0; border-left: 4px solid #1da1db; border-radius: 6px; padding: 8px 10px; display: flex; flex-direction: column; gap: 2px; }
  .kn-card b { font-size: 18px; color: #1b56b5; }
  .kn-card span { font-size: 10.2px; color: #5a6b82; }
  .spec-tbl { font-size: 11px; }
  .spec-tbl th, .spec-tbl td { padding: 5.5px 8px; }
  .cfg-tbl { font-size: 10.2px; }
  .cfg-tbl th, .cfg-tbl td { padding: 5.5px 6px; }
  .spec-scene { margin-top: auto; padding: 10px 12px; background: #f1f6fc; border: 1px solid #dce4f0; border-left: 5px solid #1b56b5; border-radius: 6px; }
  .spec-scene b { display: block; font-size: 12px; color: #1b56b5; margin-bottom: 4px; }
  .spec-scene p { font-size: 11px; color: #1e293b; line-height: 1.42; }

  /* 02 设备外观 + 亮点条 */
  .hw-sc-wrap { flex: 1; display: grid; grid-template-columns: 1fr 1fr; gap: 18px; min-height: 0; }
  .hw-sc-col { position: relative; display: flex; align-items: center; justify-content: center; min-height: 0; }
  .hw-sc-col img { max-height: 92%; max-width: 76%; object-fit: contain; }
  .callout { position: absolute; display: inline-flex; align-items: center; gap: 6px; font-size: 15px; color: #1b56b5; font-weight: 700; }
  .callout i { display: inline-block; width: var(--cw, 108px); height: 2px; background: #1b56b5; position: relative; }
  .callout.cl-l i::after { content: ""; position: absolute; right: -4px; top: -4px; width: 10px; height: 10px; border-radius: 50%; background: #1b56b5; }
  .callout.cl-r i::before { content: ""; position: absolute; left: -4px; top: -4px; width: 10px; height: 10px; border-radius: 50%; background: #1b56b5; }
  .hw-ec-grid { flex: 1; display: grid; grid-template-columns: 1fr 1fr; gap: 22px; min-height: 0; align-items: center; }
  .hw-box { height: 100%; display: flex; align-items: center; justify-content: center; }
  .hw-box img { max-width: 100%; max-height: 92%; object-fit: contain; }
  .hw-spt-grid { flex: 1; display: grid; grid-template-columns: 440px 1fr; gap: 20px; min-height: 0; }
  .hw-spt-img { background: #d5dfe9; border: 1px solid #dce4f0; display: flex; align-items: center; justify-content: center; padding: 10px; }
  .hw-spt-img img { max-width: 100%; max-height: 100%; object-fit: contain; }
  .hw-spt-list { display: flex; flex-direction: column; gap: 8px; justify-content: center; }
  .spt-row { flex-direction: row; align-items: center; gap: 14px; padding: 10px 14px; }
  .spt-row b { font-size: 15px; color: #132b4f; display: block; margin-bottom: 2px; }
  .spt-row p { font-size: 12px; color: #5a6b82; }
  .hw-bento { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-top: 10px; flex: none; }
  .hb-card { border-left: 5px solid #1da1db; padding: 10px 14px; gap: 4px; }
  .hb-hd { display: flex; align-items: center; gap: 8px; }
  .hb-hd span { font-size: 14px; font-weight: 800; color: #1b56b5; }
  .hb-hd b { font-size: 14px; color: #132b4f; }
  .hb-card p { font-size: 11px; color: #5a6b82; line-height: 1.38; }
  .hw-note { font-size: 12px; color: #5a6b82; padding-top: 6px; flex: none; }

  /* 02 流程与软件能力 */
  .wf-wrap { flex: 1; display: flex; flex-direction: column; gap: 16px; min-height: 0; }
  .wf-row { display: flex; align-items: stretch; gap: 8px; height: 176px; flex: none; }
  .wf-step { flex: 1; border-top: 5px solid #1b56b5; border-radius: 8px; padding: 12px 14px; justify-content: space-between; }
  .wf-st-top { display: flex; align-items: center; gap: 9px; }
  .wf-no { width: 34px; height: 34px; border-radius: 7px; background: #1da1db; color: #fff; font-size: 15px; font-weight: 800; display: grid; place-items: center; flex: none; }
  .wf-t { font-size: 15.5px; font-weight: 800; color: #132b4f; }
  .wf-st-d { font-size: 11.5px; color: #5a6b82; line-height: 1.42; }
  .wf-st-tm { padding: 4px 8px; border-radius: 6px; background: #e8f1fd; color: #1b56b5; font-size: 11px; font-weight: 700; text-align: center; }
  .wf-arr { font-size: 20px; color: #1b56b5; font-weight: 800; align-self: center; flex: none; }
  .wf-bot-grid { flex: 1; display: grid; grid-template-columns: 410px 1fr; gap: 16px; min-height: 0; }
  .wf-load-card { border-left: 6px solid #1da1db; border-radius: 8px; padding: 16px 18px; }
  .wf-load-card h3, .wf-sw-card h3 { font-size: 17px; color: #132b4f; margin-bottom: 10px; }
  .wf-load-card ul { list-style: none; display: flex; flex-direction: column; gap: 10px; font-size: 12.5px; color: #1e293b; line-height: 1.45; }
  .wf-load-card li::before { content: "●  "; color: #1da1db; }
  .wf-load-card li.hl { color: #1b56b5; font-weight: 700; }
  .wf-sw-card { border-radius: 8px; padding: 16px 18px; }
  .wf-sw-grid { flex: 1; display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .wf-feat { background: #f1f6fc; border: 1px solid #dce4f0; border-radius: 7px; padding: 10px 12px; display: flex; flex-direction: column; gap: 5px; }
  .wf-feat > div { display: flex; align-items: center; gap: 8px; }
  .wf-fb { padding: 2px 7px; border-radius: 5px; background: #1b56b5; color: #fff; font-size: 10.5px; font-weight: 800; }
  .wf-feat b { font-size: 13.5px; color: #132b4f; }
  .wf-feat p { font-size: 11px; color: #5a6b82; line-height: 1.38; }

  /* 03 特殊说明与交付保障 */
  .sp-list { display: flex; flex-direction: column; gap: 8px; flex: none; }
  .sp-card { flex-direction: row; align-items: center; gap: 16px; padding: 0; overflow: hidden; height: 64px; }
  .sp-badge { width: 62px; height: 100%; background: #1b56b5; color: #fff; font-size: 20px; font-weight: 800; display: grid; place-items: center; flex: none; }
  .sp-badge.sm { width: 46px; height: 46px; font-size: 16px; }
  .sp-body b { font-size: 14px; color: #132b4f; display: block; margin-bottom: 2px; }
  .sp-body p { font-size: 12.5px; color: #1e293b; }
  .deliv-bar { margin-top: auto; background: #132b4f; border-radius: 8px; padding: 12px 16px; color: #fff; }
  .db-hd { font-size: 13.5px; font-weight: 800; color: #7dd3fc; margin-bottom: 8px; }
  .db-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
  .db-item { background: #1d3b6b; border-radius: 6px; padding: 8px 10px; }
  .db-item > div { display: flex; align-items: baseline; gap: 6px; margin-bottom: 3px; }
  .db-item span { font-size: 10px; font-weight: 800; color: #63c7f7; }
  .db-item b { font-size: 12px; color: #fff; }
  .db-item p { font-size: 10px; color: #cbe3ff; line-height: 1.32; }

  /* 03 安装环境 */
  .env-metrics { display: grid; grid-template-columns: repeat(4, 1fr); gap: 24px; margin-bottom: 20px; }
  .env-m { align-items: center; justify-content: center; height: 136px; gap: 8px; }
  .env-m b { font-size: 24px; color: #1b56b5; }
  .env-m span { font-size: 16.5px; color: #5a6b82; }
  .env-banner { flex: 1; position: relative; overflow: hidden; background: #0f172a; min-height: 220px; }
  .env-banner img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .env-scrim {
    position: relative; z-index: 2; width: 52%; height: 100%; padding: 28px 36px;
    background: linear-gradient(90deg, rgba(11,19,36,.84) 0%, rgba(11,19,36,.68) 72%, rgba(11,19,36,0) 100%);
    color: #fff; display: flex; flex-direction: column; justify-content: center;
  }
  .env-scrim h3 { font-size: 22px; font-weight: 800; margin-bottom: 14px; }
  .env-scrim ul { list-style: none; display: flex; flex-direction: column; gap: 9px; font-size: 15.5px; color: #e2eeff; }
  .env-scrim li::before { content: "●  "; color: #63c7f7; }

  /* 04 原始重复明细表 & 修改记录 */
  .raw-sub { font-size: 14px; font-weight: 800; color: #1b56b5; margin-bottom: 6px; }
  .raw-tbl { font-size: 14.5px !important; }
  .raw-tbl th, .raw-tbl td { padding: 12px 8px !important; }
  .rev-tbl { margin-top: 12px; font-size: 14.5px; }
  .rev-tbl th, .rev-tbl td { height: 46px; }

  /* 附录企业彩页 */
  .app-slide { background: #fff; }
  .app-slide img { width: 100%; height: 100%; object-fit: cover; display: block; }
</style>
</head>
<body>
${slides.join("\n")}
<script>
(async () => {
  try { if (document.fonts && document.fonts.ready) await document.fonts.ready; } catch {}
  const imgs = Array.from(document.images || []);
  await Promise.all(imgs.map(im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; setTimeout(r, 4000); })));
  window.__pdfReady = true;
})();
</script>
</body>
</html>`;
  }

  async function exportAllDeliverablesBundleAsync() {
    const anyData = hasBlueprint() || cs.views.some(v => v.right.src || v.items.length || v.jx?.elements?.length);
    if (!anyData) {
      toast("请先收集软件截图、.jx 程序或数据表格后再一键导出");
      return { ok: false, reason: "no_data" };
    }
    const btn = $("metaExportAll");
    const prevTxt = btn ? btn.textContent : "";
    if (btn) { btn.disabled = true; btn.textContent = "正在生成 PPTX / H5 / A4 PDF…"; }
    try {
      toast("正在一次性生成 3 份交付物（PPTX 方案 + 交互式 H5 + A4 成绩书 PDF）…", 5000);
      const labPayload = await buildLabProposalPayloadAsync();
      const equipShort = labPayload.modelSeries === "ec" ? "二次元" : (labPayload.modelSeries === "spt" ? "3D测量平台" : "闪测仪");
      const cust = (labPayload.customer || cs.meta.customer || "客户").trim() || "客户";
      const sample = (labPayload.sample || cs.meta.sample || "精密零件").trim() || "精密零件";
      const date = labPayload.date || new Date().toISOString().slice(0, 10);

      const h5Html = await buildStandaloneReportHtmlAsync({ isPreview: false, embed3d: cs.meta.embed3d !== false });
      const pdfHtml = await buildPrintablePdfHtmlAsync();

      const folderName = `${cust}_${sample}_检测交付包_${date}`;
      const pptxFileName = `${cust}_${sample}${equipShort}尺寸检测方案_${date}.pptx`;
      const h5FileName = `${cust}_${sample}_交互式检测报告_${date}.html`;
      const pdfFileName = `${cust}_${sample}_A4精密检验成绩书_${date}.pdf`;
      await saveProjectNow(true);

      if (bridge) {
        const res = await bridgeRequest({
          type: "exportBundle",
          folderName,
          pptxPayloadJson: JSON.stringify(labPayload),
          pptxFileName,
          h5Html,
          h5FileName,
          pdfHtml,
          pdfFileName,
          projectId: cs.projectId || "",
          initialDir: cs.folderScan?.path || "",
          openFolder: true
        }, 180000);
        if (res && res.ok) {
          const errTip = Array.isArray(res.errors) && res.errors.length ? `（部分失败：${res.errors.join("；")}）` : "";
          toast(`✓ 已一次性导出 ${res.files?.length || 0} 份交付物至 ${res.dir}${errTip}`, 5200);
        } else if (res && !res.cancelled) {
          toast("打包导出失败：" + (res.message || "未知错误"));
        }
        return res || { ok: false, reason: "bridge_empty" };
      }

      // 浏览器预览兜底：自动触发离线 H5 下载，并弹窗打印 A4 成绩书 PDF
      try {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([h5Html], { type: "text/html;charset=utf-8" }));
        a.download = h5FileName;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      } catch {}
      toast("浏览器模式已下载离线 H5；PPTX 与直出 A4 PDF 请在桌面版一键打包导出");
      return { ok: true, mode: "browser", h5Bytes: h5Html.length, pdfHtmlBytes: pdfHtml.length, pptxFileName, h5FileName, pdfFileName };
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = prevTxt; }
    }
  }

  async function exportLabPptxReport(openAfter = true) {
    const anyData = hasBlueprint() || cs.views.some(v => v.right.src || v.items.length || v.jx?.elements?.length);
    if (!anyData) {
      toast("请先收集软件截图、.jx 程序或数据表格（或点标题栏下拉「⚡ 双面样例」体验）");
      return;
    }
    toast("正在生成 JONVIS 匠选可编辑 PPTX 实验室方案（烘焙图纸标点与数据表）…");
    const payload = await buildLabProposalPayloadAsync();
    const equipShort = payload.modelSeries === "ec" ? "二次元" : (payload.modelSeries === "spt" ? "3D测量平台" : "闪测仪");
    const fileName = `${payload.customer}_${payload.sample}${equipShort}尺寸检测方案_${payload.date}.pptx`;
    await saveProjectNow(true);

    if (bridge) {
      const res = await bridgeRequest({
        type: "exportPptx",
        payloadJson: JSON.stringify(payload),
        fileName,
        openAfter
      }, 90000);
      if (res && res.ok) {
        const kb = res.sizeBytes ? ` (${(res.sizeBytes / 1024).toFixed(0)} KB · ${res.slideCount || "?"} 页)` : "";
        toast((openAfter ? "已导出并打开实验室方案 PPTX：" : "已导出实验室方案 PPTX：") + res.path + kb);
      } else if (res && !res.cancelled) {
        toast("PPTX 方案导出失败：" + (res.message || "未知错误"));
      }
      return;
    }

    toast("PPTX 生成需在 InspectStudio 桌面端运行（浏览器预览模式请改用 16:9 方案 PDF）");
  }

  async function exportLabPdfReport(openAfter = true) {
    const anyData = hasBlueprint() || cs.views.some(v => v.right.src || v.items.length || v.jx?.elements?.length);
    if (!anyData) {
      toast("请先收集软件截图、.jx 程序或数据表格（或点标题栏下拉「⚡ 双面样例」体验）");
      return;
    }
    toast("正在生成 16:9 JONVIS 匠选实验室检测方案 PDF…");
    const payload = await buildLabProposalPayloadAsync();
    const html = await buildLabProposalPdfHtmlAsync(payload);
    const equipShort = payload.modelSeries === "ec" ? "二次元" : (payload.modelSeries === "spt" ? "3D测量平台" : "闪测仪");
    const fileName = `${payload.customer}_${payload.sample}${equipShort}尺寸检测方案_${payload.date}.pdf`;
    await saveProjectNow(true);

    if (bridge) {
      const res = await bridgeRequest({
        type: "exportPdf",
        html,
        fileName,
        openAfter,
        pageWidthIn: 13.3333,
        pageHeightIn: 7.5,
        dialogTitle: "导出 16:9 JONVIS 匠选实验室检测方案 PDF"
      }, 90000);
      if (res && res.ok) {
        const kb = res.sizeBytes ? ` (${(res.sizeBytes / 1024).toFixed(0)} KB)` : "";
        toast((openAfter ? "已导出并打开 16:9 方案 PDF：" : "已导出 16:9 方案 PDF：") + res.path + kb);
      } else if (res && !res.cancelled) {
        toast("16:9 方案 PDF 导出失败：" + (res.message || "未知错误"));
      }
      return;
    }

    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const w = window.open(url, "_blank");
    if (w) {
      w.addEventListener("load", () => setTimeout(() => { try { w.print(); } catch {} }, 350));
      toast("已打开 16:9 实验室方案打印预览（打印目标选「另存为 PDF」）");
    }
    setTimeout(() => URL.revokeObjectURL(url), 15000);
  }

  function schedulePreviewRefresh() {
    if (cs.edStep !== 3) return;
    if (metaExportMode !== "h5") { renderStep3Preview(); return; }
    clearTimeout(previewTimer);
    previewTimer = setTimeout(async () => {
      if ($("previewFrame")) $("previewFrame").srcdoc = await buildStandaloneReportHtmlAsync({ isPreview: true });
    }, 180);
  }

  /* ========================================================================
     11. 序列化 / 历史项目 / OCR 复核 / 全局事件接线
     ======================================================================== */
  function serializeState() {
    return {
      v: 2, title: cs.title, meta: cs.meta,
      left: { src: cs.left.src, name: cs.left.name, w: cs.left.w, h: cs.left.h, pdfPages: cs.left.pdfPages, pdfPage: cs.left.pdfPage, rot: cs.left.rot || 0, flipX: !!cs.left.flipX },
      activeViewId: cs.activeViewId,
      views: cs.views.map(v => ({
        id: v.id, name: v.name, shots: v.shots, activeShotId: v.activeShotId,
        right: { src: v.right.src, name: v.right.name, w: v.right.w, h: v.right.h, rot: v.right.rot, flipX: v.right.flipX },
        align: v.align, tableName: v.tableName, rawTableText: v.rawTableText, maxTrials: v.maxTrials, items: v.items,
        jx: v.jx || null,
        samplePhoto: v.samplePhoto || "",
        samplePhotoName: v.samplePhotoName || ""
      })),
      syncView: cs.syncView,
      folderScan: cs.folderScan || null
    };
  }

  function restoreState(d, id) {
    cs.projectId = id || "";
    cs.title = d.title || "未命名检测报告";
    cs.folderScan = d.folderScan ? { path: d.folderScan.path || "", name: d.folderScan.name || "", matchedCount: Number(d.folderScan.matchedCount) || 0, ignoredFiles: Array.isArray(d.folderScan.ignoredFiles) ? d.folderScan.ignoredFiles : [], multiFace: !!d.folderScan.multiFace } : { path: "", name: "", matchedCount: 0, ignoredFiles: [], multiFace: false };
    cs.meta = { ...cs.meta, ...(d.meta || {}) };
    cs.left = { ...cs.left, ...(d.left || {}), tx: 0, ty: 0, scale: 1, rot: Number(d.left?.rot) || 0, flipX: !!d.left?.flipX, diskPath: "", _pdfB64: "" };
    if (Array.isArray(d.views) && d.views.length) {
      cs.views = d.views.map(v => ({
        ...createView(v.name, v.id), ...v,
        right: { tx: 0, ty: 0, scale: 1, rot: 0, flipX: false, ...(v.right || {}) },
        shots: Array.isArray(v.shots) ? v.shots : [],
        items: Array.isArray(v.items) ? v.items : []
      }));
      cs.activeViewId = d.activeViewId || cs.views[0].id;
    } else {
      // 兼容 v1.0 单面旧项目
      const v1 = createView("正面", "v1");
      v1.right = { tx: 0, ty: 0, scale: 1, rot: 0, flipX: false, ...(d.right || {}) };
      v1.shots = Array.isArray(d.shots) ? d.shots : (v1.right.src ? [{ id: "sh1", src: v1.right.src, name: v1.right.name, w: v1.right.w, h: v1.right.h }] : []);
      v1.activeShotId = d.activeShotId || v1.shots[0]?.id || "";
      v1.items = Array.isArray(d.items) ? d.items : [];
      v1.rawTableText = d.rawTableText || ""; v1.tableName = d.tableFileName || ""; v1.maxTrials = Number(d.maxTrials || 0);
      v1.align = d.align || null;
      cs.views = [v1]; cs.activeViewId = v1.id;
    }
    cs.pendingPin = null; cs.ghostPin = null; cs.selectedJxId = null; cs.hoverJxId = null;
    $("tablePaste").value = activeView().rawTableText || "";
    const hasContent = !!(activeView().right.src || activeView().items.length || cs.left.src);
    cs.edStep = hasContent ? 2 : 1;
    renderAll();
    resetUndoHistory(`打开项目：${cs.title}`);
    requestAnimationFrame(() => { if (cs.left.w) fitPane("left"); if (activeView().right.w) fitPane("right"); updateTransforms(); });
  }

  /* ---- 历史项目仓库查询与操作（桌面走 C# ProjectStore，浏览器走 localStorage 兜底） ---- */
  let cachedHistoryItems = [];
  let histFilterMode = "all";

  async function fetchHistoryItems() {
    if (bridge) {
      const res = await bridgeRequest({ type: "projectList" });
      cachedHistoryItems = (res && res.items) || [];
    } else {
      cachedHistoryItems = lsReadIdx();
    }
    updateHistoryCountBadge();
    return cachedHistoryItems;
  }

  function updateHistoryCountBadge() {
    const b = $("histCountBadge");
    if (!b) return;
    if (cachedHistoryItems.length > 0) { b.textContent = String(cachedHistoryItems.length); b.style.display = "inline-grid"; }
    else b.style.display = "none";
  }

  async function refreshHistoryCountOnly() {
    await fetchHistoryItems();
    if ($("projMenuPop")?.classList.contains("on")) renderHistoryModalList();
    renderRecentPanel(cachedHistoryItems);
  }

  async function refreshRecentProjects() {
    const items = await fetchHistoryItems();
    renderRecentPanel(items);
  }

  async function openProjectById(id, nameHint = "") {
    if (cs.projectId && cs.projectId !== id) await saveProjectNow(true);
    let payloadStr = "";
    if (bridge) {
      const ld = await bridgeRequest({ type: "projectLoad", id });
      if (!ld || !ld.ok) { toast((ld && ld.message) || "打开历史项目失败"); return; }
      payloadStr = ld.payload || "{}";
    } else {
      payloadStr = localStorage.getItem("inspect_studio_pl_" + id) || "";
      if (!payloadStr) { toast("找不到该历史项目数据"); return; }
    }
    restoreState(JSON.parse(payloadStr), id);
    closeAllPopovers(false);
    setSaveStatus("saved", "已打开历史项目");
    toast("已载入：" + (nameHint || cs.title));
  }

  async function openProjectReportById(id) {
    if (bridge) {
      const r = await bridgeRequest({ type: "projectOpenReport", id });
      if (!r || !r.ok) toast((r && r.message) || "该项目尚未导出过 H5 报告");
      return;
    }
    const html = localStorage.getItem("inspect_studio_rp_" + id);
    if (!html) { toast("该项目尚未导出过 H5 报告"); return; }
    const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
    window.open(url, "_blank");
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  async function duplicateProjectById(id) {
    if (bridge) {
      const r = await bridgeRequest({ type: "projectDuplicate", id });
      if (r && r.ok) { toast("已复制副本：" + (r.project?.name || "")); await fetchHistoryItems(); renderHistoryModalList(); renderRecentPanel(cachedHistoryItems); }
      else toast((r && r.message) || "复制失败");
      return;
    }
    const list = lsReadIdx(), src = list.find(x => x.id === id);
    const pl = localStorage.getItem("inspect_studio_pl_" + id);
    if (!src || !pl) return;
    const newId = "web_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6);
    const newName = src.name.endsWith("副本") ? src.name + "2" : src.name + " - 副本";
    const copy = { ...src, id: newId, name: newName, hasReport: false, updatedAt: new Date().toISOString() };
    try { const obj = JSON.parse(pl); obj.title = newName; localStorage.setItem("inspect_studio_pl_" + newId, JSON.stringify(obj)); } catch {}
    list.unshift(copy); lsWriteIdx(list);
    toast("已复制副本：" + newName);
    await fetchHistoryItems(); renderHistoryModalList(); renderRecentPanel(cachedHistoryItems);
  }

  async function renameProjectById(id, curName) {
    const next = prompt("重命名检测项目：", curName || "");
    if (!next || !next.trim() || next.trim() === curName) return;
    const clean = next.trim();
    if (bridge) {
      const r = await bridgeRequest({ type: "projectRename", id, name: clean });
      if (!r || !r.ok) { toast("重命名失败"); return; }
    } else {
      const list = lsReadIdx();
      const it = list.find(x => x.id === id);
      if (it) { it.name = clean; it.updatedAt = new Date().toISOString(); lsWriteIdx(list); }
      try { const pl = JSON.parse(localStorage.getItem("inspect_studio_pl_" + id) || "{}"); pl.title = clean; localStorage.setItem("inspect_studio_pl_" + id, JSON.stringify(pl)); } catch {}
    }
    if (cs.projectId === id) { cs.title = clean; $("docTitleInput").value = clean; }
    toast("已重命名为：" + clean);
    await fetchHistoryItems(); renderHistoryModalList(); renderRecentPanel(cachedHistoryItems);
  }

  async function deleteProjectById(id, name) {
    if (!confirm(`删除「${name}」？该历史项目的标注数据与报告副本会一起删除。`)) return;
    if (bridge) {
      await bridgeRequest({ type: "projectDelete", id });
    } else {
      lsWriteIdx(lsReadIdx().filter(x => x.id !== id));
      try { localStorage.removeItem("inspect_studio_pl_" + id); localStorage.removeItem("inspect_studio_rp_" + id); } catch {}
    }
    if (cs.projectId === id) { cs.projectId = ""; setSaveStatus("idle", "未保存"); }
    await fetchHistoryItems(); renderHistoryModalList(); renderRecentPanel(cachedHistoryItems);
    toast("已删除历史项目");
  }

  function buildProjectCardEl(p, compact = false) {
    const row = document.createElement("div");
    const isCur = !!(cs.projectId && p.id === cs.projectId);
    row.className = "recent-item" + (isCur ? " is-cur" : "");
    const bound = p.boundCount ?? p.pairedCount ?? 0;
    const total = p.itemCount || 0;
    const pct = total > 0 ? Math.min(100, Math.round((bound / total) * 100)) : 0;
    const modeTxt = p.hasBlueprint ? "双屏对照" : "单图标注";
    const subParts = [p.customer, p.sample, p.model].filter(Boolean);
    const metaParts = [
      p.viewNames || "正面",
      total > 0 ? `已标 ${bound}/${total}` : "暂无数据表",
      p.maxTrials >= 2 ? `${p.maxTrials}次` : "",
      modeTxt,
      fmtRelTime(p.updatedAt)
    ].filter(Boolean);

    row.innerHTML = `
      <span class="ri-code">R-00</span>
      <div class="ri-thumb">${p.thumb ? `<img src="${esc(p.thumb)}" alt=""/>` : `<span class="ph">${p.hasBlueprint ? "DUAL" : "SOLO"}</span>`}</div>
      <div class="ri-body">
        <div class="ri-name-row">
          <span class="ri-name">${esc(p.name || "未命名检测报告")}</span>
          ${isCur ? `<span class="ri-cur-tag">当前</span>` : ""}
          ${compact ? "" : `<button type="button" class="ri-ren" data-act="rename" title="重命名">✎</button>`}
        </div>
        ${!compact && subParts.length ? `<div class="ri-sub">${esc(subParts.join(" · "))}</div>` : ""}
        <div class="ri-meta">
          ${total > 0 ? `<span class="ri-bar${pct >= 100 ? " done" : ""}"><i style="width:${pct}%"></i></span>` : ""}
          <span>${esc(metaParts.join(" · "))}</span>
        </div>
      </div>
      <div class="ri-acts">
        <button type="button" class="btn btn-primary btn-sm" data-act="open">${isCur ? "继续编辑" : "打开编辑"}</button>
        <div class="ri-more">
          <button type="button" class="btn btn-outline btn-sm" data-act="report"${p.hasReport ? "" : " disabled"} title="${p.hasReport ? "直接打开已导出的离线 H5 报告" : "尚未导出过 H5 报告"}">报告</button>
          ${compact ? "" : `<button type="button" class="ri-ico-btn" data-act="dup" title="复制为新项目副本">⧉</button>`}
          ${bridge ? `<button type="button" class="ri-ico-btn" data-act="reveal" title="在资源管理器中打开项目目录">📁</button>` : ""}
          <button type="button" class="ri-ico-btn is-danger" data-act="del" title="删除此历史记录">🗑</button>
        </div>
      </div>`;

    row.addEventListener("click", async e => {
      const btn = e.target.closest("[data-act]");
      const act = btn ? btn.dataset.act : "open";
      if (btn && btn.disabled) return;
      e.stopPropagation();
      if (act === "open") { await openProjectById(p.id, p.name); return; }
      if (act === "report") { await openProjectReportById(p.id); return; }
      if (act === "dup") { await duplicateProjectById(p.id); return; }
      if (act === "rename") { await renameProjectById(p.id, p.name); return; }
      if (act === "reveal") { await bridgeRequest({ type: "projectReveal", id: p.id }); return; }
      if (act === "del") { await deleteProjectById(p.id, p.name); return; }
    });
    return row;
  }

  function renderRecentPanel(items) {
    const wrap = $("recentWrap"), list = $("recentList");
    if (!wrap || !list) return;
    wrap.style.display = "flex";
    list.innerHTML = "";
    if (!items || !items.length) {
      list.innerHTML = `<div class="recent-empty">暂无历史检测记录 · 选择素材文件夹后将自动保存</div>`;
      return;
    }
    items.slice(0, 6).forEach((p, i) => {
      const el = buildProjectCardEl(p, true);
      const code = el.querySelector(".ri-code");
      if (code) code.textContent = `R-${String(items.length - i).padStart(2, "0")}`;
      list.appendChild(el);
    });
  }

  function renderHistoryModalList() {
    const listEl = $("histList");
    if (!listEl) return;
    const kw = ($("histSearch")?.value || "").trim().toLowerCase();
    const filtered = cachedHistoryItems.filter(p => {
      if (histFilterMode === "report" && !p.hasReport) return false;
      if (histFilterMode === "dual" && !p.hasBlueprint) return false;
      if (histFilterMode === "single" && p.hasBlueprint) return false;
      if (!kw) return true;
      return `${p.name} ${p.customer} ${p.sample} ${p.model} ${p.viewNames}`.toLowerCase().includes(kw);
    });
    if ($("histTotalPill")) $("histTotalPill").textContent = `${filtered.length} / ${cachedHistoryItems.length} 个项目`;
    if (!filtered.length) {
      listEl.innerHTML = `<div class="recent-empty">${cachedHistoryItems.length ? "没有匹配的历史项目" : "还没有历史检测项目 · 拖入截图或表格后会自动保存在这里"}</div>`;
      return;
    }
    listEl.innerHTML = "";
    filtered.forEach(p => listEl.appendChild(buildProjectCardEl(p, false)));
  }

  async function openHistoryModal(forceOpen = false) {
    const pop = $("projMenuPop"), sw = $("projSwitcher"), listEl = $("histList");
    if (!pop || !listEl) return;
    const wasOn = pop.classList.contains("on");
    closeAllPopovers(false);
    if (wasOn && !forceOpen) return;
    const r = (sw || $("docTitleInput")).getBoundingClientRect();
    pop.classList.add("on");
    sw?.classList.add("open");
    $("btnProjDrop")?.setAttribute("aria-expanded", "true");
    const pw = pop.offsetWidth || 540;
    pop.style.left = Math.round(Math.max(8, Math.min(window.innerWidth - pw - 8, r.left))) + "px";
    pop.style.top = Math.round(r.bottom + 6) + "px";
    listEl.innerHTML = `<div class="recent-empty">正在读取历史项目…</div>`;
    await fetchHistoryItems();
    renderHistoryModalList();
    setTimeout(() => $("histSearch")?.focus(), 20);
  }

  function openShotMenu(anchorEl) {
    closeAllPopovers(false);
    const v = activeView();
    $("smTitle").textContent = `【${v.name}】软件截图素材库 (${v.shots.length})`;
    const grid = $("smGrid");
    if (!v.shots.length) {
      grid.innerHTML = `<div style="grid-column:1/-1;padding:16px;text-align:center;color:var(--ink-3);font-size:11.5px;">暂无截图 · 点击下方截屏或从本地选图</div>`;
    } else {
      grid.innerHTML = "";
      v.shots.forEach((s, i) => {
        const t = document.createElement("div");
        t.className = "sm-tile" + (s.id === v.activeShotId ? " active" : "");
        t.title = s.name;
        t.innerHTML = `<img src="${esc(s.src)}" alt=""/><button type="button" class="sm-del" title="移除">×</button>`;
        t.addEventListener("click", e => {
          if (e.target.closest(".sm-del")) {
            e.stopPropagation();
            v.shots = v.shots.filter(x => x.id !== s.id);
            if (v.activeShotId === s.id) {
              if (v.shots.length) selectShotInActiveView(v.shots[0].id, () => recordHistory(`移除实测图：${s.name}`));
              else {
                v.activeShotId = "";
                v.right = { src: "", name: "", w: 0, h: 0, tx: 0, ty: 0, scale: 1, rot: 0, flipX: false };
                renderAll();
                recordHistory(`移除实测图：${s.name}`);
              }
            } else {
              renderAll();
              recordHistory(`移除实测图：${s.name}`);
            }
            openShotMenu(anchorEl); scheduleAutoSave(); return;
          }
          selectShotInActiveView(s.id); closeAllPopovers(false);
        });
        grid.appendChild(t);
      });
    }
    const r = anchorEl.getBoundingClientRect();
    positionPopoverNear($("shotMenuPop"), r.left, r.bottom - 6);
  }

  function openBpMenu(anchorEl) {
    closeAllPopovers(false);
    const ok = hasBlueprint();
    $("bmInfo").textContent = ok ? `当前共享图纸：${cs.left.name} (${cs.left.w}×${cs.left.h})` : "未选择客户图纸（留空自动进入单图标注模式）";
    $("bmClear").style.display = ok ? "inline-flex" : "none";
    const r = anchorEl.getBoundingClientRect();
    positionPopoverNear($("bpMenuPop"), r.left, r.bottom - 6);
  }

  function renderJxMenuBody() {
    const v = activeView(), jx = v.jx, ok = !!(jx && jx.elements?.length);
    $("jmTitle").textContent = ok ? `【${v.name}】.jx 矢量层 (${jx.elements.length})` : `【${v.name}】闪测程序 .jx（可选）`;
    const boundCnt = ok ? jx.elements.filter(e => v.items.some(it => it.jxId === e.id)).length : 0;
    $("jmInfo").textContent = ok
      ? `文件：${jx.name} · 坐标系 ${jx.refW}×${jx.refH} · 已关联 ${boundCnt}/${jx.elements.length}`
      : "未导入 .jx 程序 · 拖入闪测仪保存的 .jx 与原始 BMP 底图，自动叠加可点选的矢量测量层并关联表格";
    $("jmOpts").style.display = ok ? "flex" : "none";
    $("jmList").style.display = ok ? "flex" : "none";
    $("jmAutoBind").style.display = (ok && v.items.length > 0) ? "inline-flex" : "none";
    $("jmGenItems").style.display = ok ? "inline-flex" : "none";
    $("jmExportJson").style.display = ok ? "inline-flex" : "none";
    $("jmClear").style.display = ok ? "inline-flex" : "none";
    if (!ok) return;

    $("jmShowLayer").checked = jx.showLayer !== false;
    $("jmShowLabels").checked = jx.showLabels !== false;
    $("jmScaleInp").value = jx.mmPerPx > 0 ? String(jx.mmPerPx) : "";

    const listEl = $("jmList");
    listEl.innerHTML = "";
    jx.elements.forEach(e => {
      const boundIt = v.items.find(it => it.jxId === e.id);
      const row = document.createElement("div");
      row.className = "jm-row" + (e.id === cs.selectedJxId ? " on" : "");
      row.innerHTML = `<div class="jm-row-l"><span class="jm-dot" style="background:${e.color || "#33d17a"}"></span><span class="jm-name">${esc(e.name)}</span><span class="jm-type">${esc(e.type)}</span></div>
        <div class="jm-row-r"><span>${esc(jxFormatVal(e, jx))}</span>${boundIt ? `<span class="jm-bound">#${boundIt.globalIndex}</span>` : `<span class="jm-unbound">未绑</span>`}</div>`;
      row.addEventListener("click", () => {
        cs.selectedJxId = e.id;
        if (boundIt) cs.activeItemId = boundIt.id;
        if (v.right.w) {
          const vp = $("rightViewport");
          const sx = v.right.w / Math.max(1, jx.refW || v.right.w), sy = v.right.h / Math.max(1, jx.refH || v.right.h);
          const u = clamp((e.cx * sx) / v.right.w, 0, 1), vv = clamp((e.cy * sy) / v.right.h, 0, 1);
          const pt = imgToViewport("right", u, vv);
          if (pt && vp) { v.right.tx += vp.clientWidth / 2 - pt.x; v.right.ty += vp.clientHeight / 2 - pt.y; }
        }
        renderJxMenuBody();
        updateTransforms();
      });
      listEl.appendChild(row);
    });
  }

  function openJxMenu(anchorEl) {
    closeAllPopovers(false);
    renderJxMenuBody();
    const r = anchorEl.getBoundingClientRect();
    positionPopoverNear($("jxMenuPop"), r.left, r.bottom - 6);
  }

  function exportJxJson(view) {
    const jx = view?.jx;
    if (!jx) return;
    const out = {
      source: jx.name,
      image_width: jx.refW,
      image_height: jx.refH,
      mm_per_px: jx.mmPerPx || null,
      elements: jx.elements.map(e => {
        const bound = view.items.find(it => it.jxId === e.id);
        return {
          id: e.id, name: e.name, type: e.type, label: e.label,
          points: e.points, radius: e.radius, cx: e.cx, cy: e.cy,
          px_val: e.pxVal, mm_val: e.mmVal,
          bound_item: bound ? { index: bound.globalIndex, name: bound.name, actual: bound.actual, nom: bound.nom, status: bound.status } : null
        };
      })
    };
    const blob = new Blob([JSON.stringify(out, null, 2)], { type: "application/json;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${(jx.name || "program").replace(/\.[^.]+$/, "")}_selected_dims.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    toast("已导出 .jx 结构化尺寸 JSON");
  }

  function setRightRot(deg) {
    const v = activeView();
    let d = Number(deg) || 0;
    while (d > 180) d -= 360; while (d < -180) d += 360;
    v.right.rot = Number(d.toFixed(1)); v.align = null; cs.ghostPin = null;
    renderControls(); updateTransforms();
    recordHistory(`旋转实测图（${v.right.rot}°）`, "rot:" + v.id);
    schedulePreviewRefresh(); scheduleAutoSave();
  }

  function wireAll() {
    // 3 步流程切换 + 更多菜单 + 全局字号缩放 + 常驻大字引导条交互
    $("edStepTabs")?.addEventListener("click", e => {
      const b = e.target.closest(".ed-step[data-step]");
      if (b) setEdStep(Number(b.dataset.step));
    });
    $("btnMoreMenu")?.addEventListener("click", e => {
      e.stopPropagation();
      const pop = $("moreMenuPop"); if (!pop) return;
      const wasOn = pop.classList.contains("on");
      closeAllPopovers(false);
      if (wasOn) return;
      pop.classList.add("on");
      $("btnMoreMenu").classList.add("on");
      const r = e.currentTarget.getBoundingClientRect();
      const pw = pop.offsetWidth || 320;
      pop.style.left = Math.round(Math.max(12, Math.min(window.innerWidth - pw - 12, r.right - pw))) + "px";
      pop.style.top = Math.round(r.bottom + 6) + "px";
    });
    $("uiScaleSeg")?.addEventListener("click", e => {
      const b = e.target.closest("button[data-sc]");
      if (b) setUiScale(b.dataset.sc);
    });
    $("btnMoreDemo")?.addEventListener("click", () => { closeAllPopovers(false); loadTwoFaceDemo(); });
    $("v2GuideBanner")?.addEventListener("click", e => {
      const stepBtn = e.target.closest("[data-gb-step]");
      if (stepBtn) { setEdStep(Number(stepBtn.dataset.gbStep)); return; }
      const fixBtn = e.target.closest("[data-gb-fix]");
      if (fixBtn) { triggerMissingFix(cs.activeViewId, fixBtn.dataset.gbFix); return; }
      const focBtn = e.target.closest("[data-gb-focus]");
      if (focBtn) { $(focBtn.dataset.gbFocus)?.focus(); return; }
      const actBtn = e.target.closest("[data-gb-act]");
      if (actBtn) {
        if (actBtn.dataset.gbAct === "bindLeftOnly") $("btnBindLeftOnly")?.click();
        else if (actBtn.dataset.gbAct === "cancelPending") closeAllPopovers(true);
        return;
      }
      if (e.target.closest("[data-gb-export]")) {
        $("metaExportAll")?.click();
      }
    });

    // Step 1 文件夹一键选择 / 重新扫描 / 打开目录 & 快捷按钮
    $("btnPickFolder")?.addEventListener("click", pickMaterialFolder);
    $("btnRescanFolder")?.addEventListener("click", rescanMaterialFolder);
    $("btnOpenFolder")?.addEventListener("click", revealMaterialFolder);
    $("inFolder")?.addEventListener("change", async e => {
      const files = [...(e.target.files || [])];
      e.target.value = "";
      if (!files.length) return;
      const firstRel = String(files[0].webkitRelativePath || "");
      const rootName = firstRel.includes("/") ? firstRel.split("/")[0] : "素材文件夹";
      const entries = files.map(f => {
        const rp = String(f.webkitRelativePath || f.name);
        const rel = rp.startsWith(rootName + "/") ? rp.slice(rootName.length + 1) : f.name;
        return { file: f, relPath: rel };
      });
      const payload = await scanBrowserEntriesToPayload(entries, rootName);
      await applyScannedFolderPayload(payload);
    });
    $("btnS1JxGen")?.addEventListener("click", () => generateItemsFromJx(activeView()));
    $("btnS1SamplePhoto")?.addEventListener("click", () => { samplePhotoPickViewId = cs.activeViewId; $("inSamplePhoto")?.click(); });
    $("btnS2JxBind")?.addEventListener("click", () => triggerMissingFix(cs.activeViewId, "jxBind"));
    $("btnS2OpenShot")?.addEventListener("click", e => { e.stopPropagation(); openShotMenu(e.currentTarget); });
    $("btnS2BackStep1")?.addEventListener("click", () => setEdStep(1));
    $("btnS2QuickPick")?.addEventListener("click", () => $("inShot")?.click());
    $("btnToggleTableBox")?.addEventListener("click", () => {
      cs.drawerTableOpen = !cs.drawerTableOpen;
      renderDrawer();
      if (cs.drawerTableOpen) setTimeout(() => $("tablePaste")?.focus(), 40);
    });
    $("btnDrawerSortUnbound")?.addEventListener("click", () => {
      cs.drawerSortUnbound = !cs.drawerSortUnbound;
      renderControls(); renderDrawer();
    });

    // Step 3 实时预看页切签 & 刷新 & 常用话术胶囊 & 打字联想补全
    $("labPrevTabs")?.addEventListener("click", e => {
      const b = e.target.closest("button[data-lslide]");
      if (!b) return;
      cs.labPrevSlide = Number(b.dataset.lslide) || 0;
      renderStep3Preview();
    });
    $("btnS3RefreshPrev")?.addEventListener("click", () => {
      if (metaExportMode === "h5") schedulePreviewRefresh();
      else renderStep3Preview();
      toast("已刷新实时预看");
    });
    document.querySelectorAll(".pchip").forEach(c => c.addEventListener("click", () => {
      if (c.dataset.fill) {
        const inp = $(c.dataset.fill);
        if (inp) { inp.value = c.dataset.val; inp.dispatchEvent(new Event("input", { bubbles: true })); toast("已一键填入常用话术"); }
      } else if (c.dataset.append) {
        const inp = $(c.dataset.append);
        if (inp) { inp.value = inp.value.trim() ? (inp.value.trim() + " " + c.dataset.val) : c.dataset.val; inp.dispatchEvent(new Event("input", { bubbles: true })); toast("已追加工程话术"); }
      }
    }));
    const wireAutocomplete = (inputId, menuId, dictKey) => {
      const inp = $(inputId), menu = $(menuId);
      if (!inp || !menu) return;
      const list = ENG_PHRASES[dictKey] || [];
      inp.addEventListener("input", () => {
        const q = inp.value.trim();
        const hits = q && q.length <= 12 ? list.filter(p => p.kw.includes(q) || p.txt.includes(q) || p.tag.includes(q)) : [];
        if (!hits.length) { menu.classList.remove("on"); return; }
        menu.innerHTML = hits.map(h => `<button type="button" class="ac-item" data-txt="${esc(h.txt)}"><span>${esc(h.txt)}</span><small>${esc(h.tag)}</small></button>`).join("");
        menu.classList.add("on");
      });
      menu.addEventListener("click", e => {
        const it = e.target.closest(".ac-item");
        if (!it) return;
        inp.value = it.dataset.txt;
        menu.classList.remove("on");
        inp.dispatchEvent(new Event("input", { bubbles: true }));
        toast("已通过打字联想填入工程话术");
      });
    };
    wireAutocomplete("mFixture", "acFixture", "fixture");
    wireAutocomplete("mLabNote", "acLabNote", "labNote");

    $("docTitleInput").addEventListener("input", e => {
      cs.title = e.target.value;
      recordHistory("修改报告名称", "doc-title");
      scheduleAutoSave();
    });
    $("btnUndo")?.addEventListener("click", () => undoAction(false));
    $("btnRedo")?.addEventListener("click", () => { closeAllPopovers(false); redoAction(false); });
    $("btnEditHist")?.addEventListener("click", e => { e.stopPropagation(); toggleEditHistoryPopover(); });
    $("ehUndoBtn")?.addEventListener("click", () => undoAction(true));
    $("ehRedoBtn")?.addEventListener("click", () => redoAction(true));
    $("ehClose")?.addEventListener("click", () => closeAllPopovers(false));
    $("cpShot")?.addEventListener("click", e => { e.stopPropagation(); openShotMenu($("cpShot")); });
    $("cpBp")?.addEventListener("click", e => { e.stopPropagation(); openBpMenu($("cpBp")); });
    $("cpTable")?.addEventListener("click", () => { triggerMissingFix(cs.activeViewId, "tablePaste"); });
    $("cpJx")?.addEventListener("click", e => { e.stopPropagation(); openJxMenu($("cpJx")); });
    $("jmClose")?.addEventListener("click", () => closeAllPopovers(false));
    ["jmPick", "btnEmptyPickJx"].forEach(id => $(id)?.addEventListener("click", () => { closeAllPopovers(false); $("inJx")?.click(); }));
    $("inJx")?.addEventListener("change", async e => { const f = e.target.files?.[0]; if (f) await handleJxFile(f); e.target.value = ""; });
    $("jmAutoBind")?.addEventListener("click", () => { autoMatchJxToItems(activeView(), true); renderJxMenuBody(); renderAll(); recordHistory("自动关联 .jx 矢量层"); scheduleAutoSave(); });
    $("jmGenItems")?.addEventListener("click", () => generateItemsFromJx(activeView()));
    $("jmExportJson")?.addEventListener("click", () => exportJxJson(activeView()));
    $("jmClear")?.addEventListener("click", clearActiveViewJx);
    $("jmShowLayer")?.addEventListener("change", e => { const v = activeView(); if (v.jx) { v.jx.showLayer = e.target.checked; updateTransforms(); recordHistory("切换 .jx 矢量显隐", "jx-opt"); schedulePreviewRefresh(); scheduleAutoSave(); } });
    $("jmShowLabels")?.addEventListener("change", e => { const v = activeView(); if (v.jx) { v.jx.showLabels = e.target.checked; updateTransforms(); recordHistory("切换 .jx 标签显隐", "jx-opt"); schedulePreviewRefresh(); scheduleAutoSave(); } });
    $("jmScaleInp")?.addEventListener("input", e => { const v = activeView(); if (v.jx) { v.jx.mmPerPx = Number(e.target.value) || 0; renderJxMenuBody(); updateTransforms(); recordHistory("调整 .jx 像素标定", "jx-scale"); schedulePreviewRefresh(); scheduleAutoSave(); } });

    $("btnDrawer")?.addEventListener("click", () => {
      cs.drawerOpen = !cs.drawerOpen;
      if (cs.drawerOpen) cs.aiDrawerOpen = false;
      if (!cs.drawerOpen) $("drawer")?.classList.remove("is-overlay");
      renderControls();
      requestAnimationFrame(updateTransforms);
    });
    $("btnDrawerClose")?.addEventListener("click", () => {
      cs.drawerOpen = false;
      $("drawer")?.classList.remove("is-overlay");
      renderControls();
      requestAnimationFrame(updateTransforms);
    });
    $("btnAiChat")?.addEventListener("click", () => toggleAiDrawer());
    $("btnAiClose")?.addEventListener("click", () => setAiDrawerOpen(false));
    wireAiPanelEvents();
    $("drawerScopeSeg")?.addEventListener("click", e => { const b = e.target.closest("button[data-sc]"); if (!b) return; cs.drawerScope = b.dataset.sc; renderControls(); renderDrawer(); });

    $("exportModeTabs")?.addEventListener("click", e => {
      const btn = e.target.closest("button[data-em]");
      if (btn) applyExportModalMode(btn.dataset.em);
    });
    $("metaExportAll")?.addEventListener("click", async () => { await exportAllDeliverablesBundleAsync(); });
    $("projLoadDemo")?.addEventListener("click", () => { closeAllPopovers(false); loadTwoFaceDemo(); });
    $("btnDemoDual")?.addEventListener("click", loadTwoFaceDemo);
    $("btnEmptyDemo")?.addEventListener("click", loadTwoFaceDemo);
    $("btnS1GoNext")?.addEventListener("click", () => setEdStep(2));

    $("btnProjDrop")?.addEventListener("click", e => { e.stopPropagation(); openHistoryModal(false); });
    $("histClose").addEventListener("click", () => closeAllPopovers(false));
    $("histRefresh").addEventListener("click", async () => { await fetchHistoryItems(); renderHistoryModalList(); toast("已刷新历史项目"); });
    $("histNewBlank").addEventListener("click", async () => { closeAllPopovers(false); await resetBlankProject(true); });
    $("histSearch").addEventListener("input", renderHistoryModalList);
    $("histFilterSeg").addEventListener("click", e => {
      const b = e.target.closest("button[data-hf]"); if (!b) return;
      histFilterMode = b.dataset.hf;
      $("histFilterSeg").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
      renderHistoryModalList();
    });
    $("btnRecentRefresh").addEventListener("click", async () => { await refreshRecentProjects(); toast("已刷新最近编辑"); });
    $("btnRecentAll").addEventListener("click", e => { e.stopPropagation(); openHistoryModal(true); });
    $("savePill").addEventListener("click", async () => {
      const r = await saveProjectNow(true);
      if (r) toast("已手动保存：" + r.name);
      else toast("当前尚未添加截图、图纸或表格，暂无需保存");
    });
    ["metaModal", "updateModal"].forEach(mid => {
      $(mid)?.addEventListener("click", e => { if (e.target.id === mid) $(mid).classList.remove("on"); });
    });
    $("stationModal")?.addEventListener("click", e => {
      if (e.target.id === "stationModal" && !stationModalFirstLaunch) closeStationModal();
    });
    $("stationCloseBtn")?.addEventListener("click", () => closeStationModal());
    $("btnChangeStationModel")?.addEventListener("click", () => openStationModal({ firstLaunch: false, initialModel: cs.meta.model }));
    $("btnSmartModel")?.addEventListener("click", () => {
      const rec = recommendEcModel({ views: cs.views });
      cs.meta.model = rec.code;
      renderS3StationCard(cs.meta.model);
      recordHistory(`智能选型：${rec.code}`, "meta");
      renderStep3Preview();
      schedulePreviewRefresh();
      scheduleAutoSave();
      toast(`⚡ 已推荐 ${rec.code}：${rec.reason}`, 5000);
    });
    $("btnStationCfg")?.addEventListener("click", () => openStationModal({ firstLaunch: false, initialModel: getStationDefaultModel() }));
    $("stationApplyOnceBtn")?.addEventListener("click", () => {
      cs.meta.model = resolveModelKey(stationModalDraftModel);
      renderS3StationCard(cs.meta.model);
      recordHistory("临时切换本次报告设备", "meta");
      renderStep3Preview();
      schedulePreviewRefresh();
      scheduleAutoSave();
      closeStationModal(true);
      toast(`已仅为本次报告切换为：${MODELS_DB[cs.meta.model]?.code || cs.meta.model}`);
    });
    $("stationSaveDefaultBtn")?.addEventListener("click", async () => {
      const targetKey = resolveModelKey(stationModalDraftModel);
      await saveStationConfig(targetKey);
      cs.meta.model = targetKey;
      renderS3StationCard(cs.meta.model);
      recordHistory("设置本机固定测试机台", "meta");
      renderStep3Preview();
      schedulePreviewRefresh();
      scheduleAutoSave();
      closeStationModal(true);
      toast(`已绑定本机固定测试机台：${MODELS_DB[targetKey]?.code || targetKey}`);
    });
    $("btnUpdate")?.addEventListener("click", () => openUpdateModal());
    $("updClose")?.addEventListener("click", () => $("updateModal")?.classList.remove("on"));
    $("updCheckBtn")?.addEventListener("click", async () => {
      if (!bridge) { toast("自动更新需在桌面应用中运行"); return; }
      const mp = $("updMirrorSelect")?.value ?? "https://gh-proxy.com/";
      const r = await bridgeRequest({ type: "updateCheck", mirrorPrefix: mp });
      if (r && r.state) renderUpdateState(r.state);
    });
    $("updInstallBtn")?.addEventListener("click", async () => {
      if (!bridge) return;
      const r = await bridgeRequest({ type: "updateStart" });
      if (r && r.state) renderUpdateState(r.state);
    });
    $("updCancelBtn")?.addEventListener("click", async () => {
      if (!bridge) return;
      const r = await bridgeRequest({ type: "updateCancel" });
      if (r && r.state) renderUpdateState(r.state);
    });
    $("updOpenGh")?.addEventListener("click", async () => {
      if (bridge) await bridgeRequest({ type: "updateOpenRelease" });
      else window.open("https://github.com/2892698098/WTX-AutoPage/releases", "_blank");
    });
    $("updMirrorSelect")?.addEventListener("change", async () => {
      if (!bridge) return;
      const r = await bridgeRequest({ type: "updateSaveConfig", mirrorPrefix: $("updMirrorSelect").value });
      if (r && r.state) renderUpdateState(r.state);
      toast("已保存下载镜像配置");
    });
    $("updAutoCheck")?.addEventListener("change", async () => {
      if (!bridge) return;
      const r = await bridgeRequest({ type: "updateSaveConfig", autoCheck: !!$("updAutoCheck").checked });
      if (r && r.state) renderUpdateState(r.state);
    });
    const isDesktopShell = !!bridge || /[?&]desktop=1(?:&|$)/.test(location.search);
    document.body.classList.toggle("is-desktop", isDesktopShell);
    $("topVerPill")?.addEventListener("click", () => openUpdateModal());
    $("btnWinMin")?.addEventListener("click", () => { if (bridge) bridgeRequest({ type: "winMin" }); });
    $("btnWinMax")?.addEventListener("click", async () => {
      if (!bridge) return;
      const r = await bridgeRequest({ type: "winMax" });
      if (r && r.ok) applyWinMaximizedState(!!r.maximized);
    });
    $("btnWinClose")?.addEventListener("click", () => { if (bridge) bridgeRequest({ type: "winClose" }); });
    const topbarEl = document.querySelector(".topbar");
    topbarEl?.addEventListener("mousedown", e => {
      if (e.button !== 0 || !bridge) return;
      if (e.target.closest("button, input, select, textarea, a, .proj-switcher, .ed-steps, .win-ctrls, .undo-group, .more-wrap, #btnAiChat, #topVerPill")) return;
      e.preventDefault();
      if (e.detail >= 2) {
        bridgeRequest({ type: "winMax" }).then(r => { if (r && r.ok) applyWinMaximizedState(!!r.maximized); });
      } else {
        bridgeRequest({ type: "winDrag" });
      }
    });
    $("btnTheme")?.addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-mode") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-mode", next);
      if (bridge) bridgeRequest({ type: "theme", mode: next });
    });
    $("btnExportH5")?.addEventListener("click", () => openExportMetaModal("h5"));
    $("btnExportLab")?.addEventListener("click", () => openExportMetaModal("lab"));
    $("btnExportPdf")?.addEventListener("click", () => openExportMetaModal("pdf"));
    $("btnPreviewExport")?.addEventListener("click", () => openExportMetaModal("h5"));
    $("btnPreviewExportLab")?.addEventListener("click", () => openExportMetaModal("lab"));
    $("btnPreviewExportPdf")?.addEventListener("click", () => openExportMetaModal("pdf"));

    // 截屏 / 选图 / 选图纸 / 选表 / 空屏与顶部引导动作
    const triggerShotCap = () => { closeAllPopovers(false); if (bridge) bridgeRequest({ type: "startShot", slot: "shot" }); else toast("截屏需在桌面端运行，当前可直接 Ctrl+V 粘贴截图"); };
    const triggerBpCap = () => { closeAllPopovers(false); if (bridge) bridgeRequest({ type: "startShot", slot: "blueprint" }); else toast("截屏需在桌面端运行"); };
    ["btnEmptyCap", "smCap"].forEach(id => $(id)?.addEventListener("click", triggerShotCap));
    ["btnRightPick", "btnEmptyPickShot", "smPick"].forEach(id => $(id)?.addEventListener("click", () => { closeAllPopovers(false); $("inShot").click(); }));
    $("btnEmptyPasteTbl")?.addEventListener("click", () => triggerMissingFix(cs.activeViewId, "tablePaste"));
    $("btnEmptyPickBp")?.addEventListener("click", () => { closeAllPopovers(false); $("inBp")?.click(); });
    $("btnEmptyCapBp")?.addEventListener("click", triggerBpCap);
    $("stageGuideBar")?.addEventListener("click", e => {
      const closeBtn = e.target.closest("[data-gclose]");
      if (closeBtn) {
        dismissedGuideKey = $("stageGuideBar")?.dataset.gkey || "";
        $("stageGuideBar")?.classList.remove("on");
        return;
      }
      const sw = e.target.closest("[data-gview]");
      if (sw) { switchActiveView(sw.dataset.gview); return; }
      const act = e.target.closest("[data-gact]");
      if (act) {
        if (act.dataset.gact === "export") openExportMetaModal();
        else triggerMissingFix(cs.activeViewId, act.dataset.gact);
      }
    });
    $("smClear").addEventListener("click", () => {
      const v = activeView(); v.shots = []; v.activeShotId = "";
      v.right = { src: "", name: "", w: 0, h: 0, tx: 0, ty: 0, scale: 1, rot: 0, flipX: false };
      closeAllPopovers(false); renderAll(); recordHistory(`清空【${v.name}】实测图`); scheduleAutoSave();
    });
    $("smClose").addEventListener("click", () => closeAllPopovers(false));
    $("bmClose").addEventListener("click", () => closeAllPopovers(false));
    $("bmPick")?.addEventListener("click", () => { closeAllPopovers(false); $("inBp").click(); });
    $("bmCap").addEventListener("click", triggerBpCap);
    ["btnBpClearTop", "bmClear"].forEach(id => $(id).addEventListener("click", clearBlueprint));

    $("inShot").addEventListener("change", async e => {
      for (const f of [...(e.target.files || [])]) addShotToActiveView(await readFileAsDataUrl(f), f.name);
      e.target.value = "";
    });
    $("inBp").addEventListener("change", e => { const f = e.target.files?.[0]; if (f) handleBlueprintFile(f); e.target.value = ""; });
    ["btnEmptyPickTbl", "btnDrawerPickTbl"].forEach(id => $(id)?.addEventListener("click", () => $("inTable")?.click()));
    $("inTable").addEventListener("change", e => { const f = e.target.files?.[0]; if (f) handleTableFile(f); e.target.value = ""; });
    $("inSamplePhoto")?.addEventListener("change", async e => {
      const f = e.target.files?.[0];
      if (f) {
        const durl = await readFileAsDataUrl(f);
        const target = cs.views.find(v => v.id === samplePhotoPickViewId) || activeView();
        if (target) {
          target.samplePhoto = durl;
          target.samplePhotoName = f.name || "样品实物照";
          renderLabSampleStrip();
          renderGuidanceUi();
          scheduleAutoSave();
          toast(`已为【${target.name}】设置样品实物图`);
        }
      }
      e.target.value = "";
    });
    $("btnDrawerParse").addEventListener("click", () => applyImportedTableText($("tablePaste").value, `${activeView().name}粘贴表`));
    $("btnDrawerAddItem").addEventListener("click", () => {
      const v = activeView();
      const it = buildMeasuredItem({ index: v.items.length + 1, name: `检测项 ${v.items.length + 1}`, nom: 0, up: 0.05, low: -0.05, actual: null, trials: [] });
      v.items.push(it); cs.activeItemId = it.id; renderAll(); recordHistory(`新增检测项：${it.name}`); scheduleAutoSave();
    });
    $("btnFixZero").addEventListener("click", () => {
      const v = activeView();
      v.items.forEach(it => { if (v.smartZeroIds.includes(it.id)) { it.status = "RISK"; it.note = "原表标准值为 0（疑似假 NG），建议核对图纸。"; } });
      v.smartZeroIds = []; renderAll(); recordHistory("批量标注零标称风险项"); scheduleAutoSave(); toast("已补齐说明");
    });

    // 双屏选一：左图点完后的引导条动作
    $("btnBindLeftOnly").addEventListener("click", () => {
      if (!cs.pendingPin || !cs.pendingPin.leftPin) return;
      cs.ghostPin = null;
      openBindPopover(cs.pendingPin.anchorX, cs.pendingPin.anchorY);
    });
    $("btnCancelPending").addEventListener("click", () => closeAllPopovers(true));

    // 原地「绑定表格尺寸」浮窗事件
    $("bpPopClose").addEventListener("click", () => closeAllPopovers(true));
    $("bpScopeSeg").addEventListener("click", e => {
      const b = e.target.closest("button[data-s]"); if (!b) return;
      cs.bindScope = b.dataset.s; cs.bindKbdIdx = -1;
      document.querySelectorAll("#bpScopeSeg button").forEach(x => x.classList.toggle("on", x === b));
      renderBindPopoverList(true);
    });
    $("bpOnlyUnbound").addEventListener("click", () => {
      cs.bindOnlyUnbound = !cs.bindOnlyUnbound;
      cs.bindKbdIdx = -1;
      $("bpOnlyUnbound").classList.toggle("on", cs.bindOnlyUnbound);
      renderBindPopoverList(true);
    });
    $("bpStatusBar").addEventListener("click", e => {
      const b = e.target.closest("button[data-st]"); if (!b) return;
      cs.bindStatusOverride = b.dataset.st;
      document.querySelectorAll("#bpStatusBar .st-chip").forEach(x => x.classList.toggle("on", x === b));
    });
    $("bpSearch").addEventListener("input", () => { cs.bindKbdIdx = -1; renderBindPopoverList(true); });
    $("bpSearch").addEventListener("keydown", e => {
      const n = cs.bindRenderedIds.length;
      if (e.key === "Escape") { e.preventDefault(); closeAllPopovers(true); return; }
      if (e.key === "ArrowDown" && n) { e.preventDefault(); cs.bindKbdIdx = (cs.bindKbdIdx + 1) % n; renderBindPopoverList(true); return; }
      if (e.key === "ArrowUp" && n) { e.preventDefault(); cs.bindKbdIdx = (cs.bindKbdIdx - 1 + n) % n; renderBindPopoverList(true); return; }
      if (e.key === "Enter" && n) { e.preventDefault(); commitBindToItem(cs.bindRenderedIds[cs.bindKbdIdx]); }
    });
    $("bpToggleCustom").addEventListener("click", () => {
      const r = $("bpCustomRow");
      r.style.display = r.style.display === "none" ? "flex" : "none";
      if (r.style.display === "flex") $("bpCustomName").focus();
    });
    $("bpCustomOk").addEventListener("click", () => {
      const v = activeView();
      const jxEl = cs.pendingPin?.jxElem || null;
      const name = ($("bpCustomName").value || "").trim() || (jxEl?.name) || `特征 ${v.items.length + 1}`;
      const nom = toNum($("bpCustomNom").value) ?? (jxEl?.nom ?? jxEl?.mmVal ?? 0);
      const actual = jxEl?.mmVal != null ? jxEl.mmVal : (jxEl?.pxVal != null && v.jx?.mmPerPx > 0 ? round(jxEl.pxVal * v.jx.mmPerPx, 4) : null);
      const up = (jxEl?.upTol != null && jxEl.upTol > 0) ? jxEl.upTol : 0.05;
      const low = (jxEl?.downTol != null && jxEl.downTol > 0) ? -Math.abs(jxEl.downTol) : -0.05;
      const it = buildMeasuredItem({ index: v.items.length + 1, name, nom, up, low, actual, trials: actual != null ? [actual] : [] });
      v.items.push(it);
      $("bpCustomName").value = ""; $("bpCustomNom").value = "";
      commitBindToItem(it.id);
    });
    $("bpImportTbl").addEventListener("click", () => {
      closeAllPopovers(true);
      cs.aiDrawerOpen = false;
      cs.drawerOpen = true; renderControls(); $("tablePaste").focus();
    });

    // 已有标点编辑泡事件
    $("epClose").addEventListener("click", () => closeAllPopovers(false));
    $("epStatusBar").addEventListener("click", e => {
      const b = e.target.closest("button[data-st]"); if (!b) return;
      const f = findItemById(cs.editPinItemId); if (!f) return;
      f.item.status = b.dataset.st;
      document.querySelectorAll("#epStatusBar .st-chip").forEach(x => x.classList.toggle("on", x === b));
      renderAll();
      recordHistory(`修改状态 #${f.item.globalIndex} → ${(STATUS_META[f.item.status] || {}).label || f.item.status}`);
      scheduleAutoSave();
    });
    $("epNoteInp").addEventListener("input", e => {
      const f = findItemById(cs.editPinItemId); if (!f) return;
      f.item.note = e.target.value;
      recordHistory(`编辑备注 #${f.item.globalIndex}`, "pin-note:" + f.item.id);
      schedulePreviewRefresh(); scheduleAutoSave();
    });
    $("epRebind").addEventListener("click", () => {
      const f = findItemById(cs.editPinItemId); if (!f) return;
      const r = $("pinEditPopover").getBoundingClientRect();
      cs.pendingPin = {
        leftPin: f.item.leftPin ? JSON.parse(JSON.stringify(f.item.leftPin)) : null,
        rightPin: f.item.rightPin ? JSON.parse(JSON.stringify(f.item.rightPin)) : null,
        shotId: f.item.shotId || activeView().activeShotId,
        anchorX: r.left, anchorY: r.top, rebindItemId: f.item.id
      };
      openBindPopover(r.left, r.top);
    });
    $("epDelete").addEventListener("click", () => {
      const f = findItemById(cs.editPinItemId); if (!f) return;
      const lbl = `#${f.item.globalIndex} ${f.item.name}`;
      f.item.leftPin = null; f.item.rightPin = null; f.item.shotId = ""; delete f.item.jxId; delete f.item.jxName;
      closeAllPopovers(false); renderAll();
      recordHistory(`移除画布标点 ${lbl}`);
      scheduleAutoSave();
      toast(`已移除 #${f.item.globalIndex} 的画布标点（表格数据仍保留）`);
    });

    $("subTabs")?.addEventListener("click", e => {
      const b = e.target.closest("button[data-tab]"); if (!b) return;
      cs.subTab = b.dataset.tab; closeAllPopovers(false); renderControls();
      if (cs.subTab === "preview") schedulePreviewRefresh(); else requestAnimationFrame(updateTransforms);
    });
    $("previewDevices")?.addEventListener("click", e => { const b = e.target.closest("button[data-dev]"); if (!b) return; cs.previewDevice = b.dataset.dev; renderControls(); });

    // 编辑工作台双屏中央可拖拽分隔条（左右拖动调比例 · 双击恢复 50:50）
    (() => {
      const sp = $("stageSplitter"), stg = $("compareStage");
      if (!sp || !stg) return;
      let drag = null, raf = 0;
      const setSplit = pct => {
        const p = clamp(pct, 20, 80);
        stg.style.setProperty("--split-l", p.toFixed(2) + "fr");
        stg.style.setProperty("--split-r", (100 - p).toFixed(2) + "fr");
      };
      sp.addEventListener("pointerdown", e => {
        if (e.button !== 0 || stg.classList.contains("no-blueprint")) return;
        e.preventDefault();
        drag = { id: e.pointerId };
        stg.classList.add("is-resizing");
        document.body.classList.add("is-col-resizing");
        try { sp.setPointerCapture(e.pointerId); } catch {}
      });
      window.addEventListener("pointermove", e => {
        if (!drag || e.pointerId !== drag.id) return;
        const rect = stg.getBoundingClientRect();
        const innerW = Math.max(40, rect.width - 20);
        setSplit(((e.clientX - rect.left - 10) / innerW) * 100);
        if (!raf) raf = requestAnimationFrame(() => { raf = 0; updateTransforms(); });
      });
      const end = e => {
        if (!drag || (e && e.pointerId !== drag.id)) return;
        const pid = drag.id; drag = null;
        stg.classList.remove("is-resizing");
        document.body.classList.remove("is-col-resizing");
        try { sp.releasePointerCapture(pid); } catch {}
        updateTransforms();
      };
      window.addEventListener("pointerup", end);
      window.addEventListener("pointercancel", end);
      sp.addEventListener("dblclick", () => {
        setSplit(50);
        requestAnimationFrame(updateTransforms);
        toast("已恢复双屏 50% : 50% 等分");
      });
    })();

    // 右图「↻ 姿态」浮层开关
    $("btnPosturePop")?.addEventListener("click", e => {
      e.stopPropagation();
      const pop = $("posturePop"); if (!pop) return;
      const wasOn = pop.classList.contains("on");
      closeAllPopovers(false);
      if (wasOn) return;
      renderControls();
      const r = e.currentTarget.getBoundingClientRect();
      pop.classList.add("on");
      const pw = pop.offsetWidth || 304;
      pop.style.left = Math.round(Math.max(12, Math.min(window.innerWidth - pw - 12, r.right - pw))) + "px";
      pop.style.top = Math.round(r.bottom + 6) + "px";
    });
    $("postureClose")?.addEventListener("click", () => closeAllPopovers(false));

    $("btnRotM90").addEventListener("click", () => setRightRot((activeView().right.rot || 0) - 90));
    $("btnRotP90").addEventListener("click", () => setRightRot((activeView().right.rot || 0) + 90));
    $("btnRot180").addEventListener("click", () => setRightRot((activeView().right.rot || 0) + 180));
    $("btnRotReset").addEventListener("click", () => setRightRot(0));
    $("rotSlider").addEventListener("input", e => setRightRot(Number(e.target.value)));
    $("btnFlipX").addEventListener("click", () => { const v = activeView(); v.right.flipX = !v.right.flipX; v.align = null; cs.ghostPin = null; renderControls(); updateTransforms(); recordHistory("水平镜像实测图"); schedulePreviewRefresh(); scheduleAutoSave(); });
    $("btnRightFlipX")?.addEventListener("click", () => { const v = activeView(); v.right.flipX = !v.right.flipX; v.align = null; cs.ghostPin = null; renderControls(); updateTransforms(); recordHistory("水平镜像实测图与矢量"); schedulePreviewRefresh(); scheduleAutoSave(); toast(v.right.flipX ? "已水平镜像右屏实测图与 .jx 矢量" : "已恢复右屏原始朝向"); });
    $("btnBpFlipX")?.addEventListener("click", () => { cs.left.flipX = !cs.left.flipX; cs.views.forEach(vv => { vv.align = null; }); cs.ghostPin = null; renderControls(); updateTransforms(); recordHistory("水平镜像客户图纸"); schedulePreviewRefresh(); scheduleAutoSave(); toast(cs.left.flipX ? "已水平镜像左侧客户图纸" : "已恢复客户图纸原始朝向"); });
    $("onionSlider").addEventListener("input", e => { cs.onionOpacity = Number(e.target.value) || 0; renderControls(); updateOnion(); });

    $("leftZoomIn").addEventListener("click", () => { const v = $("leftViewport"); zoomPaneAt("left", 1.25, v.clientWidth / 2, v.clientHeight / 2); });
    $("leftZoomOut").addEventListener("click", () => { const v = $("leftViewport"); zoomPaneAt("left", 0.8, v.clientWidth / 2, v.clientHeight / 2); });
    $("leftZoomVal").addEventListener("click", () => { fitPane("left"); updateTransforms(); });
    $("rightZoomIn").addEventListener("click", () => { const v = $("rightViewport"); zoomPaneAt("right", 1.25, v.clientWidth / 2, v.clientHeight / 2); });
    $("rightZoomOut").addEventListener("click", () => { const v = $("rightViewport"); zoomPaneAt("right", 0.8, v.clientWidth / 2, v.clientHeight / 2); });
    $("rightZoomVal").addEventListener("click", () => { fitPane("right"); updateTransforms(); });
    $("pdfPrev").addEventListener("click", () => switchPdfPage(-1));
    $("pdfNext").addEventListener("click", () => switchPdfPage(1));
    $("btnBpRotL")?.addEventListener("click", () => setLeftRot((cs.left.rot || 0) - 90));
    $("btnBpRotR")?.addEventListener("click", () => setLeftRot((cs.left.rot || 0) + 90));
    $("btnBpAutoDeskew")?.addEventListener("click", () => autoDeskewBlueprintAsync(cs.left.src, { forceApply: false }));
    $("btnAiAutoPin")?.addEventListener("click", e => aiAutoPinBlueprintAsync({ overwrite: !!e.shiftKey }));

    // 设备分类选择弹窗（仅修改草稿选中项，点保存/本次应用后才生效）
    $("modelCatTabs")?.addEventListener("click", e => {
      const b = e.target.closest(".mcat-btn[data-series]");
      if (!b) return;
      syncModelPickerUi(stationModalDraftModel, b.dataset.series, "all");
    });
    $("modelSubTabs")?.addEventListener("click", e => {
      const b = e.target.closest(".msub-btn[data-sub]");
      if (!b) return;
      syncModelPickerUi(stationModalDraftModel, modelPickerSeries, b.dataset.sub);
    });
    $("modelCardGrid")?.addEventListener("click", e => {
      const card = e.target.closest(".mitem-card[data-model]");
      if (!card) return;
      syncModelPickerUi(card.dataset.model, modelPickerSeries, modelPickerSub);
    });

    [
      ["mCustomer", "customer"], ["mSample", "sample"], ["mModel", "model"],
      ["mEngineer", "engineer"], ["mCycle", "cycle"], ["mFixture", "fixture"],
      ["mUiStyle", "uiStyle"], ["mLabTitle", "labTitle"], ["mLabReq", "labReq"],
      ["mLabSensor", "labSensor"], ["mLabNote", "labNote"]
    ].forEach(([id, k]) => $(id)?.addEventListener(id === "mUiStyle" || id === "mModel" ? "change" : "input", e => {
      cs.meta[k] = e.target.value;
      if (id === "mModel") {
        renderS3StationCard(cs.meta.model);
        renderStep3Preview();
      }
      if (id === "mCustomer") {
        $("fldCustomer")?.classList.toggle("is-missing", !e.target.value.trim());
        renderGuidanceUi();
        renderStep3Preview();
      }
      recordHistory("编辑报告抬头信息", "meta");
      schedulePreviewRefresh();
      scheduleAutoSave();
    }));
    $("mEmbed3d")?.addEventListener("change", e => { cs.meta.embed3d = !!e.target.checked; recordHistory("切换第 3 页 3D 展厅嵌入", "meta"); schedulePreviewRefresh(); });
    $("mLabAppendix")?.addEventListener("change", e => { cs.meta.labIncludeAppendix = !!e.target.checked; applyExportModalMode(metaExportMode); recordHistory("切换方案企业彩页附录", "meta"); scheduleAutoSave(); });

    // 全局拖放（支持直接拖入整个检测素材文件夹，也支持一次拖入多个文件自动归类）
    let dragDepth = 0;
    document.addEventListener("dragenter", e => {
      e.preventDefault();
      dragDepth++;
      $("folderHero")?.classList.add("is-drag");
    });
    document.addEventListener("dragleave", () => {
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) $("folderHero")?.classList.remove("is-drag");
    });
    document.addEventListener("dragover", e => e.preventDefault());
    document.addEventListener("drop", async e => {
      e.preventDefault();
      dragDepth = 0;
      $("folderHero")?.classList.remove("is-drag");

      // 优先检测是否拖入了文件夹
      const dtItems = [...(e.dataTransfer?.items || [])];
      const dirEntries = dtItems.map(it => typeof it.webkitGetAsEntry === "function" ? it.webkitGetAsEntry() : null).filter(ent => ent && ent.isDirectory);
      if (dirEntries.length > 0) {
        const rootDir = dirEntries[0];
        const items = await readDirectoryEntryFiles(rootDir, "", 0);
        const payload = await scanBrowserEntriesToPayload(items, rootDir.name || "素材文件夹");
        await applyScannedFolderPayload(payload);
        return;
      }

      const files = [...(e.dataTransfer?.files || [])];
      if (!files.length) return;
      for (const f of files) {
        const stem = (f.name || "").replace(/\.[^.]+$/, "");
        if (/\.jx$/i.test(f.name)) await handleJxFile(f);
        else if (/\.(csv|tsv|txt|xlsx?)$/i.test(f.name)) await handleTableFile(f);
        else if (/\.pdf$/i.test(f.name)) await handleBlueprintFile(f);
        else if ((f.type && f.type.startsWith("image/")) || /\.(bmp|png|jpe?g|webp|tif|tiff)$/i.test(f.name)) {
          if (RX_SAMPLE_PHOTO.test(stem)) {
            const v = activeView();
            v.samplePhoto = await readFileAsDataUrl(f);
            v.samplePhotoName = f.name;
            renderLabSampleStrip(); renderGuidanceUi(); scheduleAutoSave();
            toast(`已归类为【${v.name}】样品实物照：${f.name}`);
          } else if (RX_BLUEPRINT_IMG.test(stem)) {
            await handleBlueprintFile(f);
          } else {
            addShotToActiveView(await readFileAsDataUrl(f), f.name);
          }
        }
      }
    });

    // 全局 Ctrl+V 粘贴截图（入当前面素材库）或粘贴表格（入当前面数据表）
    document.addEventListener("paste", async e => {
      const tag = (e.target?.tagName || "").toLowerCase();
      const cd = e.clipboardData; if (!cd) return;
      for (const item of cd.items || []) {
        if (item.type && item.type.startsWith("image/")) {
          e.preventDefault();
          const f = item.getAsFile();
          if (f) { addShotToActiveView(await readFileAsDataUrl(f), `${activeView().name}粘贴图_${new Date().toTimeString().slice(0, 8).replace(/:/g, "")}.png`); toast(`已粘贴到【${activeView().name}】素材库`); }
          return;
        }
      }
      if (tag !== "input" && tag !== "textarea") {
        const txt = cd.getData("text/plain");
        if (txt && (txt.includes("\t") || txt.includes(",")) && txt.split(/\r?\n/).length >= 2) {
          e.preventDefault();
          applyImportedTableText(txt, `${activeView().name}剪贴板表`);
        }
      }
    });

    // 点击空白关闭轻菜单泡；Esc 取消待绑定锚点与浮窗；按住空格临时拖拽画布
    document.addEventListener("pointerdown", e => {
      if (!e.target.closest(".popover, .ac-menu, #fldFixture, #fldLabNote, #projSwitcher, #undoGroup, #moreWrap, #cpShot, #cpBp, #cpJx, #btnS2OpenShot, #btnPosturePop, .pin-node, .jx-elem, #ghostPin")) {
        if ($("shotMenuPop")?.classList.contains("on") || $("bpMenuPop")?.classList.contains("on") || $("jxMenuPop")?.classList.contains("on") || $("pinEditPopover")?.classList.contains("on") || $("posturePop")?.classList.contains("on") || $("projMenuPop")?.classList.contains("on") || $("editHistPop")?.classList.contains("on") || $("canvasCtxMenu")?.classList.contains("on") || $("moreMenuPop")?.classList.contains("on") || $("acFixture")?.classList.contains("on") || $("acLabNote")?.classList.contains("on")) {
          closeAllPopovers(false);
        }
      }
    });
    document.addEventListener("contextmenu", e => {
      e.preventDefault();
    });
    document.addEventListener("keydown", e => {
      if (e.key === "F5" || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "r")) {
        e.preventDefault();
        return;
      }
      if (e.key === "Escape") {
        closeAllPopovers(true);
        ["metaModal", "updateModal"].forEach(mid => $(mid)?.classList.remove("on"));
        if (!stationModalFirstLaunch) closeStationModal();
        if (aiState.cfgOpen) setAiCfgOpen(false);
      }
      const keyLow = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && !e.altKey && (keyLow === "z" || keyLow === "y")) {
        const tag = (e.target?.tagName || "").toLowerCase();
        const isTyping = tag === "input" || tag === "textarea" || !!e.target?.isContentEditable;
        if (!isTyping) {
          e.preventDefault();
          if (keyLow === "y" || (keyLow === "z" && e.shiftKey)) redoAction(false);
          else undoAction(false);
          return;
        }
      }
      if (e.code === "Space" && !e.repeat) {
        const tag = (e.target?.tagName || "").toLowerCase();
        const modalOn = ["updateModal", "stationModal"].some(mid => $(mid)?.classList.contains("on")) || $("projMenuPop")?.classList.contains("on");
        if (tag !== "input" && tag !== "textarea" && tag !== "select" && !modalOn && cs.edStep === 2) {
          e.preventDefault();
          spacePan = true;
          renderControls();
        }
      }
      if ((e.ctrlKey || e.metaKey) && keyLow === "s") {
        e.preventDefault();
        saveProjectNow(true).then(r => { if (r) toast("已保存：" + r.name); });
      }
    });
    document.addEventListener("keyup", e => {
      if (e.code === "Space" && spacePan) {
        spacePan = false;
        renderControls();
      }
    });
    window.addEventListener("blur", () => {
      if (spacePan) { spacePan = false; renderControls(); }
    });

    bindViewport("left");
    bindViewport("right");
    window.addEventListener("resize", () => requestAnimationFrame(updateTransforms));
    window.addEventListener("beforeunload", () => { if (saveTimer) saveProjectNow(true); });
  }

  /* ========================================================================
     10. AI API 对话助手（BYOK 多服务商预设 + 流式 SSE + 实时检测数据上下文）
     ======================================================================== */
  const AI_LS_KEY = "inspect_studio_ai_cfg_v1";
  const AI_PRESETS = {
    offline:     { label: "本地离线快诊", baseUrl: "local://offline",                                    model: "内置计量规则引擎",         models: ["内置计量规则引擎"], needsKey: false },
    deepseek:    { label: "DeepSeek",    baseUrl: "https://api.deepseek.com/v1",                       model: "deepseek-flash",           models: ["deepseek-flash", "deepseek-v4.1-flash-1214", "deepseek-v4-flash", "deepseek-chat", "deepseek-reasoner"], needsKey: true },
    qwen:        { label: "通义千问",     baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1", model: "qwen-vl-max",              models: ["qwen-vl-max", "qwen-vl-plus", "qwen-plus", "qwen-max", "qwen-turbo", "qwq-plus"], needsKey: true },
    zhipu:       { label: "智谱 GLM",     baseUrl: "https://open.bigmodel.cn/api/paas/v4",              model: "glm-4-plus",               models: ["glm-4-plus", "glm-4-flash", "glm-4v-plus", "glm-4.1v-thinking-flash"], needsKey: true },
    kimi:        { label: "Kimi",        baseUrl: "https://api.moonshot.cn/v1",                        model: "moonshot-v1-8k",           models: ["moonshot-v1-8k", "moonshot-v1-32k", "kimi-k2-0711-preview"], needsKey: true },
    siliconflow: { label: "硅基流动",     baseUrl: "https://api.siliconflow.cn/v1",                     model: "deepseek-ai/DeepSeek-V3",  models: ["deepseek-ai/DeepSeek-V3", "deepseek-ai/DeepSeek-R1", "Qwen/Qwen2.5-72B-Instruct", "Qwen/Qwen2.5-VL-72B-Instruct"], needsKey: true },
    gemini:      { label: "Gemini",      baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai", model: "gemini-2.5-flash",  models: ["gemini-2.5-flash", "gemini-2.5-pro"], needsKey: true },
    openai:      { label: "OpenAI",      baseUrl: "https://api.openai.com/v1",                         model: "gpt-4.1-mini",             models: ["gpt-4.1-mini", "gpt-4.1", "gpt-4o-mini", "gpt-4o", "o3-mini"], needsKey: true },
    ollama:      { label: "本地 Ollama",  baseUrl: "http://localhost:11434/v1",                         model: "qwen2.5:7b",               models: ["qwen2.5:7b", "deepseek-r1:8b", "llama3.2:latest"], needsKey: false },
    custom:      { label: "自定义",       baseUrl: "",                                                  model: "",                         models: [], needsKey: false }
  };

  const AI_QUICK_PROMPTS = [
    {
      title: "诊断超差与波动原因",
      sub: "排查 NG / 风险项与重复性极差根因",
      prompt: "请逐项分析当前检测数据中的 NG / 风险项和波动较大的尺寸，指出可能的原因（如边缘对比度、装夹姿态、光路景深、公差设定），并给出可落地的排查与改善建议。"
    },
    {
      title: "生成客户交付总结",
      sub: "可直接发给客户的简明结论与建议",
      prompt: "请基于当前项目的全部测量面与实测数据，生成一份可直接发给客户的简洁中文检测总结（包含总体判定、关键风险提示、节拍与落地建议），控制在 250 字以内。"
    },
    {
      title: "推荐检测机型与工装",
      sub: "匹配 SC 闪测 / EC 二次元 / SPT 3D 具体型号",
      prompt: "请结合本项目的零件尺寸、公差要求与 2D 不可测项，在 WTX-SC 闪测仪（桌面标准 JX-SC19X16/SC34X29/SC100X80/SCC100X80-19X16、正光升降 40mm G系列 SC19X16G/SC34X29G/SC100X80G/SCC100X80-19X16G、立卧一体 JX-LW100X80、落地大视野 JX-SC190X127/SC186X186/SC271X203）、WTX-EC 二次元（WTX-EC2010/JX-EC3020/JX-EC4030/JX-EC5040）与 3D 线扫平台（JX-PT300×500/JX-PT800×600/JX-SPT400×500）中给出最匹配的具体型号及工装治具建议。"
    },
    {
      title: "精炼工装结论短句",
      sub: "生成可直接填入报告抬头的简洁文案",
      prompt: "请根据当前测量面与检测特征，帮我写一句专业、客观、28 字以内的「工装与装夹结论」（仅输出这一句话即可，便于直接填入报告抬头）。"
    }
  ];

  const DEFAULT_AI_SYSTEM_PROMPT =
    "你是 InspectStudio 精密光学尺寸检测与工业计量专家助手，熟悉浙江匠选（WTX / JONVIS）全系 19 款产品：WTX-SC 一键式闪测仪 12 款（桌面标准 JX-SC19X16/SC34X29/SC100X80/SCC100X80-19X16；40mm 正光自动升降 G 系列 JX-SC19X16G/SC34X29G/SC100X80G/SCC100X80-19X16G；立卧一体 90° 翻转 JX-LW100X80；济南青花岗岩落地大视野 JX-SC190X127/SC186X186 2500万/SC271X203 6500万）、WTX-EC 高精度二次元影像测量仪 4 款（WTX-EC2010 与济南青花岗岩三轴 CNC JX-EC3020/JX-EC4030/JX-EC5040，行程 200×100 至 500×400 mm，8路分区环光，可选光谱共焦测高）、3D 线扫平台 3 款（JX-PT300×500/JX-PT800×600/JX-SPT400×500），以及 SPC 统计公差分析（极差 R / 6σ / 公差占比）与装夹工装设计。" +
    "请使用简洁、专业、结构化的中文回复。若上下文附带了当前检测项目的实测数据，请直接引用真实的序号（如 #1、#2）和数值进行分析，不要编造未测数据。";

  const aiState = {
    cfgLoaded: false,
    cfgOpen: false,
    streaming: false,
    activeChatId: "",
    webAbort: null,
    fetchedModels: [],
    config: {
      provider: "deepseek",
      baseUrl: "https://api.deepseek.com/v1",
      apiKey: "",
      model: "deepseek-flash",
      systemPrompt: "",
      temperature: 0.4,
      attachContext: true,
      attachImage: false
    },
    messages: [] // [{ id, role: "user"|"assistant", content, reasoning, model, withImg, streaming, stopped, error, ts }]
  };

  function aiNormalizeChatEndpoint(baseUrl) {
    let raw = String(baseUrl || "").trim();
    if (!raw) return "";
    if (!/^https?:\/\//i.test(raw)) raw = "https://" + raw;
    try {
      const u = new URL(raw);
      let p = u.pathname.replace(/\/+$/, "");
      if (!/\/chat\/completions$/i.test(p)) {
        if (/\/(?:v\d+(?:beta\d*)?(?:\/openai)?|openai)$/i.test(p)) p += "/chat/completions";
        else p += "/v1/chat/completions";
      }
      u.pathname = p;
      return u.toString();
    } catch {
      return "";
    }
  }

  function aiNormalizeModelsEndpoint(baseUrl) {
    const ep = aiNormalizeChatEndpoint(baseUrl);
    if (!ep) return "";
    try {
      const u = new URL(ep);
      u.pathname = u.pathname.replace(/\/chat\/completions$/i, "/models");
      return u.toString();
    } catch {
      return "";
    }
  }

  function aiIsConfigured(cfg = aiState.config) {
    if (!cfg) return false;
    if (cfg.provider === "offline") return true;
    if (!String(cfg.baseUrl || "").trim() || !String(cfg.model || "").trim()) return false;
    const isLocal = /^https?:\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0)(?::\d+)?/i.test(String(cfg.baseUrl).trim()) || cfg.provider === "ollama";
    if (isLocal) return true;
    return !!String(cfg.apiKey || "").trim();
  }

  function aiSyncConfigFromInputs() {
    if (!$("aiBaseUrl")) return aiState.config;
    aiState.config = {
      ...aiState.config,
      baseUrl: ($("aiBaseUrl").value || "").trim(),
      apiKey: ($("aiApiKey").value || "").trim(),
      model: ($("aiModel").value || "").trim(),
      temperature: clamp(Number($("aiTemp")?.value ?? 0.4) || 0, 0, 2),
      systemPrompt: ($("aiSysPrompt")?.value || "").trim(),
      attachContext: $("aiCtxChk") ? !!$("aiCtxChk").checked : true,
      attachImage: $("aiImgChk") ? !!$("aiImgChk").checked : false
    };
    return aiState.config;
  }

  function aiApplyConfigToInputs() {
    const c = aiState.config;
    if ($("aiBaseUrl")) $("aiBaseUrl").value = c.baseUrl || "";
    if ($("aiApiKey")) $("aiApiKey").value = c.apiKey || "";
    if ($("aiModel")) $("aiModel").value = c.model || "";
    if ($("aiTemp")) $("aiTemp").value = String(c.temperature ?? 0.4);
    if ($("aiTempVal")) $("aiTempVal").textContent = Number(c.temperature ?? 0.4).toFixed(1);
    if ($("aiSysPrompt")) $("aiSysPrompt").value = c.systemPrompt || "";
    if ($("aiCtxChk")) $("aiCtxChk").checked = c.attachContext !== false;
    if ($("aiImgChk")) $("aiImgChk").checked = !!c.attachImage;
    renderAiModelDatalist();
    renderAiHeaderStatus();
  }

  const AI_MODEL_TAGS = {
    "deepseek-flash": "V4.1 视觉",
    "deepseek-v4.1-flash-1214": "V4.1 快照",
    "deepseek-v4-flash": "V4 视觉",
    "deepseek-reasoner": "推理",
    "qwen-vl-max": "视觉",
    "qwen-vl-plus": "视觉",
    "glm-4v-plus": "视觉",
    "glm-4.1v-thinking-flash": "视觉",
    "gemini-2.5-flash": "视觉",
    "gemini-2.5-pro": "视觉",
    "gpt-4o": "视觉",
    "gpt-4o-mini": "视觉",
    "gpt-4.1": "视觉",
    "gpt-4.1-mini": "视觉"
  };

  function normalizeAiModelForProvider(baseUrl, model) {
    const m = String(model || "").trim();
    if (!m) return m;
    if (/api\.deepseek\.com/i.test(String(baseUrl || "")) && /^deepseek[\s_-]*(?:v?4(?:\.1)?[\s_-]*flash|flash[\s_-]*v?4(?:\.1)?)$/i.test(m)) {
      return "deepseek-flash";
    }
    return m;
  }

  function renderAiModelDatalist() {
    const dl = $("aiModelDatalist");
    const presetModels = (AI_PRESETS[aiState.config.provider]?.models || []);
    const all = [...new Set([...presetModels, ...aiState.fetchedModels])];
    if (dl) dl.innerHTML = all.map(m => `<option value="${esc(m)}"></option>`).join("");
    const chips = $("aiModelChips");
    if (chips) {
      const cur = normalizeAiModelForProvider(aiState.config.baseUrl, aiState.config.model);
      chips.innerHTML = all.slice(0, 12).map(m => {
        const tag = AI_MODEL_TAGS[m.toLowerCase()] || "";
        return `<button type="button" class="ai-mchip${m.toLowerCase() === cur.toLowerCase() ? " on" : ""}" data-m="${esc(m)}"><span>${esc(m)}</span>${tag ? `<i class="ai-mchip-tag">${esc(tag)}</i>` : ""}</button>`;
      }).join("");
      chips.style.display = all.length ? "flex" : "none";
    }
  }

  function renderAiHeaderStatus() {
    const c = aiState.config;
    const isOffline = c.provider === "offline";
    const ready = aiIsConfigured(c);
    const preset = AI_PRESETS[c.provider];
    $("btnAiChat")?.classList.toggle("is-ready", ready);
    $("aiCfgDot")?.classList.toggle("ready", ready);
    $("aiModelPill")?.classList.toggle("is-ready", ready);
    $("aiMpDot")?.classList.toggle("ready", ready);
    const pillTxt = $("aiModelPillTxt");
    if (pillTxt) {
      pillTxt.textContent = isOffline
        ? "本地离线快诊 · 免 API Key"
        : (ready
          ? `${preset && c.provider !== "custom" ? preset.label + " · " : ""}${c.model}`
          : "未配置 API · 点此填写");
    }
    document.querySelectorAll("#aiPresets .ai-preset").forEach(b => {
      b.classList.toggle("on", b.dataset.p === c.provider);
    });
    const grid = document.querySelector("#aiCfgPanel .ai-cfg-grid");
    if (grid) grid.style.display = isOffline ? "none" : "flex";
    const ep = aiNormalizeChatEndpoint(c.baseUrl);
    const hint = $("aiEndpointHint");
    if (hint) {
      hint.textContent = ep ? ("→ " + ep.replace(/^https?:\/\//i, "")) : "自动补全 /chat/completions";
      hint.title = ep || "";
    }
    const keyHint = $("aiKeyHint");
    if (keyHint) {
      keyHint.textContent = c.provider === "ollama"
        ? "本地 Ollama 无需填写 Key"
        : (bridge ? "Windows DPAPI 加密保存于本机" : "仅保存在当前浏览器本地");
    }
  }

  function setAiCfgStatus(kind, msg) {
    const el = $("aiCfgStatus");
    if (!el) return;
    el.className = "ai-cfg-status" + (kind ? " " + kind : "");
    el.textContent = msg || "";
  }

  function setAiCfgOpen(open) {
    aiState.cfgOpen = !!open;
    $("aiCfgPanel")?.classList.toggle("on", aiState.cfgOpen);
    $("btnAiCfgToggle")?.classList.toggle("on", aiState.cfgOpen);
  }

  function updateAiContextBadge() {
    const badge = $("aiCtxBadge");
    if (!badge) return;
    const all = allItemsWithView();
    badge.textContent = `${cs.views.length}面·${all.length}项`;
  }

  async function loadAiConfig() {
    if (aiState.cfgLoaded) return;
    aiState.cfgLoaded = true;
    try {
      if (bridge) {
        const r = await bridgeRequest({ type: "aiConfigGet" });
        if (r && r.ok && r.config) aiState.config = { ...aiState.config, ...r.config };
      } else {
        const raw = localStorage.getItem(AI_LS_KEY);
        if (raw) aiState.config = { ...aiState.config, ...JSON.parse(raw) };
      }
    } catch {}
    aiApplyConfigToInputs();
  }

  async function persistAiConfig(silent = false) {
    const cfg = aiSyncConfigFromInputs();
    try {
      if (bridge) {
        const r = await bridgeRequest({ type: "aiConfigSave", config: cfg });
        if (r && r.ok && r.config) aiState.config = { ...aiState.config, ...r.config };
      } else {
        localStorage.setItem(AI_LS_KEY, JSON.stringify(cfg));
      }
      renderAiHeaderStatus();
      if (!silent) {
        setAiCfgStatus("ok", "✓ 配置已安全保存到本机");
        toast("已保存 AI API 配置");
      }
      return true;
    } catch (err) {
      if (!silent) setAiCfgStatus("err", "保存失败：" + (err?.message || err));
      return false;
    }
  }

  async function setAiDrawerOpen(open) {
    cs.aiDrawerOpen = !!open;
    if (cs.aiDrawerOpen) {
      cs.drawerOpen = false;
      closeAllPopovers(false);
    }
    renderControls();
    if (cs.aiDrawerOpen) {
      await loadAiConfig();
      updateAiContextBadge();
      if (!aiIsConfigured()) setAiCfgOpen(true);
      renderAiHeaderStatus();
      renderAiMessages();
      setTimeout(() => {
        if (aiState.cfgOpen && !aiIsConfigured()) $("aiApiKey")?.focus({ preventScroll: true });
        else $("aiInput")?.focus({ preventScroll: true });
      }, 220);
    }
  }

  function toggleAiDrawer() {
    setAiDrawerOpen(!cs.aiDrawerOpen);
  }

  function buildProjectAiContext() {
    const all = allItemsWithView();
    const pr = getProjectReadiness();
    const lines = [];
    lines.push(`# 当前 InspectStudio 检测项目上下文`);
    lines.push(`- 报告名称：${cs.title || "未命名检测报告"}`);
    if (cs.meta.customer) lines.push(`- 客户名称：${cs.meta.customer}`);
    if (cs.meta.sample) lines.push(`- 样品名称：${cs.meta.sample}`);
    lines.push(`- 推荐机型：${resolveModelKey(cs.meta.model)} · 节拍：${cs.meta.cycle || "-"} · 工装结论：${cs.meta.fixture || "-"}`);
    lines.push(`- 客户图纸：${hasBlueprint() ? `已载入（${cs.left.name}）` : "未载入（单图标注模式）"}`);
    lines.push(`- 测量面数：${cs.views.length} 个 · 总检测项：${all.length} 项（已标点 ${pr.boundCnt}/${pr.allCount}）`);
    if (pr.missingReq.length) {
      lines.push(`- 当前缺少必需文件：${pr.missingReq.map(m => `${m.viewName}缺${m.short}`).join("、")}`);
    }

    let okN = 0, ngN = 0, riskN = 0, unmeasN = 0;
    all.forEach(({ item }) => {
      if (item.status === "OK") okN++;
      else if (item.status === "NG") ngN++;
      else if (item.status === "RISK") riskN++;
      else if (item.status === "UNMEAS") unmeasN++;
    });
    if (all.length) {
      lines.push(`- 总体状态统计：合格 ${okN} 项 / 超差 NG ${ngN} 项 / 风险或偶超 ${riskN} 项 / 2D不可测 ${unmeasN} 项`);
    }

    let emitted = 0;
    const MAX_ITEMS = 80;
    cs.views.forEach(v => {
      lines.push("");
      lines.push(`## 测量面【${v.name}】（截图 ${Math.max(v.shots.length, v.right.src ? 1 : 0)} 张 · 重复测量 ${v.maxTrials || 1} 次${v.jx?.elements?.length ? ` · .jx ${v.jx.elements.length}元素` : ""}）`);
      if (!v.items.length) {
        lines.push("（本面尚未导入检测数据表）");
        return;
      }
      lines.push("| 序号 | 名称 | 标准值 | 上/下公差 | 实测均值 | 极差R | 6σ | 公差占比 | 状态 | 备注 |");
      lines.push("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
      for (const it of v.items) {
        if (emitted >= MAX_ITEMS) break;
        emitted++;
        const unit = it.unit || "mm";
        const tolBand = (it.up != null && it.low != null) ? (it.up - it.low) : 0;
        const mean = it.actual;
        const rng = it.range;
        const sig6 = it.std != null ? round(it.std * 6, 4) : null;
        const usage = (tolBand > 0 && rng != null) ? `${Math.round((rng / tolBand) * 100)}%` : "-";
        const stLbl = (STATUS_META[it.status] || {}).label || it.status;
        const tolStr = `+${it.up ?? 0}/${it.low ?? 0}`;
        const noteStr = String(it.note || "").replace(/\|/g, "/").replace(/\s+/g, " ").trim();
        lines.push(`| #${it.globalIndex} | ${String(it.name || "").replace(/\|/g, "/")} | ${it.nom ?? "-"}${unit} | ${tolStr} | ${mean ?? "-"} | ${rng ?? "-"} | ${sig6 ?? "-"} | ${usage} | ${stLbl}${it.ootCount ? `(${it.ootCount}次超差)` : ""} | ${noteStr || "-"} |`);
      }
    });
    if (all.length > MAX_ITEMS) {
      lines.push(`\n（注：为节省上下文，已展示前 ${MAX_ITEMS} 项，共 ${all.length} 项）`);
    }
    return lines.join("\n");
  }

  function captureActiveShotForAi() {
    return new Promise(resolve => {
      const v = activeView();
      const src = (v?.right?.src) || (cs.left?.src) || "";
      if (!src) return resolve("");
      const img = new Image();
      img.onload = () => {
        try {
          const nw = img.naturalWidth || img.width || 1;
          const nh = img.naturalHeight || img.height || 1;
          const maxSide = 1024;
          const s = Math.min(1, maxSide / Math.max(nw, nh));
          const w = Math.max(1, Math.round(nw * s));
          const h = Math.max(1, Math.round(nh * s));
          const cv = document.createElement("canvas");
          cv.width = w; cv.height = h;
          const ctx = cv.getContext("2d");
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          resolve(cv.toDataURL("image/jpeg", 0.82));
        } catch { resolve(""); }
      };
      img.onerror = () => resolve("");
      img.src = src;
    });
  }

  function renderAiInlineMd(text) {
    let s = esc(text || "");
    const codes = [];
    s = s.replace(/`([^`\n]+)`/g, (_, code) => {
      const idx = codes.length;
      codes.push(`<code>${code}</code>`);
      return `\u0001C${idx}\u0002`;
    });
    s = s.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/\*([^*\n]+)\*/g, "<em>$1</em>");
    s = s.replace(/\u0001C(\d+)\u0002/g, (_, i) => codes[Number(i)] || "");
    return s;
  }

  function renderAiMarkdown(md) {
    const raw = String(md || "").replace(/\r\n?/g, "\n");
    if (!raw.trim()) return "";

    const fences = [];
    const safe = raw.replace(/```([\w-]*)\n([\s\S]*?)```/g, (_, lang, code) => {
      const idx = fences.length;
      fences.push(`<pre><code${lang ? ` data-lang="${esc(lang)}"` : ""}>${esc(code.replace(/\n$/, ""))}</code></pre>`);
      return `\n\u0001F${idx}\u0002\n`;
    });

    const lines = safe.split("\n");
    const out = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      const trim = line.trim();
      if (!trim) { i++; continue; }

      const fMatch = trim.match(/^\u0001F(\d+)\u0002$/);
      if (fMatch) {
        out.push(fences[Number(fMatch[1])] || "");
        i++; continue;
      }

      if (/^---+$|^\*\*\*+$/.test(trim)) {
        out.push("<hr/>");
        i++; continue;
      }

      const hMatch = trim.match(/^(#{1,4})\s+(.+)$/);
      if (hMatch) {
        const lvl = hMatch[1].length;
        out.push(`<h${lvl}>${renderAiInlineMd(hMatch[2])}</h${lvl}>`);
        i++; continue;
      }

      if (/^>\s?/.test(trim)) {
        const bq = [];
        while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
          bq.push(renderAiInlineMd(lines[i].trim().replace(/^>\s?/, "")));
          i++;
        }
        out.push(`<blockquote>${bq.join("<br/>")}</blockquote>`);
        continue;
      }

      // Markdown table
      if (trim.includes("|") && i + 1 < lines.length && /^\|?[\s:-]+\|[\s|:-]+$/.test(lines[i + 1].trim())) {
        const parseRow = r => r.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map(c => c.trim());
        const headers = parseRow(trim);
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].trim().includes("|")) {
          rows.push(parseRow(lines[i]));
          i++;
        }
        out.push(
          `<table><thead><tr>${headers.map(h => `<th>${renderAiInlineMd(h)}</th>`).join("")}</tr></thead><tbody>` +
          rows.map(r => `<tr>${headers.map((_, ci) => `<td>${renderAiInlineMd(r[ci] ?? "")}</td>`).join("")}</tr>`).join("") +
          `</tbody></table>`
        );
        continue;
      }

      // Unordered list
      if (/^[-*•]\s+/.test(trim)) {
        const items = [];
        while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
          items.push(`<li>${renderAiInlineMd(lines[i].trim().replace(/^[-*•]\s+/, ""))}</li>`);
          i++;
        }
        out.push(`<ul>${items.join("")}</ul>`);
        continue;
      }

      // Ordered list
      if (/^\d+[.)]\s+/.test(trim)) {
        const items = [];
        while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
          items.push(`<li>${renderAiInlineMd(lines[i].trim().replace(/^\d+[.)]\s+/, ""))}</li>`);
          i++;
        }
        out.push(`<ol>${items.join("")}</ol>`);
        continue;
      }

      // Paragraph
      const pLines = [];
      while (i < lines.length) {
        const t = lines[i].trim();
        if (!t || /^\u0001F\d+\u0002$/.test(t) || /^(#{1,4})\s+/.test(t) || /^[-*•]\s+/.test(t) || /^\d+[.)]\s+/.test(t) || /^>\s?/.test(t) || /^---+$/.test(t)) break;
        pLines.push(renderAiInlineMd(lines[i]));
        i++;
      }
      if (pLines.length) out.push(`<p>${pLines.join("<br/>")}</p>`);
    }
    return out.join("");
  }

  function renderAiComposerState() {
    const sendBtn = $("aiSendBtn"), stopBtn = $("aiStopBtn"), inp = $("aiInput");
    if (sendBtn) sendBtn.style.display = aiState.streaming ? "none" : "inline-flex";
    if (stopBtn) stopBtn.style.display = aiState.streaming ? "inline-flex" : "none";
    if (inp) inp.placeholder = aiState.streaming ? "AI 正在回复中…" : "向 AI 提问或写结论（Enter 发送）…";
  }

  function renderAiMessages(keepScrollBottom = true) {
    const list = $("aiMsgList");
    if (!list) return;

    if (!aiState.messages.length) {
      const configured = aiIsConfigured();
      list.innerHTML = `
        <div class="ai-welcome" id="aiWelcome">
          <div class="ai-welcome-hero">
            <h4>✦ ${configured ? "AI 计量助手已就绪，点击下方卡片或直接提问" : "填入 API Key，或免 Key 启用本地离线快诊"}</h4>
            <p>支持 DeepSeek、通义千问、智谱 GLM、Kimi、硅基流动、Gemini、OpenAI、本地 Ollama 及任意 OpenAI 兼容接口；也可免 API Key 使用内置计量规则引擎快速分析数据与选型。</p>
            ${configured ? "" : `<button type="button" class="ai-offline-cta" data-ai-enable-offline="1">⚡ 暂不填 Key，立即启用「本地离线快诊」</button>`}
          </div>
          <div class="ai-quick-grid">
            ${AI_QUICK_PROMPTS.map((q, idx) => `
              <button type="button" class="ai-quick-card" data-qidx="${idx}">
                <strong>${esc(q.title)}</strong>
                <span>${esc(q.sub)}</span>
              </button>`).join("")}
          </div>
        </div>`;
      renderAiComposerState();
      return;
    }

    const lastAssistantIdx = aiState.messages.map(m => m.role).lastIndexOf("assistant");
    list.innerHTML = aiState.messages.map((m, idx) => {
      if (m.role === "user") {
        return `
          <div class="ai-msg user" data-mid="${esc(m.id)}">
            <div class="ai-msg-meta">
              ${m.withCtx ? `<span class="ai-msg-tag">📎 含检测数据</span>` : ""}
              ${m.withImg ? `<span class="ai-msg-tag">📷 含实测图</span>` : ""}
              <span>${esc(m.ts || "")}</span>
            </div>
            <div class="ai-bubble">${esc(m.displayContent || m.content)}</div>
          </div>`;
      }
      const hasThink = !!(m.reasoning && m.reasoning.trim());
      const hasContent = !!(m.content && m.content.trim());
      const thinkHtml = hasThink
        ? `<details class="ai-think"${m.streaming && !hasContent ? " open" : ""}><summary>💭 ${m.streaming && !hasContent ? "深度思考中…" : "查看深度思考过程"}</summary><div class="ai-think-body">${esc(m.reasoning)}</div></details>`
        : "";
      const bodyHtml = m.error
        ? `<div class="ai-md">${esc(m.content || "请求失败")}</div>`
        : (hasContent
          ? `<div class="ai-md">${renderAiMarkdown(m.content)}</div>`
          : (m.streaming ? `<div class="ai-typing"><i></i><span>正在生成回复…</span></div>` : `<div class="ai-md" style="color:var(--ink-3);">（无回复内容）</div>`));
      const actsHtml = !m.streaming ? `
        <div class="ai-msg-acts">
          ${hasContent && !m.error ? `<button type="button" class="ai-act-btn" data-ai-act="copy" data-mid="${esc(m.id)}">📋 复制</button>` : ""}
          ${hasContent && !m.error ? `<button type="button" class="ai-act-btn" data-ai-act="fixture" data-mid="${esc(m.id)}" title="提取首句精炼文本填入报告抬头的「工装结论」">📝 填入工装结论</button>` : ""}
          ${idx === lastAssistantIdx ? `<button type="button" class="ai-act-btn" data-ai-act="retry" data-mid="${esc(m.id)}">🔄 重新生成</button>` : ""}
        </div>` : "";
      return `
        <div class="ai-msg assistant${m.error ? " is-error" : ""}" data-mid="${esc(m.id)}">
          <div class="ai-msg-meta">
            <span class="ai-msg-tag">${esc(m.model || aiState.config.model || "AI")}</span>
            <span>${esc(m.ts || "")}</span>
          </div>
          <div class="ai-bubble">
            ${thinkHtml}
            ${bodyHtml}
            ${m.streaming && hasContent ? `<div class="ai-typing" style="margin-top:6px;"><i></i><span>流式输出中…</span></div>` : ""}
            ${m.stopped ? `<div class="ai-stopped-tag">已手动停止生成</div>` : ""}
          </div>
          ${actsHtml}
        </div>`;
    }).join("");

    renderAiComposerState();
    if (keepScrollBottom) list.scrollTop = list.scrollHeight;
  }

  let aiRenderRaf = 0;
  function scheduleAiRender() {
    if (aiRenderRaf) return;
    aiRenderRaf = requestAnimationFrame(() => {
      aiRenderRaf = 0;
      renderAiMessages(true);
    });
  }

  function handleAiStreamDelta(chatId, contentDelta, reasonDelta) {
    if (!chatId || chatId !== aiState.activeChatId) return;
    const msg = aiState.messages.find(m => m.id === chatId);
    if (!msg) return;
    if (reasonDelta) msg.reasoning = (msg.reasoning || "") + reasonDelta;
    if (contentDelta) msg.content = (msg.content || "") + contentDelta;
    scheduleAiRender();
  }

  function handleAiStreamDone(chatId, stopped) {
    if (!chatId || chatId !== aiState.activeChatId) return;
    const msg = aiState.messages.find(m => m.id === chatId);
    if (msg) {
      msg.streaming = false;
      msg.stopped = !!stopped;
    }
    aiState.streaming = false;
    aiState.activeChatId = "";
    aiState.webAbort = null;
    renderAiMessages(true);
  }

  function handleAiStreamError(chatId, message) {
    if (chatId && aiState.activeChatId && chatId !== aiState.activeChatId) return;
    const msg = aiState.messages.find(m => m.id === (chatId || aiState.activeChatId));
    if (msg) {
      msg.streaming = false;
      msg.error = true;
      msg.content = message || "AI 请求失败，请检查 API 地址、Key 与模型名称";
    }
    aiState.streaming = false;
    aiState.activeChatId = "";
    aiState.webAbort = null;
    renderAiMessages(true);
  }

  function stopAiStream() {
    if (!aiState.streaming) return;
    const cid = aiState.activeChatId;
    if (bridge) {
      bridgeRequest({ type: "aiChatStop", chatId: cid }, 5000);
    } else if (aiState.webAbort) {
      try { aiState.webAbort.abort(); } catch {}
    }
  }

  async function runWebAiStream(chatId, cfg, apiMessages) {
    const endpoint = aiNormalizeChatEndpoint(cfg.baseUrl);
    if (!endpoint) { handleAiStreamError(chatId, "API 地址格式无效，请检查 Base URL"); return; }
    const ctrl = new AbortController();
    aiState.webAbort = ctrl;
    try {
      const headers = { "Content-Type": "application/json", "Accept": "text/event-stream" };
      if (cfg.apiKey) headers["Authorization"] = "Bearer " + cfg.apiKey;
      const resp = await fetch(endpoint, {
        method: "POST",
        headers,
        signal: ctrl.signal,
        body: JSON.stringify({
          model: cfg.model,
          temperature: clamp(Number(cfg.temperature ?? 0.4) || 0, 0, 2),
          stream: true,
          messages: apiMessages
        })
      });
      if (!resp.ok) {
        const txt = await resp.text().catch(() => "");
        let detail = txt;
        try {
          const j = JSON.parse(txt);
          detail = j?.error?.message || j?.message || txt;
        } catch {}
        handleAiStreamError(chatId, `HTTP ${resp.status}：${String(detail || resp.statusText).slice(0, 220)}`);
        return;
      }
      const ctype = (resp.headers.get("content-type") || "").toLowerCase();
      if (ctype.includes("application/json")) {
        const j = await resp.json();
        const ch = j?.choices?.[0]?.message || {};
        if (ch.content || ch.reasoning_content) handleAiStreamDelta(chatId, ch.content || "", ch.reasoning_content || "");
        handleAiStreamDone(chatId, false);
        return;
      }
      const reader = resp.body.getReader();
      const dec = new TextDecoder("utf-8");
      let buf = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let nl;
        while ((nl = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, nl).trim();
          buf = buf.slice(nl + 1);
          if (!line || line.startsWith(":") || !line.startsWith("data:")) continue;
          const data = line.slice(5).trim();
          if (data === "[DONE]") { handleAiStreamDone(chatId, false); return; }
          try {
            const j = JSON.parse(data);
            if (j.error) { handleAiStreamError(chatId, j.error.message || String(j.error)); return; }
            const d = j?.choices?.[0]?.delta || {};
            const c = d.content || "";
            const r = d.reasoning_content || d.reasoning || "";
            if (c || r) handleAiStreamDelta(chatId, c, r);
          } catch {}
        }
      }
      handleAiStreamDone(chatId, false);
    } catch (err) {
      if (err?.name === "AbortError") handleAiStreamDone(chatId, true);
      else handleAiStreamError(chatId, "请求失败（浏览器端可能受跨域 CORS 限制，桌面端已内置直连代理）：" + (err?.message || err));
    }
  }

  // 内置本地离线计量分析引擎（免 API Key / 断网也能直接分析数据、推荐闪测仪/二次元、生成工装结论）
  function buildOfflineMetrologyReply(userText) {
    const q = String(userText || "");
    const all = allItemsWithView();
    const okList = all.filter(x => x.item.status === "OK");
    const ngList = all.filter(x => x.item.status === "NG");
    const riskList = all.filter(x => x.item.status === "RISK");
    const unmeasList = all.filter(x => x.item.status === "UNMEAS");
    const mKey = resolveModelKey(cs.meta.model);
    const mObj = MODELS_DB[mKey] || MODELS_DB["JX-SCC100X80-19X16"];
    const maxDim = all.reduce((mx, { item }) => Math.max(mx, Math.abs(Number(item.nom) || 0), Math.abs(Number(item.actual) || 0)), 0);
    const worstRange = all
      .filter(x => x.item.range != null && x.item.up != null && x.item.low != null && (x.item.up - x.item.low) > 0)
      .map(x => ({ ...x, pct: (x.item.range / (x.item.up - x.item.low)) * 100 }))
      .sort((a, b) => b.pct - a.pct);

    if (/结论短句|一句话|28\s*字|仅输出这一句/.test(q) || (/工装|装夹/.test(q) && !/推荐|机型|型号|选型/.test(q))) {
      if (cs.views.length >= 2) return "正面免工装直接平放载物玻璃，侧面配简易 L 型靠山块贴平基准一键测量。";
      if (mObj.series === "ec") return "建议配简易限位治具固定基准面，由二次元 CNC 自动巡边全尺寸检测。";
      return "免定制工装，工件直接平放超白载物玻璃即可一键全尺寸测量。";
    }

    if (/推荐|机型|型号|选型|闪测|二次元/.test(q)) {
      let recCode = mKey, reason = "";
      if (unmeasList.length > 0 && maxDim > 100) {
        recCode = "JX-EC3020";
        reason = `存在 ${unmeasList.length} 项 2D 不可测/高度类特征且最大尺寸约 ${maxDim.toFixed(1)} mm，建议选用 **二次元影像测量仪 JX-EC3020（可配光谱共焦）**。`;
      } else if (maxDim > 180) {
        recCode = "JX-SC271X203";
        reason = `最大特征尺寸约 ${maxDim.toFixed(1)} mm 超出常规桌面视野，建议选用 **落地大视野闪测仪 JX-SC271X203** 或 **二次元 JX-EC3020 / EC4030**。`;
      } else if (maxDim > 100) {
        recCode = "JX-SC190X127";
        reason = `最大特征尺寸约 ${maxDim.toFixed(1)} mm，建议选用 **大视野闪测仪 JX-SC190X127（190×127 mm）** 或 **二次元 JX-EC3020**。`;
      } else if (maxDim > 0 && maxDim <= 18) {
        recCode = "JX-SC19X16";
        reason = `零件尺寸紧凑（≤ ${maxDim.toFixed(1)} mm），建议选用 **高倍微视野闪测仪 JX-SC19X16（±1.5 μm）** 或 **双视野 JX-SCC100X80-19X16**。`;
      } else {
        recCode = "JX-SCC100X80-19X16";
        reason = `当前工件尺寸适中，推荐 **双视野旗舰闪测仪 JX-SCC100X80-19X16（100×80 + 19×16 mm）**，兼顾全局快检与微米级局部特征。`;
      }
      const rSpec = MODELS_DB[recCode] || mObj;
      return `### 🎯 设备选型与工装建议（本地离线快诊）\n\n- **优先推荐**：\`${rSpec.code}\`（${rSpec.title}）\n- **选型依据**：${reason}\n- **关键参数**：视野/行程 ${rSpec.rangeShort} ｜ 精度 ${rSpec.accShort} ｜ 节拍 ${rSpec.cycleShort}\n- **工装建议**：${cs.views.length >= 2 ? "多面检测建议正面免工装平放、侧面配简易 L 型靠山块贴平基准。" : "单面常规轮廓免定制工装，直接平放载物玻璃即可。"}`;
    }

    if (/客户.*总结|交付总结|简明结论/.test(q) && all.length) {
      const passRate = ((okList.length / all.length) * 100).toFixed(1);
      return `### 📝 客户交付总结（本地离线快诊）\n\n本次针对 **${cs.meta.sample || "待测样品"}** 完成 **${cs.views.length} 个测量面、共 ${all.length} 项** 精密尺寸验证，合格率 **${passRate}%**（合格 ${okList.length} 项${ngList.length ? `、超差 ${ngList.length} 项` : ""}${riskList.length ? `、风险关注 ${riskList.length} 项` : ""}${unmeasList.length ? `、2D 不可测 ${unmeasList.length} 项` : ""}）。推荐配置 **${mObj.code}**（${mObj.rangeShort}，${mObj.accShort}），单件节拍约 **${cs.meta.cycle || mObj.cycleShort}**；${cs.meta.fixture || "免定制工装平放即可测量"}。${ngList.length || riskList.length ? "建议针对异常项重点复核倒角反光与来料基准贴平度。" : "各项重复性稳定，满足产线全检交付要求。"}`;
    }

    if (!all.length) {
      return `### ✦ 本地离线计量助手已就绪\n\n当前项目暂未导入实测数据表。你可以：\n1. 在 **① 放素材** 中选择素材文件夹（自动识别截图与数据表）；\n2. 或点击顶部 **⚙ API设置**，切换 DeepSeek / 通义千问 / Gemini / Ollama 并填入 API Key，开启大模型自由问答。`;
    }

    const passRate = ((okList.length / all.length) * 100).toFixed(1);
    const lines = [
      `### 📊 实测数据诊断摘要（本地离线快诊）`,
      `- **评估规模**：${cs.views.length} 个测量面 · 共 **${all.length}** 项（合格 **${okList.length}** / NG **${ngList.length}** / 风险 **${riskList.length}** / 不可测 **${unmeasList.length}**，合格率 **${passRate}%**）`,
      `- **当前选型**：\`${mObj.code}\`（${mObj.rangeShort} · ${mObj.accShort}）`
    ];
    if (ngList.length || riskList.length) {
      lines.push(`\n**重点关注项（超差 / 风险）**：`);
      [...ngList, ...riskList].slice(0, 6).forEach(({ view, item }) => {
        lines.push(`- **#${item.globalIndex} ${item.name}**（${view.name}）：实测 \`${item.actual ?? "-"}\` vs 标准 \`${item.nom ?? "-"}\`（+${item.up ?? 0}/${item.low ?? 0}），极差 R = \`${item.range ?? "-"}\` → 建议核查边缘对比度、倒角反光及来料贴平度。`);
      });
    } else {
      lines.push(`\n- **总体结论**：全部 **${all.length}** 项实测尺寸均稳定落于图纸公差带内，无超差项，满足交付要求。`);
    }
    if (worstRange.length) {
      const top = worstRange.slice(0, 3).map(x => `#${x.item.globalIndex} ${x.item.name}（极差占比 ${Math.round(x.pct)}%）`).join("、");
      lines.push(`- **波动前三项**：${top}。`);
    }
    lines.push(`\n> 💡 当前为免 Key 本地规则分析；如需更深入开放问答，点右上角 **⚙ API设置** 填入 DeepSeek / 通义千问 / Gemini API Key 即可切换大模型流式对话。`);
    return lines.join("\n");
  }

  async function sendAiMessage(textOverride = null, displayOverride = null) {
    if (aiState.streaming) return;
    await loadAiConfig();
    const cfg = aiSyncConfigFromInputs();
    if (!aiIsConfigured(cfg)) {
      setAiCfgOpen(true);
      setAiCfgStatus("err", "请先填写 API Key（或点上方「🔒 本地离线快诊」免 Key 直接使用）");
      toast("请先配置 API Key 或切换「本地离线快诊」");
      return;
    }

    const inp = $("aiInput");
    const userText = (textOverride != null ? String(textOverride) : (inp?.value || "")).trim();
    if (!userText) return;

    await persistAiConfig(true);
    if (aiState.cfgOpen) setAiCfgOpen(false);
    if (inp && textOverride == null) { inp.value = ""; inp.style.height = "auto"; }

    const withCtx = cfg.attachContext !== false;
    const imgDataUrl = (cfg.provider !== "offline" && cfg.attachImage) ? await captureActiveShotForAi() : "";
    const withImg = !!imgDataUrl;
    const nowHm = new Date().toTimeString().slice(0, 5);

    aiState.messages.push({
      id: "u_" + Date.now() + "_" + Math.random().toString(36).slice(2, 5),
      role: "user",
      content: userText,
      displayContent: displayOverride ? String(displayOverride).trim() : "",
      withCtx,
      withImg,
      ts: nowHm
    });

    const chatId = "a_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6);
    aiState.messages.push({
      id: chatId,
      role: "assistant",
      content: "",
      reasoning: "",
      model: cfg.provider === "offline" ? "本地离线快诊" : cfg.model,
      streaming: true,
      stopped: false,
      error: false,
      ts: nowHm
    });
    aiState.streaming = true;
    aiState.activeChatId = chatId;
    renderAiMessages(true);

    if (cfg.provider === "offline") {
      const replyText = buildOfflineMetrologyReply(userText);
      setTimeout(() => {
        handleAiStreamDelta(chatId, replyText, "");
        handleAiStreamDone(chatId, false);
      }, 120);
      return;
    }

    // 组装 OpenAI messages 数组（系统提示词 + 实时检测上下文 + 最近 12 轮对话）
    const sysParts = [cfg.systemPrompt || DEFAULT_AI_SYSTEM_PROMPT];
    if (withCtx) sysParts.push(buildProjectAiContext());

    const apiMessages = [{ role: "system", content: sysParts.join("\n\n") }];
    const history = aiState.messages.slice(0, -1).filter(m => !m.error && (m.content || "").trim()).slice(-14);
    history.forEach((m, idx) => {
      const isLatestUser = idx === history.length - 1 && m.role === "user";
      if (isLatestUser && withImg) {
        apiMessages.push({
          role: "user",
          content: [
            { type: "text", text: m.content },
            { type: "image_url", image_url: { url: imgDataUrl } }
          ]
        });
      } else {
        apiMessages.push({ role: m.role, content: m.content });
      }
    });

    if (bridge) {
      const r = await bridgeRequest({ type: "aiChatStart", chatId, config: cfg, messages: apiMessages }, 15000);
      if (!r || !r.ok) handleAiStreamError(chatId, (r && r.message) || "启动桌面端 AI 对话失败");
    } else {
      runWebAiStream(chatId, cfg, apiMessages);
    }
  }

  async function testAiConnection() {
    const cfg = aiSyncConfigFromInputs();
    const normModel = normalizeAiModelForProvider(cfg.baseUrl, cfg.model);
    if (normModel !== cfg.model) {
      cfg.model = normModel;
      aiState.config.model = normModel;
      if ($("aiModel")) $("aiModel").value = normModel;
      renderAiModelDatalist();
      renderAiHeaderStatus();
    }
    if (cfg.provider === "offline") {
      setAiCfgStatus("ok", "✓ 本地离线计量快诊引擎已就绪（免 Key · 0 延迟）");
      await persistAiConfig(true);
      return;
    }
    if (!cfg.baseUrl || !cfg.model) {
      setAiCfgStatus("err", "请先填写 API 地址与模型名称");
      return;
    }
    const btn = $("aiTestBtn");
    if (btn) btn.disabled = true;
    setAiCfgStatus("", "正在测试连接…");
    try {
      if (bridge) {
        const r = await bridgeRequest({ type: "aiTest", config: cfg }, 30000);
        if (r && r.ok) {
          setAiCfgStatus("ok", "✓ " + (r.message || "连接成功"));
          await persistAiConfig(true);
        } else {
          setAiCfgStatus("err", "✕ " + ((r && r.message) || "连接失败"));
        }
      } else {
        const ep = aiNormalizeChatEndpoint(cfg.baseUrl);
        const t0 = performance.now();
        const headers = { "Content-Type": "application/json" };
        if (cfg.apiKey) headers["Authorization"] = "Bearer " + cfg.apiKey;
        const isReasoning = /^(o1|o3|o4)|reasoner|deepseek-r1|qwq/i.test(cfg.model || "");
        const bodyObj = isReasoning
          ? { model: cfg.model, messages: [{ role: "user", content: "Reply with OK" }], stream: false }
          : { model: cfg.model, messages: [{ role: "user", content: "Reply with OK" }], max_tokens: 64, temperature: 0, stream: false };
        const resp = await fetch(ep, {
          method: "POST",
          headers,
          body: JSON.stringify(bodyObj)
        });
        const ms = Math.round(performance.now() - t0);
        if (resp.ok) {
          setAiCfgStatus("ok", `✓ 连接成功（${ms} ms）`);
          await persistAiConfig(true);
        } else {
          const txt = await resp.text().catch(() => "");
          setAiCfgStatus("err", `✕ HTTP ${resp.status}：${txt.slice(0, 140)}`);
        }
      }
    } catch (err) {
      setAiCfgStatus("err", "✕ 测试失败：" + (err?.message || err));
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function fetchAiModels() {
    const cfg = aiSyncConfigFromInputs();
    if (!cfg.baseUrl) { setAiCfgStatus("err", "请先填写 API 地址"); return; }
    const btn = $("aiFetchModelsBtn");
    if (btn) btn.disabled = true;
    setAiCfgStatus("", "正在拉取模型列表…");
    try {
      let models = [];
      if (bridge) {
        const r = await bridgeRequest({ type: "aiListModels", config: cfg }, 20000);
        if (!r || !r.ok) { setAiCfgStatus("err", "✕ " + ((r && r.message) || "拉取失败")); return; }
        models = r.models || [];
      } else {
        const ep = aiNormalizeModelsEndpoint(cfg.baseUrl);
        const headers = {};
        if (cfg.apiKey) headers["Authorization"] = "Bearer " + cfg.apiKey;
        const resp = await fetch(ep, { headers });
        if (!resp.ok) { setAiCfgStatus("err", `✕ HTTP ${resp.status}`); return; }
        const j = await resp.json();
        models = Array.isArray(j.data) ? j.data.map(x => x.id).filter(Boolean) : [];
      }
      aiState.fetchedModels = models;
      renderAiModelDatalist();
      if (models.length && !($("aiModel")?.value || "").trim()) {
        $("aiModel").value = models[0];
        aiSyncConfigFromInputs();
        renderAiHeaderStatus();
      }
      setAiCfgStatus("ok", `✓ 已拉取 ${models.length} 个接口模型（下方已合并内置推荐模型如 deepseek-flash，点选或手填均可）`);
    } catch (err) {
      setAiCfgStatus("err", "✕ 拉取失败：" + (err?.message || err));
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function wireAiPanelEvents() {
    $("btnAiCfgToggle")?.addEventListener("click", () => setAiCfgOpen(!aiState.cfgOpen));
    $("aiModelPill")?.addEventListener("click", () => setAiCfgOpen(!aiState.cfgOpen));
    $("btnAiClear")?.addEventListener("click", () => {
      if (aiState.streaming) stopAiStream();
      aiState.messages = [];
      renderAiMessages();
      toast("已清空 AI 对话记录");
    });

    $("aiPresets")?.addEventListener("click", e => {
      const b = e.target.closest("button[data-p]");
      if (!b) return;
      const key = b.dataset.p;
      const p = AI_PRESETS[key];
      if (!p) return;
      aiState.config.provider = key;
      if (key !== "custom") {
        aiState.config.baseUrl = p.baseUrl;
        aiState.config.model = p.model;
      }
      aiState.fetchedModels = [];
      aiApplyConfigToInputs();
      setAiCfgStatus(key === "offline" ? "ok" : "", key === "offline"
        ? "✓ 已切换为本地离线快诊（免 Key，点保存或直接提问即可）"
        : `已切换预设：${p.label}${key === "ollama" ? "（本地运行无需 Key）" : ""}`);
      if (key === "offline") persistAiConfig(true);
      else if (key !== "ollama" && !aiState.config.apiKey) $("aiApiKey")?.focus();
    });

    ["aiBaseUrl", "aiApiKey", "aiModel", "aiSysPrompt"].forEach(id => {
      $(id)?.addEventListener("input", () => {
        aiSyncConfigFromInputs();
        if (id === "aiModel" || id === "aiBaseUrl") renderAiModelDatalist();
        renderAiHeaderStatus();
      });
    });
    $("aiModelChips")?.addEventListener("click", e => {
      const chip = e.target.closest(".ai-mchip[data-m]");
      if (!chip) return;
      const m = chip.dataset.m || "";
      if ($("aiModel")) $("aiModel").value = m;
      aiSyncConfigFromInputs();
      renderAiModelDatalist();
      renderAiHeaderStatus();
    });
    $("aiTemp")?.addEventListener("input", e => {
      const val = Number(e.target.value) || 0;
      if ($("aiTempVal")) $("aiTempVal").textContent = val.toFixed(1);
      aiSyncConfigFromInputs();
    });
    ["aiCtxChk", "aiImgChk"].forEach(id => {
      $(id)?.addEventListener("change", () => {
        aiSyncConfigFromInputs();
        persistAiConfig(true);
      });
    });

    $("aiKeyEye")?.addEventListener("click", () => {
      const inp = $("aiApiKey");
      if (!inp) return;
      const show = inp.type === "password";
      inp.type = show ? "text" : "password";
      $("aiKeyEye").textContent = show ? "🙈" : "👁";
    });

    $("aiTestBtn")?.addEventListener("click", () => testAiConnection());
    $("aiFetchModelsBtn")?.addEventListener("click", () => fetchAiModels());
    $("aiSaveCfgBtn")?.addEventListener("click", async () => {
      const ok = await persistAiConfig(false);
      if (ok && aiIsConfigured()) {
        setTimeout(() => { if (aiState.cfgOpen) setAiCfgOpen(false); }, 550);
      }
    });

    $("aiMsgList")?.addEventListener("click", e => {
      const offBtn = e.target.closest("[data-ai-enable-offline]");
      if (offBtn) {
        aiState.config.provider = "offline";
        aiState.config.baseUrl = AI_PRESETS.offline.baseUrl;
        aiState.config.model = AI_PRESETS.offline.model;
        aiApplyConfigToInputs();
        setAiCfgOpen(false);
        persistAiConfig(true);
        renderAiMessages();
        toast("已启用本地离线快诊（免 API Key，可直接点下方快捷提问）");
        return;
      }
      const qBtn = e.target.closest("[data-qidx]");
      if (qBtn) {
        const q = AI_QUICK_PROMPTS[Number(qBtn.dataset.qidx)];
        if (q) sendAiMessage(q.prompt, q.title);
        return;
      }
      const actBtn = e.target.closest("[data-ai-act]");
      if (!actBtn) return;
      const act = actBtn.dataset.aiAct;
      const mid = actBtn.dataset.mid;
      const msg = aiState.messages.find(m => m.id === mid);
      if (act === "copy" && msg) {
        navigator.clipboard?.writeText(msg.content || "").then(() => toast("已复制 AI 回复")).catch(() => toast("复制失败"));
      } else if (act === "fixture" && msg) {
        const rawLines = (msg.content || "").split(/\r?\n/);
        let picked = "";
        for (const rl of rawLines) {
          const clean = rl.replace(/[`*"]/g, "").trim();
          const m = clean.match(/工装(?:建议|与装夹结论|结论)?[：:]\s*(.+)$/);
          if (m && m[1].trim().length >= 4) { picked = m[1].trim(); break; }
        }
        if (!picked) {
          picked = rawLines
            .filter(s => !/^\s*#+\s/.test(s))
            .map(s => s.replace(/^[#>*\-\d.\s`"]+/, "").replace(/[`*"]/g, "").trim())
            .find(s => s.length >= 4) || "";
        }
        if (!picked) { toast("未找到可填入的工装结论文本"); return; }
        cs.meta.fixture = picked.slice(0, 64);
        if ($("mFixture")) $("mFixture").value = cs.meta.fixture;
        recordHistory("AI 写入工装结论");
        schedulePreviewRefresh();
        scheduleAutoSave();
        toast("已填入报告抬头「工装结论」：" + cs.meta.fixture);
      } else if (act === "retry") {
        const idx = aiState.messages.findIndex(m => m.id === mid);
        let lastUser = null;
        for (let k = idx - 1; k >= 0; k--) {
          if (aiState.messages[k].role === "user") { lastUser = aiState.messages[k]; break; }
        }
        if (!lastUser) return;
        const promptText = lastUser.content;
        aiState.messages = aiState.messages.slice(0, aiState.messages.indexOf(lastUser));
        sendAiMessage(promptText);
      }
    });

    const inp = $("aiInput");
    if (inp) {
      inp.addEventListener("input", () => {
        inp.style.height = "auto";
        inp.style.height = Math.min(128, Math.max(22, inp.scrollHeight)) + "px";
      });
      inp.addEventListener("keydown", e => {
        if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
          e.preventDefault();
          sendAiMessage();
        }
      });
    }
    $("aiSendBtn")?.addEventListener("click", () => sendAiMessage());
    $("aiStopBtn")?.addEventListener("click", () => stopAiStream());
  }

  async function boot() {
    try { setUiScale(localStorage.getItem("is_ui_scale") || "std", true); } catch {}
    await loadStationConfig();
    cs.meta.model = getStationDefaultModel();
    wireAll();
    setSaveStatus("idle", "就绪");
    renderAll();
    resetUndoHistory("初始状态");
    if (bridge) {
      const ur = await bridgeRequest({ type: "updateGetState" });
      if (ur && ur.state) renderUpdateState(ur.state);
      const ws = await bridgeRequest({ type: "winGetState" });
      if (ws && ws.ok) applyWinMaximizedState(!!ws.maximized);
    }
    await loadAiConfig();
    refreshRecentProjects();
    if (!stationCfg.configured && !/[?&]skipSetup=1(?:&|$)/.test(location.search)) {
      openStationModal({ firstLaunch: true, initialModel: getStationDefaultModel() });
    }
    window.InspectStudio = { cs, MODELS_DB, EC_SUBGROUPS, resolveModelKey, isEcModel, recommendEcModel, detectTolMismatch, setEdStep, setUiScale, setLeftRot, autoDeskewBlueprintAsync, aiAutoPinBlueprintAsync, uprightNormToRawBlueprintUV, rawBlueprintUVToUprightNorm, renderUprightBlueprintForVlmAsync, renderAnnotatedShotForVlmAsync, focusLeftBlueprintForItem, loadTwoFaceDemo, pickMaterialFolder, rescanMaterialFolder, applyScannedFolderPayload, switchActiveView, addAndSwitchNextView, clearBlueprint, applyImportedTableText, applyImportedJxText, generateItemsFromJx, addShotToActiveView, buildStandaloneReportHtmlAsync, buildPrintablePdfHtmlAsync, buildLabProposalPayloadAsync, buildLabProposalPdfHtmlAsync, exportHtmlReport, exportPdfReport, exportLabPptxReport, exportLabPdfReport, exportAllDeliverablesBundleAsync, openExportMetaModal, openStationModal, saveStationConfig, getStationConfig: () => ({ ...stationCfg }), saveProjectNow, openHistoryModal, refreshRecentProjects, undoAction, redoAction, jumpToHistory, getUndoHistory: () => undoStack.map((x, i) => ({ index: i, label: x.label, time: x.time, current: i === undoIdx })), setAiDrawerOpen, setAiCfgOpen, sendAiMessage, testAiConnection, aiState };
  }

  boot();
})();
