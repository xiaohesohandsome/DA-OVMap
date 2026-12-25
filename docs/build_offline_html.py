#!/usr/bin/env python3
"""Bundle docs/index.html + CSS + WebGL3D + App JS + compliant 2D paper illustrations into a zero-dependency offline HTML.

STRICT COMPLIANCE GUARD:
- NEVER embeds any third-party 3D point cloud files (.bin, .dav, .ply, .txt, .las).
- Embeds only pre-rendered 2D paper illustrations (assets/* + views/*.webp).
- Stage 3 3D block is generated client-side from author-original MIT procedural code.
"""
from __future__ import annotations

import argparse
import base64
import io
import json
from pathlib import Path
import re

from PIL import Image


DOCS_DIR = Path(__file__).resolve().parent
USED_ASSETS = {
    "helsinki_exp_r2.png": "image/png",
    "helsinki_zho_r2.png": "image/png",
    "helsinki_pixel_mask.png": "image/png",
    "qingdao_area4_rgb.webp": "image/webp",
    "qingdao_area4_gt.webp": "image/webp",
    "qingdao_area4_M.webp": "image/webp",
    "qingdao_area4_S.webp": "image/webp",
    "qingdao_area4_W.webp": "image/webp",
    "qingdao_area4_uRGB.webp": "image/webp",
    "qingdao_area4_uA.webp": "image/webp",
    "qingdao_area4_uW.webp": "image/webp",
    "qingdao_area4_uGT.webp": "image/webp",
    "qingdao_area4_udelta.webp": "image/webp",
    "qingdao_area4_udelta_mask.png": "image/png",
    "longhua_area23_rgb.webp": "image/webp",
    "longhua_area23_gt.webp": "image/webp",
    "longhua_area23_M.webp": "image/webp",
    "longhua_area23_S.webp": "image/webp",
    "longhua_area23_W.webp": "image/webp",
    "wuhu_area38_rgb.webp": "image/webp",
    "wuhu_area38_gt.webp": "image/webp",
    "wuhu_area38_M.webp": "image/webp",
    "wuhu_area38_S.webp": "image/webp",
    "wuhu_area38_W.webp": "image/webp",
}
SCENES = ("qingdao_area4", "longhua_area23", "wuhu_area38")
ELEVS = (35, 62)
MODES = ("rgb", "M", "S", "A", "delta", "W", "gt")


def optimize_webp_bytes(path: Path, max_w: int, quality: int) -> bytes:
    with Image.open(path) as im:
        if im.width > max_w:
            nh = round(im.height * (max_w / im.width))
            im = im.resize((max_w, nh), Image.LANCZOS)
        buf = io.BytesIO()
        im.save(buf, format="WEBP", quality=quality, method=4)
        return buf.getvalue()


def build_offline_html(out_path: Path, view_width: int = 720, view_quality: int = 72) -> dict[str, int | float | str]:
    # Hard compliance assertion: no point cloud binaries may exist in docs/assets
    forbidden = list((DOCS_DIR / "assets").glob("*.bin")) + list((DOCS_DIR / "assets").glob("*.dav"))
    assert not forbidden, f"COMPLIANCE VIOLATION: forbidden point-cloud files found: {forbidden}"

    html = (DOCS_DIR / "index.html").read_text(encoding="utf-8")
    css = (DOCS_DIR / "styles.css").read_text(encoding="utf-8")
    webgl_js = (DOCS_DIR / "webgl3d.js").read_text(encoding="utf-8")
    app_js = (DOCS_DIR / "app.js").read_text(encoding="utf-8")

    assets_dir = DOCS_DIR / "assets"
    views_dir = DOCS_DIR / "views"
    inlined_imgs: dict[str, str] = {}

    for fname, mime in USED_ASSETS.items():
        p = assets_dir / fname
        b64 = base64.b64encode(p.read_bytes()).decode("ascii")
        inlined_imgs[f"assets/{fname}"] = f"data:{mime};base64,{b64}"

    n_views = 0
    for sc in SCENES:
        for az in range(12):
            for el in ELEVS:
                for m in MODES:
                    rel = f"views/{sc}-{az}-{el}-{m}.webp"
                    p = views_dir / f"{sc}-{az}-{el}-{m}.webp"
                    if not p.exists():
                        continue
                    raw = optimize_webp_bytes(p, max_w=view_width, quality=view_quality)
                    inlined_imgs[rel] = "data:image/webp;base64," + base64.b64encode(raw).decode("ascii")
                    n_views += 1

    html = html.replace('<link rel="stylesheet" href="styles.css">', f"<style>\n{css}\n</style>")
    payload_script = f"<script>window.INLINED_ASSETS = {json.dumps(inlined_imgs, separators=(',', ':'))};</script>"
    html = html.replace('<script src="webgl3d.js"></script>', f"{payload_script}\n<script>\n{webgl_js}\n</script>")
    html = html.replace('<script src="app.js"></script>', f"<script>\n{app_js}\n</script>")

    def _sub_img(match: re.Match) -> str:
        rel = match.group(1)
        return f'src="{inlined_imgs.get(rel, rel)}"'

    html = re.sub(r'src="(assets/[^"]+)"', _sub_img, html)

    assert not re.search(r'<(?:script|link)\b[^>]+(?:src|href)="https?://', html, re.I), (
        "External script/stylesheet dependency detected!"
    )
    assert "INLINED_BINS" not in html and "cloud_qingdao" not in html, (
        "COMPLIANCE VIOLATION: reference to UrbanBIS .bin cloud detected in HTML!"
    )

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(html, encoding="utf-8")
    return {
        "output": str(out_path),
        "n_static_illustrations": len(USED_ASSETS),
        "n_turntable_views": n_views,
        "n_third_party_point_clouds": 0,
        "bytes": out_path.stat().st_size,
        "mib": round(out_path.stat().st_size / (1024 * 1024), 2),
    }


def main() -> None:
    ap = argparse.ArgumentParser(description="Build license-compliant standalone offline DA-OVMap Studio HTML.")
    ap.add_argument(
        "--out",
        type=Path,
        default=DOCS_DIR.parent / "DA-OVMap_Interactive_Visualizer.html",
    )
    ap.add_argument("--view-width", type=int, default=720)
    ap.add_argument("--view-quality", type=int, default=72)
    args = ap.parse_args()
    print(json.dumps(build_offline_html(args.out, args.view_width, args.view_quality), indent=2))


if __name__ == "__main__":
    main()
