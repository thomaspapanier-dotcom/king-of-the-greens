"""Repaint King v1 art so the Kings look like real men (matching the Queens), keeping everything else the same.

Each request sends: 1) the picture to repaint, 2) Tommy's example of realistic Kings, 3) a Queen card for the style.
Results: "KOG Images/Generated/real-kings-v1/". Costs are logged to Generated/log.csv.
Run:  python tools/make_real_kings.py test          the 4 cards and 2 banners
      python tools/make_real_kings.py banner-north,card-spades,...
      python tools/make_real_kings.py all             every King v1 banner and badge not made yet
      python tools/make_real_kings.py v2 cards        King v2 (v3, v4) cards, made from the realistic v1 cards
      python tools/make_real_kings.py v2 all          every King v2 banner and badge, made from the finished v1 pictures
"""
import base64
import csv
import json
import sys
import time
import urllib.error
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


# Each King is his own man: different ages, faces, hair and beards, so they don't all look alike.
LOOK = {
    'spades': ('He is about 65, polished old money and a little smug: silver-white hair combed neatly back, a short, neatly '
               'trimmed white beard and a groomed, waxed white mustache, fine aristocratic features and sharp light eyes.'),
    'clubs': ('He is about 58, laid-back and easygoing: long, loose, wavy white beach hair down to his shoulders, a big bushy '
              'white beard, deeply sun-tanned weathered skin and deep laugh lines.'),
    'hearts': ('He is about 40: short dark brown hair just starting to gray at the temples, a short dark stubble beard, a strong '
               'jaw, a furrowed brow and an intense, competitive focus.'),
    'diamonds': ('He is about 28, the youngest King, with streetwear swagger: a young, smooth face, bleached platinum-blond hair '
                 'that is short on the sides, a thin mustache and a neat short goatee, and a confident, cocky look.'),
}


def card_prompt(suit):
    return ('Image 1 is the playing card to recreate. Image 2 is a Queen card from the same deck, showing the realistic, '
            'lifelike illustrated style to match.\n'
            'Recreate image 1 exactly: the same composition and framing, the same scene, background, lighting and colors, '
            'every object, his outfit with its logos, patches and patterns, his pose, gesture and where he is looking, '
            'the card border, the corner letters and suit symbols, and the same detailed illustrated linework and crosshatching. '
            'Everything on his head stays exactly as in image 1: the crown, and any backwards cap worn under the crown or '
            'anything resting on the crown. '
            'Change only the King himself: redraw him as a real, lifelike white man instead of a stylized playing-card face, '
            'as lifelike as the Queen in image 2, with a real individual face, real hair and beard with natural texture, '
            f'and realistic hands and body. {LOOK[suit]} '
            'Do not add or change any text. Don\'t change anything else.')


# The other King looks are made from the realistic v1 cards: same man, same age, hair, beard and hat; new skin and face.
TONE = {
    'v2': ('brown', 'a warm medium brown skin tone'),
    'v3': ('black', 'a deep, dark brown skin tone'),
    'v4': ('eastasian', 'an East Asian skin tone'),
}


def look_card_prompt(look):
    return ('Recreate the attached playing card exactly: the same composition, scene, background, lighting and colors, his '
            'outfit with its logos and patterns, his pose, gesture and where he is looking, everything on his head (the crown, '
            'and any cap under it or sunglasses on it), the card border, the corner letters and suit symbols, and the same '
            'realistic, detailed illustrated linework and crosshatching. '
            f'Change only who he is: he is now a man with {TONE[look][1]}, with his own distinct, real, natural face (nothing '
            'exaggerated or caricatured), just as lifelike as the man on the attached card. Keep his age, his expression and '
            'attitude, the same hairstyle, hair color and length, and the same beard and mustache style and color. '
            'Do not add or change any text. Don\'t change anything else.')


# Each King look matches the Queens of that look: each King is made from his realistic v1 card with the Queen card of
# his suit (same look) attached for the skin tone and features.
MATCH = {
    'v2': ('a Latino (Hispanic) man', 'warm medium brown skin tone', 'dark brown eyes, dark brows, and his own distinct, real, natural Latino face', {
        'spades': 'salt-and-pepper silver hair with some dark strands still in it, and a matching trimmed salt-and-pepper beard and waxed mustache',
        'hearts': 'thick black hair and black stubble',
        'clubs': 'long, wavy gray-and-white hair and a big bushy gray-and-white beard',
        'diamonds': 'black hair with a bleached platinum top and short faded sides, and a thin black mustache and short goatee',
    }),
    'v3': ('a Black man', 'deep, dark brown skin tone', 'dark brown eyes, and his own distinct, real, natural face as a Black man', {
        'spades': 'short, neatly groomed silver-white hair, a short, neatly trimmed white beard and a groomed, waxed white mustache',
        'hearts': 'a short black fade and a short black stubble beard',
        'clubs': 'long gray-and-white locs down to his shoulders and a big bushy gray-and-white beard',
        'diamonds': 'short bleached platinum-blond twists with faded sides, and a thin black mustache and short goatee',
    }),
    'v4': ('an East Asian man', 'light-to-medium warm East Asian skin tone', 'dark brown eyes, and his own distinct, real, natural East Asian face', {
        'spades': 'silver-white hair combed neatly back, a short, neatly trimmed white beard and a groomed, waxed white mustache',
        'hearts': 'thick, straight black hair and a short black stubble beard',
        'clubs': 'long, loose gray-and-white hair down to his shoulders and a big bushy gray-and-white beard',
        'diamonds': 'bleached platinum-blond hair that is short on the sides, and a thin black mustache and short goatee',
    }),
}


