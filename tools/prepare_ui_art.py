"""Prepare gpt-image-2 generated UI atlases and menu backdrop for the game.

Source files (generated with gpt-image-2 through the imagegen CLI):
  marketing/imagegen/ui/ui_icons_atlas.png      4x3 hub navigation icons on flat #FF00FF
  marketing/imagegen/ui/school_emblems_atlas.png 3x2 main-school emblems on flat #FF00FF
  marketing/imagegen/ui/resource_icons_atlas.png 2x2 currency/resource icons on flat #FF00FF
  marketing/imagegen/ui/menu_bg.png              2:3 menu background illustration

Outputs:
  assets/resources/ui/*.png     transparent icon PNGs (keep raw files for Cocos import)
  assets/resources/art/menu_bg.jpg
  marketing/imagegen/ui/preview_ui_icons.jpg / preview_school_emblems.jpg / preview_resources.jpg
  marketing/imagegen/ui/ui-assets.json
"""
from __future__ import annotations

import json
import math
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC_DIR = ROOT / "marketing" / "imagegen" / "ui"
OUT_UI = ROOT / "assets" / "resources" / "ui"
OUT_ART = ROOT / "assets" / "resources" / "art"
OUT_UI.mkdir(parents=True, exist_ok=True)
OUT_ART.mkdir(parents=True, exist_ok=True)

KEY = (255, 0, 255)

ATLASES = [
    {
        "source": "ui_icons_atlas.png",
        "cols": 4,
        "rows": 4,
        "size": 144,
        "preview": "preview_ui_icons.jpg",
        "names": [
            "icon_levels",
            "icon_daily",
            "icon_dungeon",
            "icon_box",
            "icon_artifact",
            "icon_cultivation",
            "icon_talent",
            "icon_codex",
            "icon_signin",
            "icon_home",
            "icon_chest",
            "icon_ach",
            "icon_help",
            "icon_settings",
            "icon_start",
            "avatar_master",
        ],
    },
    {
        "source": "school_emblems_atlas.png",
        "cols": 3,
        "rows": 2,
        "size": 240,
        "preview": "preview_school_emblems.jpg",
        "names": [
            "school_shoot_01",
            "school_shoot_02",
            "school_shoot_03",
            "school_shoot_04",
            "school_summon_01",
            "school_summon_02",
        ],
    },
    {
        "source": "resource_icons_atlas.png",
        "cols": 2,
        "rows": 2,
        "size": 112,
        "preview": "preview_resources.jpg",
        "names": ["res_coin", "res_jade", "res_mat", "res_book"],
    },
]


def smoothstep(v: float) -> float:
    v = max(0.0, min(1.0, v))
    return v * v * (3.0 - 2.0 * v)


def clamp8(v: float) -> int:
    return max(0, min(255, int(round(v))))


