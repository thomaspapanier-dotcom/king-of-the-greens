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
import make_home_bg as hb  # noqa: E402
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
    a = keep_person(a)
    im.putalpha(a)
    return im.crop(a.getbbox())


def keep_person(a, cell=8):
    """Clear everything that isn't joined to the biggest shape (the person and their putter): stray specks and haze."""
    w, h = a.size
    gw, gh = (w + cell - 1) // cell, (h + cell - 1) // cell
    small = a.resize((gw, gh), Image.BOX).load()  # a cell counts if any of it is solid
    seen, best = set(), set()
    for sy in range(gh):
        for sx in range(gw):
            if small[sx, sy] == 0 or (sx, sy) in seen:
                continue
            comp, stack_ = set(), [(sx, sy)]
            seen.add((sx, sy))
            while stack_:
                x, y = stack_.pop()
                comp.add((x, y))
                for nx in (x - 1, x, x + 1):
                    for ny in (y - 1, y, y + 1):
                        if 0 <= nx < gw and 0 <= ny < gh and (nx, ny) not in seen and small[nx, ny] > 0:
                            seen.add((nx, ny))
                            stack_.append((nx, ny))
            if len(comp) > len(best):
                best = comp
    keep = Image.new('L', (gw, gh), 0)
    kp = keep.load()
    for x, y in best:
        kp[x, y] = 255
    keep = keep.resize((w, h), Image.NEAREST)
    return Image.composite(a, Image.new('L', (w, h), 0), keep)


# Where each figure goes in the 1536 x 1024 scene, matched to the pair in SRC:
# (top of the figure = putter tip / raised hand, bottom = lowest shoe, middle x, shadow y on the grass).
PLACE = {'winner': (65, 935, 610, 935), 'partner': (205, 825, 868, 905),
         'solo': (60, 890, 690, 890)}  # the one winner of a solo match, where he stands in a.png


def shadow(size, w, h):
    """A soft oval shadow on the grass, for under a figure's feet."""
    pad = 24  # room for the blur, so the edges stay soft
    sh = Image.new('L', (size[0] + 2 * pad, size[1] + 2 * pad), 0)
    ImageDraw.Draw(sh).ellipse((pad, pad, pad + w, pad + h), fill=110)
    return sh


def stack(scene_name='scene-test', winner='winner-king-hearts-v4', partner='partner-queen-diamonds-v3', out='stacked-test'):
    """partner=None: a solo win (one figure, standing where the solo winner stands)."""
    bg = Image.open(OUT / f'{scene_name}.png').convert('RGBA')
    figs = ((winner, 'solo'),) if partner is None else ((winner, 'winner'), (partner, 'partner'))
    for fig, pose in figs:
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


