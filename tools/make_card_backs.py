"""Draw the K.O.G. card backs as SVG files in assets/ (black for Kings, red for Queens).

An original ornate back in the classic casino-deck style: a white border, a twisted-rope band, mirrored
filigree scrolls and leaves, a crest at the top and bottom and a beaded oval medallion in the middle.
The whole back turns 180 degrees onto itself like a real deck.

Hidden in the design, for anyone who looks closely:
  - the background texture is made of tiny golf balls and tees;
  - the medallion's ring is micro-lettering: KING OF THE GREENS, PUTT FOR THE CROWN;
  - N, E, S and W sit in the ring (Compass Putt), and the flag at the very center flies a crown;
  - the crests are bunker-shaped, framing a putting green with its fringe and the rough;
  - putters, tees, a crown, a flagstick and the four suits are worked into the scrollwork;
  - a "marked deck": on each card's own back, the top-left and bottom-right corner flourishes hide its suit
    and a K or Q. The plain backs (card-back-black.svg, card-back-red.svg) have a decoy rosette there instead.

Run: python tools/make_card_backs.py
"""
import math
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
W, H = 500, 750
CX, CY = W / 2, H / 2
INK = '#fbf6ea'
COLORS = {'black': ('#141418', '#2b2b33'), 'red': ('#a50f1c', '#c8202e')}
SUITS = ['spades', 'hearts', 'clubs', 'diamonds']

PIP = {
    'hearts': 'M12 21C5 15 2 11 2 7.5A4.5 4.5 0 0 1 12 6A4.5 4.5 0 0 1 22 7.5C22 11 19 15 12 21Z',
    'diamonds': 'M12 1.5L20.5 12L12 22.5L3.5 12Z',
    'spades': 'M12 2C8 7 3 10 3 14A4 4 0 0 0 10.6 16L9 21.5H15L13.4 16A4 4 0 0 0 21 14C21 10 16 7 12 2Z',
    'clubs': 'M12 3A4 4 0 0 1 15.6 8.8A4 4 0 1 1 13.4 15.5L15 21.5H9L10.6 15.5A4 4 0 1 1 8.4 8.8A4 4 0 0 1 12 3Z',
}


def n(v):
    return f'{v:.1f}'.rstrip('0').rstrip('.')


def pts(points):
    """A smooth curve through the points (Catmull-Rom turned into cubic Beziers)."""
    p = points
    out = [f'M{n(p[0][0])} {n(p[0][1])}']
    for i in range(len(p) - 1):
        p0, p1, p2 = p[max(i - 1, 0)], p[i], p[i + 1]
        p3 = p[min(i + 2, len(p) - 1)]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        out.append(f'C{n(c1[0])} {n(c1[1])} {n(c2[0])} {n(c2[1])} {n(p2[0])} {n(p2[1])}')
    return ''.join(out)


