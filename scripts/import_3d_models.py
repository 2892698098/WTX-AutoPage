#!/usr/bin/env python3
"""
Imports all 15 official 3D model HTML files from D:\\Documents\\工作文档\\三维图纸
into InspectStudio's deduplicated wwwroot/assets/models3d/ structure:
  - three.min.js                  (shared once across all 15 models)
  - meshes/<meshKey>.bin.gz       (9 deduplicated lossless binary CAD meshes)
  - shells/<slug>.html            (15 lightweight ~160 KB shells with unified
                                   #embed=1, rp3d* bridge, and spotlight auto-demo)
"""
import base64
import hashlib
import json
import os
import re
import sys

SRC_ROOT = r"D:\Documents\工作文档\三维图纸"
DST_ROOT = r"D:\PPT-AutoWrite\_repo\inspect-studio\src\InspectStudio\wwwroot\assets\models3d"
MESH_DIR = os.path.join(DST_ROOT, "meshes")
SHELL_DIR = os.path.join(DST_ROOT, "shells")
os.makedirs(MESH_DIR, exist_ok=True)
os.makedirs(SHELL_DIR, exist_ok=True)

MODEL_MAP = [
    # (slug, code, meshKey, kind, relPath)
    ("jx-sc19x16",           "JX-SC19X16",           "sc-std", "sc", r"闪测仪全系\JX-SC19X16 超小视野闪测仪.html"),
    ("jx-sc34x29",           "JX-SC34X29",           "sc-std", "sc", r"闪测仪全系\JX-SC34X29 小视野闪测仪.html"),
    ("jx-sc100x80",          "JX-SC100X80",          "sc-std", "sc", r"闪测仪全系\JX-SC100X80 一键式闪测仪.html"),
    ("jx-scc100x80-19x16",   "JX-SCC100X80-19X16",   "sc-std", "sc", r"闪测仪全系\JX-SCC100X80-19X16 双视野闪测仪.html"),
    ("jx-sc19x16g",          "JX-SC19X16G",          "sc-g",   "sc", r"闪测仪全系\JX-SC19X16G 正光自动升降闪测仪.html"),
    ("jx-sc34x29g",          "JX-SC34X29G",          "sc-g",   "sc", r"闪测仪全系\JX-SC34X29G 正光自动升降闪测仪.html"),
    ("jx-sc100x80g",         "JX-SC100X80G",         "sc-g",   "sc", r"闪测仪全系\JX-SC100X80G 正光自动升降闪测仪.html"),
    ("jx-scc100x80-19x16g",  "JX-SCC100X80-19X16G",  "sc-g",   "sc", r"闪测仪全系\JX-SCC100X80-19X16G 双视野正光自动升降闪测仪.html"),
    ("jx-lw100x80",          "JX-LW100X80",          "lw100",  "sc", r"闪测仪全系\JX-LW100X80 立卧一体闪测仪.html"),
    ("jx-sc190x127",         "JX-SC190X127",         "sc190",  "sc", r"闪测仪全系\JX-SC190X127 大视野闪测仪.html"),
    ("jx-sc186x186",         "JX-SC186X186",         "sc186",  "sc", r"闪测仪全系\JX-SC186X186 大视野闪测仪.html"),
    ("jx-sc271x203",         "JX-SC271X203",         "sc271",  "sc", r"闪测仪全系\JX-SC271X203 超大视野闪测仪.html"),
    ("jx-ec3020",            "JX-EC3020",            "ec3020", "ec", r"二次元全系\JX-EC3020 二次元影像测量仪.html"),
    ("jx-ec4030",            "JX-EC4030",            "ec4030", "ec", r"二次元全系\JX-EC4030 二次元影像测量仪.html"),
    ("jx-ec5040",            "JX-EC5040",            "ec5040", "ec", r"二次元全系\JX-EC5040 二次元影像测量仪.html"),
]

