#!/usr/bin/env python3
"""Rebuild Farm Pool corner tiles from the original art and move the two misplaced vents."""
from __future__ import annotations

import shutil
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / "public" / "art" / "map-v5"
BACKUP = Path("/tmp/map-backup")

NEW = {10: (7240, 2340), 6: (7300, 2868)}
SOURCE_VENT = (6051, 2115)


def load_mosaic(tier: str) -> np.ndarray:
    side = 2048 if tier == "hi" else 1024
    mos = np.zeros((side * 3, side * 4, 3), np.uint8)
    for c in range(4):
        for r in range(3):
            im = np.array(Image.open(BACKUP / tier / f"c{c}_r{r}.webp").convert("RGB"))
            mos[r * side : (r + 1) * side, c * side : (c + 1) * side] = im
    return mos


def save_hi(mos: np.ndarray) -> None:
    for c, r in ((3, 0), (3, 1), (3, 2)):
        tile = mos[r * 2048 : (r + 1) * 2048, c * 2048 : (c + 1) * 2048]
        Image.fromarray(tile).save(ART / "hi" / f"c{c}_r{r}.webp", "WEBP", quality=92, method=6)
        lo = Image.fromarray(tile).resize((1024, 1024), Image.Resampling.LANCZOS)
        lo.save(ART / "lo" / f"c{c}_r{r}.webp", "WEBP", quality=92, method=6)


def restore_untouched() -> None:
    for tier in ("hi", "lo"):
        shutil.copy2(BACKUP / tier / "c2_r1.webp", ART / tier / "c2_r1.webp")


def is_glass(px) -> bool:
    r, g, b = (int(v) for v in px)
    return b > 150 and g > 135 and (b - r) > 8 and (r + g + b) > 440


def is_wood(px) -> bool:
    r, g, b = (int(v) for v in px)
    return r > 125 and r > g + 24 and r > b + 45 and b < 100 and g > 45


def is_orange(px) -> bool:
    r, g, b = (int(v) for v in px)
    return r > 170 and 75 < g < 180 and b < 100 and r > g + 28


def is_cream(px) -> bool:
    r, g, b = (int(v) for v in px)
    return r > 205 and g > 185 and b > 150 and abs(r - g) < 45


def is_brown(px) -> bool:
    r, g, b = (int(v) for v in px)
    return r > g + 6 and r > b + 8 and 32 < r < 150 and b < 95


def is_metal(px) -> bool:
    r, g, b = (int(v) for v in px)
    sat = max(r, g, b) - min(r, g, b)
    val = (r + g + b) / 3.0
    if is_glass(px) or is_wood(px) or is_orange(px) or is_cream(px) or is_brown(px):
        return False
    return (sat < 38 and 50 < val < 220) or (val < 55 and sat < 42)


