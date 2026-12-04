"""Repaint King v1 art so the Kings look like real men (matching the Queens), keeping everything else the same.

Each request sends: 1) the picture to repaint, 2) Tommy's example of realistic Kings, 3) a Queen card for the style.
Results: "KOG Images/Generated/real-kings-v1/". Costs are logged to Generated/log.csv.
Run:  python tools/make_real_kings.py test          the 4 cards and 2 banners
      python tools/make_real_kings.py banner-north,card-spades,...
"""
import base64
import csv
import json
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import make_art_variants as m  # noqa: E402

OUT = m.OUT / 'real-kings-v1'
EXAMPLE = m.REFS / 'real-kings-example-1.png'
STYLE = m.IMAGES / 'queen-hearts.png' if (m.IMAGES / 'queen-hearts.png').exists() else m.OUT / 'queen-hearts.png'
TEST = ['card-spades', 'card-hearts', 'card-clubs', 'card-diamonds', 'banner-dawn-patrol', 'banner-might-be-him']

KINGS = ('Each King is a white man in his late fifties to sixties with his own real, individual face: natural proportions, '
         'real eyes and brows, wrinkles and crow\'s feet, weathered skin. His white hair is loose and naturally wavy, with real '
         'strands of hair, not stiff carved curls or scroll shapes. He has a full, real white mustache and beard with natural '
         'texture, and realistic hands and body. ')
WHO = ('The four Kings keep their personalities: Spades is polished old money and a little smug, Hearts is intense and '
       'competitive, Clubs is laid-back and easygoing, and Diamonds has streetwear swagger. ')


def prompt(kind):
    keep = ('the card border, the corner letters and suit symbols, ' if kind == 'card' else '')
    crowd = ('' if kind == 'card' else 'Only the figures wearing a crown are Kings. Everyone without a crown stays exactly as in image 1. ')
    return ('Image 1 is the picture to recreate. Image 2 shows how the Kings should look: real, lifelike older men. '
            'Image 3 is a Queen card from the same deck, showing the realistic illustrated style to match.\n'
            'Recreate image 1 exactly: the same composition and framing, the same scene, background, lighting and colors, '
            'every object, every outfit with its logos, patches and patterns, every pose and gesture, the crowns, '
            f'{keep}and the same detailed illustrated linework and crosshatching. '
            'Change only the Kings themselves: redraw them as real, lifelike men instead of stylized playing-card faces, '
            'as lifelike as the Kings in image 2 and the Queen in image 3. '
            + KINGS + crowd + WHO +
            'Keep each King\'s expression, attitude and where he is looking. Do not add or change any text. Don\'t change anything else.')


def source(name):
    kind, cid = name.split('-', 1)
    if kind == 'card':
        return kind, m.KING_CARD[cid]
    return kind, m.ORIG / f'{name}.png'


def run(key, name):
    kind, src = source(name)
    size = {'banner': '1536x1024', 'badge': '1024x1024', 'card': '1024x1536'}[kind]
    fields = {'model': 'gpt-image-2.6-sunburst', 'prompt': prompt(kind), 'size': size, 'quality': 'high', 'output_format': 'png', 'n': '1'}
    if kind == 'badge':
        fields['background'] = 'transparent'
    body, ctype = m.multipart(fields, [('image[]', src), ('image[]', EXAMPLE), ('image[]', STYLE)])
    req = urllib.request.Request(m.API, data=body, method='POST', headers={'Authorization': f'Bearer {key}', 'Content-Type': ctype})
    with urllib.request.urlopen(req, timeout=600) as r:
        res = json.loads(r.read())
    (OUT / f'{name}.png').write_bytes(base64.b64decode(res['data'][0]['b64_json']))
    c = m.cost(res.get('usage'))
    with open(m.OUT / 'log.csv', 'a', newline='', encoding='utf8') as f:
        csv.writer(f).writerow([time.strftime('%Y-%m-%d %H:%M:%S'), f'{OUT.name}/{name}.png', 'ok', f'{c:.4f}', json.dumps(res.get('usage'))])
    print(f'ok  {name}  ${c:.3f}', flush=True)
    return c


def main():
    want = TEST if sys.argv[1:2] in (['test'], []) else sys.argv[1].split(',')
    for n in want:
        if not source(n)[1].exists():
            sys.exit(f'Missing source for {n}: {source(n)[1]}')
    key = m.api_key()
    OUT.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(max_workers=6) as ex:
        total = sum(ex.map(lambda n: run(key, n), want))
    print(f'Done, about ${total:.2f}.')


if __name__ == '__main__':
    main()
