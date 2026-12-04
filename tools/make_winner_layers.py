"""Winner screen in layers: a crowd scene with an empty middle, plus each King and Queen painted on their own with a
see-through background (a "winner" pose and a "partner" pose), so the app can stack the right ones for any match.

Results go to "KOG Images/Generated/winner/layers/"; costs to Generated/log.csv.
Run:  python tools/make_winner_layers.py test      # the trial: one empty scene + the v4 King of Hearts (winner)
                                                   #   and the v3 Queen of Diamonds (partner), then a stacked preview
      python tools/make_winner_layers.py stack     # just re-make the stacked preview
"""
import base64
import csv
import json
import pathlib
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor

from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import make_art_variants as m  # noqa: E402
import make_menu_art as mm  # noqa: E402

WIN = m.OUT / 'winner'
OUT = WIN / 'layers'
SRC = WIN / 'duos-c-putter-2.png'  # the finished duos picture: the scene, and the two poses to copy
# Where the pair stands in SRC (1536 x 1024): the winner on the left, the partner on the right.
WINNER_BOX = (470, 90, 770, 1010)
PARTNER_BOX = (720, 90, 1010, 1010)

POSES = {
    'winner': ('striding toward the viewer, beaming, holding a putter straight up high above the head in one hand, the '
               'other arm raised high with the hand open (ready for a high five)'),
    'partner': ('jumping in the air with joy, knees bent, one arm raised high with the hand open for a high five, the '
                'other hand holding a putter angled down beside the body, grinning'),
}

SCENE_PROMPT = (
    'Image 1 is a finished painting. Repaint it keeping everything exactly the same (the clubhouse, fairway, trees, sky, '
    'light, colours, framing, painted style and every person in the crowd, in the same places and poses) with one '
    'change: remove the two winners in the middle of the picture (the man holding the putter up and the woman jumping '
    'beside him). Where they stood, paint the open fairway grass and whatever was behind them, so the middle of the '
    'picture is an empty patch of grass with the crowd around it. No words, letters, numbers, real brand names or logos. '
    'One single picture.'
)
FIGURE_PROMPT = (
    'Image 1 is a playing card of {who}. Image 2 shows the pose to copy.\n'
    'Paint {who_short} alone, full-length from crown to shoes, in this pose: {pose}. Same pose and angle as image 2. '
    '{he_she} looks exactly like the card: the same face, age, skin, hair, beard, outfit, colours, shoes and gold crown '
    '(a King keeps any cap or sunglasses he wears on the card, with the crown on it). Bright sunny afternoon light from '
    'the upper left, in the same realistic, richly detailed illustrated style as the card: fine linework and '
    'crosshatching, lifelike face.\n'
    'Only the person and the putter, on a completely transparent background: no ground, no grass, no shadow, no scenery, '
    'no card frame, no corner letters. No words, letters, numbers, real brand names or logos.'
)


def call(key, fields, files, name):
    body, ctype = m.multipart(fields, [('image[]', f) for f in files])
    for attempt in range(5):
        req = urllib.request.Request(m.API, data=body, method='POST', headers={'Authorization': f'Bearer {key}', 'Content-Type': ctype})
        try:
            with urllib.request.urlopen(req, timeout=900) as r:
                res = json.loads(r.read())
            break
        except urllib.error.HTTPError as e:
            msg = e.read().decode('utf8', 'replace')[:300]
            print(f'  {name}: {e.code} {msg}', flush=True)
            if e.code == 400 and 'background' in msg and 'background' in fields:
                fields = {k: v for k, v in fields.items() if k != 'background'}  # model can't do see-through: plain backdrop
                fields['prompt'] = fields['prompt'].replace('on a completely transparent background', 'on a completely flat, plain, solid pure magenta (#FF00FF) background')
                body, ctype = m.multipart(fields, [('image[]', f) for f in files])
                continue
            time.sleep(10 * (attempt + 1))
        except (urllib.error.URLError, TimeoutError) as e:
            print(f'  {name}: {e}, retrying', flush=True)
            time.sleep(10 * (attempt + 1))
    else:
        print(f'FAIL {name}', flush=True)
        return 0
    (OUT / f'{name}.png').write_bytes(base64.b64decode(res['data'][0]['b64_json']))
    c = m.cost(res.get('usage'))
    with open(m.OUT / 'log.csv', 'a', newline='', encoding='utf8') as f:
        csv.writer(f).writerow([time.strftime('%Y-%m-%d %H:%M:%S'), f'winner/layers/{name}.png', 'ok', f'{c:.4f}', json.dumps(res.get('usage'))])
    print(f'ok  {name}  ${c:.3f}  background={fields.get("background", "magenta")}', flush=True)
    return c