def sheet():
    """Every figure on one page per pose (8 across: Kings then Queens; v1-v4 x Spades, Hearts, Clubs, Diamonds),
    on the grass colour, and a few stacked samples."""
    from PIL import ImageFont
    font = ImageFont.truetype('arialbd.ttf', 18)
    for pose in ('winner', 'partner'):
        cw, ch = 200, 300
        page = Image.new('RGB', (8 * cw, 4 * (ch + 26)), (74, 110, 40))
        d = ImageDraw.Draw(page)
        for i, (r, v, suit) in enumerate(PEOPLE):
            name = f'{pose}-{"king" if r == "K" else "queen"}-{suit}-{v}'
            col, row = i % 8, i // 8
            x, y = col * cw, row * (ch + 26)
            d.text((x + cw // 2, y + 13), f'{r} {suit} {v}', font=font, fill=(255, 255, 255), anchor='mm')
            f = OUT / f'{name}.png'
            if not f.exists():
                d.text((x + cw // 2, y + 150), 'missing', font=font, fill=(255, 80, 80), anchor='mm')
                continue
            im = cut_out(f)
            im.thumbnail((cw - 10, ch - 6), Image.LANCZOS)
            page.paste(im, (x + (cw - im.width) // 2, y + 26 + ch - im.height), im)
        page.save(OUT / f'sheet-{pose}s.jpg', quality=85)
        print('sheet ->', OUT / f'sheet-{pose}s.jpg')


# ---------- the full set ----------
SUITS = ['spades', 'hearts', 'clubs', 'diamonds']
PEOPLE = [(r, v, s) for r in 'KQ' for v in ('v1', 'v2', 'v3', 'v4') for s in SUITS]
SOLO_SRC = WIN / 'a.png'
SOLO_SCENE_PROMPT = SCENE_PROMPT.replace(
    'remove the two winners in the middle of the picture (the man holding the putter up and the woman jumping beside him). '
    'Where they stood', 'remove the winner in the middle of the picture (the man striding forward holding the putter up). '
    'Where he stood')
# The crowd in a scene, with only two Houses in it, so a winner from either of the other two never meets their double.
CROWD_PROMPT = (
    'Image 1 is a finished painting. Images 2 to 5 are sheets of the four Kings (Spades, Hearts, Clubs, Diamonds, left to '
    'right) in four looks (white, Latino, Black and East Asian); images 6 to 9 are sheets of the four Queens (Spades, '
    'Hearts, Clubs, Diamonds) in the same four looks.\n'
    'Repaint image 1 keeping everything exactly the same (the clubhouse, fairway, trees, sky, light, colours, framing, '
    'painted style, the open grass in the middle, and every person in the crowd in the same place, pose and size) with one '
    'change: every crowned King and Queen in the crowd is from the House of {k1} or the House of {k2}, dressed in that '
    "House's outfit from the sheets. Anyone in the crowd now dressed as a King or Queen of {d1} or {d2} (their colours, "
    'patterns or suit symbols) becomes a King or Queen of {k1} or {k2} from the sheets, keeping their spot, pose, size and '
    'skin tone. Nobody in the crowd wears {d1} or {d2} clothes, colours or symbols. The camera crew stays as it is. Keep '
    'the middle of the picture empty grass. No words, letters, numbers, real brand names or logos. One single picture.'
)

# What each House wears (from the cards), so the painter can tell the two red Houses apart and spot the plaid.
OUTFITS = {
    'spades': 'Kings in a cream argyle sweater vest over a navy polo with khaki trousers; Queens in a black blazer with a '
              'bow tie and a black pleated skirt',
    'hearts': 'Kings in a red-and-black chevron zip top with little hearts on the sleeves, black trousers and a cap; Queens '
              'in a red zip polo with one long white sleeve, a white skirt with red trim and a red visor',
    'clubs': 'Kings in a green shirt printed with leaves and club symbols, with khaki trousers; Queens in plaid trousers, a '
             'cream top with a yellow sweater tied over the shoulders, and a headscarf with a flower',
    'diamonds': 'Kings in a black polo covered in small red diamonds, cream trousers, a gold chain and a backwards cap; '
                'Queens in a red-and-cream harlequin diamond skirt, a cream fur vest and red-and-white diamond socks',
}
CROWD_PROMPT2 = (
    'Image 1 is a finished painting. Images 2 to 5 are sheets of the four Kings (Spades, Hearts, Clubs, Diamonds, left to '
    'right) in four looks (white, Latino, Black and East Asian); images 6 to 9 are sheets of the four Queens (Spades, '
    'Hearts, Clubs, Diamonds) in the same four looks.' + chr(10) +
    'The four Houses dress like this:' + chr(10) + '{outfits}' + chr(10) +
    'Repaint image 1 keeping everything else exactly the same (the clubhouse, fairway, trees, sky, light, colours, framing, '
    'painted style, the open grass in the middle, and every person in the same place, pose and size) with one change: '
    'NOBODY in the picture is from the House of {d1} or the House of {d2}. Go through every crowned person one by one, '
    'left to right, including anyone standing on their own in the middle distance. Anyone dressed like {d1} or {d2} '
    'changes into the {k1} or {k2} outfit (a King into a King outfit, a Queen into a Queen outfit), keeping their face, '
    'skin, hair, crown, spot, pose and size. When you are done, every crowned person wears only {k1} or {k2} clothes: no '
    '{d1_look}. The camera crew stays as it is. Keep the middle of the picture empty grass. No words, letters, numbers, '
    'real brand names or logos. One single picture.'
)
LOOK = {'spades': 'argyle vests, black blazers or black pleated skirts', 'hearts': 'red chevron tops, hearts, or red polos with a white sleeve',
        'clubs': 'green leaf shirts, plaid trousers or yellow sweaters', 'diamonds': 'red diamond patterns, harlequin skirts or fur vests'}


def crowd2(key, base, d1, d2):
    k1, k2 = [s for s in SUITS if s not in (d1, d2)]
    outfits = chr(10).join(f'- {h.title()}: {OUTFITS[h]}.' for h in SUITS)
    prompt = CROWD_PROMPT2.format(outfits=outfits, k1=k1.title(), k2=k2.title(), d1=d1.title(), d2=d2.title(),
                                  d1_look=f'{LOOK[d1]}, and no {LOOK[d2]}')
    fields = {'model': 'gpt-image-2.6-sunburst', 'prompt': prompt, 'size': '1536x1024', 'quality': 'high',
              'output_format': 'png', 'n': '1'}
    return call(key, fields, [OUT / f'scene-{base}.png'] + hb.SHEETS, f'scene-{base}-no-{d1}-{d2}')


def crowd_names():
    from itertools import combinations
    return [(base, a, b) for base in ('solo', 'duos') for a, b in combinations(SUITS, 2)]


def crowd(key, base, d1, d2):
    k1, k2 = [s for s in SUITS if s not in (d1, d2)]
    prompt = CROWD_PROMPT.format(k1=k1.title(), k2=k2.title(), d1=d1.title(), d2=d2.title())
    fields = {'model': 'gpt-image-2.6-sunburst', 'prompt': prompt, 'size': '1536x1024', 'quality': 'high',
              'output_format': 'png', 'n': '1'}
    return call(key, fields, [OUT / f'scene-{base}.png'] + hb.SHEETS, f'scene-{base}-no-{d1}-{d2}')


def run_all(key, jobs, workers=4):
    with ThreadPoolExecutor(workers) as ex:
        return sum(ex.map(lambda j: j(), jobs))


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    what = sys.argv[1] if len(sys.argv) > 1 else 'test'
    if what == 'figures':  # all 64 figures (skips any already painted)
        key = m.api_key()
        jobs = [(lambda p=p, pose=pose: figure(key, p, pose)) for pose in ('winner', 'partner') for p in PEOPLE
                if not (OUT / f'{pose}-{"king" if p[0] == "K" else "queen"}-{p[2]}-{p[1]}.png').exists()]
        print(f'{len(jobs)} figures to paint', flush=True)
        print(f'Done, about ${run_all(key, jobs):.2f}.')
        return
    if what == 'scenes1':  # the empty solo scene + one crowd version to check before the rest
        key = m.api_key()
        import shutil
        if not (OUT / 'scene-duos.png').exists():
            shutil.copy(OUT / 'scene-test.png', OUT / 'scene-duos.png')
        t = run_all(key, [lambda: call(key, {'model': 'gpt-image-2.6-sunburst', 'prompt': SOLO_SCENE_PROMPT,
                                             'size': '1536x1024', 'quality': 'high', 'output_format': 'png', 'n': '1'},
                                       [SOLO_SRC], 'scene-solo'),
                          lambda: crowd(key, 'duos', 'hearts', 'diamonds')])
        print(f'Done, about ${t:.2f}.')
        return
    if what == 'scenes':  # every crowd version not yet painted
        key = m.api_key()
        jobs = [(lambda b=b, x=x, y=y: crowd(key, b, x, y)) for b, x, y in crowd_names()
                if not (OUT / f'scene-{b}-no-{x}-{y}.png').exists()]
        print(f'{len(jobs)} scenes to paint', flush=True)
        print(f'Done, about ${run_all(key, jobs):.2f}.')
        return
    if what == 'sheet':  # contact sheets of every figure, and sample stacked pictures
        sheet()
        return
    if what == 'rescenes':  # repaint the crowd versions that kept people from a House they should leave out
        key = m.api_key()
        old = OUT / 'old'
        old.mkdir(exist_ok=True)
        redo = [(b, x, y) for b, x, y in crowd_names() if (x, y) != ('hearts', 'diamonds')]
        for b, x, y in redo:
            f = OUT / f'scene-{b}-no-{x}-{y}.png'
            if f.exists():
                f.replace(old / f.name)
        print(f'{len(redo)} scenes to repaint', flush=True)
        print(f'Done, about ${run_all(key, [(lambda b=b, x=x, y=y: crowd2(key, b, x, y)) for b, x, y in redo]):.2f}.')
        return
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
