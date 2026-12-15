"""Pack the four House tile backgrounds into one app file, js/housetiles.js.

Reads "KOG Images/Generated/house-tiles/<suit>.png" (made by tools/make_house_tiles.py), shrinks each to
1200 x 300 WebP and writes them into js/housetiles.js as one stylesheet (one file instead of four, so the preview
app stays under its file limit). Run it again after remaking a tile.

  python tools/pack_house_tiles.py
"""
import base64
import io
import pathlib

from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = pathlib.Path(r'C:/Users/thoma/OneDrive/Desktop/KOG Images/Generated/house-tiles')
OUT = ROOT / 'js' / 'housetiles.js'
SUITS = ['spades', 'hearts', 'clubs', 'diamonds']


def main():
    rules = []
    for s in SUITS:
        im = Image.open(SRC / f'{s}.png').convert('RGB').resize((1200, 300), Image.LANCZOS)
        buf = io.BytesIO()
        im.save(buf, 'WEBP', quality=78, method=6)
        data = base64.b64encode(buf.getvalue()).decode('ascii')
        rules.append(f".house-chip.hs-{s}{{--hs:url('data:image/webp;base64,{data}')}}")
        print(s, f'{len(buf.getvalue()) // 1024} KB')
    OUT.write_text(
        '// The House tile backgrounds on the home screen: one monogram pattern per House (1200 x 300, 4:1), made with\n'
        '// tools/make_house_tiles.py from the House Loyalty artworks and packed here by tools/pack_house_tiles.py.\n'
        '// Generated: don\'t edit by hand. They live in one stylesheet (one file, not four), added to the page once;\n'
        '// styles.css puts --hs behind the tile.\n'
        "if (typeof document !== 'undefined' && !document.getElementById('kog-house-tiles')) {\n"
        "  const css = document.createElement('style');\n"
        "  css.id = 'kog-house-tiles';\n"
        "  css.textContent = [\n"
        + ''.join(f"    \"{r}\",\n" for r in rules)
        + "  ].join('\\n');\n"
        "  document.head.append(css);\n"
        '}\n',
        encoding='utf-8', newline='\n')
    print('wrote', OUT, f'{OUT.stat().st_size // 1024} KB')


if __name__ == '__main__':
    main()
