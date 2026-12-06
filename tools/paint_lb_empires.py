"""Put the Empire rankings on the Leaderboards banner's board: each nameplate becomes the Empire's flag,
filling the whole bar, with its average Elo on top where the score was.

Reads   KOG Images/Generated/menu-art/leaderboards.png        the painted banner (see make_menu_art.py)
        KOG Images/Generated/menu-art/flags/flag-<code>.png    the app's own flags (js/flags.js), drawn at 300 x 200
Writes  KOG Images/Generated/menu-art/leaderboards-empires.png
        assets/leaderboards-banner.webp                        the 3:1 strip the app shows
Run:    python tools/paint_lb_empires.py
"""
import pathlib

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
ART = pathlib.Path.home() / 'OneDrive' / 'Desktop' / 'KOG Images' / 'Generated' / 'menu-art'
FONT = 'C:/Windows/Fonts/cambriab.ttf'  # bold serif with even-height numbers

# The top of the Empires board as the app shows it (js/leaderboards.js, sorted by average Elo).
ROWS = [('DE', 'Germany', 1539), ('CA', 'Canada', 1514), ('AE', 'U.A.E.', 1511), ('GB', 'Great Britain', 1492),
        ('ES', 'Spain', 1488), ('MX', 'Mexico', 1485), ('CN', 'China', 1483), ('NZ', 'New Zealand', 1480)]

# The eight cream nameplates (pixels in the 1536 x 1024 picture): top and bottom of each, and the left/right edges.
PLATES = [(330, 360), (370, 399), (409, 438), (449, 476), (486, 514), (524, 554), (563, 592), (602, 632)]
X0, X1 = 624, 847
INK = (30, 22, 16)


def clear_plate(im, y0, y1):
    """Wipe the old letters off a plate, keeping its paper texture: each lettered strip is refilled with the
    clean paper beside it (the middle of every plate is blank), feathered in so there's no seam."""
    a = np.asarray(im).astype(float)
    out = a.copy()
    for (x0, x1), shift in (((632, 702), 72), ((786, 840), -72)):
        ys, ye = y0 - 2, y1 + 3  # the whole height: the plate's own edge comes along from the clean spot
        patch = a[ys:ye, x0 + shift:x1 + shift]
        h, w = patch.shape[:2]
        m = np.ones((h, w))
        f = 4  # feather
        ramp = np.minimum(np.arange(w) + 1, np.arange(w)[::-1] + 1) / f
        rampy = np.minimum(np.arange(h) + 1, np.arange(h)[::-1] + 1) / f
        m = np.clip(np.broadcast_to(ramp[None, :], (h, w)), 0, 1)[..., None]
        out[ys:ye, x0:x1] = patch * m + a[ys:ye, x0:x1] * (1 - m)
    return Image.fromarray(out.astype(np.uint8))


def plate_mask(a, y0, y1):
    """The plate itself (its cream paper), so the flag keeps the plate's outline and notched corners."""
    reg = a[y0 - 3:y1 + 4, X0 - 3:X1 + 4].astype(int)
    m = (reg.sum(2) > 470) & (reg[..., 0] - reg[..., 2] > 5)
    # Fill the holes the old letters leave, row by row between the plate's left and right edge.
    for r in range(m.shape[0]):
        xs = np.nonzero(m[r])[0]
        if len(xs) > 40:
            m[r, xs.min():xs.max() + 1] = True
    out = np.zeros(a.shape[:2], bool)
    out[y0 - 3:y1 + 4, X0 - 3:X1 + 4] = m
    return out


# Emblems that must keep their shape when a flag is stretched into a long bar, in the flag's 30 x 20 frame
# (from js/flags.js): (box, the field color under it, where its middle goes along the bar as a fraction of
# the bar, or 'left' to stay against the hoist).
EMBLEMS = {
    'CA': [((9.8, 3.8, 21.8, 16.2), '#ffffff', 0.5)],
    'MX': [((12, 7.2, 18, 13.6), '#ffffff', 0.5)],
    'CN': [((0, 0, 13.4, 10.4), '#EE1C25', 'left')],
    'NZ': [((0, 0, 15, 10), '#012169', 'left'), ((16.9, 1.9, 28.3, 18.7), '#012169', 0.56)],
}