def matched_prompt(look, suit):
    who, skin, face, hair = MATCH[look]
    return ('Image 1 is the playing card to recreate. Image 2 is the Queen of the same suit from the same deck.\n'
            'Recreate image 1 exactly: the same composition, scene, background, lighting and colors, his outfit with its logos '
            'and patterns, his pose, gesture and where he is looking, everything on his head (the crown, and any cap under it '
            'or sunglasses on it), the card border, the corner letters and suit symbols, and the same realistic, detailed '
            'illustrated linework and crosshatching. '
            f'Change only who he is: he is now {who} of the same ethnicity as the Queen in image 2, with the same {skin} as '
            f'her (clearly not a tanned white man), {face} (nothing exaggerated or caricatured), just as lifelike as image 1. '
            f'Keep his age, expression and attitude, and the same overall look, now with {hair[suit]}. '
            'Do not add or change any text. Don\'t change anything else.')


def make_look_cards(look, suits):
    key = m.api_key()
    out = m.OUT / f'real-kings-{look}'
    out.mkdir(parents=True, exist_ok=True)

    def one(suit):
        text = matched_prompt(look, suit)
        fields = {'model': 'gpt-image-2.6-sunburst', 'prompt': text, 'size': '1024x1536', 'quality': 'high',
                  'output_format': 'png', 'n': '1'}
        refs = [m.queen_card(suit, TONE[look][0])]
        body, ctype = m.multipart(fields, [('image[]', OUT / f'card-{suit}.png')] + [('image[]', r) for r in refs])
        req = urllib.request.Request(m.API, data=body, method='POST', headers={'Authorization': f'Bearer {key}', 'Content-Type': ctype})
        with urllib.request.urlopen(req, timeout=600) as r:
            res = json.loads(r.read())
        (out / f'card-{suit}.png').write_bytes(base64.b64decode(res['data'][0]['b64_json']))
        c = m.cost(res.get('usage'))
        with open(m.OUT / 'log.csv', 'a', newline='', encoding='utf8') as f:
            csv.writer(f).writerow([time.strftime('%Y-%m-%d %H:%M:%S'), f'{out.name}/card-{suit}.png', 'ok', f'{c:.4f}', json.dumps(res.get('usage'))])
        print(f'ok  {look} {suit}  ${c:.3f}', flush=True)
        return c

    with ThreadPoolExecutor(max_workers=4) as ex:
        print(f'Done, about ${sum(ex.map(one, suits)):.2f}.')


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


def kings_sheet(look='v1'):
    """The four realistic King cards of a look side by side (Spades, Hearts, Clubs, Diamonds): one reference picture."""
    from PIL import Image
    folder = m.OUT / f'real-kings-{look}'
    path = m.REFS / f'real-kings-{look}.png'
    cards = [folder / f'card-{s}.png' for s in m.SUITS]
    if not path.exists() or path.stat().st_mtime < max(c.stat().st_mtime for c in cards):
        sheet = Image.new('RGB', (4 * 512, 768), 'white')
        for i, c in enumerate(cards):
            sheet.paste(Image.open(c).convert('RGB').resize((512, 768), Image.LANCZOS), (i * 512, 0))
        sheet.save(path)
    return path


