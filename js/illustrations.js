// Illustrations for "How to play": a top-down practice green drawn in SVG.
// Distance rings are drawn to scale from the rules (10 px = 1 ft).
import { DISTANCES } from './rules.js';
import { golfFlagIn } from './golfflag.js';

const reduced = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- drawing helpers ----------
const CROWN = 'M2.5 7.2l5.2 4.2L12 4l4.3 7.4 5.2-4.2-2.1 10.6H4.6zM4.8 19.4h14.4V21H4.8z';
const PLAYERS = [
  { k: 'ava', name: 'Ava', color: '#4dabf7', x: 110 },
  { k: 'ben', name: 'Ben', color: '#f783ac', x: 180 },
  { k: 'cole', name: 'Cole', color: '#ffd43b', x: 250 },
];
const BAND = { S: '#74c0fc', M: '#ffd43b', L: '#ff6b5b' };

/**
 * The marker: a small golf tee standing in the green, seen from the side, centered on 0,0 (about 8 x 13 at s = 1).
 * Yellow (y) is Marker 1, Player 1's; blue (b) is Marker 2, Player 2's, like the How to play pictures.
 */
const TEE_TONES = { y: ['#f4c430', '#6b4e00', '#fff1b0'], b: ['#3d8bfd', '#0a2a5e', '#c4dcff'] };
function teeMarker(tone = 'y', s = 1) {
  const [fill, edge, rim] = TEE_TONES[tone];
  return `<g transform="scale(${s})">
    <path d="M-3.6 -5.4 L3.6 -5.4 L1.1 -2.4 L0.95 3.7 L0 5.9 L-0.95 3.7 L-1.1 -2.4 Z" fill="${fill}" stroke="${edge}" stroke-width=".9" stroke-linejoin="round"/>
    <ellipse cy="-5.4" rx="3.6" ry="1.05" fill="${rim}" stroke="${edge}" stroke-width=".7"/>
  </g>`;
}
const tr = (x, y) => `transform: translate(${x}px, ${y}px)`;

function defs(p) {
  return `<defs>
    <pattern id="${p}-mow" width="26" height="26" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">
      <rect width="26" height="26" fill="#3f8f39"/><rect width="13" height="26" fill="#47993f"/>
    </pattern>
    <radialGradient id="${p}-cup"><stop offset="0" stop-color="#050a06"/><stop offset="1" stop-color="#1c2a1e"/></radialGradient>
  </defs>`;
}

/** The small red pennant, kept on the distance-rings diagram where the suit flag is too small to read. */
const PLAIN_FLAG = `<line x1="0" y1="0" x2="0" y2="-27" stroke="#f8f9fa" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M0 -27 L16 -22 L0 -17 Z" fill="#e5383b"/>
    <path d="M0 -27 L16 -22 L8 -21.5 L0 -21 Z" fill="#ff6b6b" opacity=".6"/>`;

/** A hole with its flag: the KOG suit flag, ivory or black (dark), or the plain red pennant. */
function hole(x, y, key = '', dark = false, plain = false) {
  return `<g class="hole" ${key ? `data-k="${key}"` : ''} style="${tr(x, y)}">
    <circle class="hole-glow" r="11" fill="none" stroke="#ffe066" stroke-width="2.5"/>
    <circle r="4.4" fill="url(#cup)"/>
    <circle r="4.4" fill="none" stroke="#f1f8f1" stroke-opacity=".55" stroke-width="1"/>
    ${plain ? PLAIN_FLAG : golfFlagIn({ dark, x: 0, top: -27, bottom: 0 })}
  </g>`;
}

function ball(color, r = 5) {
  return `<circle r="${r}" fill="${color}" stroke="rgba(0,0,0,.35)" stroke-width=".8"/><circle cx="-1.1" cy="-1.2" r="${r * 0.35}" fill="#fff" opacity=".7"/>`;
}

function pill(text, x, y, key, cls = '') {
  const w = Math.max(24, text.length * 6.4 + 14);
  return `<g class="pill-label fade ${cls}" ${key ? `data-k="${key}"` : ''} style="${tr(x, y)}">
    <rect x="${-w / 2}" y="-9" width="${w}" height="18" rx="9"/>
    <text y="4" text-anchor="middle">${text}</text>
  </g>`;
}

function crown(x, y, key) {
  return `<g class="mv crown" data-k="${key}" style="${tr(x, y)}">
    <path d="${CROWN}" transform="translate(-11.5 -12) scale(.96)" fill="#ffd43b" stroke="#8a6300" stroke-width=".9" stroke-linejoin="round"/>
  </g>`;
}

function avatars(players = PLAYERS) {
  return players.map(
    (p) => `<g class="avatar" data-k="av-${p.k}" style="${tr(p.x, 270)}">
      <circle r="13" fill="${p.color}" stroke="#fff" stroke-width="2"/>
      <text y="4.5" text-anchor="middle" class="av-initial"${p.light ? ' style="fill:#fff"' : ''}>${p.name[0]}</text>
      <text y="25" text-anchor="middle" class="av-name">${p.name}</text>
      <g class="order-badge fade hidden" data-k="ord-${p.k}" style="${tr(-12, -11)}"><circle r="7" fill="#15211a" stroke="#fff" stroke-width="1.2"/><text y="3.4" text-anchor="middle"></text></g>
    </g>`,
  ).join('');
}

// Practice green with four holes, on a darker fringe, plus a strip for the players.
const HOLES = [
  { k: 'h1', x: 85, y: 95 },
  { k: 'h2', x: 265, y: 65, dark: true },
  { k: 'h3', x: 295, y: 165 },
  { k: 'h4', x: 135, y: 205, dark: true },
];
function practiceGreen(p, inner) {
  return `<svg viewBox="0 0 360 300" role="img" class="scene" data-prefix="${p}">
    ${defs(p)}
    <rect width="360" height="300" fill="#2d6a2a"/>
    <path d="M40 120 C30 60 110 25 190 30 C270 35 335 70 330 140 C325 205 260 240 180 238 C95 236 50 180 40 120 Z" fill="url(#${p}-mow)" stroke="#5cb052" stroke-width="2"/>
    <rect y="250" width="360" height="50" fill="#235522"/>
    ${inner}
  </svg>`.replaceAll('url(#cup)', `url(#${p}-cup)`);
}