class Art:
    """Collects SVG for one back. Every ornament is drawn twice: a wide stroke in the field color
    (so it cuts cleanly through the texture behind it), then the ivory line on top."""

    def __init__(self, base):
        self.base = base
        self.out = []

    def add(self, s):
        self.out.append(s)

    def line(self, d, w=2.2, knock=3.5, fill='none'):
        self.add(f'<path d="{d}" fill="none" stroke="{self.base}" stroke-width="{n(w + knock)}" stroke-linecap="round" stroke-linejoin="round"/>')
        self.add(f'<path d="{d}" fill="{fill}" stroke="{INK}" stroke-width="{n(w)}" stroke-linecap="round" stroke-linejoin="round"/>')

    def solid(self, d, knock=3):
        self.add(f'<path d="{d}" fill="{INK}" stroke="{self.base}" stroke-width="{n(knock)}" stroke-linejoin="round" paint-order="stroke"/>')

    def dot(self, x, y, r):
        self.add(f'<circle cx="{n(x)}" cy="{n(y)}" r="{n(r)}" fill="{INK}" stroke="{self.base}" stroke-width="1.6" paint-order="stroke"/>')

    # ---- motifs ----
    def spiral(self, x, y, R, start, turns=1.35, cw=1, w=2.2):
        """A curl: starts R out at angle `start` and winds in toward (x, y), ending in a bead."""
        p, steps = [], max(8, round(turns * 12))
        for i in range(steps + 1):
            t = i / steps * turns * 2 * math.pi
            r = R * math.exp(-0.34 * t)
            a = start + cw * t
            p.append((x + r * math.cos(a), y + r * math.sin(a)))
        self.line(pts(p), w)
        inner = [(x + (px - x) * 0.72, y + (py - y) * 0.72) for px, py in p[: int(steps * 0.8)]]
        self.line(pts(inner), w * 0.45, knock=1.2)
        ex, ey = p[-1]
        self.dot(ex, ey, w * 1.3)
        return p[0]

    def leaf(self, x, y, L, ang, wide=0.34):
        """A teardrop leaf from (x, y) pointing at `ang` degrees, with a vein."""
        # One shared leaf shape (see LEAF_DEF), stretched to size; its strokes don't stretch.
        self.add(f'<use href="#lf" transform="translate({n(x)} {n(y)}) rotate({n(ang)}) scale({n(L)} {n(L * wide / .3)})"/>')

    def pip(self, suit, x, y, size, rot=0, color=None):
        s = size / 24
        self.add(f'<path d="{PIP[suit]}" fill="{color or INK}" stroke="{self.base}" stroke-width="{n(2.2 / s)}" paint-order="stroke" '
                 f'transform="translate({n(x)} {n(y)}) rotate({n(rot)}) scale({n(s)}) translate(-12 -12)"/>')

    def ball(self, x, y, r):
        self.add(f'<circle cx="{n(x)}" cy="{n(y)}" r="{n(r)}" fill="{INK}" stroke="{self.base}" stroke-width="2" paint-order="stroke"/>')
        for dx, dy in [(-.4, -.35), (.1, -.5), (.45, -.15), (-.5, .15), (0, 0), (.35, .35), (-.15, .5)]:
            self.add(f'<circle cx="{n(x + dx * r)}" cy="{n(y + dy * r)}" r="{n(r * .13)}" fill="{self.base}" opacity=".55"/>')

    def tee(self, x, y, s, rot):
        d = 'M-6 0H6L2.2 3.6V15L0 19L-2.2 15V3.6Z'
        self.add(f'<path d="{d}" fill="{INK}" stroke="{self.base}" stroke-width="{n(2 / s)}" paint-order="stroke" '
                 f'transform="translate({n(x)} {n(y)}) rotate({n(rot)}) scale({n(s)})"/>')

    def putter(self, x, y, s, rot):
        self.add(f'<g transform="translate({n(x)} {n(y)}) rotate({n(rot)}) scale({n(s)})">'
                 f'<path d="M0 0V-44" stroke="{self.base}" stroke-width="{n(4.4 / s)}" stroke-linecap="round"/>'
                 f'<path d="M0 0V-44" stroke="{INK}" stroke-width="{n(1.7 / s)}" stroke-linecap="round"/>'
                 f'<rect x="-2.2" y="-52" width="4.4" height="11" rx="1.6" fill="{INK}" stroke="{self.base}" stroke-width="{n(1.5 / s)}" paint-order="stroke"/>'
                 f'<path d="M-3 -.5H13Q15.5 -.5 15.5 2V3.6H-3.5V.5Q-3.5 -.5 -3 -.5Z" fill="{INK}" stroke="{self.base}" stroke-width="{n(1.6 / s)}" paint-order="stroke"/>'
                 f'</g>')

    def crown(self, x, y, s):
        self.add(f'<g transform="translate({n(x)} {n(y)}) scale({n(s)})">'
                 f'<path d="M-12 4L-14 -9L-6 -2L0 -12L6 -2L14 -9L12 4Z" fill="{INK}" stroke="{self.base}" stroke-width="{n(2 / s)}" paint-order="stroke"/>'
                 f'<rect x="-12.5" y="3" width="25" height="4" rx="1.2" fill="{INK}" stroke="{self.base}" stroke-width="{n(1.6 / s)}" paint-order="stroke"/>'
                 f'<circle cy="-13.5" r="2" fill="{INK}"/><circle cx="-14.5" cy="-10.5" r="1.6" fill="{INK}"/><circle cx="14.5" cy="-10.5" r="1.6" fill="{INK}"/>'
                 f'<circle cy="-3" r="1.6" fill="{self.base}"/></g>')


