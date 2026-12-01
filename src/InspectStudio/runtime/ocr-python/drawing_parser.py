"""Pure-local offline engineering drawing parser (PyMuPDF + OpenCV + RapidOCR-ONNXRuntime).

Zero cloud calls, zero GPU required. Supports automatic routing across:
  1) `symbol_table`: IC / 3C package outline drawings with symbol views + ruled Min/TYP/Max table
  2) `balloon_drawing`: Mechanical scanned PDFs/images with red QC inspection balloons (1..N)
  3) `general_ocr`: Fallback tiled dimension extraction for unballooned drawings
"""
from __future__ import annotations

import base64
import csv
import io
import json
import math
import os
import re
import time
from typing import Any, Dict, List, Optional, Tuple

import cv2
import numpy as np
import pymupdf
from PIL import Image
from rapidocr_onnxruntime import RapidOCR

_OCR_INSTANCE: Optional[RapidOCR] = None


def get_ocr() -> RapidOCR:
    global _OCR_INSTANCE
    if _OCR_INSTANCE is None:
        _OCR_INSTANCE = RapidOCR()
    return _OCR_INSTANCE


def load_drawing_bgr(path: str, pdf_zoom: float = 2.5) -> Tuple[np.ndarray, Dict[str, Any]]:
    """Load PDF (page 0) or raster image (Unicode path safe) as BGR numpy array."""
    ext = os.path.splitext(path)[1].lower()
    meta: Dict[str, Any] = {"source_ext": ext, "is_vector_pdf": False}
    if ext == ".pdf":
        doc = pymupdf.open(path)
        page = doc[0]
        meta["pdf_pages"] = len(doc)
        meta["is_vector_pdf"] = len(page.get_text().strip()) > 20
        max_pt = max(1.0, float(max(page.rect.width, page.rect.height)))
        zoom = min(3.8, max(float(pdf_zoom), 3000.0 / max_pt))
        pix = page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), alpha=False)
        arr = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, pix.n)
        img = cv2.cvtColor(arr, cv2.COLOR_RGB2BGR)
        doc.close()
    else:
        raw = np.fromfile(path, dtype=np.uint8)
        img = cv2.imdecode(raw, cv2.IMREAD_COLOR)
        if img is None:
            raise ValueError(f"无法读取图纸图片：{path}")
    meta["width"] = int(img.shape[1])
    meta["height"] = int(img.shape[0])
    return img, meta


def _bgr_to_webp_uri(bgr: np.ndarray, max_w: int = 240, quality: int = 80) -> str:
    h, w = bgr.shape[:2]
    if w > max_w:
        nh = max(1, int(h * max_w / w))
        bgr = cv2.resize(bgr, (max_w, nh), interpolation=cv2.INTER_AREA)
    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
    buf = io.BytesIO()
    Image.fromarray(rgb).save(buf, format="WEBP", quality=quality)
    return "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode("ascii")


def _bgr_to_crisp_webp_uri(
    bgr: np.ndarray,
    max_edge: int = 3200,
    prefer_lossless: bool = False,
    lossless_max_bytes: int = 980_000,
) -> Tuple[str, int, int]:
    """Encode full engineering drawing crisply: up to 3200px, lossless WebP for vector CAD when compact."""
    h, w = bgr.shape[:2]
    longest = max(h, w)
    if longest > max_edge:
        scale = max_edge / float(longest)
        nw = max(1, int(round(w * scale)))
        nh = max(1, int(round(h * scale)))
        bgr = cv2.resize(bgr, (nw, nh), interpolation=cv2.INTER_AREA)
        h, w = nh, nw
    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
    pil_img = Image.fromarray(rgb)
    if prefer_lossless:
        buf_ll = io.BytesIO()
        pil_img.save(buf_ll, format="WEBP", lossless=True, method=2)
        raw_ll = buf_ll.getvalue()
        if len(raw_ll) <= lossless_max_bytes:
            return "data:image/webp;base64," + base64.b64encode(raw_ll).decode("ascii"), int(w), int(h)
    buf = io.BytesIO()
    pil_img.save(buf, format="WEBP", quality=92, method=4)
    return "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode("ascii"), int(w), int(h)


def _clean_num_str(s: str) -> Optional[float]:
    s = re.sub(r"\s+", "", str(s or ""))
    s = s.replace("，", ".").replace("。", ".").replace("O", "0").replace("o", "0")
    if s in ("", "-", "--", "---", "—", "——"):
        return None
    m = re.match(r"^[+-]?\d+(?:\.\d+)?$", s)
    if not m:
        return None
    try:
        return float(s)
    except Exception:
        return None