def scene(key, name='scene-test'):
    fields = {'model': 'gpt-image-2.6-sunburst', 'prompt': SCENE_PROMPT, 'size': '1536x1024', 'quality': 'high',
              'output_format': 'png', 'n': '1'}
    return call(key, fields, [SRC], name)


def figure(key, person, pose):
    r, look, suit = person
    name = f'{pose}-{"king" if r == "K" else "queen"}-{suit}-{look}'
    ref = OUT / f'pose-{pose}.png'
    if not ref.exists():
        Image.open(SRC).convert('RGB').crop(WINNER_BOX if pose == 'winner' else PARTNER_BOX).save(ref)
    king = r == 'K'
    prompt = FIGURE_PROMPT.format(who=mm.label(person), who_short=f"the {'King' if king else 'Queen'} of {suit.title()}",
                                  pose=POSES[pose], he_she='He' if king else 'She')
    fields = {'model': 'gpt-image-2.6-sunburst', 'prompt': prompt, 'size': '1024x1536', 'quality': 'high',
              'output_format': 'png', 'background': 'transparent', 'n': '1'}
    return call(key, fields, [mm.card(person), ref], name)


def cut_out(path):
    """The figure with a see-through background (keys out a magenta backdrop if the model couldn't do transparency),
    cropped to the person."""
    im = Image.open(path).convert('RGBA')
    px = im.load()
    if im.getpixel((2, 2))[3] == 255:  # an opaque backdrop: key out the magenta
        w, h = im.size
        for y in range(h):
            for x in range(w):
                r, g, b, a = px[x, y]
                if r > 180 and b > 180 and g < 110:
                    px[x, y] = (0, 0, 0, 0)
                elif r > 150 and b > 150 and g < 140:  # soft magenta fringe
                    px[x, y] = (r, g, b, 90)
    a = im.getchannel('A').point(lambda v: 0 if v < 40 else v)  # drop the faint haze the model leaves around a figure
    im.putalpha(a)
    return im.crop(a.getbbox())


# Where each figure goes in the 1536 x 1024 scene, matched to the pair in SRC:
# (top of the figure = putter tip / raised hand, bottom = lowest shoe, middle x, shadow y on the grass).
PLACE = {'winner': (65, 935, 610, 935), 'partner': (205, 825, 868, 905)}


def shadow(size, w, h):
    """A soft oval shadow on the grass, for under a figure's feet."""
    pad = 24  # room for the blur, so the edges stay soft
    sh = Image.new('L', (size[0] + 2 * pad, size[1] + 2 * pad), 0)
    ImageDraw.Draw(sh).ellipse((pad, pad, pad + w, pad + h), fill=110)
    return sh


def stack(scene_name='scene-test', winner='winner-king-hearts-v4', partner='partner-queen-diamonds-v3', out='stacked-test'):
    bg = Image.open(OUT / f'{scene_name}.png').convert('RGBA')
    for fig, pose in ((winner, 'winner'), (partner, 'partner')):
        top, bottom, mid, ground = PLACE[pose]
        im = cut_out(OUT / f'{fig}.png')
        h = bottom - top
        im = im.resize((int(im.width * h / im.height), h), Image.LANCZOS)
        # Shadow first (light from the upper left, so it falls a little to the right).
        sw, sh_h = int(im.width * 0.55), 34
        layer = Image.new('RGBA', bg.size, (0, 0, 0, 0))
        oval = shadow((sw, sh_h), sw - 1, sh_h - 1).filter(ImageFilter.GaussianBlur(9))
        layer.paste((20, 30, 10, 255), (mid - sw // 2 + 30 - 24, ground - sh_h // 2 - 24), oval)
        bg.alpha_composite(layer)
        bg.alpha_composite(im, (mid - im.width // 2, top))
    bg.convert('RGB').save(OUT / f'{out}.png')
    print('stacked ->', OUT / f'{out}.png')


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    what = sys.argv[1] if len(sys.argv) > 1 else 'test'
    if what == 'test':
        key = m.api_key()
        jobs = [lambda: scene(key), lambda: figure(key, ('K', 'v4', 'hearts'), 'winner'),
                lambda: figure(key, ('Q', 'v3', 'diamonds'), 'partner')]
        with ThreadPoolExecutor(3) as ex:
            total = sum(ex.map(lambda j: j(), jobs))
        print(f'Done, about ${total:.2f}.')
    stack()


if __name__ == '__main__':
    main()