def leaf_def(base):
    """The leaf every ornament uses: length 1, width .3, with a vein."""
    return (f'<g id="lf"><path d="M0 0C.25 -.3 .75 -.3 1 0C.75 .165 .25 .165 0 0Z" fill="{INK}" stroke="{base}" stroke-width="2.4" '
            f'paint-order="stroke" vector-effect="non-scaling-stroke"/>'
            f'<path d="M.12 0Q.5 -.09 .86 0" fill="none" stroke="{base}" stroke-width="1" vector-effect="non-scaling-stroke"/></g>')


def texture(base):
    """The field: a diagonal lattice; every cell holds a tiny golf ball ringed by four leaves, with a tee
    at each crossing. From arm's length it reads as lace."""
    leaf = 'M0 0C1.2 -1.4 3.4 -1.4 4.6 0C3.4 .9 1.2 .9 0 0Z'
    leaves = ''.join(f'<path d="{leaf}" fill="{INK}" fill-opacity=".85" transform="translate(9 9) rotate({r}) translate(3.6 0)"/>' for r in (0, 90, 180, 270))
    tee = 'M-1.5 0H1.5L.5 .9V3.4L0 4.2L-.5 3.4V.9Z'
    tees = ''.join(f'<path d="{tee}" fill="{INK}" fill-opacity=".8" transform="translate({x} {y - 2.1})"/>' for x, y in ((0, 0), (18, 0), (0, 18), (18, 18)))
    return f'''<pattern id="tex" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <path d="M0 0H18M0 0V18" stroke="{INK}" stroke-width=".6" stroke-opacity=".5"/>
      <path d="M0 9H18M9 0V18" stroke="{INK}" stroke-width=".35" stroke-opacity=".3" stroke-dasharray="1 2"/>
      {leaves}
      <circle cx="9" cy="9" r="2.3" fill="{INK}"/>
      <circle cx="8.3" cy="8.4" r=".38" fill="{base}"/><circle cx="9.8" cy="8.6" r=".38" fill="{base}"/><circle cx="8.9" cy="9.9" r=".38" fill="{base}"/>
      {tees}
    </pattern>'''


def lace(base):
    """A scalloped lace band just inside the frame, with a bead in every scallop."""
    out = []
    lo, hi = 44, None
    for (x0, y0, x1, y1, nx, ny) in [(60, 52, W - 60, 52, 0, 1), (60, H - 52, W - 60, H - 52, 0, -1),
                                     (52, 60, 52, H - 60, 1, 0), (W - 52, 60, W - 52, H - 60, -1, 0)]:
        L = math.hypot(x1 - x0, y1 - y0)
        k = round(L / 11)
        for i in range(k):
            t0, t1 = i / k, (i + 1) / k
            ax, ay = x0 + (x1 - x0) * t0, y0 + (y1 - y0) * t0
            bx, by = x0 + (x1 - x0) * t1, y0 + (y1 - y0) * t1
            sweep = 0 if (nx + ny) > 0 else 1
            if nx:  # vertical edges run the other way round
                sweep = 1 - sweep
            out.append(f'<path d="M{n(ax)} {n(ay)}A5.5 5.5 0 0 {sweep} {n(bx)} {n(by)}" fill="none" stroke="{INK}" stroke-width="1.3"/>')
            mx, my = (ax + bx) / 2 + nx * 2.4, (ay + by) / 2 + ny * 2.4
            out.append(f'<circle cx="{n(mx)}" cy="{n(my)}" r="1.25" fill="{INK}"/>')
    out.append(f'<rect x="60" y="60" width="{W - 120}" height="{H - 120}" rx="4" fill="none" stroke="{INK}" stroke-width="1.1"/>')
    return ''.join(out)


def bez(p0, p1, p2, p3, t):
    u = 1 - t
    x = u**3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t**3 * p3[0]
    y = u**3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t**3 * p3[1]
    dx = 3 * u * u * (p1[0] - p0[0]) + 6 * u * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0])
    dy = 3 * u * u * (p1[1] - p0[1]) + 6 * u * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1])
    return x, y, math.atan2(dy, dx)


