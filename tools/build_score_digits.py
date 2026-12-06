"""Cut Tommy's two digit pictures into the scorecard digits, exactly as drawn.

Sources (KOG Images/digits/):
  digits-under-green-gold.webp   0-9 in green and gold: scores under par
  digits-over-red-black.webp     0-9 in red and black: scores over par

Writes:
  assets/digits-under.webp, assets/digits-over.webp   one strip of 0-9 each, background removed
  css/styles.css                                       the sprite positions, between the DIGITS markers
Run:  python tools/build_score_digits.py
"""
import collections
import pathlib
import re

import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = pathlib.Path.home() / 'OneDrive' / 'Desktop' / 'KOG Images' / 'digits'
SHEETS = {'under': 'digits-under-green-gold.webp', 'over': 'digits-over-red-black.webp'}
H = 120  # strip height in px (shown at up to ~30px, so this is sharp at 3x and more)
GAP = 6


def flood(mask, seeds):
    """Pixels of `mask` connected (4-way) to any seed."""
    h, w = mask.shape
    out = np.zeros_like(mask)
    q = collections.deque(p for p in seeds if mask[p])
    for p in q:
        out[p] = True
    while q:
        y, x = q.popleft()
        for yy, xx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= yy < h and 0 <= xx < w and mask[yy, xx] and not out[yy, xx]:
                out[yy, xx] = True
                q.append((yy, xx))
    return out


def cut(sheet, soft_holes=False):
    a = np.asarray(Image.open(SRC / sheet).convert('RGB')).astype(float)
    h, w, _ = a.shape
    edge = np.concatenate([a[:200].reshape(-1, 3), a[-200:].reshape(-1, 3)])
    bg = np.median(edge, 0)
    diff = np.abs(a - bg).max(2)
    # Outside: the paper and the soft shadow, reached from the border without crossing a digit's dark outline.
    border = [(0, x) for x in range(w)] + [(h - 1, x) for x in range(w)] + [(y, 0) for y in range(h)] + [(y, w - 1) for y in range(h)]
    outside = flood(diff < 100, border)
    alpha = np.ones((h, w))
    soft = np.clip((diff - 4) / 96, 0, 1)
    alpha[outside] = soft[outside]
    # Holes inside a digit (the middle of a 0, 6, 8, 9 …) that are plain paper: see-through.
    if soft_holes:
        # Green set: no cream in the digits, so a hole fades out like the outside, inner shading and all.
        seeds = list(zip(*np.nonzero(~outside & (diff < 10))))
        hole = flood(~outside & (diff < 100), seeds)
        alpha[hole] = soft[hole]
    else:
        # Red set: its suit pips are cream, so only true paper goes.
        hole = ~outside & (diff < 10)
        alpha[hole] = 0
    # Take the paper color back out of half-see-through edges, so they don't glow cream on a dark card.
    a_ = np.clip(alpha, 1e-3, 1)[..., None]
    rgb = np.clip((a - bg * (1 - a_)) / a_, 0, 255)
    rgb[alpha < 1e-3] = 0
    return rgb, alpha


def components(mask):
    """Label 8-connected components (small regions only)."""
    lab = np.zeros(mask.shape, int)
    n = 0
    h, w = mask.shape
    for y0, x0 in zip(*np.nonzero(mask)):
        if lab[y0, x0]:
            continue
        n += 1
        lab[y0, x0] = n
        q = collections.deque([(y0, x0)])
        while q:
            y, x = q.popleft()
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    yy, xx = y + dy, x + dx
                    if 0 <= yy < h and 0 <= xx < w and mask[yy, xx] and not lab[yy, xx]:
                        lab[yy, xx] = n
                        q.append((yy, xx))
    return lab, n


def split_digits(alpha):
    """Ten column ranges, one per digit. Digits that touch (the 7 and 8) are split by which pieces sit left or right."""
    ink = alpha > 0.5
    cols = ink.any(0)
    runs, start = [], None
    for x, v in enumerate(cols):
        if v and start is None:
            start = x
        if not v and start is not None:
            runs.append((start, x - 1))
            start = None
    if start is not None:
        runs.append((start, len(cols) - 1))
    runs = [r for r in runs if r[1] - r[0] > 20]
    out = []
    for x0, x1 in runs:
        span = x1 - x0
        if span < 260 or len(runs) >= 10:
            out.append(((x0, x1), None))
            continue
        # Two digits joined: split the pieces at the narrowest column.
        sub = ink[:, x0:x1 + 1]
        cut_x = x0 + span // 4 + int(np.argmin(sub[:, span // 4: 3 * span // 4].sum(0)))
        lab, n = components(sub)
        left = np.zeros_like(sub)
        for i in range(1, n + 1):
            ys, xs = np.nonzero(lab == i)
            (left if xs.mean() + x0 < cut_x else np.zeros_like(sub))[lab == i] = True
        xs_l = np.nonzero(left.any(0))[0]
        xs_r = np.nonzero((sub & ~left).any(0))[0]
        out.append(((x0 + xs_l.min(), x0 + xs_l.max()), (left, x0, 'L')))
        out.append(((x0 + xs_r.min(), x0 + xs_r.max()), (left, x0, 'R')))
    assert len(out) == 10, f'found {len(out)} digits'
    return out