def estimate_key(cell: Image.Image) -> tuple[int, float]:
    """Sample the flat background colour from cell borders; return (r,g,b) median and key dominance."""
    rgb = cell.convert("RGB")
    w, h = rgb.size
    samples = []
    step = max(1, w // 24)
    for x in range(0, w, step):
        samples.append(rgb.getpixel((x, 1)))
        samples.append(rgb.getpixel((x, h - 2)))
    for y in range(0, h, step):
        samples.append(rgb.getpixel((1, y)))
        samples.append(rgb.getpixel((w - 2, y)))

    def median(vals):
        vals = sorted(vals)
        return vals[len(vals) // 2]

    kr = median([s[0] for s in samples])
    kg = median([s[1] for s in samples])
    kb = median([s[2] for s in samples])
    return (kr, kg, kb), float(min(kr, kb) - kg)


def cutout_magenta(cell: Image.Image) -> Image.Image:
    """Remove the flat magenta-family key (colour estimated per cell) and despill antialiased edges."""
    rgb = cell.convert("RGB")
    key, m_key = estimate_key(rgb)
    lo = max(26.0, m_key * 0.22)
    hi = max(lo + 45.0, m_key * 0.75)
    px = rgb.load()
    w, h = rgb.size
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    op = out.load()
    for y in range(h):
        for x in range(w):
            r, g, b = px[x, y]
            m = min(r, b) - g
            if m >= hi:
                op[x, y] = (0, 0, 0, 0)
                continue
            a = 1.0 if m <= lo else 1.0 - smoothstep((m - lo) / (hi - lo))
            if a <= 0.02:
                op[x, y] = (0, 0, 0, 0)
                continue
            if a < 0.995:
                nr = clamp8((r - key[0] * (1.0 - a)) / a)
                ng = clamp8((g - key[1] * (1.0 - a)) / a)
                nb = clamp8((b - key[2] * (1.0 - a)) / a)
                spill = min(nr, nb) - ng
                if spill > 24:
                    cap = ng + 24
                    nr = min(nr, cap)
                    nb = min(nb, cap)
                op[x, y] = (nr, ng, nb, clamp8(a * 255.0))
            else:
                spill = m
                if spill > lo * 0.8:
                    cap = g + int(lo * 0.8)
                    op[x, y] = (min(r, cap), g, min(b, cap), 255)
                else:
                    op[x, y] = (r, g, b, 255)
    return out


def square_icon(tile: Image.Image, target: int) -> Image.Image:
    alpha = tile.getchannel("A")
    mask = alpha.point(lambda v: 255 if v > 18 else 0)
    bbox = mask.getbbox()
    if not bbox:
        raise RuntimeError("empty cell after chroma removal")
    left, top, right, bottom = bbox
    cropped = tile.crop((left, top, right, bottom))
    side = max(cropped.width, cropped.height)
    pad = max(4, int(side * 0.06))
    canvas_side = side + pad * 2
    canvas = Image.new("RGBA", (canvas_side, canvas_side), (0, 0, 0, 0))
    canvas.paste(cropped, ((canvas_side - cropped.width) // 2, (canvas_side - cropped.height) // 2), cropped)
    resized = canvas.resize((target, target), Image.Resampling.LANCZOS)
    # Palette PNG (alpha preserved) keeps the WeChat main package well below 4 MiB.
    return resized.quantize(colors=128, method=Image.Quantize.FASTOCTREE)


def make_contact_sheet(paths: list[Path], cols: int, out_path: Path) -> None:
    icon_px = 128
    rows = math.ceil(len(paths) / cols)
    sheet = Image.new("RGB", (cols * (icon_px + 16) + 16, rows * (icon_px + 16) + 16), "#efe4cf")
    for i, p in enumerate(paths):
        im = Image.open(p).convert("RGBA")
        im.thumbnail((icon_px, icon_px), Image.Resampling.LANCZOS)
        cx = 16 + (i % cols) * (icon_px + 16) + (icon_px - im.width) // 2
        cy = 16 + (i // cols) * (icon_px + 16) + (icon_px - im.height) // 2
        sheet.paste(im, (cx, cy), im)
    sheet.save(out_path, quality=92)


def resolve_source(name: str) -> Path:
    stem = Path(name).stem
    for ext in (".png", ".webp", ".jpg"):
        candidate = SRC_DIR / f"{stem}{ext}"
        if candidate.exists():
            return candidate
    raise FileNotFoundError(name)


def read_source_meta() -> dict:
    meta_path = SRC_DIR / "source.json"
    if meta_path.exists():
        try:
            return json.loads(meta_path.read_text(encoding="utf-8"))
        except Exception:
            return {}
    return {}


def main() -> None:
    source_meta = read_source_meta()
    summary = {
        "generator": source_meta.get("generator")
        or source_meta.get("actualGenerator")
        or "tools.generate_image / opencode/gemini-nano-banana-2.1#high",
        "method": "flat #FF00FF chroma key + local soft-matte alpha extraction + square pad + LANCZOS downscale",
        "atlases": [],
        "files": [],
    }
    for atlas in ATLASES:
        src = resolve_source(atlas["source"])
        img = Image.open(src).convert("RGB")
        cw, ch = img.size
        cols, rows = atlas["cols"], atlas["rows"]
        names = atlas["names"]
        assert cols * rows == len(names), atlas
        written: list[Path] = []
        for idx, name in enumerate(names):
            col, row = idx % cols, idx // cols
            x0 = round(col * cw / cols)
            x1 = round((col + 1) * cw / cols)
            y0 = round(row * ch / rows)
            y1 = round((row + 1) * ch / rows)
            cell = img.crop((x0, y0, x1, y1))
            rgba = cutout_magenta(cell)
            target_size = 192 if name == "avatar_master" else atlas["size"]
            icon = square_icon(rgba, target_size)
            out_path = OUT_UI / f"{name}.png"
            icon.save(out_path, optimize=True)
            written.append(out_path)
            summary["files"].append({"file": f"assets/resources/ui/{name}.png", "size": target_size, "bytes": out_path.stat().st_size})
        preview = SRC_DIR / atlas["preview"]
        make_contact_sheet(written, cols, preview)
        summary["atlases"].append(
            {
                "source": f"marketing/imagegen/ui/{src.name}",
                "sourceSize": [cw, ch],
                "grid": [cols, rows],
                "cells": names,
                "preview": f"marketing/imagegen/ui/{atlas['preview']}",
            }
        )
        print(f"{src.name}: {len(written)} icons from {cw}x{ch}")

    def export_crop(stem: str, out_name: str, target_w: int, target_h: int, quality: int, key: str) -> None:
        try:
            src = resolve_source(stem)
        except FileNotFoundError:
            print(f"{stem} missing, skipped")
            return
        bg = Image.open(src).convert("RGB")
        aspect = target_w / target_h
        sw, sh = bg.size
        crop_w, crop_h = (round(sh * aspect), sh) if sw / sh > aspect else (sw, round(sw / aspect))
        left = (sw - crop_w) // 2
        top = (sh - crop_h) // 2
        bg = bg.crop((left, top, left + crop_w, top + crop_h)).resize((target_w, target_h), Image.Resampling.LANCZOS)
        out_path = OUT_ART / out_name
        bg.save(out_path, quality=quality, optimize=True)
        summary[key] = {
            "source": f"marketing/imagegen/ui/{src.name}",
            "sourceSize": [sw, sh],
            "file": f"assets/resources/art/{out_name}",
            "size": [target_w, target_h],
            "bytes": out_path.stat().st_size,
        }
        print(f"{src.name} -> {out_name} {target_w}x{target_h} {out_path.stat().st_size} bytes")

    export_crop("menu_bg", "menu_bg.jpg", 800, 1424, 86, "menuBackground")
    export_crop("lobby_bg", "lobby_bg.jpg", 800, 1424, 84, "lobbyBackground")
    for idx in (1, 2, 3):
        export_crop(f"stage_ch{idx}", f"stage_ch{idx}.jpg", 480, 600, 84, f"stageChapter{idx}")

    (SRC_DIR / "ui-assets.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({"files": len(summary["files"]), "totalBytes": sum(f["bytes"] for f in summary["files"])}, ensure_ascii=False))


if __name__ == "__main__":
    main()
