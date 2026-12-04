"""Paint the home-screen background: a duos match, watched by the other Kings and Queens, with OpenAI's image API.

Each request sends the four players' cards and the King and Queen sheets of all four looks (so every face and outfit
matches the deck). Results: "KOG Images/Generated/home-bg/<name>.png"; costs go to Generated/log.csv.
Run:  python tools/make_home_bg.py            # every version not made yet
      python tools/make_home_bg.py a,c        # just these (made again)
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
import make_menu_art as mm  # noqa: E402

OUT = m.OUT / 'home-bg'
PLAYERS = [('K', 'v3', 'hearts'), ('Q', 'v4', 'spades'), ('Q', 'v2', 'diamonds'), ('K', 'v1', 'clubs')]
SHEETS = [m.REFS / f'real-kings-{v}.png' for v in ('v1', 'v2', 'v3', 'v4')] + \
         [m.REFS / f'queens-{t}.png' for t in ('white', 'brown', 'black', 'eastasian')]
LOOKS = 'white (v1), Latino (v2), Black (v3) and East Asian (v4)'

BASE = (
    'Images 1 to 4 are the four players in this match: image 1 the King of Hearts and image 2 the Queen of Spades (team one), '
    'image 3 the Queen of Diamonds and image 4 the King of Clubs (team two). Images 5 to 8 are sheets of the four Kings '
    f'(Spades, Hearts, Clubs, Diamonds, left to right) in the {LOOKS} looks; images 9 to 12 are sheets of the four Queens '
    '(Spades, Hearts, Clubs, Diamonds) in the same four looks.\n'
    'Paint the hero picture for the main menu of a putting game called King of the Greens: a masterpiece, the most '
    'detailed and beautiful painting in the game. A tall portrait picture.\n'
    'THE MATCH: a duos putting match (two teams of two) on an immaculate championship putting green. {moment} The four '
    'players look exactly like their cards: the same face, age, skin, hair, beard, outfit and gold crown (a King keeps any '
    'cap or sunglasses he wears on his card).\n'
    'THE CROWD: every spectator is another King or Queen from the sheets (images 5 to 12), real people with their own '
    'faces and outfits from the sheets, each with a gold crown, a mix of all four looks, men and women. About 12 to 14 of '
    'them, each person only once, and none of them is a copy of one of the four players. {crowd} No other people.\n'
    'THE SETTING: {setting}\n'
    'COMPOSITION (it sits behind a phone screen): put the players and the crowd in the upper two thirds of the picture, '
    'with the green and the hole in the middle; keep the bottom quarter calm, open putting green with soft shadows, nothing '
    'important there (the title goes on top of it). Leave the top tenth as open, glowing sky.\n'
    'STYLE: the same realistic, richly detailed illustrated style as the cards: fine linework and crosshatching, lifelike '
    'faces and expressions, true-to-life anatomy, intricate detail in the clothes, grass, trees and architecture. Bright, '
    'luminous, warm light: this picture should glow, not look dark or muddy. No card frames or corner letters, no words, '
    'no numbers, no real brand names or logos. One single picture, not a grid or a collage.'
)

VERSIONS = {
    'a': dict(
        moment='The Queen of Spades is mid-stroke, her putt rolling toward the cup with the flag pulled; her partner the King '
               'of Hearts crouches behind her reading the line. Across the hole the Queen of Diamonds leans on her putter '
               'and the King of Clubs folds his arms, watching the ball.',
        crowd='They stand three deep behind a gold rope around the green: some lean forward holding their breath, one covers '
              'her mouth, one grips the rope, two raise iced drinks, one points at the ball.',
        setting='Golden hour. A grand stone clubhouse with ivy, terraces and lit windows behind the green, old oak trees, '
                'flower beds, a glowing sunset sky of gold, peach and soft violet. The green is lit by warm low sunlight '
                'with long soft shadows.'),
    'b': dict(
        moment='The King of Clubs is about to putt, crouched over the ball, while his partner the Queen of Diamonds kneels '
               'reading the slope with one hand on the grass. On the far side of the hole the King of Hearts and the Queen '
               'of Spades stand side by side, putters in hand, tense.',
        crowd='They fill a small, elegant wooden grandstand with striped awnings on one side of the green and line a gold '
              'rope on the other: some on their feet, some sitting forward, one with binoculars, one fanning herself, '
              'a few raising drinks.',
        setting='A bright, clear late afternoon turning to sunset: a lake behind the green reflecting the sky, a white '
                'clubhouse with flags on the hill, palm and oak trees, flower beds in bloom, sun flares through the trees.'),
    'c': dict(
        moment='The final putt: the Queen of Diamonds has just stroked her putt and the ball is a foot from the cup; she '
               'leans with it, willing it in, while her partner the King of Clubs is already raising his fist. The King of '
               'Hearts and the Queen of Spades watch from beside the hole, one hand on their crowns in suspense.',
        crowd='Gathered around the green behind a gold rope, the whole crowd leans toward the hole at the same moment: open '
              'mouths, hands on heads, a Queen gripping a King\'s arm, someone about to jump, drinks held high.',
        setting='A spectacular, luminous sunset over rolling fairways: a grand clubhouse with a clock tower and terraces, '
                'string lights just turning on, cypress and oak trees, a sky of gold, coral and lavender clouds with sun '
                'rays.'),
    'd': dict(
        moment='Seen from a little above, the two teams on the green: the King of Hearts lines up his putt while the Queen '
               'of Spades stands behind him pointing out the break; across the hole the Queen of Diamonds and the King of '
               'Clubs confer quietly, waiting their turn. A golden flagstick in the cup.',
        crowd='They sit and stand on a grassy slope and a stone terrace overlooking the green, behind a gold rope: chatting, '
              'pointing, cheering, raising drinks, a couple sharing a laugh, one Queen filming on her phone.',
        setting='A sunny, golden late afternoon at a grand course: a stately clubhouse with a wide terrace and umbrellas, '
                'huge old trees, hydrangeas and roses, a distant lake and hills, a bright sky with warm glowing clouds.'),
}


def run(key, name):
    prompt = BASE.format(**VERSIONS[name])
    files = [mm.card(p) for p in PLAYERS] + SHEETS
    fields = {'model': 'gpt-image-2.6-sunburst', 'prompt': prompt, 'size': '1024x1536', 'quality': 'high',
              'output_format': 'png', 'n': '1'}
    body, ctype = m.multipart(fields, [('image[]', f) for f in files])
    for attempt in range(5):
        req = urllib.request.Request(m.API, data=body, method='POST', headers={'Authorization': f'Bearer {key}', 'Content-Type': ctype})
        try:
            with urllib.request.urlopen(req, timeout=900) as r:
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
        csv.writer(f).writerow([time.strftime('%Y-%m-%d %H:%M:%S'), f'home-bg/{name}.png', 'ok', f'{c:.4f}', json.dumps(res.get('usage'))])
    print(f'ok  {name}  ${c:.3f}', flush=True)
    return c


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    want = sys.argv[1].split(',') if len(sys.argv) > 1 else [n for n in VERSIONS if not (OUT / f'{n}.png').exists()]
    assert all(f.exists() for f in [mm.card(p) for p in PLAYERS] + SHEETS)
    key = m.api_key()
    with ThreadPoolExecutor(4) as ex:
        total = sum(ex.map(lambda n: run(key, n), want))
    print(f'Done, about ${total:.2f}.')


if __name__ == '__main__':
    main()