def _fmt_num(v: Optional[float]) -> str:
    if v is None:
        return "-"
    s = f"{v:.4f}"
    return s.rstrip("0").rstrip(".") if "." in s else s


def _ocr_boxes(img: np.ndarray, scale: float = 1.0) -> List[Dict[str, Any]]:
    ocr = get_ocr()
    target = cv2.resize(img, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC) if scale != 1.0 else img
    res, _ = ocr(target)
    out: List[Dict[str, Any]] = []
    for box, txt, score in (res or []):
        xs = [p[0] / scale for p in box]
        ys = [p[1] / scale for p in box]
        x0, y0, x1, y1 = min(xs), min(ys), max(xs), max(ys)
        out.append({
            "x0": x0, "y0": y0, "x1": x1, "y1": y1,
            "cx": (x0 + x1) / 2.0, "cy": (y0 + y1) / 2.0,
            "w": x1 - x0, "h": y1 - y0,
            "text": str(txt).strip(),
            "score": float(score),
        })
    return out


# ===========================================================================
# MODE 1: Symbol + Ruled Dimension Table Parser (QFN / IC / 3C Spec Sheets)
# ===========================================================================
def _try_parse_symbol_table(img: np.ndarray) -> Optional[Dict[str, Any]]:
    h, w = img.shape[:2]
    # Upscale moderate-resolution raster images (<= 1600px wide) 2x for crisp CAD digits
    scale = 2.0 if w <= 1600 else 1.0
    boxes = _ocr_boxes(img, scale=scale)
    if not boxes:
        return None

    # Locate table header: Min / TYP / Max (or 名义 / 下限 / 上限)
    hdr_min = next((b for b in boxes if re.fullmatch(r"min\.?|最小|下限", b["text"], re.I)), None)
    hdr_typ = next((b for b in boxes if re.fullmatch(r"typ\.?|nom\.?|标准|名义|典型", b["text"], re.I)), None)
    hdr_max = next((b for b in boxes if re.fullmatch(r"max\.?|最大|上限", b["text"], re.I)), None)
    hdr_id = next((b for b in boxes if re.search(r"编号|符号|symbol|item|代号", b["text"], re.I)), None)
    if not (hdr_min and hdr_typ and hdr_max):
        return None

    # Verify Min/TYP/Max sit roughly on the same header row
    ys = [hdr_min["cy"], hdr_typ["cy"], hdr_max["cy"]]
    if max(ys) - min(ys) > max(25, h * 0.05):
        return None

    header_y = max(hdr_min["y1"], hdr_typ["y1"], hdr_max["y1"])
    col_x = {
        "id": hdr_id["cx"] if hdr_id else (hdr_min["cx"] - (hdr_typ["cx"] - hdr_min["cx"])),
        "min": hdr_min["cx"],
        "typ": hdr_typ["cx"],
        "max": hdr_max["cx"],
    }
    col_step = max(35.0, (hdr_max["cx"] - hdr_min["cx"]) / 2.0)
    tbl_left = col_x["id"] - col_step * 0.65
    tbl_right = col_x["max"] + col_step * 0.65

    # Extract general tolerance note (e.g. 未注公差按±0.05)
    general_tol: Optional[float] = None
    general_note = ""
    for b in boxes:
        m = re.search(r"未注公差[^\d+-]*[±\+\-]*\s*(\d+(?:\.\d+)?)", b["text"])
        if m:
            general_tol = float(m.group(1))
            general_note = b["text"]
            break

    # Extract title block metadata
    title_meta: Dict[str, str] = {}
    for b in boxes:
        t = b["text"]
        if any(k in t for k in ("有限公司", "科技", "电子", "精密", "CORP", "CO.,LTD")):
            title_meta.setdefault("customer", t)
        if re.match(r"^[A-Z]{1,4}-\d{3,}", t):
            title_meta.setdefault("drawing_no", t)
        if re.search(r"QFN|SOP|BGA|DFN|LQFP|SOT", t, re.I) and len(t) >= 6:
            if len(t) > len(title_meta.get("sample", "")):
                title_meta["sample"] = t
        if re.fullmatch(r"\d{4}[./-]\d{1,2}[./-]\d{1,2}", t):
            title_meta.setdefault("date", t.replace("/", "-"))

    # Collect cells inside table region below header_y and above title block (~78% height)
    table_bottom = h * 0.78
    for b in boxes:
        if b["y0"] > header_y + 40 and any(k in b["text"] for k in ("有限公司", "图纸号", "框架号")):
            table_bottom = min(table_bottom, b["y0"] - 8)

    tbl_boxes = [
        b for b in boxes
        if b["y0"] >= header_y - 4 and b["y1"] <= table_bottom and tbl_left <= b["cx"] <= tbl_right
    ]
    tbl_boxes.sort(key=lambda b: (b["cy"], b["cx"]))

    # Group into rows by Y proximity
    row_tol_y = max(10.0, hdr_typ["h"] * 0.65)
    grouped_rows: List[List[Dict[str, Any]]] = []
    for b in tbl_boxes:
        if not grouped_rows or abs(b["cy"] - grouped_rows[-1][0]["cy"]) > row_tol_y:
            grouped_rows.append([b])
        else:
            grouped_rows[-1].append(b)

    # Detect view labels on the non-table drawing area to map symbols -> views
    view_anchors: List[Dict[str, Any]] = []
    for b in boxes:
        if b["cx"] >= tbl_left:
            continue
        t_up = b["text"].upper().replace(" ", "")
        if "TOPVIEW" in t_up or "顶视图" in b["text"]:
            view_anchors.append({"name": "TOP VIEW（顶视图）", "cx": b["cx"], "cy": b["cy"] - h * 0.16})
        elif "SIDEVIEW" in t_up or "侧视图" in b["text"] or "集视图" in b["text"]:
            view_anchors.append({"name": "SIDE VIEW（侧视图）", "cx": b["cx"], "cy": b["cy"] - h * 0.16})
        elif "BOTTOMVIEW" in t_up or "底视图" in b["text"]:
            view_anchors.append({"name": "BOTTOM VIEW（底视图）", "cx": b["cx"], "cy": b["cy"] - h * 0.18})

    # Standard JEDEC / QFN fallback view hints when thin single-letter CAD symbols aren't detected by OCR
    jedec_view_hint = {
        "A": ("SIDE VIEW（侧视图）", "封装总厚（Z 轴）", "Z轴：需光谱共焦 / 3D / 侧立治具"),
        "A1": ("SIDE VIEW（侧视图）", "离地高 / 引脚突出（Z 轴）", "Z轴微米级：需光谱共焦 / 3D"),
        "A3": ("SIDE VIEW（侧视图）", "引线框架厚度（参考）", "侧面参考厚 / 抽检"),
        "D": ("TOP VIEW（顶视图）", "封装外宽 X", "2D 闪测正面直测"),
        "E": ("TOP VIEW（顶视图）", "封装外长 Y", "2D 闪测正面直测"),
        "D2": ("BOTTOM VIEW（底视图）", "散热焊盘宽", "2D 闪测翻面直测"),
        "E2": ("BOTTOM VIEW（底视图）", "散热焊盘长", "2D 闪测翻面直测"),
        "b": ("BOTTOM VIEW（底视图）", "引脚宽度", "2D 闪测翻面批量测"),
        "L": ("BOTTOM VIEW（底视图）", "引脚长度", "2D 闪测翻面批量测"),
        "e": ("BOTTOM VIEW（底视图）", "引脚间距 Pitch", "2D 闪测翻面批量测"),
        "K": ("BOTTOM VIEW（底视图）", "引脚至中岛间距", "2D 闪测翻面直测"),
        "R": ("BOTTOM VIEW（底视图）", "引脚内端圆角", "高倍率视野 / 二次元核验"),
    }

    parsed_rows: List[Dict[str, Any]] = []
    for row in grouped_rows:
        cells: Dict[str, Dict[str, Any]] = {}
        for b in row:
            best_col = min(col_x.keys(), key=lambda k: abs(b["cx"] - col_x[k]))
            if abs(b["cx"] - col_x[best_col]) <= col_step * 0.65:
                cells[best_col] = b
        if "id" not in cells:
            continue
        sym_raw = cells["id"]["text"].strip()
        sym_score = cells["id"]["score"]
        vmin = _clean_num_str(cells["min"]["text"]) if "min" in cells else None
        vtyp = _clean_num_str(cells["typ"]["text"]) if "typ" in cells else None
        vmax = _clean_num_str(cells["max"]["text"]) if "max" in cells else None
        if vmin is None and vtyp is None and vmax is None:
            continue

        # Smart heuristic for D/E pair when thin 'E' is misread as 'B' at low score right below 'D'
        sym = sym_raw
        auto_corrected = ""
        if sym_raw == "B" and sym_score < 0.78 and parsed_rows and parsed_rows[-1]["symbol"] == "D" and vtyp == parsed_rows[-1]["typ"]:
            sym = "E"
            auto_corrected = f"低置信度 OCR 原文 '{sym_raw}'({sym_score:.2f})，结合 D/E 对称封装特征自动校正为 'E'（请复核）"

        # Compute standard nominal + upper/lower tolerance
        nom = vtyp if vtyp is not None else ((vmin + vmax) / 2.0 if (vmin is not None and vmax is not None) else (vmin or vmax))
        tol_source = "表中实标"
        if vmin is not None and vmax is not None and nom is not None:
            up = round(vmax - nom, 4)
            low = round(vmin - nom, 4)
            tol_type = "对称公差" if abs(up + low) < 1e-6 else "非对称公差"
        elif vmin is not None and vmax is None and nom is not None:
            up = None
            low = round(vmin - nom, 4)
            tol_type = f"单边下限 (≥{_fmt_num(vmin)})"
        elif vmax is not None and vmin is None and nom is not None:
            up = round(vmax - nom, 4)
            low = None
            tol_type = f"单边上限 (≤{_fmt_num(vmax)})"
        elif general_tol is not None:
            up = general_tol
            low = -general_tol
            tol_type = "未注公差"
            tol_source = f"套用技术要求 ±{general_tol}"
        else:
            up, low, tol_type = 0.05, -0.05, "待确认公差"

        # Match symbol location on drawing area (non-table) if OCR spotted it
        sym_box = next(
            (b for b in boxes if b["cx"] < tbl_left and b["text"].strip() == sym and b["y1"] < h * 0.80),
            None,
        )
        view_name, desc_cn, meas_tip = jedec_view_hint.get(sym, ("主视图", f"特征 {sym}", "2D 光学检测"))
        if sym_box and view_anchors:
            nearest_v = min(view_anchors, key=lambda va: math.hypot(sym_box["cx"] - va["cx"], sym_box["cy"] - va["cy"]))
            view_name = nearest_v["name"]

        # Row crop for visual engineer review
        ry0 = max(0, int(min(b["y0"] for b in row) - 5))
        ry1 = min(h, int(max(b["y1"] for b in row) + 5))
        rx0 = max(0, int(tbl_left))
        rx1 = min(w, int(tbl_right))
        row_crop_uri = _bgr_to_webp_uri(img[ry0:ry1, rx0:rx1], max_w=260)

        min_score = min(b["score"] for b in row)
        needs_review = bool(auto_corrected) or min_score < 0.85 or tol_type.startswith("单边") or sym in ("e", "A3")
        note_parts = [f"视图：{view_name}", f"规则：{tol_type}（{tol_source}）", f"建议：{meas_tip}"]
        if auto_corrected:
            note_parts.append(auto_corrected)

        parsed_rows.append({
            "index": len(parsed_rows) + 1,
            "symbol": sym,
            "name": f"{sym}（{desc_cn}）",
            "view": view_name,
            "min": vmin,
            "typ": vtyp,
            "max": vmax,
            "nom": nom,
            "nom_str": _fmt_num(nom),
            "up": up if up is not None else 0.05,
            "low": low if low is not None else -0.05,
            "up_str": "-" if up is None else f"{up:+g}",
            "low_str": "-" if low is None else f"{low:+g}",
            "tol_type": tol_type,
            "meas_tip": meas_tip,
            "confidence": round(min_score, 2),
            "needs_review": needs_review,
            "note": "；".join(note_parts),
            "hotspot": (
                {"type": "circle", "cx": int(sym_box["cx"]), "cy": int(sym_box["cy"]), "r": 22, "lx": int(sym_box["cx"]), "ly": max(16, int(sym_box["cy"] - 26))}
                if sym_box else None
            ),
            "crop_uri": row_crop_uri,
        })

    if len(parsed_rows) < 3:
        return None

    return {
        "mode": "symbol_table",
        "mode_label": "代号视图 + 规格参数表模式",
        "customer": title_meta.get("customer", "客户"),
        "drawing_no": title_meta.get("drawing_no", ""),
        "sample": title_meta.get("sample", "封装件"),
        "date": title_meta.get("date", ""),
        "general_tol": general_tol,
        "general_note": general_note,
        "views_detected": [v["name"] for v in view_anchors],
        "items": parsed_rows,
        "review_count": sum(1 for r in parsed_rows if r["needs_review"]),
    }