# Who is who where the model guessed wrong on its own (checked by eye against the originals).
WHO_IS = {
    'clean-sheet': 'The King on the left, in the robe with spades, is the King of Spades; the King on the right is the King of Hearts.',
    'defend-throne': 'The King is the King of Spades.',
    'ice-cold': 'The King is the King of Clubs.',
    'par-500': 'The King is the King of Clubs.',
    'realm-raider': ('The King at the ship\'s wheel, in the green jacket with diamonds, is the King of Diamonds; the King on the left '
                     'is the King of Spades; the King with the telescope is the King of Clubs; the King up on the deck is the King of Hearts.'),
    'untouchable': ('In image 1 the Kings are, from left to right: the King of Hearts (red tuxedo), the King of Diamonds (gold jacket), '
                    'the King of Spades (on the throne, navy blazer) and the King of Clubs (green and white cardigan).'),
    'long-live': ('In image 1 the Kings are, from left to right: the King of Clubs, the King of Hearts, the King of Spades and, in front, '
                  'the King of Diamonds.'),
    'hit-it-end-it': ('In image 1 the Kings are, from left to right: the King of Diamonds, the King of Hearts, the King of Spades '
                      '(black jacket) and the King of Clubs.'),
    'him': 'The King is the King of Diamonds.',
    'birdie-100': 'The King is the King of Clubs.',
    'new-faces': 'The King is the King of Clubs.',
    'northeast': 'The King is the King of Spades.',
    'triple-digits': 'The King is the King of Diamonds. The picture stays black and white, exactly as in image 1.',
    'badge-west': 'The King is the King of Clubs.',
    'field-trip': 'The King is the King of Clubs.',
    'dynamic-duo': 'The King on the left is the King of Clubs; the King on the right is the King of Hearts.',
    'four-of-a-kind': 'The King is the King of Diamonds.',
    'iron-man': 'The King is the King of Spades.',
    'long-way-home': 'The King is the King of Spades.',
    'midwest': 'The King is the King of Clubs.',
    'west-coast-region': 'The King is the King of Clubs.',
}
KEEP_CLOTHES = ('IMPORTANT: image 2 is only for each King\'s face, age, skin, hair and beard. Ignore the clothes in image 2 completely. '
                'Every King wears exactly the same clothes as in image 1 (the same garments, colors, patterns, logos and accessories), '
                'even when they are completely different from what he wears in image 2. Never swap a King\'s outfit for his outfit in '
                'image 2. Make one single picture, not a grid or a collage. ')


def scene_prompt(kind, cid):
    lineup = (f'In image 1 the Kings are, from left to right: {", ".join("the King of " + s for s in m.LINEUPS[cid])}. '
              if cid in m.LINEUPS else '') + who_is(kind, cid)
    frame = ('Keep the transparent background and the badge shape exactly as in image 1. ' if kind == 'badge'
             else 'Keep the same wide framing and size. ')
    return ('Image 1 is the picture to recreate. Image 2 shows the four Kings as real, lifelike men, from left to right: '
            'the King of Spades, the King of Hearts, the King of Clubs and the King of Diamonds.\n'
            'Recreate image 1 exactly: the same composition, the same scene, background, lighting and colors, every object, '
            'every outfit with its logos, patches and patterns, every pose and gesture, the crowns, and the same detailed '
            'illustrated linework and crosshatching. ' + frame +
            'Change only the Kings themselves: each King in image 1 becomes the same man as that King in image 2, with his '
            'face, age, skin, hair and beard, drawn just as realistically as in image 2, with realistic hands and bodies. '
            'Tell the Kings apart by the suit symbol on their crown or clothes, or by their outfit. ' + lineup +
            'Each King keeps the expression, attitude and pose he has in image 1. Whatever a King wears on his head stays as in '
            'image 1 (the crown always on top), except that whenever the King of Hearts wears a cap under his crown, it is a '
            'black fitted cap facing forward. ' + m.NO_CROWN + KEEP_CLOTHES +
            'Do not add or change any text. Don\'t change anything else.')


def who_is(kind, cid):
    note = WHO_IS.get(f'{kind}-{cid}') or (WHO_IS.get(cid) if kind == 'banner' else None)
    return note + ' ' if note else ''


EXTRA = {
    'v4': 'Make every King unmistakably East Asian, like a real Chinese, Japanese or Korean man: East Asian eye shape with '
          'single or low eyelids, a lower, flatter nose bridge, high cheekbones and a broad face. The older Kings too. ',
}


def look_scene_prompt(look, kind, cid):
    """King v2/v3/v4 banners and badges, made from the finished realistic v1 picture."""
    who, skin = MATCH[look][0], MATCH[look][1]
    lineup = (f'In image 1 the Kings are, from left to right: {", ".join("the King of " + s for s in m.LINEUPS[cid])}. '
              if cid in m.LINEUPS else '') + who_is(kind, cid)
    frame = ('Keep the transparent background and the badge shape exactly as in image 1. ' if kind == 'badge'
             else 'Keep the same wide framing and size. ')
    return ('Image 1 is the picture to recreate. Image 2 shows the four Kings of this set as real, lifelike men, from left to '
            'right: the King of Spades, the King of Hearts, the King of Clubs and the King of Diamonds.\n'
            'Recreate image 1 exactly: the same composition, the same scene, background, lighting and colors, every object, '
            'every outfit with its logos, patches and patterns, every pose, gesture and expression, everything on the Kings\' '
            'heads (crowns, caps, sunglasses), and the same realistic, detailed illustrated linework and crosshatching. ' + frame +
            'Change only who each King is: each King in image 1 becomes the same man as that King in image 2, with his face, '
            f'age, skin, hair and beard. Every King is {who} with a {skin} (clearly not a tanned white man), exactly as in image 2. '
            + EXTRA.get(look, '') +
            'Tell the Kings apart by the suit symbol on their crown or clothes, or by their outfit. Each man in image 1 already '
            'looks like one of the four Kings in image 2 (by his age, hair and beard): he stays that same King. ' + lineup +
            m.NO_CROWN + KEEP_CLOTHES + 'Do not add or change any text. Don\'t change anything else.')


