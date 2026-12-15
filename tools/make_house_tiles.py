"""Make the four House Loyalty tile backgrounds (the wide House tile on the home screen) with OpenAI's image API.

Each request sends that House's full-screen House Loyalty artwork (for its colors and materials) and the Clubs
artwork (whose faint diagonal club pattern is the pattern style for all four). The API makes 1536 x 1024; the
script then crops each to 1536 x 384 (4:1), trimming so all four patterns come out the same size. Results go to "KOG Images/Generated/house-tiles/": the full
image as <suit>-full.png and the 4:1 crop as <suit>.png. Costs are logged to Generated/log.csv like the other art.
Your API key stays on your computer (see tools/make_art_variants.py).

  python tools/make_house_tiles.py --dry-run        # list them and stop
  python tools/make_house_tiles.py --only spades    # one House
  python tools/make_house_tiles.py                  # every House not made yet
  python tools/make_house_tiles.py --redo hearts    # make one again
  python tools/make_house_tiles.py --crop-only      # just redo the matching crops
"""
import argparse
import base64
import csv
import io
import json
import pathlib
import sys
import time
import urllib.error
import urllib.request

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import make_art_variants as m  # noqa: E402  (key, upload and cost helpers)
from PIL import Image  # noqa: E402

OUT = m.OUT / 'house-tiles'
ART = {
    'spades': m.IMAGES / 'Luxurious Dark Spade Marble Frame-1.png',
    'hearts': m.IMAGES / 'Royal House of Hearts Backdrop-2.png',
    'clubs': m.IMAGES / 'Emerald Clubhouse with Golden Tropical Foliage-3.png',
    'diamonds': m.IMAGES / 'House of Diamonds_ Icy Crystal Citadel-4.png',
}

SHARED = """A seamless luxury monogram pattern background, like a premium designer monogram textile, for a wide horizontal
tile in a mobile app. It will be cropped to a thin horizontal band (4 wide by 1 tall) through the middle of the
image, so the pattern must cover the ENTIRE canvas evenly, edge to edge, with no focal point, no central emblem,
no frame, no border, no scene, no people, no text, no letters, no numbers and no logos.

The pattern: one playing-card suit symbol (named below), repeated on an elegant diagonal lattice, exactly like the
faint repeating club pattern in the middle of image 2: thin fine diagonal lines crossing to form diamond-shaped
cells, with one suit symbol centered in every cell. The cells are large: about 6 cells across the full width of
the image (each cell about 250 pixels across), each symbol about 60 pixels tall, and all symbols the same size and
the same distance apart across the whole image. The symbols
are embossed (pressed into the material, tone-on-tone, a little lighter or darker than the background, with a
fine metallic edge highlight), subtle and refined, so white text placed on top stays easy to read. Even, soft,
slightly darker lighting toward the edges. Photoreal material texture, crisp, high detail, restrained and
sophisticated: old-money luxury, not flashy. Use image 1 only for this House's colors, materials and metal tone."""

HOUSE = {
    'spades': """Suit symbol: the SPADE (♠). Background: obsidian black leather with a fine grain, like the black leather
panel in image 1. The lattice lines and the symbols' fine edges in subtle antique gold, matching the black and
gold of image 1. A few restrained, dark baroque acanthus flourishes sit at the far left and right edges only (within
about 150 pixels of each side), level with the vertical middle of the image so they stay inside the thin band that
is kept.""",
    'hearts': """Suit symbol: the HEART (♥). Background: deep crimson and burgundy crushed velvet with a rich, soft pile,
like the velvet in image 1. The lattice lines and the symbols' fine edges in subtle gold, matching the crimson and
gold of image 1. Powerful and royal, but restrained.""",
    'clubs': """Suit symbol: the CLUB (♣). Background: deep emerald green textured felt-suede, like the green field in
images 1 and 2. The lattice lines and the symbols' fine edges in subtle champagne gold, matching image 1. Restrained,
dark, softly lit tropical palm and monstera leaf tips peek in at the far left and right edges only (within about
150 pixels of each side), level with the vertical middle of the image so they stay inside the thin band that is
kept, never over the middle.""",
    'diamonds': """Suit symbol: the playing-card DIAMOND (♦), the flat four-pointed rhombus suit symbol, not a cut gemstone.
Background: deep midnight blue stone with fine ice-blue crystalline veining, like the blue marble in image 1. The
lattice lines and the symbols' fine edges in subtle platinum and silver, matching the blue and silver of image 1.
Refined and cool, with restrained geometric detail.""",
}


def crop_band(png_bytes):
    im = Image.open(io.BytesIO(png_bytes)).convert('RGB')
    w, h = im.size
    band = w // 4
    top = (h - band) // 2
    return im.crop((0, top, w, top + band))


