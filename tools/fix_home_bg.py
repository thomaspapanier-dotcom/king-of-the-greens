"""Repaint a finished home background with one change: the crowd watches the putt (not the sky or the viewer).

Uses OpenAI's image API (edits), starting from "KOG Images/Generated/home-bg/<src>.png". Two tries:
  <src>-watch1.png   from the picture alone (high input fidelity, so it stays as close as it can)
  <src>-watch2.png   the picture plus the four players' cards and the King and Queen sheets (faces stay true to the deck)
Costs go to Generated/log.csv.
Run:  python tools/fix_home_bg.py b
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

PROMPT = (
    'Image 1 is a finished painting. Repaint it keeping everything exactly the same: the same composition, every person in '
    'the same place with the same face, age, skin, hair, crown, outfit and body pose, the same grandstand, lake, clubhouse, '
    'sunset, light, colours and painted style, at the same size and framing.\n'
    'Change only one thing, where the spectators are looking. Right now many of them stare up at the sky or out at the '
    'viewer. Every spectator in the grandstand and along the gold rope must be watching the putting match: their heads '
    'turned and tilted and their eyes looking down at the green in the foreground, at the crouching King about to putt '
    'and his golf ball, and at the hole with the red flag. Make it clear and natural, like a real gallery holding its '
    'breath over a putt: leaning forward, intent, a few whispering to each other while still watching. The man with '
    'binoculars points them down at the ball. The players stay as they are; the standing player with the putter at the '
    'back also watches the crouching King.\n'
    'Also: no letters or words anywhere, so any writing on the shirts becomes a plain pattern or a small suit symbol. '
    'No real brand names or logos. One single picture.'
)
EXTRA = ('Images 2 to 5 are the four players\' cards and images 6 to 13 are sheets of the Kings and Queens in all four '
         'looks: use them only to keep every face and outfit true to the deck.\n')


def run(key, src, name, files, fidelity):
    fields = {'model': 'gpt-image-2.6-sunburst', 'prompt': (EXTRA if len(files) > 1 else '') + PROMPT,
              'size': '1024x1536', 'quality': 'high', 'output_format': 'png', 'n': '1'}
    if fidelity:
        fields['input_fidelity'] = 'high'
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
            if e.code == 400 and fidelity and 'input_fidelity' in msg:
                return run(key, src, name, files, False)
            time.sleep(10 * (attempt + 1))
        except (urllib.error.URLError, TimeoutError) as e:
            print(f'  {name}: {e}, retrying', flush=True)
            time.sleep(10 * (attempt + 1))
    else:
        print(f'FAIL {name}', flush=True)
        return 0
    (hb.OUT / f'{name}.png').write_bytes(base64.b64decode(res['data'][0]['b64_json']))
    c = m.cost(res.get('usage'))
    with open(m.OUT / 'log.csv', 'a', newline='', encoding='utf8') as f:
        csv.writer(f).writerow([time.strftime('%Y-%m-%d %H:%M:%S'), f'home-bg/{name}.png', 'ok', f'{c:.4f}', json.dumps(res.get('usage'))])
    print(f'ok  {name}  ${c:.3f}', flush=True)
    return c


def main():
    src = sys.argv[1] if len(sys.argv) > 1 else 'b'
    pic = hb.OUT / f'{src}.png'
    assert pic.exists(), pic
    key = m.api_key()
    jobs = [(f'{src}-watch1', [pic], True),
            (f'{src}-watch2', [pic] + [mm.card(p) for p in hb.PLAYERS] + hb.SHEETS, False)]
    with ThreadPoolExecutor(2) as ex:
        total = sum(ex.map(lambda j: run(key, src, *j), jobs))
    print(f'Done, about ${total:.2f}.')


if __name__ == '__main__':
    main()