EMBED_CSS = r"""
  /* ==================== InspectStudio 报告第 3 页融合嵌入 & 聚光灯自动演示 ==================== */
  #btn-expand { display: none; }
  body.embed-mode #btn-expand { display: inline-flex; align-items: center; gap: 3px; }
  body.embed-mode .top-hud { top: 12px; left: 14px; right: 14px; gap: 8px; }
  body.embed-mode .title-pill { padding: 6px 13px 6px 8px; gap: 9px; max-width: 52%; }
  body.embed-mode .brand-orb { width: 28px; height: 28px; font-size: 10px; flex-shrink: 0; }
  body.embed-mode .model-name { font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  body.embed-mode .model-tag { font-size: 10.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  body.embed-mode .quick-actions { padding: 4px; gap: 3px; }
  body.embed-mode .icon-btn { padding: 5px 10px; font-size: 11.5px; }
  body.embed-mode .bottom-dock { bottom: 16px; padding: 5px; gap: 4px; }
  body.embed-mode .dock-btn { padding: 6px 13px; font-size: 12px; }
  body.embed-mode .gesture-hint { display: none; }
  body.embed-mode .back-pill { display: none !important; }
  body.embed-mode:not(.sim-mode) .title-pill { display: none; }
  body.embed-mode:not(.sim-mode) .top-hud { justify-content: flex-end; }
  body.embed-mode #btn-expand.active { background: #0f172a; color: #fff; border-color: rgba(148,163,184,0.45); font-weight: 600; }
  body.embed-mode .feature-card { right: 14px; width: 296px; max-height: calc(100vh - 122px); padding: 14px 15px 13px; }
  body.embed-mode.sim-mode #sim-guide { top: 50px; }
  body.shot-clean .top-hud, body.shot-clean .bottom-dock, body.shot-clean .feature-card,
  body.shot-clean #hotspots-layer, body.shot-clean .gesture-hint, body.shot-clean #sim-guide,
  body.shot-clean #sim-tray, body.shot-clean #demo-bar { display: none !important; }

  html[data-ui="industrial"] body.light-theme {
    --hud-bg: rgba(255, 255, 255, 0.94); --hud-bg-solid: #ffffff;
    --hud-border: #cbd5e1; --accent: #0f4c81;
  }
  html[data-ui="industrial"] body.light-theme .quick-actions,
  html[data-ui="industrial"] body.light-theme .bottom-dock,
  html[data-ui="industrial"] body.light-theme .feature-card { border-radius: 7px; backdrop-filter: none; -webkit-backdrop-filter: none; }

  .sg-demo-btn {
    margin-left: 4px; padding: 3px 10px; border-radius: 999px;
    border: 1px solid rgba(16, 185, 129, 0.45);
    background: linear-gradient(135deg, rgba(16, 185, 129, 0.16), rgba(14, 165, 233, 0.14));
    color: #047857; font-size: 11px; font-weight: 700; cursor: pointer;
    transition: all 0.16s ease; white-space: nowrap;
  }
  .sg-demo-btn:hover { background: linear-gradient(135deg, #059669, #0284c7); color: #fff; border-color: transparent; }
  body:not(.light-theme) .sg-demo-btn { color: #6ee7b7; }
  body.demo-running #sim-guide { display: none !important; }

  #demo-bar {
    position: fixed; top: 52px; left: 50%; transform: translateX(-50%);
    z-index: 98; width: min(860px, calc(100vw - 28px));
    background: var(--hud-bg-solid, rgba(255,255,255,.94));
    backdrop-filter: blur(24px) saturate(190%); -webkit-backdrop-filter: blur(24px) saturate(190%);
    border: 1px solid var(--hud-border, rgba(148,163,184,.32)); border-radius: 16px;
    box-shadow: 0 18px 44px -10px rgba(15, 23, 42, 0.28);
    overflow: hidden; display: none; flex-direction: column;
  }
  body.demo-running #demo-bar { display: flex; }
  body.demo-running.sw-fullscreen #demo-bar { top: auto; bottom: 18px; }
  .dm-main { display: flex; align-items: center; gap: 12px; padding: 9px 12px 9px 13px; }
  .dm-pill {
    display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px;
    border-radius: 999px; background: rgba(37, 99, 235, 0.12); color: #2563eb;
    font-size: 11px; font-weight: 800; white-space: nowrap; flex-shrink: 0;
    font-family: Consolas, monospace;
  }
  .dm-dot { width: 7px; height: 7px; border-radius: 50%; background: #10b981; animation: dmPulse 1.3s ease-in-out infinite; }
  body.demo-paused .dm-dot { background: #f59e0b; animation: none; }
  @keyframes dmPulse { 0%, 100% { transform: scale(1); opacity: 1; } 50% { transform: scale(1.38); opacity: 0.45; } }
  .dm-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
  .dm-txt strong { font-size: 13px; font-weight: 800; color: var(--text, #0f172a); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .dm-txt span { font-size: 11px; color: var(--muted, #475569); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .dm-acts { display: inline-flex; align-items: center; gap: 5px; flex-shrink: 0; }
  .dm-btn {
    border: 1px solid var(--hud-border, rgba(148,163,184,.35)); background: rgba(148, 163, 184, 0.10);
    color: var(--text, #0f172a); padding: 4px 10px; border-radius: 999px;
    font-size: 11px; font-weight: 700; cursor: pointer; white-space: nowrap;
  }
  .dm-btn:hover { background: #2563eb; color: #fff; border-color: #2563eb; }
  .dm-btn.dm-exit { background: rgba(15, 23, 42, 0.86); color: #f8fafc; border-color: rgba(148, 163, 184, 0.35); }
  .dm-track { width: 100%; height: 3px; background: rgba(148, 163, 184, 0.18); }
  .dm-fill { height: 100%; width: 0%; background: linear-gradient(90deg, #2563eb, #0ea5e9, #10b981); transition: width 0.45s ease; }

  #demo-spot-layer { position: fixed; inset: 0; z-index: 88; pointer-events: none; overflow: hidden; opacity: 0; transition: opacity 0.28s ease; }
  #demo-spot-layer.on { opacity: 1; }
  #demo-spot-hole {
    position: fixed; left: 50%; top: 50%; width: 92px; height: 92px; border-radius: 50%;
    border: 2.5px solid rgba(56, 189, 248, 0.96);
    box-shadow: 0 0 0 9999px rgba(7, 13, 25, 0.56), 0 0 0 6px rgba(56, 189, 248, 0.24), 0 0 28px rgba(14, 165, 233, 0.65);
    transition: left 0.48s cubic-bezier(0.22,1,0.36,1), top 0.48s cubic-bezier(0.22,1,0.36,1), width 0.38s ease, height 0.38s ease, border-radius 0.3s ease;
  }
  #demo-cursor {
    position: fixed; left: 0; top: 0; z-index: 95; pointer-events: none; opacity: 0;
    transform: translate3d(50vw, 50vh, 0);
    transition: transform 0.56s cubic-bezier(0.22,1,0.36,1), opacity 0.22s ease;
  }
  #demo-cursor.on { opacity: 1; }
  .dm-cur-svg { width: 30px; height: 34px; display: block; transform-origin: 4px 3px; filter: drop-shadow(0 5px 12px rgba(2,6,23,.55)); transition: transform 0.14s ease; }
  #demo-cursor.clicking .dm-cur-svg { transform: scale(0.80) translate(1px, 2px); }
  .dm-cur-ripple {
    position: absolute; left: 4px; top: 3px; width: 12px; height: 12px; margin: -6px 0 0 -6px; border-radius: 50%;
    border: 2.5px solid #38bdf8; background: rgba(56, 189, 248, 0.35); opacity: 0;
  }
  #demo-cursor.rippling .dm-cur-ripple { animation: dmRipple 0.6s ease-out forwards; }
  @keyframes dmRipple { 0% { transform: scale(0.6); opacity: 1; } 100% { transform: scale(5.2); opacity: 0; } }
  .dm-cur-tag {
    position: absolute; left: 26px; top: 22px; padding: 6px 13px; border-radius: 999px;
    background: linear-gradient(135deg, rgba(15,23,42,.94), rgba(30,41,59,.90));
    border: 1px solid rgba(125,211,252,.55); color: #f8fafc; font-size: 12.5px; font-weight: 700; white-space: nowrap;
    box-shadow: 0 10px 26px rgba(2,6,23,.45);
  }
  #demo-cursor.tag-left .dm-cur-tag { left: auto; right: 16px; }
  #demo-cursor.tag-up .dm-cur-tag { top: -38px; }
"""

