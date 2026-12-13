// Small flags for the Empires, drawn here (no image files, and the same on every phone: Windows doesn't
// show flag emoji). Simplified so they still read at icon size. Every flag uses a 30 × 20 frame.
// flagImg('US') gives a tiny <img> for the page; flagImage('US') an image to draw on the globe.

const star = (cx, cy, r, fill, extra = '') => {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.42 : r;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(2)},${(cy + rr * Math.sin(a)).toFixed(2)}`);
  }
  return `<polygon points="${pts.join(' ')}" fill="${fill}"${extra}/>`;
};
const bands = (dir, colors) => colors
  .map((c, i) => (dir === 'v'
    ? `<rect x="${(30 / colors.length) * i}" width="${30 / colors.length + 0.05}" height="20" fill="${c}"/>`
    : `<rect y="${(20 / colors.length) * i}" width="30" height="${20 / colors.length + 0.05}" fill="${c}"/>`))
  .join('');
// The Union Jack, filling a 30 × 20 frame (scaled down for Australia's and New Zealand's corners).
const UNION = '<rect width="30" height="20" fill="#012169"/>'
  + '<path d="M0,0 L30,20 M30,0 L0,20" stroke="#fff" stroke-width="4"/>'
  + '<path d="M0,0 L30,20 M30,0 L0,20" stroke="#C8102E" stroke-width="1.4"/>'
  + '<path d="M15,0 V20 M0,10 H30" stroke="#fff" stroke-width="6"/>'
  + '<path d="M15,0 V20 M0,10 H30" stroke="#C8102E" stroke-width="3.4"/>';

function usFlag() {
  let s = '<rect width="30" height="20" fill="#fff"/>';
  for (let i = 0; i < 13; i += 2) s += `<rect y="${((20 / 13) * i).toFixed(3)}" width="30" height="${(20 / 13).toFixed(3)}" fill="#B22234"/>`;
  s += `<rect width="12" height="${((20 / 13) * 7).toFixed(3)}" fill="#3C3B6E"/>`;
  for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) s += `<circle cx="${1.2 + c * 1.95}" cy="${1.25 + r * 2.2}" r="0.42" fill="#fff"/>`;
  return s;
}
const MAPLE = 'M15 4.2l1 1.9 1.3-.6-.6 3 1.9-1.9.5 1 1.9-.4-.6 1.9.9.4-2.9 2.4.4 1.1-2.7-.4.1 2.9h-.8l.1-2.9-2.7.4.4-1.1-2.9-2.4.9-.4-.6-1.9 1.9.4.5-1 1.9 1.9-.6-3 1.3.6z';
function koreaFlag() {
  const bars = (x, y, deg) => `<g transform="translate(${x} ${y}) rotate(${deg})">${[-1.3, 0, 1.3].map((dy) => `<rect x="-2.4" y="${dy - 0.35}" width="4.8" height="0.7" fill="#111"/>`).join('')}</g>`;
  return '<rect width="30" height="20" fill="#fff"/>'
    + '<circle cx="15" cy="10" r="4.6" fill="#0047A0"/>'
    + '<path d="M10.4,10 a4.6,4.6 0 0 1 9.2,0 a2.3,2.3 0 0 1 -4.6,0 a2.3,2.3 0 0 0 -4.6,0 z" fill="#CD2E3A"/>'
    + bars(6.2, 4.6, -56) + bars(23.8, 15.4, -56) + bars(23.8, 4.6, 56) + bars(6.2, 15.4, 56);
}

const DRAW = {
  US: usFlag(),
  GB: UNION,
  IE: bands('v', ['#169B62', '#fff', '#FF883E']),
  CA: '<rect width="30" height="20" fill="#fff"/><rect width="7.5" height="20" fill="#D52B1E"/><rect x="22.5" width="7.5" height="20" fill="#D52B1E"/>'
    + `<path d="${MAPLE}" fill="#D52B1E"/>`,
  AU: `<rect width="30" height="20" fill="#012169"/><g transform="scale(.5)">${UNION}</g>${star(7.5, 15, 2.4, '#fff')}`
    + [[22.5, 16.8, 1.1], [18.6, 9.2, 1], [22.5, 3.6, 1], [26.4, 8, 1], [24.6, 11.6, 0.6]].map(([x, y, r]) => star(x, y, r, '#fff')).join(''),
  NZ: `<rect width="30" height="20" fill="#012169"/><g transform="scale(.5)">${UNION}</g>`
    + [[22.5, 16.4, 1.3], [19.2, 9.4, 1.1], [22.5, 4, 1.1], [25.8, 8.4, 1.2]].map(([x, y, r]) => star(x, y, r, '#C8102E', ' stroke="#fff" stroke-width=".45"')).join(''),
  JP: '<rect width="30" height="20" fill="#fff"/><circle cx="15" cy="10" r="6" fill="#BC002D"/>',
  DE: bands('h', ['#000', '#DD0000', '#FFCE00']),
  SE: '<rect width="30" height="20" fill="#006AA7"/><rect x="9.4" width="3.8" height="20" fill="#FECC02"/><rect y="8.1" width="30" height="3.8" fill="#FECC02"/>',
  CN: `<rect width="30" height="20" fill="#EE1C25"/>${star(5, 5, 3, '#FFFF00')}`
    + [[10, 2, 1], [12, 4, 1], [12, 7, 1], [10, 9, 1]].map(([x, y, r]) => star(x, y, r, '#FFFF00')).join(''),
  FR: bands('v', ['#0055A4', '#fff', '#EF4135']),
  NL: bands('h', ['#AE1C28', '#fff', '#21468B']),
  ES: '<rect width="30" height="20" fill="#AA151B"/><rect y="5" width="30" height="10" fill="#F1BF00"/>',
  KR: koreaFlag(),
  // the second wave
  ZA: '<rect width="30" height="10" fill="#E03C31"/><rect y="10" width="30" height="10" fill="#001489"/>'
    + '<path d="M0,0 L12,10 L0,20 M12,10 H30" fill="none" stroke="#fff" stroke-width="6.6"/>'
    + '<path d="M0,0 L12,10 L0,20 M12,10 H30" fill="none" stroke="#007749" stroke-width="4"/>'
    + '<path d="M0,2.4 L9.1,10 L0,17.6 Z" fill="#FFB81C"/><path d="M0,4 L7.2,10 L0,16 Z" fill="#000"/>',
  MX: `${bands('v', ['#006847', '#fff', '#CE1126'])}<ellipse cx="15" cy="10" rx="2.6" ry="2.4" fill="#8C5A2B"/><path d="M12.3,11.6 Q15,14.6 17.7,11.6" fill="none" stroke="#2E7D32" stroke-width=".8"/>`,
  AR: `${bands('h', ['#74ACDF', '#fff', '#74ACDF'])}<circle cx="15" cy="10" r="2.2" fill="#F6B40E" stroke="#85340A" stroke-width=".3"/>`,
  IN: `${bands('h', ['#FF9933', '#fff', '#138808'])}<circle cx="15" cy="10" r="2.6" fill="none" stroke="#000080" stroke-width=".55"/>`
    + `<path d="${Array.from({ length: 12 }, (_, i) => { const a = (i * Math.PI) / 12; return `M${(15 - 2.6 * Math.cos(a)).toFixed(2)},${(10 - 2.6 * Math.sin(a)).toFixed(2)}L${(15 + 2.6 * Math.cos(a)).toFixed(2)},${(10 + 2.6 * Math.sin(a)).toFixed(2)}`; }).join('')}" stroke="#000080" stroke-width=".25"/>`,
  TH: '<rect width="30" height="20" fill="#A51931"/><rect y="3.33" width="30" height="13.34" fill="#F4F5F8"/><rect y="6.67" width="30" height="6.67" fill="#2D2A4A"/>',
  AE: `${bands('h', ['#00732F', '#fff', '#000'])}<rect width="7.5" height="20" fill="#FF0000"/>`,
  IT: bands('v', ['#009246', '#fff', '#CE2B37']),
  DK: '<rect width="30" height="20" fill="#C8102E"/><rect x="9.4" width="3.6" height="20" fill="#fff"/><rect y="8.2" width="30" height="3.6" fill="#fff"/>',
  NO: '<rect width="30" height="20" fill="#BA0C2F"/><rect x="8.2" width="5.5" height="20" fill="#fff"/><rect y="7.5" width="30" height="5" fill="#fff"/>'
    + '<rect x="9.7" width="2.5" height="20" fill="#00205B"/><rect y="8.75" width="30" height="2.5" fill="#00205B"/>',
};

export const flagSvg = (code) => (DRAW[code]
  ? `<svg xmlns="http://www.w3.org/2000/svg" width="30" height="20" viewBox="0 0 30 20" preserveAspectRatio="none">${DRAW[code]}</svg>`
  : '');
const uri = (code) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(flagSvg(code))}`;