// ---------- sequences (animated, step by step) ----------
class Sequence {
  constructor(fig, def) {
    this.fig = fig;
    this.svg = fig.querySelector('svg');
    this.def = def;
    this.i = 0;
    this.token = 0;
    this.timers = [];
    this.lastCaption = -1;
    this.go(0, false); // step 1 at rest; the viewer taps Next to move on
  }
  el(k) {
    return this.svg.querySelector(`[data-k="${k}"]`);
  }
  go(i, anim) {
    this.token++;
    this.timers.forEach(clearTimeout);
    this.timers = [];
    this.i = i;
    const token = this.token;
    const ctx = {
      anim: anim && !reduced(),
      el: (k) => this.el(k),
      later: (fn, ms) => this.timers.push(setTimeout(() => token === this.token && fn(), ms)),
      alive: () => token === this.token,
    };
    if (!ctx.anim) this.svg.classList.add('instant');
    this.def.apply(i, ctx);
    if (!ctx.anim) {
      this.svg.getBoundingClientRect();
      this.svg.classList.remove('instant');
    }
    this.update();
  }
  /** Play step 1 from the start (first time the figure comes into view, or Start over). */
  play() {
    this.go(-1, false);
    this.go(0, true);
  }
  /** Replay the step on screen: jump back to where it starts, then animate it again. */
  replayStep() {
    const i = Math.max(0, this.i);
    this.go(i - 1, false);
    this.go(i, true);
  }
  step(delta) {
    const next = Math.min(this.def.steps.length - 1, Math.max(0, this.i + delta));
    if (next !== this.i) this.go(next, delta > 0);
  }
  update() {
    const n = this.def.steps.length;
    const shown = Math.max(0, this.i);
    this.fig.querySelector('.fig-step').textContent = `${shown + 1} of ${n}`;
    const text = this.fig.querySelector('.fig-text');
    if (this.lastCaption !== shown) {
      // Subtitle slides in fresh for each step.
      this.lastCaption = shown;
      text.textContent = this.def.steps[shown].text;
      text.classList.remove('subtitle-in');
      text.getBoundingClientRect();
      text.classList.add('subtitle-in');
    }
    this.fig.querySelectorAll('.fig-dot').forEach((d, j) => d.classList.toggle('on', j <= shown));
    this.fig.querySelector('[data-fig-act="prev"]').disabled = shown === 0;
    const next = this.fig.querySelector('.fig-btn.primary');
    const last = shown === n - 1;
    next.dataset.figAct = last ? 'play' : 'next';
    next.textContent = last ? 'Start over' : 'Next ›';
  }
}

const show = (el, on) => el && el.classList.toggle('hidden', !on);
const place = (el, x, y) => el && (el.style.transform = `translate(${x}px, ${y}px)`);
function placeNow(el, x, y) {
  el.classList.add('instant');
  place(el, x, y);
  el.getBoundingClientRect();
  el.classList.remove('instant');
}
/** Toss a ball along an arc (JS so the height can rise and fall). */
function arc(ctx, el, from, to, ms, height = 90) {
  const t0 = performance.now();
  const shadow = ctx.el('toss-shadow');
  el.classList.add('instant');
  const frame = (now) => {
    if (!ctx.alive()) return;
    const t = Math.min(1, (now - t0) / ms);
    const x = from[0] + (to[0] - from[0]) * t;
    const gy = from[1] + (to[1] - from[1]) * t;
    const lift = Math.sin(Math.PI * t) * height;
    el.style.transform = `translate(${x}px, ${gy - lift}px) scale(${1 + lift / 110})`;
    if (shadow) {
      shadow.style.transform = `translate(${x}px, ${gy}px) scale(${1 - lift / 160})`;
      shadow.style.opacity = String(0.35 * (1 - lift / 130));
    }
    if (t < 1) requestAnimationFrame(frame);
    else {
      el.classList.remove('instant');
      if (shadow) shadow.style.opacity = '0';
      ctx.el('land')?.classList.add('ping');
    }
  };
  requestAnimationFrame(frame);
}

// ----- Opening toss -----
const T = [245, 145];
const TOSS_FROM = [180, 300];
const STOPS = { ava: [97, 92.5], ben: [60, 94.5], cole: [128, 103] };
// Who is in the picture, whose balls roll (the first ball finishes closest) and where the crown lands.
const TOSS_CAST = { players: PLAYERS, balls: PLAYERS.map((p) => ({ k: p.k, color: p.color, stop: STOPS[p.k] })), crownX: 110 };
const H2H_PLAYERS = [{ ...PLAYERS[0], x: 140 }, { ...PLAYERS[1], x: 220 }];
const CASTS = {
  h2h: { players: H2H_PLAYERS, balls: H2H_PLAYERS.map((p) => ({ k: p.k, color: p.color, stop: STOPS[p.k] })), crownX: 140 },
  '3p': TOSS_CAST,
  // Duos: Ava and Ben (Black Team) on the left, Cole and Amanda (Red Team) on the right; one ball per team.
  duos: {
    players: [
      { k: 'ava', name: 'Ava', color: '#1b1b1b', x: 62, light: true },
      { k: 'ben', name: 'Ben', color: '#1b1b1b', x: 112, light: true },
      { k: 'cole', name: 'Cole', color: '#d6262f', x: 248, light: true },
      { k: 'amanda', name: 'Amanda', color: '#d6262f', x: 298, light: true },
    ],
    teams: [
      { name: 'Black Team', x1: 36, x2: 138, fill: 'rgba(0,0,0,.35)', stroke: '#111', label: '#f1f1f1' },
      { name: 'Red Team', x1: 222, x2: 324, fill: 'rgba(214,38,47,.22)', stroke: '#d6262f', label: '#ffb3b3' },
    ],
    balls: [{ k: 'black', color: '#1b1b1b', stop: STOPS.ava }, { k: 'red', color: '#e03131', stop: STOPS.ben }],
    crownX: 87,
    crownY: 225, // above the team's name
  },
};

/** Duos: a rounded pad and name behind each team's two players. */
const teamPads = (cast) => (cast.teams || []).map((t) => `<rect x="${t.x1}" y="253" width="${t.x2 - t.x1}" height="45" rx="12" fill="${t.fill}" stroke="${t.stroke}" stroke-width="1.5"/>
     <text x="${(t.x1 + t.x2) / 2}" y="246" text-anchor="middle" class="av-name" style="fill:${t.label};font-weight:800">${t.name}</text>`).join('');

function tossSvg(prefix = 'toss', cast = TOSS_CAST) {
  const lines = HOLES.map((h) => `<line class="aim ${h.k === 'h1' ? 'far' : ''}" x1="${T[0]}" y1="${T[1]}" x2="${h.x}" y2="${h.y}"/>`).join('');
  const balls = cast.balls.map((b) => `<g class="mv roll hidden" data-k="ball-${b.k}" style="${tr(...T)}">${ball(b.color)}</g>`).join('');
  const teams = teamPads(cast);
  return practiceGreen(
    prefix,
    `<g class="fade" data-k="lines">${lines}</g>
     ${HOLES.map((h) => hole(h.x, h.y, h.k, h.dark)).join('')}
     ${pill('Furthest hole', 72, 128, 'far-label')}
     <circle class="land" data-k="land" cx="${T[0]}" cy="${T[1]}" r="6"/>
     <ellipse class="toss-shadow" data-k="toss-shadow" rx="4" ry="2" fill="#000" opacity="0" style="${tr(...T)}"/>
     <g class="mv" data-k="tossball" style="${tr(...T)}">${ball('#ffffff', 3.8)}</g>
     ${balls}
     <circle class="king-ring fade" data-k="king-ring" cx="${cast.balls[0].stop[0]}" cy="${cast.balls[0].stop[1]}" r="9.5"/>
     ${teams}
     ${avatars(cast.players)}
     ${crown(cast.crownX, cast.crownY || 248, 'crown')}
     ${pill('Putts first', 250, 242, 'first-label')}`,
  );
}

