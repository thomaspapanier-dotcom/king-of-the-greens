"""Paint the House Loyalty challenge art (badge + banner) for one House with OpenAI's image API.

Each request sends that House's King card plus a finished badge or banner of the same rarity (for the style and
the rim), and the challenge's art note from js/challenges.js with {House} filled in.
Results: "KOG Images/Generated/loyalty/<house>/badge-<id>-<house>.png" and banner-...; costs go to Generated/log.csv.
Nothing goes into the app until we bring them in.

Run:  python tools/make_loyalty_art.py hearts                 # all 5 badges and banners for Hearts
      python tools/make_loyalty_art.py hearts sworn-in,forever  # just these
      python tools/make_loyalty_art.py hearts --redo badge-forever   # paint one again
"""
import base64
import csv
import json
import pathlib
import re
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import make_art_variants as m  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
ORIG = ROOT / 'assets/originals/challenge-art'
IDS = ['sworn-in', 'true-colors', 'house-proud', 'pillar', 'forever']
# A finished challenge of the same rarity, for the look of the rim and the banner (Hearts ones where we can).
STYLE_REF = {'common': 'south', 'rare': 'birdie-500', 'very-rare': 'flawless-shawty', 'legendary': 'master-gardener',
             'impossible': 'royal-flush'}
RARITY = {
    'common': ('Common', 'Simple and clean. Badge: a brushed-silver rim. Banner: a clear, uncluttered scene.'),
    'rare': ('Rare', 'More detail. Badge: a sapphire-blue enamel rim with gold accents. Banner: a richer scene with more going on.'),
    'very-rare': ('Very Rare', 'Intricate. Badge: an amethyst-purple rim with gemstones and a soft glow. Banner: a detailed, atmospheric scene with dramatic light.'),
    'legendary': ('Legendary', 'Lavish, one notch below Mythic. Badge: a polished gold rim with engraved laurels, a few cut gems and a warm golden glow, with fine detail throughout. Banner: a grand, cinematic scene with rich golden lighting and plenty of story details to discover.'),
    'impossible': ('Mythic', 'The most exotic, detailed art in the game. Badge: a crimson-and-molten-gold rim with intricate filigree, embedded rubies, floating embers and a living aura, like a relic from another world. Banner: a breathtaking, otherworldly scene with extreme detail in every corner and spectacular lighting.'),
}
KING = {
    'spades': 'King of Spades (Royal Spade): classic country club, argyle sweater vest, pleated khakis, saddle shoes, calm old-money confidence',
    'hearts': 'King of Hearts (Heartbreak Golf Co.): sleek tour athlete, red and black performance gear, focused and intense',
    'clubs': 'King of Clubs (Clubs2Cozy): laid-back coastal, palm-print camp shirt, sunglasses on his crown, iced coffee',
    'diamonds': 'King of Diamonds (Dirty Diamond Ltd.): golf streetwear, diamond-print polo, gold chain, baggy pants, cocky',
}
STYLE = ('STYLE: vintage engraved playing-card illustration, bold ink linework, fine crosshatching, rich warm colors, '
         'matching image 2. No words, letters or numbers anywhere, and no real-world brand names or logos. Use playing-card '
         'suits, crowns, putters, golf balls, flags and greens as motifs.')


def challenges():
    s = (ROOT / 'js/challenges.js').read_text(encoding='utf8')
    body = s[s.index('export const CHALLENGES = ['):s.index('export const SECTIONS')]
    strs = re.compile(r"'((?:[^'\\]|\\.)*)'")
    out = {}
    for b in re.findall(r"\n  c\((.*?)\),(?=\n)", body, re.S):
        f = [x.replace("\\'", "'") for x in strs.findall(b)]
        d = dict(zip(['id', 'section', 'mode', 'rarity', 'suit', 'name', 'how', 'badge', 'banner'], f))
        if d['id'] in IDS:
            out[d['id']] = d
    return out