def vine(a, p0, p1, p2, p3, w=2.6, leaves=5, L=20, curl=0, turn=1, dots=True):
    """A stem along a curve with leaves on alternating sides, ending in a curl that turns `turn` (+1 or -1)."""
    a.line(f'M{n(p0[0])} {n(p0[1])}C{n(p1[0])} {n(p1[1])} {n(p2[0])} {n(p2[1])} {n(p3[0])} {n(p3[1])}', w)
    for i in range(leaves):
        t = (i + .6) / (leaves + .4)
        x, y, ang = bez(p0, p1, p2, p3, t)
        side = 1 if i % 2 == 0 else -1
        a.leaf(x, y, L * (1 - .25 * t), math.degrees(ang) + side * 55, wide=.3)
        if dots and i % 2:
            off = ang - side * math.pi / 2
            a.dot(x + 9 * math.cos(off), y + 9 * math.sin(off), 1.7)
    if curl:
        ex, ey, ang = bez(p0, p1, p2, p3, 1)
        nrm = ang + turn * math.pi / 2  # the curl's center sits to this side of the stem's end
        cx, cy = ex + curl * math.cos(nrm), ey + curl * math.sin(nrm)
        start = math.atan2(ey - cy, ex - cx)
        a.spiral(cx, cy, curl, start, turns=1.35, cw=turn, w=w * .9)


def quadrant(a):
    """Top-left quarter of the filigree. Mirrored left-right, then the top half turns 180 degrees for the bottom."""
    # The big sweep from beside the medallion up toward the corner.
    vine(a, (214, 238), (172, 244), (124, 214), (118, 160), w=3.2, leaves=10, L=25, curl=20, turn=1)
    # Down the side toward the middle line, curling in.
    vine(a, (118, 196), (88, 228), (80, 292), (104, 340), w=2.8, leaves=8, L=20, curl=15, turn=-1)
    # Up toward the crest.
    vine(a, (126, 150), (128, 116), (146, 98), (170, 94), w=2.4, leaves=6, L=16, curl=11, turn=1)
    # A slim vine along the left edge.
    vine(a, (74, 136), (80, 214), (70, 292), (76, 366), w=1.8, leaves=12, L=12, dots=False)
    # Short sprigs off the main sweep.
    vine(a, (176, 238), (170, 266), (150, 280), (132, 282), w=1.8, leaves=3, L=13, curl=8, turn=-1)
    vine(a, (150, 222), (168, 200), (166, 182), (152, 178), w=1.6, leaves=2, L=11, curl=7, turn=-1)
    # Hidden in the scrollwork: crossed putters over a ball, a tee, a crown and a pip of each suit.
    a.putter(186, 214, 1, 30)
    a.putter(206, 214, 1, -30)
    a.ball(196, 220, 5.2)
    a.tee(98, 160, .85, 150)
    a.crown(200, 168, .55)
    a.pip('clubs', 226, 220, 10)
    a.pip('spades', 82, 238, 9)
    a.pip('hearts', 120, 262, 9, -20)
    a.pip('diamonds', 86, 352, 9)
    for x, y in [(232, 200), (110, 120), (140, 192), (72, 108), (104, 214)]:
        a.dot(x, y, 2)


def corner_fan(a, x, y, rot):
    """A quarter-rosette tucked into a corner of the inner frame."""
    a.add(f'<g transform="translate({n(x)} {n(y)}) rotate({n(rot)})">')
    for i in range(7):
        ang = i * 15
        a.leaf(0, 0, 56 if i % 2 == 0 else 40, ang, wide=.24)
    a.line('M72 0A72 72 0 0 1 0 72', 1.6)
    a.line('M80 0A80 80 0 0 1 0 80', .8, knock=1.4)
    for i in range(9):
        t = math.radians(i * 11.25)
        a.dot(76 * math.cos(t), 76 * math.sin(t), 1.6)
    a.add('</g>')


def mark(a, x, y, rot, suit, letter):
    """The marked-deck corner: a small roundel with the card's suit and K or Q (or a decoy flower)."""
    a.add(f'<g transform="translate({n(x)} {n(y)}) rotate({n(rot)})">')
    a.add(f'<circle r="15" fill="{a.base}" stroke="{INK}" stroke-width="1.8"/><circle r="11.5" fill="none" stroke="{INK}" stroke-width=".7"/>')
    if suit:
        a.add(f'<text x="-4.6" y="1.6" font-family="Georgia, serif" font-size="11" font-weight="700" fill="{INK}" text-anchor="middle">{letter}</text>')
        a.pip(suit, 4.4, 3.2, 9)
    else:
        for i in range(4):
            a.leaf(0, 0, 9, 45 + i * 90, wide=.4)
        a.dot(0, 0, 2.2)
    a.add('</g>')