def period(path):
    """How far apart the pattern repeats across the image (pixels), measured from the middle."""
    import numpy as np
    im = np.asarray(Image.open(path).convert('L'), dtype=float)
    h, w = im.shape
    band = im[h // 2 - 200:h // 2 + 200, 250:w - 250]
    band = band - band.mean(axis=1, keepdims=True)
    cs = [(band[:, :-p] * band[:, p:]).mean() for p in range(80, 400)]
    peaks = [(cs[i], i + 80) for i in range(1, len(cs) - 1) if cs[i] > cs[i - 1] and cs[i] > cs[i + 1]]
    return max(peaks)[1]


def even_crops():
    """Crop all four to 4:1 so their symbols come out the same size: the House with the largest pattern keeps the
    full width, the others a narrower middle, all saved at 1536 x 384."""
    fulls = {s: OUT / f'{s}-full.png' for s in HOUSE if (OUT / f'{s}-full.png').exists()}
    ps = {s: period(f) for s, f in fulls.items()}
    top = max(ps.values())
    for s, f in fulls.items():
        im = Image.open(f).convert('RGB')
        w, h = im.size
        ww = round(w * ps[s] / top)
        hh = ww // 4
        x, y = (w - ww) // 2, (h - hh) // 2
        im.crop((x, y, x + ww, y + hh)).resize((1536, 384), Image.LANCZOS).save(OUT / f'{s}.png')
    print('pattern spacing:', ps, '-> all cropped to match', top)


def make(key, suit, model, quality):
    fields = {'model': model, 'size': '1536x1024', 'quality': quality, 'output_format': 'png', 'n': '1',
              'prompt': f'{SHARED}\n\n{HOUSE[suit]}'}
    body, ctype = m.multipart(fields, [('image[]', ART[suit]), ('image[]', ART['clubs'])])
    for attempt in range(6):
        req = urllib.request.Request(m.API, data=body, method='POST', headers={'Authorization': f'Bearer {key}', 'Content-Type': ctype})
        try:
            with urllib.request.urlopen(req, timeout=600) as r:
                return json.loads(r.read())
        except urllib.error.HTTPError as e:
            detail = e.read().decode('utf8', 'replace')
            if e.code in (429, 500, 502, 503, 504) and 'insufficient_quota' not in detail:
                time.sleep(min(120, 5 * 2 ** attempt))
                continue
            raise RuntimeError(f'HTTP {e.code}: {detail[:400]}')
        except (urllib.error.URLError, TimeoutError):
            time.sleep(10)
    raise RuntimeError('gave up after retries')


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--dry-run', action='store_true')
    ap.add_argument('--only', help='Houses, comma-separated (spades,hearts,clubs,diamonds)')
    ap.add_argument('--redo', help='make these again even if they exist')
    ap.add_argument('--model', default='gpt-image-2.6-sunburst')
    ap.add_argument('--quality', default='medium')
    ap.add_argument('--crop-only', action='store_true', help='just redo the matching 4:1 crops')
    args = ap.parse_args()
    missing = [str(p) for p in ART.values() if not p.exists()]
    if missing:
        sys.exit('Missing House artwork: ' + ', '.join(missing))
    pick = lambda arg: [x.strip() for x in (arg or '').split(',') if x.strip()]
    only, redo = pick(args.only), pick(args.redo)
    todo = [s for s in HOUSE if (not only or s in only) and (s in redo or not (OUT / f'{s}.png').exists())]
    print(f'{len(todo)} to make: {", ".join(todo)}')
    if args.crop_only:
        return even_crops()
    if args.dry_run or not todo:
        return
    key = m.api_key()
    OUT.mkdir(parents=True, exist_ok=True)
    total = 0.0
    for suit in todo:
        t0 = time.time()
        try:
            res = make(key, suit, args.model, args.quality)
            raw = base64.b64decode(res['data'][0]['b64_json'])
            (OUT / f'{suit}-full.png').write_bytes(raw)
            crop_band(raw).save(OUT / f'{suit}.png')
            c = m.cost(res.get('usage'))
            row = [time.strftime('%Y-%m-%d %H:%M:%S'), f'house-tiles/{suit}.png', 'ok', f'{c:.4f}', json.dumps(res.get('usage'))]
            print(f'ok  {suit}  ${c:.3f}  {time.time() - t0:.0f}s', flush=True)
        except Exception as e:  # keep going; failures can be redone
            c = 0.0
            row = [time.strftime('%Y-%m-%d %H:%M:%S'), f'house-tiles/{suit}.png', 'error', '0', str(e)[:300]]
            print(f'ERR {suit}  {e}', flush=True)
        total += c
        with open(m.OUT / 'log.csv', 'a', newline='', encoding='utf8') as f:
            csv.writer(f).writerow(row)
    even_crops()
    print(f'Done, about ${total:.2f}.')


if __name__ == '__main__':
    main()
