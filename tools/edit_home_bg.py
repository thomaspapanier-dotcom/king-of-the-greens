"""Repaint the finished home background with a set of changes (OpenAI's image API, edits).

Sends the picture plus the four players' cards (so faces and outfits stay true to the deck) and makes several tries:
"KOG Images/Generated/home-bg/<name>-1.png", -2, -3 … Costs go to Generated/log.csv.
Run:  python tools/edit_home_bg.py b-watch1 b-edit 3          # the layout changes (PROMPTS["layout"])
      python tools/edit_home_bg.py b-edit-3 b-aim 3 aim     # then aim both groups at the hole
"""
import pathlib
import sys
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import fix_home_bg as fx  # noqa: E402
import make_art_variants as m  # noqa: E402
import make_home_bg as hb  # noqa: E402
import make_menu_art as mm  # noqa: E402

# Image 1 the picture; then the cards in hb.PLAYERS order: K♥ v3, Q♠ v4, Q♦ v2, K♣ v1.
LAYOUT = (
    'Image 1 is a finished painting. Images 2 to 5 are playing cards showing four of the people in it: image 2 the King of '
    'Hearts (the standing player in the red and black jacket with hearts), image 3 the Queen of Spades, image 4 the Queen '
    'of Diamonds (the kneeling woman in red and white diamonds, with the sunflower) and image 5 the King of Clubs (the '
    'crouching bearded man in the green shirt). Use the cards to keep each of them looking exactly like their card.\n'
    'Repaint image 1 keeping everything else exactly the same: the same people with the same faces, crowns and outfits, '
    'the same grandstand, lake, clubhouse, sunset, light, colours, painted style, size and framing. Make only these '
    'changes:\n'
    '1. The King of Clubs and the Queen of Diamonds move back a few feet, further from the hole, so their putt is clearly '
    'longer. They keep exactly the same poses, crouching and kneeling side by side behind their golf ball, reading the '
    'green; the ball stays just in front of the King of Clubs\' putter. Both stay in the lower left of the picture.\n'
    '2. The Queen of Diamonds must have both arms: her left hand rests on the grass as now, and her right arm is fully '
    'visible, from her shoulder down to her hand resting on her knee. No missing or cut-off limbs on anyone.\n'
    '3. The King of Hearts (the standing player in front of the gold rope) gets ready to putt his own ball: a white golf '
    'ball sits on the green right in front of his putter head. Turn his body so his chest faces the crowd, in a real '
    'putting stance (feet apart, knees softly bent, both hands on the putter), and turn his head to look along his line '
    'to the hole, reading the putt.\n'
    '4. Add his teammate the Queen of Spades (exactly as on image 3: same face, hair, crown and outfit), standing right '
    'next to the King of Hearts, leaning in toward him as if talking to him, and pointing at the hole with her arm '
    'outstretched.\n'
    '5. Every spectator in the grandstand and along the gold rope watches the King of Hearts getting ready to putt: heads '
    'and eyes turned toward him and his ball, leaning in, intent. Nobody looks at the sky or at the viewer.\n'
    'Keep the bottom quarter of the picture calm, open putting green. No letters or words anywhere, no real brand names '
    'or logos. One single picture.'
)