def prompt(ch, kind, house):
    H = house.title()
    label, look = RARITY[ch['rarity']]
    what = ch[kind].replace('{House}', H)
    name = ch['name'].replace('{House}', H)
    head = (f'Image 1 is the {KING[house].split(":")[0]} card: keep him exactly on-model (same face, curled white hair, swirled '
            f'mustache and beard, gold crown, outfit and personality: {KING[house].split(": ", 1)[1]}). Image 2 is a finished '
            f'{kind} from the same game at the same rarity: match its style, finish and level of detail, but make a completely '
            f'new picture.\n'
            f'This is the {kind.upper()} for the "{name}" challenge in my putting game, King of the Greens: a House Loyalty '
            f'reward for staying with the House of {H}. {label.upper()} rarity. {look}\n')
    if kind == 'badge':
        return (head + f'BADGE: {what}\nSquare, transparent background: one centered emblem inside the rim. It must still read at a '
                       f'tiny size (about a fingernail on a phone), so use a bold silhouette and no small text. Use the {H} '
                       f'suit color and symbol.\n' + STYLE)
    return (head + f'BANNER: {what}\nWide landscape, no text. The app shows it as a long thin strip across the screen (about 4 '
                   f'wide by 1 tall) cut from the upper part of the image, and the app lays the badge over the far left '
                   f'itself: keep faces, crowns and the main action in the upper-middle band (roughly the top 15% to 50% of '
                   f'the picture) and the far left calmer. Do NOT paint any badge, medallion, emblem, shield, frame, '
                   f'border or circle anywhere in the picture: the far left is just calm scenery (sky, grass, trees).\n' + STYLE)


def paint(key, ch, kind, house, out):
    name = f'{kind}-{ch["id"]}-{house}'
    fields = {'model': 'gpt-image-2.6-sunburst', 'prompt': prompt(ch, kind, house),
              'size': '1024x1024' if kind == 'badge' else '1536x1024', 'quality': 'high', 'output_format': 'png', 'n': '1'}
    if kind == 'badge':
        fields['background'] = 'transparent'
    files = [m.KING_CARD[house], ORIG / f'{kind}-{STYLE_REF[ch["rarity"]]}.png']
    body, ctype = m.multipart(fields, [('image[]', f) for f in files])
    for attempt in range(5):
        req = urllib.request.Request(m.API, data=body, method='POST', headers={'Authorization': f'Bearer {key}', 'Content-Type': ctype})
        try:
            with urllib.request.urlopen(req, timeout=900) as r:
                res = json.loads(r.read())
            break
        except urllib.error.HTTPError as e:
            print(f'  {name}: {e.code} {e.read().decode("utf8", "replace")[:300]}', flush=True)
            time.sleep(10 * (attempt + 1))
        except (urllib.error.URLError, TimeoutError) as e:
            print(f'  {name}: {e}, retrying', flush=True)
            time.sleep(10 * (attempt + 1))
    else:
        print(f'FAIL {name}', flush=True)
        return 0
    (out / f'{name}.png').write_bytes(base64.b64decode(res['data'][0]['b64_json']))
    c = m.cost(res.get('usage'))
    with open(m.OUT / 'log.csv', 'a', newline='', encoding='utf8') as f:
        csv.writer(f).writerow([time.strftime('%Y-%m-%d %H:%M:%S'), f'loyalty/{house}/{name}.png', 'ok', f'{c:.4f}', json.dumps(res.get('usage'))])
    print(f'ok  {name}  ${c:.3f}', flush=True)
    return c


def main():
    redo = set(sys.argv[sys.argv.index('--redo') + 1].split(',')) if '--redo' in sys.argv else set()
    args = [a for a in sys.argv[1:] if not a.startswith('--') and set(a.split(',')) != redo]
    house = args[0] if args else 'hearts'
    want = args[1].split(',') if len(args) > 1 else IDS
    out = m.OUT / 'loyalty' / house
    out.mkdir(parents=True, exist_ok=True)
    chs = challenges()
    jobs = [(chs[i], k) for i in want for k in ('badge', 'banner')
            if f'{k}-{i}' in redo or not (out / f'{k}-{i}-{house}.png').exists()]
    if redo:
        jobs = [(c, k) for c, k in jobs if f'{k}-{c["id"]}' in redo]
    print(f'{len(jobs)} pictures for {house}')
    key = m.api_key()
    with ThreadPoolExecutor(4) as ex:
        total = sum(ex.map(lambda j: paint(key, j[0], j[1], house, out), jobs))
    print(f'Done, about ${total:.2f}.')


if __name__ == '__main__':
    main()