EMBED_DOM = r"""
<div id="demo-bar" role="region" aria-label="自动演示导播控制">
  <div class="dm-main">
    <span class="dm-pill"><i class="dm-dot"></i><span id="dm-step-tag">自动演示</span></span>
    <div class="dm-txt">
      <strong id="dm-title">准备启动演示…</strong>
      <span id="dm-sub">全流程自动操作演示</span>
    </div>
    <div class="dm-acts">
      <button type="button" class="dm-btn" id="dm-pause">⏸ 暂停</button>
      <button type="button" class="dm-btn" id="dm-next">⏭ 下一步</button>
      <button type="button" class="dm-btn" id="dm-replay">↻ 重播</button>
      <button type="button" class="dm-btn dm-exit" id="dm-stop">✕ 接管操作</button>
    </div>
  </div>
  <div class="dm-track"><div class="dm-fill" id="dm-fill"></div></div>
</div>
<div id="demo-spot-layer" aria-hidden="true"><div id="demo-spot-hole"></div></div>
<div id="demo-cursor" aria-hidden="true">
  <span class="dm-cur-ripple"></span>
  <svg class="dm-cur-svg" viewBox="0 0 28 32" fill="none">
    <path d="M4 2.5L4 25.5L9.8 20.1L14.2 29.2L18.1 27.3L13.7 18.2L22.2 18.2L4 2.5Z" fill="#0f172a" stroke="#ffffff" stroke-width="2.4" stroke-linejoin="round"/>
  </svg>
  <span class="dm-cur-tag" id="dm-cur-tag">点击操作</span>
</div>
"""

FETCH_HELPER = r"""
    async function fetchGzipBinary(url) {
      const resp = await fetch(url);
      if (!resp.ok) throw new Error("3D 网格加载失败: " + resp.status);
      const rawBuf = await resp.arrayBuffer();
      if (typeof DecompressionStream === "function") {
        const ds = new DecompressionStream("gzip");
        const w = ds.writable.getWriter();
        w.write(new Uint8Array(rawBuf));
        w.close();
        return await new Response(ds.readable).arrayBuffer();
      }
      throw new Error("当前浏览器不支持 gzip 解压");
    }
"""

