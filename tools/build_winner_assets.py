"""Make the app's winner-screen pictures from the painted layers (see make_winner_layers.py).

Writes assets/winner/:
  scene-solo-no-<a>-<b>.webp, scene-duos-no-<a>-<b>.webp   the crowd scenes (1200 x 800)
  winner-<king|queen>-<suit>-<v>.webp, partner-...webp     each figure cut out and cropped to the person
  solo.webp, duos.webp                                     the standard pictures, for winners the app has no card for
Run:  python tools/build_winner_assets.py
"""
import pathlib
import sys

from PIL import Image

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import make_winner_layers as w  # noqa: E402

DEST = pathlib.Path(__file__).resolve().parent.parent / 'assets' / 'winner'
SCENE_W, SCENE_H = 1200, 800
FIG_H = 640  # tall enough for a phone screen at 3x


def main():
    DEST.mkdir(parents=True, exist_ok=True)
    total = 0
    for f in sorted(w.OUT.glob('scene-*-no-*.png')):
        out = DEST / (f.stem + '.webp')
        Image.open(f).convert('RGB').resize((SCENE_W, SCENE_H), Image.LANCZOS).save(out, quality=80, method=6)
        total += out.stat().st_size
    for src, name in ((w.WIN / 'a.png', 'solo'), (w.WIN / 'duos-c-putter-2.png', 'duos')):
        out = DEST / f'{name}.webp'
        Image.open(src).convert('RGB').resize((SCENE_W, SCENE_H), Image.LANCZOS).save(out, quality=80, method=6)
        total += out.stat().st_size
    n = 0
    for pose in ('winner', 'partner'):
        for r, v, suit in w.PEOPLE:
            name = f'{pose}-{"king" if r == "K" else "queen"}-{suit}-{v}'
            im = w.cut_out(w.OUT / f'{name}.png')
            im = im.resize((round(im.width * FIG_H / im.height), FIG_H), Image.LANCZOS)
            out = DEST / f'{name}.webp'
            im.save(out, quality=82, method=6)
            total += out.stat().st_size
            n += 1
    print(f'{n} figures + scenes -> {DEST}  ({total / 1e6:.1f} MB)')


if __name__ == '__main__':
    main()
