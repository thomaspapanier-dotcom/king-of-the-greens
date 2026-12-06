"""Put the Empire rankings on the Leaderboards banner's board: each nameplate gets the Empire's flag,
its country and its average Elo, in place of the King/Queen and score.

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


def fit_font(draw, text, max_w, size):
    while size > 10:
        f = ImageFont.truetype(FONT, size)
        if draw.textlength(text, font=f) <= max_w:
            return f
        size -= 1
    return ImageFont.truetype(FONT, size)


def paint(im):
    for (code, country, elo), (y0, y1) in zip(ROWS, PLATES):
        im = clear_plate(im, y0, y1)
    layer = Image.new('RGBA', im.size, (0, 0, 0, 0))
    shadow = Image.new('RGBA', im.size, (0, 0, 0, 0))
    d, ds = ImageDraw.Draw(layer), ImageDraw.Draw(shadow)
    for (code, country, elo), (y0, y1) in zip(ROWS, PLATES):
        mid = (y0 + y1) / 2
        # Flag: 30 x 20, a thin dark frame and a soft drop shadow, like a little enamel plaque.
        fh = 19
        fw = round(fh * 1.5)
        fx, fy = 638, round(mid - fh / 2)
        flag = Image.open(ART / 'flags' / f'flag-{code}.png').convert('RGBA').resize((fw, fh), Image.LANCZOS)
        ds.rectangle((fx, fy + 1, fx + fw + 1, fy + fh + 2), fill=(0, 0, 0, 110))
        layer.alpha_composite(flag, (fx, fy))
        d.rectangle((fx - 1, fy - 1, fx + fw, fy + fh), outline=(40, 30, 22, 230), width=1)
        # Country, then the Elo flush right.
        ef = ImageFont.truetype(FONT, 20)
        etxt = str(elo)
        ew = d.textlength(etxt, font=ef)
        ex = 834 - ew
        nx = fx + fw + 7
        nf = fit_font(d, country, ex - 8 - nx, 19)
        for txt, f, x in ((country, nf, nx), (etxt, ef, ex)):
            d.text((x, mid), txt, font=f, fill=INK + (255,), anchor='lm')
    shadow = shadow.filter(ImageFilter.GaussianBlur(1.2))
    out = im.convert('RGBA')
    out.alpha_composite(shadow)
    # Ink sits in the paper a touch: a hair of blur so it matches the painted lettering's softness.
    out.alpha_composite(layer.filter(ImageFilter.GaussianBlur(0.35)))
    return out.convert('RGB')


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
