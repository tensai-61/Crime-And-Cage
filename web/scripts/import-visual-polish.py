#!/usr/bin/env python3
"""Import layered task screens, cosmetics v2, cage-drop kill art, and patch Farm pool tiles."""
from __future__ import annotations

import json
import math
import os
import shutil
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageEnhance

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / "public" / "art"
SRC = Path("/tmp/cc-assets")
CHARS = ART / "chars"
OV = CHARS / "ov"


def webp(im: Image.Image, dest: Path, quality: int = 86) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    im = im.convert("RGBA")
    im.save(dest, "WEBP", quality=quality, method=6)


def copy_manifest(src: Path, dest: Path) -> dict:
    dest.parent.mkdir(parents=True, exist_ok=True)
    data = json.loads(src.read_text())
    dest.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    return data


def import_layered(kind: str, src_root: Path) -> list[str]:
    ids = []
    out_root = ART / "tasks" / "layered" / kind
    if out_root.exists():
        shutil.rmtree(out_root)
    for d in sorted(p for p in src_root.iterdir() if p.is_dir() and (p / "manifest.json").exists()):
        ids.append(d.name)
        man = copy_manifest(d / "manifest.json", out_root / d.name / "manifest.json")
        webp(Image.open(d / "bg.png"), out_root / d.name / "bg.webp", 84)
        items = d / "items"
        if items.exists():
            for p in sorted(items.glob("*.png")):
                webp(Image.open(p), out_root / d.name / "items" / (p.stem + ".webp"), 90)
        for fg in man.get("foregroundLayers") or []:
            fp = d / fg["file"]
            if fp.exists():
                webp(Image.open(fp), out_root / d.name / Path(fg["file"]).with_suffix(".webp").name, 90)
        # leftover fg files not listed
        for p in d.glob("fg-*.png"):
            dest = out_root / d.name / (p.stem + ".webp")
            if not dest.exists():
                webp(Image.open(p), dest, 90)
    return ids


def import_kill() -> None:
    src = SRC / "kill-animations" / "02-cage-drop"
    dest = ART / "kill" / "02-cage-drop"
    if dest.exists():
        shutil.rmtree(dest)
    copy_manifest(src / "manifest.json", dest / "manifest.json")
    webp(Image.open(src / "bg.png"), dest / "bg.webp", 84)
    for p in sorted((src / "items").glob("*.png")):
        webp(Image.open(p), dest / "items" / (p.stem + ".webp"), 90)


def paste_overlay(src: Path, dest: Path) -> None:
    im = Image.open(src).convert("RGBA")
    if im.size != (512, 512):
        canvas = Image.new("RGBA", (512, 512), (0, 0, 0, 0))
        canvas.paste(im, (0, 0), im)
        im = canvas
    dest.parent.mkdir(parents=True, exist_ok=True)
    im.save(dest, "PNG")


