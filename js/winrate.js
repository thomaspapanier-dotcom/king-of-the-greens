// Win % golf balls (with the player's House suit on them): a little flex next to the gamertag, colored by LIFETIME ranked
// win % (every season added together), so unlike the rank badge it never resets.
// Only ranked results count; overall win % is shown as a number but earns no color.
// A color needs a real sample: 25 finished ranked matches (career, every season together). Until then the ball
// stays the plain Unrated ball, whatever the win %. Win %, wins and losses still count from the first match.
export const MIN_RANKED_GAMES = 25;

// Lowest win % for each color, after the "win rate badges" ladder in Warcraft Rumble.
export const LEVELS = [
  { key: 'unrated', name: 'Unrated', min: null, color: '#b8bec4', light: '#ffffff', dark: '#6b7177' },
  { key: 'blue', name: 'Blue', min: 48, color: '#1e88e5', light: '#9fd0ff', dark: '#0b4a8a' },
  { key: 'teal', name: 'Teal', min: 50, color: '#16b3a5', light: '#a4f3ea', dark: '#08635b' },
  { key: 'green', name: 'Green', min: 52, color: '#2fbf4a', light: '#b6f5c1', dark: '#126b24' },
  { key: 'lime', name: 'Lime', min: 54, color: '#a3c81a', light: '#e8f9a4', dark: '#566d05' },
  { key: 'yellow', name: 'Yellow', min: 56, color: '#f0cc1c', light: '#fff6b0', dark: '#8a7000' },
  { key: 'amber', name: 'Amber', min: 58, color: '#eaa21a', light: '#ffe2a3', dark: '#8a5600' },
  { key: 'orange', name: 'Orange', min: 60, color: '#f2641c', light: '#ffc3a1', dark: '#8a2f00' },
  { key: 'red', name: 'Red', min: 62, color: '#e3262b', light: '#ffb0b2', dark: '#7d0a0d' },
  { key: 'magenta', name: 'Magenta', min: 65, color: '#e01e87', light: '#ffb0dc', dark: '#78004a' },
];

export const winPct = (wins, games) => (games ? (wins / games) * 100 : null);
/** Has the player played enough ranked matches for the ball to take a color? */
export const qualified = (games) => games >= MIN_RANKED_GAMES;
/** "18/25 Ranked Matches — 7 remaining to qualify." (null once qualified). */
export const qualifyText = (games) => (qualified(games) ? null
  : `${games}/${MIN_RANKED_GAMES} Ranked Matches — ${MIN_RANKED_GAMES - games} remaining to qualify.`);

/** The ball a player has earned from their lifetime ranked record. */
export function levelFor(wins, games) {
  const pct = winPct(wins, games);
  if (games < MIN_RANKED_GAMES || pct === null) return LEVELS[0];
  let level = LEVELS[0];
  for (const l of LEVELS) if (l.min !== null && pct >= l.min) level = l;
  return level;
}

// Dimples laid out once on a hex grid inside the ball.
const DIMPLES = (() => {
  const pts = [];
  for (let row = -4; row <= 4; row++) {
    for (let col = -4; col <= 4; col++) {
      const x = 20 + col * 3.4 + (row % 2 ? 1.7 : 0);
      const y = 19 + row * 2.95;
      const d = Math.hypot(x - 20, y - 19);
      if (d < 12.6) pts.push([x, y, 1 - d / 15]); // smaller and fainter toward the edge (it's a sphere)
    }
  }
  return pts;
})();

// The House suit sits on the ball as a little enamel pin: red hearts and diamonds, black spades and clubs.
const PIP = {
  hearts: 'M12 21C5 15 2 11 2 7.5A4.5 4.5 0 0 1 12 6A4.5 4.5 0 0 1 22 7.5C22 11 19 15 12 21Z',
  diamonds: 'M12 1.5L20.5 12L12 22.5L3.5 12Z',
  spades: 'M12 2C8 7 3 10 3 14A4 4 0 0 0 10.6 16L9 21.5H15L13.4 16A4 4 0 0 0 21 14C21 10 16 7 12 2Z',
  clubs: 'M12 3A4 4 0 0 1 15.6 8.8A4 4 0 1 1 13.4 15.5L15 21.5H9L10.6 15.5A4 4 0 1 1 8.4 8.8A4 4 0 0 1 12 3Z',
};
// Enamel shades for the suit: [top, middle, bottom].
const ENAMEL = { red: ['#ff6a6f', '#d8141d', '#6e0007'], black: ['#6b6b78', '#1c1c22', '#000000'] };
export const SUITS = ['spades', 'hearts', 'clubs', 'diamonds'];
const inkOf = (suit) => (suit === 'hearts' || suit === 'diamonds' ? 'red' : 'black');