CARDS = (
    'Image 1 is a finished painting. Images 2 to 5 are playing cards showing four of the people in it: image 2 the King of '
    'Hearts (the standing player in the red and black jacket with hearts), image 3 the Queen of Spades (the woman in black '
    'next to him), image 4 the Queen of Diamonds (the kneeling woman in red and white diamonds, with the sunflower) and '
    'image 5 the King of Clubs (the crouching bearded man in the green shirt). Use the cards to keep each of them looking '
    'exactly like their card.\n'
    'Repaint image 1 keeping everything else exactly the same: the same people in the same places with the same faces, '
    'crowns and outfits, the same grandstand, lake, clubhouse, sunset, light, colours, painted style, size and framing. '
    'Make only these changes:\n'
)
AIM = CARDS + (
    '1. The hole with the red flag at the front right of the picture is where everyone is putting. Turn the King of Hearts '
    'so he is clearly putting toward that hole, like a real right-handed golfer: he stands side-on to the hole, his left '
    'shoulder and left hip pointing at the hole, his chest facing the crowd behind the gold rope on the right, his feet '
    'side by side and parallel to the line from his ball to the hole, knees softly bent, both hands on the putter, the '
    'putter head resting just behind his white ball on that line. His head is turned over his left shoulder, looking at '
    'the hole, reading his putt.\n'
    '2. The Queen of Spades stays right next to him, leaning in toward him as if talking to him, and points down at the '
    'hole with her arm outstretched.\n'
    '3. Do not change the King of Clubs and the Queen of Diamonds at all: they stay exactly as they are, in the same place, size and squatting and kneeling poses, reading the green behind their ball.\n'
    '4. Every spectator in the grandstand and along the gold rope watches the King of Hearts getting ready to putt: heads '
    'and eyes turned toward him and his ball. Nobody looks at the sky or at the viewer.\n'
    'Keep the bottom quarter of the picture calm, open putting green. No letters or words anywhere, no real brand names '
    'or logos. One single picture.'
)
LOOK = CARDS + (
    'THE HOLE: the cup is the round black hole in the grass at the foot of the flagstick, low on the right side of the '
    'picture, near the bottom of the picture (not the red flag at the top of the stick).\n'
    '1. The King of Hearts keeps his putting stance, putter and ball exactly as they are, but turns his head so his face '
    'and eyes look down and forward at that cup in the grass, as a golfer looks at the hole before putting.\n'
    '2. The Queen of Spades keeps standing beside him, but turns her face toward that cup, eyes on it, and stretches her '
    'arm down and forward with her index finger pointing straight at the cup in the grass, low in the picture. She must '
    'not point at the flag, the sky or the crowd.\n'
    '3. Do not change the King of Clubs and the Queen of Diamonds at all: same place, size, squatting and kneeling poses, '
    'reading the green behind their ball.\n'
    '4. Everything else stays exactly as it is, including the crowd watching the King of Hearts.\n'
    'No letters or words anywhere, no real brand names or logos. One single picture.'
)
# Two people in the grandstand were the same King of Clubs and Queen of Diamonds who putt at the front: swap them for
# two others. Images 6 and 7 are their cards (sent after the four players').
STANDS = CARDS + (
    'Image 6 is the King of Spades (a Black man) and image 7 is the Queen of Diamonds (an East Asian woman).\n'
    'Right now two people watching in the wooden grandstand are copies of the two players crouching and kneeling at the '
    'front left (the King of Clubs and the Queen of Diamonds). Keep those two players at the front exactly as they are, '
    'and replace only their two copies up in the grandstand:\n'
    '1. The bearded man in the green shirt sitting in the grandstand, in the middle row on the left, hand at his chin: '
    'replace him with the King of Spades from image 6, looking exactly like his card (face, white hair and beard, gold '
    'crown, cream argyle sweater vest over a navy polo, khakis). Same seat, same size, same pose: leaning forward, hand '
    'at his chin, watching the King of Hearts putt.\n'
    '2. The woman in the red and white diamond outfit with the fur collar, standing at the right end of the grandstand '
    'by the railing: replace her with the Queen of Diamonds from image 7, with her face, crown and red and white diamond '
    'outfit from the card, but with NO sunglasses (her eyes show), and her long hair jet black with one bold white '
    'streak running down the front, framing her face. Same place, same size, watching the King of Hearts putt.\n'
    '3. Nobody else changes: the King of Hearts, the Queen of Spades, the King of Clubs and the Queen of Diamonds at '
    'the front, and every other spectator stay exactly as they are.\n'
    'Do not copy the card frames or corner letters. No letters or words anywhere, no real brand names or logos. One '
    'single picture.'
)
STANDS_CARDS = [('K', 'v3', 'spades'), ('Q', 'v4', 'diamonds')]
PROMPTS = {'layout': LAYOUT, 'aim': AIM, 'look': LOOK, 'stands': STANDS}


def main():
    src, name, n = sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 3
    which = sys.argv[4] if len(sys.argv) > 4 else 'layout'
    pic = hb.OUT / f'{src}.png'
    assert pic.exists(), pic
    files = [pic] + [mm.card(p) for p in hb.PLAYERS] + ([mm.card(p) for p in STANDS_CARDS] if which == 'stands' else [])
    assert all(f.exists() for f in files)
    fx.PROMPT, fx.EXTRA = PROMPTS[which], ''
    key = m.api_key()
    with ThreadPoolExecutor(n) as ex:
        total = sum(ex.map(lambda i: fx.run(key, src, f'{name}-{i}', files, False), range(1, n + 1)))
    print(f'Done, about ${total:.2f}.')


if __name__ == '__main__':
    main()
