// The menu's full board: press and hold the Leaderboards box and the board in its picture grows to nearly full
// screen. Scroll it; swipe left or right (or tap the names at the top) to switch between Empires, Realms and
// Kingdoms, and filter each to the whole world, your Empire or your Realm. Players aren't here: for them, open the Leaderboards proper (the button at the bottom, or a plain tap
// on the menu box).
import { worldBoards } from './leaderboards.js';
import { flagBar, flagImg } from './flags.js';

const HOLD_MS = 450;
const TABS = [['empires', 'Countries'], ['realms', 'Realms'], ['kingdoms', 'Kingdoms']];
const SUIT = { spades: ['♠', 'blk'], hearts: ['♥', 'red'], diamonds: ['♦', 'red'], clubs: ['♣', 'blk'] };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const CROWN = '<svg viewBox="80 5 50 38" aria-hidden="true"><path d="M88 34L82 12L96 22L105 7L114 22L128 12L122 34Z"/><rect x="88" y="37" width="34" height="4" rx="1"/></svg>';

// Where the board sits in the menu box's picture (fractions of the box), so the big board grows out of it.
const BOARD_IN_BANNER = { x: 0.375, y: 0.01, w: 0.21, h: 0.96 };

function rowsHtml(kind, rows, home) {
  const me = (x) => (kind === 'empires' ? x.code === home.empire : kind === 'realms' ? x.id === home.realm : x.code === home.kingdom);
  const li = (x, i, inner) => `<li class="fbd-row${me(x) ? ' me' : ''}"${me(x) ? ' aria-current="true"' : ''}><span class="fbd-pos">${i + 1}</span>${inner}</li>`;
  if (kind === 'empires') {
    return rows.map((e, i) => li(e, i, `<span class="fbd-flagcell">${flagBar(e.code, e.avg, e.country)}<small>${esc(e.country)}${me(e) ? ' · <em>Your Country</em>' : ''}</small></span>`)).join('');
  }
  if (kind === 'realms') {
    return rows.map((r, i) => {
      const [pip, tone] = SUIT[r.suit] || ['', ''];
      return li(r, i, `<span class="fbd-plate"><i class="fbd-suit ${tone}" aria-hidden="true">${pip}</i><b>${esc(shortRealm(r.name))}</b>
        ${flagImg(r.empire, 11)}<span class="fbd-elo">${r.avg}</span></span>`);
    }).join('');
  }
  return rows.map((k, i) => li(k, i, `<span class="fbd-plate">${flagImg(k.empire, 11)}<b>${esc(k.name)}</b><span class="fbd-elo">${k.avg}</span></span>`)).join('');
}
const shortRealm = (name) => name.replace(/^Realm of (the )?/, '');
const plainCountry = (c) => c.replace(/\s*\(.*\)$/, '');
const inCountry = (c) => `in ${/^(United|Netherlands)/.test(c) ? 'the ' : ''}${plainCountry(c)}`;
function ordinal(n) {
  const t = n % 100;
  return `${n}${t >= 11 && t <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
}

let open = null; // { el, box, tab, setTab, close }

function openBoard(box) {
  if (open) return;
  const data = worldBoards();
  const el = document.createElement('div');
  el.className = 'fbd';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'Leaderboard: Countries, Realms and Kingdoms');
  el.innerHTML = `<div class="fbd-shade" data-fbd-close></div>
    <div class="fbd-board">
      <div class="fbd-crowns" aria-hidden="true"><i>${CROWN}</i><i class="big">${CROWN}</i><i>${CROWN}</i></div>
      <button class="fbd-x" data-fbd-close aria-label="Close the board">×</button>
      <div class="fbd-tabs" role="tablist">${TABS.map(([k, n], i) => `<button role="tab" data-fbd-tab="${i}" aria-selected="${i === 0}">${n}</button>`).join('')}</div>
      <div class="fbd-filter"><div class="fbd-chips" role="group" aria-label="Show"></div><p class="fbd-where" data-fbd-me></p></div>
      <div class="fbd-view"><div class="fbd-track">${TABS.map(([k, n]) => `<ol class="fbd-panel" data-kind="${k}" aria-label="${n}, best average Elo first"></ol>`).join('')}</div></div>
      <div class="fbd-foot"><span class="fbd-hint">‹ Swipe for Countries, Realms, Kingdoms ›</span>
        <button class="fbd-go" data-action="nav" data-view="leaderboards">Players &amp; full Leaderboards</button></div>
    </div>`;
  document.body.append(el);
  document.body.classList.add('fbd-lock');
  const board = el.querySelector('.fbd-board');
  const track = el.querySelector('.fbd-track');
  const tabs = [...el.querySelectorAll('[data-fbd-tab]')];
  let tab = 0;

  // Filters: the whole world, just your Empire, or just your Realm (Kingdoms), so you can see how your own
  // Kingdom does against the rest of your country at a glance. Each board keeps its own choice.
  const home = data.home;
  const homeEmpire = data.empires.find((e) => e.code === home.empire);
  const homeRealm = data.realms.find((r) => r.id === home.realm);
  const homeKingdom = data.kingdoms.find((k) => k.code === home.kingdom);
  const scope = { empires: 'world', realms: 'world', kingdoms: 'world' };
  const SCOPES = { empires: ['world'], realms: ['world', 'empire'], kingdoms: ['world', 'empire', 'realm'] };
  const chipText = {
    world: '🌍 World',
    empire: `${flagImg(home.empire, 11)} ${esc(plainCountry(homeEmpire.country))}`,
    realm: `<i class="fbd-suit ${(SUIT[homeRealm.suit] || [])[1]}">${(SUIT[homeRealm.suit] || [''])[0]}</i> ${esc(shortRealm(homeRealm.name))}`,
  };
  const listFor = (kind) => {
    const all = data[kind];
    if (scope[kind] === 'empire') return all.filter((x) => x.empire === home.empire);
    if (scope[kind] === 'realm') return all.filter((x) => x.realm === home.realm);
    return all;
  };
  const where = (kind) => (scope[kind] === 'empire' ? esc(inCountry(homeEmpire.country)) : scope[kind] === 'realm' ? `in the ${esc(shortRealm(homeRealm.name))} Realm` : 'in the world');
  const panels = Object.fromEntries([...el.querySelectorAll('.fbd-panel')].map((p) => [p.dataset.kind, p]));
  const scrollToMe = (kind, smooth) => {
    const p = panels[kind];
    const row = p.querySelector('.me');
    if (row) p.scrollTo({ top: Math.max(0, row.offsetTop - p.clientHeight / 2 + row.offsetHeight / 2), behavior: smooth ? 'smooth' : 'auto' });
  };
  const fillPanel = (kind) => { panels[kind].innerHTML = rowsHtml(kind, listFor(kind), home); };
  const renderFilter = () => {
    const kind = TABS[tab][0];
    const chips = el.querySelector('.fbd-chips');
    chips.innerHTML = SCOPES[kind].length < 2 ? ''
      : SCOPES[kind].map((sc) => `<button class="fbd-chip${scope[kind] === sc ? ' on' : ''}" data-fbd-scope="${sc}" aria-pressed="${scope[kind] === sc}">${chipText[sc]}</button>`).join('');
    const list = listFor(kind);
    const mine = kind === 'empires' ? homeEmpire : kind === 'realms' ? homeRealm : homeKingdom;
    const at = list.findIndex((x) => x === mine);
    const name = kind === 'empires' ? plainCountry(homeEmpire.country) : kind === 'realms' ? `The ${shortRealm(homeRealm.name)} Realm` : homeKingdom.name;
    const noun = kind === 'empires' ? 'Countries' : kind === 'realms' ? 'Realms' : 'Kingdoms';
    el.querySelector('.fbd-where').innerHTML = at < 0 ? ''
      : `<b>${esc(name)}</b> is <b>${ordinal(at + 1)}</b> of ${list.length} ${noun} ${where(kind)} <span aria-hidden="true">· show ›</span>`;
  };
  const setScope = (sc) => {
    const kind = TABS[tab][0];
    scope[kind] = sc;
    fillPanel(kind);
    renderFilter();
    requestAnimationFrame(() => scrollToMe(kind, false));
  };
  for (const [k] of TABS) fillPanel(k);

  const setTab = (i, animate = true) => {
    tab = Math.max(0, Math.min(TABS.length - 1, i));
    track.style.transition = animate ? '' : 'none';
    track.style.transform = `translateX(${-tab * 100 / TABS.length}%)`;
    tabs.forEach((b, j) => b.setAttribute('aria-selected', String(j === tab)));
    renderFilter();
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
    const sc = e.target.closest('[data-fbd-scope]');
    if (sc) return setScope(sc.dataset.fbdScope);
    if (e.target.closest('[data-fbd-me]')) return scrollToMe(TABS[tab][0], true);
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