def build_bridge_js(kind: str) -> str:
    if kind == "sc":
        steps_js = r"""
      const buildSteps = () => {
        const list = [
          {
            title: "按下实体 OPEN 键启动设备",
            sub: "点击 3D 机身正面 OPEN 按键，自动联机 JONVIS 闪测软件",
            target: () => document.querySelector("#hotspots-layer .hs-pill:not(.hidden)") || document.getElementById("sw-boot-fallback") || document.getElementById("sim-software"),
            tag: "点击 OPEN 开机",
            run: () => { if (typeof bootSoftware === "function") bootSoftware(true); }
          },
          {
            title: "放置待测精密工件至光学玻璃台",
            sub: "从物料托盘选料放平于超白载物玻，无需精确定位夹具",
            target: () => document.querySelector("#tray-list .part-card") || document.getElementById("sim-tray"),
            tag: "上料到载物台",
            run: () => {
              const card = document.querySelector("#tray-list .part-card");
              if (card) card.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
              else if (typeof placeWorkpieceOnStage === "function") placeWorkpieceOnStage("flange", 2, -1);
            }
          }
        ];
        if (MODEL_CFG.ringLiftMm > 0) {
          list.push({
            title: "程控正光自动升降匹配照明角度",
            sub: `0–${MODEL_CFG.ringLiftMm} mm 电动调节环形表面光高度，消除高落差台阶阴影`,
            target: () => document.getElementById("sw-ring-slider") || document.getElementById("btn-ring-demo") || document.getElementById("sim-software"),
            tag: "自动调节正光高度",
            run: () => {
              const sl = document.getElementById("sw-ring-slider");
              if (sl) { sl.value = String(Math.round(MODEL_CFG.ringLiftMm * 0.65)); sl.dispatchEvent(new Event("input", { bubbles: true })); }
              else if (typeof applyRingLightLift === "function") applyRingLightLift(Math.round(MODEL_CFG.ringLiftMm * 0.65));
            }
          });
        }
        if (MODEL_CFG.category === "lw") {
          list.push({
            title: "立/卧双态 90° 灵活切换",
            sub: "立式测平面轮廓，卧式 90° 翻转测轴类/销钉/台阶轴外轮廓",
            target: () => document.getElementById("btn-lw-flip") || document.getElementById("sim-software"),
            tag: "演示 90° 卧式翻转",
            run: () => { const b = document.getElementById("btn-lw-flip"); if (b) b.click(); }
          });
        }
        list.push(
          {
            title: "一键自动对焦锁定最佳清晰度",
            sub: "爬山法自动寻峰锁定 100% 锐度平面",
            target: () => document.getElementById("sw-btn-af") || document.getElementById("sim-software"),
            tag: "点击 AF 自动对焦",
            run: () => { if (typeof startAutoFocus === "function") startAutoFocus(false, false); }
          },
          {
            title: "载入检测程序并一键全尺寸测量",
            sub: "自动寻边匹配全部尺寸特征，1–3 秒输出 OK/NG 判定",
            target: () => document.getElementById("sw-btn-run") || document.getElementById("sw-btn-tpl") || document.getElementById("sim-software"),
            tag: "一键全尺寸测量",
            run: () => {
              if (typeof loadPresetProgram === "function") loadPresetProgram();
              if (typeof runOneClickMeasurement === "function") runOneClickMeasurement(true);
            }
          },
          {
            title: "放大软件界面核对实测数据与公差",
            sub: "全屏查看亚像素抓边效果与尺寸判定结果表（随时点右上角接管操作）",
            target: () => document.getElementById("btn-focus-screen") || document.getElementById("sw-btn-zoom"),
            tag: "全屏查看测量结果",
            run: () => { if (typeof setSwFullscreen === "function") setSwFullscreen(true); }
          }
        );
        return list;
      };
"""
    else:
        steps_js = r"""
      const buildSteps = () => [
        {
          title: "装夹精密待测工件至花岗岩光学玻璃台",
          sub: `${MODEL_CFG.code} 三轴全闭环 CNC 平台，0.5 μm 高精度光栅尺实时反馈`,
          target: () => document.querySelector("#tray-list .part-card") || document.getElementById("sim-tray"),
          tag: "点击装夹工件",
          run: () => { const c = document.querySelector("#tray-list .part-card"); if (c) c.click(); }
        },
        {
          title: "Z 轴激光/影像自动对焦寻峰",
          sub: "自动锁定最佳光学成像焦面，清晰度达 100%",
          target: () => document.getElementById("sw-btn-af") || document.getElementById("sim-software"),
          tag: "点击 Z 轴自动对焦",
          run: () => { const b = document.getElementById("sw-btn-af"); if (b) b.click(); }
        },
        {
          title: "开启光谱共焦 3D 测高模组",
          sub: "选配白光光谱共焦传感器，在同一坐标系同步测量台阶高度与平面度",
          target: () => document.getElementById("sw-btn-confocal") || document.getElementById("btn-top-confocal"),
          tag: "开启光谱共焦测高",
          run: () => { if (typeof setConfocalEnabled === "function") setConfocalEnabled(true); }
        },
        {
          title: "启动 XYZ 三轴 CNC 自动编程巡检",
          sub: "工作台按预设路径自动走位，八分区环光协同完成全部特征边缘提取",
          target: () => document.getElementById("sw-btn-autoscan") || document.getElementById("sim-software"),
          tag: "启动三轴自动巡检",
          run: () => { if (typeof runAutoScan === "function") runAutoScan(); }
        },
        {
          title: "全屏查看二次元实测数据报表",
          sub: "实时核对 X/Y/Z 坐标与全项公差判定结果（随时可接管手动操作）",
          target: () => document.getElementById("btn-focus-screen") || document.getElementById("sw-btn-zoom"),
          tag: "全屏查看报表",
          run: () => { if (typeof setSwFullscreen === "function") setSwFullscreen(true); }
        }
      ];
"""

    return f"""
    // ==================== InspectStudio 统一嵌入桥接 & 聚光灯自动演示 ====================
    const __rpHash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const __isEmbed = __rpHash.get("embed") === "1" || (window.parent && window.parent !== window);
    const __isShotClean = __rpHash.get("shot") === "1";
    let __rpExpanded = false;

    if (__isShotClean) {{
      document.body.classList.add("shot-clean");
      try {{
        scene.background = null;
        scene.fog = null;
        renderer.setClearColor(0x000000, 0);
        if (typeof pedestal !== "undefined" && pedestal) pedestal.visible = false;
        if (typeof floor !== "undefined" && floor) floor.visible = false;
        if (typeof esdMesh !== "undefined" && esdMesh) esdMesh.visible = false;
        if (typeof esd !== "undefined" && esd) esd.visible = false;
        if (typeof isFloor !== "undefined" && !isFloor) {{
          if (typeof workbenchGroup !== "undefined" && workbenchGroup) workbenchGroup.visible = false;
          if (typeof monitorGroup !== "undefined" && monitorGroup) monitorGroup.visible = false;
        }}
        if (typeof controls !== "undefined") controls.autoRotate = false;
        __rpActive = false;
      }} catch (_e) {{}}
    }}

    if (__isEmbed && !__isShotClean) {{
      document.body.classList.add("embed-mode");
      const simDock = document.querySelector('.dock-btn[data-scene="sim"]');
      if (simDock) simDock.textContent = "⚡ 体验使用";
      const uiMode = (__rpHash.get("ui") || "glass") === "industrial" ? "industrial" : "glass";
      document.documentElement.setAttribute("data-ui", uiMode);
      if (typeof controls !== "undefined") {{
        controls.autoRotate = true;
        controls.autoRotateSpeed = 0.78;
        document.getElementById("btn-autorotate")?.classList.add("active");
        controls.addEventListener("start", () => {{
          if (controls.autoRotate) {{
            controls.autoRotate = false;
            document.getElementById("btn-autorotate")?.classList.remove("active");
          }}
        }});
      }}
      if (window.innerWidth <= 860 && typeof aoEnabled !== "undefined") {{
        aoEnabled = false;
        document.getElementById("btn-ao")?.classList.remove("active");
      }}
    }}

    // 聚光灯虚拟鼠标自动演示引擎
    const __dmSpotLayer = document.getElementById("demo-spot-layer");
    const __dmSpotHole = document.getElementById("demo-spot-hole");
    const __dmCur = document.getElementById("demo-cursor");
    const __dmCurTag = document.getElementById("dm-cur-tag");
    const __dmState = {{ running: false, paused: false, idx: 0, timer: 0, steps: [] }};

    function __hideDemoGuides() {{
      __dmSpotLayer?.classList.remove("on");
      __dmCur?.classList.remove("on", "clicking", "rippling");
    }}
    function __focusTarget(el, label) {{
      const vw = window.innerWidth, vh = window.innerHeight;
      let cx = vw * 0.5, cy = vh * 0.5, rw = 96, rh = 96, br = "50%";
      if (el && el.getBoundingClientRect) {{
        const r = el.getBoundingClientRect();
        if (r.width > 4 && r.height > 4) {{
          cx = Math.max(40, Math.min(vw - 40, r.left + r.width / 2));
          cy = Math.max(50, Math.min(vh - 50, r.top + r.height / 2));
          rw = Math.max(66, Math.min(340, r.width + 26));
          rh = Math.max(48, Math.min(180, r.height + 20));
          br = Math.abs(rw - rh) < 28 ? "50%" : "18px";
        }}
      }}
      if (__dmSpotHole) {{
        __dmSpotHole.style.left = (cx - rw / 2) + "px";
        __dmSpotHole.style.top = (cy - rh / 2) + "px";
        __dmSpotHole.style.width = rw + "px";
        __dmSpotHole.style.height = rh + "px";
        __dmSpotHole.style.borderRadius = br;
      }}
      __dmSpotLayer?.classList.add("on");
      if (__dmCur) {{
        __dmCur.classList.toggle("tag-left", cx > vw * 0.65);
        __dmCur.classList.toggle("tag-up", cy > vh * 0.78);
        __dmCur.style.transform = `translate3d(${{cx.toFixed(0)}}px, ${{cy.toFixed(0)}}px, 0)`;
        __dmCur.classList.add("on");
      }}
      if (__dmCurTag) __dmCurTag.textContent = label || "点击操作";
    }}
    function __pulseClick() {{
      if (!__dmCur) return;
      __dmCur.classList.remove("clicking", "rippling");
      void __dmCur.offsetWidth;
      __dmCur.classList.add("clicking", "rippling");
      setTimeout(() => __dmCur.classList.remove("clicking"), 210);
    }}
    {steps_js}
    function stopAutoDemo(keepUi = true) {{
      clearTimeout(__dmState.timer);
      __dmState.running = false;
      __dmState.paused = false;
      document.body.classList.remove("demo-running", "demo-paused");
      __hideDemoGuides();
    }}
    function __runDemoStep(i) {{
      if (!__dmState.running) return;
      const steps = __dmState.steps;
      if (i >= steps.length) {{
        __hideDemoGuides();
        const t = document.getElementById("dm-title"), s = document.getElementById("dm-sub");
        if (t) t.textContent = "演示完成 · 现在您可以自由上手体验";
        if (s) s.textContent = "点「↻ 重播」再看一遍，或点「✕ 接管操作」自由操作";
        const f = document.getElementById("dm-fill"); if (f) f.style.width = "100%";
        return;
      }}
      __dmState.idx = i;
      const st = steps[i];
      const tag = document.getElementById("dm-step-tag");
      const ttl = document.getElementById("dm-title");
      const sub = document.getElementById("dm-sub");
      const fill = document.getElementById("dm-fill");
      if (tag) tag.textContent = `自动演示 ${{i + 1}}/${{steps.length}}`;
      if (ttl) ttl.textContent = st.title;
      if (sub) sub.textContent = st.sub;
      if (fill) fill.style.width = Math.round(((i + 0.4) / steps.length) * 100) + "%";
      const tgt = typeof st.target === "function" ? st.target() : null;
      __focusTarget(tgt, st.tag);
      clearTimeout(__dmState.timer);
      __dmState.timer = setTimeout(() => {{
        if (!__dmState.running || __dmState.paused) return;
        __pulseClick();
        try {{ st.run(); }} catch (_e) {{}}
        if (fill) fill.style.width = Math.round(((i + 1) / steps.length) * 100) + "%";
        __dmState.timer = setTimeout(() => {{
          if (__dmState.running && !__dmState.paused) __runDemoStep(i + 1);
        }}, 2350);
      }}, 900);
    }}
    function startAutoDemo(startIdx = 0) {{
      clearTimeout(__dmState.timer);
      if (typeof setSwFullscreen === "function") setSwFullscreen(false);
      if (!simState.active) activateScene("sim");
      __dmState.steps = buildSteps();
      __dmState.running = true;
      __dmState.paused = false;
      document.body.classList.add("demo-running");
      document.body.classList.remove("demo-paused");
      const pb = document.getElementById("dm-pause"); if (pb) pb.textContent = "⏸ 暂停";
      setTimeout(() => __runDemoStep(startIdx), 450);
    }}
    document.getElementById("btn-auto-demo")?.addEventListener("click", () => startAutoDemo(0));
    document.getElementById("dm-pause")?.addEventListener("click", () => {{
      if (!__dmState.running) return;
      __dmState.paused = !__dmState.paused;
      document.body.classList.toggle("demo-paused", __dmState.paused);
      const pb = document.getElementById("dm-pause");
      if (pb) pb.textContent = __dmState.paused ? "▶ 继续" : "⏸ 暂停";
      if (!__dmState.paused) __runDemoStep(__dmState.idx + 1);
      else clearTimeout(__dmState.timer);
    }});
    document.getElementById("dm-next")?.addEventListener("click", () => {{
      if (!__dmState.running) return;
      clearTimeout(__dmState.timer);
      __dmState.paused = false;
      document.body.classList.remove("demo-paused");
      __runDemoStep(__dmState.idx + 1);
    }});
    document.getElementById("dm-replay")?.addEventListener("click", () => startAutoDemo(0));
    document.getElementById("dm-stop")?.addEventListener("click", () => stopAutoDemo(true));

    // 包装 activateScene 向父页面同步试用态
    const __origActivateScene = activateScene;
    activateScene = function(sceneId, instant = false) {{
      const wasSim = !!simState.active;
      __origActivateScene(sceneId, instant);
      const nowSim = !!simState.active;
      if (!nowSim && __dmState.running) stopAutoDemo(false);
      __refreshExpandBtn();
      if (__isEmbed && window.parent && window.parent !== window && wasSim !== nowSim) {{
        window.parent.postMessage({{ type: "rp3dTrialState", active: nowSim }}, "*");
      }}
    }};

    const __btnExpand = document.getElementById("btn-expand");
    function __refreshExpandBtn() {{
      if (!__btnExpand) return;
      if (simState.active) {{
        __btnExpand.textContent = "← 退出体验";
        __btnExpand.classList.add("active");
      }} else {{
        __btnExpand.textContent = __rpExpanded ? "✕ 退出全屏" : "⛶ 全屏展厅";
        __btnExpand.classList.toggle("active", __rpExpanded);
      }}
    }}
    __btnExpand?.addEventListener("click", () => {{
      if (simState.active) {{
        activateScene("overview");
        if (window.parent && window.parent !== window) window.parent.postMessage({{ type: "rp3dExitExpand" }}, "*");
        return;
      }}
      if (window.parent && window.parent !== window) window.parent.postMessage({{ type: "rp3dToggleExpand" }}, "*");
    }});

    function __setRpActive(on) {{
      const next = !!on;
      if (next === __rpActive) return;
      __rpActive = next;
      if (__rpActive) {{
        clock.getDelta();
        window.dispatchEvent(new Event("resize"));
        if (!__rpRafId) __rpRafId = requestAnimationFrame(animate);
      }} else if (__rpRafId) {{
        stopAutoDemo(false);
        cancelAnimationFrame(__rpRafId);
        __rpRafId = 0;
      }}
    }}

    window.addEventListener("message", (ev) => {{
      const d = ev.data;
      if (!d || typeof d !== "object") return;
      if (d.type === "rp3dSyncUi" && (d.ui === "glass" || d.ui === "industrial")) {{
        document.documentElement.setAttribute("data-ui", d.ui);
      }} else if (d.type === "rp3dSetActive") {{
        __setRpActive(!!d.active);
      }} else if (d.type === "rp3dEnterTrial") {{
        __setRpActive(true);
        stopAutoDemo(false);
        activateScene("sim");
      }} else if (d.type === "rp3dStartDemo") {{
        __setRpActive(true);
        activateScene("sim");
        setTimeout(() => startAutoDemo(0), 260);
      }} else if (d.type === "rp3dExitTrial") {{
        if (simState.active) activateScene("overview");
      }} else if (d.type === "rp3dSetScene" && d.scene && SCENES[d.scene]) {{
        activateScene(d.scene);
      }} else if (d.type === "rp3dExpandState") {{
        __rpExpanded = !!d.expanded;
        __refreshExpandBtn();
        setTimeout(() => window.dispatchEvent(new Event("resize")), 60);
        setTimeout(() => window.dispatchEvent(new Event("resize")), 260);
      }}
    }});

    window.addEventListener("keydown", (e) => {{
      if (e.key === "Escape" && __isEmbed && !document.body.classList.contains("sw-fullscreen")) {{
        if (simState.active) activateScene("overview");
        if (window.parent && window.parent !== window) window.parent.postMessage({{ type: "rp3dExitExpand" }}, "*");
      }}
    }});

    if (__isShotClean) {{
      window.__rp3dShotDataUrl = () => {{
        try {{
          scene.background = null;
          scene.fog = null;
          renderer.setClearColor(0x000000, 0);
          if (typeof pedestal !== "undefined" && pedestal) pedestal.visible = false;
          if (typeof floor !== "undefined" && floor) floor.visible = false;
          if (typeof isFloor !== "undefined" && !isFloor) {{
            if (typeof workbenchGroup !== "undefined" && workbenchGroup) workbenchGroup.visible = false;
            if (typeof monitorGroup !== "undefined" && monitorGroup) monitorGroup.visible = false;
            if (typeof machinePivot !== "undefined" && machinePivot) {{
              const box = new THREE.Box3().setFromObject(machinePivot);
              const ctr = box.getCenter(new THREE.Vector3());
              const sz = box.getSize(new THREE.Vector3());
              const rad = Math.max(sz.x, sz.y, sz.z) * 0.56;
              const fov = (camera.fov * Math.PI) / 180;
              const dist = (rad / Math.sin(fov / 2)) * 1.12;
              camera.position.set(ctr.x + dist * 0.44, ctr.y + dist * 0.20, ctr.z + dist * 0.86);
              controls.target.copy(ctr);
            }}
          }}
          controls.update();
          renderer.render(scene, camera);
          return renderer.domElement.toDataURL("image/png");
        }} catch (e) {{
          return "ERR:" + String(e);
        }}
      }};
      setTimeout(() => {{
        try {{ controls.update(); renderer.render(scene, camera); }} catch (_e) {{}}
        window.__rp3dReadyForShot = true;
      }}, 450);
    }}
    if (window.parent && window.parent !== window) {{
      window.parent.postMessage({{ type: "rp3dReady" }}, "*");
    }}
"""

