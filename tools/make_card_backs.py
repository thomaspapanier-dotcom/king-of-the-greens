"""Draw the K.O.G. card backs (black for Kings, red for Queens) as SVG files in assets/.

The style follows a classic casino deck back: a white border, a fine white lattice on a colored field,
a double frame, a suit pip in each corner and a medallion in the middle (ours: a crown over a golf ball
and crossed putters). Run: python tools/make_card_backs.py
"""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
COLORS = {'black': ('#17171a', '#2a2a30'), 'red': ('#a8121e', '#c81e2c')}
INK = '#fbf6ea'

SUIT = {
    'heart': 'M12 21C5 15 2 11 2 7.5A4.5 4.5 0 0 1 12 6A4.5 4.5 0 0 1 22 7.5C22 11 19 15 12 21Z',
    'diamond': 'M12 1.5L20.5 12L12 22.5L3.5 12Z',
    'spade': 'M12 2C8 7 3 10 3 14A4 4 0 0 0 10.6 16L9 21.5H15L13.4 16A4 4 0 0 0 21 14C21 10 16 7 12 2Z',
    'club': 'M12 3A4 4 0 0 1 15.6 8.8A4 4 0 1 1 13.4 15.5L15 21.5H9L10.6 15.5A4 4 0 1 1 8.4 8.8A4 4 0 0 1 12 3Z',
}


def pip(name, x, y, size, rot=0):
    s = size / 24
    return (f'<path d="{SUIT[name]}" fill="{INK}" transform="translate({x} {y}) rotate({rot}) '
            f'scale({s}) translate(-12 -12)"/>')


def back(color):
    base, light = COLORS[color]
    W, H = 240, 360
    cx, cy = W / 2, H / 2
    # Corner pips point inward, like the flourishes on a real deck (top half upright, bottom half turned).
    corners = [('spade', 38, 40, 0), ('heart', W - 38, 40, 0), ('club', 38, H - 40, 180), ('diamond', W - 38, H - 40, 180)]
    # Small medallions above and below the center, mirrored: a golf ball in a diamond.
    def small_medal(y, rot):
        return (f'<g transform="translate({cx} {y}) rotate({rot})">'
                f'<path d="M0 -24L18 0L0 24L-18 0Z" fill="{base}" stroke="{INK}" stroke-width="1.6"/>'
                f'<path d="M0 -18L13 0L0 18L-13 0Z" fill="none" stroke="{INK}" stroke-width=".8"/>'
                f'<circle r="6.5" fill="{INK}"/>'
                f'<g fill="{base}" opacity=".45"><circle cx="-2.2" cy="-2" r="1"/><circle cx="2" cy="-2.6" r="1"/>'
                f'<circle cx="-2.6" cy="2" r="1"/><circle cx="1.6" cy="1.8" r="1"/><circle cx="4" cy=".2" r=".9"/></g>'
                f'</g>')
    # Scrollwork along each side of the frame: a row of little arches.
    arches = ''.join(f'<path d="M{x} 30q5 -7 10 0" />' for x in range(30, 210, 10))
    arches_b = ''.join(f'<path d="M{x} 330q5 7 10 0" />' for x in range(30, 210, 10))
    arches_l = ''.join(f'<path d="M30 {y}q-7 5 0 10" />' for y in range(54, 306, 10))
    arches_r = ''.join(f'<path d="M210 {y}q7 5 0 10" />' for y in range(54, 306, 10))
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}">
  <defs>
    <pattern id="lat" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <path d="M0 0H9M0 0V9" stroke="{INK}" stroke-width=".7" stroke-opacity=".55"/>
    </pattern>
    <pattern id="ros" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="translate(6 6)">
      <g fill="{INK}" fill-opacity=".8" transform="translate(9 9)">
        <ellipse rx="1.3" ry="3.2"/><ellipse rx="3.2" ry="1.3"/><circle r="1.1" fill="{base}"/>
      </g>
    </pattern>
    <radialGradient id="glow" cx=".5" cy=".5" r=".6">
      <stop offset="0" stop-color="{light}"/><stop offset="1" stop-color="{base}"/>
    </radialGradient>
  </defs>
  <rect width="{W}" height="{H}" rx="14" fill="#fffdf7"/>
  <rect x="11" y="11" width="{W - 22}" height="{H - 22}" rx="7" fill="url(#glow)"/>
  <rect x="11" y="11" width="{W - 22}" height="{H - 22}" rx="7" fill="url(#lat)"/>
  <rect x="11" y="11" width="{W - 22}" height="{H - 22}" rx="7" fill="url(#ros)"/>
  <rect x="18" y="18" width="{W - 36}" height="{H - 36}" rx="5" fill="none" stroke="{INK}" stroke-width="1.8"/>
  <rect x="22.5" y="22.5" width="{W - 45}" height="{H - 45}" rx="3" fill="none" stroke="{INK}" stroke-width=".8"/>
  <g fill="none" stroke="{INK}" stroke-width=".9" stroke-opacity=".9">{arches}{arches_b}{arches_l}{arches_r}</g>
  {''.join(f'<circle cx="{x}" cy="{y}" r="15" fill="{base}" stroke="{INK}" stroke-width="1.2"/>' + pip(n, x, y, 17, r) for n, x, y, r in corners)}
  {small_medal(86, 0)}{small_medal(H - 86, 180)}
  <g transform="translate({cx} {cy})">
    <ellipse rx="52" ry="58" fill="{base}" stroke="{INK}" stroke-width="2"/>
    <ellipse rx="46" ry="52" fill="none" stroke="{INK}" stroke-width=".9"/>
    <g fill="{INK}">{''.join(f'<circle cx="{round(49 * __import__("math").cos(a / 18 * 3.14159), 2)}" cy="{round(55 * __import__("math").sin(a / 18 * 3.14159), 2)}" r="1.3"/>' for a in range(36))}</g>
    <g stroke="{INK}" stroke-width="3" stroke-linecap="round">
      <path d="M-26 34L18 -6"/><path d="M26 34L-18 -6"/>
    </g>
    <g fill="{INK}"><rect x="-31" y="30" width="11" height="5" rx="1.5" transform="rotate(-42 -26 33)"/>
      <rect x="20" y="30" width="11" height="5" rx="1.5" transform="rotate(42 26 33)"/></g>
    <path d="M-24 -6L-28 -34L-13 -20L0 -40L13 -20L28 -34L24 -6Z" fill="{INK}"/>
    <rect x="-25" y="-8" width="50" height="7" rx="2" fill="{INK}"/>
    <g fill="{base}"><circle cx="0" cy="-23" r="3"/><circle cx="-14" cy="-14" r="2"/><circle cx="14" cy="-14" r="2"/>
      <rect x="-21" y="-6.3" width="42" height="3.6" rx="1.2" opacity=".55"/></g>
    <g fill="{INK}"><circle cx="-28" cy="-36" r="2.6"/><circle cx="0" cy="-42.5" r="3"/><circle cx="28" cy="-36" r="2.6"/></g>
    <circle cy="22" r="13" fill="{INK}"/>
    <g fill="{base}" opacity=".35">{''.join(f'<circle cx="{dx}" cy="{22 + dy}" r="1.5"/>' for dx, dy in [(-5, -5), (0, -7), (5, -5), (-7, 0), (-2, -1), (3, -1), (8, 1), (-5, 5), (0, 5), (5, 6)])}</g>
  </g>
</svg>
'''


for color in COLORS:
    (ROOT / f'assets/card-back-{color}.svg').write_text(back(color), encoding='utf8')
    print(f'assets/card-back-{color}.svg')