def import_cosmetics() -> None:
    skins = SRC / "skins-v2"
    mapping = {
        "base-hats": {
            "hat.cap": "ov/hen_hat_cap.png",
            "hat.crown": "ov/hen_hat_crown.png",
            "hat.straw": "ov/hen_hat_straw.png",
            "hat.tophat": "ov/hen_hat_tophat.png",
        },
        "base-pants": {
            "pants.jeans": "ov/hen_pants_jeans.png",
            "pants.overalls": "ov/hen_pants_overalls.png",
            "pants.shorts": "ov/hen_pants_shorts.png",
        },
        "base-glasses": {
            "glasses.round": "ov/hen_glasses_round.png",
            "glasses.shades": "ov/hen_glasses_shades.png",
            "glasses.star": "ov/hen_glasses_star.png",
        },
        "base-skins": {
            "skin.shiny": "ov/hen_skin_shiny.png",
            "skin.spots": "ov/hen_skin_spots.png",
            "skin.stripes": "ov/hen_skin_stripes.png",
        },
        "base-pets": {
            "pet.chick": "ov/pet_chick_hen.png",
            "pet.egg": "ov/pet_egg_hen.png",
            "pet.worm": "ov/pet_worm_hen.png",
        },
        "detective": {
            "hat.detectiveDeerstalker": "ov/hen_hat_detectiveDeerstalker.png",
            "glasses.detectiveMonocle": "ov/hen_glasses_detectiveMonocle.png",
            "pants.detectiveTrenchcoat": "ov/hen_pants_detectiveTrenchcoat.png",
        },
        "pirate": {
            "hat.pirateBandana": "ov/hen_hat_pirateBandana.png",
            "glasses.pirateEyepatch": "ov/hen_glasses_pirateEyepatch.png",
            "pants.pirateCaptain": "ov/hen_pants_pirateCaptain.png",
        },
    }
    hen_files: dict[str, Path] = {}
    for folder, items in mapping.items():
        for key, rel in items.items():
            src = skins / folder / rel
            dest_name = Path(rel).name
            paste_overlay(src, OV / dest_name)
            hen_files[key] = OV / dest_name
            # reuse hen-aligned 512 art for rooster/chick so reveal screens stay consistent
            slot, name = key.split(".", 1)
            if slot == "pet":
                for kind in ("rooster", "chick"):
                    alt = OV / f"pet_{name}_{kind}.png"
                    if alt.exists() or True:
                        paste_overlay(src, alt)
            else:
                prefix = {"hat": "hat", "pants": "pants", "glasses": "glasses", "skin": "skin"}[slot]
                for kind in ("rooster", "chick"):
                    paste_overlay(src, OV / f"{kind}_{prefix}_{name}.png")

    # pirate bandana also refreshes the existing shop bandana
    paste_overlay(skins / "pirate" / "ov/hen_hat_pirateBandana.png", OV / "hen_hat_bandana.png")
    paste_overlay(skins / "pirate" / "ov/hen_hat_pirateBandana.png", OV / "rooster_hat_bandana.png")
    paste_overlay(skins / "pirate" / "ov/hen_hat_pirateBandana.png", OV / "chick_hat_bandana.png")

    # pet icons + sheets from v2 stills
    pets_dir = ART / "pets"
    stills = {
        "chick": skins / "base-pets" / "pet-chick.png",
        "egg": skins / "base-pets" / "pet-egg.png",
        "worm": skins / "base-pets" / "pet-worm.png",
    }
    for pid, src in stills.items():
        im = Image.open(src).convert("RGBA")
        icon = im.copy()
        icon.thumbnail((128, 128), Image.Resampling.LANCZOS)
        canvas = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
        canvas.paste(icon, ((128 - icon.width) // 2, (128 - icon.height) // 2), icon)
        canvas.save(pets_dir / f"{pid}-icon.png")
        sheet = Image.new("RGBA", (256 * 6, 256), (0, 0, 0, 0))
        pet = im.copy()
        pet.thumbnail((210, 210), Image.Resampling.LANCZOS)
        for i, bob in enumerate((0, -4, 0, -8, -2, -10)):
            frame = Image.new("RGBA", (256, 256), (0, 0, 0, 0))
            x = (256 - pet.width) // 2
            y = 240 - pet.height + bob
            # ground shadow
            sh = Image.new("RGBA", (256, 256), (0, 0, 0, 0))
            d = ImageDraw.Draw(sh)
            d.ellipse((78, 228, 178, 248), fill=(0, 0, 0, 70))
            frame.alpha_composite(sh)
            frame.paste(pet, (x, y), pet)
            sheet.paste(frame, (i * 256, 0), frame)
        sheet.save(pets_dir / f"{pid}-sheet.png")


WALK = {
    "idle": {"cx": 256, "cy": 256, "rot": 0, "sx": 1, "sy": 1},
    "walk0": {"cx": 256, "cy": 246, "rot": -3, "sx": 1.0, "sy": 1.0},
    "walk1": {"cx": 256, "cy": 256, "rot": 0, "sx": 1.025, "sy": 0.975},
    "walk2": {"cx": 256, "cy": 250, "rot": 3, "sx": 1.0, "sy": 1.0},
    "walk3": {"cx": 256, "cy": 256, "rot": 0, "sx": 0.975, "sy": 1.025},
}


def overlay_entry(file: str, layer: str, hides: bool = False) -> dict:
    e = {"file": file, "x": 0, "y": 0, "w": 512, "h": 512, "layer": layer, "frames": WALK}
    if hides:
        e["hidesComb"] = True
    return e


def patch_characters() -> None:
    path = CHARS / "characters.json"
    data = json.loads(path.read_text())
    updates = {
        "hat.cap": ("ov/{k}_hat_cap.png", "top", True),
        "hat.crown": ("ov/{k}_hat_crown.png", "top", True),
        "hat.straw": ("ov/{k}_hat_straw.png", "top", True),
        "hat.tophat": ("ov/{k}_hat_tophat.png", "top", True),
        "hat.bandana": ("ov/{k}_hat_bandana.png", "top", True),
        "pants.jeans": ("ov/{k}_pants_jeans.png", "body", False),
        "pants.overalls": ("ov/{k}_pants_overalls.png", "body", False),
        "pants.shorts": ("ov/{k}_pants_shorts.png", "body", False),
        "glasses.round": ("ov/{k}_glasses_round.png", "top", False),
        "glasses.shades": ("ov/{k}_glasses_shades.png", "top", False),
        "glasses.star": ("ov/{k}_glasses_star.png", "top", False),
        "skin.shiny": ("ov/{k}_skin_shiny.png", "body", False),
        "skin.spots": ("ov/{k}_skin_spots.png", "body", False),
        "skin.stripes": ("ov/{k}_skin_stripes.png", "body", False),
        "hat.detectiveDeerstalker": ("ov/{k}_hat_detectiveDeerstalker.png", "top", True),
        "glasses.detectiveMonocle": ("ov/{k}_glasses_detectiveMonocle.png", "top", False),
        "pants.detectiveTrenchcoat": ("ov/{k}_pants_detectiveTrenchcoat.png", "body", False),
        "hat.pirateBandana": ("ov/{k}_hat_pirateBandana.png", "top", True),
        "glasses.pirateEyepatch": ("ov/{k}_glasses_pirateEyepatch.png", "top", False),
        "pants.pirateCaptain": ("ov/{k}_pants_pirateCaptain.png", "body", False),
    }
    for kind in ("hen", "rooster", "chick"):
        ov = data["overlays"].setdefault(kind, {})
        for key, (tmpl, layer, hides) in updates.items():
            ov[key] = overlay_entry(tmpl.format(k=kind), layer, hides)
        for pet in ("chick", "egg", "worm"):
            ov[f"pet.{pet}"] = overlay_entry(f"ov/pet_{pet}_{kind}.png", "pet", False)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")


def patch_catalog() -> None:
    path = ROOT / "src" / "shared" / "data" / "catalog.json"
    data = json.loads(path.read_text())
    ids = {i["id"] for i in data["items"]}
    extra = [
        {"id": "hat.detectiveDeerstalker", "slot": "hat", "rarity": "epic", "nameTr": "Dedektif Şapkası", "nameEn": "Detective Hat", "purchasable": True, "source": "shop", "priceSaman": 420},
        {"id": "glasses.detectiveMonocle", "slot": "glasses", "rarity": "rare", "nameTr": "Dedektif Monoklü", "nameEn": "Detective Monocle", "purchasable": True, "source": "shop", "priceSaman": 280},
        {"id": "pants.detectiveTrenchcoat", "slot": "pants", "rarity": "epic", "nameTr": "Dedektif Trençkotu", "nameEn": "Detective Trenchcoat", "purchasable": True, "source": "shop", "priceSaman": 460},
        {"id": "hat.pirateBandana", "slot": "hat", "rarity": "rare", "nameTr": "Korsan Bandanası", "nameEn": "Pirate Bandana", "purchasable": True, "source": "shop", "priceSaman": 260},
        {"id": "glasses.pirateEyepatch", "slot": "glasses", "rarity": "rare", "nameTr": "Korsan Göz Bandı", "nameEn": "Pirate Eyepatch", "purchasable": True, "source": "shop", "priceSaman": 240},
        {"id": "pants.pirateCaptain", "slot": "pants", "rarity": "epic", "nameTr": "Korsan Kaptan Ceketi", "nameEn": "Pirate Captain Coat", "purchasable": True, "source": "shop", "priceSaman": 480},
    ]
    for it in extra:
        if it["id"] not in ids:
            data["items"].append(it)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")


def sample(im: Image.Image, x: int, y: int) -> tuple[int, int, int]:
    x = max(0, min(im.width - 1, x))
    y = max(0, min(im.height - 1, y))
    p = im.getpixel((x, y))
    return p[:3]


def inpaint_rect(im: Image.Image, box: tuple[int, int, int, int], src_dx: int, src_dy: int) -> None:
    x0, y0, x1, y1 = box
    patch = im.crop((x0 + src_dx, y0 + src_dy, x1 + src_dx, y1 + src_dy))
    im.paste(patch, (x0, y0))


def draw_grate(im: Image.Image, cx: int, cy: int, scale: float = 1.0) -> None:
    w, h = int(78 * scale), int(62 * scale)
    grate = Image.new("RGBA", (w + 8, h + 8), (0, 0, 0, 0))
    d = ImageDraw.Draw(grate)
    d.rounded_rectangle((2, 2, w + 5, h + 5), radius=8, fill=(92, 98, 108, 255), outline=(48, 52, 58, 255), width=3)
    d.rounded_rectangle((8, 8, w - 1, h - 1), radius=5, fill=(38, 42, 48, 255))
    for i in range(4):
        x = 16 + i * ((w - 24) / 3)
        d.line((x, 12, x, h - 6), fill=(168, 174, 184, 255), width=3)
    for i in range(3):
        y = 16 + i * ((h - 24) / 2)
        d.line((12, y, w - 4, y), fill=(150, 156, 166, 255), width=3)
    im.paste(grate, (int(cx - grate.width / 2), int(cy - grate.height / 2)), grate)


def patch_pool_tile(path: Path, hi: bool) -> None:
    im = Image.open(path).convert("RGBA")
    k = 1.0 if hi else 0.5
    # tile c3_r1 world origin (6144, 2048); only this tile contains Havuz
    # 1) floating duplicate grate in the void / roof
    fx0, fy0, fx1, fy1 = [int(v * k) for v in (1188, 70, 1368, 230)]
    # cover with nearby roof pixels
    roof = im.crop((int(1368 * k), int(70 * k), int(1520 * k), int(230 * k)))
    roof = roof.resize((fx1 - fx0, fy1 - fy0), Image.Resampling.BICUBIC)
    im.paste(roof, (fx0, fy0))

    # 2) angled grate overlapping the wall corner: cover with wood + wall, then stamp aligned grate on the deck
    ax0, ay0, ax1, ay1 = [int(v * k) for v in (1188, 860, 1360, 1020)]
    wood = im.crop((int(980 * k), int(860 * k), int(1152 * k), int(1020 * k))).resize((ax1 - ax0, ay1 - ay0), Image.Resampling.BICUBIC)
    im.paste(wood, (ax0, ay0))
    # restore a bit of the white brick wall under the old grate
    wall = im.crop((int(1368 * k), int(900 * k), int(1480 * k), int(1040 * k)))
    im.paste(wall.resize((int(90 * k), int(120 * k)), Image.Resampling.BICUBIC), (int(1288 * k), int(900 * k)))

    # official Havuz vent: world (7434, 2964) -> local (1290, 916)
    draw_grate(im, int(1290 * k), int(916 * k), scale=k)

    # 3) jagged white seam along the diagonal wooden edge
    px = im.load()
    w, h = im.size
    for y in range(int(860 * k), min(h, int(1500 * k))):
        for x in range(int(1240 * k), min(w, int(1480 * k))):
            r, g, b, a = px[x, y]
            if r > 210 and g > 210 and b > 200:
                # replace with nearby wood or stone
                nx, ny = max(0, x - int(18 * k)), y
                rr, gg, bb, aa = px[nx, ny]
                if rr > 210 and gg > 210:
                    nx, ny = x, min(h - 1, y + int(16 * k))
                    rr, gg, bb, aa = px[nx, ny]
                px[x, y] = (rr, gg, bb, 255)

    # 4) faint rectangular floor patches: slight blur blend on deck
    deck = im.crop((int(40 * k), int(430 * k), int(1240 * k), int(980 * k)))
    soft = deck.filter(ImageFilter.SMOOTH_MORE)
    im.paste(Image.blend(deck, soft, 0.28), (int(40 * k), int(430 * k)))

    # 5) stone wall vertical join near left of this tile
    join_x = int(8 * k)
    for y in range(0, int(220 * k)):
        for dx in range(-int(6 * k), int(7 * k)):
            x = join_x + dx
            if 0 <= x < w:
                l = sample(im, max(0, x - 8), y)
                rgt = sample(im, min(w - 1, x + 8), y)
                t = (dx + 6 * k) / max(1, 12 * k)
                px[x, y] = tuple(int(l[i] * (1 - t) + rgt[i] * t) for i in range(3)) + (255,)

    rgb = im.convert("RGB")
    rgb.save(path, "WEBP", quality=92, method=6)


def inpaint(im: Image.Image, box: tuple[int, int, int, int], radius: int = 10) -> None:
    px = im.load(); w, h = im.size
    x0, y0, x1, y1 = box
    for y in range(y0, y1):
        for x in range(x0, x1):
            samples = []
            for dy in range(-radius, radius + 1, 2):
                for dx in range(-radius, radius + 1, 2):
                    nx, ny = x + dx, y + dy
                    if nx < x0 or nx >= x1 or ny < y0 or ny >= y1:
                        if 0 <= nx < w and 0 <= ny < h:
                            samples.append(px[nx, ny])
            if samples:
                rs = sorted(s[0] for s in samples); gs = sorted(s[1] for s in samples); bs = sorted(s[2] for s in samples)
                m = len(samples) // 2
                px[x, y] = (rs[m], gs[m], bs[m], 255 if len(samples[0]) < 4 else samples[m][3])


def patch_pool_tile(path: Path, hi: bool) -> None:
    im = Image.open(path).convert("RGBA")
    k = 1.0 if hi else 0.5
    inpaint(im, tuple(int(v * k) for v in (1195, 55, 1365, 195)), radius=max(8, int(14 * k)))
    inpaint(im, tuple(int(v * k) for v in (1188, 860, 1368, 1035)), radius=max(8, int(16 * k)))
    px = im.load(); w, h = im.size
    for y in range(int(860 * k), min(h, int(1500 * k))):
        for x in range(int(1260 * k), min(w, int(1500 * k))):
            r, g, b, a = px[x, y]
            if r > 215 and g > 215 and b > 205:
                src = px[max(0, x - int(22 * k)), y]
                if src[0] > 210:
                    src = px[x, min(h - 1, y + int(18 * k))]
                px[x, y] = src
    draw_grate(im, int(1238 * k), int(905 * k), scale=k)
    box = tuple(int(v * k) for v in (40, 430, 1180, 860))
    deck = im.crop(box)
    im.paste(Image.blend(deck, deck.filter(ImageFilter.SMOOTH), 0.18), box[:2])
    im.convert("RGB").save(path, "WEBP", quality=92, method=4)


def patch_farm_pool() -> None:
    for tier, hi in (("hi", True), ("lo", False)):
        p = ART / "map-v5" / tier / "c3_r1.webp"
        if p.exists():
            patch_pool_tile(p, hi)
        p2 = ART / "map-v5" / tier / "c3_r2.webp"
        if p2.exists():
            im = Image.open(p2).convert("RGBA")
            k = 1.0 if hi else 0.5
            inpaint(im, tuple(int(v * k) for v in (1280, 0, 1520, 80)), radius=max(6, int(12 * k)))
            im.convert("RGB").save(p2, "WEBP", quality=92, method=4)


def write_index(farm_ids: list[str], mars_ids: list[str]) -> None:
    idx = {"farm": farm_ids, "mars": mars_ids, "kill": ["02-cage-drop"]}
    (ART / "tasks" / "layered" / "index.json").write_text(json.dumps(idx, indent=2) + "\n")


def main() -> None:
    farm = import_layered("farm", SRC / "farm")
    mars = import_layered("mars", SRC / "mars")
    import_kill()
    import_cosmetics()
    patch_characters()
    patch_catalog()
    patch_farm_pool()
    write_index(farm, mars)
    print("farm", len(farm), farm)
    print("mars", len(mars), mars)
    print("done")


if __name__ == "__main__":
    main()
