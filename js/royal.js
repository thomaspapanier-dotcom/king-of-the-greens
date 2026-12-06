// Royal Court: the scorecard's score numerals and the Team Total plaque, drawn as inline SVG text so they
// are sharp at any size and never need an image per number. Colors and the typeface are design tokens in
// css/styles.css (--royal-…). Presentation only: callers pass the plain number from the scoring code.

const MINUS = '−';

/** How a score reads out loud: "Even", "minus 3", "plus 12". */
export function scoreLabel(n) {
  if (n === 0) return 'Even';
  return `${n < 0 ? 'minus' : 'plus'} ${Math.abs(n)}`;
}

/** The text shown: E, −3, +12. */
export function scoreText(n) {
  if (n === 0) return 'E';
  return (n < 0 ? MINUS : '+') + Math.abs(n);
}

/** 'neg' under par (green), 'pos' over par (crimson), 'even' at par. Decided by the number alone. */
export const scoreTone = (n) => (n < 0 ? 'neg' : n > 0 ? 'pos' : 'even');

// The numerals are set at 100 units; each character takes about 58 of them (tabular figures), plus room for
// the ivory outline. Text is centered, so a slightly generous width only adds a little air at the sides.
const ADVANCE = 58;
const PAD = 12;

/**
 * RoyalScore: one golf score in Royal Court numerals. size is 'cell' (marker scores), 'total' (row and
 * round totals) or 'team' (the Team Total plaque); CSS sets the height for each. Empty for an unplayed score.
 */
export function royalScore(n, { size = 'cell' } = {}) {
  if (n == null || !Number.isFinite(n)) return '';
  const text = scoreText(n);
  const w = text.length * ADVANCE + PAD * 2;
  const x = w / 2;
  // Two layers: the ivory outline underneath, the colored numeral on top (works in every browser,
  // unlike paint-order on HTML text).
  return `<svg class="rs rs-${scoreTone(n)} rs-${size}" viewBox="0 4 ${w} 82" role="img" aria-label="${scoreLabel(n)}">`
    + `<text class="rs-o" x="${x}" y="78" aria-hidden="true">${text}</text>`
    + `<text class="rs-f" x="${x}" y="78" aria-hidden="true">${text}</text></svg>`;
}

const CROWN = '<svg class="rtt-crown" viewBox="80 5 50 38" aria-hidden="true">'
  + '<path d="M88 34L82 12L96 22L105 7L114 22L128 12L122 34Z"/><rect x="88" y="37" width="34" height="4" rx="1"/></svg>';
const SPADE = '<svg class="rtt-suit" viewBox="0 0 20 20" aria-hidden="true">'
  + '<path d="M10 1.5C7 5.8 2.5 8.2 2.5 11.8a3.9 3.9 0 0 0 6.6 2.8L8 18.5h4l-1.1-3.9a3.9 3.9 0 0 0 6.6-2.8C17.5 8.2 13 5.8 10 1.5Z"/></svg>';
const DIAMOND = '<svg class="rtt-suit" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.5L16.5 10L10 18.5L3.5 10Z"/></svg>';

/**
 * RoyalTeamTotal: the ivory plaque with a gold crown, TEAM TOTAL, the score in Royal Court numerals and a
 * small gold spade and diamond either side. n is the team's total from the scoring code (null before any
 * score is in).
 */
export function royalTeamTotal(n) {
  const has = n != null && Number.isFinite(n);
  const tone = has ? scoreTone(n) : 'none';
  return `<span class="rtt rtt-${tone}" role="group" aria-label="Team total: ${has ? scoreLabel(n) : 'no score yet'}">`
    + `${CROWN}<small aria-hidden="true">Team Total</small>`
    + `<span class="rtt-row" aria-hidden="true">${SPADE}${has ? royalScore(n, { size: 'team' }) : '<span class="rtt-dash">–</span>'}${DIAMOND}</span>`
    + '</span>';
}
