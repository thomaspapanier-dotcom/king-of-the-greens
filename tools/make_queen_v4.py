"""Paint the Queen v4 (East Asian) cards from the prompts in docs/QUEENS.md, with OpenAI's image API.

Each request sends the original Queen card and its prompt. Results: "KOG Images/Generated/queen-cards-v4/".
Costs are logged to Generated/log.csv.  Run:  python tools/make_queen_v4.py [spades,hearts,...]
"""
import base64
import csv
import json
import pathlib
import re
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import make_art_variants as m  # noqa: E402

OUT = m.OUT / 'queen-cards-v4'


def jobs():
    s = (m.ROOT / 'docs/QUEENS.md').read_text(encoding='utf8')
    return {suit.lower(): (src, out, prompt.strip()) for suit, src, out, prompt in
            re.findall(r"\*\*\d+\. Queen of (\w+), v4\*\*: attach `([^`]+)`, save as `([^`]+)`\n```\n(.*?)\n```", s, re.S)}


def main():
    todo = jobs()
    want = sys.argv[1].split(',') if len(sys.argv) > 1 else list(todo)
    key = m.api_key()
    OUT.mkdir(parents=True, exist_ok=True)

    def run(suit):
        src, out, prompt = todo[suit]
        fields = {'model': 'gpt-image-2.6-sunburst', 'prompt': prompt, 'size': '1024x1536', 'quality': 'high', 'output_format': 'png', 'n': '1'}
        body, ctype = m.multipart(fields, [('image[]', m.IMAGES / src)])
        req = urllib.request.Request(m.API, data=body, method='POST', headers={'Authorization': f'Bearer {key}', 'Content-Type': ctype})
        with urllib.request.urlopen(req, timeout=600) as r:
            res = json.loads(r.read())
        (OUT / out).write_bytes(base64.b64decode(res['data'][0]['b64_json']))
        c = m.cost(res.get('usage'))
        with open(m.OUT / 'log.csv', 'a', newline='', encoding='utf8') as f:
            csv.writer(f).writerow([time.strftime('%Y-%m-%d %H:%M:%S'), f'queen-cards-v4/{out}', 'ok', f'{c:.4f}', json.dumps(res.get('usage'))])
        print(f'ok  {out}  ${c:.3f}', flush=True)
        return c

    with ThreadPoolExecutor(max_workers=4) as ex:
        total = sum(ex.map(run, want))
    print(f'Done, about ${total:.2f}.')


if __name__ == '__main__':
    main()