const TOSS = {
  steps: [
    { text: 'Someone tosses a ball onto the practice green.', ms: 4400 },
    { text: 'Find the hole furthest from where it landed.', ms: 4600 },
    { text: 'Everyone putts from that spot to that hole.', ms: 5000 },
    { text: 'Closest to the hole is the KOG and sets the markers for Round 1. Furthest away putts first.', ms: 5000 },
  ],
  apply(i, ctx) {
    const { el } = ctx;
    // 1. toss
    const tb = el('tossball');
    show(tb, i >= 0);
    el('land').classList.remove('ping');
    if (i === 0 && ctx.anim) arc(ctx, tb, TOSS_FROM, T, 1100);
    else {
      place(tb, ...(i >= 0 ? T : TOSS_FROM));
      el('toss-shadow').style.opacity = '0';
    }
    tb.classList.toggle('dim', i >= 2);
    // 2. furthest hole
    show(el('lines'), i === 1);
    show(el('far-label'), i === 1);
    el('h1').classList.toggle('glow', i >= 1);
    // 3. everyone putts
    const cast = ctx.cast || TOSS_CAST;
    cast.balls.forEach((p, n) => {
      const b = el(`ball-${p.k}`);
      show(b, i >= 2);
      if (i === 2 && ctx.anim) {
        placeNow(b, ...T);
        ctx.later(() => place(b, ...p.stop), 120 + n * 420);
      } else place(b, ...(i >= 2 ? p.stop : T));
    });
    // 4. KOG crowned
    const c = el('crown');
    show(c, i >= 3);
    const cy = cast.crownY || 248;
    if (i === 3 && ctx.anim) {
      placeNow(c, cast.crownX, cy - 43);
      ctx.later(() => place(c, cast.crownX, cy), 60);
    } else place(c, cast.crownX, cy);
    show(el('king-ring'), i >= 3);
    show(el('first-label'), i >= 3);
  },
};

// ----- Opening tee flip -----
const TEE_AT = [180, 140];
const DUO = [
  { k: 'ava', name: 'Ava', color: '#4dabf7', x: 115 },
  { k: 'ben', name: 'Ben', color: '#f783ac', x: 245 },
];
// The tee comes to rest with its point aimed at Ava.
const TEE_END = (Math.atan2(270 - TEE_AT[1], DUO[0].x - TEE_AT[0]) * 180) / Math.PI;

/** A golf tee lying on the grass, point to the right. */
function teeShape() {
  return `<g transform="scale(1.45)">
    <path d="M-8 -1.5 L8 -1 L13 0 L8 1 L-8 1.5 Z" fill="#fff8e7" stroke="#6b4e00" stroke-width=".7" stroke-linejoin="round"/>
    <ellipse cx="-9.5" cy="0" rx="2.4" ry="4.4" fill="#fff8e7" stroke="#6b4e00" stroke-width=".7"/>
  </g>`;
}

function teeSvg() {
  const people = DUO.map(
    (p) => `<g class="avatar" data-k="av-${p.k}" style="${tr(p.x, 270)}">
      <circle r="13" fill="${p.color}" stroke="#fff" stroke-width="2"/>
      <text y="4.5" text-anchor="middle" class="av-initial">${p.name[0]}</text>
      <text y="25" text-anchor="middle" class="av-name">${p.name}</text>
    </g>`,
  ).join('');
  const [ax, ay] = [DUO[0].x, 270];
  return practiceGreen(
    'tee',
    `${HOLES.map((h) => hole(h.x, h.y, '', h.dark)).join('')}
     <line class="aim far fade" data-k="pointer" x1="${TEE_AT[0]}" y1="${TEE_AT[1]}" x2="${ax}" y2="${ay - 16}"/>
     <ellipse class="toss-shadow" data-k="toss-shadow" rx="7" ry="2.5" fill="#000" opacity="0" style="${tr(...TEE_AT)}"/>
     <g data-k="tee" style="transform: translate(${TEE_AT[0]}px, ${TEE_AT[1]}px) rotate(${TEE_END}deg)">${teeShape()}</g>
     <circle class="king-ring fade" data-k="king-ring" cx="${ax}" cy="${ay}" r="17"/>
     ${people}
     ${crown(ax, 248, 'crown')}
     ${pill('Putts first', ax, 242, 'first-label', 'gold')}
     ${pill('Putts 2nd', DUO[1].x, 242, 'second-label')}`,
  );
}