/** A tiny flag to put before an Empire's name. */
export function flagImg(code, h = 12) {
  if (!DRAW[code]) return '';
  return `<img class="flag" src="${uri(code)}" width="${Math.round(h * 1.5)}" height="${h}" alt="" draggable="false">`;
}

const images = {};
/** The flag as an image for the globe's canvas (loads on first use; draws once it's ready). */
export function flagImage(code) {
  if (!DRAW[code]) return null;
  if (!images[code]) {
    const im = new Image();
    im.src = uri(code);
    images[code] = im;
  }
  return images[code].complete && images[code].naturalWidth ? images[code] : null;
}

// ---------- CountryFlagBar: an Empire's flag as a long nameplate bar ----------
// A flag can't simply be stretched to a long bar: leaves, stars and crests would squash. Each flag says how it
// grows (in its own 30 × 20 frame):
//   (none)            stretch: bands and crosses that run the whole way just get longer
//   fly: x            the hoist (0..x) stays true to shape; the plain fly past x is lengthened
//   center: color     the whole flag sits true to shape in the middle; its field color fills both ends
//   em: [...]         the field is lengthened, then each emblem is put back true to shape on top:
//                     { box: [x0, y0, x1, y1], fill: field color under it, at: 'hoist' | fraction along the bar,
//                       pad: how far past the box to paint over (default 0.9; 0 where the box sits inside a band) }
const BAR = {
  US: { fly: 12 },
  CA: { em: [{ box: [10, 3.8, 21.6, 16.2], fill: '#fff', at: 0.5 }] },
  AU: { em: [{ box: [0, 0, 15, 10], fill: '#012169', at: 'hoist' }, { box: [4.8, 12.3, 10.2, 17.7], fill: '#012169', at: 'hoist' },
    { box: [17.4, 2.4, 27.6, 18.1], fill: '#012169', at: 0.55 }] },
  NZ: { em: [{ box: [0, 0, 15, 10], fill: '#012169', at: 'hoist' }, { box: [17.5, 2.6, 27.3, 18], fill: '#012169', at: 0.55 }] },
  JP: { center: '#fff' },
  KR: { center: '#fff' },
  SE: { fly: 14 },
  DK: { fly: 14 },
  NO: { fly: 15 },
  CN: { fly: 13.4 },
  ZA: { fly: 16 },
  MX: { em: [{ box: [12, 7.2, 18, 13.8], fill: '#fff', at: 0.5 }] },
  AR: { em: [{ box: [12.4, 7.4, 17.6, 12.6], fill: '#fff', at: 0.5, pad: 0 }] },
  IN: { em: [{ box: [12, 6.9, 18, 13.1], fill: '#fff', at: 0.5, pad: 0 }] },
  AE: { fly: 7.5 },
};
// Kings and Queens without Banners (the Open Lands League): no flag, just green land under a blue sky with a
// small white globe at the hoist.
const OPEN_ART = '<rect width="168" height="10" fill="#2f6f9e"/><rect y="10" width="168" height="10" fill="#2f7a4a"/>'
  + '<g fill="none" stroke="#fff" stroke-width=".9" opacity=".9"><circle cx="15" cy="10" r="6.2"/><ellipse cx="15" cy="10" rx="2.6" ry="6.2"/>'
  + '<path d="M8.8 10h12.4M9.8 6.8h10.4M9.8 13.2h10.4"/></g>';
