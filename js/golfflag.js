// The KOG hole flag: an ivory flag with a red border and the four suits as interlocking outlines, or the
// reverse (black flag, white spade and club, red heart and diamond). Used for every golf flag the app draws,
// alternating between the two. NOT the logo's flag: the King of the Greens logo keeps its own red flag.

const RED = '#c8102e';
const SUITS = [
  // Interlocking outlines, each about 12 units tall, centered on 0,0.
  ['blk', 'M0 -6.2C-2.6 -2.6 -6 -0.6 -6 2.4A2.8 2.8 0 0 0 -1 3.9L-2.3 6.6H2.3L1 3.9A2.8 2.8 0 0 0 6 2.4C6 -0.6 2.6 -2.6 0 -6.2Z'],
  ['red', 'M0 6.2C-3.9 2.9 -6.4 0.6 -6.4 -2.2A3.3 3.3 0 0 1 0 -3.8A3.3 3.3 0 0 1 6.4 -2.2C6.4 0.6 3.9 2.9 0 6.2Z'],
  ['blk', 'M-1 2.4A2.9 2.9 0 1 1 -1.5 -1.6A2.9 2.9 0 1 1 1.5 -1.6A2.9 2.9 0 1 1 1 2.4L2.3 6.6H-2.3Z'],
  ['red', 'M0 -6.6L5 0L0 6.6L-5 0Z'],
];

/** The flag on its pole in a 64x64 box: pole on the left, cup at the bottom. */
function flagArt(dark) {
  const cloth = dark ? '#151515' : '#f4ead3';
  const blk = dark ? '#f6f1e4' : '#151515';
  const suits = SUITS.map(([tone, d], i) => `<path d="${d}" transform="translate(${23.6 + i * 8.4} 23)" stroke="${tone === 'red' ? RED : blk}"/>`).join('');
  return `<ellipse cx="10.5" cy="58.5" rx="7" ry="2.2" fill="rgba(0,0,0,.45)"/>`
    + `<rect x="9" y="7" width="3" height="51.5" rx="1.2" fill="#f4f1ea" stroke="#8d8270" stroke-width=".6"/>`
    + `<rect x="8.2" y="11" width="4.6" height="2.2" rx=".6" fill="#c99a2e"/><rect x="8.2" y="33.4" width="4.6" height="2.2" rx=".6" fill="#c99a2e"/>`
    + `<circle cx="10.5" cy="5.6" r="3.3" fill="#d6aa3e" stroke="#8a6414" stroke-width=".6"/><circle cx="9.4" cy="4.6" r="1" fill="#fff3c4"/>`
    + `<path d="M12.4 9.5C24 6.5 36 12.5 48 9.5C53 8.3 57 8.3 61 9.5V36C57 34.8 53 34.8 48 36C36 39 24 33 12.4 36Z" fill="${cloth}" stroke="${RED}" stroke-width="2.2" stroke-linejoin="round"/>`
    + `<g fill="none" stroke-width="1.7" stroke-linejoin="round">${suits}</g>`;
}

/**
 * The suit flag as an icon (an <svg> sized by CSS, e.g. class "ico"). dark: the black version.
 * label: read out by screen readers; omit for a decorative icon.
 */
export function golfFlag({ dark = false, cls = 'ico', label = '' } = {}) {
  const a11y = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"';
  return `<svg class="${cls} golf-flag${dark ? ' dark' : ''}" viewBox="0 0 64 64" ${a11y}>${flagArt(dark)}</svg>`;
}

/**
 * The suit flag inside another SVG drawing: its pole's foot-to-top runs from (x, top) to (x, bottom) in
 * that drawing's units. Returns a nested <svg> to drop straight into the parent's markup.
 */
export function golfFlagIn({ dark = false, x, top, bottom }) {
  const s = (bottom - top) / (58.5 - 5.6 + 3.3); // the pole's full height, ball included
  const left = x - 10.5 * s;
  const y = top - (5.6 - 3.3) * s;
  return `<svg x="${left.toFixed(2)}" y="${y.toFixed(2)}" width="${(64 * s).toFixed(2)}" height="${(64 * s).toFixed(2)}" viewBox="0 0 64 64" overflow="visible">${flagArt(dark)}</svg>`;
}