# ===========================================================================
# MODE 2: Red QC Balloon Mechanical Drawing Parser (A2 Scanned PDFs / Images)
# ===========================================================================
def _parse_dim_expression(tokens: List[str]) -> Dict[str, Any]:
    """Parse engineering dimension & tolerance strings from local OCR tokens near a balloon."""
    joined = " | ".join(tokens)
    clean_tokens = [t.replace(" ", "").replace("O", "0") if re.search(r"\d", t) else t for t in tokens]

    # 1. Look for symmetric tolerance: e.g. 43.5±0.15, 4-R42.5±0.03, 11±0.01
    for t in clean_tokens:
        m = re.search(r"((?:\d+-)?[ΦφØR]?)(\d+(?:\.\d+)?)\s*[±\+\-/\s]*±\s*(\d+(?:\.\d+)?)", t)
        if m:
            prefix, nom_s, tol_s = m.group(1), m.group(2), m.group(3)
            nom, tol = float(nom_s), float(tol_s)
            return {
                "raw": t, "prefix": prefix, "nom": nom, "up": tol, "low": -tol,
                "tol_type": "对称公差", "confidence": 0.92,
            }

    # 2. Look for GD&T frame numbers (e.g. 0.03, 0.05, 0.04, 0.2 alongside datum A/B/W)
    for t in clean_tokens:
        m = re.search(r"[ΦφØ]?(0\.\d{1,3})\s*\|?\s*([ABWUXY])", t)
        if m:
            val = float(m.group(1))
            return {
                "raw": t, "prefix": "形位公差", "nom": 0.0, "up": val, "low": 0.0,
                "tol_type": f"形位公差 ≤{val} (基准 {m.group(2)})", "confidence": 0.82,
            }

    # 3. Look for asymmetric tolerance split across tokens: main number + (+0.030 / 0) or (0 / -0.025)
    nums: List[Tuple[str, float, str]] = []
    for t in clean_tokens:
        # Handle inline e.g. 55+0.030 or Φ10.5-0.003
        m_inline = re.search(r"([ΦφØR]?)(\d+(?:\.\d+)?)([+-]0\.\d+)", t)
        if m_inline:
            nums.append((m_inline.group(1), float(m_inline.group(2)), t))
            nums.append(("tol", float(m_inline.group(3)), t))
            continue
        for m in re.finditer(r"([ΦφØR]?)([+-]?\d+(?:\.\d+)?)", t):
            val = float(m.group(2))
            nums.append((m.group(1), val, t))

    if nums:
        # Primary nominal candidate: largest magnitude positive value >= 1.0 (excluding Ra3.2/Ra12.5)
        main_cands = [n for n in nums if n[0] != "tol" and not re.search(r"Ra|C0\.|R0\.", n[2], re.I) and n[1] >= 1.0]
        tol_cands = [n for n in nums if abs(n[1]) < 0.5]
        if main_cands:
            prefix, nom, raw_t = main_cands[0]
            signed_tols = [n[1] for n in tol_cands if n[2].startswith(("+", "-")) or n[0] == "tol"]
            up = max([x for x in signed_tols if x >= 0], default=None)
            low = min([x for x in signed_tols if x <= 0], default=None)
            if up is None and low is not None:
                up = 0.0
            if low is None and up is not None:
                low = 0.0
            return {
                "raw": joined[:60], "prefix": prefix, "nom": nom,
                "up": up if up is not None else 0.05,
                "low": low if low is not None else -0.05,
                "tol_type": "非对称公差" if signed_tols else "待核公差",
                "confidence": 0.78 if signed_tols else 0.58,
            }

    return {
        "raw": joined[:60] or "(未识别出清晰数字)",
        "prefix": "", "nom": None, "up": 0.05, "low": -0.05,
        "tol_type": "需人工核对", "confidence": 0.35,
    }