// Bars are drawn 20 tall and BAR_W long; the CSS keeps the same shape (aspect-ratio) on every screen.
export const BAR_W = 168;
const sub = (x, y, w, h, vb, draw, keep = true) => `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${vb}"`
  + `${keep ? '' : ' preserveAspectRatio="none"'} overflow="hidden">${draw}</svg>`;

/** Just the flag, filling a BAR_W × 20 bar (no frame, no number). */
export function flagBarArt(code) {
  if (code === 'OL') return OPEN_ART;
  const draw = DRAW[code];
  if (!draw) return '';
  const W = BAR_W;
  const how = BAR[code] || {};
  if (how.fly != null) {
    const x = how.fly;
    // The lengthened fly goes first, tucked a hair under the hoist so no seam shows where they meet.
    return sub(x - 0.6, 0, W - x + 0.6, 20, `${x} 0 ${30 - x} 20`, draw, false) + sub(0, 0, x, 20, `0 0 ${x} 20`, draw);
  }
  if (how.center) return `<rect width="${W}" height="20" fill="${how.center}"/>` + sub((W - 30) / 2, 0, 30, 20, '0 0 30 20', draw);
  let out = sub(0, 0, W, 20, '0 0 30 20', draw, false);
  for (const e of how.em || []) {
    const [x0, y0, x1, y1] = e.box;
    const k = W / 30; // how much the field was lengthened
    // Paint over the stretched emblem, a little past its box: strokes (the Union Jack's) spill over the edge.
    const p = e.pad ?? 0.9;
    const cx0 = Math.max(0, x0 - p), cy0 = Math.max(0, y0 - p), cx1 = Math.min(30, x1 + p), cy1 = Math.min(20, y1 + p);
    out += `<rect x="${cx0 * k}" y="${cy0}" width="${(cx1 - cx0) * k}" height="${cy1 - cy0}" fill="${e.fill}"/>`;
    const w = x1 - x0;
    const at = e.at === 'hoist' ? x0 : e.at * W - w / 2;
    out += sub(at, y0, w, y1 - y0, `${x0} ${y0} ${w} ${y1 - y0}`, draw);
  }
  return out;
}