def process_one(slug, code, mesh_key, kind, rel_path, three_saved):
    src_path = os.path.join(SRC_ROOT, rel_path)
    if not os.path.exists(src_path):
        raise FileNotFoundError(src_path)
    txt = open(src_path, "r", encoding="utf-8").read()

    # 1. Extract Three.js first <script> (>400 KB) once and replace with external ref + marker
    m_three = re.search(r'<script>([\s\S]*?)</script>', txt)
    if not m_three or len(m_three.group(1)) < 400000:
        raise RuntimeError(f"Three.js script not found in {src_path}")
    if not three_saved[0]:
        three_out = os.path.join(DST_ROOT, "three.min.js")
        with open(three_out, "w", encoding="utf-8", newline="\n") as f:
            f.write(m_three.group(1))
        three_saved[0] = True
        print(f"Wrote shared three.min.js ({len(m_three.group(1))//1024} KB)")
    txt = txt[:m_three.start()] + '<!--__THREE_SCRIPT__--><script src="../three.min.js"></script><!--__/THREE_SCRIPT__-->' + txt[m_three.end():]

    # 2. Extract BIN_GZ_B64 -> write binary .bin.gz once per meshKey
    m_bin = re.search(r'(const\s+BIN_GZ_B64\s*=\s*)["\']([A-Za-z0-9+/=]+)["\'];', txt)
    if not m_bin:
        raise RuntimeError(f"BIN_GZ_B64 not found in {src_path}")
    mesh_out = os.path.join(MESH_DIR, f"{mesh_key}.bin.gz")
    if not os.path.exists(mesh_out):
        gz_bytes = base64.b64decode(m_bin.group(2))
        with open(mesh_out, "wb") as f:
            f.write(gz_bytes)
        print(f"Wrote unique mesh {mesh_key}.bin.gz ({len(gz_bytes)/1048576:.2f} MB)")
    txt = txt[:m_bin.start()] + 'const BIN_GZ_B64 = "/*__BIN_GZ_B64__*/";' + txt[m_bin.end():]

    # 3. Replace decodeGzipBase64(BIN_GZ_B64) call with dual inline/fetch loader
    old_load = "const buffer = await decodeGzipBase64(BIN_GZ_B64);"
    if old_load not in txt:
        raise RuntimeError(f"decodeGzipBase64 call not found in {src_path}")
    new_load = (
        FETCH_HELPER
        + f'\n    const buffer = (typeof BIN_GZ_B64 === "string" && BIN_GZ_B64.length > 64 && !BIN_GZ_B64.includes("__BIN_GZ_B64__"))\n'
        + f'      ? await decodeGzipBase64(BIN_GZ_B64)\n'
        + f'      : await fetchGzipBinary("../meshes/{mesh_key}.bin.gz");'
    )
    txt = txt.replace(old_load, new_load, 1)

    # 4. Inject embed CSS before </style>
    txt = txt.replace("</style>", EMBED_CSS + "\n</style>", 1)

    # 5. Inject Auto-Demo button into #sim-guide + Demo DOM right after #sim-guide
    btn_fs = '<button class="sg-zoom-btn" id="btn-focus-screen">⛶ 全屏软件</button>'
    if btn_fs not in txt:
        raise RuntimeError(f"btn-focus-screen not found in {src_path}")
    txt = txt.replace(
        btn_fs,
        btn_fs + '\n  <button class="sg-demo-btn" id="btn-auto-demo" title="自动操作演示完整使用流程">▶ 自动演示</button>',
        1,
    )
    txt = txt.replace("</div>\n<div id=\"drop-banner\">", "</div>\n" + EMBED_DOM + "\n<div id=\"drop-banner\">", 1)
    if "id=\"demo-bar\"" not in txt:
        # EC template has <div id="sim-tray"> right after #sim-guide
        txt = txt.replace("</div>\n\n<div id=\"sim-tray\">", "</div>\n" + EMBED_DOM + "\n<div id=\"sim-tray\">", 1)
    if "id=\"demo-bar\"" not in txt:
        raise RuntimeError(f"Failed to inject demo-bar DOM in {src_path}")

    # 6. Inject #btn-expand into .quick-actions
    qa_anchor = '<button class="icon-btn" id="btn-shot">截图</button>'
    if qa_anchor not in txt:
        raise RuntimeError(f"btn-shot not found in {src_path}")
    txt = txt.replace(
        qa_anchor,
        qa_anchor + '\n    <button class="icon-btn" id="btn-expand" title="展开或退出全屏 3D 展厅">⛶ 全屏展厅</button>',
        1,
    )

    # 6b. Allow transparent canvas ONLY in #shot=1 mode for studio hero cutouts
    txt = txt.replace(
        "new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true,",
        "new THREE.WebGLRenderer({ antialias: true, alpha: location.hash.includes('shot=1'), preserveDrawingBuffer: true,",
        1,
    )

    # 7. Patch animate() so __rpActive pauses RAF cleanly when off-screen (var declared before animate avoids TDZ)
    txt = txt.replace(
        "function animate() {\n      requestAnimationFrame(animate);",
        "var __rpActive = true, __rpRafId = 0;\n    function animate() {\n      if (!__rpActive) { __rpRafId = 0; return; }\n      __rpRafId = requestAnimationFrame(animate);",
        1,
    )
    if "var __rpActive = true" not in txt:
        raise RuntimeError(f"Failed to patch animate() in {src_path}")

    # 8. Inject unified embed bridge + spotlight auto-demo right after loading done
    done_anchor = 'document.getElementById("loading").classList.add("done");'
    if done_anchor not in txt:
        raise RuntimeError(f"loading done anchor not found in {src_path}")
    txt = txt.replace(done_anchor, done_anchor + "\n" + build_bridge_js(kind), 1)

    shell_out = os.path.join(SHELL_DIR, f"{slug}.html")
    with open(shell_out, "w", encoding="utf-8", newline="\n") as f:
        f.write(txt)
    print(f"Built shell {slug}.html ({len(txt)//1024} KB) -> mesh {mesh_key}.bin.gz")

def main():
    three_saved = [False]
    for row in MODEL_MAP:
        process_one(*row, three_saved)
    # Remove legacy duplicate model-3d-scc100.html if present
    old_scc = r"D:\PPT-AutoWrite\_repo\inspect-studio\src\InspectStudio\wwwroot\assets\model-3d-scc100.html"
    if os.path.exists(old_scc):
        os.remove(old_scc)
        print("Removed legacy duplicate model-3d-scc100.html")
    # Print totals
    mesh_total = sum(os.path.getsize(os.path.join(MESH_DIR, f)) for f in os.listdir(MESH_DIR))
    shell_total = sum(os.path.getsize(os.path.join(SHELL_DIR, f)) for f in os.listdir(SHELL_DIR))
    three_sz = os.path.getsize(os.path.join(DST_ROOT, "three.min.js"))
    print(f"\nDONE! 15 shells={shell_total/1048576:.2f}MB + 9 meshes={mesh_total/1048576:.2f}MB + three.js={three_sz/1048576:.2f}MB = {(mesh_total+shell_total+three_sz)/1048576:.2f}MB total")

if __name__ == "__main__":
    main()