def closed(points):
    """A smooth closed curve through the points."""
    p = points + points[:3]
    out = []
    for i in range(1, len(points) + 1):
        p0, p1, p2, p3 = p[i - 1], p[i], p[i + 1], p[i + 2]
        if not out:
            out.append(f'M{n(p1[0])} {n(p1[1])}')
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        out.append(f'C{n(c1[0])} {n(c1[1])} {n(c2[0])} {n(c2[1])} {n(p2[0])} {n(p2[1])}')
    return ''.join(out) + 'Z'


def inside(pt, poly):
    x, y = pt
    c = False
    for i in range(len(poly)):
        (x1, y1), (x2, y2) = poly[i - 1], poly[i]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            c = not c
    return c


def scaled(points, cx, cy, k):
    return [(cx + (x - cx) * k, cy + (y - cy) * k) for x, y in points]


# The crest is shaped like a bunker; inside it, rough around a fringe around a putting green.
BUNKER = [(246, 78), (268, 80), (290, 88), (304, 104), (308, 124), (302, 141), (307, 159), (296, 178), (274, 190), (252, 188),
          (236, 192), (214, 184), (200, 166), (195, 146), (200, 128), (196, 110), (206, 92), (224, 82)]
GREEN = [(250, 112), (266, 114), (278, 124), (280, 138), (272, 152), (256, 158), (240, 156), (226, 148), (222, 134), (230, 120)]
GC = (251, 136)


def crest(a):
    """Top crest on the center line: a bunker-shaped cartouche framing a putting green, its fringe and the rough."""
    import random
    rnd = random.Random(18)
    outer = closed(BUNKER)
    inner_pts = scaled(BUNKER, 251, 136, .92)
    fringe_pts = scaled(GREEN, *GC, 1.3)
    a.add(f'<path d="{outer}" fill="{a.base}" stroke="{INK}" stroke-width="2.6"/>')
    a.add(f'<path d="{closed(inner_pts)}" fill="none" stroke="{INK}" stroke-width=".9"/>')
    # The rough: little three-blade tufts of grass everywhere between the frame and the fringe.
    rough_in = scaled(BUNKER, 251, 136, .86)
    fringe_out = scaled(GREEN, *GC, 1.42)
    placed = []
    for _ in range(6000):
        if len(placed) >= 70:
            break
        x, y = rnd.uniform(194, 308), rnd.uniform(80, 192)
        if not inside((x, y), rough_in) or inside((x, y), fringe_out):
            continue
        if any((x - px) ** 2 + (y - py) ** 2 < 42 for px, py in placed):
            continue
        placed.append((x, y))
        lean = rnd.uniform(-10, 10)
        s = rnd.uniform(.75, 1.1)
        blades = []
        for ang, L in ((-38, 3.2), (-18, 4.6), (0, 5.8), (17, 4.8), (36, 3.4)):
            r = math.radians(ang + lean)
            tx, ty = x + math.sin(r) * L * s, y - math.cos(r) * L * s
            mx, my = x + math.sin(r) * L * s * .3, y - math.cos(r) * L * s * .7  # bow each blade outward a little
            blades.append(f'M{n(x)} {n(y)}Q{n(mx)} {n(my)} {n(tx)} {n(ty)}')
        a.add(f'<path d="{''.join(blades)}" fill="none" stroke="{INK}" stroke-width=".7" stroke-linecap="round"/>')
        a.add(f'<path d="M{n(x - 2.6)} {n(y + .3)}H{n(x + 2.6)}" stroke="{INK}" stroke-width=".5" stroke-opacity=".6"/>')
    for _ in range(140):  # loose seed heads and grit between the tufts
        x, y = rnd.uniform(194, 308), rnd.uniform(80, 192)
        if inside((x, y), rough_in) and not inside((x, y), fringe_out):
            a.add(f'<circle cx="{n(x)}" cy="{n(y)}" r=".55" fill="{INK}" fill-opacity=".7"/>')
    # The fringe: a band of short, even cut marks all the way round the green.
    a.add(f'<path d="{closed(fringe_pts)}" fill="none" stroke="{INK}" stroke-width="1.1"/>')
    ring = scaled(GREEN, *GC, 1.15)
    for i in range(len(GREEN)):
        (x1, y1), (x2, y2) = ring[i], ring[(i + 1) % len(GREEN)]
        for k in range(5):
            u = k / 5
            x, y = x1 + (x2 - x1) * u, y1 + (y2 - y1) * u
            dx, dy = x - GC[0], y - GC[1]
            d = math.hypot(dx, dy)
            a.add(f'<path d="M{n(x - dx / d * 1.8)} {n(y - dy / d * 1.8)}L{n(x + dx / d * 1.8)} {n(y + dy / d * 1.8)}" stroke="{INK}" stroke-width=".7" stroke-opacity=".8"/>')
    # The green: mowing stripes, a cup and a ball rolling toward it.
    a.add(f'<clipPath id="greenclip"><path d="{closed(GREEN)}"/></clipPath>')
    stripes = ''.join(f'<path d="M{x} 100l40 70" stroke="{INK}" stroke-width="3.4" stroke-opacity=".16"/>' for x in range(170, 300, 7))
    a.add(f'<g clip-path="url(#greenclip)">{stripes}</g>')
    a.add(f'<path d="{closed(GREEN)}" fill="none" stroke="{INK}" stroke-width="1.6"/>')
    a.add(f'<ellipse cx="256" cy="134" rx="6.5" ry="2.6" fill="{INK}"/><ellipse cx="256" cy="134.4" rx="4.4" ry="1.5" fill="{a.base}"/>')
    a.add(f'<path d="M236 146Q244 142 250 137" fill="none" stroke="{INK}" stroke-width=".7" stroke-dasharray="1 1.8"/>')
    a.ball(234, 147, 3.6)
    for side in (-1, 1):
        a.line(f'M{n(250 + side * 56)} 124C{n(250 + side * 70)} 110 {n(250 + side * 72)} 90 {n(250 + side * 60)} 78', 2.2)
        a.spiral(250 + side * 66, 90, 10, math.pi * (0.2 if side > 0 else 0.8), turns=1.15, cw=-side, w=1.8)
        a.leaf(250 + side * 50, 166, 20, 90 - side * 60)
    a.crown(250, 64, .8)