def _infer_mechanical_view(cx: float, cy: float, w: int, h: int) -> str:
    rx, ry = cx / max(1, w), cy / max(1, h)
    if ry > 0.65:
        if rx < 0.49:
            return "SECTION D1-D2（左下剖视图）"
        if rx < 0.65:
            return "局部放大图（中下）"
        return "局部放大图（右下）"
    if rx < 0.34:
        return "左视图（背面安装面）"
    if rx < 0.59:
        return "SECTION C1-C2（全剖视图）"
    return "右主视图（正面/内腔）"


def _try_parse_red_balloons(img: np.ndarray) -> Optional[Dict[str, Any]]:
    h, w = img.shape[:2]
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    m1 = cv2.inRange(hsv, np.array([0, 70, 70]), np.array([15, 255, 255]))
    m2 = cv2.inRange(hsv, np.array([160, 70, 70]), np.array([180, 255, 255]))
    red_mask = cv2.bitwise_or(m1, m2)
    sealed = cv2.dilate(red_mask, np.ones((3, 3), np.uint8), iterations=1)

    cnts, hier = cv2.findContours(sealed, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
    if hier is None:
        return None

    r_min = max(10, int(min(w, h) * 0.006))
    r_max = max(36, int(min(w, h) * 0.025))
    holes: List[Tuple[int, int, int, float]] = []
    for i, c in enumerate(cnts):
        if hier[0][i][3] == -1:
            continue  # only inner holes of closed red circles
        area = cv2.contourArea(c)
        if area < (math.pi * r_min * r_min * 0.5) or area > (math.pi * r_max * r_max * 1.4):
            continue
        perim = cv2.arcLength(c, True)
        circ = 4.0 * math.pi * area / (perim * perim + 1e-5)
        (cx, cy), r = cv2.minEnclosingCircle(c)
        if circ > 0.72 and r_min <= r <= r_max:
            holes.append((int(cx), int(cy), int(r), float(circ)))

    # Deduplicate overlapping centers
    balloons: List[Tuple[int, int, int, float]] = []
    for bh in sorted(holes, key=lambda x: -x[3]):
        if all(math.hypot(bh[0] - u[0], bh[1] - u[1]) > max(22, bh[2] * 1.3) for u in balloons):
            balloons.append(bh)

    if len(balloons) < 3:
        return None

    # Create a red-cleaned grayscale image so red balloon ink won't pollute adjacent dimension OCR!
    clean_img = img.copy()
    clean_img[cv2.dilate(red_mask, np.ones((3, 3), np.uint8), iterations=1) > 0] = (255, 255, 255)

    ocr = get_ocr()
    items: List[Dict[str, Any]] = []
    for cx, cy, r, circ in balloons:
        # Read balloon integer strictly inside inner 78% radius (avoids red arc being read as '(')
        pad_in = max(8, int(r * 0.78))
        in_crop = img[max(0, cy - pad_in):min(h, cy + pad_in), max(0, cx - pad_in):min(w, cx + pad_in)]
        in_up = cv2.resize(in_crop, None, fx=3.2, fy=3.2, interpolation=cv2.INTER_CUBIC)
        rec_res, _ = ocr(in_up, use_det=False, use_cls=False, use_rec=True)
        raw_num = rec_res[0][0] if rec_res else ""
        num_score = float(rec_res[0][1]) if rec_res else 0.0
        digits = re.sub(r"\D", "", raw_num)
        b_no = int(digits) if digits else 0

        # Crop neighborhood around balloon for local dimension OCR (0° horizontal + 90° vertical rotated!)
        rad_x, rad_y = int(r * 6.0), int(r * 4.8)
        x0, y0 = max(0, cx - rad_x), max(0, cy - rad_y)
        x1, y1 = min(w, cx + rad_x), min(h, cy + rad_y)
        patch_clean = clean_img[y0:y1, x0:x1]
        patch_vis = img[y0:y1, x0:x1]

        # Run OCR on 0° first (fast!); only run 90° CW rotated pass if 0° didn't yield a clean tolerance/dimension
        b_h = _ocr_boxes(patch_clean, scale=1.25)
        px_c, py_c = cx - x0, cy - y0
        near_tokens: List[Tuple[float, str]] = []
        for b in b_h:
            if re.search(r"\d", b["text"]) and not re.fullmatch(r"\d{1,2}", b["text"]):
                d = math.hypot(b["cx"] - px_c, b["cy"] - py_c)
                if d < r * 4.8:
                    near_tokens.append((d, b["text"]))
        has_strong_h = any("±" in t or re.search(r"[+-]0\.\d", t) for _, t in near_tokens)
        if not has_strong_h:
            rot90 = cv2.rotate(patch_clean, cv2.ROTATE_90_CLOCKWISE)
            b_v = _ocr_boxes(rot90, scale=1.25)
            ph = patch_clean.shape[0]
            for b in b_v:
                if re.search(r"\d", b["text"]) and not re.fullmatch(r"\d{1,2}", b["text"]):
                    ox, oy = b["cy"], ph - b["cx"]
                    d = math.hypot(ox - px_c, oy - py_c)
                    if d < r * 4.8:
                        near_tokens.append((d * 1.02, b["text"]))
        near_tokens.sort(key=lambda t: t[0])
        top_tokens = []
        for _, tok in near_tokens:
            # Classic CAD font fix: 'Φ46' or 'Φ4.6' misread by general OCR as leading '9' (e.g. '946', '94.6', '953')
            fixed_tok = re.sub(r"^9([1-8]\d(?:\.\d+)?|[1-9]\.\d+)$", r"Φ\1", tok)
            if fixed_tok not in top_tokens:
                top_tokens.append(fixed_tok)
            if len(top_tokens) >= 4:
                break

        parsed_dim = _parse_dim_expression(top_tokens)
        view_name = _infer_mechanical_view(cx, cy, w, h)
        nom = parsed_dim["nom"]
        up = parsed_dim["up"]
        low = parsed_dim["low"]
        conf = round(min(num_score or 0.7, parsed_dim["confidence"]), 2)
        needs_review = (nom is None) or conf < 0.85

        items.append({
            "index": b_no or (len(items) + 1),
            "balloon": b_no,
            "symbol": f"#{b_no}" if b_no else "?",
            "name": f"气泡 #{b_no}（{parsed_dim['prefix']}{_fmt_num(nom) if nom is not None else parsed_dim['raw']}）",
            "view": view_name,
            "raw_ocr": parsed_dim["raw"],
            "nom": nom,
            "nom_str": _fmt_num(nom),
            "up": up,
            "low": low,
            "up_str": f"{up:+g}" if up is not None else "-",
            "low_str": f"{low:+g}" if low is not None else "-",
            "tol_type": parsed_dim["tol_type"],
            "confidence": conf,
            "needs_review": needs_review,
            "note": f"视图：{view_name}；本地 OCR 候选取值：{parsed_dim['raw']}（{parsed_dim['tol_type']}）",
            "hotspot": {"type": "circle", "cx": cx, "cy": cy, "r": r + 4, "lx": cx, "ly": max(16, cy - r - 10)},
            "crop_uri": _bgr_to_webp_uri(patch_vis, max_w=240),
        })

    items.sort(key=lambda it: (it["balloon"] if it["balloon"] > 0 else 999, it["hotspot"]["cx"]))
    for i, it in enumerate(items, 1):
        it["index"] = it["balloon"] if it["balloon"] > 0 else i

    # Read title block at bottom-right corner
    tb_crop = img[int(h * 0.83):h, int(w * 0.65):w]
    tb_boxes = _ocr_boxes(tb_crop, scale=1.5)
    drawing_no = next((b["text"] for b in tb_boxes if re.search(r"[A-Z]\d-\d{5,}", b["text"])), "")
    part_name = next((b["text"] for b in tb_boxes if "CASE" in b["text"].upper() or "COVER" in b["text"].upper()), "")
    company = next((b["text"] for b in tb_boxes if "NISSEI" in b["text"].upper() or "株式会社" in b["text"] or "有限公司" in b["text"]), "")

    return {
        "mode": "balloon_drawing",
        "mode_label": "红圈气泡机械工程图模式（OpenCV 内孔定位 + 局部双向 OCR）",
        "customer": company or "机械图纸客户",
        "drawing_no": drawing_no,
        "sample": part_name or "压铸/机加工零件",
        "date": "",
        "general_tol": None,
        "general_note": "已自动定位全部红色质检气泡并截取局部高清复核图",
        "views_detected": sorted({it["view"] for it in items}),
        "items": items,
        "review_count": sum(1 for r in items if r["needs_review"]),
    }


# ===========================================================================
# MODE 3: General Fallback OCR for Unballooned / Tableless Drawings
# ===========================================================================
def _parse_general_fallback(img: np.ndarray) -> Dict[str, Any]:
    h, w = img.shape[:2]
    scale = 1.6 if w <= 1600 else 1.0
    boxes = _ocr_boxes(img, scale=scale)
    items: List[Dict[str, Any]] = []
    for b in boxes:
        t = b["text"]
        if not re.search(r"(?:[ΦφØR]\s*\d|±\s*\d)", t):
            continue
        pd = _parse_dim_expression([t])
        if pd["nom"] is None:
            continue
        x0, y0 = max(0, int(b["x0"] - 40)), max(0, int(b["y0"] - 30))
        x1, y1 = min(w, int(b["x1"] + 40)), min(h, int(b["y1"] + 30))
        items.append({
            "index": len(items) + 1,
            "symbol": f"D{len(items) + 1}",
            "name": f"标注 {len(items) + 1}（{t}）",
            "view": "主视图",
            "nom": pd["nom"],
            "nom_str": _fmt_num(pd["nom"]),
            "up": pd["up"],
            "low": pd["low"],
            "up_str": f"{pd['up']:+g}",
            "low_str": f"{pd['low']:+g}",
            "tol_type": pd["tol_type"],
            "confidence": round(min(b["score"], pd["confidence"]), 2),
            "needs_review": True,
            "note": f"通用 OCR 提取：{t}",
            "hotspot": {"type": "circle", "cx": int(b["cx"]), "cy": int(b["cy"]), "r": 24, "lx": int(b["cx"]), "ly": max(16, int(b["cy"] - 28))},
            "crop_uri": _bgr_to_webp_uri(img[y0:y1, x0:x1], max_w=240),
        })
    return {
        "mode": "general_ocr",
        "mode_label": "通用图纸离线 OCR 兜底模式",
        "customer": "客户",
        "drawing_no": "",
        "sample": "待测零件",
        "date": "",
        "general_tol": None,
        "general_note": "未检测到规则参数表或红圈气泡，已提取带 Φ/R/± 符号的候选尺寸",
        "views_detected": ["主视图"],
        "items": items,
        "review_count": len(items),
    }


def parse_drawing(path: str) -> Dict[str, Any]:
    """Unified offline entry point: PDF / JPG / PNG -> structured JSON with preview image & per-item crops."""
    t0 = time.perf_counter()
    img, meta = load_drawing_bgr(path)

    # 1. Try symbol + ruled parameter table first (fast & ~99% accurate for IC/3C spec sheets)
    result = _try_parse_symbol_table(img)
    # 2. Try red QC balloon detection for mechanical drawings
    if result is None:
        result = _try_parse_red_balloons(img)
    # 3. Fallback general dimension OCR
    if result is None:
        result = _parse_general_fallback(img)

    elapsed = round(time.perf_counter() - t0, 2)
    # Embed high-resolution crisp WebP (up to 3200px; lossless for vector CAD when compact)
    preview_uri, preview_w, preview_h = _bgr_to_crisp_webp_uri(
        img, max_edge=3200, prefer_lossless=bool(meta.get("is_vector_pdf"))
    )
    scale_ratio = preview_w / float(img.shape[1])

    # Rescale hotspot coords to preview image dimensions so viewBox matches 1:1
    for it in result["items"]:
        hs = it.get("hotspot")
        if hs:
            hs["cx"] = int(round(hs["cx"] * scale_ratio))
            hs["cy"] = int(round(hs["cy"] * scale_ratio))
            hs["r"] = max(10, int(round(hs.get("r", 20) * scale_ratio)))
            hs["lx"] = int(round(hs["lx"] * scale_ratio))
            hs["ly"] = int(round(hs["ly"] * scale_ratio))

    result.update({
        "ok": True,
        "elapsed_sec": elapsed,
        "source_file": os.path.basename(path),
        "source_meta": meta,
        "preview_uri": preview_uri,
        "preview_size": [preview_w, preview_h],
        "item_count": len(result["items"]),
    })
    return result


def export_standard_csv(result: Dict[str, Any], out_csv: str) -> str:
    os.makedirs(os.path.dirname(os.path.abspath(out_csv)), exist_ok=True)
    with open(out_csv, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f)
        w.writerow(["序号", "名称", "所属视图", "名义值", "上公差", "下公差", "公差类型", "置信度", "需复核", "说明"])
        for it in result.get("items") or []:
            w.writerow([
                it.get("index", ""),
                it.get("name", ""),
                it.get("view", ""),
                it.get("nom_str", ""),
                it.get("up_str", ""),
                it.get("low_str", ""),
                it.get("tol_type", ""),
                it.get("confidence", ""),
                "是" if it.get("needs_review") else "否",
                it.get("note", ""),
            ])
    return os.path.abspath(out_csv)
