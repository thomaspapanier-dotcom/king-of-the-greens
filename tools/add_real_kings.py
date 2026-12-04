"""Put the realistic Kings (tools/make_real_kings.py) into the app, for all four looks.

  KOG Images/Generated/real-kings-v1/card-<suit>.png   ->  assets/cards/king-<suit>.webp
  KOG Images/Generated/real-kings-v2/card-<suit>.png   ->  assets/cards/king-<suit>-brown.webp      (v3: -black, v4: -eastasian)
  KOG Images/Generated/real-kings-v1/<badge|banner>.png ->  assets/challenges/<name>.webp            (v2/v3/v4 the same, with the suffix)

Each picture is sized like the King v1 picture already in the app (banners are cropped to its shape, so every look
lines up). The PNGs are kept in assets/originals/real-kings/<look>/. Afterwards run tools/add_tone_art.py to update
the lists in js/tones.js and sw.js.
Run: python tools/add_real_kings.py [v1,v2,v3,v4]
"""
import pathlib
import shutil
import sys

from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
GEN = pathlib.Path(r'C:/Users/thoma/OneDrive/Desktop/KOG Images/Generated')
SUFFIX = {'v1': '', 'v2': '-brown', 'v3': '-black', 'v4': '-eastasian'}
SUITS = ('spades', 'hearts', 'clubs', 'diamonds')


def fit(im, size):
    """Crop im to the shape of size (keeping the middle), then resize to it."""
    w, h = im.size
    tw, th = size
    if w / h > tw / th:
        nw = round(h * tw / th)
        im = im.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
    else:
        nh = round(w * th / tw)
        im = im.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))
    return im.resize(size, Image.LANCZOS)


def add(look):
    src, sfx = GEN / f'real-kings-{look}', SUFFIX[look]
    keep = ROOT / 'assets/originals/real-kings' / look
    keep.mkdir(parents=True, exist_ok=True)
    n = 0
    for f in sorted(src.glob('*.png')):
        name = f.stem
        if name.startswith('card-'):
            suit = name[5:]
            if suit not in SUITS:
                continue
            base = ROOT / f'assets/cards/king-{suit}.webp'
            out = ROOT / f'assets/cards/king-{suit}{sfx}.webp'
            im = fit(Image.open(f).convert('RGB'), Image.open(base).size)
            im.save(out, 'WEBP', quality=84, method=6)
        elif name.startswith(('badge-', 'banner-')):
            base = ROOT / f'assets/challenges/{name}.webp'
            if not base.exists():
                print(f'skip {name}: not in the app')
                continue
            out = ROOT / f'assets/challenges/{name}{sfx}.webp'
            if name.startswith('badge-'):
                b = Image.open(f).convert('RGBA')
                box = b.getchannel('A').getbbox()
                if box:
                    b = b.crop(box)
                b.thumbnail((256, 256), Image.LANCZOS)
                b.save(out, 'WEBP', quality=86, method=6)
            else:
                im = Image.open(f).convert('RGB')
                w, h = im.size
                e = int(w * 0.025)
                im = fit(im.crop((e, e, w - e, h - e)), Image.open(base).size)
                im.save(out, 'WEBP', quality=80, method=6)
        else:
            continue
        shutil.copy(f, keep / f.name)
        n += 1
    print(f'{look}: {n} pictures')


for look in (sys.argv[1].split(',') if len(sys.argv) > 1 else list(SUFFIX)):
    add(look)