def batch_names():
    """The 106 challenge pictures that show a King (the same list as the King v2 set in js/tones.js)."""
    import re
    s = (m.ROOT / 'js/tones.js').read_text(encoding='utf8')
    t = s[s.index('export const TONED'):s.index('export const QUEENED')]
    body = re.search(r"brown: new Set\(\[(.*?)\]\)", t, re.S).group(1)
    return [k.split('/', 1)[1] for k in re.findall(r"'([^']+)'", body) if k.startswith('challenges/')]


def source(name):
    kind, cid = name.split('-', 1)
    if kind == 'card':
        return kind, m.KING_CARD[cid]
    return kind, m.ORIG / f'{name}.png'


def run(key, name, look='v1'):
    kind, src = source(name)
    out = m.OUT / f'real-kings-{look}'
    if look != 'v1':  # the other looks are made from the finished realistic v1 picture
        src = OUT / f'{name}.png'
    size = {'banner': '1536x1024', 'badge': '1024x1024', 'card': '1024x1536'}[kind]
    cid = name.split('-', 1)[1]
    text = (card_prompt(cid) if kind == 'card' else scene_prompt(kind, cid) if look == 'v1' else look_scene_prompt(look, kind, cid))
    fields = {'model': 'gpt-image-2.6-sunburst', 'prompt': text, 'size': size, 'quality': 'high', 'output_format': 'png', 'n': '1'}
    if kind == 'badge':
        fields['background'] = 'transparent'
    refs = [STYLE] if kind == 'card' else [kings_sheet(look)]
    body, ctype = m.multipart(fields, [('image[]', src)] + [('image[]', r) for r in refs])
    for attempt in range(5):
        req = urllib.request.Request(m.API, data=body, method='POST', headers={'Authorization': f'Bearer {key}', 'Content-Type': ctype})
        try:
            with urllib.request.urlopen(req, timeout=600) as r:
                res = json.loads(r.read())
            break
        except urllib.error.HTTPError as e:
            detail = e.read().decode('utf8', 'replace')
            if e.code in (429, 500, 502, 503, 504) and 'insufficient_quota' not in detail and attempt < 4:
                time.sleep(10 * 2 ** attempt)
                continue
            print(f'FAIL {name}  HTTP {e.code}: {detail[:200]}', flush=True)
            return 0.0
        except Exception as e:  # noqa: BLE001
            if attempt < 4:
                time.sleep(15)
                continue
            print(f'FAIL {name}  {e}', flush=True)
            return 0.0
    (out / f'{name}.png').write_bytes(base64.b64decode(res['data'][0]['b64_json']))
    c = m.cost(res.get('usage'))
    with open(m.OUT / 'log.csv', 'a', newline='', encoding='utf8') as f:
        csv.writer(f).writerow([time.strftime('%Y-%m-%d %H:%M:%S'), f'{out.name}/{name}.png', 'ok', f'{c:.4f}', json.dumps(res.get('usage'))])
    print(f'ok  {name}  ${c:.3f}', flush=True)
    return c


def main():
    if sys.argv[1:2] and sys.argv[1] in TONE:  # v2 cards  |  v2 spades,hearts  |  v2 all  |  v2 banner-north,...
        look, arg = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else 'cards')
        if arg == 'cards' or arg.split(',')[0] in m.SUITS:
            return make_look_cards(look, m.SUITS if arg == 'cards' else arg.split(','))
        out = m.OUT / f'real-kings-{look}'
        want = [n for n in batch_names() if not (out / f'{n}.png').exists()] if arg == 'all' else arg.split(',')
        missing = [n for n in want if not (OUT / f'{n}.png').exists()]
        if missing:
            sys.exit(f'Make these King v1 pictures first: {missing}')
        key = m.api_key()
        with ThreadPoolExecutor(max_workers=6) as ex:
            total = sum(ex.map(lambda n: run(key, n, look), want))
        return print(f'Done, about ${total:.2f}.')
    if sys.argv[1:2] == ['all']:  # every King v1 banner and badge not made yet
        want = [n for n in batch_names() if not (OUT / f'{n}.png').exists()]
    else:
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