def wide_flag(code, w, h):
    """The flag stretched evenly to a long bar, then its emblems (leaf, eagle, stars, canton) put back on top
    at their true shape, so nothing looks squashed. Bands and crosses just get longer."""
    ss = 4  # work at 4x, then shrink, so nothing is jagged
    src = Image.open(ART / 'flags' / f'flag-{code}.png').convert('RGB')
    sw, sh = src.size
    k = sw / 30
    W, H = w * ss, h * ss
    em = EMBLEMS.get(code, [])
    box = lambda b: (round(b[0] * k), round(b[1] * k), round(b[2] * k), round(b[3] * k))
    base = src.copy()
    for b, fill, _ in em:  # the field alone, emblems painted over, gets stretched
        x0, y0, x1, y1 = box(b)
        wipe = round(0.8 * k)  # a little past the box, so no stray point of the emblem is left to stretch
        ImageDraw.Draw(base).rectangle((x0, y0, x1 - 1 + wipe, y1 - 1 + wipe), fill=fill)
    out = base.resize((W, H), Image.LANCZOS)
    scale = H / sh  # the emblems keep the flag's own height scale both ways
    for b, fill, at in em:
        x0, y0, x1, y1 = box(b)
        piece = src.crop((x0, y0, x1, y1))
        piece = piece.resize((round(piece.width * scale), round(piece.height * scale)), Image.LANCZOS)
        px = 0 if at == 'left' else round(at * W - piece.width / 2)
        out.paste(piece, (px, round(y0 * scale)))
    return np.asarray(out.resize((w, h), Image.LANCZOS)).astype(float)


def paint(im):
    """Each plate becomes its Empire's flag, stretched to fill the whole bar, with the Elo on the right on top."""
    a = np.asarray(im).astype(float)
    clean = im
    for _, (y0, y1) in zip(ROWS, PLATES):
        clean = clear_plate(clean, y0, y1)
    lum = np.asarray(clean).astype(float).mean(2)  # the paper's grain, without the old letters
    out = a.copy()
    for (code, country, elo), (y0, y1) in zip(ROWS, PLATES):
        m = plate_mask(a.astype(np.uint8), y0, y1)
        ys, xs = np.nonzero(m)
        top, bot, left, right = ys.min(), ys.max(), xs.min(), xs.max()
        f = wide_flag(code, right - left + 1, bot - top + 1)
        # Keep the painted feel: the plate's own grain and shading show through the flag a little.
        grain = lum[top:bot + 1, left:right + 1]
        grain = np.clip(grain / np.median(grain[m[top:bot + 1, left:right + 1]]), 0.82, 1.08)[..., None]
        f = f * (0.55 + 0.45 * grain)
        sub = m[top:bot + 1, left:right + 1]
        soft = np.asarray(Image.fromarray((sub * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6))) / 255
        region = out[top:bot + 1, left:right + 1]
        out[top:bot + 1, left:right + 1] = f * soft[..., None] + region * (1 - soft[..., None])
    im = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).convert('RGBA')
    layer = Image.new('RGBA', im.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    ef = ImageFont.truetype(FONT, 21)
    for (code, country, elo), (y0, y1) in zip(ROWS, PLATES):
        mid = (y0 + y1) / 2
        # Brass nails back at each end of the bar.
        for nx in (628, 843):
            d.ellipse((nx - 2.4, mid - 2.4, nx + 2.4, mid + 2.4), fill=(201, 160, 72, 255), outline=(70, 48, 20, 255))
        # The Elo where the score was, white with a dark edge so it reads on any flag.
        d.text((834, mid + 0.5), str(elo), font=ef, fill=(255, 255, 255, 255), anchor='rm',
               stroke_width=2, stroke_fill=(24, 16, 10, 255))
    im.alpha_composite(layer.filter(ImageFilter.GaussianBlur(0.3)))
    return im.convert('RGB')


def main():
    src = Image.open(ART / 'leaderboards.png').convert('RGB')
    out = paint(src)
    out.save(ART / 'leaderboards-empires.png')
    w = out.width
    # Same 3:1 strip as make_menu_art.py install().
    out.crop((0, 230, w, 230 + w // 3)).resize((1200, 400), Image.LANCZOS).save(
        ROOT / 'assets/leaderboards-banner.webp', 'WEBP', quality=82, method=6)
    print('wrote', ART / 'leaderboards-empires.png', 'and assets/leaderboards-banner.webp')


if __name__ == '__main__':
    main()