def medallion(a):
    """The center: a beaded oval with micro-lettering, a rosette of suits and a crowned golf ball."""
    rx, ry = 96, 124
    for i in range(64):
        t = i / 64 * 2 * math.pi
        hx, hy = CX + (rx + 12) * math.cos(t), CY + (ry + 12) * math.sin(t)
        nx, ny = (ry + 12) * math.cos(t), (rx + 12) * math.sin(t)  # outward normal of the ellipse
        a.leaf(hx, hy, 17 if i % 2 == 0 else 10, math.degrees(math.atan2(ny, nx)), wide=.3)
        if i % 2:
            a.dot(CX + (rx + 30) * math.cos(t), CY + (ry + 30) * math.sin(t), 1.6)
    a.add(f'<ellipse cx="{CX}" cy="{CY}" rx="{rx + 10}" ry="{ry + 10}" fill="{a.base}" stroke="{INK}" stroke-width="3"/>')
    a.add(f'<ellipse cx="{CX}" cy="{CY}" rx="{rx + 3}" ry="{ry + 3}" fill="none" stroke="{INK}" stroke-width="1"/>')
    for i in range(72):
        t = i / 72 * 2 * math.pi
        a.add(f'<circle cx="{n(CX + (rx + 6.5) * math.cos(t))}" cy="{n(CY + (ry + 6.5) * math.sin(t))}" r="1.25" fill="{INK}"/>')
    # Micro-lettering around the inside of the ring.
    tr_x, tr_y = rx - 7, ry - 7
    a.add(f'<path id="ring" d="M{n(CX)} {n(CY - tr_y)}A{n(tr_x)} {n(tr_y)} 0 0 1 {n(CX)} {n(CY + tr_y)}A{n(tr_x)} {n(tr_y)} 0 0 1 {n(CX)} {n(CY - tr_y)}" fill="none"/>')
    a.add(f'<text font-family="Georgia, serif" font-size="7.4" letter-spacing="1.1" fill="{INK}"><textPath href="#ring">'
          'KING OF THE GREENS ✦ PUTT FOR THE CROWN ✦ KING OF THE GREENS ✦ PUTT FOR THE CROWN ✦ KING OF THE GREENS ✦</textPath></text>')
    a.add(f'<ellipse cx="{CX}" cy="{CY}" rx="{rx - 14}" ry="{ry - 14}" fill="url(#tex2)" stroke="{INK}" stroke-width="1.4"/>')
    for i in range(40):
        t = i / 40 * 2 * math.pi
        ex, ey = CX + (rx - 14) * math.cos(t), CY + (ry - 14) * math.sin(t)
        a.leaf(ex, ey, 9, math.degrees(math.atan2((rx - 14) * math.sin(t), (ry - 14) * math.cos(t))) + 180, wide=.35)
    # Compass letters at the four points, just inside the lettering.
    for ch, dx, dy in [('N', 0, -(ry - 24)), ('S', 0, ry - 24), ('W', -(rx - 24), 0), ('E', rx - 24, 0)]:
        a.add(f'<text x="{n(CX + dx)}" y="{n(CY + dy + 3.4)}" font-family="Georgia, serif" font-size="10" font-weight="700" fill="{INK}" text-anchor="middle">{ch}</text>')
    # Rosette: eight long petals, the four suits at the diagonal tips, curls between.
    for i in range(8):
        ang = i * 45 - 90
        L = 84 if i in (0, 4) else 64 if i in (2, 6) else 60
        a.leaf(CX, CY, L, ang, wide=.24)
    for i in range(16):
        a.leaf(CX, CY, 48, i * 22.5 + 11.25, wide=.26)
    for i in range(24):
        t = i / 24 * 2 * math.pi
        a.dot(CX + 56 * math.cos(t), CY + 62 * math.sin(t), 1.5)
    for suit, ang in zip(['spades', 'hearts', 'clubs', 'diamonds'], [-45, 45, 135, -135]):
        t = math.radians(ang)
        a.pip(suit, CX + 58 * math.cos(t), CY + 74 * math.sin(t), 16, ang + 90)
    for i in range(4):
        t = math.radians(i * 90)
        a.spiral(CX + 40 * math.cos(t + .5), CY + 46 * math.sin(t + .5), 9, t + 2.4, turns=1.1, cw=1, w=1.6)
    # A ring of paired curls just inside the lettering.
    for i in range(12):
        t = (i + .5) / 12 * 2 * math.pi
        px, py = CX + (rx - 34) * math.cos(t), CY + (ry - 34) * math.sin(t)
        a.spiral(px, py, 7, t + 1.2, turns=1.05, cw=1, w=1.4)
        a.spiral(px, py, 7, t - 1.2 + math.pi, turns=1.05, cw=-1, w=1.4)
    # Center: the pin. A flagstick in the cup, a pennant with a crown on it, and a ball by the hole.
    a.add(f'<circle cx="{CX}" cy="{CY}" r="33" fill="{a.base}" stroke="{INK}" stroke-width="2"/>')
    a.add(f'<circle cx="{CX}" cy="{CY}" r="37" fill="none" stroke="{INK}" stroke-width=".8" stroke-dasharray="1.5 2.2"/>')
    a.add(f'<ellipse cx="{CX}" cy="{CY + 20}" rx="13" ry="3.6" fill="{INK}"/><ellipse cx="{CX}" cy="{CY + 20.5}" rx="9" ry="2.2" fill="{a.base}"/>')
    a.add(f'<path d="M{CX - 3} {CY + 20}V{CY - 19}" stroke="{INK}" stroke-width="2.2"/>')
    a.add(f'<path d="M{CX - 2} {CY - 18}C{CX + 6} {CY - 21} {CX + 13} {CY - 13} {CX + 23} {CY - 17}V{CY - 1}C{CX + 13} {CY + 3} {CX + 6} {CY - 5} {CX - 2} {CY - 2}Z" fill="{INK}"/>')
    # The flag's emblem is a crown, cut out of the pennant in the field color.
    a.add(f'<g transform="translate({CX + 10} {CY - 9.5}) scale(.42)">'
          f'<path d="M-12 4L-14 -9L-6 -2L0 -12L6 -2L14 -9L12 4Z" fill="{a.base}"/>'
          f'<rect x="-12.5" y="5" width="25" height="4" rx="1.2" fill="{a.base}"/>'
          f'<circle cy="-13.5" r="2.2" fill="{a.base}"/><circle cx="-14.5" cy="-10.5" r="1.8" fill="{a.base}"/><circle cx="14.5" cy="-10.5" r="1.8" fill="{a.base}"/></g>')
    a.ball(CX + 17, CY + 16, 4.4)