GREEN_LIFT = 2.3  # the green set's green reads too dark on the scorecard: lift only the greens, never the gold


def brighten_greens(rgb, lift=GREEN_LIFT):
    """Raise the brightness of green pixels (hue about 80-180 degrees); gold, black and outlines are left alone."""
    r, g, b = rgb[..., 0] / 255, rgb[..., 1] / 255, rgb[..., 2] / 255
    mx, mn = np.maximum(np.maximum(r, g), b), np.minimum(np.minimum(r, g), b)
    delta = mx - mn
    hue = np.zeros_like(mx)
    m = delta > 1e-6
    gmax = m & (mx == g)
    hue[gmax] = (60 * ((b - r)[gmax] / delta[gmax]) + 120) % 360
    sat = np.where(mx > 0, delta / np.maximum(mx, 1e-6), 0)
    green = gmax & (hue > 80) & (hue < 180) & (sat > 0.25)
    # Fade the lift in over the hue edge so there's no hard seam.
    w = np.clip(np.minimum(hue - 80, 180 - hue) / 20, 0, 1) * green
    factor = 1 + (lift - 1) * w
    out = rgb * factor[..., None]
    return np.clip(out, 0, 255)


def build(kind, sheet):
    rgb, alpha = cut(sheet, soft_holes=(kind == 'under'))
    if kind == 'under':
        rgb = brighten_greens(rgb)
    rows = np.nonzero((alpha > 0.5).any(1))[0]
    y0, y1 = rows.min() - 4, rows.max() + 4
    parts = split_digits(alpha)
    pieces = []
    for (x0, x1), joined in parts:
        x0, x1 = max(0, x0 - 4), min(alpha.shape[1] - 1, x1 + 4)
        al = alpha[y0:y1 + 1, x0:x1 + 1].copy()
        if joined:
            left, jx0, side = joined
            keep = left if side == 'L' else ~left
            # Only the pixels of this digit's own pieces (plus their soft edge) stay.
            m = np.zeros(alpha.shape, bool)
            m[:, jx0:jx0 + keep.shape[1]] = keep
            grow = m.copy()
            for _ in range(4):  # a few px of edge around each piece
                g = grow.copy()
                g[1:] |= grow[:-1]; g[:-1] |= grow[1:]; g[:, 1:] |= grow[:, :-1]; g[:, :-1] |= grow[:, 1:]
                grow = g
            al = al * grow[y0:y1 + 1, x0:x1 + 1]
        im = np.dstack([rgb[y0:y1 + 1, x0:x1 + 1], al * 255]).astype(np.uint8)
        img = Image.fromarray(im, 'RGBA')
        img = img.resize((max(1, round(img.width * H / img.height)), H), Image.LANCZOS)
        pieces.append(img)
    width = sum(p.width for p in pieces) + GAP * (len(pieces) - 1)
    strip = Image.new('RGBA', (width, H), (0, 0, 0, 0))
    pos, x = [], 0
    for p in pieces:
        strip.paste(p, (x, 0))
        pos.append((x, p.width))
        x += p.width + GAP
    out = ROOT / 'assets' / f'digits-{kind}.webp'
    strip.save(out, quality=90, method=6)
    print(f'{out.name}: {width}x{H}, {out.stat().st_size // 1024} KB')
    return width, pos


def main():
    css = ['/* DIGITS (made by tools/build_score_digits.py) */']
    for kind, sheet in SHEETS.items():
        width, pos = build(kind, sheet)
        css.append(f'.sd-{kind} .dg {{ background-image: url("../assets/digits-{kind}.webp"); background-size: {width / H:.4f}em 1em; }}')
        for d, (x, w) in enumerate(pos):
            css.append(f'.sd-{kind} .d{d} {{ width: {w / H:.4f}em; background-position: {-x / H:.4f}em 0; }}')
    css.append('/* /DIGITS */')
    path = ROOT / 'css' / 'styles.css'
    s = path.read_text(encoding='utf-8')
    block = '\n'.join(css)
    if '/* DIGITS (made by' in s:
        s = re.sub(r'/\* DIGITS \(made by.*?/\* /DIGITS \*/', lambda _: block, s, flags=re.S)
    else:
        s = s.rstrip('\n') + '\n\n' + block + '\n'
    path.write_text(s, encoding='utf-8')


if __name__ == '__main__':
    main()
