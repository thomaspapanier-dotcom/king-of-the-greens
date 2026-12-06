// The menu's full board: press and hold the Leaderboards box and the board in its picture grows to nearly full
// screen. Scroll it; swipe left or right (or tap the names at the top) to switch between Empires, Realms and
// Kingdoms. Players aren't here: for them, open the Leaderboards proper (the button at the bottom, or a plain tap
// on the menu box).
import { worldBoards } from './leaderboards.js';
import { flagBar, flagImg } from './flags.js';

const HOLD_MS = 450;
const TABS = [['empires', 'Empires'], ['realms', 'Realms'], ['kingdoms', 'Kingdoms']];
const SUIT = { spades: ['♠', 'blk'], hearts: ['♥', 'red'], diamonds: ['♦', 'red'], clubs: ['♣', 'blk'] };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const CROWN = '<svg viewBox="80 5 50 38" aria-hidden="true"><path d="M88 34L82 12L96 22L105 7L114 22L128 12L122 34Z"/><rect x="88" y="37" width="34" height="4" rx="1"/></svg>';

// Where the board sits in the menu box's picture (fractions of the box), so the big board grows out of it.
const BOARD_IN_BANNER = { x: 0.375, y: 0.01, w: 0.21, h: 0.96 };

function rowsHtml(kind, rows) {
  if (kind === 'empires') {
    return rows.map((e, i) => `<li class="fbd-row fbd-flagrow"><span class="fbd-pos">${i + 1}</span>
      <span class="fbd-flagcell">${flagBar(e.code, e.avg, e.country)}<small>${esc(e.country)}</small></span></li>`).join('');
  }
  if (kind === 'realms') {
    return rows.map((r, i) => {
      const [pip, tone] = SUIT[r.suit] || ['', ''];
      return `<li class="fbd-row"><span class="fbd-pos">${i + 1}</span><span class="fbd-plate">
        <i class="fbd-suit ${tone}" aria-hidden="true">${pip}</i><b>${esc(r.name.replace(/^Realm of (the )?/, ''))}</b>
        ${flagImg(r.empire, 11)}<span class="fbd-elo">${r.avg}</span></span></li>`;
    }).join('');
  }
  return rows.map((k, i) => `<li class="fbd-row"><span class="fbd-pos">${i + 1}</span><span class="fbd-plate">
    ${flagImg(k.empire, 11)}<b>${esc(k.name)}</b><span class="fbd-elo">${k.avg}</span></span></li>`).join('');
}

let open = null; // { el, box, tab, setTab, close }

