"""Paint the winner-screen picture: a crowd of Kings and Queens celebrating on a fairway, the winner in the middle
holding a putter high in the air (OpenAI's image API, edits with the cards as references).

Each request sends the winner's card plus the King and Queen sheets of all four looks, so the crowd is made of people
from the deck. Results: "KOG Images/Generated/winner/<name>.png"; costs go to Generated/log.csv.
Run:  python tools/make_winner_art.py                 # versions a, b, c with the v3 King of Hearts as the winner
      python tools/make_winner_art.py a,b             # just these
      python tools/make_winner_art.py duos-a,duos-b,duos-c   # duos: two winners, in the same scene as version a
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

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import make_art_variants as m  # noqa: E402
import make_home_bg as hb  # noqa: E402
import make_menu_art as mm  # noqa: E402

OUT = m.OUT / 'winner'
WINNER = ('K', 'v3', 'hearts')

BASE = (
    'Image 1 is the winner: {who}. Images 2 to 5 are sheets of the four Kings (Spades, Hearts, Clubs, Diamonds, left to '
    'right) in four looks (white, Latino, Black and East Asian); images 6 to 9 are sheets of the four Queens (Spades, '
    'Hearts, Clubs, Diamonds) in the same four looks.\n'
    'Paint the victory picture for my putting game, King of the Greens: the moment right after the winning putt.\n'
    'THE WINNER: in the middle of the picture, a little in front of everyone, the winner from image 1 strides toward the '
    'viewer, beaming, holding a putter straight up high above his head in one hand, the other hand pumping. He looks '
    'exactly like his card: the same face, age, skin, hair, beard, outfit, shoes and gold crown (he keeps the cap he wears '
    'on the card, with the crown on it). Leave a little open grass around him so nobody overlaps him.\n'
    'THE CROWD: about 20 to 24 other Kings and Queens from the sheets (images 2 to 9), real people with their own faces and '
    'outfits from the sheets, each with a gold crown, men and women of all four looks, each person only once and nobody a '
    'copy of the winner. They spread out in a loose, wide line across the fairway on both sides of him, celebrating: '
    'arms raised, clapping, cheering, high-fiving, a few filming on their phones, one holding a big camera on his '
    'shoulder. {extra}\n'
    'THE SETTING: {setting}\n'
    'FRAMING: a wide, zoomed-out shot, like a photo taken from a little way down the fairway. Everyone is full-length '
    '(crowns to shoes) and fairly small, all inside the middle half of the picture\'s height, with open sky above and '
    'open grass below, because only a wide strip through the middle will be used.\n'
    'STYLE: the same realistic, richly detailed illustrated style as the cards: fine linework and crosshatching, lifelike '
    'faces, bright and luminous. Do not copy card frames or corner letters. No words, letters, numbers, banners, social '
    'media names, real brand names or logos anywhere. One single picture, not a collage.'
)
VERSIONS = {
    'a': dict(extra='',
              setting='A bright, sunny summer afternoon at a grand golf club: a big stone-and-timber clubhouse with a wide '
                      'porch, rocking chairs and white hydrangeas on the right, rolling green fairways and tall trees on '
                      'the left, a clear blue sky. A few golf carts parked in the background.'),
    'b': dict(extra='Two of them carry a small gold trophy and a bottle of champagne spraying into the air.',
              setting='Golden late-afternoon light at a grand golf club: a big stone-and-timber clubhouse with a wide '
                      'porch and flower beds on the right, rolling fairways and oak trees on the left, a warm sky with a '
                      'few soft clouds. Golf carts parked in the background.'),
    'c': dict(extra='Confetti in gold and red drifts through the air.',
              setting='A bright, sunny day at a grand golf club: a big stone-and-timber lodge-style clubhouse with tall '
                      'windows and a porch on the right, rolling green hills and pine trees on the left, a clear blue '
                      'sky. A few golf carts and a putting green in the background.'),
}


# Duos: the same scene as version a, two winners celebrating together in the middle.
DUO = [('K', 'v4', 'hearts'), ('Q', 'v3', 'diamonds')]
DUOS_BASE = (
    'Image 1 is a finished painting of the victory moment in my putting game. Image 2 is {a} and image 3 is {b}. Images 4 '
    'to 7 are sheets of the four Kings (Spades, Hearts, Clubs, Diamonds) in four looks (white, Latino, Black and East '
    'Asian); images 8 to 11 are sheets of the four Queens in the same four looks.\n'
    'Repaint image 1 for a team win: keep the same scene, clubhouse, fairway, sky, light, colours, framing and painted '
    'style, and the same celebrating crowd of Kings and Queens spread out on both sides. Replace the single winner in the '
    'middle with the two winning teammates, side by side in the middle, a little in front of everyone, with a little open '
    'grass around the pair so nobody in the crowd overlaps them:\n'
    '- {a_short} (image 2) strides toward the viewer, beaming, holding a putter straight up high above his head in one '
    'hand.\n'
    '- Right beside him, {b_short} (image 3), his teammate, celebrates with him: {pose}\n'
    'Each of the two looks exactly like their card: the same face, age, skin, hair, outfit, shoes and gold crown (a King '
    'keeps any cap he wears on his card, with the crown on it). Nobody in the crowd may look like either of them or wear '
    'their outfits: if the crowd has someone like that, make them a different King or Queen from the sheets.\n'
    'Everyone stays full-length and fairly small, inside the middle half of the height of the picture. Do not copy card '
    'frames or corner letters. No words, letters, numbers, banners, social media names, real brand names or logos '
    'anywhere. One single picture, not a collage.'
)
DUOS = {
    'duos-a': 'one arm around his shoulders, the other fist punched high in the air, shouting with joy.',
    'duos-b': 'both arms thrown up in the air, laughing, leaning into him, their hips bumping.',
    'duos-c': 'jumping in the air beside him with one hand raised for a high five with his free hand, both grinning.',
}


# Touch-ups of a finished duos picture: (source picture, prompt). Image 1 the picture, 2 and 3 the two winners' cards.
TOUCHUPS = {
    'duos-c-putter': ('duos-c', (
        'Image 1 is a finished painting. Image 2 is {a} and image 3 is {b}, the two winners in the middle of it. '
        'Repaint image 1 keeping everything exactly the same (the scene, the crowd, the two winners, their faces, '
        'outfits, crowns, poses, the high five, the light, colours, framing and painted style) with one change: the '
        'Queen of Diamonds also holds a putter, in her other hand (the one not doing the high five), the same kind of '
        'putter as the King\'s and held the way she holds hers on her card: the grip in her hand, the putter angled '
        'down beside her. Each of the two still looks exactly like their card. No words, letters, numbers, real brand '
        'names or logos anywhere. One single picture.')),
}


def duos_prompt(name):
    if name.startswith('duos-c-putter'):
        a, b = DUO
        return TOUCHUPS['duos-c-putter'][1].format(a=mm.label(a), b=mm.label(b))
    a, b = DUO
    return DUOS_BASE.format(a=mm.label(a), b=mm.label(b), a_short=f'the King of {a[2].title()}',
                            b_short=f'the Queen of {b[2].title()}', pose=DUOS[name])


def duos_files():
    return [OUT / 'a.png'] + [mm.card(p) for p in DUO] + hb.SHEETS


def run(key, name):
    if name.startswith('duos-c-putter'):
        prompt, files = duos_prompt(name), [OUT / 'duos-c.png'] + [mm.card(p) for p in DUO]
    elif name in DUOS:
        prompt, files = duos_prompt(name), duos_files()
    else:
        prompt, files = BASE.format(who=mm.label(WINNER), **VERSIONS[name]), [mm.card(WINNER)] + hb.SHEETS
    fields = {'model': 'gpt-image-2.6-sunburst', 'prompt': prompt, 'size': '1536x1024', 'quality': 'high',
              'output_format': 'png', 'n': '1'}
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
    (OUT / f'{name}.png').write_bytes(base64.b64decode(res['data'][0]['b64_json']))
    c = m.cost(res.get('usage'))
    with open(m.OUT / 'log.csv', 'a', newline='', encoding='utf8') as f:
        csv.writer(f).writerow([time.strftime('%Y-%m-%d %H:%M:%S'), f'winner/{name}.png', 'ok', f'{c:.4f}', json.dumps(res.get('usage'))])
    print(f'ok  {name}  ${c:.3f}', flush=True)
    return c


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    want = sys.argv[1].split(',') if len(sys.argv) > 1 else list(VERSIONS)
    assert all(f.exists() for f in [mm.card(WINNER)] + duos_files())
    key = m.api_key()
    with ThreadPoolExecutor(3) as ex:
        total = sum(ex.map(lambda n: run(key, n), want))
    print(f'Done, about ${total:.2f}.')


if __name__ == '__main__':
    main()
