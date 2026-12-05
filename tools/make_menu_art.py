"""Paint the home-menu pictures with the realistic Kings and Queens, with OpenAI's image API.

Each picture sends the King and Queen cards of the people in it (so their faces, looks and outfits match the
deck), plus, for the leaderboard, the current leaderboard banner to repaint. Results go to
"KOG Images/Generated/menu-art/"; costs are logged to Generated/log.csv.
Run:  python tools/make_menu_art.py                 # everything not made yet
      python tools/make_menu_art.py ranked-a,leaderboards   # just these (made again if they exist)
      python tools/make_menu_art.py install         # put them in the app (assets/menu/, leaderboards-banner.webp)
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

OUT = m.OUT / 'menu-art'
TONE = {'v1': 'white', 'v2': 'brown', 'v3': 'black', 'v4': 'eastasian'}
WHO = {'v1': 'white', 'v2': 'Latino', 'v3': 'Black', 'v4': 'East Asian'}


def card(person):
    """('K', 'v3', 'spades') -> the card picture of that King or Queen."""
    r, look, suit = person
    return m.OUT / f'real-kings-{look}' / f'card-{suit}.png' if r == 'K' else m.queen_card(suit, TONE[look])


def label(person):
    r, look, suit = person
    return f"the {'King' if r == 'K' else 'Queen'} of {suit.title()} (a {WHO[look]} {'man' if r == 'K' else 'woman'})"


STYLE = ('Paint it in the same realistic, richly detailed illustrated style as the cards: fine linework and crosshatching, '
         'warm golden light, lifelike faces. ')
RULES = ('Each person must look exactly like their card: the same face, age, skin, hair, beard and outfit, with their gold '
         'crown on top (a King keeps any cap or sunglasses he wears on the card, under or on the crown). Do not copy the '
         'card frame, the corner letters or the card layout: just the people. No real brand names or logos anywhere, '
         'and no words or numbers unless asked. Make one single picture, not a grid or a collage.')
WIDE = ('Frame it as a wide, zoomed-out shot, because only a wide strip through the middle will be used: show the people '
        'full-length but fairly small, all of them (crowns to shoes) inside the middle half of the picture\'s height, with '
        'plenty of open sky above their crowns and open grass below their feet. The top and bottom quarters of the '
        'picture get cut off, so put nothing important there. ')

# name: (size, people [(K|Q, look, suit)], scene)
JOBS = {
    'ranked-a': ('1024x1024', [('K', 'v3', 'spades'), ('Q', 'v4', 'hearts'), ('K', 'v2', 'diamonds'), ('Q', 'v1', 'clubs')],
                 'Ranked play. The four stand shoulder to shoulder on a championship putting green, putters in hand, '
                 'serious and confident, behind a big gold trophy shield with laurel leaves and a golf ball. Grandstands '
                 'and flags behind them, golden late-afternoon sky.'),
    'ranked-b': ('1024x1024', [('K', 'v4', 'clubs'), ('Q', 'v3', 'diamonds')],
                 'Ranked play. A tense showdown on a championship green: the Queen crouches to read the line of her putt '
                 'while the King stands across the hole, arms folded, watching. A tall gold trophy waits on a pedestal '
                 'beside the green. Behind them the grandstands are packed with a big crowd of Kings and Queens: every '
                 'spectator wears a gold crown and suit-themed golf clothes (spades, hearts, clubs, diamonds), painted in '
                 'the same illustrated style as the two players, with no ordinary or photo-like people anywhere. Keep both '
                 'players whole: the standing King from the top of his crown to his shoes, with open sky above his crown, '
                 'and the Queen from crown to shoes.'),
    'casual-a': ('1024x1024', [('K', 'v1', 'hearts'), ('Q', 'v2', 'diamonds'), ('K', 'v4', 'spades'), ('Q', 'v3', 'clubs')],
                 'Casual play. The four hang out on a clubhouse patio in wicker armchairs around a little table with a bowl '
                 'of golf balls and iced drinks, laughing and joking, putters leaning on the chairs. Ivy-covered stone '
                 'arch, the practice green and a sunset sky behind them.'),
    'casual-b': ('1024x1024', [('Q', 'v4', 'spades'), ('K', 'v2', 'clubs'), ('Q', 'v1', 'hearts')],
                 'Casual play. A relaxed practice putting green at sunset: the King of Clubs taps in a short putt while '
                 'the two Queens cheer and laugh with iced drinks in their hands. String lights and the clubhouse behind.'),
    'ranked-h2h-a': ('1536x1024', [('K', 'v1', 'spades'), ('Q', 'v3', 'hearts')],
                     'Ranked head-to-head. One King against one Queen on a championship green, facing off across the '
                     'hole: she lines up her putt, focused; he leans on his putter, staring her down. Rolling fairways, '
                     'a lake and big trees behind them.'),
    'ranked-h2h-b': ('1536x1024', [('Q', 'v2', 'diamonds'), ('K', 'v4', 'clubs')],
                     'Ranked head-to-head. One Queen against one King: she has just holed a putt and points at the cup, '
                     'while he shakes his head with a grin, putter on his shoulder. Championship green with flags and a '
                     'crowd of Kings and Queens behind them (every spectator in a gold crown and suit-themed golf clothes, '
                     'painted in the same illustrated style, no ordinary or photo-like people), golden hour.'),
    'ranked-duos-a': ('1536x1024', [('K', 'v2', 'hearts'), ('Q', 'v4', 'spades'), ('Q', 'v1', 'diamonds'), ('K', 'v3', 'clubs')],
                      'Ranked duos: two teams of two. On the left, the King of Hearts and the Queen of Spades crouch '
                      'together reading the green; on the right, the Queen of Diamonds lines up a putt while the King of '
                      'Clubs watches beside her. A flag in the hole between them, a lake and trees behind.'),
    'ranked-duos-b': ('1536x1024', [('K', 'v4', 'diamonds'), ('Q', 'v3', 'clubs'), ('Q', 'v2', 'hearts'), ('K', 'v1', 'spades')],
                      'Ranked duos: two teams of two facing each other across a championship green. On the left the King '
                      'of Diamonds and the Queen of Clubs bump fists; on the right the Queen of Hearts and the King of '
                      'Spades stand ready with their putters. A gold trophy on a stand at the edge of the green.'),
    'casual-h2h-a': ('1536x1024', [('K', 'v3', 'diamonds'), ('Q', 'v1', 'spades')],
                     'Casual head-to-head. A King and a Queen relax in wicker chairs on a shady clubhouse terrace with iced '
                     'drinks and a bowl of golf balls on the table, putters beside them, chatting and laughing. The green '
                     'and a sunny sky behind.'),
    'casual-h2h-b': ('1536x1024', [('Q', 'v4', 'clubs'), ('K', 'v2', 'spades')],
                     'Casual head-to-head. A friendly game on a practice green at golden hour: the Queen putts while the '
                     'King, holding an iced drink, jokingly cheers her on. Palm trees and the ocean in the distance.'),
    'casual-duos-a': ('1536x1024', [('K', 'v1', 'diamonds'), ('Q', 'v2', 'clubs'), ('K', 'v4', 'hearts'), ('Q', 'v3', 'spades')],
                      'Casual duos: two pairs having fun on a practice green. On the left, two sit in wooden Adirondack '
                      'chairs with drinks; on the right, the other two putt together, laughing. A lake and big trees behind.'),
    'casual-duos-b': ('1536x1024', [('Q', 'v4', 'diamonds'), ('K', 'v3', 'hearts'), ('Q', 'v1', 'clubs'), ('K', 'v2', 'spades')],
                      'Casual duos: two pairs celebrating a holed putt on a sunny green, high-fives and raised iced '
                      'drinks, a cooler and a golf cart at the edge of the green, string lights in the trees.'),
    'remix-a': ('1536x1024', [('Q', 'v3', 'diamonds'), ('K', 'v4', 'spades'), ('Q', 'v2', 'hearts'), ('K', 'v1', 'clubs')],
                'K.O.G. Remix: the same game, mixed up. The four stand in a row on a green, each holding a putter, while a '
                'giant fan of oversized blank playing cards swirls through the air above them like a shuffle. Sunset sky.'),
    'remix-b': ('1536x1024', [('K', 'v2', 'diamonds'), ('Q', 'v4', 'clubs'), ('K', 'v3', 'hearts'), ('Q', 'v1', 'spades')],
                'K.O.G. Remix: everyone is swapping places. The four trade spots across a putting green with playful, '
                'mid-stride poses, golf balls in motion, and big blank playing cards flipping through the air around them. '
                'Twilight sky with a few stars.'),
    'compass-a': ('1536x1024', [('K', 'v1', 'hearts'), ('Q', 'v3', 'spades'), ('K', 'v4', 'diamonds'), ('Q', 'v2', 'clubs')],
                  'Compass Putt: a putting game played from the four points of a compass. A big golden compass rose is '
                  'inlaid in a round putting green with the hole and flag at its center; the four each stand at one point '
                  '(north, east, south, west) putting toward the center. Trees, bunkers and a lake around the green.'),
    'compass-b': ('1536x1024', [('Q', 'v4', 'hearts'), ('K', 'v2', 'spades'), ('Q', 'v1', 'diamonds'), ('K', 'v3', 'clubs')],
                  'Compass Putt: a high view of a round green with a golden compass rose inlaid in the grass and the hole '
                  'at its center. The four stand at the north, east, south and west points, each lining up a putt toward '
                  'the middle, golf balls rolling along dotted lines. Golden late-afternoon light.'),
    # Conquests box on the home screen (square): the start of a conquest. The last image is the suits sign, painted on a flag.
    'conquests-a': ('1024x1024', [('K', 'v3', 'spades'), ('Q', 'v1', 'hearts'), ('K', 'v2', 'clubs'), ('Q', 'v4', 'diamonds')],
                    'The start of a conquest. The four stand side by side at the foot of a long, winding old red-brick road, '
                    'seen from behind at a three-quarter angle, looking up the road at what lies ahead, putters in hand, '
                    'ready. Right beside them at the start of the road, a tall wooden flagpole flies a big cream cloth '
                    'flag rippling in the wind, painted with the emblem from the last image: the four card suits (spade, '
                    'heart, club, diamond) linked in a row, the spade and club in black and the heart and diamond in red, '
                    'painted like a royal banner, NOT neon and NOT glowing. The brick road climbs up and over rolling hills '
                    'toward a distant castle on a summit, and along the way it is a gauntlet of golf obstacles: deep sand '
                    'bunkers, a narrow plank bridge over a water hazard, steep tilted greens, a spinning windmill, a stone '
                    'tunnel and rocky switchbacks. Dramatic golden-hour sky with long shadows. Keep the bottom fifth of the '
                    'picture simple (bricks and grass), because words will go there later.'),
    'conquests-b': ('1024x1024', [('Q', 'v2', 'spades'), ('K', 'v4', 'hearts'), ('Q', 'v3', 'clubs'), ('K', 'v1', 'diamonds')],
                    'Running the gauntlet. The four stand at the entrance of a grand old stone archway at the start of a '
                    'long brick road, sizing up the gauntlet ahead: two Kings with arms folded, two Queens pointing up the '
                    'road. Above the archway a large cream cloth flag hangs from a pole, painted with the emblem from the '
                    'last image: the four card suits (spade, heart, club, diamond) linked in a row, the spade and club in '
                    'black and the heart and diamond in red, painted like a royal banner, NOT neon and NOT glowing. Beyond '
                    'the arch the brick road runs a gauntlet of putting obstacles, one after another, into the distance: '
                    'water hazards, sand traps, a narrow ridge, swinging pendulums, steep slopes and a dark forest, '
                    'ending at a golden trophy on a far hilltop. Stormy, dramatic sky breaking into golden light. Keep the '
                    'bottom fifth of the picture simple (bricks and grass), because words will go there later.'),
    # How to play box on the home screen (square): studying the game. Words go over the bottom fifth.
    'howto-a': ('1024x1024', [('K', 'v3', 'spades'), ('Q', 'v1', 'hearts'), ('K', 'v2', 'clubs'), ('Q', 'v4', 'diamonds')],
                'The film room. A dim, moody clubhouse strategy room with dark charcoal walls and a round ceiling light. '
                'The King of Spades stands in front on the right, leaning forward over a big wooden desk with both hands '
                'planted flat on it, arms straight, staring hard at a large screen just out of frame on the left with a '
                'sharp, skeptical squint, as if studying every detail. Behind him, sitting low around the desk, the Queen '
                'of Hearts, the King of Clubs and the Queen of Diamonds stare at the same screen, wide-eyed and amazed. '
                'On the desk: a scorecard, a putter, golf balls and a small chalkboard sketch of a putting green with '
                'curved arrows and dotted ball paths, no words. Close, candid, photo-like framing with soft light on '
                'their faces. Keep the bottom fifth of the picture simple and dark (the desk top), because words will go '
                'there later.'),
    # The film room again with a different cast (howto-a shared its four with conquests-a).
    'howto-c': ('1024x1024', [('K', 'v4', 'hearts'), ('Q', 'v2', 'spades'), ('K', 'v1', 'diamonds'), ('Q', 'v3', 'clubs')],
                'The film room. A dim, moody clubhouse strategy room with dark charcoal walls and a warm hanging lamp. '
                'The King of Hearts stands in front on the right, leaning forward over a big wooden desk with both hands '
                'planted flat on it, arms straight, staring hard at a large screen just out of frame on the left with a '
                'sharp, skeptical squint, as if studying every detail. Behind him, sitting low around the desk, the Queen '
                'of Spades, the King of Diamonds and the Queen of Clubs stare at the same screen, wide-eyed and amazed. '
                'On the desk: a scorecard, a putter, golf balls and a small chalkboard sketch of a putting green with '
                'curved arrows and dotted ball paths, no words. Close, candid, photo-like framing with soft light on '
                'their faces. Keep the bottom fifth of the picture simple and dark (the desk top), because words will go '
                'there later.'),
    'howto-b': ('1024x1024', [('K', 'v1', 'spades'), ('K', 'v3', 'clubs')],
                'The K.O.G. help desk. A bright, clean, modern room with tall white windows and a light wood counter. The '
                'two Kings stand side by side behind the counter, leaning in over an open silver laptop: the King of '
                'Spades on the left frowns at the screen in concentration, and the King of Clubs on the right points at '
                'the screen with one hand, mid-sentence, explaining. Both wear matching royal-blue crew-neck staff '
                't-shirts with a small white emblem on the chest of the four card suits (spade, heart, club, diamond) in '
                'a row, and white-and-black lanyards with staff badges, their gold crowns on their heads. No fruit, no '
                'tech company logos, no store names. Close, candid framing with soft daylight. Keep the bottom fifth of '
                'the picture simple (the counter top), because words will go there later.'),
}
# Extra pictures sent after the cards (the suits sign for the Conquests flag).
SIGN = OUT / 'suits-sign.png'
EXTRA_REFS = {'conquests-a': [SIGN], 'conquests-b': [SIGN]}

BOARD = [('K', 'hearts', '-8'), ('Q', 'spades', '-6'), ('K', 'clubs', '-5'), ('Q', 'diamonds', '-4'),
         ('K', 'spades', '-3'), ('Q', 'hearts', '-2'), ('K', 'diamonds', '-1'), ('Q', 'clubs', 'E')]
SYMBOL = {'hearts': '♥', 'diamonds': '♦', 'spades': '♠', 'clubs': '♣'}


def leaderboard_prompt():
    rows = '; '.join(f"row {i + 1}: {r}{SYMBOL[s]} in {'red' if s in ('hearts', 'diamonds') else 'black'} on the left, "
                     f'{score} on the right' for i, (r, s, score) in enumerate(BOARD))
    return ('Image 1 is a wide banner to repaint. Image 2 is the King of Hearts (an East Asian man) and image 3 is the '
            'Queen of Diamonds (an East Asian woman).\n'
            'Recreate image 1 with the same scene, clubhouse, sunset, crowd of Kings and Queens, colors and illustrated '
            'style, and keep everyone already in it as they are. Add two more people to the celebrating crowd, near the '
            'board: the King of Hearts from image 2 and the Queen of Diamonds from image 3, each looking exactly like '
            'their card (face, skin, hair, outfit, gold crown), cheering. Do not copy the card frames or corner letters.\n'
            'Fill the empty leaderboard in the center: give it 8 cream-colored nameplate rows on the dark board, evenly '
            f'spaced, with clear bold serif text. {rows}. The letter and suit symbol sit flush on the left of each row; '
            'the score sits flush on the right in dark ink. Keep the crowns on top of the board. ' + WIDE +
            'No other words, no real brand names or logos. Make one single picture.')


def prompt(name):
    if name == 'leaderboards':
        return leaderboard_prompt()
    size, people, scene = JOBS[name]
    refs = ' '.join(f'Image {i + 1} is {label(p)}.' for i, p in enumerate(people))
    if name in EXTRA_REFS:
        refs += f' Image {len(people) + 1} (the last image) is the emblem of four card suits; it is not a person.'
    return (f'{refs}\nPaint a new scene with {"these " + str(len(people)) + " people" if len(people) > 1 else "this person"}: '
            f'{scene} Exactly {len(people)} {"people" if len(people) > 1 else "person"} in the picture, each one only once. ' + STYLE + RULES + (' ' + WIDE if size == '1536x1024' else ''))


def files(name):
    if name == 'leaderboards':
        src = OUT / 'leaderboards-src.png'
        if not src.exists():
            from PIL import Image
            Image.open(m.ROOT / 'assets/leaderboards-banner.webp').convert('RGB').save(src)
        return [src, card(('K', 'v4', 'hearts')), card(('Q', 'v4', 'diamonds'))]
    return [card(p) for p in JOBS[name][1]] + EXTRA_REFS.get(name, [])


def run(key, name):
    size = '1536x1024' if name == 'leaderboards' else JOBS[name][0]
    fields = {'model': 'gpt-image-2.6-sunburst', 'prompt': prompt(name), 'size': size, 'quality': 'high',
              'output_format': 'png', 'n': '1'}
    body, ctype = m.multipart(fields, [('image[]', f) for f in files(name)])
    for attempt in range(5):
        req = urllib.request.Request(m.API, data=body, method='POST', headers={'Authorization': f'Bearer {key}', 'Content-Type': ctype})
        try:
            with urllib.request.urlopen(req, timeout=600) as r:
                res = json.loads(r.read())
            break
        except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError) as e:
            print(f'  {name}: {e}, retrying', flush=True)
            time.sleep(10 * (attempt + 1))
    else:
        print(f'FAIL {name}', flush=True)
        return 0
    (OUT / f'{name}.png').write_bytes(base64.b64decode(res['data'][0]['b64_json']))
    c = m.cost(res.get('usage'))
    with open(m.OUT / 'log.csv', 'a', newline='', encoding='utf8') as f:
        csv.writer(f).writerow([time.strftime('%Y-%m-%d %H:%M:%S'), f'menu-art/{name}.png', 'ok', f'{c:.4f}', json.dumps(res.get('usage'))])
    print(f'ok  {name}  ${c:.3f}', flush=True)
    return c


# For the wide pictures: where the people are, as the middle of the strip kept (pixels down a 1024-tall picture).
STRIP_MIDDLE = {'ranked-h2h-a': 565, 'ranked-h2h-b': 560, 'ranked-duos-a': 505, 'ranked-duos-b': 524, 'casual-h2h-a': 544,
                'casual-h2h-b': 509, 'casual-duos-a': 529, 'casual-duos-b': 530, 'remix-a': 550, 'remix-b': 559,
                'compass-a': 579, 'compass-b': 575}


def install():
    """Bring the pictures into the app: assets/menu/<name>.webp (wide ones as a strip) and the leaderboard banner."""
    from PIL import Image
    dest = m.ROOT / 'assets/menu'
    dest.mkdir(exist_ok=True)
    for name in ['leaderboards', *JOBS]:
        im = Image.open(OUT / f'{name}.png').convert('RGB')
        w, h = im.size
        if name == 'leaderboards':  # the board and the crowd, as a 3:1 strip like the banner it replaces
            im.crop((0, 230, w, 230 + w // 3)).resize((1200, 400), Image.LANCZOS).save(
                m.ROOT / 'assets/leaderboards-banner.webp', 'WEBP', quality=82, method=6)
        elif w == h:
            im.resize((720, 720), Image.LANCZOS).save(dest / f'{name}.webp', 'WEBP', quality=70, method=6)
        else:
            top = max(0, min(h - 640, STRIP_MIDDLE[name] - 320))
            im.crop((0, top, w, top + 640)).resize((1000, 417), Image.LANCZOS).save(dest / f'{name}.webp', 'WEBP', quality=70, method=6)
        print('in', name)


def main():
    if sys.argv[1:2] == ['install']:
        return install()
    OUT.mkdir(parents=True, exist_ok=True)
    every = ['leaderboards', *JOBS]
    want = sys.argv[1].split(',') if len(sys.argv) > 1 else [n for n in every if not (OUT / f'{n}.png').exists()]
    for n in want:
        assert n in every, n
        assert all(f.exists() for f in files(n)), n
    key = m.api_key()
    with ThreadPoolExecutor(6) as ex:
        total = sum(ex.map(lambda n: run(key, n), want))
    print(f'Done, about ${total:.2f}.')


if __name__ == '__main__':
    main()