def grate_mask(img: np.ndarray, cx: int, cy: int, rx: int, ry: int) -> np.ndarray:
    h, w = img.shape[:2]
    mask = np.zeros((h, w), np.uint8)
    x0, x1 = max(0, cx - rx - 10), min(w, cx + rx + 10)
    y0, y1 = max(0, cy - ry - 12), min(h, cy + ry + 14)
    yy, xx = np.mgrid[y0:y1, x0:x1]
    diamond = (np.abs(xx - cx) / float(rx) + np.abs(yy - cy) / float(ry)) <= 1.06
    metal = np.zeros((y1 - y0, x1 - x0), np.uint8)
    allow = np.zeros_like(metal)
    for j in range(y1 - y0):
        for i in range(x1 - x0):
            if not diamond[j, i]:
                continue
            px = img[y0 + j, x0 + i]
            if is_metal(px):
                metal[j, i] = 255
                allow[j, i] = 255
            elif int(px.mean()) < 46 and not is_brown(px) and not is_wood(px) and not is_glass(px) and not is_orange(px):
                allow[j, i] = 255
    metal = cv2.morphologyEx(metal, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    n, lab, stats, cents = cv2.connectedComponentsWithStats(metal, 8)
    best, best_d = 0, 1e9
    for i in range(1, n):
        d = (cents[i][0] - (cx - x0)) ** 2 + (cents[i][1] - (cy - y0)) ** 2
        if stats[i, cv2.CC_STAT_AREA] > 40 and d < best_d:
            best, best_d = i, d
    comp = (lab == best).astype(np.uint8) * 255
    grown = comp.copy()
    kernel = np.ones((3, 3), np.uint8)
    for _ in range(12):
        grown = cv2.dilate(grown, kernel, 1)
        grown[allow == 0] = 0
        grown[comp > 0] = 255
    grown = cv2.morphologyEx(grown, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    cnts, _ = cv2.findContours(grown, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    fill = np.zeros_like(grown)
    if cnts:
        cv2.drawContours(fill, [max(cnts, key=cv2.contourArea)], -1, 255, -1)
    fill[~diamond] = 0
    for j in range(y1 - y0):
        for i in range(x1 - x0):
            if fill[j, i] == 0:
                continue
            px = img[y0 + j, x0 + i]
            if is_glass(px) or is_wood(px) or is_orange(px) or is_cream(px):
                fill[j, i] = 0
    # One-pixel fringe for the grate outline, still excluding painted surroundings.
    fringe = cv2.dilate(fill, np.ones((3, 3), np.uint8), 1)
    fringe[fill > 0] = 0
    for j in range(y1 - y0):
        for i in range(x1 - x0):
            if fringe[j, i] == 0 or not diamond[j, i]:
                continue
            px = img[y0 + j, x0 + i]
            if is_metal(px) or (int(px.mean()) < 70 and not is_glass(px) and not is_wood(px) and not is_orange(px) and not is_cream(px)):
                fill[j, i] = 255
    mask[y0:y1, x0:x1] = fill
    return mask


def add_caps(img: np.ndarray, bath: np.ndarray, pool: np.ndarray) -> None:
    """Cover the raised metal lip that sits just above each grate."""
    for y in range(2104, 2124):
        xs = [
            x
            for x in range(7388, 7470)
            if (is_metal(img[y, x]) or (int(img[y, x].mean()) < 78 and not is_brown(img[y, x])))
            and not is_glass(img[y, x])
            and not is_orange(img[y, x])
        ]
        if len(xs) >= 12 and xs[0] <= 7420:
            for x in range(xs[0], min(7468, xs[-1] + 1)):
                if not is_glass(img[y, x]) and not is_orange(img[y, x]) and not is_cream(img[y, x]):
                    bath[y, x] = 255
    for y in range(2920, 2938):
        xs = [
            x
            for x in range(7408, 7490)
            if (is_metal(img[y, x]) or int(img[y, x].mean()) < 70)
            and not is_wood(img[y, x])
            and not is_cream(img[y, x])
        ]
        if len(xs) >= 10 and xs[0] < 7452:
            for x in range(xs[0], xs[-1] + 1):
                if not is_wood(img[y, x]) and not is_cream(img[y, x]):
                    pool[y, x] = 255


def last_glass(img: np.ndarray, y: int, x0: int = 7300, x1: int = 7520) -> int:
    xs = [x for x in range(x0, x1) if is_glass(img[y, x])]
    return max(xs) if xs else x0


def last_wood(img: np.ndarray, y: int, x0: int = 7340, x1: int = 7560) -> int:
    last = None
    for x in range(x0, x1):
        if is_wood(img[y, x]):
            last = x
        elif last is not None and x - last > 6:
            break
    return last if last is not None else x0


def smoothstep(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return t * t * (3.0 - 2.0 * t)


def bath_edge(img: np.ndarray) -> dict[int, float]:
    ys = np.arange(2060, 2107)
    xs = np.array([last_glass(img, int(y)) for y in ys], float)
    a, b = np.polyfit(ys, xs, 1)
    join, curve_y = 2150, 2168
    curve = {y: float(last_glass(img, y, 7300, 7420)) for y in range(2168, 2206)}
    edge: dict[int, float] = {}
    for y in range(2040, 2220):
        diag = float(a * y + b)
        if y <= join:
            edge[y] = diag
        elif y >= curve_y:
            edge[y] = curve.get(y, curve[2205])
        else:
            t = smoothstep((y - join) / float(curve_y - join))
            edge[y] = diag * (1.0 - t) + curve[curve_y] * t
    return edge


def pool_edge(img: np.ndarray) -> dict[int, float]:
    ys = np.arange(2914, 2925)
    xs = np.array([last_wood(img, int(y)) for y in ys], float)
    a, b = np.polyfit(ys, xs, 1)
    join, curve_y = 2958, 2976
    curve = {y: float(last_wood(img, y)) for y in range(2976, 3012)}
    edge: dict[int, float] = {}
    for y in range(2860, 3050):
        diag = float(a * y + b)
        if y <= join:
            edge[y] = diag
        elif y >= curve_y:
            edge[y] = curve.get(y, curve[3011])
        else:
            t = smoothstep((y - join) / float(curve_y - join))
            edge[y] = diag * (1.0 - t) + curve[curve_y] * t
    return edge


def copy_window(img: np.ndarray, mask: np.ndarray, y: int, x: int) -> np.ndarray:
    """Copy glass or muntin from the same column, one grid period away."""
    h = img.shape[0]
    for period in (46, 92, 138):
        for sy in (y - period, y + period):
            if not (0 <= sy < h) or mask[sy, x]:
                continue
            px = img[sy, x]
            if is_glass(px) or (int(px.mean()) < 200 and int(px[2]) > 140 and not is_brown(px) and not is_metal(px)):
                return px
    for dy in range(1, 30):
        for sy in (y - dy, y + dy):
            if 0 <= sy < h and mask[sy, x] == 0 and is_glass(img[sy, x]):
                return img[sy, x]
    return img[y, max(0, x - 3)]


def profile(img: np.ndarray, y: int, edge: float, width: int) -> list[np.ndarray]:
    x0 = int(round(edge)) + 1
    return [img[y, min(img.shape[1] - 1, x0 + dx)].copy() for dx in range(width)]


def poly_mask(shape: tuple[int, ...], pts: list[tuple[int, int]]) -> np.ndarray:
    mask = np.zeros(shape[:2], np.uint8)
    cv2.fillPoly(mask, [np.array(pts, np.int32)], 255)
    return mask


def shift_copy(img: np.ndarray, y_src: int, x: int, shift: float) -> np.ndarray:
    sx = int(round(x - shift))
    sx = max(0, min(img.shape[1] - 1, sx))
    return img[y_src, sx]


def reconstruct_bath(img: np.ndarray, mask: np.ndarray, edge: dict[int, float]) -> None:
    src = img.copy()
    curve_edge = float(last_glass(src, 2188, 7300, 7420))
    for y in range(img.shape[0]):
        xs = np.where(mask[y] > 0)[0]
        if len(xs) == 0:
            continue
        ge = edge[y]
        y_src, e_src = (2092, edge[2092]) if y < 2160 else (2188, curve_edge)
        shift = ge - e_src
        for x in xs:
            if x <= ge + 0.4:
                img[y, x] = copy_window(src, mask, y, int(x))
            else:
                img[y, x] = shift_copy(src, y_src, int(x), shift)


def reconstruct_pool(img: np.ndarray, mask: np.ndarray, edge: dict[int, float]) -> None:
    src = img.copy()
    curve_edge = float(last_wood(src, 2988))
    for y in range(img.shape[0]):
        xs = np.where(mask[y] > 0)[0]
        if len(xs) == 0:
            continue
        we = edge[y]
        y_src, e_src = (2918, edge[2918]) if y < 2968 else (2988, curve_edge)
        shift = we - e_src
        for x in xs:
            if x <= we + 0.4:
                filled = None
                for dx in range(1, 140):
                    sx = int(x) - dx
                    if sx >= 0 and mask[y, sx] == 0 and is_wood(src[y, sx]):
                        filled = src[y, sx]
                        break
                img[y, x] = filled if filled is not None else src[y, max(0, int(x) - 8)]
            else:
                img[y, x] = shift_copy(src, y_src, int(x), shift)


def extract_grate(mos: np.ndarray) -> np.ndarray:
    cx, cy = SOURCE_VENT
    rad = 62
    crop = mos[cy - rad : cy + rad, cx - rad : cx + rad].copy()
    h, w = crop.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]
    diamond = (np.abs(xx - (w - 1) / 2) / (w * 0.46) + np.abs(yy - (h - 1) / 2) / (h * 0.42)) <= 1.0
    alpha = np.zeros((h, w), np.uint8)
    for j in range(h):
        for i in range(w):
            if diamond[j, i] and (is_metal(crop[j, i]) or int(crop[j, i].mean()) < 50):
                alpha[j, i] = 255
    alpha = cv2.morphologyEx(alpha, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    alpha = cv2.GaussianBlur(alpha, (3, 3), 0)
    alpha[~diamond] = 0
    return np.dstack([crop, alpha])


def stamp(mos: np.ndarray, grate: np.ndarray, cx: int, cy: int) -> None:
    gh, gw = grate.shape[:2]
    x0, y0 = cx - gw // 2, cy - gh // 2
    x1, y1 = x0 + gw, y0 + gh
    sx0, sy0 = max(0, -x0), max(0, -y0)
    dx0, dy0 = max(0, x0), max(0, y0)
    dx1, dy1 = min(mos.shape[1], x1), min(mos.shape[0], y1)
    patch = grate[sy0 : sy0 + (dy1 - dy0), sx0 : sx0 + (dx1 - dx0)]
    alpha = patch[:, :, 3:4].astype(np.float32) / 255.0
    dst = mos[dy0:dy1, dx0:dx1].astype(np.float32)
    mos[dy0:dy1, dx0:dx1] = np.clip(dst * (1 - alpha) + patch[:, :, :3].astype(np.float32) * alpha, 0, 255).astype(np.uint8)


def main() -> None:
    if not BACKUP.exists():
        raise SystemExit("missing /tmp/map-backup")
    restore_untouched()
    mos = load_mosaic("hi")
    bath = poly_mask(mos.shape, [
        (7422, 2108), (7446, 2114), (7466, 2132), (7470, 2148),
        (7454, 2168), (7428, 2182), (7406, 2186), (7382, 2174),
        (7358, 2154), (7354, 2138), (7374, 2120), (7400, 2110),
    ])
    pool = poly_mask(mos.shape, [
        (7448, 2926), (7474, 2934), (7494, 2950), (7498, 2966),
        (7480, 2986), (7452, 3000), (7430, 3002), (7406, 2990),
        (7384, 2970), (7380, 2954), (7400, 2936), (7426, 2928),
    ])
    reconstruct_bath(mos, bath, bath_edge(mos))
    reconstruct_pool(mos, pool, pool_edge(mos))
    grate = extract_grate(load_mosaic("hi"))
    for vid in (10, 6):
        stamp(mos, grate, *NEW[vid])
    save_hi(mos)
    print("patched hi tiles and matching lo tiles; c2_r1 restored from backup")


if __name__ == "__main__":
    main()