/**
 * CountryFlagBar: the Empire's flag as a painted nameplate, brass rivets at the ends and its rating in white
 * serif numerals toward the right. name is for screen readers (the bar itself carries no words).
 */
export function flagBar(code, rating, name = '') {
  const W = BAR_W;
  const art = flagBarArt(code);
  const label = `${name ? `${name} flag` : 'Flag'}${rating != null ? `, rating ${rating}` : ''}`;
  const rivet = (x) => `<circle cx="${x}" cy="10" r="1.25" fill="#c9a24a" stroke="#4a3210" stroke-width=".35"/><circle cx="${x - 0.35}" cy="9.6" r=".4" fill="#f3dd9a"/>`;
  const num = rating == null ? ''
    : `<text class="fb-o" x="${W - 6.5}" y="14.4">${rating}</text><text class="fb-f" x="${W - 6.5}" y="14.4">${rating}</text>`;
  return `<svg class="flag-bar" viewBox="0 0 ${W} 20" role="img" aria-label="${label}">`
    + `<defs><linearGradient id="fb-sheen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/>`
    + `<stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient></defs>`
    + `${art || `<rect width="${W}" height="20" fill="#3a3a3a"/>`}`
    + `<rect width="${W}" height="20" fill="url(#fb-sheen)"/>${rivet(2.6)}${rivet(W - 2.6)}${num}</svg>`;
}