/** Flip the tee: it flies in from the players, spinning, and spins to a stop pointing at someone. */
function flipTee(ctx, el, ms = 1900) {
  const t0 = performance.now();
  const from = [180, 300];
  const spin = 3 * 360 + TEE_END;
  const shadow = ctx.el('toss-shadow');
  const frame = (now) => {
    if (!ctx.alive()) return;
    const t = Math.min(1, (now - t0) / ms);
    const fly = Math.min(1, t / 0.45); // in the air for the first part, then spinning on the grass
    const x = from[0] + (TEE_AT[0] - from[0]) * fly;
    const gy = from[1] + (TEE_AT[1] - from[1]) * fly;
    const lift = Math.sin(Math.PI * fly) * 80;
    const rot = spin * (1 - Math.pow(1 - t, 3));
    el.style.transform = `translate(${x}px, ${gy - lift}px) rotate(${rot}deg) scale(${1 + lift / 120})`;
    if (shadow) {
      shadow.style.transform = `translate(${x}px, ${gy}px)`;
      shadow.style.opacity = String(fly < 1 ? 0.3 * (1 - lift / 110) : 0);
    }
    if (t < 1) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

const TEE = {
  steps: [
    { text: 'Someone flips a tee onto the green.', ms: 3600 },
    { text: 'It points at Ava, so Ava putts first.', ms: 4200 },
    { text: 'Ava putts first at Ben’s marker, then Ben. At the next marker, Ben goes first. Flip again before every round.', ms: 5200 },
  ],
  apply(i, ctx) {
    const { el } = ctx;
    const tee = el('tee');
    show(tee, i >= 0);
    if (i === 0 && ctx.anim) flipTee(ctx, tee);
    else tee.style.transform = `translate(${TEE_AT[0]}px, ${TEE_AT[1]}px) rotate(${TEE_END}deg)`;
    show(el('pointer'), i >= 1);
    show(el('crown'), false); // nobody sets the markers: everyone places their own
    show(el('king-ring'), i >= 1);
    show(el('first-label'), i >= 1);
    show(el('second-label'), i >= 2);
  },
};

// ----- Eagle round -----
const E = [165, 135];
const H3 = [295, 165];
const SHORT_OF_H3 = [278, 168];

// Who is in each mode's Eagle round: the leader tosses, the trailing player (or team) picks and putts first.
const EAGLE_CASTS = {
  '3p': {
    cast: TOSS_CAST, leader: 'ava', color: PLAYERS[1].color, order: { ava: '3', ben: '1', cole: '2' }, crownTo: 180,
    steps: [
      'In the last round, the leader (Ava) tosses a ball onto the green.',
      'The two holes furthest from it are the choices.',
      'Ben, furthest behind, picks one of them.',
      'Ben putts first, then Cole, and Ava putts last. Everyone putts 3 balls from that spot: −2 for each one that drops, −1 if the next putt drops.',
    ],
  },
  h2h: {
    cast: CASTS.h2h, leader: 'ava', color: PLAYERS[1].color, order: { ava: '2', ben: '1' }, crownTo: 220,
    steps: [
      'In the last round, the leader (Ava) tosses a ball onto the green.',
      'The two holes furthest from it are the choices.',
      'Ben, trailing, picks one of them.',
      'Ben putts first and Ava putts last. Each of you putts 3 balls from that spot: −2 for each one that drops, −1 if the next putt drops.',
    ],
  },
  duos: {
    cast: CASTS.duos, leader: 'ava', color: '#e03131', order: { ava: '2', ben: '2', cole: '1', amanda: '1' }, crownTo: 273, balls: 4,
    steps: [
      'In the last round, a player on the leading team (Black Team) tosses a ball onto the green.',
      'The two holes furthest from it are the choices.',
      'A player on the Red Team, trailing, picks one of them.',
      'The Red Team putts first and the Black Team putts last. Each team putts 4 balls from that spot, two per teammate: −2 for each one that drops, −1 if the next putt drops.',
    ],
  },
};
// The trailing side's eagle putts: where each ball stops, and what it scores.
const EAGLE_PUTTS = [
  { to: H3, pop: ['−2', 262, 140, 'gold'] },
  { to: SHORT_OF_H3, pop: ['−1 next putt', 250, 192], miss: true },
  { to: H3, pop: ['−2', 326, 140, 'gold'] },
  { to: H3, pop: ['−2', 334, 192, 'gold'] },
];
const eagleId = (mode) => (mode === '3p' ? 'eagle' : `eagle-${mode}`);

function eagleSvg(mode = '3p') {
  const ec = EAGLE_CASTS[mode];
  const { cast } = ec;
  const id = eagleId(mode);
  const from = cast.players.find((p) => p.k === ec.leader);
  const lines = ['h2', 'h3'].map((k) => {
    const h = HOLES.find((x) => x.k === k);
    return `<line class="aim far" data-k="line-${k}" x1="${E[0]}" y1="${E[1]}" x2="${h.x}" y2="${h.y}"/>`;
  }).join('');
  const putts = EAGLE_PUTTS.slice(0, ec.balls || 3);
  const balls = putts.map((_, n) => `<g class="mv roll hidden" data-k="eb-${n}" style="${tr(...E)}">${ball(ec.color)}</g>`).join('');
  const pops = putts.map((pt, n) => pill(pt.pop[0], pt.pop[1], pt.pop[2], `pop-${n}`, pt.pop[3])).join('');
  return practiceGreen(
    id,
    `<g class="fade" data-k="lines">${lines}</g>
     ${HOLES.map((h) => hole(h.x, h.y, h.k, h.dark)).join('')}
     ${pill('A', 240, 52, 'opt-a')}
     ${pill('B', 318, 186, 'opt-b')}
     <circle class="land" data-k="land" cx="${E[0]}" cy="${E[1]}" r="6"/>
     <ellipse class="toss-shadow" data-k="toss-shadow" rx="4" ry="2" fill="#000" opacity="0" style="${tr(...E)}"/>
     <g class="mv" data-k="tossball" data-from="${from.x}" style="${tr(...E)}">${ball('#ffffff', 3.8)}</g>
     ${balls}
     ${pops}
     ${teamPads(cast)}
     ${avatars(cast.players)}
     ${crown(cast.crownX, cast.crownY || 248, 'crown')}`,
  );
}

const eagleDef = (mode) => {
  const ec = EAGLE_CASTS[mode];
  const { cast } = ec;
  const putts = EAGLE_PUTTS.slice(0, ec.balls || 3);
  const from = [cast.players.find((p) => p.k === ec.leader).x, 262];
  const crownY = cast.crownY || 248;
  return {
    steps: [
      { text: ec.steps[0], ms: 4400 },
      { text: ec.steps[1], ms: 4400 },
      { text: ec.steps[2], ms: 4200 },
      { text: ec.steps[3], ms: 6600 + (putts.length - 3) * 1000 },
      { text: 'Eagle scores count toward the total, so the lead can change right at the end.', ms: 4600 },
    ],
    apply(i, ctx) {
      const { el } = ctx;
      const tb = el('tossball');
      show(tb, i >= 0);
      el('land').classList.remove('ping');
      if (i === 0 && ctx.anim) arc(ctx, tb, from, E, 1100, 80);
      else {
        place(tb, ...(i >= 0 ? E : from));
        el('toss-shadow').style.opacity = '0';
      }
      tb.classList.toggle('dim', i >= 3);
      // choices
      show(el('lines'), i >= 1 && i <= 3);
      show(el('opt-a'), i === 1 || i === 2);
      show(el('opt-b'), i === 1 || i === 2);
      el('line-h2').classList.toggle('dropped', i >= 2);
      el('opt-a').classList.toggle('dropped', i >= 2);
      el('h2').classList.toggle('glow', i === 1);
      el('h3').classList.toggle('glow', i >= 1);
      // putting order
      cast.players.forEach((p) => {
        const badge = el(`ord-${p.k}`);
        badge.querySelector('text').textContent = ec.order[p.k];
        show(badge, i >= 3);
      });
      putts.forEach((pt, n) => {
        const b = el(`eb-${n}`);
        const pop = el(`pop-${n}`);
        b.classList.remove('sunk');
        show(b, i >= 3);
        show(pop, i >= 3);
        if (i === 3 && ctx.anim) {
          placeNow(b, ...E);
          show(pop, false);
          const start = 150 + n * 1000;
          ctx.later(() => place(b, ...pt.to), start);
          ctx.later(() => {
            if (!pt.miss) b.classList.add('sunk');
            show(pop, true);
          }, start + 1050);
        } else {
          place(b, ...(i >= 3 ? pt.to : E));
          if (i >= 3 && !pt.miss) b.classList.add('sunk');
        }
      });
      // The trailing side's eagles take the lead and the crown
      place(el('crown'), i >= 4 ? ec.crownTo : cast.crownX, crownY);
    },
  };
};
const EAGLE = eagleDef('3p');
const EAGLES = { 'eagle-h2h': eagleDef('h2h'), 'eagle-duos': eagleDef('duos') };
/** The Eagle round animation, for How to play and the Eagle round's "Up next". mode: h2h, 3p or duos. */
export function eagleFigure(mode = '3p') {
  const def = mode === '3p' ? EAGLE : EAGLES[eagleId(mode)];
  return sequenceFigure(eagleId(mode), 'Eagle round, step by step', eagleSvg(mode), def.steps);
}

function sequenceFigure(id, title, svg, steps) {
  const dots = steps.map(() => '<span class="fig-dot"></span>').join('');
  return `<figure class="fig seq" data-fig="${id}" aria-label="${title}">
    <div class="fig-art">${svg}</div>
    <figcaption>
      <div class="fig-meta"><span class="fig-step"></span><span class="fig-dots">${dots}</span></div>
      <p class="fig-text" aria-live="polite"></p>
      <div class="fig-controls">
        <button class="fig-btn" data-fig-act="prev" aria-label="Previous step">‹ Back</button>
        <button class="fig-btn" data-fig-act="replay" aria-label="Replay this step">↺ Replay</button>
        <button class="fig-btn primary" data-fig-act="next">Next ›</button>
      </div>
    </figcaption>
  </figure>`;
}

// ---------- ring diagrams (tabs) ----------
const PX_PER_FT = 10;
const C = 170;
const polar = (deg, r) => [C + r * Math.cos((deg * Math.PI) / 180), C + r * Math.sin((deg * Math.PI) / 180)];
const mid = (d) => ((DISTANCES[d].min + DISTANCES[d].max) / 2) * PX_PER_FT;

function annulus(r1, r2) {
  return `M${C - r2} ${C} a${r2} ${r2} 0 1 0 ${2 * r2} 0 a${r2} ${r2} 0 1 0 ${-2 * r2} 0 Z M${C - r1} ${C} a${r1} ${r1} 0 1 0 ${2 * r1} 0 a${r1} ${r1} 0 1 0 ${-2 * r1} 0 Z`;
}

/**
 * A marker tee with its set of balls: two birdie balls (white) and the par ball (red). The tee and each ball
 * are placed on their own (applyRings), so the set follows the curve of its ring and stays inside it.
 */
function markerSet(key, n) {
  const balls = ['#ffffff', '#ffffff', '#e03131'].map((c, i) => `<g data-ball="${i}" style="${tr(C, C)}">${ball(c, 3.2)}</g>`).join('');
  return `<g class="marker fade hidden" data-k="${key}">
    <line class="putt-line" x1="${C}" y1="${C}" x2="${C}" y2="${C}"/>
    ${balls}
    <g data-tee style="${tr(C, C)}"><g data-tone="y">${teeMarker('y')}</g><g data-tone="b">${teeMarker('b')}</g></g>
    <g class="num" style="${tr(C, C)}"><circle r="6.5" fill="#15211a" stroke="#fff" stroke-width="1.1"/><text y="3.2" text-anchor="middle">${n}</text></g>
  </g>`;
}

/**
 * A cream label with a line to a tee, like the labels in the How to play pictures. lines: one array per line
 * of [text, cls] parts (cls p1: Player 1 in black, p2: Player 2 in red).
 */
function callout({ x, r, y, lines: raw }, [tx, ty], names) {
  // Player 1 / Player 2, or the team names on the Duos page; the box grows to fit and right-side boxes keep their right edge.
  const lines = raw.map((parts) => parts.map(([t, cls]) => [cls ? names[cls] : t, cls]));
  const w = Math.ceil(Math.max(...lines.map((parts) => parts.reduce((n, [t]) => n + t.length, 0))) * 5.9 + 14);
  if (r !== undefined) x = r - w;
  const h = lines.length * 13 + 9;
  const bx = Math.min(Math.max(tx, x + 8), x + w - 8);
  const by = Math.min(Math.max(ty, y), y + h);
  const len = Math.hypot(tx - bx, ty - by);
  const k = len > 11 ? (len - 11) / len : 0; // stop just short of the tee
  const text = lines.map((parts, i) => `<tspan x="${x + 7}" y="${y + 16 + i * 13}">${parts.map(([t, cls]) => (cls ? `<tspan class="${cls}">${t}</tspan>` : t)).join('')}</tspan>`).join('');
  return `<line class="callout-line" x1="${bx}" y1="${by}" x2="${(bx + (tx - bx) * k).toFixed(1)}" y2="${(by + (ty - by) * k).toFixed(1)}"/>
    <circle class="callout-dot" cx="${(bx + (tx - bx) * k).toFixed(1)}" cy="${(by + (ty - by) * k).toFixed(1)}" r="1.8"/>
    <g class="callout"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7"/><text>${text}</text></g>`;
}
const P1 = ['', 'p1'];
const P2 = ['', 'p2'];

/** A distance name in its ring color: Short (blue), Medium (orange), Long (red). */
export const dn = (k, text = DISTANCES[k].name) => `<span class="d-${k}">${text}</span>`;

// Each marker: its ring (d), the angle around the hole (a, degrees, 0 = right, 90 = down), the tee's distance
// in feet (r, default the middle of the ring), the balls' distance (br, default r), which way the balls run
// (dir, 1 = clockwise) and the tee's color (tone: y yellow, b blue; default yellow for the first, blue for the second).
// A tee is about 15 px tall and wide at most, so its center sits at least 0.75 ft inside each edge of its ring.
const RING_PRESETS = {
  S: {
    label: dn('S'), show: ['S'], dims: 'S',
    markers: [{ d: 'S', a: -140, r: 3.75, br: 3.6, dir: -1 }, { d: 'S', a: 58, r: 4.25, br: 4.4 }],
    callouts: [
      { to: 0, x: 8, y: 12, lines: [[P1, [' chose to place']], [['their tee here (~3 ft)']], [['for the short round.']]] },
      { to: 1, r: 330, y: 262, lines: [[P2, [' chose to place']], [['their tee here (~5 ft)']], [['for the short round.']]] },
    ],
    text: `${dn('S')} putts: 3–5 ft from the hole. Put your marker anywhere in the shaded ring.<span class="fig-note">*Notice how the marker is placed at the appropriate distance for the corresponding round.</span>`,
  },
  M: {
    label: dn('M'), show: ['M'], dims: 'M',
    markers: [{ d: 'M', a: -150, r: 7.1, dir: -1 }, { d: 'M', a: 50, r: 8.1 }],
    callouts: [
      { to: 0, x: 10, y: 22, lines: [[P1, ['’s tee']]] },
      { to: 1, r: 330, y: 296, lines: [[P2, ['’s tee']]] },
    ],
    text: `${dn('M')} putts: 6–9 ft from the hole.`,
  },
  L: {
    label: dn('L'), show: ['L'], dims: 'L',
    markers: [{ d: 'L', a: -135, r: 11.8, dir: -1 }, { d: 'L', a: 40, r: 13.2 }],
    callouts: [
      { to: 0, x: 6, y: 6, lines: [[P1, ['’s tee']]] },
      { to: 1, r: 334, y: 312, lines: [[P2, ['’s tee']]] },
    ],
    text: `${dn('L')} putts: 10–15 ft from the hole.`,
  },
  round: {
    label: 'Remix round',
    show: ['S', 'M', 'L'],
    markers: [{ d: 'S', a: 125, tone: 'y' }, { d: 'M', a: 205, tone: 'y' }, { d: 'L', a: 320, tone: 'y' }],
    text: `A Remix round (coming soon): one marker in each ring. Everyone putts ${dn('S')}, then ${dn('M')}, then ${dn('L')}.`,
  },
  // Standard's rounds: two markers, all at one distance.
  // Clock spots: Short about 7:00 and 1:00, Medium 10:00 and 3:00, Long 9:00 and 5:00 (0° is 3:00, 90° is 6:00).
  xS: { label: `${dn('S')}<span class="tab-round">Round</span>`, show: ['S'], markers: [{ d: 'S', a: 130 }, { d: 'S', a: 310 }], text: `${dn('S')} round: 2 markers, 3–5 ft. Round 1.`, short: `2 markers, ${dn('S')}, 3–5 ft from the hole.` },
  xM: { label: `${dn('M')}<span class="tab-round">Round</span>`, show: ['M'], markers: [{ d: 'M', a: 210 }, { d: 'M', a: 0 }], text: `${dn('M')} round: 2 markers, 6–9 ft. Round 2.`, short: `2 markers, ${dn('M')}, 6–9 ft from the hole.` },
  xL: { label: `${dn('L')}<span class="tab-round">Round</span>`, show: ['L'], markers: [{ d: 'L', a: 180 }, { d: 'L', a: 60 }], text: `${dn('L')} round: 2 markers, 10–15 ft. Round 3.`, short: `2 markers, ${dn('L')}, 10–15 ft from the hole.` },
};

function ringsSvg(p) {
  const bands = Object.keys(DISTANCES)
    .map((d) => {
      const r1 = DISTANCES[d].min * PX_PER_FT;
      const r2 = DISTANCES[d].max * PX_PER_FT;
      return `<g class="band fade" data-k="band-${d}">
        <path d="${annulus(r1, r2)}" fill="${BAND[d]}" fill-opacity=".38" fill-rule="evenodd"/>
        <circle cx="${C}" cy="${C}" r="${r1}" fill="none" stroke="${BAND[d]}" stroke-width="2.2"/>
        <circle cx="${C}" cy="${C}" r="${r2}" fill="none" stroke="${BAND[d]}" stroke-width="2.2"/>
        <text class="band-name" x="${C}" y="${C - (r1 + r2) / 2 + 3.5}" text-anchor="middle">${DISTANCES[d].name.toUpperCase()}</text>
      </g>`;
    })
    .join('');
  const ghost = Object.values(DISTANCES)
    .flatMap((d) => [d.min, d.max])
    .map((ft) => `<circle cx="${C}" cy="${C}" r="${ft * PX_PER_FT}" class="ghost-ring"/>`)
    .join('');
  const dims = Object.keys(DISTANCES)
    .map((d) => {
      const { min, max } = DISTANCES[d];
      return `<g class="dims fade" data-k="dims-${d}">
        <line class="ruler" x1="${C}" y1="${C}" x2="${C + max * PX_PER_FT}" y2="${C}"/>
        <line class="tick" x1="${C + min * PX_PER_FT}" y1="${C - 5}" x2="${C + min * PX_PER_FT}" y2="${C + 5}"/>
        <line class="tick" x1="${C + max * PX_PER_FT}" y1="${C - 5}" x2="${C + max * PX_PER_FT}" y2="${C + 5}"/>
        ${pill(`${min} ft`, C + min * PX_PER_FT, C + 16)}
        ${pill(`${max} ft`, C + max * PX_PER_FT - (max === 15 ? 2 : 0), C - 16)}
      </g>`;
    })
    .join('');
  return `<svg viewBox="0 0 340 340" role="img" class="scene rings">
    ${defs(p)}
    <rect width="340" height="340" rx="16" fill="url(#${p}-mow)"/>
    ${ghost}
    ${bands}
    ${dims}
    ${Object.keys(DISTANCES).map((d) => `<text class="ghost-dist fade hidden" data-k="ghost-${d}" x="16" y="326">${DISTANCES[d].range}</text>`).join('')}
    ${hole(C, C, '', false, true).replace('url(#cup)', `url(#${p}-cup)`)}
    ${markerSet('mk-0', 1)}${markerSet('mk-1', 2)}${markerSet('mk-2', 3)}
    <g class="callouts" data-k="callouts"></g>
  </svg>`;
}

const ringState = {};
function applyRings(fig) {
  const preset = RING_PRESETS[ringState[fig.dataset.fig]];
  const svg = fig.querySelector('svg');
  const el = (k) => svg.querySelector(`[data-k="${k}"]`);
  for (const d of Object.keys(DISTANCES)) {
    show(el(`band-${d}`), preset.show.includes(d));
    show(el(`dims-${d}`), preset.dims === d);
    // Faint distance watermark for single-distance views (not Full round).
    show(el(`ghost-${d}`), preset.show.length === 1 && preset.show[0] === d);
  }
  const tees = [];
  [0, 1, 2].forEach((n) => {
    const m = el(`mk-${n}`);
    const spec = preset.markers[n];
    show(m, Boolean(spec));
    if (!spec) return;
    const { d, a, dir = 1, tone = n === 1 ? 'b' : 'y' } = spec;
    const r = spec.r ? spec.r * PX_PER_FT : mid(d);
    const br = spec.br ? spec.br * PX_PER_FT : r;
    const [x, y] = polar(a, r);
    tees.push([x, y]);
    place(m.querySelector('[data-tee]'), x, y);
    m.querySelectorAll('[data-tone]').forEach((t) => t.setAttribute('display', t.dataset.tone === tone ? 'inline' : 'none'));
    // The balls run along the ring from the tee: 9 px to the first, then 7.5 px apart.
    m.querySelectorAll('[data-ball]').forEach((b) => {
      const arc = 9 + 7.5 * Number(b.dataset.ball);
      place(b, ...polar(a + (dir * arc * 180) / (Math.PI * br), br));
    });
    // Numbers only when the colors can't tell the markers apart (three markers).
    const num = m.querySelector('.num');
    num.style.display = preset.markers.length > 2 ? '' : 'none';
    place(num, x - 10, y - 10);
    const line = m.querySelector('.putt-line');
    line.setAttribute('x2', x.toFixed(1));
    line.setAttribute('y2', y.toFixed(1));
  });
  const names = { p1: fig.dataset.p1 || 'Player 1', p2: fig.dataset.p2 || 'Player 2' };
  el('callouts').innerHTML = (preset.callouts || []).map((c) => callout(c, tees[c.to], names)).join('');
  fig.querySelectorAll('[data-fig-tab]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.figTab === ringState[fig.dataset.fig])));
  const text = fig.querySelector('.fig-text');
  if (text.dataset.preset !== ringState[fig.dataset.fig]) {
    text.dataset.preset = ringState[fig.dataset.fig];
    // Without tabs (the "Up next" picture) the shorter caption fits better.
    text.innerHTML = (!fig.querySelector('.fig-tabs') && preset.short) || preset.text;
    text.classList.remove('subtitle-in');
    text.getBoundingClientRect();
    text.classList.add('subtitle-in');
  }
}

function ringsFigure(id, title, keys, { tabs: withTabs = true, names = null } = {}) {
  if (!ringState[id] || !withTabs) ringState[id] = keys[0];
  const tabs = keys.map((k) => `<button class="fig-tab" data-fig-tab="${k}" aria-pressed="false">${RING_PRESETS[k].label}</button>`).join('');
  const who = names ? ` data-p1="${names[0]}" data-p2="${names[1]}"` : '';
  return `<figure class="fig rings-fig" data-fig="${id}" aria-label="${title}"${who}>
    ${withTabs ? `<div class="fig-tabs" role="group" aria-label="${title}">${tabs}</div>` : ''}
    <div class="fig-art">${ringsSvg(id)}</div>
    <figcaption><p class="fig-text" aria-live="polite"></p></figcaption>
  </figure>`;
}

// ---------- one set of balls (static) ----------
function setFigure() {
  const p = 'set';
  return `<figure class="fig" aria-label="One set: two birdie balls and a par ball">
    <div class="fig-art"><svg viewBox="0 0 340 130" role="img" class="scene">
      ${defs(p)}
      <rect width="340" height="130" rx="16" fill="url(#${p}-mow)"/>
      <line class="putt-line long" x1="124" y1="62" x2="292" y2="62"/>
      <g transform="translate(36 60)">${teeMarker('y', 1.6)}</g>
      <text class="lbl" x="36" y="88" text-anchor="middle">Marker</text>
      <g transform="translate(72 62)">${ball('#ffffff', 5.5)}</g>
      <g transform="translate(90 62)">${ball('#ffffff', 5.5)}</g>
      <g transform="translate(116 62)">${ball('#e03131', 5.5)}</g>
      <path d="M64 46 v-5 h34 v5" fill="none" stroke="#fff" stroke-width="1.4"/>
      <text class="lbl" x="81" y="34" text-anchor="middle">2 birdie balls</text>
      <path d="M108 78 v5 h16 v-5" fill="none" stroke="#fff" stroke-width="1.4"/>
      <text class="lbl" x="116" y="99" text-anchor="middle">1 par ball</text>
      <text class="lbl small" x="116" y="113" text-anchor="middle">looks different</text>
      <text class="lbl small" x="208" y="50" text-anchor="middle">birdie balls first, par ball last</text>
      ${hole(296, 62).replace('url(#cup)', `url(#${p}-cup)`)}
    </svg></div>
  </figure>`;
}

// ---------- Quick Play: Compass (static) ----------
const COMPASS_DIRS = [
  { name: 'N', deg: -90 },
  { name: 'E', deg: 0 },
  { name: 'S', deg: 90 },
  { name: 'W', deg: 180 },
];
/**
 * Four tees around one hole at the chosen distance. `active` highlights the tee being
 * putted from (with its 4 balls); null shows all four tees the same.
 */
export function compassFigure(dist, active = null, caption = null) {
  const p = `compass-${dist}`;
  const c = 120;
  const [r1, r2] = [58, 92]; // ring drawn the same size for every distance; the label gives the feet
  const mid = (r1 + r2) / 2;
  const ring = `<path d="M${c - r2} ${c} a${r2} ${r2} 0 1 0 ${2 * r2} 0 a${r2} ${r2} 0 1 0 ${-2 * r2} 0 Z M${c - r1} ${c} a${r1} ${r1} 0 1 0 ${2 * r1} 0 a${r1} ${r1} 0 1 0 ${-2 * r1} 0 Z" fill="${BAND[dist]}" fill-opacity=".38" fill-rule="evenodd" stroke="${BAND[dist]}" stroke-width="2"/>`;
  const tees = COMPASS_DIRS.map((t, i) => {
    const x = c + mid * Math.cos((t.deg * Math.PI) / 180);
    const y = c + mid * Math.sin((t.deg * Math.PI) / 180);
    const lx = c + (r2 + 13) * Math.cos((t.deg * Math.PI) / 180);
    const ly = c + (r2 + 13) * Math.sin((t.deg * Math.PI) / 180) + 4;
    const on = active === i;
    const balls = on ? [-6, 0, 6].map((dx) => `<g transform="translate(${dx} 11)">${ball('#ffffff', 2.6)}</g>`).join('') : '';
    return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">
        ${on ? '<circle r="12" fill="none" stroke="#ffe066" stroke-width="2.5"/>' : ''}
        <circle r="4.6" fill="#ffffff" stroke="#2b2b2b" stroke-width="1.2"/><circle r="1.6" fill="#c9ced0"/>
        ${balls}
      </g>
      <text class="compass-dir ${on ? 'on' : ''}" x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle">${t.name}</text>`;
  }).join('');
  const text = caption ?? `${dn(dist)}: tees ${DISTANCES[dist].range} from the hole, one at each compass point.`;
  return `<figure class="fig compass-fig" aria-label="Four tees around the hole">
    <div class="fig-art"><svg viewBox="0 0 240 240" role="img" class="scene">
      ${defs(p)}
      <rect width="240" height="240" rx="16" fill="url(#${p}-mow)"/>
      ${ring}
      <text class="ghost-dist" x="12" y="230" style="font-size:22px">${DISTANCES[dist].range}</text>
      ${tees}
      ${hole(c, c).replace('url(#cup)', `url(#${p}-cup)`)}
    </svg></div>
    <figcaption><p class="fig-text">${text}</p></figcaption>
  </figure>`;
}

// ---------- public API ----------
// ---------- What to bring: a par ball that looks different (static) ----------
/** Three small examples of a par ball that stands out: another color, a printed design, a Sharpie mark. */
export function parBallExamples(birdies = 2) {
  const xs = Array.from({ length: birdies }, (_, i) => 22 + i * 25);
  const last = xs[xs.length - 1];
  const mid = (xs[0] + last) / 2;
  const px = last + 40;
  const W = px + 27;
  const dimples = [[-4, -4], [3, -5], [-6, 2], [5, 3], [0, 6], [0, -1]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="0.9" fill="rgba(0,0,0,.09)"/>`).join('');
  const star = (cx, cy, r) => {
    const pts = Array.from({ length: 10 }, (_, i) => {
      const a = (Math.PI / 5) * i - Math.PI / 2;
      const rr = i % 2 ? r * 0.45 : r;
      return `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`;
    });
    return `<polygon points="${pts.join(' ')}" fill="#f59f00"/>`;
  };
  const MARK = {
    color: '',
    design: `<path d="M-10 3 C-5 -3 4 7 10 0" stroke="#1c7ed6" stroke-width="2.6" fill="none"/>${star(0, -4.5, 3.6)}`,
    sharpie: '<text x="0" y="1.5" text-anchor="middle" font-size="10" font-weight="900" font-family="Arial, sans-serif" fill="#111">P</text><path d="M-9 5.5 Q0 8 9 5.5" stroke="#111" stroke-width="1.8" fill="none" stroke-linecap="round"/>',
  };
  const one = (id, kind) => {
    const b = (x, fill, mark = '') => `<g transform="translate(${x} 17)"><circle r="10" fill="url(#${id}-${fill})" stroke="rgba(0,0,0,.4)" stroke-width=".8"/>${dimples}${mark ? `<g clip-path="url(#${id}-clip)">${mark}</g>` : ''}</g>`;
    return `<svg class="ball-ex-art" viewBox="0 0 ${W} 58" width="${W}" height="58" aria-hidden="true">
      <defs>
        <radialGradient id="${id}-w" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#cfd5d9"/></radialGradient>
        <radialGradient id="${id}-r" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ff8787"/><stop offset="1" stop-color="#c92a2a"/></radialGradient>
        <clipPath id="${id}-clip"><circle r="9.6"/></clipPath>
      </defs>
      ${xs.map((x) => b(x, 'w')).join('')}
      ${b(px, kind === 'color' ? 'r' : 'w', MARK[kind])}
      <path d="M${xs[0] - 9} 32 v4 H${last + 9} v-4 M${mid} 36 v3" stroke="currentColor" stroke-width="1.2" fill="none" opacity=".7"/>
      <text x="${mid}" y="52" text-anchor="middle" class="ball-ex-label">Birdie balls</text>
      <path d="M${px} 32 v6" stroke="currentColor" stroke-width="1.2" opacity=".7"/>
      <text x="${px}" y="52" text-anchor="middle" class="ball-ex-label par">Par ball</text>
    </svg>`;
  };
  const word = ['', 'One', 'Two', 'Three', 'Four'];
  const rows = [
    ['color', 'A different color', `${word[birdies]} white birdie balls and a red par ball.`],
    ['design', 'A different design', 'Same color, but the par ball has a logo or pattern on it.'],
    ['sharpie', 'A Sharpie mark', `${word[birdies + 1]} matching balls, with the par ball marked in Sharpie.`],
  ];
  return `<div class="ball-ex">${rows.map(([k, t, sub], i) => `<div class="ball-ex-row">${one(`bx${birdies}${i}`, k)}<span><b>${t}</b>${sub}</span></div>`).join('')}</div>`;
}

/** The opening-toss animation, also shown on the toss screen of a new game. */
// ----- Tie-breaker: the same toss, settling a tie for the lead -----
const tiebreakDef = (mode) => ({
  steps: [
    { text: 'Tied after the Eagle round? Sudden death, from the Eagle spot.' },
    { text: 'Same hole as the Eagle round.' },
    { text: mode === 'duos' ? 'Each tied team putts one ball, in the Eagle round order.' : 'Each tied player putts one ball, in the Eagle round order.' },
    { text: 'A make beats a miss; otherwise closest to the hole wins. Still tied? Go again.' },
  ],
  apply(i, ctx) {
    TOSS.apply(i, { ...ctx, cast: CASTS[mode] });
    show(ctx.el('first-label'), false); // no "putts first" in a tie-breaker
  },
});
const TIEBREAK = tiebreakDef('3p');
const TIEBREAKS = { 'tiebreak-h2h': tiebreakDef('h2h'), 'tiebreak-duos': tiebreakDef('duos') };

/** The tie-breaker animation, for How to play and the tie-breaker screen. mode: h2h, 3p or duos (who is in it). */
export function tiebreakFigure(mode = '3p') {
  const id = mode === '3p' ? 'tiebreak' : `tiebreak-${mode}`;
  const def = mode === '3p' ? TIEBREAK : TIEBREAKS[id];
  return sequenceFigure(id, 'Sudden death, step by step', tossSvg(id, CASTS[mode]), def.steps);
}

/** The opening tee flip, for How to play and the start of a new game. */
export function tossFigure() {
  return sequenceFigure('tee', 'Flip a tee, step by step', teeSvg(), TEE.steps);
}

/** The picture for the round coming up, shown under "Up next". */
export function nextRoundFigure(def, mode = '3p') {
  if (def.kind === 'eagle') return eagleFigure(mode);
  const key = def.kind === 'special' ? `x${def.sets[0]}` : 'round';
  return ringsFigure('next-round', 'Where the markers go this round', [key], { tabs: false });
}

/** The How to play figures. teams: the Duos page, where the labels say Black Team and Red Team. */
export function figures({ teams = false, mode = teams ? 'duos' : '3p' } = {}) {
  return {
    markers: ringsFigure('markers', 'Where the markers can go', ['S', 'M', 'L'], { names: teams ? ['Black Team', 'Red Team'] : null }),
    set: setFigure(),
    special: ringsFigure('special', 'The first three rounds', ['xS', 'xM', 'xL']),
    tiebreak: tiebreakFigure(mode),
    eagle: eagleFigure(mode),
  };
}

const SEQ_DEFS = { tee: TEE, toss: TOSS, eagle: EAGLE, ...EAGLES, tiebreak: TIEBREAK, ...TIEBREAKS };
const autoplayed = new Set();
let listening = false;

/** Wire up figures after the page renders. Safe to call after every render. */
export function mountIllustrations(root) {
  root.querySelectorAll('.fig.rings-fig').forEach(applyRings);
  const seqs = [];
  root.querySelectorAll('.fig.seq').forEach((fig) => {
    const seq = new Sequence(fig, SEQ_DEFS[fig.dataset.fig]);
    fig._seq = seq;
    seqs.push(seq);
  });
  if ('IntersectionObserver' in window && !reduced()) {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const id = e.target.dataset.fig;
          if (e.isIntersecting && !autoplayed.has(id)) {
            autoplayed.add(id);
            e.target._seq.play();
            io.unobserve(e.target);
          }
        }
      },
      { threshold: 0.6 },
    );
    seqs.forEach((s) => io.observe(s.fig));
  }
  if (!listening) {
    listening = true;
    document.addEventListener('click', (e) => {
      const tab = e.target.closest('[data-fig-tab]');
      if (tab) {
        const fig = tab.closest('.fig');
        ringState[fig.dataset.fig] = tab.dataset.figTab;
        applyRings(fig);
        return;
      }
      const act = e.target.closest('[data-fig-act]');
      if (!act) return;
      const seq = act.closest('.fig')._seq;
      if (!seq) return;
      const what = act.dataset.figAct;
      if (what === 'play') seq.play();
      else if (what === 'replay') seq.replayStep();
      else seq.step(what === 'next' ? 1 : -1);
    });
  }
}
