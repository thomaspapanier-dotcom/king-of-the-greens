"""Bring the House Loyalty art into the app (one badge + banner per challenge per House).

Reads "KOG Images/Generated/loyalty/<house>/badge-<id>-<house>.png" + banner-..., converts each pair the same way
as tools/add_challenge_art.py (badge trimmed to its circle, banner with a thin edge trimmed) to
assets/challenges/badge-<id>-<house>.webp, keeps the originals in assets/originals/challenge-art,
lists them in LOYALTY_ART in js/challenges.js and in sw.js, and bumps the app version.
Run: python tools/add_loyalty_art.py            (add --force to convert pairs that are already in again)
"""
import pathlib
import re
import shutil
import sys

from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = pathlib.Path(r'C:/Users/thoma/OneDrive/Desktop/KOG Images/Generated/loyalty')
OUT = ROOT / 'assets/challenges'
KEEP = ROOT / 'assets/originals/challenge-art'
IDS = ['sworn-in', 'true-colors', 'house-proud', 'pillar', 'forever']
HOUSES = ['spades', 'hearts', 'clubs', 'diamonds']
force = '--force' in sys.argv

js = (ROOT / 'js/challenges.js').read_text(encoding='utf8')
have = set(re.findall(r"'([^']+)'", re.search(r'export const LOYALTY_ART = new Set\(\[(.*?)\]\);', js).group(1)))
added = []
for house in HOUSES:
    for cid in IDS:
        key = f'{cid}-{house}'
        badge, banner = SRC / house / f'badge-{key}.png', SRC / house / f'banner-{key}.png'
        if not (badge.exists() and banner.exists()) or (key in have and not force):
            continue
        shutil.copy2(badge, KEEP / badge.name)
        shutil.copy2(banner, KEEP / banner.name)
        b = Image.open(badge).convert('RGBA')
        box = b.getchannel('A').getbbox()
        if box:
            b = b.crop(box)
        b.thumbnail((256, 256), Image.LANCZOS)
        b.save(OUT / f'badge-{key}.webp', 'WEBP', quality=86, method=6)
        n = Image.open(banner).convert('RGB')
        w, h = n.size
        m = int(w * 0.025)
        n = n.crop((m, m, w - m, h - m))
        n = n.resize((960, round(960 * n.height / n.width)), Image.LANCZOS)
        n.save(OUT / f'banner-{key}.webp', 'WEBP', quality=80, method=6)
        have.add(key)
        added.append(key)

if added:
    order = [f'{c}-{h}' for h in HOUSES for c in IDS if f'{c}-{h}' in have]
    js = re.sub(r'export const LOYALTY_ART = new Set\(\[.*?\]\);',
                'export const LOYALTY_ART = new Set([' + ', '.join(f"'{k}'" for k in order) + ']);', js)
    (ROOT / 'js/challenges.js').write_text(js, encoding='utf8')
    sw = (ROOT / 'sw.js').read_text(encoding='utf8')
    sw = re.sub(r"  '\./assets/challenges/(?:badge|banner)-[^']+-(?:spades|hearts|clubs|diamonds)\.webp',\r?\n", '', sw)
    lines = ''.join(f"  './assets/challenges/{k}-{c}.webp',\n" for c in order for k in ('badge', 'banner'))
    sw = sw.replace("  './js/challenges.js',\n", "  './js/challenges.js',\n" + lines, 1)
    v = int(re.search(r"const VERSION = 'kog-v(\d+)';", sw).group(1))
    sw = re.sub(r"const VERSION = 'kog-v\d+';", f"const VERSION = 'kog-v{v + 1}';", sw)
    (ROOT / 'sw.js').write_text(sw, encoding='utf8')
print('added:', ', '.join(added) or 'nothing new', f'| {len(have)} House Loyalty pairs in the app')
