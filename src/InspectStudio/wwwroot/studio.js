/* ==========================================================================
   InspectStudio v1.0 — 独立检测对照与横竖屏交互式 H5 报告工作台引擎
   - 与桌面置顶「素材收集进度悬浮窗」双向实时同步（①软件截图 / ②客户图纸[可为空] / ③数据表格）
   - 无客户图纸时自动进入「单屏实景标点模式」，有图纸时自动展开「左右双屏对照台」
   - 内置纯本地离线 RapidOCR + PyMuPDF 识图、OpenXml .xlsx / GBK CSV 宽表解析、角度 ° 识别与单轮超差预警
   - 导出 100% 离线单文件横竖屏交互式 H5 报告（默认公差全景 USL/LSL 绿带 SPC + 红点超差高亮）
   ========================================================================== */
(function () {
  "use strict";

  const MODELS_DB = {
    "WTX-SC系列": {
      short: "WTX-SC 闪测仪",
      title: "WTX-SC 系列一键式图像尺寸测量仪（闪测仪）",
      badge: "推荐主力机型",
      summary: "大视野远心光路一次成像，批量全尺寸 1–3 秒出数，零人工瞄准误差。",
      specs: [
        ["单次视野", "Ø100 / Ø200 mm（按样品选型）"],
        ["重复精度", "±0.001 ~ ±0.003 mm（实测 20–36 次极差 1–6 μm）"],
        ["测量节拍", "≤ 2.5 s / 件（全项自动输出报表）"],
        ["适用特征", "2D 轮廓、半径、孔距、槽宽、角度、形位公差"],
        ["工装要求", "平面件免工装直接平放，特殊曲面按需简易定位"]
      ]
    },
    "WTX-EC3020": {
      short: "WTX-EC3020 二次元",
      title: "WTX-EC3020 自动影像测量仪（二次元）",
      badge: "高精度局部放大",
      summary: "变倍物镜 + 程控环形表面光 + 精密移动平台，擅长微小倒角、弱边缘与多段高倍测量。",
      specs: [
        ["测量行程", "300 × 200 × 200 mm"],
        ["示值误差", "(2.5 + L/150) μm"],
        ["光学照明", "程控多区 LED 环形表面光 + 平行轮廓底光"],
        ["适用特征", "微小 R 角、台阶高度（配探针/激光）、反光表面边缘"],
        ["测量方式", "CNC 自动寻边编程，单件 15–45 秒"]
      ]
    },
    "WTX-SPT": {
      short: "WTX-SPT 3D平台",
      title: "WTX-SPT 多传感器 3D 精密测量平台",
      badge: "高度/平面度扩展",
      summary: "融合 2D 光学影像 + 共焦/激光高度传感器，覆盖 2D 不可测的盲孔深、段差、平面度。",
      specs: [
        ["传感组合", "高精度光学影像 + 激光/光谱共焦 3D 扫描"],
        ["Z 轴重复性", "≤ 0.001 mm（共焦模式）"],
        ["适用特征", "2D 平面尺寸 + 厚度、台阶段差、共面度、盲孔深度"],
        ["典型场景", "IC/QFN 封装共面度、精密五金件高度与 2D 复合检测"],
        ["软件生态", "统一坐标系输出 2D + 3D 联合判定报告"]
      ]
    }
  };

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
  let toastTimer = null;
  let previewTimer = null;
  let saveTimer = null;
  let dragState = null;

  const cs = {
    projectId: "",
    title: "未命名检测报告",
    subTab: "stage",          // "stage" | "preview"
    previewDevice: "portrait",// "portrait" | "landscape" | "desktop"
    ocrStatus: { available: false, bundled: false, engineLabel: "检测中…", message: "" },
    ocrBusy: false,
    meta: {
      customer: "",
      sample: "",
      model: "WTX-SC系列",
      engineer: "",
      cycle: "2.4 s / 件",
      fixture: "免定制工装，直接平放载物玻璃",
      batchCode: "",
      date: new Date().toISOString().slice(0, 10)
    },
    left: {
      src: "", name: "", diskPath: "", w: 0, h: 0, pdfPages: 1, pdfPage: 0, _pdfB64: "",
      tx: 0, ty: 0, scale: 1, rot: 0, flipX: false
    },
    right: {
      src: "", name: "", w: 0, h: 0,
      tx: 0, ty: 0, scale: 1, rot: 0, flipX: false
    },
    shots: [],                // 截图素材库 [{ id, src, name }]
    activeShotId: "",
    syncView: true,
    showBridge: true,
    bridgeAll: false,
    onionOpacity: 0,
    pinMode: false,
    pinTool: "point",
    pinTargetSide: "right",
    activeId: null,
    hoverId: null,
    align: null,
    ghostPin: null,
    items: [],
    rawTableText: "",
    tableFileName: "",
    maxTrials: 0,
    smartZeroIds: [],
    lastOcrResult: null,
    seq: 0
  };

  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const round = (v, d = 4) => (v == null || isNaN(v)) ? null : Number(Number(v).toFixed(d));
  const fmtNum = (v, d = 4) => (v == null || isNaN(v)) ? "—" : Number(v).toFixed(d);
  const detectUnit = name => /角度|夹角|倾角|angle|deg|°/i.test(String(name || "")) ? "°" : "mm";
  const nextItemId = () => "it" + (++cs.seq) + "_" + Math.random().toString(36).slice(2, 6);

  function toast(msg, ms = 2800) {
    const el = $("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("on"), ms);
  }

  /* ========================================================================
     1. WebView2 桥接 & 悬浮窗实时进度同步
     ======================================================================== */
  function bridgeRequest(msg, timeoutMs = 30000) {
    return new Promise(resolve => {
      if (!bridge) return resolve(null);
      const reqId = "r" + (++reqSeq);
      pendingReq[reqId] = resolve;
      bridge.postMessage({ reqId, ...msg });
      const ms = Math.max(5000, Number(timeoutMs) || (msg.type === "parseDrawing" ? 120000 : 30000));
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

  function pushCollectorSync() {
    const shotReady = !!(cs.right.src && cs.right.w);
    const bpReady = !!(cs.left.src && cs.left.w);
    const tableReady = cs.items.length > 0;
    const pairedCount = cs.items.filter(x => x.leftPin && x.rightPin).length;

    const shotInfo = shotReady ? `${cs.right.name} (${cs.right.w}×${cs.right.h})` : "";
    const bpInfo = bpReady ? `${cs.left.name}${cs.left.pdfPages > 1 ? ` · ${cs.left.pdfPages}页` : ""}` : "";
    const tableInfo = tableReady
      ? (cs.maxTrials >= 2 ? `${cs.items.length} 项 × ${cs.maxTrials} 次实测` : `${cs.items.length} 项尺寸`)
      : "";

    // 同步顶部 3 胶囊
    const cpShot = $("cpShot"), cpBp = $("cpBp"), cpTable = $("cpTable"), cpReady = $("cpReady");
    cpShot?.classList.toggle("done", shotReady);
    cpBp?.classList.toggle("done", bpReady);
    cpTable?.classList.toggle("done", tableReady);
    const sc = Math.max(cs.shots.length, shotReady ? 1 : 0);
    if (cpShot) cpShot.querySelector("span").textContent = shotReady ? `① 截图 ×${sc} ✓` : "① 软件截图";
    if (cpBp) cpBp.querySelector("span").textContent = bpReady ? "② 客户图纸 ✓" : "② 客户图纸(选填)";
    if (cpTable) cpTable.querySelector("span").textContent = tableReady ? `③ 表格(${cs.items.length}项) ✓` : "③ 数据表格";

    const reqDone = (shotReady ? 1 : 0) + (tableReady ? 1 : 0);
    if (cpReady) {
      cpReady.classList.toggle("ok", reqDone === 2);
      cpReady.textContent = reqDone === 2 ? (bpReady ? "✓ 3/3 齐全" : "✓ 2/2 就绪") : `${reqDone}/2 必填`;
    }
    $("btnExportH5")?.classList.toggle("ready", reqDone === 2);

    // 同步桌面悬浮进度条（含素材库截图张数）
    if (bridge) {
      bridgeRequest({
        type: "collectorSync",
        shotReady, shotCount: cs.shots.length, shotInfo,
        blueprintReady: bpReady, blueprintInfo: bpInfo,
        tableReady, tableInfo,
        itemCount: cs.items.length,
        maxTrials: cs.maxTrials,
        pairedCount
      }, 5000);
    }
  }

  function scheduleAutoSave() {
    pushCollectorSync();
    if (!bridge) return;
    if (!cs.right.src && !cs.left.src && !cs.items.length) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      const name = (cs.title || `${cs.meta.customer || "客户"} ${cs.meta.sample || "检测报告"}`).trim();
      const res = await bridgeRequest({
        type: "projectSave",
        id: cs.projectId,
        name,
        customer: cs.meta.customer,
        sample: cs.meta.sample,
        itemCount: cs.items.length,
        pairedCount: cs.items.filter(x => x.leftPin && x.rightPin).length,
        hasBlueprint: !!cs.left.src,
        hasShot: !!cs.right.src,
        payload: JSON.stringify(serializeState())
      });
      if (res && res.ok && res.project) cs.projectId = res.project.id;
    }, 2000);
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
        loadImageToPane("right", m.src, m.fileName || "测量软件截图.png");
        toast("已从悬浮窗收集「① 软件截图」");
      } else if (m.event === "blueprintReady") {
        if (!m.ok) { toast("图纸载入失败：" + (m.message || "未知原因")); return; }
        cs.left.diskPath = m.path || "";
        cs.left.pdfPages = m.pdfPages || 1;
        cs.left.pdfPage = 0;
        cs.left._pdfB64 = "";
        if (m.src) loadImageToPane("left", m.src, m.fileName || "客户图纸");
        toast("已收集「② 客户图纸」· 已自动展开双屏对照");
      } else if (m.event === "clearBlueprint") {
        clearBlueprint();
      } else if (m.event === "tableImported" && m.text) {
        applyImportedTableText(m.text, m.fileName || "悬浮窗数据表");
      } else if (m.event === "triggerExportH5") {
        exportHtmlReport(!!m.openAfter);
      }
    });
  }

  /* ========================================================================
     2. 坐标变换与 2D Procrustes 两点自动对齐
     ======================================================================== */
  function imgToViewport(side, u, v) {
    const p = cs[side];
    const vp = $(side === "left" ? "leftViewport" : "rightViewport");
    if (!p.w || !p.h || !vp) return null;
    const dx = u * p.w - p.w / 2, dy = v * p.h - p.h / 2;
    const x1 = p.flipX ? -dx : dx, y1 = dy;
    const rad = (p.rot || 0) * Math.PI / 180;
    const c = Math.cos(rad), s = Math.sin(rad);
    return {
      x: vp.clientWidth / 2 + p.tx + (x1 * c - y1 * s) * p.scale,
      y: vp.clientHeight / 2 + p.ty + (x1 * s + y1 * c) * p.scale
    };
  }

  function viewportToImgUV(side, vx, vy) {
    const p = cs[side];
    const vp = $(side === "left" ? "leftViewport" : "rightViewport");
    if (!p.w || !p.h || !vp) return null;
    const x2 = (vx - vp.clientWidth / 2 - p.tx) / p.scale;
    const y2 = (vy - vp.clientHeight / 2 - p.ty) / p.scale;
    const rad = (p.rot || 0) * Math.PI / 180;
    const c = Math.cos(rad), s = Math.sin(rad);
    const x1 = x2 * c + y2 * s;
    const y1 = -x2 * s + y2 * c;
    const dx = p.flipX ? -x1 : x1;
    return { u: clamp((dx + p.w / 2) / p.w, 0, 1), v: clamp((y1 + p.h / 2) / p.h, 0, 1) };
  }

  function fitPane(side) {
    const p = cs[side];
    const vp = $(side === "left" ? "leftViewport" : "rightViewport");
    if (!p.w || !p.h || !vp || vp.clientWidth < 20) return;
    const vw = Math.max(120, vp.clientWidth - 28), vh = Math.max(120, vp.clientHeight - 28);
    const rad = Math.abs((p.rot || 0) * Math.PI / 180);
    const bw = Math.abs(p.w * Math.cos(rad)) + Math.abs(p.h * Math.sin(rad));
    const bh = Math.abs(p.w * Math.sin(rad)) + Math.abs(p.h * Math.cos(rad));
    p.scale = clamp(Math.min(vw / bw, vh / bh), 0.08, 6);
    p.tx = 0; p.ty = 0;
  }

  function focusPin(side, pin) {
    if (!pin || !cs[side].w) return;
    const p = cs[side];
    const u = pin.type === "line" ? (pin.u1 + pin.u2) / 2 : pin.u;
    const v = pin.type === "line" ? (pin.v1 + pin.v2) / 2 : pin.v;
    const dx = u * p.w - p.w / 2, dy = v * p.h - p.h / 2;
    const x1 = p.flipX ? -dx : dx;
    const rad = (p.rot || 0) * Math.PI / 180;
    p.tx = -(x1 * Math.cos(rad) - dy * Math.sin(rad)) * p.scale;
    p.ty = -(x1 * Math.sin(rad) + dy * Math.cos(rad)) * p.scale;
  }

  function computeTwoPointAlignment(applyToView = true) {
    if (!cs.left.w || !cs.right.w) { toast("请先载入客户图纸与软件截图"); return null; }
    const pairs = cs.items.filter(it => it.leftPin && it.rightPin);
    if (pairs.length < 2) { toast(`需至少 2 组双屏配对点（当前 ${pairs.length} 组）`); return null; }
    const flipSign = cs.right.flipX ? -1 : 1;
    const ptsL = [], ptsR = [];
    for (const it of pairs) {
      const lu = it.leftPin.type === "line" ? (it.leftPin.u1 + it.leftPin.u2) / 2 : it.leftPin.u;
      const lv = it.leftPin.type === "line" ? (it.leftPin.v1 + it.leftPin.v2) / 2 : it.leftPin.v;
      const ru = it.rightPin.type === "line" ? (it.rightPin.u1 + it.rightPin.u2) / 2 : it.rightPin.u;
      const rv = it.rightPin.type === "line" ? (it.rightPin.v1 + it.rightPin.v2) / 2 : it.rightPin.v;
      ptsL.push({ x: lu * cs.left.w - cs.left.w / 2, y: lv * cs.left.h - cs.left.h / 2 });
      ptsR.push({ x: flipSign * (ru * cs.right.w - cs.right.w / 2), y: rv * cs.right.h - cs.right.h / 2 });
    }
    let cLx = 0, cLy = 0, cRx = 0, cRy = 0;
    for (let i = 0; i < ptsL.length; i++) { cLx += ptsL[i].x; cLy += ptsL[i].y; cRx += ptsR[i].x; cRy += ptsR[i].y; }
    cLx /= ptsL.length; cLy /= ptsL.length; cRx /= ptsR.length; cRy /= ptsR.length;

    let numA = 0, numB = 0, denom = 0;
    for (let i = 0; i < ptsL.length; i++) {
      const lx = ptsL[i].x - cLx, ly = ptsL[i].y - cLy;
      const rx = ptsR[i].x - cRx, ry = ptsR[i].y - cRy;
      numA += rx * lx + ry * ly;
      numB += rx * ly - ry * lx;
      denom += rx * rx + ry * ry;
    }
    if (denom < 1e-4) { toast("两组配对点间距过近，请选距离更远的两个特征"); return null; }
    const a = numA / denom, b = numB / denom;
    const scaleRtoL = Math.hypot(a, b);
    const rotDeg = Number((Math.atan2(b, a) * 180 / Math.PI).toFixed(1));
    cs.align = { a, b, cLx, cLy, cRx, cRy, scaleRtoL, scaleLtoR: 1 / Math.max(1e-6, scaleRtoL), rotDeg, flipX: !!cs.right.flipX, pairs: pairs.length };

    if (applyToView) {
      cs.right.rot = rotDeg;
      cs.right.scale = clamp(cs.left.scale * scaleRtoL, 0.08, 12);
      const lxS = cs.left.tx + cLx * cs.left.scale, lyS = cs.left.ty + cLy * cs.left.scale;
      const rad = rotDeg * Math.PI / 180;
      cs.right.tx = lxS - (cRx * Math.cos(rad) - cRy * Math.sin(rad)) * cs.right.scale;
      cs.right.ty = lyS - (cRx * Math.sin(rad) + cRy * Math.cos(rad)) * cs.right.scale;
      cs.syncView = true;
      updateTransforms();
      renderControls();
      toast(`两点自动对齐完成（旋转 ${rotDeg}° · 同步视角已开）`);
      scheduleAutoSave();
    }
    return cs.align;
  }

  function predictRightUV(leftPin) {
    if (!cs.align || !leftPin || !cs.left.w || !cs.right.w || !!cs.align.flipX !== !!cs.right.flipX) return null;
    const lu = leftPin.type === "line" ? (leftPin.u1 + leftPin.u2) / 2 : leftPin.u;
    const lv = leftPin.type === "line" ? (leftPin.v1 + leftPin.v2) / 2 : leftPin.v;
    const dx = lu * cs.left.w - cs.left.w / 2 - cs.align.cLx;
    const dy = lv * cs.left.h - cs.left.h / 2 - cs.align.cLy;
    const d2 = cs.align.a * cs.align.a + cs.align.b * cs.align.b;
    if (d2 < 1e-8) return null;
    const rx = (cs.align.a * dx + cs.align.b * dy) / d2 + cs.align.cRx;
    const ry = (-cs.align.b * dx + cs.align.a * dy) / d2 + cs.align.cRy;
    const u = ((cs.right.flipX ? -rx : rx) + cs.right.w / 2) / cs.right.w;
    const v = (ry + cs.right.h / 2) / cs.right.h;
    if (u < -0.08 || u > 1.08 || v < -0.08 || v > 1.08) return null;
    return { u: clamp(u, 0, 1), v: clamp(v, 0, 1) };
  }

  /* ========================================================================
     3. 数据表解析（支持 10×36 宽表、空行/空列过滤、角度 ° 自动识别、单轮超差检测）
     ======================================================================== */
  function splitDelimitedRows(raw) {
    const text = String(raw || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
    if (!text) return [];
    const lines = text.split("\n").filter(l => l.trim().length > 0);
    const hasTab = lines.slice(0, 10).some(l => l.includes("\t"));
    return lines.map(line => {
      if (hasTab) return line.split("\t").map(c => c.trim());
      const out = [];
      let cur = "", inQ = false;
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

  function buildMeasuredItem({ index, name, nom, up, low, actual, trials, forcedStatus, note, view }) {
    const cleanName = String(name || `尺寸 ${index}`).trim();
    const unit = detectUnit(cleanName);
    const tList = Array.isArray(trials) ? trials.filter(x => Number.isFinite(x)) : [];
    let mean = actual, min = actual, max = actual, range = 0, sigma6 = 0;
    if (tList.length >= 1) {
      mean = tList.reduce((a, b) => a + b, 0) / tList.length;
      min = Math.min(...tList);
      max = Math.max(...tList);
      range = max - min;
      if (tList.length >= 2) {
        const variance = tList.reduce((s, v) => s + (v - mean) ** 2, 0) / (tList.length - 1);
        sigma6 = 6 * Math.sqrt(variance);
      }
    }
    const tolUp = up ?? 0.05, tolLow = low ?? -0.05;
    const tolSpan = Math.max(1e-6, tolUp - tolLow);
    const tolUsagePct = tList.length >= 2 ? (range / tolSpan) * 100 : null;
    const refVal = mean;
    const outTrials = (nom !== null && tList.length >= 2)
      ? tList.map((v, i) => ({ i: i + 1, v })).filter(x => x.v > nom + tolUp + 1e-9 || x.v < nom + tolLow - 1e-9)
      : [];

    let status = "PENDING";
    if (forcedStatus && /不可测|UNMEAS/i.test(forcedStatus)) status = "UNMEAS";
    else if (forcedStatus && /风险|正光|RISK/i.test(forcedStatus)) status = "RISK";
    else if (refVal !== null && nom !== null) {
      const dev = refVal - nom;
      const inTol = dev <= tolUp + 1e-9 && dev >= tolLow - 1e-9;
      if (!inTol) status = "NG";
      else if (outTrials.length > 0) status = "RISK";
      else status = "OK";
    } else if (forcedStatus === "OK" || forcedStatus === "NG") {
      status = forcedStatus;
    }

    const ootStr = outTrials.length
      ? `；但第 ${outTrials.slice(0, 6).map(x => "#" + x.i).join("、")}${outTrials.length > 6 ? " 等" : ""} 共 ${outTrials.length} 次超公差`
      : "";
    const autoNote = note || (
      nom === 0 && refVal !== null && Math.abs(refVal) > 0.01
        ? "表列标准值为 0（疑似编程未填名义值导致的假 NG），建议核对客户图纸名义尺寸。"
        : (tList.length >= 2
          ? `${tList.length} 次实测均值 ${mean.toFixed(4)} ${unit}，极差 ${range.toFixed(4)} ${unit}（占公差带 ${tolUsagePct.toFixed(1)}%）${ootStr}。`
          : (refVal !== null ? `单次实测 ${refVal.toFixed(4)} ${unit}，相对名义偏差 ${(refVal - nom >= 0 ? "+" : "") + (refVal - nom).toFixed(4)} ${unit}。` : "已由图纸导入，待绑定实测数据。"))
    );

    return {
      id: nextItemId(), index, name: cleanName, unit, view: view || "主视图",
      nom: round(nom, 4) ?? 0, up: round(tolUp, 4), low: round(tolLow, 4),
      actual: round(refVal, 4), mean: round(mean, 4), min: round(min, 4), max: round(max, 4),
      range: round(range, 4), sigma6: round(sigma6, 4),
      tolUsagePct: tolUsagePct == null ? null : round(tolUsagePct, 1),
      outOfTolCount: outTrials.length,
      trials: tList.map(v => round(v, 4)),
      status, note: autoNote, leftPin: null, rightPin: null
    };
  }

  function parseTableText(rawText, mergeExistingPins = true) {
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
      const nameRow = rows[Math.max(0, stdRowIdx - 1)];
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

      const trialRows = [];
      for (let r = Math.max(stdRowIdx, upRowIdx, lowRowIdx) + 1; r < rows.length; r++) {
        const row = rows[r];
        if (/最大值|最小值|极差|均值|平均|Max|Min|Range|Avg|Mean/i.test(row.join("|"))) continue;
        let numCnt = 0;
        for (let c = startCol; c < Math.min(row.length, stdRow.length); c++) {
          if (toNum(row[c]) !== null) numCnt++;
        }
        if (numCnt >= 1) trialRows.push(row);
      }

      for (let c = startCol; c < stdRow.length; c++) {
        const nom = toNum(stdRow[c]);
        const rawName = (nameRow[c] || "").trim();
        if (!rawName && nom === null) continue;
        const up = toNum(upRow[c]) ?? 0.05;
        let low = toNum(lowRow[c]);
        if (low === null) low = -Math.abs(up);
        if (low > 0) low = -low;
        const trials = [];
        for (const tr of trialRows) {
          const v = toNum(tr[c]);
          if (v !== null) trials.push(v);
        }
        maxTrials = Math.max(maxTrials, trials.length);
        parsedItems.push(buildMeasuredItem({
          index: parsedItems.length + 1, name: rawName || `尺寸 ${parsedItems.length + 1}`,
          nom: nom ?? (trials[0] ?? 0), up, low,
          actual: trials.length ? trials[trials.length - 1] : null, trials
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
      if (cName < 0) cName = 0;
      if (cNom < 0) cNom = 1;
      if (cUp < 0 && rows[0].length >= 4) cUp = 2;
      if (cLow < 0 && rows[0].length >= 5) cLow = 3;
      if (cAct < 0 && rows[0].length >= 3) cAct = Math.min(rows[0].length - 1, cLow >= 0 ? 4 : 2);

      for (let r = hasHdr ? 1 : 0; r < rows.length; r++) {
        const row = rows[r];
        const name = (row[cName] || `尺寸 ${parsedItems.length + 1}`).trim();
        const nom = toNum(row[cNom]);
        let up = cUp >= 0 ? toNum(row[cUp]) : null;
        let low = cLow >= 0 ? toNum(row[cLow]) : null;
        if (hasHdr && cUp >= 0 && /max|上限/i.test(hdr[cUp]) && nom !== null && up !== null && up > nom * 0.5 && up !== 0) up = round(up - nom, 4);
        if (hasHdr && cLow >= 0 && /min|下限/i.test(hdr[cLow]) && nom !== null && low !== null && low >= 0 && low <= nom) low = round(low - nom, 4);
        up = up ?? 0.05; low = low ?? -Math.abs(up); if (low > 0) low = -low;
        const actual = cAct >= 0 ? toNum(row[cAct]) : null;
        const rawSt = cSt >= 0 ? (row[cSt] || "").trim().toUpperCase() : "";
        const note = cNote >= 0 ? (row[cNote] || "").trim() : "";
        const trials = actual !== null ? [actual] : [];
        maxTrials = Math.max(maxTrials, trials.length);
        parsedItems.push(buildMeasuredItem({
          index: parsedItems.length + 1, name, nom: nom ?? actual ?? 0, up, low, actual, trials, forcedStatus: rawSt, note
        }));
      }
    }

    if (!parsedItems.length) return { ok: false, message: "未从表格中识别到尺寸列" };
    if (mergeExistingPins && cs.items.length) {
      parsedItems.forEach((it, idx) => {
        const prev = cs.items.find(x => x.name === it.name) || cs.items[idx];
        if (prev) {
          if (prev.leftPin) it.leftPin = prev.leftPin;
          if (prev.rightPin) it.rightPin = prev.rightPin;
          if (prev.view) it.view = prev.view;
        }
      });
    }
    cs.items = parsedItems;
    cs.maxTrials = maxTrials;
    cs.rawTableText = rawText;
    cs.smartZeroIds = parsedItems.filter(it => it.nom === 0 && it.actual !== null && Math.abs(it.actual) > 0.01).map(it => it.id);
    if (!cs.activeId || !cs.items.some(x => x.id === cs.activeId)) cs.activeId = cs.items[0]?.id || null;
    return { ok: true, count: parsedItems.length, maxTrials };
  }

  function recalcItem(it) {
    const tolSpan = Math.max(1e-6, (it.up ?? 0.05) - (it.low ?? -0.05));
    if (it.trials && it.trials.length >= 2) {
      const mean = it.trials.reduce((a, b) => a + b, 0) / it.trials.length;
      const min = Math.min(...it.trials), max = Math.max(...it.trials);
      const range = max - min;
      const sd = Math.sqrt(it.trials.reduce((s, v) => s + (v - mean) ** 2, 0) / (it.trials.length - 1));
      const oot = it.trials.filter(v => v > it.nom + it.up + 1e-9 || v < it.nom + it.low - 1e-9).length;
      it.mean = round(mean, 4); it.actual = it.mean; it.min = round(min, 4); it.max = round(max, 4);
      it.range = round(range, 4); it.sigma6 = round(6 * sd, 4); it.tolUsagePct = round((range / tolSpan) * 100, 1);
      it.outOfTolCount = oot;
    } else if (it.actual != null) {
      it.mean = it.actual; it.min = it.actual; it.max = it.actual; it.range = 0; it.outOfTolCount = 0;
    }
    if (it.status !== "UNMEAS" && it.actual != null && it.nom != null) {
      const dev = it.actual - it.nom;
      const inTol = dev <= it.up + 1e-9 && dev >= it.low - 1e-9;
      if (!inTol) it.status = "NG";
      else if (it.outOfTolCount > 0) it.status = "RISK";
      else if (it.status !== "RISK") it.status = "OK";
    }
  }

  /* ========================================================================
     4. 素材导入 / 清除 / 离线 OCR / 样例
     ======================================================================== */
  function readFileAsDataUrl(file) {
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => res(fr.result);
      fr.onerror = () => rej(new Error("读取文件失败"));
      fr.readAsDataURL(file);
    });
  }

  function addShotToLibrary(src, name, onDone) {
    const cleanName = name || `软件截图_${cs.shots.length + 1}.png`;
    let existing = cs.shots.find(s => s.src === src);
    if (!existing) {
      existing = { id: "sh" + (++cs.seq) + "_" + Math.random().toString(36).slice(2, 5), src, name: cleanName };
      cs.shots.push(existing);
    }
    cs.activeShotId = existing.id;
    loadImageToPane("right", existing.src, existing.name, onDone);
  }

  function loadImageToPane(side, src, name, onDone) {
    const p = cs[side];
    p.src = src;
    p.name = name || (side === "left" ? "客户图纸" : "软件截图");
    if (side === "right" && src && !cs.shots.some(s => s.src === src)) {
      const entry = { id: "sh" + (++cs.seq) + "_" + Math.random().toString(36).slice(2, 5), src, name: p.name };
      cs.shots.push(entry);
      cs.activeShotId = entry.id;
    }
    const img = new Image();
    img.onload = () => {
      p.w = img.naturalWidth || 1000;
      p.h = img.naturalHeight || 750;
      cs.align = null;
      cs.ghostPin = null;
      renderAll();
      requestAnimationFrame(() => {
        fitPane(side);
        if (side === "left" && cs.right.w) fitPane("right");
        updateTransforms();
      });
      scheduleAutoSave();
      if (typeof onDone === "function") onDone();
    };
    img.onerror = () => toast("图片加载失败：" + p.name);
    img.src = src;
  }

  function clearBlueprint() {
    cs.left = { src: "", name: "", diskPath: "", w: 0, h: 0, pdfPages: 1, pdfPage: 0, _pdfB64: "", tx: 0, ty: 0, scale: 1, rot: 0, flipX: false };
    cs.align = null; cs.ghostPin = null; cs.onionOpacity = 0;
    cs.pinTargetSide = "right";
    renderAll();
    requestAnimationFrame(() => { if (cs.right.w) fitPane("right"); updateTransforms(); });
    scheduleAutoSave();
    toast("已清空客户图纸，已切回单屏测量实景模式");
  }

  function clearShot() {
    cs.shots = []; cs.activeShotId = "";
    cs.right = { src: "", name: "", w: 0, h: 0, tx: 0, ty: 0, scale: 1, rot: 0, flipX: false };
    cs.align = null; cs.ghostPin = null;
    renderAll();
    scheduleAutoSave();
  }

  async function handleBlueprintFile(file) {
    if (!file) return;
    const isPdf = /\.pdf$/i.test(file.name) || file.type === "application/pdf";
    const dataUrl = await readFileAsDataUrl(file);
    if (!isPdf) {
      cs.left.diskPath = ""; cs.left.pdfPages = 1; cs.left.pdfPage = 0; cs.left._pdfB64 = "";
      loadImageToPane("left", dataUrl, file.name);
      return;
    }
    if (!bridge) { toast("PDF 离线渲染需在桌面应用中运行（浏览器模式请直接拖 JPG/PNG）"); return; }
    setOcrBusy(true, "渲染 PDF 图纸…");
    const res = await bridgeRequest({ type: "parseDrawing", filename: file.name, dataBase64: dataUrl, renderOnly: true, page: 0 }, 35000);
    setOcrBusy(false);
    if (!res || !res.ok) { toast("PDF 渲染失败：" + ((res && res.message) || "桌面端未响应")); return; }
    cs.left.diskPath = "";
    cs.left.pdfPages = (res.source_meta && res.source_meta.pdf_pages) || 1;
    cs.left.pdfPage = 0;
    cs.left._pdfB64 = dataUrl;
    if (res.preview_uri) loadImageToPane("left", res.preview_uri, file.name);
    toast(`PDF 图纸已载入（共 ${cs.left.pdfPages} 页），可点「🔍 OCR识图」提取尺寸`);
  }

  async function runLocalOcr() {
    if (!bridge) { toast("离线 RapidOCR 识别需在桌面应用中运行"); return; }
    if (!cs.ocrStatus.available) { toast(cs.ocrStatus.message || "未检测到本地 OCR 运行时"); return; }
    let req = null;
    if (cs.left._pdfB64) req = { filename: cs.left.name || "drawing.pdf", dataBase64: cs.left._pdfB64, page: cs.left.pdfPage || 0 };
    else if (cs.left.diskPath) req = { path: cs.left.diskPath, page: cs.left.pdfPage || 0 };
    else if (cs.left.src) req = { filename: cs.left.name || "drawing.png", dataBase64: await toDataUrl(cs.left.src), page: 0 };
    else { toast("请先在「② 客户图纸」载入 PDF 或图纸图片"); return; }

    setOcrBusy(true, "本地离线 OCR 识别中…");
    const res = await bridgeRequest({ type: "parseDrawing", renderOnly: false, ...req }, 120000);
    setOcrBusy(false);
    if (!res || !res.ok) { toast("图纸识别失败：" + ((res && res.message) || "未知错误")); return; }
    openReviewModal(res);
  }

  async function switchPdfPage(delta) {
    if (cs.left.pdfPages <= 1 || !bridge) return;
    const next = clamp((cs.left.pdfPage || 0) + delta, 0, cs.left.pdfPages - 1);
    if (next === cs.left.pdfPage) return;
    const req = cs.left.diskPath
      ? { path: cs.left.diskPath, page: next, renderOnly: true }
      : (cs.left._pdfB64 ? { filename: cs.left.name, dataBase64: cs.left._pdfB64, page: next, renderOnly: true } : null);
    if (!req) return;
    setOcrBusy(true, `渲染第 ${next + 1} 页…`);
    const res = await bridgeRequest({ type: "parseDrawing", ...req }, 35000);
    setOcrBusy(false);
    if (res && res.ok && res.preview_uri) {
      cs.left.pdfPage = next;
      loadImageToPane("left", res.preview_uri, cs.left.name);
    }
  }

  async function handleTableFile(file) {
    if (!file) return;
    if (/\.xlsx$/i.test(file.name)) {
      if (!bridge) { toast("离线解析 .xlsx 需在桌面应用中运行，或在 Excel 复制后 Ctrl+V 粘贴"); return; }
      const durl = await readFileAsDataUrl(file);
      const res = await bridgeRequest({ type: "parseSpreadsheet", filename: file.name, dataBase64: durl });
      if (!res || !res.ok) { toast("Excel 解析失败：" + ((res && res.message) || "未知错误")); return; }
      applyImportedTableText(res.text, `${res.fileName} (${res.sheetName})`);
      return;
    }
    applyImportedTableText(await file.text(), file.name);
  }

  function applyImportedTableText(text, sourceLabel) {
    $("tablePaste").value = text;
    const r = parseTableText(text, true);
    if (!r.ok) { toast(r.message); return; }
    cs.tableFileName = sourceLabel || "数据表格";
    renderAll();
    scheduleAutoSave();
    toast(`已解析 ${cs.tableFileName}：${r.count} 项${r.maxTrials >= 2 ? ` × ${r.maxTrials} 次` : ""}`);
  }

  function setOcrBusy(busy, label) {
    cs.ocrBusy = busy;
    const pill = $("ocrPill"), btn = $("btnRunOcr");
    if (pill) {
      pill.classList.toggle("busy", busy);
      pill.classList.toggle("ok", !busy && cs.ocrStatus.available);
      pill.textContent = busy ? (label || "识别中…") : (cs.ocrStatus.available ? (cs.ocrStatus.bundled ? "内置离线 OCR 就绪" : "本机 OCR 就绪") : "手动标点模式");
    }
    if (btn) { btn.disabled = busy; btn.textContent = busy ? "识别中…" : "🔍 OCR识图"; }
  }

  function openReviewModal(res) {
    cs.lastOcrResult = res;
    $("rdTitle").textContent = `${res.mode_label || "图纸离线识别结果"}（${res.item_count || 0} 项 · 耗时 ${res.elapsed_sec || 0}s）`;
    $("rdSub").textContent = `客户：${res.customer || "未识别"} · 图号：${res.drawing_no || "—"} · ${res.general_note || "请核对标黄项后应用"}`;
    const tb = $("rdTbody");
    tb.innerHTML = "";
    (res.items || []).forEach((it, idx) => {
      const tr = document.createElement("tr");
      if (it.needs_review) tr.className = "is-warn";
      tr.innerHTML = `
        <td style="text-align:center;font-family:var(--mono);font-weight:700;">#${it.index || idx + 1}</td>
        <td>${it.crop_uri ? `<img class="rd-crop" src="${it.crop_uri}" alt="切片"/>` : "—"}</td>
        <td><input data-k="name" value="${esc(it.name || it.symbol || "")}"/></td>
        <td><input data-k="view" value="${esc(it.view || "主视图")}" style="width:76px;"/></td>
        <td><input data-k="nom" value="${esc(it.nom_str ?? it.nom ?? "")}" style="width:76px;font-family:var(--mono);"/></td>
        <td><input data-k="up" value="${esc(it.up_str ?? it.up ?? "+0.05")}" style="width:70px;font-family:var(--mono);"/></td>
        <td><input data-k="low" value="${esc(it.low_str ?? it.low ?? "-0.05")}" style="width:70px;font-family:var(--mono);"/></td>
        <td style="font-size:11px;color:var(--ink-2);">${it.needs_review ? "⚠️ 建议复核" : "✅ 高置信"}<div style="font-size:10px;color:var(--ink-3);">${esc(it.note || "")}</div></td>`;
      tb.appendChild(tr);
    });
    $("reviewModal").classList.add("on");
  }

  function applyReviewModal() {
    const res = cs.lastOcrResult;
    if (!res) return;
    const rows = Array.from(document.querySelectorAll("#rdTbody tr"));
    const [pw, ph] = res.preview_size || [cs.left.w || 1000, cs.left.h || 750];
    const items = rows.map((tr, i) => {
      const orig = (res.items || [])[i] || {};
      const g = k => tr.querySelector(`input[data-k="${k}"]`)?.value ?? "";
      const nom = toNum(g("nom")) ?? orig.nom ?? 0;
      const up = toNum(g("up")) ?? orig.up ?? 0.05;
      let low = toNum(g("low")) ?? orig.low ?? -0.05;
      if (low > 0) low = -low;
      const prev = cs.items[i];
      const item = buildMeasuredItem({
        index: i + 1, name: g("name") || `尺寸 ${i + 1}`, view: g("view") || "主视图",
        nom, up, low, actual: prev ? prev.actual : null, trials: prev ? prev.trials : [], note: orig.note || ""
      });
      if (orig.hotspot && pw > 0 && ph > 0) {
        item.leftPin = { type: "point", u: clamp((orig.hotspot.cx || 0) / pw, 0.02, 0.98), v: clamp((orig.hotspot.cy || 0) / ph, 0.02, 0.98) };
      } else if (prev && prev.leftPin) item.leftPin = prev.leftPin;
      if (prev && prev.rightPin) item.rightPin = prev.rightPin;
      return item;
    });
    if (res.customer && res.customer !== "客户" && !cs.meta.customer) cs.meta.customer = res.customer;
    if (res.sample && !cs.meta.sample) cs.meta.sample = res.sample;
    cs.items = items;
    cs.activeId = items[0]?.id || null;
    $("reviewModal").classList.remove("on");
    if (res.preview_uri) loadImageToPane("left", res.preview_uri, res.source_file || cs.left.name);
    else { renderAll(); scheduleAutoSave(); }
    toast(`已应用 ${items.length} 项图纸尺寸`);
  }

  /* ---- 9项×20次内置双屏样例 ---- */
  function makeDemoBlueprintSvg() {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="680" viewBox="0 0 960 680">
      <rect width="960" height="680" fill="#ffffff"/>
      <rect x="20" y="20" width="920" height="640" fill="none" stroke="#1e293b" stroke-width="2.5"/>
      <rect x="30" y="30" width="900" height="620" fill="none" stroke="#475569" stroke-width="1"/>
      <text x="48" y="64" font-family="Microsoft YaHei,sans-serif" font-size="18" font-weight="700" fill="#0f172a">客户工程图纸 · 精密阶梯金属连接件（俯视图 / mm）</text>
      <g transform="translate(210,165)">
        <rect x="0" y="0" width="540" height="310" rx="44" fill="#f8fafc" stroke="#0f172a" stroke-width="3"/>
        <rect x="46" y="42" width="448" height="226" rx="22" fill="#ffffff" stroke="#334155" stroke-width="2"/>
        <circle cx="145" cy="155" r="78" fill="#eff6ff" stroke="#0f172a" stroke-width="2.5"/>
        <circle cx="145" cy="155" r="44" fill="#ffffff" stroke="#1d4ed8" stroke-width="2" stroke-dasharray="5 3"/>
        <circle cx="385" cy="155" r="64" fill="#eff6ff" stroke="#0f172a" stroke-width="2.5"/>
        <circle cx="385" cy="155" r="34" fill="#ffffff" stroke="#1d4ed8" stroke-width="2"/>
        <rect x="242" y="122" width="56" height="66" rx="8" fill="#f1f5f9" stroke="#0f172a" stroke-width="2"/>
      </g></svg>`;
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }
  function makeDemoShotSvg() {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="920" viewBox="0 0 760 920">
      <rect width="760" height="920" fill="#0b1220"/>
      <rect x="0" y="0" width="760" height="44" fill="#1e293b"/>
      <text x="18" y="28" font-family="Microsoft YaHei,sans-serif" font-size="14" font-weight="700" fill="#e2e8f0">JONVIS 闪测仪实景画面 · 竖向摆放 (-90°)</text>
      <rect x="50" y="76" width="660" height="794" rx="16" fill="#d8e3ee"/>
      <g transform="translate(380,473) rotate(-90) translate(-270,-155)">
        <rect x="0" y="0" width="540" height="310" rx="44" fill="#1f2937" stroke="#0f172a" stroke-width="3"/>
        <rect x="46" y="42" width="448" height="226" rx="22" fill="#374151" stroke="#111827" stroke-width="2"/>
        <circle cx="145" cy="155" r="78" fill="#dbeafe" stroke="#22c55e" stroke-width="3"/>
        <circle cx="145" cy="155" r="44" fill="#475569" stroke="#38bdf8" stroke-width="2.5" stroke-dasharray="6 4"/>
        <circle cx="385" cy="155" r="64" fill="#dbeafe" stroke="#22c55e" stroke-width="3"/>
        <circle cx="385" cy="155" r="34" fill="#475569" stroke="#38bdf8" stroke-width="2.5"/>
        <rect x="242" y="122" width="56" height="66" rx="8" fill="#cbd5e1" stroke="#f59e0b" stroke-width="2.5"/>
      </g></svg>`;
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  function loadDualDemo() {
    cs.projectId = "";
    cs.title = "廊坊示范精密件-检测报告";
    cs.meta.customer = "廊坊精密五金示范客户";
    cs.meta.sample = "精密阶梯金属连接件";
    cs.meta.model = "WTX-SC系列";
    cs.meta.engineer = "应用工程师";
    cs.meta.cycle = "2.42 s / 件";
    cs.meta.fixture = "免定制工装，直接平放载物玻璃";
    cs.meta.batchCode = "20261112";

    const specs = [
      { name: "半径 1 (左外圆 R)", nom: 7.7966, up: 0.01, low: -0.01, base: 7.8002, amp: 0.0005, lp: { type: "point", u: 0.370, v: 0.471 }, rp: { type: "point", u: 0.500, v: 0.650 } },
      { name: "半径 2 (左内阶梯圆 R)", nom: 3.9990, up: 0.01, low: -0.01, base: 4.0008, amp: 0.0024, lp: { type: "point", u: 0.370, v: 0.415 }, rp: { type: "point", u: 0.458, v: 0.650 } },
      { name: "半径 3 (右外圆 R)", nom: 3.8461, up: 0.01, low: -0.01, base: 3.8470, amp: 0.0012, lp: { type: "point", u: 0.620, v: 0.471 }, rp: { type: "point", u: 0.500, v: 0.389 } },
      { name: "半径 4 (右内孔 R)", nom: 3.2345, up: 0.01, low: -0.01, base: 3.2356, amp: 0.0011, lp: { type: "point", u: 0.620, v: 0.422 }, rp: { type: "point", u: 0.464, v: 0.389 } },
      { name: "槽宽 5 (中槽定位宽)", nom: 2.5579, up: 0.01, low: -0.01, base: 2.5568, amp: 0.0016, lp: { type: "point", u: 0.500, v: 0.471 }, rp: { type: "point", u: 0.500, v: 0.514 } },
      { name: "总长 6 (外轮廓总长)", nom: 8.4990, up: 0.01, low: -0.01, base: 8.5011, amp: 0.0014, lp: { type: "line", u1: 0.219, v1: 0.285, u2: 0.781, v2: 0.285 }, rp: null },
      { name: "总宽 7 (外轮廓总宽)", nom: 4.2460, up: 0.01, low: -0.01, base: 4.2478, amp: 0.0013, lp: { type: "line", u1: 0.255, v1: 0.243, u2: 0.255, v2: 0.699 }, rp: null },
      { name: "孔心距 8 (两主孔距)", nom: 6.5785, up: 0.01, low: -0.01, base: 6.5792, amp: 0.0015, lp: { type: "line", u1: 0.370, v1: 0.471, u2: 0.620, v2: 0.471 }, rp: null },
      { name: "角度 9 (槽口直角)", nom: 90.0000, up: 0.01, low: -0.01, base: 90.0035, amp: 0.004, lp: { type: "point", u: 0.745, v: 0.471 }, rp: null }
    ];
    const lines = [
      ["序号", "时间", "OK/NG", ...specs.map(s => s.name)].join("\t"),
      ["", "", "标准值", ...specs.map(s => s.nom)].join("\t"),
      ["", "", "上公差", ...specs.map(s => s.up)].join("\t"),
      ["", "", "下公差", ...specs.map(s => s.low)].join("\t")
    ];
    for (let t = 1; t <= 20; t++) {
      lines.push([String(t), `20261112-${t}`, "OK", ...specs.map((s, si) => (s.base + Math.sin(t * 0.9 + si * 1.7) * s.amp * 0.65).toFixed(4))].join("\t"));
    }
    parseTableText(lines.join("\n"), false);
    cs.tableFileName = "9项×20次示范表.tsv";
    $("tablePaste").value = cs.rawTableText;
    cs.items.forEach((it, i) => { if (specs[i]?.lp) it.leftPin = specs[i].lp; if (specs[i]?.rp) it.rightPin = specs[i].rp; });
    cs.activeId = cs.items[0]?.id || null;
    cs.right.rot = 0; cs.right.flipX = false; cs.onionOpacity = 0; cs.align = null;
    loadImageToPane("left", makeDemoBlueprintSvg(), "示例-客户工程图纸.svg", () => {
      loadImageToPane("right", makeDemoShotSvg(), "示例-闪测仪截图(-90°).svg", () => {
        toast("已载入双屏样例：可体验「🧲 两点自动对齐」「◐ 叠图透视」与「⬇ 导出离线 H5」");
      });
    });
  }

  function resetBlankProject() {
    cs.projectId = ""; cs.title = "未命名检测报告";
    cs.left = { src: "", name: "", diskPath: "", w: 0, h: 0, pdfPages: 1, pdfPage: 0, _pdfB64: "", tx: 0, ty: 0, scale: 1, rot: 0, flipX: false };
    cs.right = { src: "", name: "", w: 0, h: 0, tx: 0, ty: 0, scale: 1, rot: 0, flipX: false };
    cs.shots = []; cs.activeShotId = "";
    cs.items = []; cs.rawTableText = ""; cs.tableFileName = ""; cs.maxTrials = 0; cs.smartZeroIds = [];
    cs.align = null; cs.ghostPin = null; cs.activeId = null; cs.onionOpacity = 0; cs.pinMode = false;
    $("tablePaste").value = "";
    renderAll();
    pushCollectorSync();
    toast("已新建空白检测项目（悬浮窗进度已归零）");
  }

  /* ========================================================================
     5. 导出离线单文件横竖屏交互式 H5 报告（自动适配无图纸单屏 & 有图纸双屏）
     ======================================================================== */
  const safeJson = obj => JSON.stringify(obj).replace(/<\//g, "<\\/").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");

  function buildStandaloneReportHtml(inlineLeftSrc, inlineRightSrc) {
    const items = cs.items.map((it, idx) => ({
      index: idx + 1, name: it.name, unit: it.unit || detectUnit(it.name), view: it.view || "主视图",
      nom: it.nom, up: it.up, low: it.low, actual: it.actual, mean: it.mean,
      min: it.min, max: it.max, range: it.range, sigma6: it.sigma6,
      tolUsagePct: it.tolUsagePct, outOfTolCount: it.outOfTolCount || 0,
      trials: it.trials || [], status: it.status || "PENDING", note: it.note || "",
      leftPin: it.leftPin || null, rightPin: it.rightPin || null
    }));

    const okCount = items.filter(i => i.status === "OK").length;
    const warnCount = items.filter(i => i.status === "NG" || i.status === "RISK" || i.status === "UNMEAS").length;
    const maxTrials = items.reduce((m, i) => Math.max(m, (i.trials || []).length), 0);
    const linearRanges = items.filter(i => (i.trials || []).length >= 2 && i.unit === "mm").map(i => i.range);
    const allRanges = items.filter(i => (i.trials || []).length >= 2).map(i => i.range);
    const useRanges = linearRanges.length ? linearRanges : allRanges;

    const kpi2Label = useRanges.length ? `${maxTrials} 次重复性极差` : "实测合格覆盖";
    const kpi2Val = useRanges.length
      ? `${Math.min(...useRanges).toFixed(4)}–${Math.max(...useRanges).toFixed(4)} <small style="font-size:12px;">${linearRanges.length ? "mm" : "°"}</small>`
      : `${okCount} / ${items.length} <small style="font-size:12px;">项 OK</small>`;
    const kpi2Sub = useRanges.length ? `${items.length} 项 × ${maxTrials} 次实测统计` : "单次实测 / 图纸评审数据";

    const hasBoth = !!(inlineLeftSrc && inlineRightSrc);
    const customer = cs.meta.customer || "客户";
    const sample = cs.meta.sample || "精密待测零件";
    const modelKey = cs.meta.model || "WTX-SC系列";
    const engineer = cs.meta.engineer || "应用工程师";
    const dateStr = cs.meta.date || new Date().toISOString().slice(0, 10);
    const cycle = cs.meta.cycle || "≤ 2.5 s / 件";
    const fixture = cs.meta.fixture || "免定制工装，直接平放载物玻璃";

    const payload = {
      customer, sample, model: modelKey, engineer, date: dateStr, cycle, fixture,
      batchCode: cs.meta.batchCode || "", maxTrials, items, models: MODELS_DB,
      left: { src: inlineLeftSrc || "", name: cs.left.name || "客户图纸" },
      right: { src: inlineRightSrc || "", name: cs.right.name || "测量软件截图", rot: cs.right.rot || 0, flipX: !!cs.right.flipX }
    };

    const spcNav = maxTrials >= 2 ? `${maxTrials}次SPC` : "偏差总览";
    const sec1Title = hasBoth ? "1. 客户图纸 ↔ 测量实景双向联动看板" : "1. 测量实景与特征点位联动看板";
    const sec1Sub = hasBoth
      ? "点击图纸标号、实测画面标号或下方尺寸卡片，三处实时同步高亮对照"
      : "点击实测画面标号或下方尺寸卡片，实时定位查看公差与偏差详情";
    const spcHead = maxTrials >= 2
      ? `2. ${maxTrials} 次重复性 SPC 波动分析${cs.meta.batchCode ? `（${esc(cs.meta.batchCode)} 实测）` : ""}`
      : "2. 全项公差带偏差总览";
    const modelBtns = Object.entries(MODELS_DB).map(([k, m]) =>
      `<button type="button" class="${k === modelKey ? "active" : ""}" data-model="${esc(k)}">${esc(m.short)}${k === modelKey ? "（推荐）" : ""}</button>`
    ).join("");

    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"/>
<meta name="theme-color" content="#0f172a"/>
<title>${esc(customer)} · ${esc(sample)} 交互式检测报告</title>
<style>
:root{color-scheme:light;--navy:#0f172a;--blue:#1d4ed8;--blue-b:#2563eb;--blue-s:#eff6ff;--blue-l:#bfdbfe;--ok:#059669;--ok-s:#ecfdf5;--ok-l:#a7f3d0;--ng:#dc2626;--ng-s:#fef2f2;--ng-l:#fecaca;--warn:#b45309;--warn-s:#fffbeb;--warn-l:#fde68a;--bg:#f1f5f9;--card:#fff;--sub:#f8fafc;--text:#0f172a;--text2:#334155;--muted:#64748b;--bd:#e2e8f0;--bds:#cbd5e1;--top:58px}
*{box-sizing:border-box}html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
body{margin:0;font-family:"Microsoft YaHei","PingFang SC",-apple-system,sans-serif;background:var(--bg);color:var(--text);line-height:1.55;overflow-x:hidden}
button,input{font:inherit}button{-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.mono{font-family:Consolas,"Cascadia Mono",ui-monospace,monospace;font-variant-numeric:tabular-nums}
.badge{display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:999px;font-size:11.5px;font-weight:700;white-space:nowrap}
.badge-ok{background:var(--ok-s);color:var(--ok);border:1px solid var(--ok-l)}
.badge-ng{background:var(--ng-s);color:var(--ng);border:1px solid var(--ng-l)}
.badge-warn{background:var(--warn-s);color:var(--warn);border:1px solid var(--warn-l)}
.badge-blue{background:var(--blue-s);color:var(--blue);border:1px solid var(--blue-l)}
.topbar{background:var(--navy);color:#fff;padding:9px 18px;position:sticky;top:0;z-index:40;box-shadow:0 2px 12px rgba(15,23,42,.2)}
.topbar-in{max-width:1240px;margin:0 auto;display:flex;justify-content:space-between;align-items:center;gap:12px}
.brand-l{min-width:0}.brand-row{display:flex;align-items:center;gap:8px;min-width:0}
.brand-pill{background:rgba(59,130,246,.22);border:1px solid rgba(147,197,253,.38);color:#93c5fd;font-size:11px;font-weight:700;padding:2px 7px;border-radius:6px;flex-shrink:0}
.topbar h1{margin:0;font-size:15.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.topbar .sub{font-size:11.5px;color:#94a3b8;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.topbar-r{display:flex;align-items:center;gap:8px;flex-shrink:0}
.nav-links{display:flex;gap:3px;background:rgba(30,41,59,.85);border:1px solid #334155;padding:3px;border-radius:9px}
.nav-links a{color:#cbd5e1;text-decoration:none;font-size:12px;font-weight:600;padding:5px 10px;border-radius:6px;white-space:nowrap}
.nav-links a.active,.nav-links a:hover{background:var(--blue-b);color:#fff}
.pbtn{border:1px solid var(--blue-b);background:var(--blue-b);color:#fff;padding:6px 12px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap}
.mobile-nav{display:none;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;background:rgba(255,255,255,.96);backdrop-filter:blur(8px);border-bottom:1px solid var(--bd);padding:6px 8px;position:sticky;top:var(--top);z-index:30}
.mobile-nav a{text-decoration:none;text-align:center;color:var(--text2);background:var(--sub);border:1px solid var(--bd);font-size:11.5px;font-weight:700;padding:6px 3px;border-radius:8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mobile-nav a.active{background:var(--blue-s);color:var(--blue);border-color:var(--blue-l)}
.wrap{max-width:1240px;margin:14px auto;padding:0 16px 36px}
.kpi-strip{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:14px}
.kpi{background:var(--card);border:1px solid var(--bd);border-radius:13px;padding:12px 14px;min-width:0}
.kpi.hl{border-color:var(--blue-l);background:linear-gradient(135deg,#fff 60%,#eff6ff 100%)}
.kpi .k{font-size:11.5px;color:var(--muted);font-weight:600}.kpi .v{font-size:17px;font-weight:800;margin-top:3px;line-height:1.25}.kpi .s{font-size:11px;color:var(--muted);margin-top:3px}
.card{background:var(--card);border:1px solid var(--bd);border-radius:14px;padding:16px 18px;margin-bottom:14px;box-shadow:0 4px 16px rgba(15,23,42,.04);scroll-margin-top:calc(var(--top) + 12px);min-width:0}
.card-head{display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:8px;margin-bottom:12px}
.card-head h2{margin:0;font-size:17px;font-weight:800}.card-sub{font-size:12px;color:var(--muted);margin-top:2px}
.seg{display:inline-flex;background:#e2e8f0;padding:3px;border-radius:9px;gap:3px;max-width:100%;overflow-x:auto;scrollbar-width:none}
.seg::-webkit-scrollbar{display:none}
.seg button{border:none;background:transparent;padding:5px 10px;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;color:#475569;white-space:nowrap;flex-shrink:0}
.seg button.active{background:#fff;color:var(--text);box-shadow:0 1px 4px rgba(15,23,42,.12)}
.dual-wrap{position:relative;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-bottom:14px}
.dual-wrap.single,.dual-wrap.view-left,.dual-wrap.view-right{grid-template-columns:1fr}
.dual-wrap.view-left .rp-pane-right,.dual-wrap.view-right .rp-pane-left{display:none}
.rp-pane{border:1px solid var(--bds);border-radius:12px;overflow:hidden;background:#0f172a;display:flex;flex-direction:column;min-width:0}
.rp-pane-head{padding:6px 10px;background:#1e293b;color:#e2e8f0;font-size:11.5px;font-weight:700;display:flex;justify-content:space-between;align-items:center;gap:6px}
.rp-stage{position:relative;min-height:240px;max-height:430px;display:flex;align-items:center;justify-content:center;overflow:hidden;padding:10px}
.rp-rot-box{position:relative;display:inline-block;line-height:0;transform-origin:center center}
.rp-rot-box img{display:block;max-width:100%;max-height:390px;width:auto;height:auto}
.rp-svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}
.rp-pin{pointer-events:auto;cursor:pointer}
.rp-bridge{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:8;overflow:visible}
.rp-zoom-btn{border:1px solid rgba(255,255,255,.25);background:rgba(15,23,42,.75);color:#fff;font-size:11px;font-weight:600;padding:2px 8px;border-radius:99px;cursor:pointer}
.quick-chips{display:flex;gap:6px;overflow-x:auto;padding:4px 0 8px;scrollbar-width:none}.quick-chips::-webkit-scrollbar{display:none}
.qchip{display:inline-flex;align-items:center;gap:5px;padding:5px 10px;border-radius:999px;border:1px solid var(--bds);background:#fff;color:var(--text2);font-size:12px;font-weight:700;white-space:nowrap;cursor:pointer;flex-shrink:0}
.qchip .dot{width:7px;height:7px;border-radius:50%;background:var(--ok)}.qchip.is-ng .dot{background:var(--ng)}.qchip.is-warn .dot{background:var(--warn)}
.qchip.active{background:var(--blue-b);border-color:var(--blue-b);color:#fff}.qchip.active .dot{background:#fff}
.detail-box{background:var(--sub);border:1px solid var(--bds);border-left:4px solid var(--blue-b);border-radius:10px;padding:11px 13px;margin-bottom:12px}
.detail-box.is-ng{border-left-color:var(--ng);background:#fffafb}.detail-box.is-warn{border-left-color:var(--warn);background:#fffdf5}
.dm-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px;margin:8px 0}
.dm-c{background:#fff;border:1px solid var(--bd);border-radius:8px;padding:6px 8px;min-width:0}
.dm-c span{display:block;font-size:10.5px;color:var(--muted)}.dm-c strong{display:block;font-size:13.5px;margin-top:2px}
.dim-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.dim-row{border:1px solid var(--bd);border-radius:10px;padding:9px 11px;cursor:pointer;background:#fff;min-width:0}
.dim-row:hover{border-color:#93c5fd;background:var(--sub)}
.dim-row.active{border-color:var(--blue-b);background:var(--blue-s);box-shadow:0 0 0 2px rgba(37,99,235,.14)}
.dim-row.is-ng.active{border-color:var(--ng);background:var(--ng-s);box-shadow:0 0 0 2px rgba(220,38,38,.12)}
.dim-top{display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap}
.dim-num{display:inline-grid;place-items:center;width:20px;height:20px;border-radius:6px;background:#e2e8f0;color:var(--navy);font-size:11px;font-weight:800;flex-shrink:0}
.dim-row.active .dim-num{background:var(--blue-b);color:#fff}
.dim-bot{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:6px;font-size:12px;color:var(--text2);flex-wrap:wrap}
.tol-bar{width:146px;flex-shrink:0}.tol-bar svg{width:100%;height:18px;display:block;overflow:visible}
.spc-box{background:var(--sub);border:1px solid var(--bd);border-radius:12px;padding:12px 14px}
.spc-banner{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;background:var(--blue-s);border:1px solid var(--blue-l);border-radius:10px;padding:8px 12px;margin-bottom:9px}
.spc-banner.is-ng{background:var(--ng-s);border-color:var(--ng-l)}
.spc-svg-wrap{background:#fff;border:1px solid var(--bd);border-radius:10px;padding:8px 6px 4px}
.spc-svg{width:100%;height:auto;display:block}
.scrubber{display:grid;grid-template-columns:36px 1fr 36px;align-items:center;gap:8px;margin-top:9px}
.scrubber button{height:34px;border-radius:8px;border:1px solid var(--bds);background:#fff;font-weight:800;cursor:pointer}
.scrubber input{width:100%;accent-color:var(--blue-b);cursor:pointer}
.spc-stats{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:7px;margin-top:9px}
.st-tile{background:#fff;border:1px solid var(--bd);border-radius:9px;padding:7px 8px;min-width:0}
.st-tile span{display:block;font-size:10.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.st-tile strong{display:block;font-size:13px;margin-top:2px}
details.raw-block{margin-top:11px;border:1px solid var(--bd);border-radius:10px;background:#fff;padding:9px 11px}
details.raw-block summary{cursor:pointer;font-weight:700;font-size:12.5px;color:var(--blue)}
.tbl-scroll{overflow-x:auto;margin-top:8px;border:1px solid var(--bd);border-radius:8px}
table.dtbl{width:100%;border-collapse:collapse;font-size:11.5px;min-width:520px}
table.dtbl th,table.dtbl td{padding:5px 7px;border-bottom:1px solid var(--bd);text-align:right;white-space:nowrap}
table.dtbl th{background:var(--sub);color:var(--text2);font-weight:700}
table.dtbl td:first-child,table.dtbl th:first-child{text-align:center}
table.dtbl tr.active-trial{background:var(--blue-s);font-weight:700}
.spec-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:10px}
.spec-c{background:var(--sub);border:1px solid var(--bd);border-radius:9px;padding:9px 11px}
.spec-c span{display:block;font-size:11px;color:var(--muted)}.spec-c strong{display:block;font-size:13px;margin-top:2px}
.caveat-list{margin:8px 0 0;padding-left:18px;font-size:13px;color:var(--text2);line-height:1.7}
.lb{position:fixed;inset:0;background:rgba(2,6,23,.88);z-index:100;display:none;flex-direction:column;align-items:center;justify-content:center;padding:16px}
.lb.on{display:flex}.lb img{max-width:94vw;max-height:82vh;object-fit:contain;border-radius:8px}
.lb-bar{color:#fff;margin-top:10px;display:flex;align-items:center;gap:12px;font-size:13px}
@media(max-width:860px){
  .nav-links{display:none}.mobile-nav{display:grid}.dim-list{grid-template-columns:1fr}
  .kpi-strip{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
  .dual-wrap{grid-template-columns:1fr}.rp-bridge{display:none}
  .spc-stats{grid-template-columns:repeat(3,minmax(0,1fr))}
  .dm-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  .spec-grid{grid-template-columns:1fr}
}
@media(max-width:520px){
  .wrap{padding:0 6px 28px;margin:8px auto}.card{padding:11px 10px;border-radius:12px}.spc-box{padding:9px 8px}
  .topbar{padding:7px 10px}.topbar h1{font-size:14px}
}
@media print{
  .topbar,.mobile-nav,.seg,.scrubber,.pbtn,.rp-zoom-btn,.quick-chips{display:none!important}
  body{background:#fff}.card{box-shadow:none;break-inside:avoid;border:1px solid #cbd5e1}
}
</style>
</head>
<body>
<header class="topbar">
  <div class="topbar-in">
    <div class="brand-l">
      <div class="brand-row"><span class="brand-pill">JONVIS 匠选</span><h1>${esc(customer)} · ${esc(sample)} 交互式检测报告</h1></div>
      <div class="sub">${esc(modelKey)} · 工程师 ${esc(engineer)} · ${esc(dateStr)}${cs.meta.batchCode ? ` · 批次 ${esc(cs.meta.batchCode)}` : ""}</div>
    </div>
    <div class="topbar-r">
      <nav class="nav-links">
        <a href="#sec-compare" class="active">${hasBoth ? "图纸对照看板" : "点位实景看板"}</a>
        <a href="#sec-spc">${esc(spcNav)}</a>
        <a href="#sec-model">机型对比</a>
        <a href="#sec-boundary">现场与边界</a>
      </nav>
      <button type="button" class="pbtn" onclick="window.print()">打印 / 存PDF</button>
    </div>
  </div>
</header>
<nav class="mobile-nav">
  <a href="#sec-compare" class="active">${hasBoth ? "图纸对照" : "点位看板"}</a>
  <a href="#sec-spc">${esc(spcNav)}</a>
  <a href="#sec-model">机型对比</a>
  <a href="#sec-boundary">现场边界</a>
</nav>
<main class="wrap">
  <section class="kpi-strip">
    <div class="kpi hl"><div class="k">推荐检测机型</div><div class="v">${esc(modelKey)}</div><div class="s">实测节拍 ${esc(cycle)}</div></div>
    <div class="kpi"><div class="k">${esc(kpi2Label)}</div><div class="v mono">${kpi2Val}</div><div class="s">${esc(kpi2Sub)}</div></div>
    <div class="kpi"><div class="k">检测项状态汇总</div><div class="v" style="color:${warnCount ? "var(--warn)" : "var(--ok)"}">${okCount} 合格${warnCount ? ` · ${warnCount} 关注` : " · 全部达标"}</div><div class="s">共 ${items.length} 项检测特征</div></div>
    <div class="kpi"><div class="k">工装与产线结论</div><div class="v" style="font-size:14.5px;">${esc(fixture)}</div><div class="s">点击下方任意特征双向高亮</div></div>
  </section>

  <section class="card" id="sec-compare">
    <div class="card-head">
      <div><h2>${sec1Title}</h2><div class="card-sub">${sec1Sub}</div></div>
      ${hasBoth ? `<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
        <div class="seg" id="rp-view-seg">
          <button type="button" class="active" data-v="dual">双屏对照</button>
          <button type="button" data-v="left">仅看图纸</button>
          <button type="button" data-v="right">仅看实测</button>
        </div>
        <button type="button" class="badge badge-blue" id="rp-bridge-toggle" style="cursor:pointer;">➰ 跨屏连线：开</button>
      </div>` : ""}
    </div>
    ${(inlineLeftSrc || inlineRightSrc) ? `<div class="dual-wrap${hasBoth ? "" : " single"}" id="rp-dual">
      <div class="rp-pane rp-pane-left" id="rp-pane-left" style="${inlineLeftSrc ? "" : "display:none"}">
        <div class="rp-pane-head"><span>📐 客户图纸 · ${esc(cs.left.name || "")}</span><button type="button" class="rp-zoom-btn" data-lb="left">全屏放大</button></div>
        <div class="rp-stage" id="rp-stage-left"></div>
      </div>
      <div class="rp-pane rp-pane-right" id="rp-pane-right" style="${inlineRightSrc ? "" : "display:none"}">
        <div class="rp-pane-head"><span>📷 测量软件实景${cs.right.rot ? `（已旋 ${cs.right.rot}°）` : ""}${cs.right.flipX ? "（镜像）" : ""}</span><button type="button" class="rp-zoom-btn" data-lb="right">全屏放大</button></div>
        <div class="rp-stage" id="rp-stage-right"></div>
      </div>
      <svg class="rp-bridge" id="rp-bridge"></svg>
    </div>` : ""}
    <div class="quick-chips" id="rp-qchips"></div>
    <div class="detail-box" id="rp-detail"></div>
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap;">
      <strong style="font-size:13px;">全部检测项清单（点击定位）</strong>
      <div class="seg" id="rp-filter">
        <button type="button" class="active" data-f="ALL">全部 (${items.length})</button>
        <button type="button" data-f="OK">合格 (${okCount})</button>
        <button type="button" data-f="WARN">超差/关注 (${warnCount})</button>
      </div>
    </div>
    <div class="dim-list" id="rp-dim-list"></div>
  </section>

  <section class="card" id="sec-spc">
    <div class="card-head">
      <div><h2>${spcHead}</h2><div class="card-sub">${maxTrials >= 2 ? "默认以 USL/LSL 绿色安全公差带全景展示稳定性，可一键切换「放大波动」看微米级细节" : "展示各检测项在公差带内的偏移位置（导入多轮表即可呈现 SPC 趋势图）"}</div></div>
      ${maxTrials >= 2 ? `<div class="seg" id="spc-scale-seg"><button type="button" data-scale="zoom">放大波动</button><button type="button" class="active" data-scale="tol">公差全景</button></div>` : ""}
    </div>
    <div class="quick-chips" id="spc-chips"></div>
    <div class="spc-box" id="spc-box"></div>
    <div id="raw-tbl-host"></div>
  </section>

  <section class="card" id="sec-model">
    <div class="card-head">
      <div><h2>3. 推荐机型与替代方案对比</h2><div class="card-sub">切换查看各系列量程、精度与适用特征边界</div></div>
      <div class="seg" id="model-seg">${modelBtns}</div>
    </div>
    <div id="model-body"></div>
  </section>

  <section class="card" id="sec-boundary">
    <div class="card-head"><div><h2>4. 现场检测边界、工装与维护说明</h2><div class="card-sub">交付前对齐来料一致性、照明角度与设备维护边界</div></div></div>
    <ul class="caveat-list">
      <li><strong>工装与定位：</strong>${esc(fixture)}；批量生产如遇叠料或曲面晃动可按需增配简易定位治具。</li>
      <li><strong>来料洁净度：</strong>油污、毛刺、崩边会影响视觉边缘提取稳定性，来料需与打样状态保持一致。</li>
      <li><strong>单次超差与正光风险：</strong>标记为「风险/偶超」的项在 SPC 图中以红点标明越界轮次，建议重点复核装夹与光照角度。</li>
      <li><strong>设备维护：</strong>上下料垂直轻放防止划伤载物玻璃，定期用无尘纸清洁镜头与底光玻璃。</li>
    </ul>
  </section>
</main>
<div class="lb" id="lb"><img id="lb-img" alt="全屏预览"/><div class="lb-bar"><span id="lb-cap"></span><button type="button" class="pbtn" id="lb-close">关闭</button></div></div>

<script>
const D = ${safeJson(payload)};
const ST = {
  OK:{l:"OK",c:"#059669",cls:"badge-ok"},
  NG:{l:"NG",c:"#dc2626",cls:"badge-ng"},
  RISK:{l:"风险/偶超",c:"#b45309",cls:"badge-warn"},
  UNMEAS:{l:"2D不可测",c:"#475569",cls:"badge-blue"},
  PENDING:{l:"待实测",c:"#2563eb",cls:"badge-blue"}
};
let activeIdx = 0, filterMode = "ALL", spcScale = "tol", trialIdx = Math.max(0, (D.maxTrials || 1) - 1), showBridge = true;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const fmt = v => (v == null || isNaN(v)) ? "—" : Number(v).toFixed(4);

function renderDualStages() {
  renderOneStage("left", D.left, "#rp-stage-left");
  renderOneStage("right", D.right, "#rp-stage-right");
  requestAnimationFrame(drawBridge);
}
function renderOneStage(side, meta, hostSel) {
  const host = $(hostSel);
  if (!host || !meta.src) return;
  const rot = side === "right" ? (meta.rot || 0) : 0;
  const flip = side === "right" && !!meta.flipX;
  const pins = D.items.map((it, idx) => {
    const p = side === "left" ? it.leftPin : it.rightPin;
    if (!p) return "";
    const st = ST[it.status] || ST.PENDING;
    const isAct = idx === activeIdx;
    const color = isAct ? "#2563eb" : st.c;
    const cx = p.type === "line" ? ((p.u1 + p.u2) / 2) * 1000 : p.u * 1000;
    const cy = p.type === "line" ? ((p.v1 + p.v2) / 2) * 1000 : p.v * 1000;
    const lineSvg = p.type === "line" ? \`<line x1="\${p.u1*1000}" y1="\${p.v1*1000}" x2="\${p.u2*1000}" y2="\${p.v2*1000}" stroke="\${color}" stroke-width="\${isAct?5:3}" stroke-linecap="round"/>\` : "";
    const inv = \`translate(\${cx},\${cy}) scale(\${flip?-1:1},1) rotate(\${-rot})\`;
    return \`<g class="rp-pin" data-idx="\${idx}" data-side="\${side}">\${lineSvg}
      <g transform="\${inv}"><circle r="\${isAct?26:19}" fill="\${color}" opacity="\${isAct?0.28:0.15}"/>
      <circle r="\${isAct?16:13}" fill="\${color}" stroke="#fff" stroke-width="2.5"/>
      <text y="4.5" text-anchor="middle" fill="#fff" font-size="\${isAct?13:11}" font-weight="800" font-family="Consolas,monospace">\${it.index}</text></g></g>\`;
  }).join("");
  const tf = (rot || flip) ? \`transform:rotate(\${rot}deg) scaleX(\${flip?-1:1});\` : "";
  host.innerHTML = \`<div class="rp-rot-box" style="\${tf}"><img src="\${meta.src}" alt="\${esc(meta.name)}" onload="drawBridge()"/><svg class="rp-svg" viewBox="0 0 1000 1000" preserveAspectRatio="none">\${pins}</svg></div>\`;
  host.querySelectorAll(".rp-pin").forEach(el => el.addEventListener("click", () => selectItem(Number(el.dataset.idx))));
}
function drawBridge() {
  const svg = $("#rp-bridge"), wrap = $("#rp-dual");
  if (!svg || !wrap) return;
  if (!showBridge || wrap.classList.contains("single") || wrap.classList.contains("view-left") || wrap.classList.contains("view-right") || window.innerWidth <= 860) { svg.innerHTML = ""; return; }
  const wr = wrap.getBoundingClientRect();
  const lEl = document.querySelector(\`#rp-stage-left .rp-pin[data-idx="\${activeIdx}"] circle:nth-of-type(2)\`);
  const rEl = document.querySelector(\`#rp-stage-right .rp-pin[data-idx="\${activeIdx}"] circle:nth-of-type(2)\`);
  if (!lEl || !rEl) { svg.innerHTML = ""; return; }
  const lr = lEl.getBoundingClientRect(), rr = rEl.getBoundingClientRect();
  const x1 = lr.left + lr.width / 2 - wr.left, y1 = lr.top + lr.height / 2 - wr.top;
  const x2 = rr.left + rr.width / 2 - wr.left, y2 = rr.top + rr.height / 2 - wr.top;
  const dx = Math.max(60, Math.abs(x2 - x1) * 0.36);
  const d = \`M \${x1} \${y1} C \${x1+dx} \${y1}, \${x2-dx} \${y2}, \${x2} \${y2}\`;
  svg.innerHTML = \`<path d="\${d}" fill="none" stroke="#fff" stroke-width="5" opacity=".75"/><path d="\${d}" fill="none" stroke="#2563eb" stroke-width="2.5" stroke-dasharray="6 4"/><circle cx="\${x1}" cy="\${y1}" r="5" fill="#2563eb"/><circle cx="\${x2}" cy="\${y2}" r="5" fill="#2563eb"/>\`;
}
function tolGaugeSvg(it) {
  if (it.actual == null) return "";
  const span = Math.max(1e-6, it.up - it.low);
  const ratio = Math.max(-0.25, Math.min(1.25, (it.actual - (it.nom + it.low)) / span));
  const x = 10 + ratio * 120;
  const col = it.status === "NG" ? "#dc2626" : (it.status === "RISK" ? "#b45309" : "#059669");
  return \`<div class="tol-bar"><svg viewBox="0 0 140 18"><rect x="10" y="6" width="120" height="6" rx="3" fill="#e2e8f0"/><rect x="28" y="6" width="84" height="6" rx="3" fill="#bbf7d0"/><line x1="70" y1="3" x2="70" y2="15" stroke="#64748b" stroke-dasharray="2 2"/><circle cx="\${Math.max(4,Math.min(136,x))}" cy="9" r="4.5" fill="\${col}" stroke="#fff" stroke-width="1.5"/></svg></div>\`;
}
function renderDetailAndList() {
  const it = D.items[activeIdx];
  const chipsHtml = D.items.map((x, i) => \`<button type="button" class="qchip \${x.status==="NG"?"is-ng":(x.status==="RISK"?"is-warn":"")} \${i===activeIdx?"active":""}" data-i="\${i}"><span class="dot"></span>#\${x.index} \${esc(x.name)}</button>\`).join("");
  $("#rp-qchips").innerHTML = chipsHtml;
  $("#spc-chips").innerHTML = chipsHtml;
  document.querySelectorAll("#rp-qchips .qchip, #spc-chips .qchip").forEach(b => b.addEventListener("click", () => selectItem(Number(b.dataset.i))));

  if (it) {
    const st = ST[it.status] || ST.PENDING;
    const u = it.unit || "mm";
    const dev = (it.actual != null && it.nom != null) ? (it.actual - it.nom) : null;
    const db = $("#rp-detail");
    db.className = "detail-box" + (it.status === "NG" ? " is-ng" : (it.status === "RISK" ? " is-warn" : ""));
    db.innerHTML = \`<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;"><strong style="font-size:15px;">#\${it.index} \${esc(it.name)}</strong><span class="badge \${st.cls}">\${st.l}</span></div>
      <div class="dm-grid">
        <div class="dm-c"><span>标准值</span><strong class="mono">\${fmt(it.nom)} \${u}</strong></div>
        <div class="dm-c"><span>公差范围</span><strong class="mono">\${it.low>=0?"+":""}\${it.low} / +\${Math.abs(it.up)} \${u}</strong></div>
        <div class="dm-c"><span>\${it.trials.length>=2?it.trials.length+"次均值":"实测值"}</span><strong class="mono" style="color:\${st.c}">\${fmt(it.actual)} \${u}</strong></div>
        <div class="dm-c"><span>\${it.trials.length>=2?"极差 / 占公差":"相对偏差"}</span><strong class="mono">\${it.trials.length>=2 ? fmt(it.range)+" ("+(it.tolUsagePct??"—")+"%)" : (dev==null?"—":(dev>=0?"+":"")+dev.toFixed(4)+" "+u)}</strong></div>
      </div>
      <div style="font-size:12.5px;color:var(--text2);border-top:1px dashed var(--bds);padding-top:6px;">\${esc(it.note)}</div>\`;
  }
  const list = $("#rp-dim-list");
  const filtered = D.items.map((x, i) => ({ x, i })).filter(({ x }) => filterMode === "ALL" ? true : (filterMode === "OK" ? x.status === "OK" : x.status !== "OK"));
  list.innerHTML = filtered.map(({ x, i }) => {
    const st = ST[x.status] || ST.PENDING;
    return \`<div class="dim-row \${i===activeIdx?"active":""} \${x.status==="NG"?"is-ng":""}" data-i="\${i}">
      <div class="dim-top"><span style="display:inline-flex;align-items:center;gap:6px;font-weight:700;font-size:13.5px;"><span class="dim-num">\${x.index}</span>\${esc(x.name)}</span><span class="badge \${st.cls}">\${st.l}</span></div>
      <div class="dim-bot"><span class="mono">标 \${fmt(x.nom)} · 测 <strong>\${fmt(x.actual)}</strong> \${x.unit||"mm"}\${x.trials.length>=2 ? " · R "+fmt(x.range) : ""}</span>\${tolGaugeSvg(x)}</div></div>\`;
  }).join("") || '<div style="color:var(--muted);font-size:12.5px;padding:12px;">当前筛选下暂无检测项</div>';
  list.querySelectorAll(".dim-row").forEach(el => el.addEventListener("click", () => selectItem(Number(el.dataset.i))));
}
function renderSpc() {
  const host = $("#spc-box"), it = D.items[activeIdx];
  if (!it) { host.innerHTML = '<div style="color:var(--muted);padding:16px;">暂无检测数据</div>'; return; }
  const trials = it.trials || [], u = it.unit || "mm";
  if (trials.length < 2) {
    const rows = D.items.filter(x => x.actual != null).map(x => {
      const span = Math.max(1e-6, x.up - x.low);
      const pct = Math.max(0, Math.min(100, ((x.actual - (x.nom + x.low)) / span) * 100));
      const st = ST[x.status] || ST.PENDING;
      return \`<div style="display:grid;grid-template-columns:120px 1fr 82px;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid var(--bd);font-size:12px;">
        <strong style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">#\${x.index} \${esc(x.name)}</strong>
        <div style="position:relative;height:14px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:99px;"><div style="position:absolute;left:50%;top:0;bottom:0;border-left:1px dashed #64748b;"></div><div style="position:absolute;left:\${pct}%;top:50%;width:10px;height:10px;border-radius:50%;background:\${st.c};transform:translate(-50%,-50%);border:2px solid #fff;box-shadow:0 0 0 1px \${st.c};"></div></div>
        <span class="mono" style="text-align:right;font-weight:700;color:\${st.c}">\${fmt(x.actual)} \${x.unit||"mm"}</span></div>\`;
    }).join("");
    host.innerHTML = rows || '<div style="color:var(--muted);font-size:12.5px;">尚未导入实测数值</div>';
    return;
  }
  trialIdx = Math.max(0, Math.min(trials.length - 1, trialIdx));
  const isPortrait = window.innerWidth <= 560;
  const W = isPortrait ? 360 : 760, H = isPortrait ? 168 : 190;
  const padL = isPortrait ? 54 : 68, padR = 16, padT = 26, padB = 26;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const usl = it.nom + it.up, lsl = it.nom + it.low;
  const dMin = Math.min(...trials), dMax = Math.max(...trials);
  let yMin, yMax;
  if (spcScale === "tol") {
    const lo = Math.min(lsl, dMin), hi = Math.max(usl, dMax);
    const pad = Math.max((hi - lo) * 0.14, 0.002);
    yMin = lo - pad; yMax = hi + pad;
  } else {
    const span = Math.max(dMax - dMin, 0.002);
    yMin = dMin - span * 0.35; yMax = dMax + span * 0.35;
  }
  const mapX = i => padL + (trials.length === 1 ? plotW / 2 : (i / (trials.length - 1)) * plotW);
  const mapY = v => padT + (1 - (v - yMin) / Math.max(1e-9, yMax - yMin)) * plotH;
  const yUsl = mapY(usl), yLsl = mapY(lsl), yNom = mapY(it.nom), yMean = mapY(it.mean);
  const pts = trials.map((v, i) => \`\${mapX(i).toFixed(1)},\${mapY(v).toFixed(1)}\`).join(" ");
  const tipX = Math.max(padL + 44, Math.min(W - padR - 44, mapX(trialIdx)));
  const tolBand = spcScale === "tol"
    ? \`<rect x="\${padL}" y="\${Math.min(yUsl,yLsl)}" width="\${plotW}" height="\${Math.abs(yLsl-yUsl)}" fill="#ecfdf5"/>
       <line x1="\${padL}" y1="\${yUsl}" x2="\${W-padR}" y2="\${yUsl}" stroke="#dc2626" stroke-width="1.3" stroke-dasharray="5 3"/>
       <line x1="\${padL}" y1="\${yLsl}" x2="\${W-padR}" y2="\${yLsl}" stroke="#dc2626" stroke-width="1.3" stroke-dasharray="5 3"/>
       <text x="\${padL-5}" y="\${yUsl+4}" text-anchor="end" font-size="\${isPortrait?9.5:11}" font-weight="700" fill="#dc2626">U \${usl.toFixed(4)}</text>
       <text x="\${padL-5}" y="\${yLsl+4}" text-anchor="end" font-size="\${isPortrait?9.5:11}" font-weight="700" fill="#dc2626">L \${lsl.toFixed(4)}</text>
       <line x1="\${padL}" y1="\${yNom}" x2="\${W-padR}" y2="\${yNom}" stroke="#94a3b8" stroke-dasharray="4 4"/>
       <text x="\${padL-5}" y="\${yNom+4}" text-anchor="end" font-size="\${isPortrait?9:10.5}" fill="#64748b">\${it.nom.toFixed(4)}</text>\`
    : \`<line x1="\${padL}" y1="\${yMean}" x2="\${W-padR}" y2="\${yMean}" stroke="#2563eb" stroke-dasharray="4 4" opacity=".6"/>
       <text x="\${padL-5}" y="\${mapY(dMax)+4}" text-anchor="end" font-size="\${isPortrait?9.5:11}" fill="#475569">\${dMax.toFixed(4)}</text>
       <text x="\${padL-5}" y="\${yMean+4}" text-anchor="end" font-size="\${isPortrait?9.5:11}" font-weight="700" fill="#2563eb">\${it.mean.toFixed(4)}</text>
       <text x="\${padL-5}" y="\${mapY(dMin)+4}" text-anchor="end" font-size="\${isPortrait?9.5:11}" fill="#475569">\${dMin.toFixed(4)}</text>\`;
  const xTicks = [0, Math.floor((trials.length - 1) / 4), Math.floor((trials.length - 1) / 2), Math.floor((trials.length - 1) * 3 / 4), trials.length - 1]
    .filter((v, i, a) => a.indexOf(v) === i).map(i => \`<text x="\${mapX(i)}" y="\${H-6}" text-anchor="middle" font-size="\${isPortrait?9.5:11}" fill="#64748b">#\${i+1}</text>\`).join("");
  const dots = trials.map((v, i) => {
    const act = i === trialIdx, oot = v > usl + 1e-9 || v < lsl - 1e-9;
    return \`<circle cx="\${mapX(i)}" cy="\${mapY(v)}" r="\${act?5.5:(oot?4.2:3.1)}" fill="\${act?"#0f172a":(oot?"#dc2626":"#2563eb")}" stroke="#fff" stroke-width="1.5" style="cursor:pointer" data-t="\${i}"/>\`;
  }).join("");
  const curOot = trials[trialIdx] > usl + 1e-9 || trials[trialIdx] < lsl - 1e-9;
  host.innerHTML = \`<div class="spc-banner \${it.status==="NG"?"is-ng":""}">
      <div><div style="font-size:14px;font-weight:800;">#\${it.index} \${esc(it.name)}</div>
        <div style="font-size:11.5px;color:var(--text2);">标准 \${fmt(it.nom)} · 公差 \${it.low>=0?"+":""}\${it.low}/+\${Math.abs(it.up)} \${u} · 极差 \${fmt(it.range)} \${u}（占公差 \${it.tolUsagePct??"—"}%）\${it.outOfTolCount ? " · ⚠️ " + it.outOfTolCount + " 次超公差(红点)" : ""}</div></div>
      <div style="text-align:right;"><small style="display:block;font-size:11px;color:var(--muted);">第 \${trialIdx+1} / \${trials.length} 次实测</small><strong class="mono" style="font-size:18px;color:\${curOot?"var(--ng)":"var(--blue)"}">\${fmt(trials[trialIdx])} \${u}</strong></div></div>
    <div class="spc-svg-wrap"><svg class="spc-svg" viewBox="0 0 \${W} \${H}">\${tolBand}<polyline fill="none" stroke="#2563eb" stroke-width="2" points="\${pts}"/>\${dots}
      <g transform="translate(\${tipX},16)"><rect x="-44" y="-13" width="88" height="20" rx="6" fill="#0f172a"/><text y="1" text-anchor="middle" fill="#fff" font-size="10.5" font-weight="700" font-family="Consolas,monospace">#\${trialIdx+1}: \${trials[trialIdx].toFixed(4)}</text></g>\${xTicks}</svg></div>
    <div class="scrubber"><button type="button" id="sc-prev" \${trialIdx<=0?"disabled":""}>−</button><input type="range" id="sc-rng" min="0" max="\${trials.length-1}" value="\${trialIdx}"/><button type="button" id="sc-next" \${trialIdx>=trials.length-1?"disabled":""}>+</button></div>
    <div class="spc-stats">
      <div class="st-tile"><span>\${trials.length}次均值</span><strong class="mono">\${fmt(it.mean)}</strong></div>
      <div class="st-tile"><span>最大值</span><strong class="mono">\${fmt(it.max)}</strong></div>
      <div class="st-tile"><span>最小值</span><strong class="mono">\${fmt(it.min)}</strong></div>
      <div class="st-tile"><span>\${trials.length}次极差</span><strong class="mono" style="color:var(--blue)">\${fmt(it.range)}</strong></div>
      <div class="st-tile"><span>估算 6σ</span><strong class="mono">\${fmt(it.sigma6)}</strong></div>
      <div class="st-tile"><span>公差占比</span><strong class="mono" style="color:\${(it.tolUsagePct||0)<=30?"var(--ok)":"var(--warn)"}">\${it.tolUsagePct??"—"}%</strong></div>
    </div>\`;
  host.querySelectorAll("circle[data-t]").forEach(c => c.addEventListener("click", () => { trialIdx = Number(c.dataset.t); renderSpc(); highlightRawRow(); }));
  $("#sc-prev")?.addEventListener("click", () => { if (trialIdx > 0) { trialIdx--; renderSpc(); highlightRawRow(); } });
  $("#sc-next")?.addEventListener("click", () => { if (trialIdx < trials.length - 1) { trialIdx++; renderSpc(); highlightRawRow(); } });
  $("#sc-rng")?.addEventListener("input", e => { trialIdx = Number(e.target.value); renderSpc(); highlightRawRow(); });
}
function renderRawTable() {
  const host = $("#raw-tbl-host");
  if (!D.maxTrials || D.maxTrials < 2) { host.innerHTML = ""; return; }
  let th = "<tr><th>轮次</th>" + D.items.map(it => \`<th>#\${it.index} \${esc(it.name)}</th>\`).join("") + "</tr>";
  let tb = "";
  for (let r = 0; r < D.maxTrials; r++) {
    tb += \`<tr data-tr="\${r}" class="\${r===trialIdx?"active-trial":""}"><td>#\${r+1}</td>\` + D.items.map(it => \`<td class="mono">\${it.trials[r]!=null?it.trials[r].toFixed(4):"—"}</td>\`).join("") + "</tr>";
  }
  host.innerHTML = \`<details class="raw-block"><summary>展开核对完整原始实测数据表（\${D.items.length} 项 × \${D.maxTrials} 次）</summary><div class="tbl-scroll"><table class="dtbl"><thead>\${th}</thead><tbody>\${tb}</tbody></table></div></details>\`;
}
function highlightRawRow() { document.querySelectorAll("#raw-tbl-host tr[data-tr]").forEach(tr => tr.classList.toggle("active-trial", Number(tr.dataset.tr) === trialIdx)); }
function renderModel(key) {
  const m = D.models[key] || Object.values(D.models)[0]; if (!m) return;
  $("#model-body").innerHTML = \`<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;"><strong style="font-size:15.5px;">\${esc(m.title)}</strong><span class="badge badge-blue">\${esc(m.badge)}</span></div><p style="margin:6px 0 0;font-size:13px;color:var(--text2);">\${esc(m.summary)}</p><div class="spec-grid">\${m.specs.map(([k,v]) => \`<div class="spec-c"><span>\${esc(k)}</span><strong>\${esc(v)}</strong></div>\`).join("")}</div>\`;
}
function selectItem(idx) { activeIdx = Math.max(0, Math.min(D.items.length - 1, idx)); renderDualStages(); renderDetailAndList(); renderSpc(); }

$("#rp-view-seg")?.addEventListener("click", e => {
  const b = e.target.closest("button[data-v]"); if (!b) return;
  $("#rp-view-seg").querySelectorAll("button").forEach(x => x.classList.toggle("active", x === b));
  const w = $("#rp-dual"); w.classList.remove("view-left", "view-right");
  if (b.dataset.v === "left") w.classList.add("view-left");
  if (b.dataset.v === "right") w.classList.add("view-right");
  requestAnimationFrame(drawBridge);
});
$("#rp-bridge-toggle")?.addEventListener("click", e => { showBridge = !showBridge; e.target.textContent = showBridge ? "➰ 跨屏连线：开" : "➰ 跨屏连线：关"; drawBridge(); });
$("#rp-filter")?.addEventListener("click", e => { const b = e.target.closest("button[data-f]"); if (!b) return; filterMode = b.dataset.f; $("#rp-filter").querySelectorAll("button").forEach(x => x.classList.toggle("active", x === b)); renderDetailAndList(); });
$("#spc-scale-seg")?.addEventListener("click", e => { const b = e.target.closest("button[data-scale]"); if (!b) return; spcScale = b.dataset.scale; $("#spc-scale-seg").querySelectorAll("button").forEach(x => x.classList.toggle("active", x === b)); renderSpc(); });
$("#model-seg")?.addEventListener("click", e => { const b = e.target.closest("button[data-model]"); if (!b) return; $("#model-seg").querySelectorAll("button").forEach(x => x.classList.toggle("active", x === b)); renderModel(b.dataset.model); });
document.querySelectorAll(".rp-zoom-btn").forEach(b => b.addEventListener("click", () => {
  const meta = b.dataset.lb === "left" ? D.left : D.right; if (!meta.src) return;
  $("#lb-img").src = meta.src; $("#lb-cap").textContent = meta.name || ""; $("#lb").classList.add("on");
}));
$("#lb-close").addEventListener("click", () => $("#lb").classList.remove("on"));
$("#lb").addEventListener("click", e => { if (e.target.id === "lb") $("#lb").classList.remove("on"); });
document.querySelectorAll('.nav-links a[href^="#"], .mobile-nav a[href^="#"]').forEach(a => {
  a.addEventListener("click", e => {
    e.preventDefault();
    const href = a.getAttribute("href") || "";
    const target = document.getElementById(href.slice(1));
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    document.querySelectorAll('.nav-links a, .mobile-nav a').forEach(x => x.classList.toggle("active", x.getAttribute("href") === href));
  });
});
window.addEventListener("resize", () => { renderSpc(); drawBridge(); });
renderDualStages(); renderDetailAndList(); renderSpc(); renderRawTable(); renderModel(D.model);
</script>
</body>
</html>`;
  }

  async function exportHtmlReport(openAfter = false) {
    if (!cs.items.length && !cs.right.src && !cs.left.src) {
      toast("请先收集软件截图或数据表格（也可点「⚡ 双屏样例」体验）");
      return;
    }
    const [l, r] = await Promise.all([toDataUrl(cs.left.src), toDataUrl(cs.right.src)]);
    const html = buildStandaloneReportHtml(l, r);
    const fileName = `${cs.meta.customer || cs.title || "JONVIS"}-${cs.meta.sample || "交互式检测报告"}.html`;
    if (bridge) {
      const res = await bridgeRequest({ type: "exportHtml", html, fileName, openAfter }, 30000);
      if (res && res.ok) toast((openAfter ? "已导出并用浏览器打开：" : "已导出离线 H5 报告：") + res.path);
      else if (res && !res.cancelled) toast("导出失败：" + (res.message || "未知错误"));
      return;
    }
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = fileName; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    toast("已下载离线 H5 报告：" + fileName);
  }

  function schedulePreviewRefresh() {
    if (cs.subTab !== "preview") return;
    clearTimeout(previewTimer);
    previewTimer = setTimeout(async () => {
      const [l, r] = await Promise.all([toDataUrl(cs.left.src), toDataUrl(cs.right.src)]);
      $("previewFrame").srcdoc = buildStandaloneReportHtml(l, r);
    }, 160);
  }

  /* ========================================================================
     6. 画布渲染、标注绘制与交互事件
     ======================================================================== */
  function updateOnion() {
    const onion = $("onionImg");
    if (!cs.left.w || !cs.right.w || !cs.right.src || cs.onionOpacity <= 0) {
      onion.classList.remove("on"); return;
    }
    if (onion.getAttribute("src") !== cs.right.src) onion.src = cs.right.src;
    onion.classList.add("on");
    onion.style.opacity = String(cs.onionOpacity / 100);
    onion.style.width = cs.right.w + "px";
    onion.style.height = cs.right.h + "px";
    const flip = cs.right.flipX ? -1 : 1;
    if (cs.align && !!cs.align.flipX === !!cs.right.flipX) {
      const { a, b, cLx, cLy, cRx, cRy, scaleRtoL, rotDeg } = cs.align;
      onion.style.left = (cs.left.w / 2 + cLx - (a * cRx - b * cRy)) + "px";
      onion.style.top = (cs.left.h / 2 + cLy - (b * cRx + a * cRy)) + "px";
      onion.style.transform = `translate(-50%, -50%) scale(${scaleRtoL}) rotate(${rotDeg}deg) scaleX(${flip})`;
    } else {
      const fitS = Math.min(cs.left.w / cs.right.w, cs.left.h / cs.right.h);
      onion.style.left = (cs.left.w / 2) + "px";
      onion.style.top = (cs.left.h / 2) + "px";
      onion.style.transform = `translate(-50%, -50%) scale(${fitS}) rotate(${cs.right.rot || 0}deg) scaleX(${flip})`;
    }
  }

  function updateTransforms() {
    ["left", "right"].forEach(side => {
      const p = cs[side];
      const layer = $(side === "left" ? "leftLayer" : "rightLayer");
      const zp = $(side === "left" ? "leftZoomVal" : "rightZoomVal");
      if (layer && p.w) {
        layer.style.transform = `translate(-50%, -50%) translate(${p.tx.toFixed(2)}px, ${p.ty.toFixed(2)}px) scale(${p.scale.toFixed(5)}) rotate(${p.rot || 0}deg) scaleX(${p.flipX ? -1 : 1})`;
      }
      if (zp) zp.textContent = Math.round((p.scale || 1) * 100) + "%";
    });
    updateOnion();
    renderPanePins("left");
    renderPanePins("right");
    drawBridges();
  }

  function renderPanePins(side) {
    const svg = $(side === "left" ? "leftPins" : "rightPins");
    const p = cs[side];
    if (!svg || !p.w || !p.h) { if (svg) svg.innerHTML = ""; return; }
    svg.setAttribute("viewBox", `0 0 ${p.w} ${p.h}`);
    const invS = 1 / Math.max(0.08, p.scale || 1), flip = p.flipX ? -1 : 1, rot = p.rot || 0;
    let html = "";
    cs.items.forEach(it => {
      const pin = side === "left" ? it.leftPin : it.rightPin;
      if (!pin) return;
      const isAct = it.id === cs.activeId, isHov = it.id === cs.hoverId;
      const st = STATUS_META[it.status] || STATUS_META.PENDING;
      const col = isAct ? "#cc5a35" : (isHov ? "#2563eb" : st.color);
      let px, py, lineHtml = "";
      if (pin.type === "line") {
        const x1 = pin.u1 * p.w, y1 = pin.v1 * p.h, x2 = pin.u2 * p.w, y2 = pin.v2 * p.h;
        px = (x1 + x2) / 2; py = (y1 + y2) / 2;
        const sw = (isAct ? 3.2 : 2.2) * invS, er = 4.2 * invS;
        lineHtml = `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#fff" stroke-width="${sw + 2 * invS}" stroke-linecap="round" opacity=".85"/>
          <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="${sw}" stroke-linecap="round"/>
          <circle cx="${x1}" cy="${y1}" r="${er}" fill="${col}" stroke="#fff" stroke-width="${1.5 * invS}"/>
          <circle cx="${x2}" cy="${y2}" r="${er}" fill="${col}" stroke="#fff" stroke-width="${1.5 * invS}"/>`;
      } else { px = pin.u * p.w; py = pin.v * p.h; }
      const r = isAct ? 13 : (isHov ? 12 : 10.5);
      html += `<g class="pin-node" data-side="${side}" data-id="${it.id}">${lineHtml}
        <g transform="translate(${px.toFixed(2)},${py.toFixed(2)}) scale(${flip},1) rotate(${-rot}) scale(${invS.toFixed(5)})">
          <circle r="${r + 7}" fill="${col}" opacity="${isAct || isHov ? 0.35 : 0.14}"/>
          <circle r="${r}" fill="${col}" stroke="#fff" stroke-width="2.2"/>
          <text y="4" text-anchor="middle" fill="#fff" font-size="${isAct ? 11.5 : 10.5}" font-weight="800" font-family="Consolas,monospace">${it.index}</text>
        </g></g>`;
    });

    if (side === "right" && cs.ghostPin && cs.ghostPin.itemId) {
      const gx = cs.ghostPin.u * p.w, gy = cs.ghostPin.v * p.h;
      const gi = cs.items.find(x => x.id === cs.ghostPin.itemId);
      if (gi) {
        html += `<g class="ghost-pin" id="ghostPin" data-id="${gi.id}">
          <g transform="translate(${gx.toFixed(2)},${gy.toFixed(2)}) scale(${flip},1) rotate(${-rot}) scale(${invS.toFixed(5)})">
            <circle class="ghost-ring" r="22" fill="rgba(204,90,53,.18)" stroke="#cc5a35" stroke-width="2" stroke-dasharray="5 3"/>
            <line x1="-14" y1="0" x2="14" y2="0" stroke="#cc5a35" stroke-width="1.6"/>
            <line x1="0" y1="-14" x2="0" y2="14" stroke="#cc5a35" stroke-width="1.6"/>
            <rect x="-46" y="-36" width="92" height="19" rx="6" fill="#1d1b18" opacity=".92"/>
            <text y="-23" text-anchor="middle" fill="#fff" font-size="10" font-weight="700">点此确认 #${gi.index}</text>
          </g></g>`;
      }
    }
    if (dragState && dragState.kind === "drawLine" && dragState.side === side) {
      html += `<line x1="${dragState.u1 * p.w}" y1="${dragState.v1 * p.h}" x2="${dragState.u2 * p.w}" y2="${dragState.v2 * p.h}" stroke="#cc5a35" stroke-width="${2.8 * invS}" stroke-dasharray="${6 * invS} ${4 * invS}"/>`;
    }
    svg.innerHTML = html;
  }

  function drawBridges() {
    const svg = $("bridgeSvg"), stage = $("compareStage");
    if (!cs.showBridge || !cs.left.w || !cs.right.w) { svg.innerHTML = ""; return; }
    const stR = stage.getBoundingClientRect();
    const lR = $("leftViewport").getBoundingClientRect(), rR = $("rightViewport").getBoundingClientRect();
    const list = cs.bridgeAll
      ? cs.items.filter(it => it.leftPin && it.rightPin)
      : cs.items.filter(it => it.leftPin && it.rightPin && (it.id === cs.hoverId || it.id === cs.activeId));
    let html = "";
    for (const it of list) {
      const lu = it.leftPin.type === "line" ? (it.leftPin.u1 + it.leftPin.u2) / 2 : it.leftPin.u;
      const lv = it.leftPin.type === "line" ? (it.leftPin.v1 + it.leftPin.v2) / 2 : it.leftPin.v;
      const ru = it.rightPin.type === "line" ? (it.rightPin.u1 + it.rightPin.u2) / 2 : it.rightPin.u;
      const rv = it.rightPin.type === "line" ? (it.rightPin.v1 + it.rightPin.v2) / 2 : it.rightPin.v;
      const lp = imgToViewport("left", lu, lv), rp = imgToViewport("right", ru, rv);
      if (!lp || !rp || lp.x < 0 || lp.x > lR.width || lp.y < 0 || lp.y > lR.height || rp.x < 0 || rp.x > rR.width || rp.y < 0 || rp.y > rR.height) continue;
      const x1 = lR.left - stR.left + lp.x, y1 = lR.top - stR.top + lp.y;
      const x2 = rR.left - stR.left + rp.x, y2 = rR.top - stR.top + rp.y;
      const foc = (it.id === cs.activeId || it.id === cs.hoverId);
      const col = foc ? "#cc5a35" : "#4f7a5c";
      const dx = Math.max(70, Math.abs(x2 - x1) * 0.34);
      const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + dx).toFixed(1)} ${y1.toFixed(1)}, ${(x2 - dx).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
      html += `<path d="${d}" fill="none" stroke="rgba(255,255,255,.78)" stroke-width="${foc ? 5 : 3}" opacity="${foc ? 0.8 : 0.45}"/>
        <path d="${d}" fill="none" stroke="${col}" stroke-width="${foc ? 2.4 : 1.5}" stroke-dasharray="${foc ? "7 4" : "4 4"}"/>
        <circle cx="${x1.toFixed(1)}" cy="${y1.toFixed(1)}" r="${foc ? 4.5 : 3}" fill="${col}"/><circle cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="${foc ? 4.5 : 3}" fill="${col}"/>`;
    }
    svg.innerHTML = html;
  }

  function renderSlotsAndMedia() {
    const shotOk = !!(cs.right.src && cs.right.w);
    const bpOk = !!(cs.left.src && cs.left.w);
    const tblOk = cs.items.length > 0;

    $("slotShot").classList.toggle("done", shotOk);
    $("thumbShot").innerHTML = shotOk ? `<img src="${esc(cs.right.src)}" alt="软件截图"/>` : `<span>① 软件截图</span>`;
    $("shotTag").className = "stag " + (shotOk ? "ok" : "req");
    $("shotTag").textContent = shotOk ? `已存 ${Math.max(1, cs.shots.length)} 张` : "必填";
    $("shotSub").textContent = shotOk ? `${cs.right.name} (${cs.right.w}×${cs.right.h})` : "拖图 / 截屏存入素材库 / Ctrl+V 粘贴";
    $("btnShotClear").style.display = shotOk ? "inline-flex" : "none";

    // 截图素材库缩略图条（连截多张可随时点击切换主图）
    const tray = $("shotTray");
    if (tray) {
      tray.classList.toggle("on", cs.shots.length > 0);
      tray.innerHTML = "";
      cs.shots.forEach((s, idx) => {
        const chip = document.createElement("div");
        chip.className = "shot-chip" + (s.id === cs.activeShotId || s.src === cs.right.src ? " active" : "");
        chip.title = `${s.name}（点击切换为当前对照截图）`;
        chip.innerHTML = `<img src="${esc(s.src)}" alt=""/><span class="sc-idx">#${idx + 1}</span><button type="button" class="sc-del" title="从素材库移除">×</button>`;
        chip.addEventListener("click", e => {
          if (e.target.closest(".sc-del")) {
            e.stopPropagation();
            cs.shots = cs.shots.filter(x => x.id !== s.id);
            if (cs.right.src === s.src) {
              const fallback = cs.shots[cs.shots.length - 1];
              if (fallback) { cs.activeShotId = fallback.id; loadImageToPane("right", fallback.src, fallback.name); }
              else clearShot();
            } else { renderAll(); scheduleAutoSave(); }
            return;
          }
          cs.activeShotId = s.id;
          loadImageToPane("right", s.src, s.name);
        });
        tray.appendChild(chip);
      });
    }

    $("slotBp").classList.toggle("done", bpOk);
    $("thumbBp").innerHTML = bpOk ? `<img src="${esc(cs.left.src)}" alt="客户图纸"/>` : `<span>② 客户图纸<br/>(可为空)</span>`;
    $("bpTag").className = "stag " + (bpOk ? "ok" : "opt");
    $("bpTag").textContent = bpOk ? "已收集" : "可为空";
    $("bpSub").textContent = bpOk ? `${cs.left.name}${cs.left.pdfPages > 1 ? ` · 共 ${cs.left.pdfPages} 页` : ""}` : "留空则单屏标点；拖入 PDF/图开启双屏对照";
    $("btnBpClear").style.display = bpOk ? "inline-flex" : "none";

    $("slotTable").classList.toggle("done", tblOk);
    $("tableTag").className = "stag " + (tblOk ? "ok" : "req");
    $("tableTag").textContent = tblOk ? "已收集" : "必填";
    $("tableSub").textContent = tblOk
      ? `${cs.tableFileName || "实测表"} · ${cs.items.length} 项${cs.maxTrials >= 2 ? ` × ${cs.maxTrials} 次` : ""}`
      : "待导入实测表格";

    // 画布显隐（自动单屏/双屏适配）
    const mainEl = document.querySelector(".main");
    mainEl.classList.toggle("single-mode", !bpOk);
    $("compareStage").classList.toggle("no-blueprint", !bpOk);

    if (bpOk) {
      $("leftImg").src = cs.left.src;
      $("leftLayer").style.width = cs.left.w + "px"; $("leftLayer").style.height = cs.left.h + "px";
      $("leftLayer").style.display = "block"; $("leftEmpty").style.display = "none";
    } else {
      $("leftLayer").style.display = "none"; $("leftEmpty").style.display = "flex";
    }
    if (shotOk) {
      $("rightImg").src = cs.right.src;
      $("rightLayer").style.width = cs.right.w + "px"; $("rightLayer").style.height = cs.right.h + "px";
      $("rightLayer").style.display = "block"; $("rightEmpty").style.display = "none";
    } else {
      $("rightLayer").style.display = "none"; $("rightEmpty").style.display = "flex";
    }
    $("leftTitle").textContent = cs.left.name || "未载入图纸";
    $("rightTitle").textContent = cs.right.name || "待收集测量软件截图";
    $("pdfPager").style.display = cs.left.pdfPages > 1 ? "inline-flex" : "none";
    $("pdfPageTxt").textContent = `${(cs.left.pdfPage || 0) + 1}/${cs.left.pdfPages}`;
  }

  function renderItemList() {
    const host = $("itemList");
    const hasBp = !!(cs.left.src && cs.left.w);
    const paired = cs.items.filter(x => x.leftPin && x.rightPin).length;
    const pinnedR = cs.items.filter(x => x.rightPin).length;
    $("itemCount").textContent = hasBp ? `${cs.items.length} 项 · 双屏配对 ${paired}` : `${cs.items.length} 项 · 已标点 ${pinnedR}`;

    const al = $("smartAlert");
    if (cs.smartZeroIds.length) {
      al.classList.add("show");
      $("smartAlertMsg").textContent = `检测到 ${cs.smartZeroIds.length} 项标准值为 0（疑似假 NG）`;
    } else al.classList.remove("show");

    if (!cs.items.length) {
      host.innerHTML = `<div style="padding:12px 6px;text-align:center;color:var(--ink-3);font-size:11.5px;line-height:1.6;">暂无检测项 · 拖入或粘贴 <b>数据表格</b>，或点 <b>＋ 新增项</b></div>`;
      return;
    }
    host.innerHTML = "";
    cs.items.forEach((it, idx) => {
      it.index = idx + 1;
      const div = document.createElement("div");
      div.className = "it-row" + (it.id === cs.activeId ? " active" : "");
      div.dataset.id = it.id;
      const stOpts = Object.entries(STATUS_META).map(([k, v]) => `<option value="${k}"${it.status === k ? " selected" : ""}>${v.label}</option>`).join("");
      const u = it.unit || "mm";
      div.innerHTML = `
        <div class="it-top">
          <span class="it-num">${it.index}</span>
          <input class="it-name" value="${esc(it.name)}"/>
          <span style="display:inline-flex;gap:3px;flex:none;">
            ${hasBp ? `<span class="bp-pill${it.leftPin ? " ok" : ""}">L${it.leftPin ? "✓" : "○"}</span>` : ""}
            <span class="bp-pill${it.rightPin ? " ok" : ""}">${hasBp ? "R" : "标"}${it.rightPin ? "✓" : "○"}</span>
          </span>
        </div>
        <div class="it-bot">
          <span class="it-nums">标 ${fmtNum(it.nom, 3)} · 测 ${fmtNum(it.actual, 3)} ${u}${it.trials?.length >= 2 ? ` · R ${fmtNum(it.range, 4)}` : ""}${it.outOfTolCount ? ` · ⚠️${it.outOfTolCount}超` : ""}</span>
          <div style="display:flex;align-items:center;gap:4px;">
            <select class="st-sel st-${it.status}">${stOpts}</select>
            <button type="button" class="mini-btn it-del" title="删除">×</button>
          </div>
        </div>
        <div class="it-edit">
          <div><label>标准值</label><input data-f="nom" value="${it.nom ?? ""}"/></div>
          <div><label>上公差</label><input data-f="up" value="${it.up ?? ""}"/></div>
          <div><label>下公差</label><input data-f="low" value="${it.low ?? ""}"/></div>
          <div><label>实测值</label><input data-f="actual" value="${it.actual ?? ""}"/></div>
        </div>`;

      div.addEventListener("click", e => {
        if (e.target.closest("input,select,button")) return;
        cs.activeId = it.id;
        if (it.leftPin) focusPin("left", it.leftPin);
        if (it.rightPin) focusPin("right", it.rightPin);
        if (hasBp && it.leftPin && !it.rightPin && cs.align) {
          const pred = predictRightUV(it.leftPin);
          cs.ghostPin = pred ? { itemId: it.id, u: pred.u, v: pred.v } : null;
        } else cs.ghostPin = null;
        renderItemList(); renderControls(); updateTransforms();
      });
      div.querySelector(".it-name").addEventListener("input", e => {
        it.name = e.target.value; it.unit = detectUnit(it.name); schedulePreviewRefresh(); scheduleAutoSave();
      });
      div.querySelector(".st-sel").addEventListener("change", e => {
        it.status = e.target.value; e.target.className = "st-sel st-" + it.status; updateTransforms(); schedulePreviewRefresh(); scheduleAutoSave();
      });
      div.querySelector(".it-del").addEventListener("click", e => {
        e.stopPropagation();
        cs.items = cs.items.filter(x => x.id !== it.id);
        if (cs.activeId === it.id) cs.activeId = cs.items[0]?.id || null;
        renderAll(); scheduleAutoSave();
      });
      div.querySelectorAll(".it-edit input").forEach(inp => inp.addEventListener("change", () => {
        const v = toNum(inp.value);
        if (v !== null) {
          it[inp.dataset.f] = round(v, 4);
          if (inp.dataset.f === "actual" && (!it.trials || it.trials.length <= 1)) it.trials = [it.actual];
          recalcItem(it); renderItemList(); updateTransforms(); schedulePreviewRefresh(); scheduleAutoSave();
        }
      }));
      host.appendChild(div);
    });
  }

  function renderControls() {
    const hasBp = !!(cs.left.src && cs.left.w);
    $("btnSync").classList.toggle("on", cs.syncView);
    $("btnBridge").classList.toggle("on", cs.showBridge);
    $("btnBridgeAll").classList.toggle("on", cs.bridgeAll);
    $("btnPinMode").classList.toggle("primary-on", cs.pinMode);
    $("btnPinMode").textContent = cs.pinMode ? "✓ 退出标点模式" : (hasBp ? "＋ 双屏绑定标注" : "＋ 实景连点标点");
    $("btnFlipX").classList.toggle("on", cs.right.flipX);

    const paired = cs.items.filter(x => x.leftPin && x.rightPin).length;
    const alBtn = $("btnAutoAlign");
    alBtn.classList.toggle("ok-on", !!cs.align);
    alBtn.textContent = cs.align ? `🧲 已对齐 (${cs.align.rotDeg}°)` : `🧲 两点自动对齐 (${paired}/2)`;

    $("rotSlider").value = String(cs.right.rot || 0);
    $("rotVal").textContent = (cs.right.rot || 0) + "°";
    $("onionSlider").value = String(cs.onionOpacity || 0);
    $("onionVal").textContent = (cs.onionOpacity || 0) + "%";

    $("leftViewport").classList.toggle("pin-mode", cs.pinMode);
    $("rightViewport").classList.toggle("pin-mode", cs.pinMode);
    $("paneLeft").classList.toggle("awaiting-pin", hasBp && cs.pinMode && cs.pinTargetSide === "left");
    $("paneRight").classList.toggle("awaiting-pin", cs.pinMode && (!hasBp || cs.pinTargetSide === "right"));

    const act = cs.items.find(x => x.id === cs.activeId);
    if (cs.pinMode) {
      if (!hasBp) {
        $("guideText").innerHTML = `<strong>🎯 单屏标点中：请在测量实景图上点击特征 #${act ? act.index : cs.items.length + 1}「${esc(act ? act.name : "新特征")}」位置</strong>`;
      } else {
        const s = cs.pinTargetSide === "left"
          ? `步骤 1/2：点击左侧【客户图纸】标定 #${act ? act.index : cs.items.length + 1}`
          : `步骤 2/2：点击右侧【测量截图】标定 #${act ? act.index : ""}${cs.ghostPin ? "（可直接点虚线预测点）" : ""}`;
        $("guideText").innerHTML = `<strong>🎯 双屏绑定中 · ${esc(s)}</strong>`;
      }
    } else {
      $("guideText").innerHTML = hasBp
        ? `滚轮缩放 · 拖拽平移（${cs.syncView ? "<b>双屏已联动</b>" : "独立视角"}）· 点「<b>＋ 双屏绑定标注</b>」开始左右连点`
        : `当前为<b>无图纸单屏模式</b>（客户图纸可为空）· 滚轮缩放拖拽 · 点「<b>＋ 实景连点标点</b>」快速标注，或直接导出离线 H5`;
    }

    $("compareStage").classList.toggle("hidden", cs.subTab !== "stage");
    $("previewStage").classList.toggle("on", cs.subTab === "preview");
    document.querySelectorAll("#subTabs button").forEach(b => b.classList.toggle("on", b.dataset.tab === cs.subTab));
    document.querySelectorAll("#toolSeg button").forEach(b => b.classList.toggle("on", b.dataset.tool === cs.pinTool));
    document.querySelectorAll("#previewDevices button").forEach(b => b.classList.toggle("on", b.dataset.dev === cs.previewDevice));
    const sh = $("previewShell");
    sh.classList.remove("mode-landscape", "mode-desktop");
    if (cs.previewDevice === "landscape") sh.classList.add("mode-landscape");
    if (cs.previewDevice === "desktop") sh.classList.add("mode-desktop");
  }

  function renderMeta() {
    if (document.activeElement !== $("docTitleInput")) $("docTitleInput").value = cs.title || "未命名检测报告";
    [["mCustomer", "customer"], ["mSample", "sample"], ["mModel", "model"], ["mEngineer", "engineer"], ["mCycle", "cycle"], ["mFixture", "fixture"]]
      .forEach(([id, k]) => { const el = $(id); if (el && document.activeElement !== el) el.value = cs.meta[k] || ""; });
  }

  function renderAll() {
    renderMeta();
    renderSlotsAndMedia();
    renderItemList();
    renderControls();
    updateTransforms();
    pushCollectorSync();
    schedulePreviewRefresh();
  }

  /* ---- 视口缩放/平移/标点事件 ---- */
  function zoomPaneAt(side, factor, vx, vy) {
    const p = cs[side], vp = $(side === "left" ? "leftViewport" : "rightViewport");
    if (!p.w) return;
    const oldS = p.scale, newS = clamp(oldS * factor, 0.08, 12), ratio = newS / oldS;
    if (Math.abs(ratio - 1) < 1e-5) return;
    const x2 = (vx - vp.clientWidth / 2 - p.tx) / oldS, y2 = (vy - vp.clientHeight / 2 - p.ty) / oldS;
    p.scale = newS; p.tx = vx - vp.clientWidth / 2 - x2 * newS; p.ty = vy - vp.clientHeight / 2 - y2 * newS;

    if (cs.syncView && cs.left.w && cs.right.w) {
      const oSide = side === "left" ? "right" : "left", op = cs[oSide], ovp = $(oSide === "left" ? "leftViewport" : "rightViewport");
      const oOld = op.scale, oNew = clamp(oOld * ratio, 0.08, 12);
      let fx = ovp.clientWidth / 2, fy = ovp.clientHeight / 2;
      if (cs.align && side === "left") {
        const uv = viewportToImgUV("left", vx, vy);
        const pt = uv && predictRightUV({ type: "point", u: uv.u, v: uv.v });
        const vpt = pt && imgToViewport("right", pt.u, pt.v);
        if (vpt) { fx = vpt.x; fy = vpt.y; }
      }
      const ox2 = (fx - ovp.clientWidth / 2 - op.tx) / oOld, oy2 = (fy - ovp.clientHeight / 2 - op.ty) / oOld;
      op.scale = oNew; op.tx = fx - ovp.clientWidth / 2 - ox2 * oNew; op.ty = fy - ovp.clientHeight / 2 - oy2 * oNew;
    }
    updateTransforms();
  }

  function applyPan(side, dx, dy) {
    cs[side].tx += dx; cs[side].ty += dy;
    if (cs.syncView && cs.left.w && cs.right.w) {
      const oSide = side === "left" ? "right" : "left", op = cs[oSide], p = cs[side];
      const base = cs.align ? (side === "left" ? cs.align.scaleLtoR : cs.align.scaleRtoL) : (side === "left" ? op.w / p.w : p.w / op.w);
      const ratio = clamp((base * op.scale) / Math.max(1e-5, p.scale), 0.15, 6);
      op.tx += dx * ratio; op.ty += dy * ratio;
    }
    updateTransforms();
  }

  function placePin(side, pinObj) {
    let it = cs.items.find(x => x.id === cs.activeId);
    if (!it) {
      it = buildMeasuredItem({ index: cs.items.length + 1, name: `检测项 ${cs.items.length + 1}`, nom: 0, up: 0.05, low: -0.05, actual: null, trials: [] });
      cs.items.push(it); cs.activeId = it.id;
    }
    const hasBp = !!(cs.left.src && cs.left.w);
    if (side === "left") {
      it.leftPin = pinObj;
      const pred = predictRightUV(pinObj);
      cs.ghostPin = pred ? { itemId: it.id, u: pred.u, v: pred.v } : null;
      cs.pinTargetSide = "right";
      toast(`已标左图 #${it.index} → 请点击右图同一特征${pred ? "（已预测落点）" : ""}`);
    } else {
      it.rightPin = pinObj;
      cs.ghostPin = null;
      const next = hasBp ? cs.items.find(x => !x.leftPin || !x.rightPin) : cs.items.find(x => !x.rightPin);
      if (next) {
        cs.activeId = next.id;
        cs.pinTargetSide = hasBp ? (next.leftPin ? "right" : "left") : "right";
      } else {
        cs.pinTargetSide = hasBp ? "left" : "right";
      }
      toast(`已标定 #${it.index}「${it.name}」`);
    }
    renderAll(); scheduleAutoSave();
  }

  function bindViewport(side) {
    const vp = $(side === "left" ? "leftViewport" : "rightViewport");
    vp.addEventListener("wheel", e => {
      e.preventDefault();
      const r = vp.getBoundingClientRect();
      zoomPaneAt(side, e.deltaY < 0 ? 1.14 : 1 / 1.14, e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });

    vp.addEventListener("pointerdown", e => {
      if (e.button === 2) return;
      const r = vp.getBoundingClientRect(), vx = e.clientX - r.left, vy = e.clientY - r.top;
      if (side === "right" && e.target.closest("#ghostPin") && cs.ghostPin) {
        e.stopPropagation();
        cs.activeId = cs.ghostPin.itemId;
        placePin("right", { type: "point", u: cs.ghostPin.u, v: cs.ghostPin.v });
        return;
      }
      const pinEl = e.target.closest(".pin-node");
      if (pinEl && e.button === 0 && !e.altKey) {
        e.stopPropagation();
        const id = pinEl.dataset.id; cs.activeId = id;
        const it = cs.items.find(x => x.id === id);
        renderItemList(); updateTransforms();
        const uv = viewportToImgUV(side, vx, vy);
        if (it && uv) {
          dragState = { kind: "movePin", side, id, sx: e.clientX, sy: e.clientY, orig: JSON.parse(JSON.stringify(side === "left" ? it.leftPin : it.rightPin)), su: uv.u, sv: uv.v, moved: false };
          vp.setPointerCapture(e.pointerId);
        }
        return;
      }
      if (e.button === 1 || !cs.pinMode || !cs[side].w) {
        dragState = { kind: "pan", side, lx: e.clientX, ly: e.clientY };
        vp.classList.add("panning"); vp.setPointerCapture(e.pointerId); return;
      }
      const uv = viewportToImgUV(side, vx, vy);
      if (!uv) return;
      if (cs.pinTool === "line") {
        dragState = { kind: "drawLine", side, u1: uv.u, v1: uv.v, u2: uv.u, v2: uv.v };
        vp.setPointerCapture(e.pointerId);
      } else placePin(side, { type: "point", u: uv.u, v: uv.v });
    });

    vp.addEventListener("pointermove", e => {
      const pinEl = e.target.closest(".pin-node"), nh = pinEl ? pinEl.dataset.id : null;
      if (!dragState && nh !== cs.hoverId) { cs.hoverId = nh; renderPanePins("left"); renderPanePins("right"); drawBridges(); }
      if (!dragState || dragState.side !== side) return;
      const r = vp.getBoundingClientRect(), vx = e.clientX - r.left, vy = e.clientY - r.top;
      if (dragState.kind === "pan") {
        applyPan(side, e.clientX - dragState.lx, e.clientY - dragState.ly);
        dragState.lx = e.clientX; dragState.ly = e.clientY;
      } else if (dragState.kind === "movePin") {
        if (Math.hypot(e.clientX - dragState.sx, e.clientY - dragState.sy) < 3) return;
        dragState.moved = true;
        const uv = viewportToImgUV(side, vx, vy), it = cs.items.find(x => x.id === dragState.id);
        if (!uv || !it) return;
        const du = uv.u - dragState.su, dv = uv.v - dragState.sv, o = dragState.orig;
        const upd = o.type === "line"
          ? { type: "line", u1: clamp(o.u1 + du, 0, 1), v1: clamp(o.v1 + dv, 0, 1), u2: clamp(o.u2 + du, 0, 1), v2: clamp(o.v2 + dv, 0, 1) }
          : { type: "point", u: clamp(o.u + du, 0, 1), v: clamp(o.v + dv, 0, 1) };
        if (side === "left") it.leftPin = upd; else it.rightPin = upd;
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
        if (Math.hypot(st.u2 - st.u1, st.v2 - st.v1) < 0.012) placePin(side, { type: "point", u: st.u1, v: st.v1 });
        else placePin(side, { type: "line", u1: st.u1, v1: st.v1, u2: st.u2, v2: st.v2 });
      } else if (st.kind === "movePin" && st.moved) {
        if (cs.align) computeTwoPointAlignment(false);
        schedulePreviewRefresh(); scheduleAutoSave();
      }
    });

    vp.addEventListener("dragover", e => { e.preventDefault(); e.stopPropagation(); vp.style.outline = "2px dashed var(--accent)"; });
    vp.addEventListener("dragleave", () => { vp.style.outline = ""; });
    vp.addEventListener("drop", async e => {
      e.preventDefault(); e.stopPropagation(); vp.style.outline = "";
      const f = e.dataTransfer?.files?.[0]; if (!f) return;
      if (/\.(csv|tsv|txt|xlsx)$/i.test(f.name)) await handleTableFile(f);
      else if (/\.pdf$/i.test(f.name) || side === "left") await handleBlueprintFile(f);
      else loadImageToPane("right", await readFileAsDataUrl(f), f.name);
    });
  }

  /* ========================================================================
     7. 序列化 / 历史方案管理 / 初始化
     ======================================================================== */
  function serializeState() {
    return {
      title: cs.title, meta: cs.meta,
      left: { src: cs.left.src, name: cs.left.name, w: cs.left.w, h: cs.left.h, pdfPages: cs.left.pdfPages, pdfPage: cs.left.pdfPage },
      right: { src: cs.right.src, name: cs.right.name, w: cs.right.w, h: cs.right.h, rot: cs.right.rot, flipX: cs.right.flipX },
      shots: cs.shots, activeShotId: cs.activeShotId,
      syncView: cs.syncView, showBridge: cs.showBridge, bridgeAll: cs.bridgeAll,
      align: cs.align, items: cs.items, maxTrials: cs.maxTrials, rawTableText: cs.rawTableText, tableFileName: cs.tableFileName
    };
  }

  function restoreState(d, id) {
    cs.projectId = id || "";
    cs.title = d.title || "未命名检测报告";
    cs.meta = { ...cs.meta, ...(d.meta || {}) };
    cs.left = { ...cs.left, ...(d.left || {}), tx: 0, ty: 0, scale: 1, rot: 0, flipX: false, diskPath: "", _pdfB64: "" };
    cs.right = { ...cs.right, ...(d.right || {}), tx: 0, ty: 0, scale: 1 };
    cs.shots = Array.isArray(d.shots) ? d.shots : (cs.right.src ? [{ id: "sh1", src: cs.right.src, name: cs.right.name }] : []);
    cs.activeShotId = d.activeShotId || cs.shots[0]?.id || "";
    cs.align = d.align || null; cs.ghostPin = null;
    cs.items = Array.isArray(d.items) ? d.items : [];
    cs.maxTrials = Number(d.maxTrials || 0);
    cs.rawTableText = d.rawTableText || "";
    cs.tableFileName = d.tableFileName || "";
    cs.activeId = cs.items[0]?.id || null;
    $("tablePaste").value = cs.rawTableText;
    renderAll();
    requestAnimationFrame(() => { if (cs.left.w) fitPane("left"); if (cs.right.w) fitPane("right"); updateTransforms(); });
  }

  async function openHistoryModal() {
    const listEl = $("histList");
    $("historyModal").classList.add("on");
    if (!bridge) { listEl.innerHTML = `<div style="padding:20px;text-align:center;color:var(--ink-3);">历史方案保存在桌面应用本地目录中</div>`; return; }
    listEl.innerHTML = `<div style="padding:16px;text-align:center;color:var(--ink-3);">正在读取…</div>`;
    const res = await bridgeRequest({ type: "projectList" });
    const items = (res && res.items) || [];
    if (!items.length) { listEl.innerHTML = `<div style="padding:20px;text-align:center;color:var(--ink-3);">暂无历史检测项目 · 导入素材后会自动保存</div>`; return; }
    listEl.innerHTML = "";
    items.forEach(p => {
      const row = document.createElement("div");
      row.className = "hist-item";
      row.innerHTML = `<div style="min-width:0;">
          <div style="font-weight:700;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(p.name)}</div>
          <div style="font-size:11px;color:var(--ink-3);margin-top:2px;">${p.itemCount} 项 · ${p.hasBlueprint ? "双屏对照" : "单屏实景"} · ${(p.updatedAt || "").slice(0, 16).replace("T", " ")}</div>
        </div>
        <div style="display:flex;gap:5px;flex:none;">
          <button type="button" class="btn btn-primary btn-sm" data-a="open">打开</button>
          <button type="button" class="btn btn-ghost btn-sm" data-a="del">删除</button>
        </div>`;
      row.querySelector('[data-a="open"]').addEventListener("click", async () => {
        const ld = await bridgeRequest({ type: "projectLoad", id: p.id });
        if (ld && ld.ok) {
          restoreState(JSON.parse(ld.payload || "{}"), p.id);
          $("historyModal").classList.remove("on");
          toast("已载入历史项目：" + p.name);
        }
      });
      row.querySelector('[data-a="del"]').addEventListener("click", async () => {
        if (!confirm(`删除「${p.name}」？`)) return;
        await bridgeRequest({ type: "projectDelete", id: p.id });
        if (cs.projectId === p.id) cs.projectId = "";
        openHistoryModal();
      });
      listEl.appendChild(row);
    });
  }

  function setRightRot(deg) {
    let d = Number(deg) || 0;
    while (d > 180) d -= 360;
    while (d < -180) d += 360;
    cs.right.rot = Number(d.toFixed(1));
    cs.align = null; cs.ghostPin = null;
    renderControls(); updateTransforms(); schedulePreviewRefresh(); scheduleAutoSave();
  }

  function wireAll() {
    // 顶栏
    $("docTitleInput").addEventListener("input", e => { cs.title = e.target.value; scheduleAutoSave(); });
    $("btnHistory").addEventListener("click", openHistoryModal);
    $("histClose").addEventListener("click", () => $("historyModal").classList.remove("on"));
    $("historyModal").addEventListener("click", e => { if (e.target.id === "historyModal") $("historyModal").classList.remove("on"); });
    $("btnFloating").addEventListener("click", async () => {
      if (!bridge) { toast("置顶悬浮进度窗需在桌面应用中运行"); return; }
      const r = await bridgeRequest({ type: "toggleFloating" });
      if (r && r.ok) $("btnFloating").classList.toggle("btn-primary", !!r.visible);
    });
    $("btnTheme").addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-mode") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-mode", next);
      if (bridge) bridgeRequest({ type: "theme", mode: next });
    });
    $("btnExportH5").addEventListener("click", () => exportHtmlReport(false));
    $("btnPreviewExport").addEventListener("click", () => exportHtmlReport(false));
    $("btnExportOpen").addEventListener("click", () => exportHtmlReport(true));

    // 顶部进度胶囊点击直达对应导入动作
    $("cpShot").addEventListener("click", () => bridge ? bridgeRequest({ type: "startShot", slot: "shot" }) : $("inShot").click());
    $("cpBp").addEventListener("click", () => $("inBp").click());
    $("cpTable").addEventListener("click", () => $("inTable").click());

    // 侧边 3 槽位按钮与拖拽
    $("btnDemoDual").addEventListener("click", loadDualDemo);
    $("btnNewBlank").addEventListener("click", resetBlankProject);
    $("btnShotCap").addEventListener("click", () => bridge ? bridgeRequest({ type: "startShot", slot: "shot" }) : toast("截屏需桌面端，当前可直接 Ctrl+V 粘贴图片"));
    $("btnShotPick").addEventListener("click", () => $("inShot").click());
    $("thumbShot").addEventListener("click", () => $("inShot").click());
    $("inShot").addEventListener("change", async e => { const f = e.target.files?.[0]; if (f) loadImageToPane("right", await readFileAsDataUrl(f), f.name); e.target.value = ""; });
    $("btnShotClear").addEventListener("click", clearShot);

    $("btnBpPick").addEventListener("click", () => $("inBp").click());
    $("btnAddBpQuick").addEventListener("click", () => $("inBp").click());
    $("thumbBp").addEventListener("click", () => $("inBp").click());
    $("inBp").addEventListener("change", e => { const f = e.target.files?.[0]; if (f) handleBlueprintFile(f); e.target.value = ""; });
    $("btnBpCap").addEventListener("click", () => bridge ? bridgeRequest({ type: "startShot", slot: "blueprint" }) : toast("截屏需桌面端运行"));
    $("btnRunOcr").addEventListener("click", runLocalOcr);
    $("btnBpClear").addEventListener("click", clearBlueprint);

    $("btnTablePick").addEventListener("click", () => $("inTable").click());
    $("inTable").addEventListener("change", e => { const f = e.target.files?.[0]; if (f) handleTableFile(f); e.target.value = ""; });
    $("btnTableParse").addEventListener("click", () => applyImportedTableText($("tablePaste").value, "粘贴表格"));
    $("btnFixZero").addEventListener("click", () => {
      cs.items.forEach(it => {
        if (cs.smartZeroIds.includes(it.id)) {
          it.status = "RISK";
          it.note = "原实测表标准值填 0 导致误判 NG，建议按客户图纸名义值复核。";
        }
      });
      cs.smartZeroIds = []; renderAll(); scheduleAutoSave(); toast("已为标准值=0 的项补齐说明");
    });

    // 侧边槽位独立拖拽
    [["slotShot", "shot"], ["slotBp", "bp"], ["tableDrop", "table"]].forEach(([id, kind]) => {
      const el = $(id);
      el.addEventListener("dragover", e => { e.preventDefault(); e.stopPropagation(); el.classList.add("drag-over"); });
      el.addEventListener("dragleave", () => el.classList.remove("drag-over"));
      el.addEventListener("drop", async e => {
        e.preventDefault(); e.stopPropagation(); el.classList.remove("drag-over");
        const f = e.dataTransfer?.files?.[0]; if (!f) return;
        if (/\.(csv|tsv|txt|xlsx)$/i.test(f.name) || kind === "table") await handleTableFile(f);
        else if (/\.pdf$/i.test(f.name) || kind === "bp") await handleBlueprintFile(f);
        else loadImageToPane("right", await readFileAsDataUrl(f), f.name);
      });
    });

    // 全窗口任意区域拖放兜底路由
    document.addEventListener("dragover", e => e.preventDefault());
    document.addEventListener("drop", async e => {
      e.preventDefault();
      const f = e.dataTransfer?.files?.[0]; if (!f) return;
      if (/\.(csv|tsv|txt|xlsx)$/i.test(f.name)) await handleTableFile(f);
      else if (/\.pdf$/i.test(f.name)) await handleBlueprintFile(f);
      else if (f.type && f.type.startsWith("image/")) loadImageToPane("right", await readFileAsDataUrl(f), f.name);
    });

    // 元数据
    [["mCustomer", "customer"], ["mSample", "sample"], ["mModel", "model"], ["mEngineer", "engineer"], ["mCycle", "cycle"], ["mFixture", "fixture"]]
      .forEach(([id, k]) => $(id).addEventListener("input", e => { cs.meta[k] = e.target.value; schedulePreviewRefresh(); scheduleAutoSave(); }));

    // 检测项新增
    $("btnAddItem").addEventListener("click", () => {
      const it = buildMeasuredItem({ index: cs.items.length + 1, name: `检测项 ${cs.items.length + 1}`, nom: 0, up: 0.05, low: -0.05, actual: null, trials: [] });
      cs.items.push(it); cs.activeId = it.id; cs.pinMode = true;
      cs.pinTargetSide = cs.left.w ? "left" : "right";
      renderAll(); scheduleAutoSave();
    });

    // 主工具栏
    $("subTabs").addEventListener("click", e => {
      const b = e.target.closest("button[data-tab]"); if (!b) return;
      cs.subTab = b.dataset.tab; renderControls();
      if (cs.subTab === "preview") schedulePreviewRefresh(); else requestAnimationFrame(updateTransforms);
    });
    $("toolSeg").addEventListener("click", e => { const b = e.target.closest("button[data-tool]"); if (!b) return; cs.pinTool = b.dataset.tool; renderControls(); });
    $("previewDevices").addEventListener("click", e => { const b = e.target.closest("button[data-dev]"); if (!b) return; cs.previewDevice = b.dataset.dev; renderControls(); });
    $("btnPinMode").addEventListener("click", () => {
      cs.pinMode = !cs.pinMode;
      const hasBp = !!(cs.left.src && cs.left.w);
      if (cs.pinMode) {
        const act = cs.items.find(x => x.id === cs.activeId);
        cs.pinTargetSide = hasBp ? ((act && act.leftPin && !act.rightPin) ? "right" : "left") : "right";
      } else cs.ghostPin = null;
      renderControls(); updateTransforms();
    });
    $("btnSync").addEventListener("click", () => { cs.syncView = !cs.syncView; renderControls(); });
    $("btnBridge").addEventListener("click", () => { cs.showBridge = !cs.showBridge; renderControls(); drawBridges(); });
    $("btnBridgeAll").addEventListener("click", () => { cs.bridgeAll = !cs.bridgeAll; if (cs.bridgeAll) cs.showBridge = true; renderControls(); drawBridges(); });
    $("btnAutoAlign").addEventListener("click", () => computeTwoPointAlignment(true));
    $("btnFitView").addEventListener("click", () => { if (cs.left.w) fitPane("left"); if (cs.right.w) fitPane("right"); updateTransforms(); });

    // 右图姿态与叠图
    $("btnRotM90").addEventListener("click", () => setRightRot((cs.right.rot || 0) - 90));
    $("btnRotP90").addEventListener("click", () => setRightRot((cs.right.rot || 0) + 90));
    $("btnRot180").addEventListener("click", () => setRightRot((cs.right.rot || 0) + 180));
    $("btnRotReset").addEventListener("click", () => setRightRot(0));
    $("rotSlider").addEventListener("input", e => setRightRot(Number(e.target.value)));
    $("btnFlipX").addEventListener("click", () => { cs.right.flipX = !cs.right.flipX; cs.align = null; cs.ghostPin = null; renderControls(); updateTransforms(); schedulePreviewRefresh(); scheduleAutoSave(); });
    $("onionSlider").addEventListener("input", e => { cs.onionOpacity = Number(e.target.value) || 0; $("onionVal").textContent = cs.onionOpacity + "%"; updateOnion(); });

    // 缩放 & PDF 翻页
    $("leftZoomIn").addEventListener("click", () => { const v = $("leftViewport"); zoomPaneAt("left", 1.25, v.clientWidth / 2, v.clientHeight / 2); });
    $("leftZoomOut").addEventListener("click", () => { const v = $("leftViewport"); zoomPaneAt("left", 0.8, v.clientWidth / 2, v.clientHeight / 2); });
    $("leftZoomVal").addEventListener("click", () => { fitPane("left"); updateTransforms(); });
    $("rightZoomIn").addEventListener("click", () => { const v = $("rightViewport"); zoomPaneAt("right", 1.25, v.clientWidth / 2, v.clientHeight / 2); });
    $("rightZoomOut").addEventListener("click", () => { const v = $("rightViewport"); zoomPaneAt("right", 0.8, v.clientWidth / 2, v.clientHeight / 2); });
    $("rightZoomVal").addEventListener("click", () => { fitPane("right"); updateTransforms(); });
    $("pdfPrev").addEventListener("click", () => switchPdfPage(-1));
    $("pdfNext").addEventListener("click", () => switchPdfPage(1));

    // OCR 复核弹窗
    $("rdClose").addEventListener("click", () => $("reviewModal").classList.remove("on"));
    $("rdCancel").addEventListener("click", () => $("reviewModal").classList.remove("on"));
    $("rdApply").addEventListener("click", applyReviewModal);

    // Ctrl+V 全局粘贴图片（进软件截图）或制表符表格
    document.addEventListener("paste", async e => {
      const tag = (e.target?.tagName || "").toLowerCase();
      const cd = e.clipboardData; if (!cd) return;
      for (const item of cd.items || []) {
        if (item.type && item.type.startsWith("image/")) {
          e.preventDefault();
          const f = item.getAsFile();
          if (f) {
            loadImageToPane("right", await readFileAsDataUrl(f), "剪贴板截图_" + new Date().toTimeString().slice(0, 8).replace(/:/g, "") + ".png");
            toast("已粘贴到「① 软件截图」");
          }
          return;
        }
      }
      if (tag !== "input" && tag !== "textarea") {
        const txt = cd.getData("text/plain");
        if (txt && (txt.includes("\t") || txt.includes(",")) && txt.split(/\r?\n/).length >= 2) {
          e.preventDefault();
          applyImportedTableText(txt, "剪贴板表格");
        }
      }
    });

    bindViewport("left");
    bindViewport("right");
    window.addEventListener("resize", () => requestAnimationFrame(updateTransforms));
  }

  async function boot() {
    wireAll();
    renderAll();
    if (bridge) {
      const r = await bridgeRequest({ type: "ocrStatus" });
      if (r && r.ok) cs.ocrStatus = { available: !!r.available, bundled: !!r.bundled, engineLabel: r.engineLabel, message: r.message };
    }
    setOcrBusy(false);
    // 方便自动化测试与调试
    window.InspectStudio = { cs, loadDualDemo, parseTableText, applyImportedTableText, clearBlueprint, exportHtmlReport, buildStandaloneReportHtml };
  }

  boot();
})();
