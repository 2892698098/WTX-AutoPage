"""CLI entry point invoked by PptWizard C# DrawingOcrService.

Supports two offline modes:
  --mode render : Fast PDF/image -> WebP preview rendering (~0.3s, skips OCR)
  --mode parse  : Full pure-local drawing analysis (symbol_table / balloon_drawing / general_ocr)
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time
import traceback

# Ensure local directory is importable in embeddable Python
_HERE = os.path.dirname(os.path.abspath(__file__))
if _HERE not in sys.path:
    sys.path.insert(0, _HERE)

import cv2  # noqa: E402
import numpy as np  # noqa: E402
import pymupdf  # noqa: E402
import drawing_parser as dp  # noqa: E402


def render_page_only(path: str, page_index: int = 0) -> dict:
    t0 = time.perf_counter()
    ext = os.path.splitext(path)[1].lower()
    meta = {"source_ext": ext, "is_vector_pdf": False, "pdf_pages": 1, "pdf_page": 0}
    if ext == ".pdf":
        doc = pymupdf.open(path)
        total_pages = len(doc)
        idx = max(0, min(total_pages - 1, int(page_index)))
        page = doc[idx]
        meta["pdf_pages"] = total_pages
        meta["pdf_page"] = idx
        meta["is_vector_pdf"] = len(page.get_text().strip()) > 20
        max_pt = max(1.0, float(max(page.rect.width, page.rect.height)))
        zoom = min(4.2, max(2.4, 3200.0 / max_pt))
        pix = page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), alpha=False)
        arr = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, pix.n)
        img = cv2.cvtColor(arr, cv2.COLOR_RGB2BGR)
        doc.close()
    else:
        raw = np.fromfile(path, dtype=np.uint8)
        img = cv2.imdecode(raw, cv2.IMREAD_COLOR)
        if img is None:
            raise ValueError(f"无法读取图片：{path}")

    h, w = img.shape[:2]
    meta["width"] = int(w)
    meta["height"] = int(h)
    preview_uri, preview_w, preview_h = dp._bgr_to_crisp_webp_uri(
        img, max_edge=3200, prefer_lossless=bool(meta.get("is_vector_pdf"))
    )
    return {
        "ok": True,
        "mode": "render_only",
        "elapsed_sec": round(time.perf_counter() - t0, 2),
        "source_file": os.path.basename(path),
        "source_meta": meta,
        "preview_uri": preview_uri,
        "preview_size": [preview_w, preview_h],
        "items": [],
        "item_count": 0,
    }


def parse_page(path: str, page_index: int = 0) -> dict:
    ext = os.path.splitext(path)[1].lower()
    if ext == ".pdf" and page_index > 0:
        # Render requested page to a temp PNG then run parse_drawing
        doc = pymupdf.open(path)
        idx = max(0, min(len(doc) - 1, int(page_index)))
        pg = doc[idx]
        max_pt = max(1.0, float(max(pg.rect.width, pg.rect.height)))
        zoom = min(3.8, max(2.5, 3000.0 / max_pt))
        pix = pg.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), alpha=False)
        tmp_png = path + f".page{idx}.png"
        pix.save(tmp_png)
        doc.close()
        try:
            res = dp.parse_drawing(tmp_png)
            res["source_file"] = os.path.basename(path)
            res["source_meta"]["pdf_pages"] = idx + 1
            res["source_meta"]["pdf_page"] = idx
            return res
        finally:
            try:
                os.remove(tmp_png)
            except Exception:
                pass
    return dp.parse_drawing(path)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", required=True)
    ap.add_argument("--mode", choices=["parse", "render"], default="parse")
    ap.add_argument("--page", type=int, default=0)
    ap.add_argument("--out-json", default="")
    args = ap.parse_args()

    try:
        if args.mode == "render":
            res = render_page_only(args.input, args.page)
        else:
            res = parse_page(args.input, args.page)
    except Exception as exc:
        res = {
            "ok": False,
            "message": f"{exc}",
            "traceback": traceback.format_exc()[-800:],
        }

    payload = json.dumps(res, ensure_ascii=False)
    if args.out_json:
        os.makedirs(os.path.dirname(os.path.abspath(args.out_json)), exist_ok=True)
        with open(args.out_json, "w", encoding="utf-8") as f:
            f.write(payload)
    else:
        sys.stdout.write(payload)
    return 0 if res.get("ok") else 1


if __name__ == "__main__":
    raise SystemExit(main())