/** Your House on this phone ('' until you choose one). */
export function mySuit() {
  try {
    return localStorage.getItem('kog.house') || '';
  } catch {
    return '';
  }
}
/** A steady example suit for a sample player, picked from their name. */
export function sampleSuit(name) {
  let h = 11;
  for (const c of String(name)) h = (h * 31 + c.charCodeAt(0)) % 100003;
  return SUITS[h % 4];
}

/** SVG of a glossy pearl golf ball in the earned color, with the player's House suit on it.
 *  `size` in px (or an em string). Leave `suit` empty for a plain ball. */
export function winBall(level, size = '0.85em', title = '', suit = '') {
  const pip = PIP[suit] ? suit : '';
  const id = `wb-${level.key}${pip ? `-${pip}` : ''}`;
  const dimples = DIMPLES.map(([x, y, k]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(1.25 * (0.55 + k * 0.45)).toFixed(2)}" fill="${level.dark}" fill-opacity="${(0.16 + k * 0.15).toFixed(2)}"/>`).join('');
  const what = level.min === null ? 'unrated' : `${level.min}%+ ranked wins`;
  const label = title || `Win % ball: ${what}${pip ? `, House of ${pip[0].toUpperCase()}${pip.slice(1)}` : ''}`;
  let inlay = '';
  if (pip) {
    const [top, mid, bot] = ENAMEL[inkOf(pip)];
    const at = 'translate(20.3 19.6) scale(.6) translate(-12 -12)';
    inlay = `<path d="${PIP[pip]}" transform="translate(20.9 20.6) scale(.6) translate(-12 -12)" fill="#000" opacity=".35"/>
    <path d="${PIP[pip]}" transform="${at}" fill="url(#${id}e)" stroke="#fff6ea" stroke-width="2.3" paint-order="stroke" stroke-linejoin="round"/>
    <path d="${PIP[pip]}" transform="${at}" fill="none" stroke="#ffffff55" stroke-width=".7" stroke-linejoin="round"/>
    <g clip-path="url(#${id}k)"><rect x="10" y="10" width="21" height="11" fill="url(#${id}g)"/></g>`;
    inlay = `<defs>
      <linearGradient id="${id}e" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset=".45" stop-color="${mid}"/><stop offset="1" stop-color="${bot}"/></linearGradient>
      <linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".5" stop-color="#fff" stop-opacity=".08"/><stop offset=".51" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <clipPath id="${id}k"><path d="${PIP[pip]}" transform="${at}"/></clipPath>
    </defs>${inlay}`;
  }
  return `<svg class="win-ball" width="${size}" height="${size}" viewBox="0 0 40 40" role="img" aria-label="${label}">
    <defs>
      <radialGradient id="${id}" cx=".36" cy=".3" r=".82"><stop offset="0" stop-color="${level.light}"/><stop offset=".38" stop-color="${level.color}"/><stop offset=".85" stop-color="${level.dark}"/><stop offset="1" stop-color="#000"/></radialGradient>
      <linearGradient id="${id}p" x1="0" y1="1" x2="1" y2="0"><stop offset=".25" stop-color="#ff9ee0" stop-opacity="0"/><stop offset=".42" stop-color="#ffb3ea" stop-opacity=".28"/><stop offset=".52" stop-color="#9ee8ff" stop-opacity=".3"/><stop offset=".62" stop-color="#fff2a8" stop-opacity=".22"/><stop offset=".75" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <radialGradient id="${id}s" cx=".3" cy=".22" r=".35"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".6" stop-color="#fff" stop-opacity=".25"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <clipPath id="${id}c"><circle cx="20" cy="19" r="14.2"/></clipPath>
    </defs>
    <ellipse cx="21" cy="36.5" rx="10.5" ry="2.2" fill="#000" opacity=".25"/>
    <circle cx="20" cy="19" r="15" fill="url(#${id})" stroke="#141414" stroke-width="1.4"/>
    <g clip-path="url(#${id}c)">${dimples}
      <ellipse cx="22" cy="22" rx="15" ry="10" transform="rotate(-35 22 22)" fill="url(#${id}p)"/>
      <path d="M8 27C13 32.5 25 33.5 31.5 25" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1.6" stroke-linecap="round"/>
    </g>
    ${inlay}
    <ellipse cx="14.6" cy="11.2" rx="6.4" ry="4" transform="rotate(-28 14.6 11.2)" fill="url(#${id}s)"/>
    <path d="M10.2 13 C12.2 8.6 16.4 6.2 21 6.2" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".9"/>
    <circle cx="27.6" cy="9.6" r="1" fill="#fff" opacity=".85"/>
  </svg>`;
}

/** Your own ball: your House suit on it. */
export const myBall = (level, size, title = '') => winBall(level, size, title, mySuit());

// Some screens call it winCrown (win % was briefly shown as a crown); it is the golf ball again.
export const winCrown = winBall;