def side_tees(a):
    """Tees lying on the middle line at each side, pointing in at the medallion."""
    for side in (-1, 1):
        x = CX + side * 160
        a.tee(x, CY, 1.4, 90 * side)  # head out at the edge, peg pointing in
        a.dot(CX + side * 150, CY - 16, 2)
        a.dot(CX + side * 150, CY + 16, 2)


def back(color, suit=None):
    base, light = COLORS[color]
    letter = 'Q' if color == 'red' else 'K'
    a = Art(base)
    q = Art(base)
    quadrant(q)
    corner_fan(q, 52, 52, 0)
    top = Art(base)
    crest(top)
    m = Art(base)
    medallion(m)
    side_tees(m)
    mark(m, 78, 78, 0, suit, letter)
    mark(m, W - 78, H - 78, 180, suit, letter)
    mark(m, W - 78, 78, 0, None, letter)
    mark(m, 78, H - 78, 0, None, letter)
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}">
  <defs>
    {texture(base)}
    {leaf_def(base)}
    <pattern id="ropeH" width="11" height="12" patternUnits="userSpaceOnUse" patternTransform="translate(40 28)">
      <path d="M0 6C2.75 1.5 2.75 1.5 5.5 6S8.25 10.5 11 6M0 6C2.75 10.5 2.75 10.5 5.5 6S8.25 1.5 11 6" fill="none" stroke="{INK}" stroke-width="1.5"/>
    </pattern>
    <pattern id="ropeV" width="12" height="11" patternUnits="userSpaceOnUse" patternTransform="translate(28 40)">
      <path d="M6 0C1.5 2.75 1.5 2.75 6 5.5S10.5 8.25 6 11M6 0C10.5 2.75 10.5 2.75 6 5.5S1.5 8.25 6 11" fill="none" stroke="{INK}" stroke-width="1.5"/>
    </pattern>
    <pattern id="tex2" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <path d="M0 0H9M0 0V9" stroke="{INK}" stroke-width=".5" stroke-opacity=".4"/><circle cx="4.5" cy="4.5" r=".9" fill="{INK}" fill-opacity=".7"/>
    </pattern>
    <radialGradient id="glow" cx=".5" cy=".5" r=".62"><stop offset="0" stop-color="{light}"/><stop offset="1" stop-color="{base}"/></radialGradient>
    <g id="q">{''.join(q.out)}</g>
    <g id="half"><use href="#q"/><use href="#q" transform="translate({W} 0) scale(-1 1)"/>{''.join(top.out)}</g>
  </defs>
  <rect width="{W}" height="{H}" rx="26" fill="#fffdf6"/>
  <rect x="20" y="20" width="{W - 40}" height="{H - 40}" rx="12" fill="url(#glow)"/>
  <rect x="40" y="28" width="{W - 80}" height="12" fill="url(#ropeH)"/>
  <rect x="40" y="{H - 40}" width="{W - 80}" height="12" fill="url(#ropeH)"/>
  <rect x="28" y="40" width="12" height="{H - 80}" fill="url(#ropeV)"/>
  <rect x="{W - 40}" y="40" width="12" height="{H - 80}" fill="url(#ropeV)"/>
  <rect x="25" y="25" width="{W - 50}" height="{H - 50}" rx="9" fill="none" stroke="{INK}" stroke-width="1.2"/>
  <rect x="44" y="44" width="{W - 88}" height="{H - 88}" rx="6" fill="{base}" stroke="{INK}" stroke-width="2.4"/>
  <rect x="60" y="60" width="{W - 120}" height="{H - 120}" rx="4" fill="url(#tex)"/>
  {lace(base)}
  <use href="#half"/>
  <use href="#half" transform="rotate(180 {CX} {CY})"/>
  {''.join(m.out)}
</svg>
'''


if __name__ == '__main__':
    for color in COLORS:
        (ROOT / f'assets/card-back-{color}.svg').write_text(back(color), encoding='utf8')
        for suit in SUITS:
            (ROOT / f'assets/card-back-{color}-{suit}.svg').write_text(back(color, suit), encoding='utf8')
    print('10 card backs written to assets/')