function openBoard(box) {
  if (open) return;
  const data = worldBoards();
  const el = document.createElement('div');
  el.className = 'fbd';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'Leaderboard: Empires, Realms and Kingdoms');
  el.innerHTML = `<div class="fbd-shade" data-fbd-close></div>
    <div class="fbd-board">
      <div class="fbd-crowns" aria-hidden="true"><i>${CROWN}</i><i class="big">${CROWN}</i><i>${CROWN}</i></div>
      <button class="fbd-x" data-fbd-close aria-label="Close the board">×</button>
      <div class="fbd-tabs" role="tablist">${TABS.map(([k, n], i) => `<button role="tab" data-fbd-tab="${i}" aria-selected="${i === 0}">${n}</button>`).join('')}</div>
      <div class="fbd-view"><div class="fbd-track">${TABS.map(([k, n]) => `<ol class="fbd-panel" aria-label="${n}, best average Elo first">${rowsHtml(k, data[k])}</ol>`).join('')}</div></div>
      <div class="fbd-foot"><span class="fbd-hint">‹ Swipe for Empires, Realms, Kingdoms ›</span>
        <button class="fbd-go" data-action="nav" data-view="leaderboards">Players &amp; full Leaderboards</button></div>
    </div>`;
  document.body.append(el);
  document.body.classList.add('fbd-lock');
  const board = el.querySelector('.fbd-board');
  const track = el.querySelector('.fbd-track');
  const tabs = [...el.querySelectorAll('[data-fbd-tab]')];
  let tab = 0;
  const setTab = (i, animate = true) => {
    tab = Math.max(0, Math.min(TABS.length - 1, i));
    track.style.transition = animate ? '' : 'none';
    track.style.transform = `translateX(${-tab * 100 / TABS.length}%)`;
    tabs.forEach((b, j) => b.setAttribute('aria-selected', String(j === tab)));
  };
  setTab(0, false);

  // Grow out of the board in the menu picture.
  const from = box.getBoundingClientRect();
  const to = board.getBoundingClientRect();
  const src = { left: from.left + from.width * BOARD_IN_BANNER.x, top: from.top + from.height * BOARD_IN_BANNER.y, width: from.width * BOARD_IN_BANNER.w, height: from.height * BOARD_IN_BANNER.h };
  const flip = `translate(${src.left - to.left}px, ${src.top - to.top}px) scale(${src.width / to.width}, ${src.height / to.height})`;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!still) {
    board.style.transformOrigin = '0 0';
    board.style.transform = flip;
    board.style.opacity = '0.4';
    board.getBoundingClientRect();
    board.style.transition = 'transform 0.32s cubic-bezier(.2,.8,.2,1), opacity 0.2s';
    board.style.transform = '';
    board.style.opacity = '';
  }
  el.classList.add('in');

  const close = () => {
    if (!open) return;
    open = null;
    document.body.classList.remove('fbd-lock');
    el.classList.remove('in');
    if (!still && box.isConnected) {
      board.style.transition = 'transform 0.24s ease-in, opacity 0.24s ease-in';
      board.style.transform = flip;
      board.style.opacity = '0';
    }
    setTimeout(() => el.remove(), still ? 0 : 250);
  };

  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-fbd-close]')) return close();
    const t = e.target.closest('[data-fbd-tab]');
    if (t) return setTab(Number(t.dataset.fbdTab));
    if (e.target.closest('.fbd-go')) setTimeout(close, 0); // the menu's own tap handler opens the Leaderboards
  });

  // Swipe left or right to change boards; up and down still scrolls the list.
  const view = el.querySelector('.fbd-view');
  let sx = 0, sy = 0, axis = null;
  view.addEventListener('touchstart', (e) => {
    sx = e.touches[0].clientX; sy = e.touches[0].clientY; axis = null;
  }, { passive: true });
  view.addEventListener('touchmove', (e) => {
    const dx = e.touches[0].clientX - sx, dy = e.touches[0].clientY - sy;
    if (!axis && Math.hypot(dx, dy) > 8) axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    if (axis !== 'x') return;
    e.preventDefault();
    const edge = (tab === 0 && dx > 0) || (tab === TABS.length - 1 && dx < 0) ? 0.3 : 1; // resists past the ends
    track.style.transition = 'none';
    track.style.transform = `translateX(calc(${-tab * 100 / TABS.length}% + ${dx * edge}px))`;
  }, { passive: false });
  view.addEventListener('touchend', (e) => {
    if (axis !== 'x') return;
    const dx = e.changedTouches[0].clientX - sx;
    const far = Math.abs(dx) > view.clientWidth * 0.18;
    setTab(far ? tab + (dx < 0 ? 1 : -1) : tab);
  });

  open = { el, close, setTab: (i) => setTab(i), get tab() { return tab; } };
  el.querySelector('.fbd-x').focus({ preventScroll: true });
}

// ---------- press and hold the menu box ----------
let timer = null;
let start = null;
let swallowUntil = 0;

function cancelHold() {
  clearTimeout(timer);
  timer = null;
  if (start) start.box.classList.remove('holding');
  start = null;
}

document.addEventListener('pointerdown', (e) => {
  const box = e.target.closest('.lb-choice');
  if (!box || e.button > 0 || open) return;
  start = { x: e.clientX, y: e.clientY, box };
  box.classList.add('holding');
  timer = setTimeout(() => {
    timer = null;
    box.classList.remove('holding');
    start = null;
    swallowUntil = Infinity; // the lift that follows isn't a tap
    if (navigator.vibrate) navigator.vibrate(12);
    openBoard(box);
  }, HOLD_MS);
});
document.addEventListener('pointermove', (e) => {
  if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) cancelHold();
});
['pointerup', 'pointercancel'].forEach((t) => document.addEventListener(t, () => {
  cancelHold();
  if (swallowUntil === Infinity) swallowUntil = Date.now() + 450;
}));
document.addEventListener('contextmenu', (e) => { if (e.target.closest('.lb-choice')) e.preventDefault(); });
document.addEventListener('keydown', (e) => {
  if (!open) return;
  if (e.key === 'Escape') open.close();
  else if (e.key === 'ArrowRight') open.setTab(open.tab + 1);
  else if (e.key === 'ArrowLeft') open.setTab(open.tab - 1);
});

/** True for the tap that ends a hold (the menu shouldn't also open the Leaderboards). */
export function swallowClick() {
  return Date.now() < swallowUntil;
}
/** Close the board (e.g. when the screen changes). */
export function closeFullBoard() {
  if (open) open.close();
}
