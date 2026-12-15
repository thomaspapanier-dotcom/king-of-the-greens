import * as R from './rules.js';
import * as Q from './quick.js';
import * as RK from './ranked.js';
import { rankBadge } from './badges.js';
import * as WR from './winrate.js';
import { applyOp } from './ops.js';
import { load, save, uid } from './store.js';
import * as S from './sync.js';
import * as A from './auth.js';
import { figures, mountIllustrations, nextRoundFigure, tossFigure, tiebreakFigure, compassFigure, dn, parBallExamples } from './illustrations.js';
import { DEAL_SNAP_MS, playDeals, playFlip, playHawk, unlockAudio } from './sound.js';
import { kingRain, preloadKings } from './confetti.js';
import * as LF from './lfg.js';
import { badgeHtml, bannerClass } from './flair.js';
import * as CH from './challenges.js';
import * as CQ from './conquests.js';
import * as TN from './tones.js';
import * as CR from './cards.js';
import * as PS from './profilestats.js';
import * as KG from './kingdoms.js';
import './menuart.js';
import { leaderboardsHtml, lbMapTap, mountLeaderboards, worldBoards } from './leaderboards.js';
import { flagBar } from './flags.js';
import './housetiles.js'; // the House tile backgrounds (one stylesheet)
import { royalScore, royalTeamTotal } from './royal.js';
import { swallowClick, closeFullBoard } from './fullboard.js';
import { qrSvg } from './qr.js';
import { golfFlag } from './golfflag.js';

// Per-device preferences (theme, sound).
function getPref(key, fallback) {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}
function setPref(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage blocked: preference lasts until reload */
  }
}
// KOG is dark-only: it looks best that way, so there's no light mode or theme setting.
document.documentElement.dataset.theme = 'dark';
const soundOn = () => getPref('kog.sound', 'on') === 'on';
const dealSoundOn = () => getPref('kog.dealSound', 'on') === 'on';


const $app = document.getElementById('app');
const db = load();
db.quick = db.quick.map(Q.normalizeQuick);
const SYNC = S.syncAvailable();
const ui = {
  view: 'home',
  params: {},
  draft: null,
  toss: [],
  activePid: null,
  activeStage: null,
  dialog: null,
  toast: null,
  sync: 'live', // live | saving | offline
  goingLive: false,
  join: { code: '', error: '', busy: false },
  kogPopup: null,
  acct: { step: 'choose', phone: '', email: '', tag: '', tagState: '', busy: false, error: '', note: '' },
  profile: null,
  kogFlash: false,
  orderPopup: null,
  entry: null, // "gameId:round" while the ball-by-ball window is open over the scorecards
  countback: false,
  seenKog: new Set(),
};

// ---------- helpers ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fs = R.formatScore;
const scoreClass = (n) => (n == null ? 'none' : n < 0 ? 'under' : n > 0 ? 'over' : 'even');
const scoreTag = (n, extra = '') => `<span class="score ${scoreClass(n)} ${extra}">${fs(n)}</span>`;
const pctText = (p) => (p == null ? '—' : `${Math.round(p * 100)}%`);
const avgText = (a) => (a == null ? '—' : a === 0 ? 'E' : (a > 0 ? '+' : '−') + Math.abs(a).toFixed(1));
const fmtDate = (iso) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
const clone = (o) => JSON.parse(JSON.stringify(o));

const ICON = {
  lock: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="10.5" width="15" height="11" rx="2.5" fill="currentColor"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="12" cy="15.5" r="1.6" fill="#000" opacity=".45"/></svg>',
  crown: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M2.5 7.2l5.2 4.2L12 4l4.3 7.4 5.2-4.2-2.1 10.6H4.6zM4.8 19.4h14.4V21H4.8z"/></svg>',
  back: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="M15 5l-7 7 7 7"/></svg>',
  card: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" d="M4 4h16v16H4zM4 9.5h16M4 14.5h16M9.5 4v16"/></svg>',
  person: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4" fill="currentColor"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7z" fill="currentColor"/></svg>',
  people: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="8.5" cy="8" r="3.4" fill="currentColor"/><circle cx="16.5" cy="9" r="2.9" fill="currentColor" opacity=".75"/><path d="M1.5 20.5c0-3.8 3.1-6.2 7-6.2s7 2.4 7 6.2z" fill="currentColor"/><path d="M15.5 20.5c0-2.3-.8-4.1-2.1-5.3 1-.5 2-.7 3.1-.7 3.4 0 6 2 6 5.4v.6z" fill="currentColor" opacity=".75"/></svg>',
  clock: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 9v4l3 2M9 2.5h6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  flag: golfFlag(), // the suit flag (ivory); ICON.flagDark is the black one
  flagDark: golfFlag({ dark: true }),
  flagPlain: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 21V3" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M7 3.5l11 3.8L7 11.2z" fill="currentColor"/><ellipse cx="6" cy="21" rx="4" ry="1.2" fill="currentColor" opacity=".5"/></svg>', // the simple line flag (the "In person" box keeps it)
  target: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/></svg>',
  gear: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/></svg>',
  question: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M9.2 9.3a2.9 2.9 0 0 1 5.6 1c0 1.9-2.8 2.4-2.8 4.2" fill="none" stroke="#1b1b1b" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="17.6" r="1.3" fill="#1b1b1b"/></svg>',
  history: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M5 3h14a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zm2 4v2h10V7zm0 4v2h10v-2zm0 4v2h6v-2z"/></svg>',
  chevron: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7"/></svg>',
};

function activeGame() {
  return db.games.find((g) => g.id === db.activeGameId) || null;
}
function playerName(g, pid) {
  const p = (g ? g.players : db.players).find((x) => x.id === pid);
  return p ? p.name : '?';
}
/** All ids a roster player is known by (their own + ids from games joined on other phones). */
const idsOf = (p) => [p.id, ...(p.aliases || [])];
/** A person's name in a game (team members in co-op, otherwise players). */
const personName = (g, id) => (R.people(g).find((x) => x.id === id) || { name: '?' }).name;
/** Duos teams are themed by suit color with the user's golf Kings:
 *  Team 1 = the red Kings (Hearts, Diamonds), Team 2 = the black Kings (Clubs, Spades). */
const TEAM_THEMES = [
  { name: 'Red team', cls: 'team-red', back: 'assets/card-back-red.svg' },
  { name: 'Black team', cls: 'team-black', back: 'assets/card-back-black.svg' },
];
// Teams are told apart by card-back color only, never by suit: everyone keeps their own House on a team.
const teamCards = (i, cls = '') => `<span class="team-cards team-back ${cls}" aria-hidden="true"><img src="${TEAM_THEMES[i].back}" alt=""></span>`;
const SUIT_PIP = { spades: '♠', hearts: '♥', clubs: '♣', diamonds: '♦' };
/** Each teammate's own House, as a small suit pip (red for Hearts and Diamonds). */
function housePips(g, members) {
  return `<span class="house-pips">${members
    .map((m) => {
      const s = plateFor(g, m).suit;
      return SUIT_PIP[s] ? `<span class="pip ${s === 'hearts' || s === 'diamonds' ? 'red' : 'black'}" title="${esc(m.name)}: House of ${s[0].toUpperCase()}${s.slice(1)}">${SUIT_PIP[s]}</span>` : '';
    })
    .join('')}</span>`;
}
/** A Duos team by its players, then their Houses: "Tommy & Ryan ♠ ♥". */
const teamTitle = (g, members) => `<span class="team-title">${members.map((m) => esc(m.name)).join(' &amp; ')}</span>${housePips(g, members)}`;
/** Co-op name colors by team: Team 1 red Kings, Team 2 black Kings. */
function personColor(g, id) {
  if (!R.isCoop(g)) return '';
  return `pc-${Object.keys(g.teams).indexOf(R.unitOf(g, id)) + 1}`;
}
/** This phone's scoring unit: its player, or in co-op the team of its player. */
const meUnit = (g) => (g && g.sync && g.sync.me ? R.unitOf(g, g.sync.me) : null);
/** Co-op pairings for 4 picked players: (1&2 v 3&4), (1&3 v 2&4), (1&4 v 2&3). */
const PAIRINGS = [[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]]];
const coopPairs = (d) => PAIRINGS[d.pair || 0].map((team) => team.map((i) => d.selected[i]));
const rosterIdFor = (gameId) => (db.players.find((p) => idsOf(p).includes(gameId)) || {}).id;

function commit() {
  save(db);
  render();
}
function go(view, params = {}) {
  ui.ranksChart = false;
  closeFullBoard(); // the menu's full Leaderboards board, if it's up
  ui.entry = null; // the game opens on the scorecards
  if (view === 'game') setTimeout(shareMyCard, 0); // a live game: make sure the others have your card as it is now
  ui.view = view;
  ui.params = params;
  render();
  window.scrollTo(0, 0);
}
let toastTimer;
function toast(msg) {
  ui.toast = msg;
  render();
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    ui.toast = null;
    render();
  }, 3200);
}
function stageTitle(def, g) {
  return def.num ? `Round ${def.num} of ${R.roundsIn(g)}` : 'Eagle round';
}
/** "Round 4" or, for an old-style unnumbered Eagle round, "Eagle round". */
const roundName = (def) => (def.num ? `Round ${def.num}` : 'Eagle round');
const isLastStage = (g, idx) => idx === R.stagesFor(g).length - 1;
function markerInfo(def, g = null) {
  if (g && R.perPlayer(g)) {
    const coop = R.isCoop(g);
    if (def.kind === 'eagle') {
      if (g.players.length === 1) return 'Toss a ball onto the green, then putt 3 balls from where it lands to one of the two holes furthest from it.';
      return `The leader tosses a ball onto the green. The ${coop ? 'team' : 'player'} furthest behind picks between the two holes furthest from it and putts first; the leader putts last. ${coop ? 'Each team putts 4 balls from that spot, two per teammate.' : 'Everyone putts 3 balls from that spot.'}`;
    }
    const k = def.sets[0];
    return g.players.length === 1
      ? `${R.markerCount(g)} markers, all ${dn(k)}: ${R.DISTANCES[k].range}`
      : g.players.length > R.markerCount(g)
        ? `${R.markerCount(g)} markers (whoever is furthest behind sets none), all ${dn(k)}: ${R.DISTANCES[k].range}`
        : `One marker per ${coop ? 'team' : 'player'}, all ${dn(k)}: ${R.DISTANCES[k].range}`;
  }
  if (def.kind === 'eagle') {
    return `Toss a ball onto the green, then pick between the two holes furthest from it. ${g && R.isCoop(g) ? 'Each team putts 4 balls from that spot, two per teammate.' : 'Everyone putts 3 balls from that spot.'}`;
  }
  if (def.kind === 'special') {
    const k = def.sets[0];
    return `All 3 sets ${dn(k)}: ${R.DISTANCES[k].range}`;
  }
  return Object.values(R.DISTANCES).map((d) => `${dn(d.key)} ${d.range}`).join(' · ');
}
/** "Short-putt round" with the distance in its color. */
const specialTitle = (def) => `${dn(def.sets[0])}-putt round`;

function topbar(title, back = 'home', right = '') {
  return `<header class="topbar">
    <div class="topbar-left"><button class="icon-btn" data-action="nav" data-view="${back}" aria-label="Back">${ICON.back}</button></div>
    ${title.startsWith('<') ? title : `<h1>${title}</h1>`}
    <div class="topbar-right">${right}</div>
  </header>`;
}

// ---------- live sync ----------
// A live game keeps the last copy the server confirmed (base) plus this phone's
// changes that haven't been saved yet (queue). What you see = base + queue.

function stripSync(g) {
  const { sync, ...state } = g;
  return state;
}
function replaceGame(ng) {
  const i = db.games.findIndex((x) => x.id === ng.id);
  if (i >= 0) db.games[i] = ng;
  else db.games.push(ng);
  return ng;
}
function rebuild(g) {
  const s = clone(g.sync.base.state);
  for (const op of g.sync.queue) applyOp(s, op);
  return replaceGame({ ...s, sync: g.sync });
}
function setSync(state) {
  if (ui.sync === state) return;
  ui.sync = state;
  render();
}

let flushing = false;
let retryTimer;
async function flush() {
  if (flushing) return;
  let g = activeGame();
  if (!g?.sync?.queue.length) return;
  flushing = true;
  clearTimeout(retryTimer);
  setSync('saving');
  try {
    while ((g = activeGame())?.sync?.queue.length) {
      const { code } = g.sync;
      const op = g.sync.queue[0];
      let base = g.sync.base;
      for (let attempt = 0; ; attempt++) {
        const next = clone(base.state);
        if (!applyOp(next, op)) break; // no longer applies, e.g. someone else already finished the round
        const saved = await S.pushRemote(code, base.version, next);
        if (saved) {
          base = saved;
          break;
        }
        // Another phone saved first: get their version and replay this change on top.
        if (attempt >= 6) throw new Error('Too many clashes');
        base = (await S.fetchRemote(code, 0)) || base;
      }
      g = activeGame();
      if (!g?.sync || g.sync.code !== code) break;
      g.sync.base = base;
      g.sync.queue.shift();
      rebuild(g);
      save(db);
    }
    setSync('live');
  } catch {
    setSync('offline');
    retryTimer = setTimeout(flush, 4000);
  } finally {
    flushing = false;
    render();
  }
}

async function poll() {
  const g = activeGame();
  if (!g?.sync || flushing || document.hidden) return;
  if (g.sync.queue.length) return flush();
  try {
    const row = await S.fetchRemote(g.sync.code, g.sync.base.version);
    const cur = activeGame();
    if (row && cur?.sync?.code === g.sync.code && !flushing && !cur.sync.queue.length && row.version > cur.sync.base.version) {
      const before = clone(stripSync(cur));
      cur.sync.base = row;
      const after = rebuild(cur);
      save(db);
      announce(after, detectEvents(before, after));
      render();
    }
    setSync('live');
  } catch {
    setSync('offline');
  }
}

// ---------- game events: eagle call, change of KOG ----------

/** True once a player's Eagle-round set is complete with at least one eagle (holed on the first putt). */
function hasEagle(def, e) {
  if (!e || R.setScore(e, R.ballTypes(def)) === null) return false;
  // Without an eagle each ball scores −1 at best, so a typed-in score below −(balls) means an eagle.
  return e.mode === 'quick' ? e.score < -e.balls.length : e.balls.some((p) => p === 1);
}
const eagleCount = (e) => (e.mode === 'quick' ? 1 : e.balls.filter((p) => p === 1).length);

/** Compare a game before and after a change and list what's worth announcing. */
function detectEvents(before, after) {
  const events = [];
  if (!before || !after) return events;
  after.stages.forEach((st, i) => {
    const def = R.stageDef(st);
    const was = before.stages[i];
    if (def.kind === 'eagle') {
      for (const pid of st.order) {
        if (!(was && hasEagle(def, was.entries[pid][0])) && hasEagle(def, st.entries[pid][0])) {
          const e = st.entries[pid][0];
          const owners = R.isCoop(after) && e.mode === 'balls' ? e.balls.map((p, j) => (p === 1 ? R.ballOwner(after, i, pid, 0, j) : null)).filter(Boolean) : null;
          events.push({ type: 'eagle', pid, count: eagleCount(e), owners });
        }
      }
    }
    const res = st.result;
    if (res && i < R.stagesFor(after).length - 1 && !(was && was.result) && !res.kingKept && res.nextKingId && res.nextKingId !== st.kingId) {
      events.push({ type: 'kog', stage: i, from: st.kingId, to: res.nextKingId });
    }
  });
  // A new round has started: show who putts in what order.
  if (after.stages.length > before.stages.length) events.push({ type: 'order', stage: after.stages.length - 1 });
  return events;
}

function announce(g, events) {
  for (const ev of events) {
    if (ev.type === 'eagle') {
      if (soundOn()) playHawk();
      const who = ev.owners && ev.owners.length ? [...new Set(ev.owners.map((id) => personName(g, id)))].join(' & ') : playerName(g, ev.pid);
      toast(`🦅 Eagle! ${who} drained ${ev.count > 1 ? `${ev.count} eagle putts` : 'an eagle putt'}.`);
    } else if (ev.type === 'kog') {
      const key = `${g.id}:${ev.stage}:${ev.to}`;
      if (ui.seenKog.has(key)) continue;
      ui.seenKog.add(key);
      ui.kogPopup = { stage: ev.stage, from: ev.from, to: ev.to };
      // The King card flashes only on the new KOG's own phone (or a shared phone with no "me").
      const me = meUnit(g);
      if (!me || me === ev.to) flashKogCard();
    }
  }
}

const KOG_CARD = 'assets/four-kings.webp'; // the Four Kings: home screen and the New KOG flash
let flashTimer;
/** Full-screen King card for a newly crowned KOG; the change-of-KOG window follows it. */
function flashKogCard() {
  ui.kogFlash = true;
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => {
    ui.kogFlash = false;
    render();
  }, 2600);
}

/** Every change to the game goes through here, so live games can share it. */
function dispatch(op) {
  const g = activeGame();
  if (!g) return;
  const before = clone(stripSync(g));
  if (!applyOp(g, op)) {
    render();
    return;
  }
  if (g.sync) {
    g.sync.queue.push(op);
    flush();
  }
  announce(g, detectEvents(before, g));
  commit();
}

async function goLive() {
  const g = activeGame();
  if (!g || g.sync || ui.goingLive) return false;
  ui.goingLive = true;
  render();
  try {
    const snapshot = clone(stripSync(g));
    const code = await S.createRemote(snapshot);
    const cur = activeGame();
    if (!cur || cur.id !== g.id) return false;
    cur.sync = { code, base: { state: snapshot, version: 1 }, queue: [], me: null };
    rebuild(cur);
    save(db);
    ui.sync = 'live';
    return true;
  } catch {
    toast('Couldn’t go live. Check your signal and try again.');
    return false;
  } finally {
    ui.goingLive = false;
    render();
  }
}

/** Make sure everyone in a joined game is on this phone's player list (for stats later). */
function linkGamePlayers(g) {
  for (const gp of R.people(g)) {
    if (rosterIdFor(gp.id)) continue;
    const same = db.players.find((p) => p.name.toLowerCase() === gp.name.toLowerCase());
    if (same) same.aliases = [...(same.aliases || []), gp.id];
    else db.players.push({ id: gp.id, name: gp.name, createdAt: new Date().toISOString() });
  }
}

async function joinGame(raw) {
  const code = S.normalizeCode(raw);
  ui.join.code = code;
  if (code.length !== 6) {
    ui.join.error = 'Game codes are 6 letters and numbers.';
    render();
    return;
  }
  const cur = activeGame();
  if (cur?.sync?.code === code) return go('game');
  ui.join.busy = true;
  ui.join.error = '';
  render();
  try {
    const row = await S.fetchRemote(code, 0);
    if (!row) {
      ui.join.error = `No game found with code ${code}. Check the code with whoever started it.`;
      return;
    }
    afterAbandoningActive(() => {
      const g = replaceGame({ ...clone(row.state), sync: { code, base: row, queue: [], me: null } });
      db.activeGameId = g.id;
      linkGamePlayers(g);
      save(db);
      ui.activePid = null;
      ui.sync = 'live';
      go('whoami');
    });
  } catch {
    ui.join.error = 'Couldn’t reach the game. Check your signal and try again.';
  } finally {
    ui.join.busy = false;
    render();
  }
}

// The website, for invite links made inside a copy of the app that others can't open (like the claude.ai preview).
const SITE_URL = 'https://thomaspapanier-dotcom.github.io/king-of-the-greens/';
const inviteLink = (code) => {
  const here = /(^|\.)github\.io$|^localhost$|^127\.0\.0\.1$/.test(location.hostname);
  return `${here ? `${location.origin}${location.pathname}` : SITE_URL}?join=${code}`;
};

function liveButton(g) {
  if (!SYNC || g.players.length < 2) return '';
  if (!g.sync) return `<button class="pill" data-action="nav" data-view="share">Go live</button>`;
  const label = { live: 'Live', saving: 'Saving', offline: 'Offline' }[ui.sync];
  return `<button class="pill live ${ui.sync}" data-action="nav" data-view="share" aria-label="${label}. Game code ${g.sync.code}"><span class="pill-dot" aria-hidden="true"></span>${label}</button>`;
}
function gameRight(g) {
  return liveButton(g); // the scorecards are the game page now: no scorecard button
}
/** First round of a game: point out the scorecard button, until someone closes the tip (or says never again). */
function cardTipOn(g) {
  return ui.view === 'game' && g.status === 'playing' && R.currentStageIdx(g) === 0 && !ui.cardTipDone && getPref('kog.tip.card', 'on') !== 'off';
}
function cardTip() {
  return `<div class="coach" role="dialog" aria-label="Scorecard tip">
    <p><b>Tap here to see your scorecard.</b> Every round and every set, for everyone.</p>
    <label class="coach-never"><input type="checkbox" id="card-tip-never"> Don’t show this again</label>
    <button class="btn small-btn primary" data-action="card-tip-ok">Got it</button>
  </div>`;
}

// ---------- views ----------
/** Alternate games (K.O.G. Remix, Compass Putt) stay in the app but are hidden from view for now. Set to true to show them. */
const SHOW_ALT_GAMES = false;
function viewHome() {
  const g = activeGame();
  let resume = '';
  if (g) {
    const st = g.stages[R.currentStageIdx(g)];
    const where =
      g.status === 'toss' ? 'Flip a tee'
      : g.status === 'done' ? 'Final results'
      : g.status === 'puttoff' ? 'Putt-off'
      : stageTitle(R.stageDef(st), g);
    resume = `<section class="card resume">
      <div>
        <div class="eyebrow">${g.status === 'done' ? 'Just finished' : g.sync ? `Live game · ${g.sync.code}` : 'Game in progress'}</div>
        <div class="resume-title">${where}</div>
        <div class="muted small">${g.players.map((p) => esc(p.name)).join(' · ')}</div>
      </div>
      <div class="resume-actions">
        <button class="btn primary" data-action="nav" data-view="game">${g.status === 'done' ? 'View' : 'Resume'}</button>
        ${g.status === 'done'
          ? '<button class="btn ghost small-btn" data-action="close-game">Close</button>'
          : `<button class="btn ghost small-btn danger" data-action="delete-active">${g.sync ? 'Leave' : 'Delete'}</button>`}
      </div>
    </section>`;
  }
  return `<main class="page home">
    <div class="hero hero-open">
      <div class="hero-brand">
        ${logoImg('hero-logo')}
        ${SUIT_RULE}
        <p class="hero-irl">The perfect putting game before your tee time</p>
      </div>
    </div>
    ${irlOn() ? `<section class="irl-card" aria-label="How King of the Greens is played">
      <button class="irl-x" data-action="irl-x" aria-label="Hide this box" aria-expanded="${!!ui.irlAsk}">×</button>
      ${ui.irlAsk ? `<div class="coach irl-coach" role="dialog" aria-label="Hide this box">
        <p>Hide this box?</p>
        <label class="coach-never"><input type="checkbox" id="irl-never"> Don’t show this again</label>
        <div class="irl-coach-btns"><button class="btn small-btn ghost" data-action="irl-keep">Keep it</button><button class="btn small-btn primary" data-action="irl-hide">Hide</button></div>
      </div>` : ''}
      <div class="irl-head"><span class="irl-pill">In person</span><span class="irl-line">Played on a real practice green, not on your phone</span></div>
      <ol class="irl-steps">
        <li><span class="irl-ico">${ICON.flagPlain}</span><b>Meet at a practice green</b><span>Any course’s putting green, before your tee time</span></li>
        <li><span class="irl-ico">${IRL_PUTTER}</span><b>Putt for real</b><span>Your own putter and golf balls, real holes, real pressure</span></li>
        <li><span class="irl-ico">${IRL_PHONE}</span><b>The app keeps score</b><span>One phone tracks every putt, the rounds and who’s King</span></li>
      </ol>
    </section>` : ''}
    ${profileBox()}
    ${houseChip()}
    ${resume}
    ${quickResumeCard()}
    <div class="stack">
      <div class="play-choices">
        <button class="choice primary art-choice art-ranked" data-action="nav" data-view="ranked-modes">
          <span class="choice-ico">${ICON.crown}</span>
          <span class="choice-title">K.O.G. Ranked</span>
          <img class="ranked-suits" src="assets/menu/glossy-outlined-suits.png" alt="" draggable="false" onerror="this.remove()">
        </button>
        <button class="choice art-choice art-casual try-me" data-action="nav" data-view="casual-modes">
          <span class="try-pill" aria-hidden="true">▶ Play now · Beta</span>
          <span class="choice-title">K.O.G. Casual</span>
        </button>
        ${findMatchBtn('home')}
        <button class="choice wide-choice lb-choice" data-action="nav" data-view="leaderboards" aria-description="Press and hold to see the whole board">
          <span class="lb-hold" aria-hidden="true">Hold to see full board</span>
          ${lbMiniBoard()}
          <span class="lb-title"><span class="lb-ink lb-glow" aria-hidden="true">Leaderboards</span><span class="lb-ink lb-front">Leaderboards</span></span><span class="lb-sub">See how you fare against the competition.</span>
        </button>
        <button class="choice sq-choice rules-choice" data-action="nav" data-view="rules">
          <span class="choice-title">How to play</span>
          <span class="choice-sub">Learn the game in a few minutes</span>
        </button>
        <button class="choice sq-choice challenges-choice" data-action="nav" data-view="challenges" aria-label="Conquests">
          <span class="sq-label">Conquests</span>
          <span class="sq-count">${loyaltyEarned().size} of ${CH.CHALLENGES.length} unlocked</span>
        </button>
        ${cardsHomeBox()}
        ${SHOW_ALT_GAMES ? `<hr class="alt-rule" aria-hidden="true">
        <div class="alt-head"><h2>Alternate games</h2></div>
        <button class="choice wide-choice remix-choice locked" disabled aria-disabled="true">
          <span class="remix-scene" aria-hidden="true"></span><span class="mode-lock" aria-hidden="true">${ICON.lock}</span>
          <span class="choice-ico">${ICON.crown}</span>
          <span class="choice-text"><span class="choice-title">K.O.G. Remix <span class="mode-soon">(coming soon)</span></span><span class="choice-sub">The same 4-round game, mixed up: Short, Medium and Long in every round, then the Eagle round</span></span>
        </button>
        <button class="choice wide-choice quick-choice locked" disabled aria-disabled="true">
          ${COMPASS_SCENE}<span class="mode-lock" aria-hidden="true">${ICON.lock}</span>
          <span class="choice-ico">${ICON.clock}</span>
          <span class="choice-text"><span class="choice-title">Compass Putt <span class="mode-soon">(coming soon)</span></span><span class="choice-sub">A putting game that runs under 20 minutes; Play solo or head-to-head</span><span class="choice-fine">*Does not affect rank</span></span>
        </button>` : ''}
      </div>
      ${SYNC ? '<button class="btn" data-action="open-join">Join a game</button>' : ''}
      <button class="btn home-menu-btn past-btn" data-action="nav" data-view="history">${ICON.history}<span>Past games</span></button>
      <button class="btn home-menu-btn faq-btn" data-action="nav" data-view="faq">${ICON.question}<span>FAQ</span></button>
      <button class="btn home-menu-btn settings-btn" data-action="nav" data-view="settings">${ICON.gear}<span>Settings</span></button>
    </div>
  </main>`;
}

/** The Leaderboards box: the top 8 countries, sharp and live, laid over the board painted in its picture (so it
 *  always matches the full board you get by holding the box). */
function lbMiniBoard() {
  const top = worldBoards().empires.slice(0, 8);
  return `<span class="lb-mini" aria-hidden="true">${top.map((e, i) => `<span style="--i:${i}">${flagBar(e.code, e.avg)}</span>`).join('')}</span>`;
}

/** The in-person box on the home screen, until it's hidden. */
const irlOn = () => !ui.irlHidden && getPref('kog.irl', 'on') !== 'off';
// Icons for the in-person card on the home screen.
const IRL_PUTTER = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 2.5 L9.2 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M5 18.2 h6.4 a1.6 1.6 0 0 1 0 3.2 H5.6 a1.6 1.6 0 0 1-1.6-1.6z" fill="currentColor"/><circle cx="18.5" cy="19.5" r="2.4" fill="currentColor"/></svg>';
const IRL_PHONE = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="2" width="11" height="20" rx="2.6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9.5 8.5h5M9.5 12h5M9.5 15.5h3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';

// Quickplay box: the user's banner of four Kings putting into one hole from N, E, S and W, faint behind the words.
const COMPASS_SCENE = '<span class="compass-scene" aria-hidden="true"></span>';

// Faint pictures behind the Ranked mode boxes.
// Head-to-Head: the user's banner of two Kings on the green, faint behind the words.
const CROWNING_ART = '<span class="mode-art h2h-banner" aria-hidden="true"></span>';

// Duos: the user's banner of three Kings crouched reading the line while the fourth putts.
const FACEOFF_ART = '<span class="mode-art duos-banner" aria-hidden="true"></span>';

// ---------- Casual mode boxes: the user's laid-back Kings, faint like the Ranked art ----------
const CHILL_H2H_ART = '<span class="mode-art casual-h2h" aria-hidden="true"></span>';
const CHILL_DUOS_ART = '<span class="mode-art casual-duos" aria-hidden="true"></span>';

/** Ranked or Casual → pick Head-to-Head / 1v1v1 or Duos. */
function viewModes(kind) {
  const ranked = kind === 'ranked';
  // Ranked is unlocked for a look: the game set-up opens, and plays like casual until accounts are switched on.
  const r = ranked ? ' data-ranked="1"' : '';
  const h2h = `data-action="new-game" data-mode="group"${r}`;
  const duos = `data-action="new-game" data-mode="coop"${r}`;
  const lock = '';
  const soon = '';
  const casualFine = ranked ? '' : '<span class="choice-fine">*Casual matches do not affect rank (Elo) or win %</span>';
  return `${topbar(logoHtml('top-logo', ranked ? 'K.O.G. Ranked' : 'K.O.G. Casual'))}
  <main class="page">
    ${ranked ? `<p class="muted small">Ranked preview: until accounts are switched on, a ranked game plays like a casual one and doesn’t change anyone’s rank.</p>` : ''}
    <div class="play-choices modes ${ranked ? 'ranked' : 'casual'}">
      <button class="choice primary art-mode" ${h2h}>${lock}
        ${ranked ? CROWNING_ART : CHILL_H2H_ART}
        <span class="choice-ico">${ICON.person}</span>
        <span class="choice-title">${ranked ? 'Head-to-Head / 1v1v1' : 'Solo / Head-to-Head / 1v1v1'}${soon}</span>
        <span class="choice-sub">${ranked ? 'Dominate the competition in a head-to-head, or put your putting skills to the test in a 1v1v1' : 'Practice your putting solo, play a chill match with an opponent in a H2H, or get the juices flowing in a casual 1v1v1.'}</span>${casualFine}
      </button>
      <button class="choice art-mode" ${duos}>${lock}
        ${ranked ? FACEOFF_ART : CHILL_DUOS_ART}
        <span class="choice-ico">${ICON.people}</span>
        <span class="choice-title">Duos · 2 vs 2${soon}</span>
        <span class="choice-sub">${ranked ? 'Team up with any rank. Each of you gains or loses ranked Elo independently.' : 'Team up with a friend or stranger without the risk of losing Elo.'}</span>${casualFine}
      </button>
    </div>
    ${ranked ? `<div class="rk-menu">
      <button class="choice wide-choice rk-menu-btn" data-action="nav" data-view="ranked-how" data-back="ranked-modes">
        <span class="choice-ico">${ICON.card}</span>
        <span class="choice-text"><span class="choice-title">How Ranked Works</span><span class="choice-sub">Ranked matches require account verification. This helps preserve the integrity of the game.</span></span>
      </button>
      ${findMatchBtn('ranked-modes')}
    </div>` : ''}
    ${ranked ? currentRankPanel() : ''}
  </main>`;
}

/** Find Match / Post Match: on the home screen (under Ranked and Casual) and inside the Ranked menu. */
function findMatchBtn(back) {
  return `<button class="choice wide-choice rk-menu-btn lfg-btn" data-action="nav" data-view="lfg" data-back="${back}">
        <span class="choice-ico">${ICON.target}</span>
        <span class="choice-text"><span class="choice-title">Find Match / Post Match</span><span class="choice-sub">Play ranked against golfers near you</span></span>
      </button>`;
}

// ---------- FAQ ----------
const FAQ = [
  ['What do I need to play?',
    '<p>A practice green, your putter, and for each player <b>3 golf balls</b>: 2 that look alike (your birdie balls) and 1 that looks clearly different (your par ball). You also need a <b>tee</b> each to use as a marker, plus one more to flip. In Duos, each team brings 4 balls: 3 birdie balls and 1 par ball.</p><p>One phone keeps score for everyone. Ranked matches need a verified account.</p>'],
  ['How do I choose which hole to play at?',
    '<p>Any hole on the practice green works. All the markers for a round go around <b>the same hole</b>. In Round 1, whoever the opening tee flip did <b>not</b> point at chooses the hole. After that, the leader (lowest total) may move play to a different hole before the <span class="d-M">Medium</span> and <span class="d-L">Long</span> rounds. Tied for the lead? Stay where you are.</p><p>Pick a hole with some open green around it, away from other golfers, so everyone has room to set their markers.</p>'],
  ['My putt stopped short and it’s in the way of my next putt. What do I do?',
    '<p>Mark it and lift it. Set a coin or a tee right behind the ball, pick the ball up, and putt your next one. Put it back on the mark afterwards if you still need it there. Do the same if your ball is in someone else’s line: they can always ask you to mark it.</p>'],
  ['In the Eagle round, someone is using one of the two holes we’d pick from. What now?',
    '<p>In the Eagle round you choose between the two holes furthest from the tossed ball. If one of them is taken by other golfers, use the <b>next furthest open hole</b> as your second choice. If both are taken, toss the ball again.</p><p>A practice green is shared, so wait a moment or move on politely. Never putt through someone else’s game.</p>'],
  ['What happens to my rank if my opponent doesn’t show up?',
    '<p>Nothing happens to yours. If a player hasn’t checked in 15 minutes after the start time, it counts as a <b>no-show</b>: the match is cancelled, you lose no rank, and your post can go straight back up. The player who didn’t show loses rank points. Cancelling inside the last hour costs them the same, so it’s never worth ghosting.</p>'],
  ['Does a casual game change my rank?',
    '<p>No. Casual games never touch your rank (Elo) or your win %. Only ranked matches do.</p>'],
  ['Do we need to measure the distances?',
    '<p>No. Each round has a closest and a furthest spot a marker can go. Eyeball it and trust your judgment: a putter is about 3 feet long if you want a quick check.</p>'],
  ['Who keeps score?',
    '<p>One phone can keep score for the whole group. In ranked play each player scores their own balls and the other side confirms each round on their phone, so every result is agreed by both.</p>'],
];
function viewFaq() {
  return `${topbar('FAQ', 'home')}
  <main class="page faq-page">
    ${FAQ.map(([q, a]) => `<details class="faq-item"><summary>${q}</summary><div class="faq-a">${a}</div></details>`).join('')}
    <button class="btn wide" data-action="nav" data-view="rules">Full rules: How to play</button>
  </main>`;
}

// ---------- ranked: how it works, find match / post match ----------
function viewRankedHow() {
  return `${topbar('How Ranked Works', ui.params.back || 'ranked-modes')}
  <main class="page lf-page">${LF.howHtml(ui.howTab || '1v1', ui.howSlide || 0)}</main>`;
}
const lfgState = () => ui.lfg || (ui.lfg = { tab: 'find', show: 'all', miles: 50, near: 0, pick: null, step: 0, outcome: 'show', mine: null, form: LF.newForm() });
function viewLfg() {
  const st = lfgState();
  if (st.pick) {
    const post = LF.postById(st.pick);
    return `${topbar('Ranked challenge', 'lfg')}
    <main class="page lf-page">${LF.challengeHtml(post, st)}</main>`;
  }
  const tabs = `<div class="seg-wide lf-tabs" role="group" aria-label="Find or post">
    <button class="seg-opt" data-action="lfg-tab" data-v="find" aria-pressed="${st.tab === 'find'}">Find Match</button>
    <button class="seg-opt" data-action="lfg-tab" data-v="post" aria-pressed="${st.tab === 'post'}">Post Match</button></div>`;
  return `${topbar('Find / Post Match', ui.params.back || 'ranked-modes')}
  <main class="page lf-page">${tabs}${st.tab === 'post' ? LF.postHtml(st.form) : LF.findHtml(st)}</main>`;
}

/**
 * "Current rank" on the Ranked screen: your rank big in the middle with your Elo, and the two
 * ranks you're pinched between on either side (smaller), so you can see how far the next rank
 * is and how close you are to dropping. Signed out, it shows an example.
 */
function currentRankPanel() {
  const pf = A.accountsAvailable() && A.currentUser() ? ui.profile : null;
  const example = !pf;
  const mmr = example ? 1447 : pf.ranked_mmr;
  const idx = example ? RK.rankFor(mmr).index : pf.ranked_rank_index;
  const head = `<div class="section-head"><h2>Current rank</h2>${example ? '<span class="muted small">Example</span>' : ''}</div>`;
  if (idx == null || mmr == null) {
    return `${head}<section class="card cur-rank unranked">
      <div class="cr-mid">${rankBadge(null, 64)}<div class="cr-name">Unranked</div><div class="cr-elo">Finish ${RK.PLACEMENT_MATCHES} placement matches</div></div>
    </section>`;
  }
  const cur = RK.RANKS[idx];
  const below = RK.RANKS[idx - 1] || null;
  const above = RK.RANKS[idx + 1] || null;
  const dropAt = cur.min - RK.DEMOTION_BUFFER; // you only drop once you're this far under the floor
  const toUp = above ? above.min - mmr : null;
  const toDrop = below ? mmr - dropAt + 1 : null;
  const side = (r, cls, label, sub) => r
    ? `<div class="cr-side ${cls}">${rankBadge(r, 42)}<div class="cr-side-name">${r.name}</div><div class="cr-side-elo">${label}</div><div class="cr-gap">${sub}</div></div>`
    : `<div class="cr-side ${cls} cr-end"><div class="cr-side-name">${cls === 'down' ? 'Bottom of the ladder' : 'Top of the ladder'}</div></div>`;
  const low = Math.max(cur.min, dropAt);
  const pos = above ? Math.min(100, Math.max(0, ((mmr - low) / (above.min - low)) * 100)) : 100;
  return `${head}<section class="card cur-rank">
    <div class="cr-row">
      ${side(below, 'down', `Under ${dropAt} Elo`, `▼ ${toDrop} to drop`)}
      <div class="cr-mid">${rankBadge(cur, 64)}<div class="cr-name">${cur.name}</div><div class="cr-elo">${mmr} Elo</div></div>
      ${side(above, 'up', `${above ? above.min : ''} Elo`, `▲ ${toUp} to go`)}
    </div>
    ${above ? `<div class="cr-bar" role="img" aria-label="${toUp} Elo to ${above.name}"><span style="width:${pos.toFixed(0)}%"></span></div>` : ''}
    ${example ? '<p class="muted small cr-note">Sign in and play ranked to see your own.</p>' : ''}
  </section>
  <button class="btn wide ranks-btn" data-action="ranks-open">${rankBadge(RK.RANKS[RK.RANKS.length - 1], 22)} View all ranks</button>`;
}

/** Window listing every win % ball, best first, with the win % each needs; the tapped player's is marked. */
function winBallsHtml() {
  const o = ui.winBalls || {};
  const rows = WR.LEVELS.map((l, i) => `<li class="${i === o.index ? 'me' : ''}">
      ${WR.winBall(l, 30, '', o.suit || WR.mySuit() || 'spades')}<span class="rc-name">${l.name}${i === o.index ? ` <em>${esc(o.who || 'them')}</em>` : ''}</span><span class="rc-elo">${l.min === null ? `first ${WR.MIN_RANKED_GAMES} matches` : `${l.min}%+`}</span>
    </li>`).join('');
  return `<div class="modal-backdrop" data-action="winballs-close"></div>
  <div class="modal ranks-pop" role="dialog" aria-modal="true" aria-labelledby="wb-title">
    <div class="ranks-head"><h2 id="wb-title">Win % balls</h2><span class="muted small">Ranked win %</span></div>
    <ol class="ranks-list">${rows}</ol>
    <p class="muted small">The ball shows a player's ranked win % across every season, in their House's suit. It takes a color after ${WR.MIN_RANKED_GAMES} ranked matches.</p>
    <button class="btn primary" data-action="winballs-close">Close</button>
  </div>`;
}
/** Window listing every rank, top to bottom, with the Elo range for each; yours is highlighted. */
function ranksChartHtml() {
  const pf = A.accountsAvailable() && A.currentUser() ? ui.profile : null;
  // Opened from someone's player card: their rank is the one marked.
  const them = ui.ranksChart && typeof ui.ranksChart === 'object' ? ui.ranksChart : null;
  const mine = them ? them.index : pf ? pf.ranked_rank_index : RK.rankFor(1447).index;
  const range = (r) => (r.min === -Infinity ? `Under ${RK.RANKS[1].min}` : r.max === Infinity ? `${r.min}+` : `${r.min}–${r.max}`);
  const rows = RK.RANKS.slice().reverse().map((r) => `<li class="${r.index === mine ? 'me' : ''} tier-${r.tier}">
      ${rankBadge(r, 30)}<span class="rc-name">${r.name}${r.index === mine ? ` <em>${them ? esc(them.who || 'them') : pf ? 'you' : 'example'}</em>` : ''}</span><span class="rc-elo">${range(r)}</span>
    </li>`).join('');
  return `<div class="modal-backdrop" data-action="ranks-close"></div>
  <div class="modal ranks-pop" role="dialog" aria-modal="true" aria-labelledby="ranks-title">
    <div class="ranks-head"><h2 id="ranks-title">All ranks</h2><span class="muted small">Elo</span></div>
    <ol class="ranks-list">${rows}</ol>
    <p class="muted small">Everyone starts at ${RK.START_MMR} Elo, and the ${RK.PLACEMENT_MATCHES} placement matches move you fast from there. You drop a rank only once you're ${RK.DEMOTION_BUFFER} Elo under its floor.</p>
    <button class="btn primary" data-action="ranks-close">Close</button>
  </div>`;
}

function addPlayerForm(disabled) {
  return `<form class="add-row" data-form="add-player">
    <input name="name" placeholder="New player name" maxlength="20" autocomplete="off" enterkeyhint="done" aria-label="New player name" ${disabled ? 'disabled' : ''}>
    <button class="btn" ${disabled ? 'disabled' : ''}>Add</button>
  </form>`;
}

function viewNew() {
  const d = ui.draft;
  const coop = d.mode === 'coop';
  const max = coop ? R.COOP_PLAYERS : R.MAX_PLAYERS;
  const full = d.selected.length >= max;
  const chips = db.players
    .map((p) => {
      const i = d.selected.indexOf(p.id);
      return `<button class="chip ${i >= 0 ? 'on' : ''}" data-action="toggle-player" data-pid="${p.id}" ${i < 0 && full ? 'disabled' : ''} aria-pressed="${i >= 0}">
        ${i >= 0 ? `<b class="chip-n">${i + 1}</b>` : ''}${esc(p.name)}${p.card ? `<img class="chip-card" src="${playerCardSrc(p)}" alt="">` : ''}</button>`;
    })
    .join('');
  const n = d.selected.length;
  const ready = coop ? n === R.COOP_PLAYERS : n >= (d.ranked ? 2 : 1); // ranked Head-to-Head is 2 or 3 players, no solo
  const live = SYNC && n > 1;
  const startLabel = ui.goingLive ? 'Going live…'
    : coop ? (n < R.COOP_PLAYERS ? `Pick ${R.COOP_PLAYERS - n} more` : live && d.live ? 'Start live Duos game' : 'Start Duos game')
    : n === 0 ? 'Pick who’s playing'
    : n === 1 ? (d.ranked ? 'Pick 1 more' : 'Start solo game')
    : live && d.live ? 'Start live game' : 'Start game';
  const name = (id) => esc((db.players.find((x) => x.id === id) || { name: '?' }).name);
  let teams = '';
  if (coop && n === R.COOP_PLAYERS) {
    const [t1, t2] = coopPairs(d);
    teams = `<section class="card teams">
      <div class="team-row">
        <div class="team team-red">${teamCards(0)}<div class="eyebrow">Team 1</div><b>${name(t1[0])} &amp; ${name(t1[1])}</b></div>
        <span class="vs">vs</span>
        <div class="team team-black">${teamCards(1)}<div class="eyebrow">Team 2</div><b>${name(t2[0])} &amp; ${name(t2[1])}</b></div>
      </div>
      <button class="btn small-btn" data-action="switch-pairs">Switch teammates</button>
    </section>`;
  }
  return `${topbar(`${d.ranked ? 'Ranked · ' : ''}${coop ? 'Duos · 2 vs 2' : d.ranked ? 'Head-to-Head / 1v1v1' : 'Solo / Head-to-Head / 1v1v1'}`, d.ranked ? 'ranked-modes' : 'casual-modes')}
  <main class="page">
    ${d.ranked ? '<p class="irl-note small ranked-note"><b>Ranked preview.</b> Accounts aren’t switched on yet, so this game plays like a casual one and won’t change anyone’s rank.</p>' : ''}
    <label class="field">
      <span>Course <em>(optional)</em></span>
      <input id="course" data-bind="course" value="${esc(d.course)}" placeholder="Where are you playing?" autocomplete="off">
    </label>
    ${coop ? `<p class="muted small coop-note">Teammates split each set’s 4 balls, two each, and the par ball switches teammates at every marker. The app shows whose ball is whose.</p>` : ''}
    <section class="irl-note small bring">
      <p><b>${coop ? 'Each team needs 4 balls:</b> 3 birdie balls' : 'Each player needs 3 balls:</b> 2 birdie balls'} and 1 par ball that looks clearly different from them. For example:</p>
      ${parBallExamples(coop ? 3 : 2)}
      <p><b>Tees:</b> 1 per ${coop ? 'team' : 'player'} to use as your marker, plus 1 to flip${coop ? ' (3 in all)' : n > 1 ? ` (${n + 1} in all)` : ''}.</p>
    </section>
    <div class="section-head"><h2>Who’s playing?</h2><span class="muted">${n}/${max}</span></div>
    ${db.players.length ? `<div class="chips">${chips}</div>` : '<p class="muted">Add everyone who’s playing.</p>'}
    ${addPlayerForm(full)}
    ${(() => {
      const noCard = d.selected.map((id) => db.players.find((x) => x.id === id)).filter((x) => x && !x.card);
      return n > 1 && noCard.length ? `<p class="muted small cp-hint">Set everyone’s card to collect it when the game ends: ${noCard.map((x) => `<button class="link inline" data-action="cp-open" data-pid="${x.id}">${esc(x.name)}</button>`).join(', ')}</p>` : '';
    })()}
    ${coop && n < R.COOP_PLAYERS ? '<p class="muted small">Pick 4 players. You can switch teammates after.</p>' : ''}
    ${!coop && full ? '<p class="muted small">Playing as a foursome? <button class="link inline" data-action="switch-coop">Try Duos</button>: it splits the balls so the game runs about twice as fast.</p>' : ''}
    ${teams}
    ${live ? `<label class="switch-row">
      <input type="checkbox" id="live" data-bind="live" ${d.live ? 'checked' : ''}>
      <span><b>Live game</b><span class="muted small">Everyone scores on their own phone and sees the same game.</span></span>
    </label>` : ''}
  </main>
  <footer class="dock">
    <button class="btn primary big" data-action="start-game" ${ready && !ui.goingLive ? '' : 'disabled'}>${startLabel}</button>
  </footer>`;
}

function viewJoin() {
  const j = ui.join;
  return `${topbar('Join a game')}
  <main class="page">
    <p>Enter the 6-character code from the phone that started the game. It’s on their <b>Live</b> button.</p>
    <form class="join-form" data-form="join">
      <input id="join-code" name="code" class="code-input" value="${esc(j.code)}" maxlength="7" placeholder="ABC123" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" aria-label="Game code">
      <button class="btn primary big" ${j.busy ? 'disabled' : ''}>${j.busy ? 'Joining…' : 'Join game'}</button>
    </form>
    ${j.error ? `<p class="error" role="alert">${esc(j.error)}</p>` : ''}
  </main>`;
}

function viewWhoami() {
  const g = activeGame();
  if (!g?.sync) return viewHome();
  const me = g.sync.me;
  const list = R.people(g)
    .map((p) => `<button class="rank-btn ${me === p.id ? 'on' : ''}" data-action="set-me" data-pid="${p.id}"><span class="rank-name">${esc(p.name)}</span>${ICON.chevron}</button>`)
    .join('');
  return `${topbar(`Game ${g.sync.code}`, 'game')}
  <main class="page">
    <p class="prompt">Which player are you?</p>
    <div class="rank-list">${list}</div>
    <button class="btn ghost wide" data-action="set-me" data-pid="">I’m just following along</button>
    <p class="muted small center">This phone opens to your sets first. You can still score anyone.</p>
  </main>`;
}

function viewShare() {
  const g = activeGame();
  if (!g) return viewHome();
  if (!g.sync) {
    return `${topbar('Play live', 'game')}
    <main class="page">
      <section class="card">
        <p><b>Everyone scores on their own phone.</b> Taps show up on every phone in a couple of seconds, and the King, putting order and leaderboard stay in step.</p>
        <p class="muted small">You’ll get a 6-character code for the others to join with.</p>
      </section>
      <button class="btn primary big wide" data-action="go-live" ${ui.goingLive ? 'disabled' : ''}>${ui.goingLive ? 'Going live…' : 'Go live'}</button>
    </main>`;
  }
  const code = g.sync.code;
  const me = g.sync.me;
  const status = {
    live: 'Live: changes show on every phone.',
    saving: 'Saving your latest taps…',
    offline: 'No connection. Your taps are saved on this phone and will send when you’re back in signal.',
  }[ui.sync];
  const chips = R.people(g)
    .map((p) => `<button class="chip ${me === p.id ? 'on' : ''}" data-action="set-me-here" data-pid="${p.id}" aria-pressed="${me === p.id}">${esc(p.name)}</button>`)
    .join('');
  return `${topbar('Live game', 'game')}
  <main class="page">
    <section class="code-card">
      <div class="eyebrow">Join this game</div>
      <div class="qr-wrap">${qrSvg(inviteLink(code), { label: `QR code to join game ${code}` })}</div>
      <p class="qr-note"><b>Scan to join:</b> the others point their phone’s camera here.</p>
      <div class="code" aria-label="${code.split('').join(' ')}">${code}</div>
      <p class="muted small">Or they tap <b>Join a game</b> and enter this code, or open your invite link.</p>
      <div class="row-btns">
        <button class="btn primary" data-action="share-invite">Share invite</button>
        <button class="btn" data-action="copy-code">Copy code</button>
      </div>
    </section>
    <p class="sync-status ${ui.sync}" role="status"><span class="pill-dot" aria-hidden="true"></span>${status}</p>
    <div class="section-head"><h2>This phone is</h2></div>
    <div class="chips">${chips}<button class="chip ${!me ? 'on' : ''}" data-action="set-me-here" data-pid="" aria-pressed="${!me}">Just watching</button></div>
  </main>
  <footer class="dock"><button class="btn primary big" data-action="nav" data-view="game">Back to the game</button></footer>`;
}

/** Opening tee flip: tap who the tee pointed at (the KOG for Round 1); with three players, flip again for who putts first. */
function viewToss(g) {
  const [king, first] = ui.toss;
  const units = g.players; // players, or the two teams in co-op
  const coop = R.isCoop(g);
  const three = units.length > 2;
  const firstId = three ? first : units.find((p) => p.id !== king)?.id;
  const done = Boolean(king && firstId);
  const list = units
    .map((p) => {
      const isKing = p.id === king;
      const isFirst = king && p.id === firstId;
      const pickable = !king || (three && !first && !isKing);
      return `<button class="rank-btn ${isKing || isFirst ? 'on' : ''}" data-action="toss-pick" data-pid="${p.id}" ${pickable ? '' : 'disabled'}>
        <span class="rank-name">${esc(p.name)}</span>
        ${isKing ? `<span class="tag gold">${ICON.crown} KOG</span>` : ''}
        ${isFirst ? '<span class="tag">Putts first</span>' : ''}
      </button>`;
    })
    .join('');
  const next = !king
    ? `<p class="prompt">Who is the tee pointing at?</p>`
    : three && !first
      ? `<p class="prompt">Flip again between the other two. Who is it pointing at now?</p>`
      : '';
  const who = (id) => `<b>${esc(playerName(g, id))}</b>`;
  return `${topbar('Flip a tee', 'home', gameRight(g))}
  <main class="page">
    <section class="card">
      <ol class="steps">
        <li>Someone flips a tee onto the green.</li>
        <li>Whoever the pointy end points at is the <b>KOG</b> for Round 1 and sets the markers.</li>
        <li>${three ? 'Flip again between the other two: whoever it points at putts first.' : `The other ${coop ? 'team' : 'player'} putts first.`}</li>
      </ol>
      ${g.sync ? '<p class="muted small">Only one phone needs to do this.</p>' : ''}
    </section>
    ${htpOpenBtn()}
    ${next}
    <div class="rank-list">${list}</div>
    <p class="muted small center">Pointing between two? Flip it again.</p>
    ${done ? `<section class="card callout">${ICON.crown}<div>${who(king)} ${coop ? 'are' : 'is'} the KOG for Round 1 and ${coop ? 'set' : 'sets'} the markers. ${who(firstId)} ${coop ? 'putt' : 'putts'} first.</div></section>` : ''}
  </main>
  <footer class="dock row">
    <button class="btn" data-action="toss-reset" ${king ? '' : 'disabled'}>Reset</button>
    <button class="btn primary" data-action="toss-confirm" ${done ? '' : 'disabled'}>Start Round 1</button>
  </footer>`;
}
const ordinal = (n) => ['', '1st', '2nd', '3rd', '4th'][n] || `${n}th`;

function pickActive(g, idx) {
  const st = g.stages[idx];
  if (ui.activeStage !== `${g.id}:${idx}`) {
    ui.activeStage = `${g.id}:${idx}`;
    ui.activePid = null;
  }
  if (!st.order.includes(ui.activePid)) {
    const me = meUnit(g);
    ui.activePid = me && st.order.includes(me) && !R.playerDone(g, idx, me) ? me : st.order.find((pid) => !R.playerDone(g, idx, pid)) ?? st.order[0];
  }
  return ui.activePid;
}

function ballLabel(type, j) {
  if (type === 'par') return 'Par ball';
  return `${type === 'eagle' ? 'Eagle' : 'Birdie'} ball ${j + 1}`;
}

function ballRow(type, j, k, putts, owner = null) {
  const sc = R.ballScore(type, putts);
  const made = putts === 1;
  const missed = putts >= 2;
  const a = `data-k="${k}" data-j="${j}"`;
  return `<div class="ball ${putts != null ? 'is-set' : ''}">
    <div class="ball-main">
      <span class="dot ${type}" aria-hidden="true"></span>
      <span class="ball-label">${ballLabel(type, j)}${owner ? `<span class="ball-owner ${owner.cls}">${esc(owner.name)}</span>` : ''}</span>
      <div class="seg" role="group" aria-label="${ballLabel(type, j)}${owner ? `, ${esc(owner.name)}` : ''}">
        <button class="seg-btn in ${made ? 'on' : ''}" aria-pressed="${made}" data-action="ball" ${a} data-v="in">In</button>
        <button class="seg-btn miss ${missed ? 'on' : ''}" aria-pressed="${missed}" data-action="ball" ${a} data-v="miss">Miss</button>
      </div>
      <span class="ball-score">${sc === null ? '' : scoreTag(sc)}</span>
    </div>
    ${missed ? `<div class="holeout">
      <span class="muted small">Holed out in</span>
      <div class="stepper">
        <button data-action="ball" ${a} data-v="dec" ${putts <= 2 ? 'disabled' : ''} aria-label="One fewer putt">−</button>
        <span class="stepper-val">${putts} putts</span>
        <button data-action="ball" ${a} data-v="inc" aria-label="One more putt">+</button>
      </div>
    </div>` : ''}
  </div>`;
}

function quickPicker(def, k, e) {
  const min = R.minSetScore(def, e.balls.length);
  const vals = Array.from({ length: 8 }, (_, i) => min + i);
  if (e.score != null && !vals.includes(e.score)) vals.push(e.score);
  const chips = vals
    .map((x) => `<button class="qchip ${x === e.score ? 'on' : ''}" data-action="quick" data-k="${k}" data-v="${x}" aria-pressed="${x === e.score}">${fs(x)}</button>`)
    .join('');
  return `<div class="quick">
    <div class="qchips">${chips}<button class="qchip more" data-action="quick-more" data-k="${k}" aria-label="Higher score">+</button></div>
    <p class="muted small">Typed-in set scores count toward totals but not toward ball-by-ball stats.</p>
  </div>`;
}

function setBlock(def, k, e, owners = null, g = null) {
  const types = R.ballTypes(def, e.balls.length);
  const sc = R.setScore(e, types);
  const d = def.sets[k] && R.DISTANCES[def.sets[k]];
  const title = def.kind === 'eagle' ? 'Eagle balls' : `${g && R.perPlayer(g) ? 'Marker' : 'Set'} ${k + 1} · ${dn(d.key)}`;
  const sub = def.kind === 'eagle' ? '−2 if holed, then −1, E…' : d.range;
  const body = e.mode === 'quick' ? quickPicker(def, k, e) : e.balls.map((p, j) => ballRow(R.typeAt(types, j), j, k, p, owners && owners[j])).join('');
  return `<section class="set ${sc !== null ? 'complete' : ''}">
    <div class="set-head">
      <div><div class="set-title">${title}</div><div class="muted small">${sub}</div></div>
      ${scoreTag(sc, 'big')}
    </div>
    ${body}
    <button class="link" data-action="toggle-mode" data-k="${k}">${e.mode === 'quick' ? 'Score ball by ball' : 'Enter set score instead'}</button>
  </section>`;
}

/** The main game: where the markers go and who putts, in place of the old "KOG sets the markers" card. */
function markerCard(g, idx) {
  const st = g.stages[idx];
  const def = R.stageDef(st);
  const solo = g.players.length === 1;
  const coop = R.isCoop(g);
  const nm = (id) => `<b>${esc(playerName(g, id))}</b>`;
  if (def.kind === 'eagle') {
    const leader = st.kingId;
    const [first, ...rest] = st.order;
    const middle = rest.slice(0, -1);
    const cb = st.countback;
    return `<section class="king-card">
      <div class="king-crown">🦅</div>
      <div class="king-body">
        <div class="king-label">${solo ? 'The Eagle round:' : 'The leader tosses the ball:'}</div>
        <div class="king-name">${solo ? 'Toss a ball onto the green' : esc(playerName(g, leader))}</div>
        <div class="muted small">${solo ? 'Putt from where it lands to one of the two holes furthest from it.' : `${nm(first)} ${coop ? 'pick' : 'picks'} between the two holes furthest from where it lands and ${coop ? 'putt' : 'putts'} first${middle.length ? `, then ${middle.map(nm).join(', ')}` : ''}. ${nm(leader)} ${coop ? 'putt' : 'putts'} last.`}</div>
        <div class="muted small">${coop ? '4 Eagle balls per team, two per teammate.' : '3 Eagle balls each.'} −2 if it drops, −1 if the next putt does.</div>
        ${cb ? `<p class="cb-note">Tied at ${fs(cb.total)}: ${nm(leader)} ${cb.flip ? 'won the tee flip for the lead' : 'leads on countback'}. <button class="link" data-action="countback-open">What’s countback?</button></p>` : ''}
      </div>
    </section>`;
  }
  const d = def.sets[0];
  const n = st.entries[st.order[0]].length;
  const names = st.order.map(nm);
  return `<section class="king-card">
    <div class="king-crown">${ICON.flagDark}</div>
    <div class="king-body">
      <div class="king-label">${solo ? 'Your markers:' : st.noMarker ? `${st.order.filter((id) => id !== st.noMarker).map(nm).join(' and ')} set one each:` : `One marker per ${coop ? 'team' : 'player'}:`}</div>
      <div class="king-name">${n} markers · ${dn(d)} ${R.DISTANCES[d].range}</div>
      ${st.noMarker ? `<div class="muted small">${nm(st.noMarker)} sets none (${idx === 0 ? 'putts first' : 'furthest behind'}) but putts at both.</div>` : ''}
      ${g.checks ? `<div class="muted small">Everyone putts each marker before moving on, all around the same hole. ${coop ? 'The other team scores you' : 'The other player scores you'}; you check it and submit.</div>`
      : `<div class="muted small">${solo ? 'Putt a set at each marker.' : `${names[0]} ${coop ? 'putt' : 'putts'} a set at every marker, then ${names.slice(1).join(', then ')}.`} All around the same hole.</div>`}
    </div>
  </section>`;
}

/** Three players, two markers: who sets none this round, said before the flip. */
function noMarkerLine(g, idx, who) {
  if (idx === 0) return 'Whoever putts first leads off at the second putter’s marker, so they set none.';
  const last = R.trailingAfter(g, idx - 1);
  return last.length === 1
    ? `${who(last[0])} is furthest behind, so they set no marker.`
    : `${last.map(who).join(' and ')} are tied for last: whichever of them putts first sets no marker.`;
}

/** Three players, two markers: whose marker each one is and who leads off there. */
function twoMarkerPlan(g, idx, order, who) {
  const none = R.noMarkerOf(g, idx, order);
  const lines = [0, 1].map((k) => {
    const o = R.markerOrderOf(order, none, k);
    return `Marker ${k + 1} is ${who(o[1])}’s: ${who(o[0])} leads off, then ${who(o[1])}, then ${who(o[2])}.`;
  });
  return `${who(none)} sets no marker. ${lines.join(' ')}`;
}

/** Tee flip: a player (or team) to tap, shown as their player card (a team: both teammates' cards). */
function pickCard(g, id, { on = false, disabled = false, tag = '', gold = true } = {}) {
  const coop = R.isCoop(g);
  const members = coop ? g.teams[id] || [] : [g.players.find((p) => p.id === id)];
  return `<button class="pick-card${on ? ' on' : ''}${coop ? ' team' : ''}" data-action="toss-pick" data-pid="${id}" ${disabled ? 'disabled' : ''} aria-pressed="${on}" aria-label="${esc(playerName(g, id))}">
    ${coop ? `<span class="pick-team">${esc(playerName(g, id))}</span>` : ''}
    ${members.map((m) => scPlayerCard(g, m)).join('')}
    ${tag ? `<span class="tag${gold ? ' gold' : ''} pick-tag">${tag}</span>` : ''}
  </button>`;
}
/** Start of a game: How to play opens on top of this screen (closing it comes straight back here). */
const htpOpenBtn = () => `<button class="htp-open-btn" data-action="htp-overlay">${ICON.question || ''}<span>How to play</span></button>`;
function htpOverlayHtml() {
  return `<div class="htp-sheet" role="dialog" aria-modal="true" aria-label="How to play">
    <div class="htp-sheet-bar"><b>How to play</b><button class="htp-sheet-x" data-action="htp-overlay-close" aria-label="Close How to play">✕</button></div>
    <div class="htp-sheet-body page prose">${rulesContent()}</div>
  </div>`;
}

/** The main game: flip a tee before Rounds 1–3 (who putts first), or for the lead when countback can't settle it. */
function viewRoundFlip(g) {
  const idx = g.stages.length; // the round about to start
  const def = R.stagesFor(g)[idx];
  const coop = R.isCoop(g);
  const who = (id) => `<b>${esc(playerName(g, id))}</b>`;
  const back = idx > 0 ? '<button class="btn" data-action="flip-back">Back</button>' : '';
  if (def.kind === 'eagle') {
    const lead = R.leadAfter(g, idx - 1);
    const pick = ui.toss[0];
    const list = lead.flip
      .map((id) => pickCard(g, id, { on: pick === id, disabled: pick && pick !== id, tag: pick === id ? `${ICON.crown} Leader` : '' }))
      .join('');
    const names = lead.flip.map(who).join(lead.flip.length > 2 ? ', ' : ' and ');
    return `${topbar('Flip for the lead', 'home', gameRight(g))}
    <main class="page">
      <section class="card callout">${ICON.crown}<div>${names} are tied at <b>${fs(lead.total)}</b> and matched in every round, so countback can’t separate them.</div></section>
      <section class="card">
        <ol class="steps">
          <li>Flip a tee between them.</li>
          <li>Whoever it points at is the <b>leader</b>: they toss the ball for the Eagle round and putt last.</li>
        </ol>
        <button class="link" data-action="countback-open">What’s countback?</button>
      </section>
      <p class="prompt tee-q">Who is the tee pointing at?</p>
      <div class="pick-list">${list}</div>
    </main>
    <footer class="dock row">
      ${back}
      <button class="btn" data-action="toss-reset" ${pick ? '' : 'disabled'}>Reset</button>
      <button class="btn primary" data-action="toss-confirm" ${pick ? '' : 'disabled'}>Start ${roundName(def)}</button>
    </footer>`;
  }
  const units = g.players;
  const three = units.length > 2;
  const [first, second] = ui.toss;
  const third = three && first && second ? units.find((p) => p.id !== first && p.id !== second).id : null;
  const done = Boolean(first && (!three || second));
  const place = (id) => (id === first ? 1 : id === second || (!three && first && id !== first) ? 2 : id === third ? 3 : 0);
  const list = units
    .map((p) => {
      const n = place(p.id);
      const pickable = !first || (three && !second && p.id !== first);
      return pickCard(g, p.id, { on: Boolean(n), disabled: !pickable, tag: n ? `Putts ${ordinal(n)}` : '', gold: n === 1 });
    })
    .join('');
  const prompt = !first
    ? `<p class="prompt tee-q">Who is the tee pointing at?</p>`
    : three && !second
      ? `<p class="prompt tee-q">${who(first)} steps away. The other two flip again: who is it pointing at now?</p>`
      : '';
  const leader = idx > 0 ? R.outrightLeader(g, idx - 1) : null;
  const hole = idx === 0
    ? (three ? 'Whoever the tee never points at chooses the hole: any hole on the practice green.' : `${coop ? 'The team the tee isn’t pointing at' : 'Whoever the tee isn’t pointing at'} chooses the hole: any hole on the practice green.`)
    : leader
      ? `${who(leader)} ${coop ? 'lead' : 'leads'}, so ${coop ? 'they' : who(leader)} may move play to a different hole first. Otherwise, stay at the same hole.`
      : 'The lead is tied, so stay at the same hole.';
  const d = def.sets[0];
  const after = done ? (three ? `, then ${who(second)}, then ${who(third)}` : `, then ${who(units.find((p) => p.id !== first).id)}`) : '';
  return `${topbar(`Flip for ${roundName(def)}`, 'home', gameRight(g))}
  <main class="page">
    <section class="card">
      <ol class="steps">
        <li>Someone flips a tee onto the green. ${coop ? 'The team it points at' : 'Whoever it points at'} putts first.</li>
        ${three ? '<li>That player steps away, and the other two flip again for who putts second.</li>' : ''}
        <li>${hole}</li>
        <li>${three && R.markerCount(g) < 3 ? `${noMarkerLine(g, idx, who)} The other two each place one marker` : coop ? 'Each team places one marker' : 'Everyone places one marker'}, ${dn(d)} ${R.DISTANCES[d].range} from the hole.</li>
      </ol>
      ${g.sync ? '<p class="muted small">Only one phone needs to do this.</p>' : ''}
    </section>
    ${htpOpenBtn()}
    ${prompt}
    <div class="pick-list">${list}</div>
    <p class="muted small center">Pointing between two? Flip it again.</p>
    ${done ? `<section class="card callout">${ICON.flag}<div>${g.checks
      ? (three && R.markerCount(g) < 3
        ? twoMarkerPlan(g, idx, [first, second, third], who)
        : three
        ? `${who(first)} ${coop ? 'putt' : 'putts'} first, at ${who(second)}’s marker, then ${who(second)}, then ${who(third)}. At each marker after that, the next player leads off, so everyone leads once.`
        : `${who(first)} ${coop ? 'putt' : 'putts'} first, at ${who(units.find((p) => p.id !== first).id)}’s marker, then ${who(units.find((p) => p.id !== first).id)} ${coop ? 'putt' : 'putts'} the same marker. At the next marker, ${who(units.find((p) => p.id !== first).id)} ${coop ? 'go' : 'goes'} first.`)
      : `${who(first)} ${coop ? 'putt' : 'putts'} first: a set at every marker${after}.`}</div></section>` : ''}
  </main>
  <footer class="dock row">
    ${back}
    <button class="btn" data-action="toss-reset" ${first ? '' : 'disabled'}>Reset</button>
    <button class="btn primary" data-action="toss-confirm" ${done ? '' : 'disabled'}>Start ${roundName(def)}</button>
  </footer>`;
}

/** Countback, explained with this game's own numbers. Only shown when countback (or a flip after it) decided the lead. */
function countbackHtml(g) {
  if (!g) return '';
  const idx = g.stages.findIndex((st) => st.countback);
  const st = g.stages[idx];
  // Before the Eagle round starts (its review, or the flip when countback can't separate them).
  const ahead = !st && ['summary', 'toss'].includes(g.status) && R.perPlayer(g) && R.stagesFor(g)[g.stages.length]?.kind === 'eagle' ? R.leadAfter(g, g.stages.length - 1) : null;
  const cb = st ? st.countback : ahead && ahead.tied.length > 1 ? { tied: ahead.tied, total: ahead.total, leader: ahead.leader, decidedBy: ahead.decidedBy, flip: !ahead.leader } : null;
  if (!cb) return '';
  const upto = st ? idx - 1 : g.stages.length - 1;
  const rounds = R.stagesFor(g).slice(0, upto + 1);
  const rows = cb.tied
    .map((id) => `<tr><th>${esc(playerName(g, id))}</th>${rounds.map((_, i) => `<td class="${i === cb.decidedBy ? 'cb-hit' : ''}">${fs(R.playerStageScore(g, i, id, { partial: true }))}</td>`).join('')}<td><b>${fs(cb.total)}</b></td></tr>`)
    .join('');
  const names = cb.tied.map((id) => `<b>${esc(playerName(g, id))}</b>`).join(cb.tied.length > 2 ? ', ' : ' and ');
  const lname = cb.leader ? `<b>${esc(playerName(g, cb.leader))}</b>` : '';
  const decided = cb.flip
    ? `They matched in every round, so a tee flip decides it${cb.leader ? `: it pointed at ${lname}` : ''}.`
    : `${lname} had the better ${R.DISTANCES[rounds[cb.decidedBy].sets[0]].name} round (${roundName(rounds[cb.decidedBy])}), so ${lname} leads.`;
  return `<div class="modal-backdrop" data-action="countback-close"></div>
  <div class="modal cb-pop" role="dialog" aria-modal="true" aria-labelledby="cb-title">
    <div class="eyebrow">Tied going into the Eagle round</div>
    <h2 id="cb-title">What’s countback?</h2>
    <p>When the lead is tied going into the Eagle round, <b>countback</b> decides who leads: compare the last round (${dn('L')}), and the better score leads. Still level? Compare ${dn('M')}, then ${dn('S')}. Level in every round? Flip a tee.</p>
    <p>It only decides who tosses the ball and putts last. It never changes anyone’s score.</p>
    <p>${names} are tied at <b>${fs(cb.total)}</b>. ${decided}</p>
    <table class="stats cb-table"><thead><tr><th></th>${rounds.map((d) => `<th>${dn(d.sets[0])}</th>`).join('')}<th>Total</th></tr></thead><tbody>${rows}</tbody></table>
    <button class="btn primary big" data-action="countback-close">Got it</button>
  </div>`;
}

function viewPlay(g) {
  const idx = R.currentStageIdx(g);
  const st = g.stages[idx];
  const def = R.stageDef(st);
  const active = pickActive(g, idx);
  const t = R.totals(g);
  const solo = g.players.length === 1;
  const me = meUnit(g);
  const coop = R.isCoop(g);

  const turns = st.order
    .map((pid, i) => {
      const sc = R.playerStageScore(g, idx, pid, { partial: true });
      const done = R.playerDone(g, idx, pid);
      const theme = R.isCoop(g) ? TEAM_THEMES[Object.keys(g.teams).indexOf(pid)].cls : '';
      return `<button class="turn ${theme} ${pid === active ? 'active' : ''} ${done ? 'done' : ''}" data-action="select-player" data-pid="${pid}" aria-pressed="${pid === active}">
        <span class="turn-n">${i + 1}</span>
        <span class="turn-name">${pid === st.kingId && !solo ? ICON.crown : ''}${esc(playerName(g, pid))}${pid === me ? ' <em class="you">you</em>' : ''}</span>
        <span class="turn-score">${done ? fs(sc) : sc !== null ? `${fs(sc)}…` : '—'}</span>
      </button>`;
    })
    .join('');

  const entries = st.entries[active];
  const setsDone = entries.filter((e) => R.setScore(e, R.ballTypes(def, e.balls.length)) !== null).length;
  const complete = R.stageComplete(g, idx);
  const ai = st.order.indexOf(active);
  const nextPid = [...st.order.slice(ai + 1), ...st.order.slice(0, ai)].find((pid) => !R.playerDone(g, idx, pid));

  let dock;
  if (complete) dock = `<button class="btn primary big" data-action="finish-stage">Finish ${roundName(def)}</button>`;
  else if (R.playerDone(g, idx, active) && nextPid) dock = `<button class="btn primary big" data-action="select-player" data-pid="${nextPid}">Next: ${esc(playerName(g, nextPid))} ${ICON.chevron}</button>`;
  else if (def.kind === 'eagle' && entries[0].mode === 'balls') dock = `<button class="btn big" disabled>${entries[0].balls.filter((p) => p != null).length} of ${entries[0].balls.length} balls scored</button>`;
  else {
    const word = R.perPlayer(g) ? 'marker' : 'set';
    dock = `<button class="btn big" disabled>${setsDone} of ${entries.length} ${word}${entries.length === 1 ? '' : 's'} scored</button>`;
  }

  return `${entryBar(stageTitle(def, g))}
  <main class="page">
    ${requestsPanel(g)}
    ${def.kind === 'eagle' ? `<div class="banner eagle">🦅 ${isLastStage(g, idx) ? 'Final round' : 'Bonus round'}: Eagle round · ${R.perPlayer(g) ? 'leader putts last' : 'leader putts first'}</div>` : def.kind === 'special' ? `<div class="banner special">${specialTitle(def)}</div>` : ''}
    ${R.perPlayer(g) ? markerCard(g, idx) : `<section class="king-card">
      <div class="king-crown">${ICON.crown}</div>
      <div class="king-body">
        <div class="king-label">${solo ? 'Set your own markers:' : 'Marker is set by current KOG:'}</div>
        <div class="king-name">${esc(playerName(g, st.kingId))}</div>
        <div class="muted small">${markerInfo(def, g)}</div>
        ${def.kind === 'eagle' ? '' : '<div class="muted small any-hole">Around any hole on the practice green.</div>'}
      </div>
    </section>`}
    ${solo ? '' : `<div class="section-head"><h2>Putting order</h2><button class="link" data-action="show-order">Who’s up?</button></div><div class="turns">${turns}</div>`}
    <section class="player-panel">
      <div class="panel-head">
        <h2>${esc(playerName(g, active))}</h2>
        <div class="panel-score"><span class="muted small">Round</span> ${scoreTag(R.playerStageScore(g, idx, active, { partial: true }))} <span class="muted small">Total</span> ${scoreTag(t[active])}</div>
      </div>
      <p class="hint">Score each ball by its own putts. The order you clean up in doesn’t change the score.</p>
      ${coop ? `<p class="hint">Duos: each ball shows which teammate putts it.${R.perPlayer(g) && def.kind !== 'eagle' ? ' Everyone holes out their own misses: you can’t putt your partner’s ball.' : ''}</p>` : ''}
      ${entries.map((e, k) => setBlock(def, k, e, coop ? e.balls.map((_, j) => { const id = R.ballOwner(g, idx, active, k, j); return { name: personName(g, id), cls: personColor(g, id) }; }) : null, g)).join('')}
    </section>
  </main>
  <footer class="dock">${dock}</footer>`;
}

// ---------- Checked games: marker by marker, the opponent scores, the putter checks and submits ----------

/** The set on screen: the one picked, or else the first that isn't submitted yet. */
function pickTurn(g, idx, turns) {
  const key = `${g.id}:${idx}`;
  if (ui.turnStage !== key) {
    ui.turnStage = key;
    ui.turnSel = null;
    ui.fix = null;
  }
  const st = g.stages[idx];
  const sel = ui.turnSel && turns.find((x) => x.pid === ui.turnSel.pid && x.k === ui.turnSel.k);
  const cur = sel || turns.find((x) => !st.entries[x.pid][x.k].ok) || turns[turns.length - 1];
  ui.activeStage = key;
  ui.activePid = cur.pid;
  ui.turnK = cur.k;
  return cur;
}
const fixKey = (g, idx, pid, k) => `${g.id}:${idx}:${pid}:${k}`;
/** The fix being written for this set (a copy, changed on this phone only), if any. */
const draftFor = (g, idx, pid, k) => (ui.fix && ui.fix.key === fixKey(g, idx, pid, k) ? ui.fix.e : null);
const puttsText = (p) => (p === 1 ? 'In' : `${p} putts`);
/** The other player or team (two sides), or "the other side". */
function otherSide(g, unit) {
  const rest = g.players.filter((p) => p.id !== unit);
  return rest.length === 1 ? `<b>${esc(rest[0].name)}</b>` : 'the other side';
}

function viewTurns(g) {
  const idx = R.currentStageIdx(g);
  const st = g.stages[idx];
  const def = R.stageDef(st);
  const eagle = def.kind === 'eagle';
  const coop = R.isCoop(g);
  const me = meUnit(g);
  const t = R.totals(g);
  const turns = R.turnsOf(g, idx);
  const { pid, k } = pickTurn(g, idx, turns);
  const real = st.entries[pid][k];
  const fixing = draftFor(g, idx, pid, k);
  const e = fixing || real;
  const types = R.ballTypes(def, e.balls.length);
  const nm = (id) => esc(playerName(g, id));
  const b = (id) => `<b>${nm(id)}</b>`;
  const s = coop ? '' : 's'; // "Tommy putts", "Tommy & Ryan putt"

  // Every set of the round, grouped by marker.
  let n = 0;
  const chip = (tn) => {
    const en = st.entries[tn.pid][tn.k];
    const sc = R.setScore(en, R.ballTypes(def, en.balls.length));
    const on = tn.pid === pid && tn.k === k;
    const theme = coop ? TEAM_THEMES[Object.keys(g.teams).indexOf(tn.pid)].cls : '';
    const state = en.ok ? fs(sc) : en.dispute ? 'Fix sent' : sc !== null ? `${fs(sc)} · check` : '—';
    n++;
    return `<button class="turn ${theme} ${on ? 'active' : ''} ${en.ok ? 'done' : ''}" data-action="select-turn" data-pid="${tn.pid}" data-k="${tn.k}" aria-pressed="${on}">
      <span class="turn-n">${en.ok ? '✓' : n}</span>
      <span class="turn-name">${nm(tn.pid)}${tn.pid === me ? ' <em class="you">you</em>' : ''}</span>
      <span class="turn-score">${state}</span>
    </button>`;
  };
  const groups = eagle
    ? [{ head: '🦅 Eagle balls', list: turns }]
    : [...new Set(turns.map((x) => x.k))].map((kk) => ({ head: `Marker ${kk + 1} · ${nm(R.markerOwner(g, idx, kk))}’s marker`, list: turns.filter((x) => x.k === kk) }));
  const map = groups.map((gr) => `<div class="tm"><div class="tm-head">${gr.head}</div><div class="turns">${gr.list.map(chip).join('')}</div></div>`).join('');

  // Who scores and who checks. One phone: everyone looks at the same phone, and the putter submits.
  // Phones: the side that didn't score the set checks it (normally the putter, scored by an opponent).
  const complete = R.setComplete(g, idx, real);
  const nothing = real.mode === 'balls' && real.balls.every((p) => p == null);
  const selfScore = ui.selfScore === fixKey(g, idx, pid, k);
  const locked = !fixing && Boolean(real.ok || real.dispute || (me && me === pid && real.by !== me && !(selfScore && nothing)));
  const reviewer = !me || (real.by ? me !== real.by && (me === pid || real.by === pid) : me === pid);
  const scorer = real.by && real.by !== pid ? b(real.by) : otherSide(g, pid);
  const changed = fixing && (fixing.mode !== real.mode || fixing.score !== real.score || fixing.balls.some((p, j) => p !== real.balls[j]));

  let check = '';
  if (fixing) {
    check = `<section class="card setcheck">
      <h3>Fix what’s wrong</h3>
      <p class="muted small">Change the balls above to what really happened, then send it to ${scorer}. They accept your fix, or you putt those balls again.</p>
      <div class="row"><button class="btn" data-action="fix-cancel">Cancel</button><button class="btn primary" data-action="fix-send" ${changed && R.setComplete(g, idx, fixing) ? '' : 'disabled'}>Send fix</button></div>
    </section>`;
  } else if (real.ok) {
    check = `<p class="checked">✓ Submitted <button class="link" data-action="unsubmit">Change it</button></p>`;
  } else if (real.dispute) {
    const d = real.dispute;
    const again = R.disputedBalls(real);
    // "Ryan had 3 putts, you say 2 putts" on Tommy's phone; "You had 3 putts, Tommy says 2 putts" on Ryan's.
    const had = !real.by ? 'Scored' : me && me === real.by ? 'You had' : `${nm(real.by)} had`;
    const says = me && me === d.by ? 'you say' : `${nm(d.by)} ${coop ? 'say' : 'says'}`;
    const rows = d.mode === 'balls' && real.mode === 'balls'
      ? again.map((j) => `<li><b>${ballLabel(R.typeAt(types, j), j)}</b>: ${had} ${puttsText(real.balls[j])}, ${says} ${puttsText(d.balls[j])}</li>`).join('')
      : `<li><b>Set score</b>: ${had} ${fs(R.setScore(real, types))}, ${says} ${fs(R.setScore(d, types))}</li>`;
    check = me && me === d.by
      ? `<section class="card setcheck"><h3>Fix sent</h3><ul class="fixlist">${rows}</ul><p class="muted small">Waiting for ${scorer} to answer: accept your fix, or you putt ${again.length === 1 ? 'that ball' : 'those balls'} again.</p></section>`
      : `<section class="card setcheck warn">
        <h3>${nm(d.by)} ${coop ? 'say' : 'says'} it’s not right</h3>
        <ul class="fixlist">${rows}</ul>
        <p class="muted small">Agree? Use the fix. Not sure? ${nm(pid)} ${coop ? 'putt' : 'putts'} ${again.length === 1 ? 'that ball' : 'those balls'} again from the same marker, and you score ${again.length === 1 ? 'it' : 'them'}.</p>
        <div class="row"><button class="btn" data-action="fix-answer" data-v="no">Putt again</button><button class="btn primary" data-action="fix-answer" data-v="yes">Use the fix</button></div>
      </section>`;
  } else if (!complete) {
    if (me && me === pid && real.by !== me) {
      check = `<p class="hint">${scorer} ${coop ? 'score' : 'scores'} you on their phone, and your balls show up here as they go. When you finish, check them and submit.${nothing ? ` <button class="link" data-action="self-score">Score it myself</button>` : ''}</p>`;
    } else if (me && me !== pid) {
      check = real.replays && !nothing
        ? `<p class="hint">${b(pid)} ${coop ? 'putt' : 'putts'} the empty ${real.balls.filter((p) => p == null).length === 1 ? 'ball' : 'balls'} again from the same marker. Score ${real.balls.filter((p) => p == null).length === 1 ? 'it' : 'them'}, then ${b(pid)} ${coop ? 'check' : 'checks'} the set and ${coop ? 'submit' : 'submits'}.</p>`
        : `<p class="hint">You’re scoring ${b(pid)}. Then ${b(pid)} ${coop ? 'check' : 'checks'} it and ${coop ? 'submit' : 'submits'}.</p>`;
    } else {
      check = `<p class="hint">Score each ball as it goes. Then ${b(pid)} ${coop ? 'check' : 'checks'} it and ${coop ? 'submit' : 'submits'}.</p>`;
    }
  } else if (reviewer) {
    check = `<section class="card setcheck">
      <h3>${me ? 'Does everything look correct?' : `${nm(pid)}, does everything look correct?`}</h3>
      <p class="muted small">If yes, submit. ${me ? '' : 'Not right? Fix the balls above first.'}</p>
      <div class="row">${me ? '<button class="btn" data-action="fix-start">No, it’s not right</button>' : ''}<button class="btn primary" data-action="submit-set">Yes, submit</button></div>
    </section>`;
  } else {
    check = `<p class="hint">Waiting for ${me === pid ? otherSide(g, pid) : b(pid)} to check it and submit.</p>`;
  }

  const owners = coop ? e.balls.map((_, j) => { const id = R.ballOwner(g, idx, pid, k, j); return { name: personName(g, id), cls: personColor(g, id) }; }) : null;
  const block = setBlock(def, k, e, owners, g);
  const title = eagle ? `${nm(pid)} ${coop ? 'putt' : 'putts'}` : `${nm(pid)} ${coop ? 'putt' : 'putts'}`;
  const where = eagle ? 'Eagle balls, from where the ball landed' : `Marker ${k + 1}: ${nm(R.markerOwner(g, idx, k))}’s marker`;

  const done = turns.filter((x) => st.entries[x.pid][x.k].ok).length;
  const next = turns.find((x) => !st.entries[x.pid][x.k].ok);
  let dock;
  if (R.stageComplete(g, idx)) dock = `<button class="btn primary big" data-action="finish-stage">Finish ${roundName(def)}</button>`;
  else if (next && (next.pid !== pid || next.k !== k)) dock = `<button class="btn primary big" data-action="select-turn" data-follow="1">Next: ${eagle ? '' : `Marker ${next.k + 1} · `}${nm(next.pid)} ${ICON.chevron}</button>`;
  else dock = `<button class="btn big" disabled>${done} of ${turns.length} sets submitted</button>`;

  return `${entryBar(stageTitle(def, g))}
  <main class="page">
    ${requestsPanel(g)}
    ${eagle ? `<div class="banner eagle">🦅 ${isLastStage(g, idx) ? 'Final round' : 'Bonus round'}: Eagle round · leader putts last</div>` : def.kind === 'special' ? `<div class="banner special">${specialTitle(def)}</div>` : ''}
    ${markerCard(g, idx)}
    <div class="section-head"><h2>Putting order</h2><button class="link" data-action="show-order">Who’s up?</button></div>
    <div class="turnmap">${map}</div>
    <section class="player-panel">
      <div class="panel-head">
        <h2>${title}</h2>
        <div class="panel-score"><span class="muted small">Round</span> ${scoreTag(R.playerStageScore(g, idx, pid, { partial: true }))} <span class="muted small">Total</span> ${scoreTag(t[pid])}</div>
      </div>
      <p class="muted small turn-where">${where}${pid === me ? ' · you' : ''}</p>
      ${coop ? `<p class="hint">Duos: each ball shows which teammate putts it.${eagle ? '' : ' Everyone holes out their own misses: you can’t putt your partner’s ball.'}</p>` : ''}
      ${locked ? `<fieldset class="set-lock" disabled>${block}</fieldset>` : block}
      ${check}
    </section>
  </main>
  <footer class="dock">${dock}</footer>`;
}

function leaderboard(g) {
  const s = R.standings(g);
  // A putt-off winner ranks ahead of the players they tied with.
  if (g.winnerId) s.unshift(...s.splice(s.findIndex((p) => p.id === g.winnerId), 1));
  const rank = (p) => (p.id === g.winnerId ? 1 : s.findIndex((x) => x.total === p.total && x.id !== g.winnerId) + 1);
  return `<ol class="board">${s
    .map((p) => `<li><span class="board-rank">${rank(p)}</span><span class="board-name">${p.id === g.winnerId ? `<span class="gold">${ICON.crown}</span>` : ''}${esc(p.name)}</span>${scoreTag(p.total)}</li>`)
    .join('')}</ol>`;
}

/** Round review, main game: who putts first next round (furthest behind; tied, the opening flip's order). */
function firstUpNote(g, idx, id) {
  const t = R.totals(g, idx);
  const tied = g.players.filter((p) => p.id !== id && t[p.id] === t[id]);
  const nm = `<b>${esc(playerName(g, id))}</b>`;
  const putts = R.isCoop(g) ? 'putt' : 'putts';
  if (tied.length) return `${nm} and ${tied.map((p) => `<b>${esc(playerName(g, p.id))}</b>`).join(' and ')} are tied, so the opening tee flip decides: ${nm} ${putts} first.`;
  return `${nm} ${g.players.length > 2 ? 'is in last' : R.isCoop(g) ? 'trail' : 'trails'}, so ${R.isCoop(g) ? 'they putt' : 'putts'} first.`;
}

function viewSummary(g) {
  const idx = R.currentStageIdx(g);
  const st = g.stages[idx];
  const def = R.stageDef(st);
  const res = st.result;
  const solo = g.players.length === 1;
  const next = R.stagesFor(g)[idx + 1];
  const rows = [...g.players]
    .sort((a, b) => res.scores[a.id] - res.scores[b.id])
    .map((p) => `<li><span class="board-name">${p.id === res.nextKingId && !solo ? `<span class="gold">${ICON.crown}</span>` : ''}${esc(p.name)}</span>${scoreTag(res.scores[p.id])}</li>`)
    .join('');
  const what = def.kind === 'eagle' ? 'Eagle score' : 'round';
  let note = '';
  const main = R.perPlayer(g);
  if (!solo && main) {
    const team = R.isCoop(g);
    const lead = res.nextKingId;
    const t = R.totals(g, idx);
    const nm = (id) => `<b>${esc(playerName(g, id))}</b>`;
    if (next.kind === 'eagle') {
      const la = R.leadAfter(g, idx);
      if (lead) note = `${nm(lead)} ${team ? 'lead' : 'leads'} going into the Eagle round, so ${team ? 'they toss' : `${nm(lead)} tosses`} the ball and ${team ? 'putt' : 'putts'} last.`;
      else if (la.leader) note = `Tied for the lead at <b>${fs(la.total)}</b>. ${nm(la.leader)} ${team ? 'lead' : 'leads'} on countback, so ${team ? 'they toss' : `${nm(la.leader)} tosses`} the ball and ${team ? 'putt' : 'putts'} last. <button class="link" data-action="countback-open">What’s countback?</button>`;
      else note = `Tied for the lead at <b>${fs(la.total)}</b>, and level in every round. Flip a tee to see who leads.`;
    } else if (lead) {
      const gap = Math.min(...g.players.filter((p) => p.id !== lead).map((p) => t[p.id])) - t[lead];
      note = `${nm(lead)} ${team ? 'lead' : 'leads'} by ${gap} and ${team ? 'wear' : 'wears'} the crown. Before the next round, ${team ? 'they' : nm(lead)} may move play to a different hole.`;
    } else {
      note = `Tied for the lead at <b>${fs(Math.min(...Object.values(t)))}</b>, so stay at the same hole.`;
    }
  } else if (!solo) {
    const nk = esc(playerName(g, res.nextKingId));
    const team = R.isCoop(g);
    if (res.kingKept) note = `Tie for the low ${what}. <b>${nk}</b> ${team ? 'stay' : 'stays'} KOG.`;
    else if (res.nextKingId === st.kingId) note = `<b>${nk}</b> had the low ${what} and ${team ? 'stay' : 'stays'} KOG.`;
    else note = `<b>${nk}</b> had the low ${what} and ${team ? 'are' : 'is'} the new KOG.`;
  }
  const firstUp = main && !solo && next.kind !== 'eagle' ? R.trailingFirst(g, idx)[0] : null;
  const order = main
    ? (firstUp ? firstUpNote(g, idx, firstUp) : '')
    : next.kind === 'eagle' ? 'The leader putts first, so trailing players get to read the green.' : 'The leader (lowest total) putts first.';
  const eagleFlip = main && next.kind === 'eagle' && !solo && !R.leadAfter(g, idx).leader;
  const startLabel = eagleFlip ? `Flip for ${roundName(next)}` : `Start ${roundName(next)}`;
  return `${topbar(def.num ? `Review of Rd ${def.num}` : 'Review of the Eagle round', 'home', gameRight(g))}
  <main class="page">
    ${requestsPanel(g)}
    ${note ? `<section class="card callout">${ICON.crown}<div>${note}</div></section>` : ''}
    <div class="section-head"><h2>${def.kind === 'eagle' ? 'Eagle scores' : 'This round'}</h2></div>
    <ol class="board plain">${rows}</ol>
    <div class="section-head"><h2>Leaderboard</h2></div>
    ${leaderboard(g)}
    <section class="card next ${next.kind}">
      <div class="eyebrow">Up next</div>
      <div class="next-title">${next.kind === 'eagle' ? `${roundName(next)} · 🦅 Eagle round${isLastStage(g, idx + 1) ? ' (final)' : ' (bonus)'}` : `${roundName(next)}${next.kind === 'special' ? ` · ${specialTitle(next)}` : ''}`}</div>
      <p class="muted small">${markerInfo(next, g)}</p>
      ${next.kind === 'eagle' ? '' : `<p class="muted small">${main ? 'All around the same hole.' : 'Around any hole the KOG picks.'}</p>`}
      ${solo || !order ? '' : `<p class="muted small">${order}</p>`}
    </section>
    ${nextRoundFigure(next, R.isCoop(g) ? 'duos' : g.players.length > 2 ? '3p' : 'h2h')}
  </main>
  <footer class="dock row">
    <button class="btn" data-action="open-round" data-game="${g.id}" data-i="${idx}">Request a score change</button>
    <button class="btn primary" data-action="next-stage">${startLabel}</button>
  </footer>`;
}

function viewFinal(g) {
  const s = R.standings(g);
  if (g.status === 'puttoff') {
    const toss = g.tieTosses || 1;
    const coop = R.isCoop(g);
    // Who putts: the tied players, or in co-op everyone on the tied teams.
    const putters = coop ? g.tiedIds.flatMap((t) => g.teams[t]) : g.tiedIds.map((id) => ({ id, name: playerName(g, id) }));
    const buttons = putters
      .map((p) => `<button class="rank-btn" data-action="tiebreak-win" data-pid="${p.id}">
        <span class="rank-name">${coop ? `<span class="ball-owner inline ${personColor(g, p.id)}">${esc(p.name)}</span> <span class="muted small">${esc(playerName(g, R.unitOf(g, p.id)))}</span>` : esc(p.name)}</span>${ICON.chevron}</button>`)
      .join('');
    const names = g.tiedIds.map((id) => `<b>${esc(playerName(g, id))}</b>`).join(', ').replace(/, ([^,]*)$/, ' and $1');
    if (R.perPlayer(g)) {
      return `${topbar('Sudden death', 'home', gameRight(g))}
      <main class="page">
        <section class="card callout">${ICON.crown}<div>${names} are tied for the lead at <b>${fs(s[0].total)}</b>. Sudden death decides it.</div></section>
        <section class="card">
          <ol class="steps">
            <li>Stay at the Eagle spot and the same hole.</li>
            <li>${coop ? 'Everyone on the tied teams' : 'Each tied player'} putts one ball, in the same order as the Eagle round.</li>
            <li>A make beats a miss. Otherwise, closest to the hole wins${coop ? ' it for their team' : ''}. Still tied? Go again.</li>
          </ol>
        </section>
        <div class="section-head"><h2>${toss > 1 ? `Go ${toss}: who won?` : 'Who won?'}</h2></div>
        <div class="rank-list">${buttons}</div>
        <button class="btn wide" data-action="tiebreak-retoss">Still tied: go again</button>
        <div class="section-head"><h2>Final totals</h2></div>
        ${leaderboard(g)}
      </main>
      <footer class="dock row"><button class="btn" data-action="open-round" data-game="${g.id}" data-i="${R.currentStageIdx(g)}">Request a score change</button><button class="btn" data-action="nav" data-view="card" data-game="${g.id}" data-back="game">Scorecard</button></footer>`;
    }
    return `${topbar('Tie-breaker', 'home', gameRight(g))}
    <main class="page">
      <section class="card callout">${ICON.crown}<div>${names} are tied for the lead at <b>${fs(s[0].total)}</b>. One toss decides it.</div></section>
      <section class="card">
        <ol class="steps">
          <li>Toss a ball onto the green. Where it lands is the marker.</li>
          <li>${coop ? 'Everyone on the tied teams' : 'Each tied player'} putts once from there to the hole furthest from it.</li>
          <li>Closest to the hole wins${coop ? ' it for their team' : ''}. Too close to call? Toss again.</li>
        </ol>
      </section>
      ${tiebreakFigure()}
      <div class="section-head"><h2>Toss ${toss}: who was closest?</h2></div>
      <div class="rank-list">${buttons}</div>
      <button class="btn wide" data-action="tiebreak-retoss">Too close to call: toss again</button>
      <div class="section-head"><h2>Final totals</h2></div>
      ${leaderboard(g)}
    </main>
    <footer class="dock row"><button class="btn" data-action="open-round" data-game="${g.id}" data-i="${R.currentStageIdx(g)}">Request a score change</button><button class="btn" data-action="nav" data-view="card" data-game="${g.id}" data-back="game">Scorecard</button></footer>`;
  }
  const w = s.find((p) => p.id === g.winnerId);
  return `${topbar('Final', 'home', gameRight(g))}
  <main class="page">
    ${w ? winnerPicture(g, w) : ''}
    <section class="winner">
      <div class="hero-crown">${ICON.crown}</div>
      <div class="eyebrow">${w ? 'King of the Greens' : 'Match ended'}</div>
      <div class="winner-name">${w ? esc(w.name) : `Tied at ${fs(s[0].total)}`}</div>
      ${w ? `<div>${scoreTag(w.total, 'big')}${g.puttOff ? ` <span class="muted small">won ${R.perPlayer(g) ? 'sudden death' : 'the tie-breaker'}${(g.tieTosses || 1) > 1 ? ` on ${R.perPlayer(g) ? 'go' : 'toss'} ${g.tieTosses}` : ''}</span>` : ''}</div>` : ''}
      ${g.endedEarly ? `<p class="muted small">Ended early after ${esc(roundName(R.stagesFor(g)[g.endedEarly.stage]))}, by agreement.</p>` : ''}
    </section>
    <div class="section-head"><h2>Final standings</h2></div>
    ${leaderboard(g)}
    <div class="stack">
      <button class="btn" data-action="nav" data-view="card" data-game="${g.id}" data-back="game">Scorecard</button>
      ${g.endedEarly ? '' : `<button class="btn ghost" data-action="open-round" data-game="${g.id}" data-i="${R.currentStageIdx(g)}">Request a score change</button>`}
    </div>
  </main>
  <footer class="dock row">
    <button class="btn" data-action="rematch">Rematch</button>
    <button class="btn primary" data-action="close-game">Done</button>
  </footer>`;
}

// ---------- the winner picture: the crowd scene with your King or Queen celebrating in the middle ----------
const WIN_SUITS = ['spades', 'hearts', 'clubs', 'diamonds'];
const WIN_LOOK = { white: 'v1', brown: 'v2', black: 'v3', eastasian: 'v4' };
const winFig = (pose, f) => `assets/winner/${pose}-${f.r}-${f.suit}-${f.v}.webp`;
/** The crowd version that leaves out the winners' Houses, so nobody watching wears their outfit. */
function winScene(base, suits) {
  const by = (a, b) => WIN_SUITS.indexOf(a) - WIN_SUITS.indexOf(b);
  const out = [...new Set(suits)].sort(by);
  if (out.length < 2) out.push(WIN_SUITS.find((x) => !out.includes(x)));
  out.sort(by);
  return `assets/winner/scene-${base}-no-${out[0]}-${out[1]}.webp`;
}
/** Your card, as the winner pictures name it. */
const myWinFig = () => ({ r: TN.currentRuler() === 'queen' ? 'queen' : 'king', suit: myHouse() || 'spades', v: WIN_LOOK[TN.currentTone()] || 'v1' });
/** A player's figure for the winner picture: yours, or one shared from their phone in a live game (else null). */
function figOf(g, person) {
  if (isMePerson(g, person)) return getPref('kog.onboarded', '') ? myWinFig() : null;
  const c = g.cards && g.cards[person.id];
  if (!c || !c.ruler) return null;
  return { r: c.ruler === 'queen' ? 'queen' : 'king', suit: c.suit || 'spades', v: WIN_LOOK[c.tone] || 'v1' };
}
/** A teammate whose card this phone doesn't have: a steady stand-in from their name (the other ruler, a different House). */
function mateWinFig(me, name) {
  const h = seedOf(name);
  const suits = WIN_SUITS.filter((x) => x !== me.suit);
  return { r: me.r === 'king' ? 'queen' : 'king', suit: suits[h % suits.length], v: ['v1', 'v2', 'v3', 'v4'][(h >> 2) % 4] };
}
/** The picture on top of the Final screen: the winner's card on the scene (in Duos, with their teammate), when this
    phone knows it (yours, or shared in a live game). Otherwise the standard picture. */
window.kogWinFallback = (el, std) => {
  const pic = el.closest('.win-pic');
  if (!pic) return;
  if (pic.dataset.std) { pic.style.display = 'none'; return; }
  pic.dataset.std = '1';
  pic.innerHTML = `<img class="win-scene" src="${std}" alt="" draggable="false" onerror="kogWinFallback(this,'')">`;
};
function winnerPicture(g, w) {
  const coop = R.isCoop(g);
  const members = coop ? g.teams[g.winnerId] || [] : [{ id: w.id, name: w.name }];
  const known = members.map((p) => ({ p, f: figOf(g, p) })).filter((x) => x.f);
  const lead = known.find((x) => isMePerson(g, x.p)) || known[0];
  const std = `assets/winner/${coop ? 'duos' : 'solo'}.webp`;
  // If a personal picture is missing, show the standard one instead (and hide the box if even that is missing).
  const img = (cls, src) => `<img class="${cls}" src="${src}" alt="" draggable="false" onerror="kogWinFallback(this,'${std}')">`;
  if (!lead) return `<div class="win-pic" aria-hidden="true">${img('win-scene', std)}</div>`;
  const me = lead.f;
  if (!coop) {
    return `<div class="win-pic" aria-hidden="true">${img('win-scene', winScene('solo', [me.suit]))}<span class="win-shadow sh-solo"></span>${img('win-fig f-solo', winFig('winner', me))}</div>`;
  }
  const other = members.find((p) => p !== lead.p);
  const mate = (other && figOf(g, other)) || mateWinFig(me, other ? other.name : 'teammate');
  return `<div class="win-pic" aria-hidden="true">${img('win-scene', winScene('duos', [me.suit, mate.suit]))}<span class="win-shadow sh-win"></span><span class="win-shadow sh-mate"></span>${img('win-fig f-win', winFig('winner', me))}${img('win-fig f-mate', winFig('partner', mate))}</div>`;
}

function viewGame() {
  const g = activeGame();
  if (!g) return viewHome();
  if (g.status === 'toss') return R.perPlayer(g) ? viewRoundFlip(g) : viewToss(g);
  if (g.status === 'playing') {
    if (ui.entry !== entryKey(g)) return viewBoard(g);
    return g.checks ? viewTurns(g) : viewPlay(g);
  }
  if (g.status === 'summary') return viewSummary(g);
  return viewFinal(g);
}

// ---------- player cards: yours, or one shared from their phone in a live game; nothing made up ----------
const seedOf = (s) => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 100003; return h; };
/** Is this person you? A live game knows; on one phone it's the player with your name from Settings. */
function isMePerson(g, person) {
  if (g.sync && g.sync.me) return g.sync.me === person.id;
  const n = myName();
  if (!n || n === NAME_EXAMPLE) return false;
  const norm = (x) => String(x || '').trim().toLowerCase();
  return [n.first, n.nick, displayName(n).main].filter(Boolean).some((x) => norm(x) === norm(person.name));
}
/** Your card, as this phone shares it with the others in a live game (the same card as on the home screen). */
function myCardData() {
  const n = myName();
  const named = n !== NAME_EXAMPLE;
  const eq = equipped();
  const rec = PS.record(myRankedRecords());
  return { art: eq.banner, badge: eq.badge, rank: myRank()?.name || '', pct: rec.played >= WR.MIN_RANKED_GAMES ? Math.round(rec.pct) : null, suit: myHouse() || '', ruler: TN.currentRuler(), tone: TN.currentTone(), look: TN.pickFor('west'), nick: named ? n.nick : '', first: named ? n.first : '', last: named ? n.last : '' };
}
/** Live game: send your card in, so the other phones show the real you. Does nothing if it's already there. */
function shareMyCard() {
  const g = activeGame();
  const me = g && g.sync && g.sync.me;
  if (!me || !getPref('kog.onboarded', '') || !R.people(g).some((p) => p.id === me)) return;
  const card = myCardData();
  const have = g.cards && g.cards[me];
  if (have && ['art', 'badge', 'rank', 'suit', 'ruler', 'tone', 'look', 'nick', 'first', 'last'].every((k) => (have[k] || '') === (card[k] || '').trim())) return;
  dispatch({ type: 'card', pid: me, card });
}
/** Yours matches the card on the home screen; a player whose phone shared their card in a live game shows it;
    anyone else wears the starter badge and banner, unranked. */
function plateFor(g, person) {
  if (isMePerson(g, person)) return { ...myCardData(), me: true };
  const c = g.cards && g.cards[person.id];
  if (c && (c.art === '' || CH.ART.has(c.art))) return { ...c, me: false, shared: true };
  // Nothing made up: a player whose card this phone doesn't have wears the starter badge and banner, unranked.
  return { me: false, art: '', rank: '', pct: null, suit: WR.sampleSuit(person.name) };
}
/** Banner or badge art for a card: a shared card shows in its owner's look (King or Queen, v1–v4). */
const plateArt = (c, kind) => {
  const id = (kind === 'badge' && c.badge) || c.art; // a badge worn apart from the banner (newer phones)
  if (!id) return STARTER_ART[kind];
  return c.shared ? TN.art(`assets/challenges/${kind}-${id}.webp`, c.look || c.tone || 'white', c.ruler) : TN.art(`assets/challenges/${kind}-${id}.webp`);
};
const plateSuit = (c) => (c.me ? WR.mySuit() : c.suit || '');
/** A player's banner: challenge art behind, then badge, rank, name and win % ball. */
function scPlayerCard(g, person) {
  const c = plateFor(g, person);
  const rank = RK.RANKS.find((r) => r.name === c.rank);
  return `<div class="sc-card${c.me ? ' me' : ''}">
    ${bnFill(plateArt(c, 'banner'), 'sc')}<img class="sc-card-bn" src="${plateArt(c, 'banner')}" alt="" draggable="false">
    <span class="sc-card-plate"><img class="sc-card-badge" src="${plateArt(c, 'badge')}" alt="" draggable="false">${rankBadge(rank, 30)}<span class="sc-card-name">${esc(person.name)}${c.me ? ' <em class="you">you</em>' : ''}</span>${WR.winBall(WR.levelFor(c.pct, 100), 24, '', plateSuit(c))}</span>
  </div>`;
}

// ---------- the game page: everyone's scorecard, with whose turn it is and the round to score ----------
const entryKey = (g) => `${g.id}:${R.currentStageIdx(g)}`;
/** Who putts next: the unit (player or team) and, in Duos, the teammate whose ball it is. */
function upNext(g, idx) {
  const st = g.stages[idx];
  if (!st || R.stageComplete(g, idx)) return null;
  const def = R.stageDef(st);
  let unit;
  let k;
  if (g.checks) {
    const next = R.turnsOf(g, idx).find((x) => !st.entries[x.pid][x.k].ok);
    if (!next) return null;
    unit = next.pid;
    k = next.k;
  } else {
    unit = st.order.find((pid) => !R.playerDone(g, idx, pid));
    if (!unit) return null;
    k = Math.max(0, st.entries[unit].findIndex((e) => R.setScore(e, R.ballTypes(def, e.balls.length)) === null));
  }
  const e = st.entries[unit][k];
  const j = Math.max(0, e.mode === 'balls' ? e.balls.findIndex((p) => p == null) : 0);
  return { unit, person: R.isCoop(g) ? R.ballOwner(g, idx, unit, k, j) : unit };
}
/** One teammate's share of a Duos set: the points of the balls they putted (null until those are all scored). */
function personSetScore(g, i, team, k, personId) {
  const st = g.stages[i];
  const def = R.stageDef(st);
  const e = st.entries[team][k];
  if (!e || e.mode === 'quick') return null;
  const types = R.ballTypes(def, e.balls.length);
  let sum = 0;
  let any = false;
  for (let j = 0; j < e.balls.length; j++) {
    if (R.ballOwner(g, i, team, k, j) !== personId) continue;
    const s = R.ballScore(R.typeAt(types, j), e.balls[j]);
    if (s === null) return null;
    sum += s;
    any = true;
  }
  return any ? sum : null;
}
const COL_TONE = { S: 'pc-s', M: 'pc-m', L: 'pc-l' };
/** A player's scorecard: their banner stretched down behind the table, rounds across, markers down. */
function pcCard(g, person, unit, up) {
  const c = plateFor(g, person);
  const rank = RK.RANKS.find((r) => r.name === c.rank);
  const coop = R.isCoop(g);
  const stages = R.stagesFor(g);
  const cur = R.currentStageIdx(g);
  const playing = g.status === 'playing';
  const nRows = R.perPlayer(g) ? R.markerCount(g) : 3;
  const rowName = R.perPlayer(g) ? 'Marker' : 'Set';
  // Nickname big, real name under it (when the card has them; otherwise the name typed in for the game).
  const nick = c.nick || c.first || person.name;
  let real = c.nick ? [c.first, c.last].filter(Boolean).join(' ') : c.first && c.last ? `${c.first} ${c.last}` : '';
  if (real === nick) real = '';
  const val = (i, r) => {
    const st = g.stages[i];
    if (!st) return null;
    if (!coop) {
      const e = st.entries[unit][r];
      return e ? R.setScore(e, R.ballTypes(R.stageDef(st), e.balls.length)) : null;
    }
    return personSetScore(g, i, unit, r, person.id);
  };
  const roundVal = (i) => {
    const st = g.stages[i];
    if (!st) return null;
    if (!coop) return R.playerStageScore(g, i, unit, { partial: true });
    const parts = st.entries[unit].map((_, r) => personSetScore(g, i, unit, r, person.id)).filter((v) => v !== null);
    return parts.length ? parts.reduce((a, b) => a + b, 0) : null;
  };
  const rounds = stages.map((_, i) => roundVal(i));
  const total = rounds.some((v) => v !== null) ? rounds.reduce((a, v) => a + (v || 0), 0) : null;
  const head = stages.map((d, i) => {
    const now = playing && i === cur;
    const done = g.stages[i] && g.stages[i].result;
    const tone = d.kind === 'eagle' ? 'pc-e' : COL_TONE[d.sets[0]] || '';
    const word = d.kind === 'eagle' ? 'Eagle' : R.DISTANCES[d.sets[0]].name;
    const top = d.kind === 'eagle' ? '🦅' : d.col;
    return `<th class="${tone}">${now ? '<span class="pc-enter" aria-hidden="true">Enter score</span>' : ''}<button class="pc-rd${now ? ' now' : ''}${done ? ' done' : ''}" data-action="open-round" data-game="${g.id}" data-i="${i}" ${g.stages[i] ? '' : 'disabled'} aria-label="${now ? `Score ${esc(roundName(d))}` : `Open ${esc(roundName(d))}`}"><b>${top}${done ? ICON.lock : ''}</b><small>${word}</small></button></th>`;
  }).join('');
  const body = Array.from({ length: nRows }, (_, r) => {
    const cells = stages.map((d, i) => {
      if (d.kind === 'eagle') {
        if (r > 0) return '';
        const v = roundVal(i);
        return `<td rowspan="${nRows}" class="pc-e-cell ${scoreClass(v)}">${royalScore(v, { size: 'total' })}</td>`;
      }
      const v = val(i, r);
      return `<td class="${scoreClass(v)}">${royalScore(v)}</td>`;
    }).join('');
    const across = stages.map((d, i) => (d.kind === 'eagle' ? null : val(i, r))).filter((v) => v !== null);
    const rowTot = across.length ? across.reduce((a, v) => a + v, 0) : null;
    return `<tr><th>${rowName} ${r + 1}</th>${cells}<td class="pc-tot ${scoreClass(rowTot)}">${royalScore(rowTot, { size: 'total' })}</td></tr>`;
  }).join('');
  const roundRow = rounds.map((v) => `<td class="${scoreClass(v)}">${royalScore(v, { size: 'total' })}</td>`).join('') + `<td class="pc-tot pc-grand ${scoreClass(total)}">${total === null ? '–' : royalScore(total, { size: 'total' })}</td>`;
  const isUp = up && up.person === person.id;
  // The rim is the banner's rarity color (whatever badge is worn with it).
  const ch = CH.CHALLENGES.find((x) => x.id === c.art);
  const rarity = ch && CH.RARITY[ch.rarity] ? ch.rarity : 'common';
  // Tap the top of the banner: the full player card (wins and losses, last 10, rank, win %).
  const sheetId = `gp-${g.id}-${person.id}`;
  LF.addPlayers([{ id: sheetId, noStats: true, tag: nick, sub: real, rank: rank || null, pct: c.pct, art: c.art, badge: c.badge || '', kingdom: '', me: c.me, suit: plateSuit(c), look: c.shared ? c.look || c.tone || 'white' : '', ruler: c.shared ? c.ruler : '' }]);
  return `<article class="pc rim-${rarity}${c.me ? ' me' : ''}${isUp ? ' up' : ''}" style="--rim:${CH.RARITY[rarity].color}">
    ${bnFill(plateArt(c, 'banner'), 'pc')}<img class="pc-bn" src="${plateArt(c, 'banner')}" alt="" draggable="false">
    <div class="pc-top" data-action="player-open" data-v="${esc(sheetId)}" role="button" tabindex="0" aria-label="Open ${esc(nick)}’s player card">
      <img class="pc-badge" src="${plateArt(c, 'badge')}" alt="" draggable="false">
      ${rankBadge(rank, 34)}
      <span class="pc-names"><b>${esc(nick)}${c.me ? ' <em class="you">you</em>' : ''}</b>${real ? `<small>${esc(real)}</small>` : ''}${isUp ? `<span class="pc-turn" role="status"><span class="pc-arrow" aria-hidden="true">◀</span>${c.me ? 'Your turn' : 'Putting now'}</span>` : ''}</span>
      ${WR.winBall(WR.levelFor(c.pct, 100), 34, '', plateSuit(c))}
    </div>
    <div class="pc-scroll"><table class="pc-sc">
      <thead><tr><th></th>${head}<th class="pc-tot-h">Total</th></tr></thead>
      <tbody>${body}<tr class="pc-round"><th>Round</th>${roundRow}</tr></tbody>
    </table></div>
  </article>`;
}

/** The standard game page while a round is being played: everyone's scorecard, yours first. */
function viewBoard(g) {
  const idx = R.currentStageIdx(g);
  const st = g.stages[idx];
  const def = R.stageDef(st);
  const coop = R.isCoop(g);
  const up = upNext(g, idx);
  const t = R.totals(g);
  const mineFirst = (list, isMine) => [...list.filter(isMine), ...list.filter((x) => !isMine(x))];
  let blocks;
  if (coop) {
    const ids = Object.keys(g.teams);
    blocks = mineFirst(ids, (id) => g.teams[id].some((m) => isMePerson(g, m)))
      .map((id) => {
        const ti = ids.indexOf(id);
        const theme = TEAM_THEMES[ti];
        const members = mineFirst(g.teams[id], (m) => isMePerson(g, m));
        return `<section class="pc-team ${ti === 0 ? 'pc-red' : 'pc-black'}" aria-label="${theme.name}: ${members.map((m) => esc(m.name)).join(' and ')}">
          <div class="pc-team-head">${teamCards(ti, 'mini')}<b>${teamTitle(g, members)}</b>${royalTeamTotal(t[id])}</div>
          ${members.map((m) => pcCard(g, m, id, up)).join('')}
        </section>`;
      });
  } else {
    blocks = mineFirst(g.players, (p) => isMePerson(g, p)).map((p) => `<section class="pc-solo">${pcCard(g, p, p.id, up)}</section>`);
  }
  const complete = R.stageComplete(g, idx);
  const where = def.kind === 'eagle' ? '🦅 Eagle round' : `${def.col} · ${R.DISTANCES[def.sets[0]].name} ${R.DISTANCES[def.sets[0]].range}`;
  return `${topbar(stageTitle(def, g), 'home', liveButton(g))}
  <main class="page pc-page">
    ${requestsPanel(g)}
    <p class="pc-hint">${complete ? `Everyone has putted ${esc(roundName(def))}.` : `Tap <b>Enter score</b> on ${where}.`}</p>
    ${blocks.join('')}
  </main>
  ${complete ? `<footer class="dock"><button class="btn primary big" data-action="finish-stage">Finish ${roundName(def)}</button></footer>` : ''}`;
}
/** The ball-by-ball window for the round being played, with a way back to the scorecards. */
function entryBar(title) {
  return `<header class="topbar">
    <div class="topbar-left"><button class="icon-btn" data-action="entry-close" aria-label="Back to the scorecards">${ICON.back}</button></div>
    <h1>${title}</h1>
    <div class="topbar-right"></div>
  </header>`;
}

/** Tap a round on the scorecard: the round being played opens the game; a finished one opens read-only. */
function openRound(g, i, back) {
  if (g.id === db.activeGameId && g.status === 'playing' && i === R.currentStageIdx(g)) {
    go('game');
    ui.entry = entryKey(g); // straight into the ball-by-ball window
    return render();
  }
  if (!g.stages[i]) return toast(`${roundName(R.stagesFor(g)[i])} hasn’t started yet.`);
  go('round', { game: g.id, i, back });
}

function viewCard() {
  const g = db.games.find((x) => x.id === ui.params.game);
  if (!g) return viewHome();
  const back = ui.params.back || 'history';
  const t = R.totals(g);
  const stages = R.stagesFor(g);
  const cur = R.currentStageIdx(g);
  // Rounds across the top (tap one to open it), Marker (or Set) 1–3 and the round score down the side.
  const head = `<tr><th class="sticky"></th>${stages.map((d, i) => `<th class="${d.kind}${g.stages[i] && g.stages[i].result ? ' locked' : ''}${i === cur && g.status === 'playing' ? ' now' : ''}"><button class="sc-rd" data-action="open-round" data-game="${g.id}" data-i="${i}" ${g.stages[i] ? '' : 'disabled'} aria-label="Open ${esc(roundName(d))}">${d.kind === 'eagle' ? `${d.num ? d.col : ''}<small>🦅</small>` : d.col}${d.kind === 'special' ? `<small>${dn(d.sets[0])}</small>` : ''}</button></th>`).join('')}<th class="tot">Total</th></tr>`;
  const nRows = R.perPlayer(g) ? R.markerCount(g) : 3;
  const rowName = R.perPlayer(g) ? 'Marker' : 'Set';
  const table = (p) => {
    const body = Array.from({ length: nRows }, (_, r) => r)
      .map((r) => {
        const cells = stages.map((def, i) => {
          const st = g.stages[i];
          if (def.kind === 'eagle') {
            if (r > 0) return '';
            const v = st ? R.playerStageScore(g, i, p.id, { partial: true }) : null;
            return `<td rowspan="${nRows}" class="eagle">${st && v !== null ? fs(v) : ''}</td>`;
          }
          if (!st) return `<td class="${def.kind}"></td>`;
          const e = st.entries[p.id][r];
          const v = e ? R.setScore(e, R.ballTypes(def, e.balls.length)) : null;
          const dist = def.kind === 'normal' ? `<small class="sc-d">${def.sets[r]}</small>` : '';
          return `<td class="${def.kind} ${scoreClass(v)}">${v === null ? '' : fs(v)}${dist}</td>`;
        }).join('');
        return `<tr><th class="sticky">${rowName} ${r + 1}</th>${cells}<td class="tot"></td></tr>`;
      })
      .join('');
    const roundRow = stages.map((def, i) => {
      const v = g.stages[i] ? R.playerStageScore(g, i, p.id, { partial: true }) : null;
      return `<td class="${def.kind} ${scoreClass(v)}">${v === null ? '' : fs(v)}</td>`;
    }).join('');
    return `<div class="sc-scroll"><table class="sc">
      <thead>${head}</thead>
      <tbody>${body}<tr class="round-row"><th class="sticky">Round</th>${roundRow}<td class="tot">${fs(t[p.id])}</td></tr></tbody>
    </table></div>`;
  };
  const blocks = g.players
    .map((p) => {
      const crown = g.winnerId === p.id ? `<span class="gold">${ICON.crown}</span>` : '';
      if (R.isCoop(g)) {
        const ti = Object.keys(g.teams).indexOf(p.id);
        return `<div class="sc-block">
          <div class="sc-team ${TEAM_THEMES[ti].cls}">
            <div class="sc-team-head">${teamCards(ti, 'mini')}<b>${crown}${teamTitle(g, g.teams[p.id])}</b><span class="sc-total">${scoreTag(t[p.id])}</span></div>
            ${g.teams[p.id].map((m) => scPlayerCard(g, m)).join('')}
          </div>
          ${table(p)}
        </div>`;
      }
      return `<div class="sc-block">
        <div class="sc-head">${scPlayerCard(g, p)}<span class="sc-total">${crown}${scoreTag(t[p.id])}</span></div>
        ${table(p)}
      </div>`;
    })
    .join('');
  const canDelete = back === 'history';
  const live = g.id === db.activeGameId;
  return `${topbar('Scorecard', back === 'game' ? 'game' : 'history')}
  <main class="page">
    <div class="card-meta">${g.course ? `<b>${esc(g.course)}</b> · ` : ''}${fmtDate(g.date)}${g.sync ? ` · live game ${g.sync.code}` : ''}</div>
    ${live ? requestsPanel(g) : ''}
    ${blocks}
    <p class="muted small">Tap a round to open it. Finished rounds are locked: to fix one, open it and request a score change.</p>
    ${live && !['toss', 'done'].includes(g.status) && !pendingReq(g, 'end') ? `<button class="btn ghost danger" data-action="req-start" data-kind="end" data-game="${g.id}">Request to end the match</button>` : ''}
    ${canDelete ? `<button class="btn ghost danger" data-action="delete-game" data-game="${g.id}">Delete this game</button>` : ''}
  </main>
  ${reqAskModal(g)}`;
}

// ---------- one finished round, read-only (or open for fixes after an approved request) ----------
function viewRound() {
  const g = db.games.find((x) => x.id === ui.params.game);
  if (!g) return viewHome();
  const i = ui.params.i;
  const st = g.stages[i];
  if (!st) return viewCard();
  const def = R.stageDef(st);
  const open = Boolean(st.unlocked);
  const live = g.id === db.activeGameId;
  const players = g.players
    .map((p) => {
      const sets = st.entries[p.id]
        .map((e, k) => {
          const types = R.ballTypes(def, e.balls.length);
          const v = R.setScore(e, types);
          const label = def.kind === 'eagle' ? 'Eagle balls' : `${R.perPlayer(g) ? 'Marker' : 'Set'} ${k + 1} · ${dn(def.sets[k])}`;
          const balls = e.mode === 'balls'
            ? `<span class="rv-balls">${e.balls.map((b, j) => `<span class="rv-ball ${R.typeAt(types, j)}" title="${R.typeAt(types, j)} ball">${b ?? '–'}</span>`).join('')}</span>`
            : '<span class="muted small">typed in</span>';
          const right = open
            ? `<span class="rv-step"><button class="icon-btn" data-action="fix-set" data-game="${g.id}" data-i="${i}" data-pid="${p.id}" data-k="${k}" data-d="-1" aria-label="Lower">−</button><b>${fs(v ?? 0)}</b><button class="icon-btn" data-action="fix-set" data-game="${g.id}" data-i="${i}" data-pid="${p.id}" data-k="${k}" data-d="1" aria-label="Raise">+</button></span>`
            : `${balls}${scoreTag(v)}`;
          return `<li class="rv-set"><span class="rv-label">${label}</span>${right}</li>`;
        })
        .join('');
      return `<section class="card rv-player"><div class="rv-head"><b>${esc(p.name)}</b>${scoreTag(R.playerStageScore(g, i, p.id, { partial: true }))}</div><ol class="rv-sets">${sets}</ol></section>`;
    })
    .join('');
  const asked = pendingReq(g, 'change', i);
  let note = '';
  let dock = '';
  if (open) {
    note = `<section class="card callout">${ICON.lock}<div><b>Approved.</b> Fix the scores below, then tap <b>Done</b> to lock the round again.</div></section>`;
    dock = `<footer class="dock"><button class="btn primary big" data-action="relock" data-game="${g.id}" data-i="${i}">Done: lock ${esc(roundName(def))}</button></footer>`;
  } else if (st.result) {
    note = `<p class="muted small">${ICON.lock} This round is finished, so its scores are locked.</p>`;
    if (live && !asked) dock = `<footer class="dock"><button class="btn big" data-action="req-start" data-kind="change" data-stage="${i}" data-game="${g.id}">Request a score change</button></footer>`;
  }
  const cardBack = ui.params.back || 'game';
  return `<header class="topbar">
    <div class="topbar-left"><button class="icon-btn" data-action="nav" data-view="card" data-game="${g.id}" data-back="${cardBack}" aria-label="Back to the scorecard">${ICON.back}</button></div>
    <h1>${esc(roundName(def))}${def.kind === 'special' ? ` · ${esc(specialTitle(def))}` : ''}</h1>
    <div class="topbar-right"></div>
  </header>
  <main class="page">
    ${live ? requestsPanel(g) : ''}
    ${note}
    ${players}
  </main>
  ${dock}
  ${reqAskModal(g)}`;
}

// ---------- requests: change a finished round, end the match ----------
const pendingReq = (g, kind, stage = null) => (g.requests || []).find((r) => r.status === 'pending' && r.kind === kind && (kind === 'end' || r.stage === stage));

/** Open requests, with Allow / Deny for whoever gets a say (on one phone: everyone who does, by name). */
function requestsPanel(g) {
  const reqs = (g.requests || []).filter((r) => r.status === 'pending');
  if (!reqs.length) return '';
  const meId = g.sync && g.sync.me;
  const coop = R.isCoop(g);
  return reqs
    .map((r) => {
      const what = r.kind === 'change' ? `change the scores for ${roundName(R.stageDef(g.stages[r.stage]))}` : 'end the match now';
      const voters = R.people(g).filter((p) => R.canVote(g, r, p.id));
      const mine = meId ? voters.filter((p) => p.id === meId) : voters;
      const need = r.kind === 'end'
        ? (coop ? '3 of the 4 players need to agree.' : 'Everyone else needs to agree.')
        : `${coop ? 'Someone on the other team' : g.players.length > 2 ? 'Each other player' : 'The other player'} needs to allow it.`;
      const buttons = mine
        .map((p) => `<div class="req-vote"><span>${meId ? 'Your answer' : esc(p.name)}</span><button class="btn small-btn primary" data-action="req-vote" data-game="${g.id}" data-id="${r.id}" data-who="${p.id}" data-yes="1">Allow</button><button class="btn small-btn" data-action="req-vote" data-game="${g.id}" data-id="${r.id}" data-who="${p.id}" data-yes="0">Deny</button></div>`)
        .join('');
      return `<section class="card req-card">
        <p><b>${esc(personName(g, r.by))}</b> asked to ${what}. ${need}</p>
        ${!meId && voters.length ? '<p class="muted small">Pass the phone so they can answer.</p>' : ''}
        ${buttons}
        ${meId && !mine.length ? `<p class="muted small">Waiting for ${voters.map((v) => esc(v.name)).join(', ')}.</p>` : ''}
      </section>`;
    })
    .join('');
}

/** On one shared phone: who's asking? (A live game already knows who you are.) */
function reqAskModal(g) {
  const a = ui.reqAsk;
  if (!a || a.game !== g.id) return '';
  const who = R.people(g)
    .map((p) => `<button class="rank-btn" data-action="req-by" data-pid="${p.id}"><span class="rank-name">${esc(p.name)}</span>${ICON.chevron}</button>`)
    .join('');
  return `<div class="modal-backdrop" data-action="req-cancel"></div>
  <div class="modal" role="dialog" aria-modal="true" aria-labelledby="req-title">
    <h2 id="req-title">${a.kind === 'end' ? 'Who wants to end the match?' : 'Who’s asking for the change?'}</h2>
    <div class="rank-list">${who}</div>
    <button class="btn" data-action="req-cancel">Cancel</button>
  </div>`;
}

/** Apply a change to the game on screen: through the live queue for the active game, straight in otherwise. */
function gameOp(g, op) {
  if (g.id === db.activeGameId) return dispatch(op);
  if (applyOp(g, op)) commit();
  else render();
}
function sendRequest(g, kind, stage, by) {
  const n = (g.requests || []).length;
  gameOp(g, { type: 'request', req: { id: uid(), kind, stage, by } });
  if ((g.requests || []).length > n) toast(kind === 'end' ? 'Asked to end the match.' : 'Asked for a score change.');
}

/** A player's round picture: their photo, or their initial. */
function avatarHtml(p, cls = '') {
  if (p && p.photo) return `<img class="avatar photo ${cls}" src="${p.photo}" alt="">`;
  return `<span class="avatar ${cls}">${esc((p ? p.name : '?').slice(0, 1).toUpperCase())}</span>`;
}

function viewPlayers() {
  const list = db.players
    .map((p) => {
      const s = R.playerStats(db.games, idsOf(p));
      return `<button class="list-row" data-action="nav" data-view="player" data-pid="${p.id}">
        ${avatarHtml(p)}
        <span class="list-main"><span class="list-title">${esc(p.name)}</span><span class="muted small">${s.games} ${s.games === 1 ? 'game' : 'games'} · ${s.wins} ${s.wins === 1 ? 'win' : 'wins'}${s.avg != null ? ` · avg ${avgText(s.avg)}` : ''}</span></span>
        ${ICON.chevron}
      </button>`;
    })
    .join('');
  return `${topbar('Players & stats')}
  <main class="page">
    ${db.players.length ? `<div class="list">${list}</div>` : '<p class="muted">No players yet. Add one below or start a game.</p>'}
    ${addPlayerForm(false)}
    <section class="card soon">
      <div class="eyebrow">Coming next</div>
      <p class="small">Accounts (Google, Apple or phone number), friends from your contacts, and your friends’ stats.</p>
    </section>
  </main>`;
}

function viewPlayer() {
  const p = db.players.find((x) => x.id === ui.params.pid);
  if (!p) return viewPlayers();
  return `${topbar(esc(p.name), 'players')}
  <main class="page">
    <section class="profile-head">
      ${avatarHtml(p, 'xl')}
      <div class="profile-actions">
        <label class="btn small-btn">${p.photo ? 'Change photo' : 'Add photo'}<input type="file" accept="image/*" class="visually-hidden" data-photo-pid="${p.id}"></label>
        ${p.photo ? `<button class="btn ghost small-btn" data-action="remove-photo" data-pid="${p.id}">Remove</button>` : ''}
      </div>
    </section>
    ${otherPlayerTop(p)}
    ${playerCardSection(p)}
    <div class="section-head"><h2>Games on this phone</h2><span class="muted small">casual</span></div>
    ${playerStatsHtml(p)}
    <div class="stack">
      <button class="btn" data-action="rename-player" data-pid="${p.id}">Rename</button>
      <button class="btn ghost danger" data-action="delete-player" data-pid="${p.id}">Remove player</button>
    </div>
  </main>`;
}

/** Another player's card and your head-to-head with them. Their ranked stats live on the server, so they wait. */
function otherPlayerTop(p) {
  const h2h = PS.rivals(myRankedRecords()).find((r) => idsOf(p).includes(r.id));
  const house = p.card && p.card.house;
  return `<div class="pf pf-other"><section class="me-hero pf-card other">
      ${bnFill(STARTER_ART.banner, 'me')}<img class="me-banner" src="${STARTER_ART.banner}" alt="" draggable="false">
      <div class="me-plate"><img class="me-badge" src="${STARTER_ART.badge}" alt="" draggable="false">${rankBadge(null, 46)}
        <span class="me-name"><b>${esc(p.name)}</b><span>${house ? `House of ${SUIT_NAME[house]}` : 'House not known'}</span></span>
        <span class="me-win">${WR.winBall(WR.LEVELS[0], 40, '', house || '')}<small>Ranked: not yet</small></span></div>
    </section>
    ${PF_NOTE}
    <p class="muted small">${esc(p.name)}’s badge, banner, rank and ranked stats show here once accounts and ranked are on.</p>
    ${h2h ? `<button class="ps-record" data-action="nav" data-view="rival" data-v="${esc(h2h.id)}" data-back="players"><span class="psr-main"><small>You vs ${esc(p.name)}</small><b><i class="w">${h2h.wins}</i> – <i class="l">${h2h.losses}</i></b></span><span class="psr-wl"><small>Ranked matches</small><b>${h2h.played}</b></span><span class="pf-go">${ICON.chevron}</span></button>`
      : `<p class="muted small">You haven’t played ${esc(p.name)} in ranked yet. Your head-to-head record shows here when you do.</p>`}</div>`;
}

/** Everything a saved player has done: putts made by distance, wins, scores, KOG rounds and Compass. */
function playerStatsHtml(p) {
  const s = R.playerStats(db.games, idsOf(p));
  const tile = (label, val) => `<div class="tile"><div class="tile-val">${val}</div><div class="tile-label">${label}</div></div>`;
  // First putts from each distance: birdie balls and the par ball together.
  const qs = Q.quickStats(db.quick, idsOf(p)); // Quick Play putts count too
  const firstPutts = (k) => {
    const b = s.byDist[k];
    return [b.birdie[0] + b.par[0] + qs.byDist[k][0], b.birdie[1] + b.par[1] + qs.byDist[k][1]];
  };
  const pctTile = (label, [made, tries], noun) => `<div class="pct-tile">
      <div class="pct-label">${label}</div>
      <div class="pct-val">${tries ? `${Math.round((made / tries) * 100)}%` : '—'}</div>
      <div class="pct-sub">${tries ? `(${made} of ${tries} ${noun} putts made)` : `(no ${noun} putts yet)`}</div>
    </div>`;
  const ballRows = Object.values(R.DISTANCES)
    .map((d) => {
      const b = s.byDist[d.key];
      return `<tr><th>${dn(d.key)}<small>${d.range}</small></th><td>${pctText(b.birdiePct)}<small>${b.birdie[0]}/${b.birdie[1]}</small></td><td>${pctText(b.parPct)}<small>${b.par[0]}/${b.par[1]}</small></td><td>${avgText(b.avgSet)}</td></tr>`;
    })
    .join('');
  return `
    ${qs.sessions ? `<p class="muted small">Includes ${qs.sessions} Compass Putt ${qs.sessions === 1 ? 'session' : 'sessions'}${qs.wins ? ` (${qs.wins} head-to-head ${qs.wins === 1 ? 'win' : 'wins'})` : ''}.</p>` : ''}
    ${winSection(overallRecord(idsOf(p)), { wins: 0, games: 0, signedOut: true })}
    <div class="section-head"><h2>Putts made</h2><span class="muted small">first putt from each spot</span></div>
    <div class="pct-grid">
      ${pctTile(dn('S'), firstPutts('S'), 'short')}
      ${pctTile(dn('M'), firstPutts('M'), 'medium')}
      ${pctTile(dn('L'), firstPutts('L'), 'long')}
      ${pctTile('<span class="d-E">Eagle</span>', s.eagle, 'eagle')}
    </div>
    <div class="tiles">
      ${tile('Games', s.games)}
      ${tile('Wins', s.wins)}
      ${tile('Avg score', avgText(s.avg))}
      ${tile('Best', s.best == null ? '—' : fs(s.best))}
      ${tile('Rounds as KOG', s.kingRounds)}
      ${tile('Rounds won', s.roundWins)}
      ${tile('3+ putt balls', s.threePlus + qs.threePlus)}
      ${tile('Balls tracked', s.balls + qs.balls)}
    </div>
    <div class="section-head"><h2>Birdie balls vs. par ball</h2></div>
    <table class="stats">
      <thead><tr><th></th><th>Birdie balls</th><th>Par ball</th><th>Avg set</th></tr></thead>
      <tbody>${ballRows}</tbody>
    </table>
    <p class="muted small">Stats count finished games only. Sets entered as a typed-in score count toward totals but not make percentages.</p>`;
}

/** The saved player who is you: the one with your name from Settings. */
function myPlayer() {
  const n = myName();
  if (!n || n === NAME_EXAMPLE) return null;
  const norm = (x) => String(x || '').trim().toLowerCase();
  const names = [n.first, n.nick, displayName(n).main].filter(Boolean).map(norm);
  return db.players.find((p) => names.includes(norm(p.name))) || null;
}
// ---------- My profile: the hub for your K.O.G. career ----------
// Every competitive number here comes from RANKED match records only (js/profilestats.js); casual games keep their
// own stats further down and never mix in. Ranked play isn't open yet, so until the K.O.G. server sends ranked
// records there are none. In conquest test mode, test records stand in so the screens can be tried.

/** Your ranked match records: from the server once ranked opens (ui.rankedRecords); test records in test mode. */
function myRankedRecords() {
  const server = ui.rankedRecords || [];
  if (!cqTestOn()) return PS.rankedRecords(server);
  const local = cqAsRanked() ? myMatchRecords().map((m) => ({ ...m, ranked: true })) : [];
  return PS.rankedRecords([...server, ...local, ...CQ.unpack(cqTestData().matches)]);
}
/** The line under the disclaimer while there's nothing real to show. */
const testNote = () => (cqTestOn() ? '<p class="pf-test">Conquest test mode is on: these numbers come from test records on this phone, not real ranked play. Turn it off in Settings.</p>' : '');

// Badges and banners you wear: any you've earned, picked separately. Until you pick one, the starter set.
const STARTER_ART = { banner: 'assets/starter-banner.svg', badge: 'assets/starter-badge.svg' };
const earnedIds = () => (getPref('kog.onboarded', '') ? conquests().earned : new Set());
function equipped() {
  let e = {};
  try { e = JSON.parse(getPref('kog.equip', '{}')) || {}; } catch { /* nothing picked */ }
  const have = earnedIds();
  const ok = (id) => (id && CH.ART.has(id) && have.has(id) ? id : '');
  return { badge: ok(e.badge), banner: ok(e.banner) };
}
const wornArt = (kind, id) => (id ? TN.art(`assets/challenges/${kind}-${id}.webp`) : STARTER_ART[kind]);
const RARITY_ORDER = Object.keys(CH.RARITY);
/** Your trophy showcase: up to 3 earned conquests you picked; until you pick, your rarest ones. */
function showcase() {
  const have = earnedIds();
  let picked = null;
  try { picked = JSON.parse(getPref('kog.showcase', 'null')); } catch { /* none */ }
  if (Array.isArray(picked)) return picked.filter((id) => have.has(id)).map((id) => CH.CHALLENGES.find((c) => c.id === id)).filter(Boolean).slice(0, 3);
  return CH.CHALLENGES.filter((c) => have.has(c.id)).sort((a, b) => RARITY_ORDER.indexOf(b.rarity) - RARITY_ORDER.indexOf(a.rarity)).slice(0, 3);
}
/** Your rank badge: the server's, once you're signed in and ranked. */
const myRank = () => (ui.profile && ui.profile.ranked_rank_index != null ? RK.RANKS[ui.profile.ranked_rank_index] || null : null);

/** The date you became Sworn this time (null if you're not). */
function swornSince(s) {
  if (!s || !s.sworn) return null;
  const times = myMatchTimes().filter((t) => t >= s.start);
  return Math.max(s.start + SWORN_DAYS * DAY_MS, times[ACTIVE_MATCHES - 1] || 0);
}
/** "✦ Sworn · Year 2": the seal, with your year once you've been loyal a full year. */
function sealText(s) {
  if (!s || !s.sworn) return '';
  const year = PS.veteranYear(s.days, s.sworn);
  return ` <span class="pf-seal">✦ Sworn${year ? ` · Year ${year}` : ''}</span>`;
}

/** Your player card at the top of the profile: banner, badge, rank, name, House and win % ball. */
function myProfileCard(rec) {
  const dn2 = displayName(myName());
  const eq = equipped();
  const banner = wornArt('banner', eq.banner);
  const h = myHouse();
  const s = h ? sworn() : null;
  const level = WR.levelFor(rec.wins, rec.played);
  const win = !rec.played ? 'No ranked yet' : WR.qualified(rec.played) ? `${PS.fmtPct(rec.pct)} wins` : `${rec.played}/${WR.MIN_RANKED_GAMES} to qualify`;
  return `<section class="me-hero pf-card">
    ${bnFill(banner, 'me')}<img class="me-banner" src="${banner}" alt="" draggable="false">
    <div class="me-plate">
      <img class="me-badge" src="${wornArt('badge', eq.badge)}" alt="" draggable="false">
      ${rankBadge(myRank(), 46)}
      <span class="me-name"><b>${esc(dn2.main)}</b>${dn2.sub ? `<small>${esc(dn2.sub)}</small>` : ''}<span>${h ? `House of ${SUIT_NAME[h]}` : 'No House yet'}${sealText(s)}</span></span>
      <span class="me-win">${WR.myBall(level, 40)}<small>${win}</small></span>
    </div>
  </section>`;
}
const PF_NOTE = '<p class="pf-disclaimer">All statistics are from Ranked Matches only. Casual Matches do not affect rank, statistics, or win percentage.</p>';

/** One of the six stat boxes. */
function statTile(key, ms) {
  const st = PS.STATS[key];
  const v = PS.stat(key, ms);
  let sub;
  if (st.kind === 'first') sub = v.tries ? `${fmtN(v.made)} of ${fmtN(v.tries)} ${st.name} putts made` : `No ${st.name} putts yet`;
  else if (key === 'birdie') sub = v.tries ? `Birdie or better on ${fmtN(v.made)} of ${fmtN(v.tries)} birdie chances` : 'No birdie chances yet';
  else sub = v.tries ? `Par or better on ${fmtN(v.made)} of ${fmtN(v.tries)} balls` : 'No balls yet';
  const small = v.tries && v.tries < PS.SMALL_SAMPLE ? '<span class="ps-small">small sample</span>' : '';
  return `<button class="ps-tile ps-${key}" data-action="nav" data-view="pstat" data-v="${key}" aria-label="${st.name}: ${PS.fmtPct(v.pct)}. ${sub}. Tap for the breakdown.">
    <span class="ps-label">${st.name}${st.kind === 'outcome' ? ' %' : ''}</span>
    <span class="ps-val">${PS.fmtPct(v.pct)}</span>
    <span class="ps-sub">${sub}</span>${small}
  </button>`;
}
/** The full-width record: win %, wins and losses, the ball. */
function recordTile(rec) {
  const level = WR.levelFor(rec.wins, rec.played);
  return `<button class="ps-record" data-action="nav" data-view="precord" aria-label="Win rate ${PS.fmtPct(rec.pct)}, ${rec.wins} wins and ${rec.losses} losses. Tap for your full record.">
    <span class="psr-ball">${WR.myBall(level, 46)}<small>Win % ball</small></span>
    <span class="psr-main"><small>Win rate</small><b>${PS.fmtPct(rec.pct)}</b></span>
    <span class="psr-wl"><small>Wins – Losses</small><b><i class="w">${rec.wins}</i> – <i class="l">${rec.losses}</i></b><small>${plural(rec.played, 'ranked match')}</small></span>
    <span class="pf-go">${ICON.chevron}</span>${rec.played && !WR.qualified(rec.played) ? `<span class="psr-q">${WR.qualifyText(rec.played)}</span>` : ''}
  </button>`;
}
/** Kingdom, Realm and League standings: real ones only, so they wait for ranked. */
function standingsHtml() {
  const row = (label, tab, text) => `<button class="pf-row" data-action="pf-board" data-v="${tab}"><span><small>${label}</small><b>${text}</b></span><span class="pf-go">${ICON.chevron}</span></button>`;
  return `<div class="pf-rows">
    ${row('Kingdom', 'kingdoms', 'Your standing in your Kingdom shows once ranked opens.')}
    ${row('Realm', 'realms', 'Your standing in your Realm shows once ranked opens.')}
    ${row('League', 'empires', 'Your standing in your League shows once ranked opens.')}
  </div>
  <p class="muted small">Your Kingdom is the state, province or county you sign up in, and your League is that country. Tap one to see its leaderboard.</p>`;
}
const hubRow = (view, title, line) => `<button class="pf-hub" data-action="nav" data-view="${view}"><span><b>${title}</b><small>${line}</small></span><span class="pf-go">${ICON.chevron}</span></button>`;
/** Career, or the current season: the switch shows only while a real season runs (none in the Founding Period). */
const seasonView = () => ui.pfSeason === 'season' && !!RK.currentSeason();
function seasonSeg() {
  if (!RK.currentSeason()) return '';
  const v = seasonView() ? 'season' : 'career';
  const opt = (k, label) => `<button class="seg-opt" data-action="pf-season" data-v="${k}" aria-pressed="${v === k}">${label}</button>`;
  return `<div class="seg-wide pf-seg" role="group" aria-label="Career or this season">${opt('career', 'Career')}${opt('season', 'Current season')}</div>`;
}
const seasonWait = () => `<section class="card pf-empty"><p><b>${esc(RK.currentSeason()?.name || 'This season')}:</b> season stats come from the K.O.G. server. Your career stats never reset.</p></section>`;
/** Where the competitive calendar stands, in a line (no made-up dates). */
function phaseNote() {
  const p = RK.phase();
  if (p === 'beta') return 'K.O.G.’s first year after launch is its <b>Founding Period</b>: no seasons and no rank resets, so every rank you climb and everything you earn carries forward.';
  if (p === 'founding') return `K.O.G. is in its <b>Founding Period</b> until ${RK.foundingEnds().toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}: no seasons and no rank resets.`;
  const s = RK.currentSeason();
  return s ? `<b>${esc(s.name)}</b> runs to ${new Date(`${s.end}T00:00:00`).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}.` : 'No season is running.';
}
/** Highest rank and rating, and (once seasons run) season finishes, championships and House Wars. Real data only. */
function historyHtml() {
  const pf = ui.profile || {};
  const peak = pf.ranked_peak_rank_index != null ? RK.RANKS[pf.ranked_peak_rank_index] || null : null;
  const past = ui.seasonHistory || []; // from the server: [{ name, finish, rankIndex, champion, houseWars }]
  const place = (n) => { const t = n % 100; return `${n}${t >= 11 && t <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`; };
  const row = (label, val) => `<div class="pf-row static"><span><small>${label}</small><b>${val}</b></span></div>`;
  return `<div class="pf-rows">
    ${row('Highest career rank', peak ? `${rankBadge(peak, 26)} ${esc(peak.name)}` : 'Shows once you’re ranked')}
    ${row('Highest career rating', pf.ranked_peak_mmr != null ? `${fmtN(pf.ranked_peak_mmr)} MMR` : '—')}
    ${past.map((s) => row(esc(s.name), `${s.rankIndex != null ? esc(RK.RANKS[s.rankIndex]?.name || '') : 'Unranked'}${s.finish ? ` · finished ${place(s.finish)}` : ''}${s.champion ? ' · Champion' : ''}${s.houseWars ? ` · ${fmtN(s.houseWars)} House Wars points` : ''}`)).join('')}
  </div>
  <p class="muted small">${phaseNote()}${past.length ? '' : ` Season finishes, championships and House Wars show here once ${RK.currentSeason() ? 'a season ends' : 'seasons begin'}.`}</p>`;
}
const noRanked = () => '<section class="card pf-empty"><p><b>No ranked matches yet.</b> These fill in from your first ranked match. Ranked opens with the K.O.G. server.</p></section>';

function viewMe() {
  const ms = myRankedRecords();
  const rec = PS.record(ms);
  const pp = PS.passport(ms);
  const rv = PS.rivals(ms);
  const rival = PS.primaryRival(rv);
  const cq = conquests();
  const total = CH.CHALLENGES.length;
  const earned = CH.CHALLENGES.filter((c) => cq.earned.has(c.id)).length;
  const cards = collected();
  const h = myHouse();
  const s = h ? sworn() : null;
  const me = myPlayer();
  const shown = showcase();
  const rivalLine = rival ? `Your rival: ${esc(oppName(rival))} (${rival.wins}–${rival.losses})` : rv.length ? `${plural(rv.length, 'opponent')} so far. A rival takes ${PS.RIVAL_MIN} matches with one player.` : 'Head-to-head records start with your first ranked match.';
  return `${topbar('My profile')}
  <main class="page pf">
    ${myProfileCard(rec)}
    ${PF_NOTE}
    ${testNote()}
    ${ms.length ? '' : noRanked()}
    <div class="ps-grid">${['S', 'M', 'L', 'E'].map((k) => statTile(k, ms)).join('')}</div>
    <div class="ps-grid">${statTile('birdie', ms)}${statTile('par', ms)}</div>
    ${recordTile(rec)}
    <div class="section-head"><h2>Standings</h2></div>
    ${standingsHtml()}
    <div class="section-head"><h2>Competitive history</h2></div>
    ${historyHtml()}
    <div class="section-head"><h2>Your career</h2></div>
    <div class="pf-hubs">
      ${hubRow('passport', 'Royal Passport', pp.matches ? `${plural(pp.met, 'opponent')} met · ${plural(pp.visited.kingdoms.size, 'Kingdom')} played in` : 'Fills in as you play ranked around the K.O.G. world.')}
      ${hubRow('rivals', 'Royal Rivals', rivalLine)}
      ${hubRow('p-conquests', 'Conquests', `${earned} of ${total} earned · ${Math.round((earned / total) * 100)}%`)}
      ${hubRow('p-cards', 'Cards Collected', `${cards.size} of 32 · ${Math.round((cards.size / 32) * 100)}%`)}
      ${hubRow('p-loyalty', 'House Loyalty', h ? `House of ${SUIT_NAME[h]} · ${s.waiting ? `days start in ${plural(s.waitLeft, 'day')}` : plural(s.days, 'day')}${s.sworn ? ' · Sworn' : ''}` : 'Pick a House to start your days.')}
    </div>
    <div class="section-head"><h2>Trophy showcase</h2></div>
    ${shown.length ? `<div class="pf-show">${shown.map((c) => `<button class="ch-tile" data-action="nav" data-view="p-conquests" aria-label="${esc(c.name)}">${challengeTile(c, true)}</button>`).join('')}</div>` : '<p class="muted small">Your rarest conquests show here once you earn some. Pick which ones, and the badge and banner you wear, in Customize.</p>'}
    <button class="btn wide" data-action="nav" data-view="customize">Change badge, banner and showcase</button>
    <details class="pf-casual">
      <summary>Casual and practice stats <span class="muted small">games on this phone</span></summary>
      ${me ? playerStatsHtml(me) : `<p class="small">These show once you play. Add yourself as a player named <b>${esc(displayName(myName()).main)}</b> when you start a game (or match the name in Settings).</p>`}
    </details>
  </main>`;
}

/** An opponent's name: your saved player if you have one, else the name the match carried. */
function oppName(o) {
  const p = db.players.find((x) => idsOf(x).includes(o.id));
  if (p) return p.name;
  if (o.name) return o.name;
  const n = String(o.id).match(/(\d+)$/);
  return n ? `Opponent ${n[1]}` : 'Opponent';
}
const shortDay = (ms) => (ms ? new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '');
const pfHead = (title) => topbar(title, 'me');
/** A row of the windows table. */
const winRow = (label, v, note = '') => `<tr><th>${label}${note ? `<small>${note}</small>` : ''}</th><td>${fmtN(v.made)}</td><td>${fmtN(v.tries)}</td><td class="pst-pct">${PS.fmtPct(v.pct)}${v.tries && v.tries < PS.SMALL_SAMPLE ? '<small>small sample</small>' : ''}</td></tr>`;
/** The make % over time: each point is the last 10 ranked matches up to then. */
function trendGraph(key, ms) {
  const pts = PS.trend(key, ms, 10);
  if (pts.length < 2) return '<p class="muted small">The graph starts after your second ranked match.</p>';
  const W = 320;
  const H = 130;
  const x = (i) => 36 + (i / (pts.length - 1)) * (W - 44); // room on the left for the % labels
  const y = (p) => 8 + (1 - p / 100) * (H - 16);
  const line = pts.map((p, i) => `${x(i).toFixed(1)},${y(p.pct).toFixed(1)}`).join(' ');
  const grid = [0, 50, 100].map((g) => `<line x1="36" x2="${W - 8}" y1="${y(g)}" y2="${y(g)}" class="pg-grid"/><text x="30" y="${y(g) + 3}" text-anchor="end" class="pg-lbl">${g}%</text>`).join('');
  return `<svg class="pf-graph ps-${key}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Make percentage over your ranked matches">${grid}<polyline points="${line}" class="pg-line"/><circle cx="${x(pts.length - 1)}" cy="${y(pts[pts.length - 1].pct)}" r="3.5" class="pg-dot"/></svg>
    <p class="muted small">Each point is your make % over the 10 ranked matches up to then, oldest on the left.</p>`;
}
function compareHtml() {
  const row = (label) => `<div class="pf-row off"><span><small>${label}</small><b>Needs ranked data from the K.O.G. server</b></span></div>`;
  return `<div class="section-head"><h2>Compare</h2></div>
  <div class="pf-rows">${row('Another player')}${row('Your Kingdom’s average')}${row('Your Realm’s average')}${row('Your League’s average')}${row('All ranked players')}</div>
  <p class="muted small">Averages will come only from verified ranked matches on the server, each shown with its number of tries.</p>`;
}
const STAT_DEF = {
  first: (name) => (name === 'Eagle'
    ? 'First-putt makes: every eagle ball you putted in ranked that went in on the first putt.'
    : `First-putt makes: every ${name} ball you putted in ranked (birdie balls and the par ball) that went in on the first putt.`),
  birdie: 'Birdie or better: out of the balls where a birdie is possible (birdie balls and eagle balls; the par ball’s best is par), the ones you finished under par. A birdie ball in one putt, an eagle ball in two or fewer.',
  par: 'Par or better: out of every ball, the ones you finished without a bogey. A birdie ball in two putts or fewer, the par ball in one, an eagle ball in three or fewer.',
};
function viewPStat() {
  const key = PS.STATS[ui.params.v] ? ui.params.v : 'S';
  const st = PS.STATS[key];
  const ms = myRankedRecords();
  const w = PS.windows(key, ms);
  const ch = PS.change(key, ms);
  const upto = (n) => (w.matches < n ? `all ${w.matches} so far` : '');
  const season = seasonView();
  const unit = st.kind === 'first' ? ` ${st.name} putts made` : key === 'birdie' ? ' birdie chances' : ' balls';
  return `${pfHead(`${st.name}${st.kind === 'outcome' ? ' %' : ''}`)}
  <main class="page pf">
    <section class="pst-hero ps-${key}"><span class="ps-label">${st.name}${st.kind === 'outcome' ? ' %' : ''}</span><b>${PS.fmtPct(w.career.pct)}</b><span class="ps-sub">${fmtN(w.career.made)} of ${fmtN(w.career.tries)}${unit}</span></section>
    ${PF_NOTE}${testNote()}
    ${seasonSeg()}
    ${season ? seasonWait() : !w.career.tries ? noRanked() : `
    <table class="stats pst-table">
      <thead><tr><th></th><th>${st.kind === 'first' ? 'Made' : key === 'birdie' ? 'Birdie+' : 'Par+'}</th><th>Tries</th><th>%</th></tr></thead>
      <tbody>${winRow('Career', w.career)}${winRow('Last 10 matches', w.last10, upto(10))}${winRow('Last 25 matches', w.last25, upto(25))}${winRow('Last 50 matches', w.last50, upto(50))}</tbody>
    </table>
    <div class="section-head"><h2>Over time</h2></div>
    ${trendGraph(key, ms)}
    <p class="pf-trend">${ch ? `${ch.diff >= 0 ? '▲ Up' : '▼ Down'} ${Math.abs(ch.diff).toFixed(1)} points: ${PS.fmtPct(ch.recent.pct)} over your last ${ch.size} matches (${ch.recent.tries} tries), against ${PS.fmtPct(ch.before.pct)} over the ${ch.size} before.` : 'Improving or slipping shows after 20 ranked matches.'}</p>`}
    ${compareHtml()}
    <p class="muted small pf-def">${st.kind === 'first' ? STAT_DEF.first(st.name) : STAT_DEF[key]}</p>
  </main>`;
}

const MODES = [['all', 'All'], ['h2h', '1 v 1'], ['3p', '1v1v1'], ['duos', 'Duos']];
const marginTxt = (v) => (v == null ? '—' : `${v.toFixed(1)} strokes`);
function matchRow(m) {
  const vs = (m.opponents || []).map(oppName).join(', ');
  const res = m.won ? `<b class="w">Won</b>${m.puttOff ? ' in a putt-off' : ` by ${plural(m.margin, 'stroke')}`}` : `<b class="l">Lost</b>${Number.isFinite(m.margin) && m.margin > 0 ? ` by ${plural(m.margin, 'stroke')}` : ''}`;
  return `<div class="list-row static"><span class="list-main"><span class="list-title">${res} ${Number.isFinite(m.score) ? scoreTag(m.score) : ''}</span><span class="muted small">${shortDay(m.date)} · ${MODES.find(([k]) => k === m.mode)?.[1] || ''}${vs ? ` · vs ${esc(vs)}` : ''}</span></span></div>`;
}
function viewPRecord() {
  const ms = myRankedRecords();
  const mode = ui.pfMode || 'all';
  const rec = PS.record(ms, mode === 'all' ? null : mode);
  const all = PS.record(ms);
  const season = seasonView();
  const tile = (label, val) => `<div class="tile"><div class="tile-val">${val}</div><div class="tile-label">${label}</div></div>`;
  const level = WR.levelFor(all.wins, all.played);
  return `${pfHead('Competitive record')}
  <main class="page pf">
    ${PF_NOTE}${testNote()}
    ${seasonSeg()}
    <div class="seg-wide pf-seg" role="group" aria-label="Which matches">${MODES.map(([k, label]) => `<button class="seg-opt" data-action="pf-mode" data-v="${k}" aria-pressed="${mode === k}">${label}</button>`).join('')}</div>
    ${season ? seasonWait() : `
    <section class="ps-record static"><span class="psr-ball">${WR.myBall(level, 46)}<small>${level.name}</small></span><span class="psr-main"><small>Win rate</small><b>${PS.fmtPct(rec.pct)}</b></span><span class="psr-wl"><small>Wins – Losses</small><b><i class="w">${rec.wins}</i> – <i class="l">${rec.losses}</i></b><small>${plural(rec.played, 'ranked match')}</small></span></section>
    <div class="tiles">
      ${tile('Current win streak', rec.streak)}
      ${tile('Longest win streak', rec.longest)}
      ${tile('Avg margin of victory', marginTxt(rec.avgWin))}
      ${tile('Avg margin of defeat', marginTxt(rec.avgLoss))}
      ${tile('Avg score', avgText(rec.avgScore))}
      ${tile('Personal best', rec.best == null ? '—' : fs(rec.best))}
    </div>
    <p class="muted small">Win % counts every finished ranked match: a win is finishing first, anything else is a loss. The win % ball takes a color after ${WR.MIN_RANKED_GAMES} ranked matches${mode === 'all' ? '' : ', and always counts every mode together'}.${WR.qualified(all.played) ? '' : ` <b>${WR.qualifyText(all.played)}</b>`}</p>
    <div class="section-head"><h2>Recent matches</h2></div>
    ${rec.recent.length ? `<div class="list">${rec.recent.map(matchRow).join('')}</div>` : '<p class="muted">No ranked matches here yet.</p>'}`}
  </main>`;
}

function viewRivals() {
  const list = PS.rivals(myRankedRecords());
  const rival = PS.primaryRival(list);
  const row = (r) => `<button class="list-row" data-action="nav" data-view="rival" data-v="${esc(r.id)}">
      <span class="list-main"><span class="list-title">${esc(oppName(r))}${r.ruler && r.suit ? ` <span class="muted small">${cardName(r.ruler, r.suit)}</span>` : ''}</span>
      <span class="muted small">${plural(r.played, 'match')} · <b class="w">${r.wins}</b>–<b class="l">${r.losses}</b> · last ${shortDay(r.last)}</span></span>${ICON.chevron}</button>`;
  return `${pfHead('Royal Rivals')}
  <main class="page pf">
    ${PF_NOTE}${testNote()}
    ${rival ? `<section class="card pf-rival"><div class="eyebrow">Your rival</div><h2>${esc(oppName(rival))}</h2><p>${plural(rival.played, 'ranked match')} · <b class="w">${rival.wins}</b> wins, <b class="l">${rival.losses}</b> losses</p><button class="btn small-btn" data-action="nav" data-view="rival" data-v="${esc(rival.id)}">Head-to-head</button></section>` : `<p class="muted small">Your rival is the player you've met most in ranked, once you've played them ${PS.RIVAL_MIN} times.</p>`}
    ${list.length ? `<div class="section-head"><h2>Most played</h2></div><div class="list">${list.map(row).join('')}</div>` : noRanked()}
    <p class="muted small">Royal Rivals is a record, not a reward: no conquest asks you to play the same person again and again.</p>
  </main>`;
}
/** Head-to-head with one opponent. Also opened from their player page. */
function viewRival() {
  const r = PS.rivals(myRankedRecords()).find((x) => x.id === ui.params.v);
  const back = ui.params.back || 'rivals';
  if (!r) return `${topbar('Head-to-head', back)}<main class="page pf">${PF_NOTE}<section class="card pf-empty"><p>No ranked matches against this player yet.</p></section></main>`;
  const tile = (label, val) => `<div class="tile"><div class="tile-val">${val}</div><div class="tile-label">${label}</div></div>`;
  return `${topbar(esc(oppName(r)), back)}
  <main class="page pf">
    ${PF_NOTE}${testNote()}
    <section class="ps-record static"><span class="psr-main"><small>Head-to-head</small><b><i class="w">${r.wins}</i> – <i class="l">${r.losses}</i></b></span><span class="psr-wl"><small>Matches</small><b>${r.played}</b><small>last ${shortDay(r.last)}</small></span></section>
    <div class="tiles">
      ${tile('Current win streak vs them', r.streak)}
      ${tile('Longest win streak vs them', r.longest)}
      ${tile('Biggest win', r.bestWin == null ? '—' : plural(r.bestWin, 'stroke'))}
      ${tile('Biggest loss', r.worstLoss == null ? '—' : plural(r.worstLoss, 'stroke'))}
    </div>
    ${r.played > r.wins + r.losses ? `<p class="muted small">${plural(r.played - r.wins - r.losses, 'match')} went to a third player (1v1v1).</p>` : ''}
    <div class="section-head"><h2>Every match</h2></div>
    <div class="list">${r.games.map((x) => matchRow(x.m)).join('')}</div>
  </main>`;
}

/** Conquests that go with the Passport: meeting people and going places. */
const PASSPORT_CQ = ['stranger-danger', 'new-faces', 'social-butterfly', 'royal-court', 'triple-digits', 'worthy-opponent', 'battle-tested', 'run-the-gauntlet', 'throne-breaker', 'king-of-kings',
  'royal-sweep', 'royal-visit', 'royal-tour', 'foreign-royalty', 'four-of-a-kind', 'kingdom-hopper', 'conqueror', 'high-king', 'fifty-crowns', 'coast-to-coast'];
/** A conquest with its rule and progress bar. */
function cqLine(id, cq) {
  const ch = CH.CHALLENGES.find((c) => c.id === id);
  if (!ch) return '';
  const p = cq.progress[id];
  return `<div class="pf-cq"><div><b>${esc(ch.name)}</b> ${rarityInk(ch.rarity)}<p class="small">${esc(ch.how)}</p></div>${cqBar(p && cq.earned.has(id) ? { ...p, done: true } : p)}</div>`;
}
const placeChips = (codes, name) => (codes.size ? `<div class="pf-chips">${[...codes].map((c) => `<span>${esc(name(c))}</span>`).join('')}</div>` : '');
function viewPassport() {
  const ms = myRankedRecords();
  const p = PS.passport(ms);
  const cq = conquests();
  const tile = (label, val) => `<div class="tile"><div class="tile-val">${val}</div><div class="tile-label">${label}</div></div>`;
  const kName = (c) => KG.kingdomPlain(c) || c;
  const rName = (id) => KG.realmById(id)?.name || id;
  const lName = (c) => KG.EMPIRES[c]?.name || c;
  const block = (title, sets) => `<div class="section-head"><h2>${title}</h2></div>
    <div class="tiles">${tile('Kingdoms', sets.kingdoms.size)}${tile('Realms', sets.realms.size)}${tile('Leagues', sets.leagues.size)}${sets.courses ? tile('Golf courses', sets.courses.size) : ''}</div>
    ${placeChips(sets.kingdoms, kName)}${placeChips(sets.realms, rName)}${placeChips(sets.leagues, lName)}`;
  const cards = collected();
  return `${pfHead('Royal Passport')}
  <main class="page pf">
    ${PF_NOTE}${testNote()}
    ${ms.length ? '' : noRanked()}
    <div class="section-head"><h2>Who you’ve met</h2></div>
    <div class="tiles">${tile('Opponents met', p.met)}${tile('Opponents beaten', p.beat)}${tile('Kings met', p.kings)}${tile('Queens met', p.queens)}</div>
    <div class="pf-houses">${CR.SUITS.map((h) => `<span class="pf-house suit-${h}"><b>${SUIT_CHAR[h]} ${p.houses[h]}</b><small>${SUIT_NAME[h]}</small></span>`).join('')}</div>
    ${block('Where you’ve played', p.visited)}
    ${block('Where your opponents are from', p.from)}
    <div class="section-head"><h2>Cards collected</h2></div>
    <button class="pf-row" data-action="nav" data-view="p-cards"><span><small>Cards Collected</small><b>${cards.size} of 32 · ${Math.round((cards.size / 32) * 100)}%</b></span><span class="pf-go">${ICON.chevron}</span></button>
    <div class="section-head"><h2>Passport conquests</h2></div>
    ${PASSPORT_CQ.map((id) => cqLine(id, cq)).join('')}
  </main>`;
}

function viewPConquests() {
  const cq = conquests();
  const all = CH.CHALLENGES;
  const have = all.filter((c) => cq.earned.has(c.id));
  let at = {};
  try { at = JSON.parse(getPref(`${earnedKey()}At`, '{}')) || {}; } catch { /* none */ }
  const recent = have.filter((c) => at[c.id]).sort((a, b) => at[b.id] - at[a.id]).slice(0, 5);
  const frac = (c) => cq.progress[c.id].have / cq.progress[c.id].need;
  const near = all.filter((c) => !cq.earned.has(c.id) && cq.progress[c.id]?.have > 0).sort((a, b) => frac(b) - frac(a)).slice(0, 5);
  const byRarity = RARITY_ORDER.map((r) => {
    const list = all.filter((c) => c.rarity === r);
    const got = list.filter((c) => cq.earned.has(c.id)).length;
    return `<div class="pf-rar">${rarityInk(r)}<span class="pf-rar-bar"><i style="width:${list.length ? (got / list.length) * 100 : 0}%;background:${CH.RARITY[r].color}"></i></span><b>${got} / ${list.length}</b></div>`;
  }).join('');
  return `${pfHead('Conquests')}
  <main class="page pf">
    <section class="ps-record static"><span class="psr-main"><small>Earned</small><b>${have.length} <span class="muted">of ${all.length}</span></b></span><span class="psr-wl"><small>Complete</small><b>${Math.round((have.length / all.length) * 100)}%</b></span></section>
    <div class="section-head"><h2>By rarity</h2></div>
    <section class="card">${byRarity}</section>
    ${recent.length ? `<div class="section-head"><h2>Recently earned</h2></div>${recent.map((c) => cqLine(c.id, cq)).join('')}` : ''}
    <div class="section-head"><h2>Closest to earning</h2></div>
    ${near.length ? near.map((c) => cqLine(c.id, cq)).join('') : '<p class="muted small">Progress shows here once a conquest is under way.</p>'}
    <div class="section-head"><h2>Your badges and banners</h2><span class="muted small">${have.length}</span></div>
    ${have.length ? `<div class="pf-show">${have.map((c) => `<span class="ch-tile">${challengeTile(c, true)}</span>`).join('')}</div>` : '<p class="muted small">Every conquest you earn adds its badge and banner here.</p>'}
    <button class="btn primary wide" data-action="nav" data-view="challenges">All conquests</button>
  </main>`;
}

function viewPCards() {
  const cards = collected();
  const b = CR.breakdown(cards);
  const cq = conquests();
  const bar = (label, got, of) => `<div class="pf-rar"><span>${label}</span><span class="pf-rar-bar"><i style="width:${(got / of) * 100}%"></i></span><b>${got} / ${of}</b></div>`;
  return `${pfHead('Cards Collected')}
  <main class="page pf">
    <section class="ps-record static"><span class="psr-main"><small>Collected</small><b>${b.total} <span class="muted">of 32</span></b></span><span class="psr-wl"><small>Complete</small><b>${Math.round((b.total / 32) * 100)}%</b></span></section>
    <div class="section-head"><h2>By House</h2></div>
    <section class="card">${CR.SUITS.map((h) => bar(`${SUIT_CHAR[h]} ${SUIT_NAME[h]}`, b.houses[h], 8)).join('')}</section>
    <div class="section-head"><h2>Kings and Queens</h2></div>
    <section class="card">${bar('Kings', b.kings, 16)}${bar('Queens', b.queens, 16)}</section>
    <div class="section-head"><h2>Card collecting conquests</h2></div>
    ${CH.CHALLENGES.filter((c) => c.section === 'Card Collecting').map((c) => cqLine(c.id, cq)).join('')}
    <p class="muted small">Each opponent can give you one card, ever, and a newly picked deck becomes collectible after seven days. Cards you collect are yours for good.</p>
    <button class="btn primary wide" data-action="nav" data-view="cards">Open Cards Collected</button>
  </main>`;
}

function viewPLoyalty() {
  const h = myHouse();
  if (!h) return `${pfHead('House Loyalty')}<main class="page pf"><section class="card pf-empty"><p>Pick a House to start your days.</p><button class="btn small-btn" data-action="nav" data-view="house">Choose your House</button></section></main>`;
  const s = sworn();
  const since = swornSince(s);
  const year = PS.veteranYear(s.days, s.sworn);
  const loyal = loyaltyEarned();
  const next = s.sworn ? nextLoyalty(s.days) : null; // rewards count only while you're Sworn
  const tile = (label, val) => `<div class="tile"><div class="tile-val">${val}</div><div class="tile-label">${label}</div></div>`;
  const others = CH.CHALLENGES.filter((c) => c.section === 'House Loyalty' && c.suit !== h && loyal.has(c.id));
  return `${pfHead('House Loyalty')}
  <main class="page pf">
    <section class="ps-record static"><span class="psr-main"><small>Your House</small><b>${SUIT_CHAR[h]} ${SUIT_NAME[h]}</b></span><span class="psr-wl"><small>${s.waiting ? 'Days start in' : 'Days in the House'}</small><b>${s.waiting ? s.waitLeft : s.days}</b></span></section>
    <div class="tiles">
      ${tile('Sworn', s.sworn ? `✦ ${year ? `Year ${year}` : 'Yes'}` : 'Not yet')}
      ${tile('Sworn since', since ? shortDay(since) : '—')}
    </div>
    ${!s.sworn && !s.waiting ? `<div class="pf-cq"><div><b>Next: become Sworn</b><p class="small">${SWORN_DAYS} days in your House and ${ACTIVE_MATCHES} ranked matches. House Loyalty rewards count once you're Sworn.</p></div>${cqBar({ have: Math.min(s.days, SWORN_DAYS) + Math.min(s.matches, ACTIVE_MATCHES), need: SWORN_DAYS + ACTIVE_MATCHES, done: false })}<p class="small">${Math.min(s.days, SWORN_DAYS)} of ${SWORN_DAYS} days · ${Math.min(s.matches, ACTIVE_MATCHES)} of ${ACTIVE_MATCHES} matches</p></div>` : ''}
    ${next ? `<div class="pf-cq"><div><b>Next: ${esc(next.ch.name)}</b> ${rarityInk(next.ch.rarity)}<p class="small">${esc(next.ch.how)}</p></div>${cqBar({ have: s.days, need: next.days, done: false })}</div>` : ''}
    <p class="muted small">${year ? `A full year in your House adds a year to your Sworn seal: you're Sworn · Year ${year}.` : 'After a full year in your House, your Sworn seal shows your years: Sworn · Year 2, then Year 3, and on.'}</p>
    <div class="section-head"><h2>House of ${SUIT_NAME[h]}</h2></div>
    <div class="pf-show">${CH.loyaltyFor(h).map(([id, d]) => { const c = CH.CHALLENGES.find((x) => x.id === id); return `<span class="ch-tile">${challengeTile(c, loyal.has(id))}<small class="pf-days">${d} days</small></span>`; }).join('')}</div>
    ${others.length ? `<div class="section-head"><h2>From other Houses</h2></div><div class="pf-show">${others.map((c) => `<span class="ch-tile">${challengeTile(c, true)}</span>`).join('')}</div>` : ''}
    <p class="muted small">Days only count while you play at least ${ACTIVE_MATCHES} ranked matches in every ${PERIOD_DAYS}-day period. ${BOOST_NOTE} Badges and banners you’ve earned stay earned.</p>
    <button class="btn primary wide" data-action="nav" data-view="house">Open your House</button>
  </main>`;
}

/** Customize: wear any badge and any banner you've earned, and pick up to three conquests to show off. */
function viewCustomize() {
  const cq = conquests();
  const eq = equipped();
  const mine = CH.CHALLENGES.filter((c) => cq.earned.has(c.id));
  const withArt = mine.filter((c) => CH.ART.has(c.id));
  const shown = new Set(showcase().map((c) => c.id));
  const pick = (kind) => {
    const opt = (id, img, label) => `<button class="pf-pick${eq[kind] === id ? ' on' : ''}" data-action="equip" data-k="${kind}" data-v="${id}" aria-pressed="${eq[kind] === id}"><img src="${img}" alt="" draggable="false"><span>${label}</span></button>`;
    return `<div class="pf-picks ${kind}">${opt('', STARTER_ART[kind], 'Starter')}${withArt.map((c) => opt(c.id, wornArt(kind, c.id), esc(c.name))).join('')}</div>`;
  };
  return `${pfHead('Customize your card')}
  <main class="page pf">
    ${myProfileCard(PS.record(myRankedRecords()))}
    <p class="muted small">Only you can change your card. Other players see it in live games, and on your profile once accounts are on.</p>
    <div class="section-head"><h2>Badge</h2></div>${pick('badge')}
    <div class="section-head"><h2>Banner</h2></div>${pick('banner')}
    ${withArt.length ? '' : '<p class="muted small">Earn conquests to unlock their badges and banners.</p>'}
    <div class="section-head"><h2>Trophy showcase</h2><span class="muted small">${shown.size} of 3</span></div>
    ${mine.length ? `<div class="pf-show">${mine.map((c) => `<button class="ch-tile pf-showpick${shown.has(c.id) ? ' on' : ''}" data-action="showcase-toggle" data-v="${c.id}" aria-pressed="${shown.has(c.id)}">${challengeTile(c, true)}</button>`).join('')}</div><p class="muted small">Tap to add or remove (up to 3).</p>` : '<p class="muted small">Your showcase fills in with your rarest conquests once you earn some.</p>'}
  </main>`;
}

// ---------- Quick Play (Compass) ----------
const activeQuick = () => db.quick.find((q) => q.id === db.activeQuickId) || null;
const distList = (dists) => dists.map((d) => dn(d)).join(', ');
const qName = (q, pid) => (q.players.find((x) => x.id === pid) || { name: '?' }).name;
const qTitle = (q) => q.players.map((x) => x.name).join(' vs ');

function quickResumeCard() {
  const q = activeQuick();
  if (!q) return '';
  const done = q.status === 'done';
  return `<section class="card resume">
    <div>
      <div class="eyebrow">${done ? 'Compass Putt · finished' : 'Compass Putt in progress'}</div>
      <div class="resume-title">Compass · ${esc(qTitle(q))}</div>
      <div class="muted small">${distList(q.dists)}</div>
    </div>
    <div class="resume-actions">
      <button class="btn primary" data-action="nav" data-view="quick">${done ? 'View' : 'Resume'}</button>
      ${done ? '<button class="btn ghost small-btn" data-action="quick-close">Close</button>' : '<button class="btn ghost small-btn danger" data-action="quick-delete">Delete</button>'}
    </div>
  </section>`;
}

function viewQuickSetup() {
  const d = ui.qdraft;
  const opts = Object.values(R.DISTANCES)
    .map((x) => `<button class="dist-opt" data-action="quick-dist" data-d="${x.key}" aria-pressed="${d.dists.includes(x.key)}">${dn(x.key)}<small>${x.range}</small></button>`)
    .join('');
  const full = d.pids.length >= Q.MAX_PLAYERS;
  const chips = db.players
    .map((pl) => {
      const i = d.pids.indexOf(pl.id);
      return `<button class="chip ${i >= 0 ? 'on' : ''}" data-action="quick-player" data-pid="${pl.id}" ${i < 0 && full ? 'disabled' : ''} aria-pressed="${i >= 0}">${i >= 0 && d.pids.length > 1 ? `<b class="chip-n">${i + 1}</b>` : ''}${esc(pl.name)}</button>`;
    })
    .join('');
  const n = d.dists.length;
  const players = d.pids.length;
  const balls = n * 12;
  const ready = n && players;
  return `${topbar('Compass Putt')}
  <main class="page">
    <p><b>Compass.</b> Put 4 tees around one hole: north, east, south and west. Putt 3 balls from each tee. Every ball is a birdie ball: −1 if it drops, E in two, +1 in three.</p>
    ${compassFigure(d.dists[0] || 'M', 0)}
    <div class="section-head"><h2>Distances</h2><span class="muted small">pick any mix</span></div>
    <div class="dist-pick" role="group" aria-label="Distances">${opts}</div>
    <p class="muted small">${n ? `${balls} balls each, about ${Math.max(4, n * 4 * Math.max(1, players))} minutes${players > 1 ? ` for ${players} players` : ''}.` : 'Pick at least one distance.'}</p>
    <div class="section-head"><h2>Who’s putting?</h2><span class="muted">${players}/${Q.MAX_PLAYERS}</span></div>
    ${db.players.length ? `<div class="chips">${chips}</div>` : '<p class="muted">Add your name.</p>'}
    ${addPlayerForm(full)}
    <p class="muted small">${players > 1 ? 'Head-to-head: flip a tee to decide who putts first, and the order rotates every tee so everyone leads equally.' : 'Pick one player to practice solo, or 2–4 to go head-to-head.'}</p>
  </main>
  <footer class="dock">
    <button class="btn primary big" data-action="quick-start" ${ready ? '' : 'disabled'}>${!n ? 'Pick a distance' : !players ? 'Pick who’s putting' : players > 1 ? 'Start head-to-head' : 'Start Compass'}</button>
  </footer>`;
}

/** Compass Putt's start: flip a tee. Whoever it points at putts first; with 3–4 players, flip again between the rest. */
function viewQuickToss(q) {
  const rank = ui.qtoss || [];
  const done = rank.length === q.players.length;
  const list = q.players
    .map((pl) => {
      const i = rank.indexOf(pl.id);
      return `<button class="rank-btn ${i >= 0 ? 'on' : ''}" data-action="qtoss-pick" data-pid="${pl.id}" ${i >= 0 ? 'disabled' : ''}>
        <span class="rank-num">${i >= 0 ? i + 1 : ''}</span><span class="rank-name">${esc(pl.name)}</span>
        ${i === 0 ? '<span class="tag gold">Putts first</span>' : ''}
      </button>`;
    })
    .join('');
  const many = q.players.length > 2;
  const next = done ? ''
    : `<p class="prompt">${rank.length === 0 ? 'Who is the tee pointing at?' : `Flip again between the rest. Who putts ${ordinal(rank.length + 1)}?`}</p>`;
  return `${topbar('Flip a tee', 'home')}
  <main class="page">
    <section class="card">
      <ol class="steps">
        <li>Someone flips a tee onto the green.</li>
        <li>Whoever the pointy end points at putts first at the first tee.</li>
        ${many ? '<li>Flip again between the rest to see who goes next.</li>' : ''}
      </ol>
    </section>
    ${next}
    <div class="rank-list">${list}</div>
    <p class="muted small center">Pointing between two? Flip it again.</p>
    <p class="muted small center">After that, the order rotates every tee so everyone leads equally.</p>
  </main>
  <footer class="dock row">
    <button class="btn" data-action="qtoss-reset" ${rank.length ? '' : 'disabled'}>Reset</button>
    <button class="btn primary" data-action="qtoss-confirm" ${done ? '' : 'disabled'}>Start putting</button>
  </footer>`;
}

function quickBallRow(pid, d, t, j, putts) {
  const sc = R.ballScore('birdie', putts);
  const made = putts === 1;
  const missed = putts >= 2;
  const a = `data-p="${pid}" data-d="${d}" data-t="${t}" data-j="${j}"`;
  return `<div class="ball ${putts != null ? 'is-set' : ''}">
    <div class="ball-main">
      <span class="dot birdie" aria-hidden="true"></span>
      <span class="ball-label">Ball ${j + 1}</span>
      <div class="seg" role="group" aria-label="Ball ${j + 1}">
        <button class="seg-btn in ${made ? 'on' : ''}" aria-pressed="${made}" data-action="qball" ${a} data-v="in">In</button>
        <button class="seg-btn miss ${missed ? 'on' : ''}" aria-pressed="${missed}" data-action="qball" ${a} data-v="miss">Miss</button>
      </div>
      <span class="ball-score">${sc === null ? '' : scoreTag(sc)}</span>
    </div>
    ${missed ? `<div class="holeout">
      <span class="muted small">Holed out in</span>
      <div class="stepper">
        <button data-action="qball" ${a} data-v="dec" ${putts <= 2 ? 'disabled' : ''} aria-label="One fewer putt">−</button>
        <span class="stepper-val">${putts} putts</span>
        <button data-action="qball" ${a} data-v="inc" aria-label="One more putt">+</button>
      </div>
    </div>` : ''}
  </div>`;
}

/** The tee on screen: the one picked, else the first unfinished tee at this distance. */
function currentTee(q, d) {
  if (ui.qtee != null && ui.qtee >= 0 && ui.qtee < Q.TEES.length) return ui.qtee;
  const t = Q.TEES.findIndex((_, i) => !Q.teeDone(q, d, i));
  return t >= 0 ? t : Q.TEES.length - 1;
}

function viewQuick() {
  const q = activeQuick();
  if (!q) return viewHome();
  if (q.status === 'toss') return viewQuickToss(q);
  if (q.status === 'tiebreak') return viewQuickTiebreak(q);
  if (q.status === 'done') return viewQuickResult(q);
  const solo = q.players.length === 1;
  const step = Math.min(ui.qstep || 0, q.dists.length - 1);
  const d = q.dists[step];
  const t = currentTee(q, d);
  const order = Q.teeOrder(q, d, t);
  const distTabs = q.dists
    .map((x, i) => `<button class="chip ${i === step ? 'on' : ''}" data-action="quick-tab" data-i="${i}" aria-pressed="${i === step}">${Q.distDone(q, x) ? '✓ ' : ''}${R.DISTANCES[x].name}</button>`)
    .join('');
  const teeTabs = Q.TEES
    .map((name, i) => `<button class="chip ${i === t ? 'on' : ''}" data-action="quick-tee" data-t="${i}" aria-pressed="${i === t}">${Q.teeDone(q, d, i) ? '✓ ' : ''}${name}</button>`)
    .join('');
  const blocks = order
    .map((pid, i) => `<section class="set ${Q.teeScore(q, pid, d, t) !== null ? 'complete' : ''}">
      <div class="set-head">
        <div><div class="set-title">${solo ? `${Q.TEES[t]} tee` : `${ordinal(i + 1)} · ${esc(qName(q, pid))}`}</div><div class="muted small">${dn(d)} · ${R.DISTANCES[d].range}</div></div>
        ${scoreTag(Q.teeScore(q, pid, d, t, { partial: true }), 'big')}
      </div>
      ${q.tees[pid][d][t].map((pt, j) => quickBallRow(pid, d, t, j, pt)).join('')}
    </section>`)
    .join('');
  const board = solo
    ? `<div class="quick-total"><span><b>${esc(q.players[0].name)}</b></span><span class="muted small">Total ${scoreTag(Q.playerScore(q, q.players[0].id, { partial: true }))}</span></div>`
    : `<ol class="board plain mini-board">${Q.standings(q).map((x, i) => `<li><span class="board-rank">${i + 1}</span><span class="board-name">${esc(x.name)}</span>${scoreTag(Q.playerScore(q, x.id, { partial: true }))}</li>`).join('')}</ol>`;
  const nextTee = Q.TEES.findIndex((_, i) => i !== t && !Q.teeDone(q, d, i));
  const nextDist = q.dists.findIndex((x, i) => i !== step && !Q.distDone(q, x));
  const atTee = order.reduce((n, pid) => n + q.tees[pid][d][t].filter((x) => x != null).length, 0);
  let dock;
  if (Q.quickDone(q)) dock = `<button class="btn primary big" data-action="quick-finish">${solo ? 'See my score' : 'See who won'}</button>`;
  else if (Q.teeDone(q, d, t) && nextTee >= 0) dock = `<button class="btn primary big" data-action="quick-tee" data-t="${nextTee}">Next: ${Q.TEES[nextTee]} tee ${ICON.chevron}</button>`;
  else if (Q.distDone(q, d) && nextDist >= 0) dock = `<button class="btn primary big" data-action="quick-tab" data-i="${nextDist}">Next: ${R.DISTANCES[q.dists[nextDist]].name} ${ICON.chevron}</button>`;
  else dock = `<button class="btn big" disabled>${atTee} of ${order.length * Q.BALLS_PER_TEE} balls at this tee</button>`;
  return `${topbar(solo ? 'Compass Putt' : 'Compass Putt · head-to-head')}
  <main class="page">
    ${q.dists.length > 1 ? `<div class="quick-tabs">${distTabs}</div>` : ''}
    <div class="quick-tabs tee-tabs">${teeTabs}</div>
    ${compassFigure(d, t, `<b>${Q.TEES[t]}</b> tee: ${dn(d)}, ${R.DISTANCES[d].range} from the hole.${solo ? '' : ` ${esc(qName(q, order[0]))} putts first here.`}`)}
    ${board}
    ${blocks}
  </main>
  <footer class="dock">${dock}</footer>`;
}

function viewQuickTiebreak(q) {
  const names = q.tiedIds.map((id) => `<b>${esc(qName(q, id))}</b>`).join(', ').replace(/, ([^,]*)$/, ' and $1');
  const total = Q.playerScore(q, q.tiedIds[0]);
  const buttons = q.tiedIds.map((id) => `<button class="rank-btn" data-action="qtb-win" data-pid="${id}"><span class="rank-name">${esc(qName(q, id))}</span>${ICON.chevron}</button>`).join('');
  return `${topbar('Tie-breaker', 'home')}
  <main class="page">
    <section class="card callout">${ICON.crown}<div>${names} are tied at <b>${fs(total)}</b>. One toss decides it.</div></section>
    <section class="card">
      <ol class="steps">
        <li>Toss a ball onto the green. Where it lands is the marker.</li>
        <li>Each tied player putts once from there to the hole furthest from it.</li>
        <li>Closest to the hole wins. Too close to call? Toss again.</li>
      </ol>
    </section>
    ${tiebreakFigure()}
    <div class="section-head"><h2>Toss ${q.tieTosses}: who was closest?</h2></div>
    <div class="rank-list">${buttons}</div>
    <button class="btn wide" data-action="qtb-retoss">Too close to call: toss again</button>
  </main>`;
}

function viewQuickResult(q) {
  const solo = q.players.length === 1;
  const made = (pid) => {
    const all = q.dists.flatMap((d) => q.tees[pid][d].flat());
    return [all.filter((x) => x === 1).length, all.length];
  };
  if (solo) {
    const pid = q.players[0].id;
    const [m, n] = made(pid);
    const rows = q.dists
      .map((d) => `<li><span class="board-name">${dn(d)} <span class="muted small">${q.tees[pid][d].flat().filter((x) => x === 1).length} of ${q.tees[pid][d].flat().length} made</span></span>${scoreTag(Q.distScore(q, pid, d))}</li>`)
      .join('');
    return `${topbar('Compass Putt')}
    <main class="page">
      <section class="result-big">
        <div class="eyebrow">${esc(q.players[0].name)} · ${distList(q.dists)}</div>
        ${scoreTag(Q.playerScore(q, pid), 'big')}
        <p class="muted">${m} of ${n} putts made on the first try (${Math.round((m / n) * 100)}%).</p>
      </section>
      <ol class="board plain">${rows}</ol>
      <p class="muted small">These putts count toward ${esc(q.players[0].name)}’s stats.</p>
    </main>
    <footer class="dock row"><button class="btn" data-action="quick-again">Play again</button><button class="btn primary" data-action="quick-close">Done</button></footer>`;
  }
  const s = Q.standings(q);
  // A tie-breaker winner ranks ahead of the players they tied with.
  s.unshift(...s.splice(s.findIndex((x) => x.id === q.winnerId), 1));
  const rows = s
    .map((x, i) => {
      const [m, n] = made(x.id);
      return `<li><span class="board-rank">${i + 1}</span><span class="board-name">${x.id === q.winnerId ? `<span class="gold">${ICON.crown}</span>` : ''}${esc(x.name)} <span class="muted small">${m} of ${n} made</span></span>${scoreTag(x.total)}</li>`;
    })
    .join('');
  const w = s[0];
  return `${topbar('Compass · head-to-head')}
  <main class="page">
    <section class="winner">
      <div class="hero-crown">${ICON.crown}</div>
      <div class="eyebrow">Compass winner · ${distList(q.dists)}</div>
      <div class="winner-name">${esc(w.name)}</div>
      <div>${scoreTag(w.total, 'big')}${q.tieTosses ? ` <span class="muted small">won the tie-breaker${q.tieTosses > 1 ? ` on toss ${q.tieTosses}` : ''}</span>` : ''}</div>
    </section>
    <ol class="board">${rows}</ol>
    <p class="muted small">Everyone’s putts count toward their own stats.</p>
  </main>
  <footer class="dock row"><button class="btn" data-action="quick-again">Rematch</button><button class="btn primary" data-action="quick-close">Done</button></footer>`;
}


// ---------- Ranked (preview) ----------
/** A typical MMR for a rank, for the calculator. */
const rankMid = (r) => (r.min === -Infinity ? RK.FLOOR - 20 : r.max === Infinity ? r.min + 20 : Math.round((r.min + r.max) / 2));

function duosCalculator() {
  const st = ui.rkd || (ui.rkd = { a1: 12, a2: 21, b1: 2, b2: 8, result: null }); // Silver III + Plat IV vs Copper III + Bronze II
  const opt = (sel) => RK.RANKS.map((r) => `<option value="${r.index}" ${r.index === sel ? 'selected' : ''}>${r.name}</option>`).reverse().join('');
  const pick = (k, label) => `<label class="field"><span>${label}</span><select data-rkd="${k}">${opt(st[k])}</select></label>`;
  let result = '';
  if (st.result) {
    const placed = (i) => ({ mmr: rankMid(RK.RANKS[i]), games: 40, rankIndex: i });
    const [ta, tb] = RK.rateTeams([placed(st.a1), placed(st.a2)], [placed(st.b1), placed(st.b2)], st.result === 'a' ? 1 : 0);
    const row = (i, r) => `<li><span class="board-name">${rankBadge(RK.RANKS[i], 26)} ${RK.RANKS[i].name}</span><span class="score ${r.change >= 0 ? 'under' : 'over'}">${r.change >= 0 ? '+' : '−'}${Math.abs(r.change)}</span></li>`;
    result = `<p class="muted small">${st.result === 'a' ? 'Team 1' : 'Team 2'} wins:</p>
      <ol class="board plain duo-result">${row(st.a1, ta[0])}${row(st.a2, ta[1])}<li class="duo-sep">vs</li>${row(st.b1, tb[0])}${row(st.b2, tb[1])}</ol>`;
  }
  return `<div class="section-head"><h2>Try a duos match</h2></div>
  <section class="card rk-calc">
    <div class="duo-grid">
      <div><div class="eyebrow">Team 1</div>${pick('a1', 'Player 1')}${pick('a2', 'Player 2')}</div>
      <div><div class="eyebrow">Team 2</div>${pick('b1', 'Player 3')}${pick('b2', 'Player 4')}</div>
    </div>
    <div class="row-btns"><button class="btn" data-action="rkd-play" data-v="a">Team 1 wins</button><button class="btn" data-action="rkd-play" data-v="b">Team 2 wins</button></div>
    ${result}
  </section>`;
}

function viewRanked() {
  const st = ui.rk || (ui.rk = { me: 14, opp: 19, placement: false, result: null });
  const opt = (sel) => RK.RANKS.map((r) => `<option value="${r.index}" ${r.index === sel ? 'selected' : ''}>${r.name}</option>`).reverse().join('');
  const me = RK.RANKS[st.me];
  const opp = RK.RANKS[st.opp];
  let result = '';
  if (st.result) {
    const mine = { mmr: rankMid(me), games: st.placement ? 3 : 40, rankIndex: st.placement ? null : me.index };
    const theirs = { mmr: rankMid(opp), games: 40, rankIndex: opp.index };
    const [a] = RK.rate1v1(mine, theirs, st.result === 'win' ? 1 : 0);
    const after = a.rankIndex != null ? RK.RANKS[a.rankIndex] : null;
    result = `<section class="card rk-result ${a.change >= 0 ? 'up' : 'down'}">
      <div class="rk-change">${a.change >= 0 ? '+' : '−'}${Math.abs(a.change)} <span>MMR</span></div>
      <p>${st.result === 'win' ? 'Win' : 'Loss'} against <b>${opp.name}</b> as ${st.placement ? 'a player in placements' : `<b>${me.name}</b>`}.${after && after.index !== me.index ? ` That moves you to <b>${after.name}</b>.` : ''}</p>
    </section>`;
  }
  const ladder = [...RK.TIERS]
    .reverse()
    .map((tier) => {
      const ranks = RK.RANKS.filter((r) => r.tier === tier.key);
      if (tier.single) {
        const r = ranks[0];
        return `<div class="rk-tier rk-master">
          ${rankBadge(r, 88)}
          <div><div class="rk-tier-name" style="color:${tier.color}">${tier.name}</div><div class="muted small">The top of the ladder. ${r.min}+ MMR.</div></div>
        </div>`;
      }
      return `<div class="rk-tier">
        <div class="rk-tier-name" style="color:${tier.dark}">${tier.name}</div>
        <div class="rk-row">${ranks.map((r) => `<div class="rk-cell">${rankBadge(r, 46)}<b>${r.numeral}</b><small>${r.min === -Infinity ? `under ${r.max + 1}` : r.max === Infinity ? `${r.min}+` : r.min}</small></div>`).join('')}</div>
      </div>`;
    })
    .join('');
  return `${topbar('Ranked · preview', ui.params.back || 'home')}
  <main class="page">
    <section class="card soon">
      <div class="eyebrow">Coming with accounts</div>
      <p class="small">Ranked play needs sign-in, so every result is confirmed by both players on their own phones and saved on the server, where nobody can edit it. This page shows the ranks and exactly how the rating will move.</p>
    </section>

    <div class="section-head"><h2>Try a match</h2></div>
    <section class="card rk-calc">
      <div class="rk-vs">
        <label class="field"><span>You</span><select data-rk="me">${opt(st.me)}</select></label>
        <div class="rk-badges">${st.placement ? rankBadge(null, 40) : rankBadge(me, 40)}<span class="vs">vs</span>${rankBadge(opp, 40)}</div>
        <label class="field"><span>Opponent</span><select data-rk="opp">${opt(st.opp)}</select></label>
      </div>
      <label class="switch-row compact"><input type="checkbox" data-rk="placement" ${st.placement ? 'checked' : ''}><span><b>I’m still in placements</b><span class="muted small">First ${RK.PLACEMENT_MATCHES} matches swing much more.</span></span></label>
      <div class="row-btns"><button class="btn primary" data-action="rk-play" data-v="win">I win</button><button class="btn" data-action="rk-play" data-v="loss">I lose</button></div>
    </section>
    ${result}

    ${duosCalculator()}

    <div class="section-head"><h2>The ladder</h2><span class="muted small">MMR to reach each rank</span></div>
    <div class="rk-ladder">${ladder}</div>

    <button class="btn wide wb-button" data-action="nav" data-view="winballs">${WR.myBall(WR.LEVELS[7], 30)} Win % Breakdown</button>
    <div class="section-head"><h2>How ranked works</h2></div>
    <ul class="rk-rules">
      <li><b>Placements:</b> everyone starts Unranked. Your first ${RK.PLACEMENT_MATCHES} ranked matches move your rating a lot, then your badge appears.</li>
      <li><b>Rank gaps matter:</b> beat someone ranked above you and you gain more; lose to someone below you and you lose more. The bigger the gap, the bigger the swing.</li>
      <li><b>No flip-flopping:</b> you only drop a division once you’re ${RK.DEMOTION_BUFFER} MMR below its floor.</li>
      <li><b>Only verified players, only head-to-head:</b> solo games never change your rank.</li>
      <li><b>Ranked duos:</b> 2 v 2, all four players verified, and any ranks can team up, even Diamond I with Copper V. Each player is rated on their own MMR against the other team, so the higher-ranked teammate loses more on a loss and gains less on a win.</li>
      <li><b>No boosting:</b> playing the same person again the same day counts half, then a quarter.</li>
      <li><b>Locked matches:</b> bail within an hour of a scheduled match and lose ${RK.BAIL_PENALTY} MMR.</li>
      <li><b>Founding Period:</b> K.O.G.’s first year after launch has no seasons and no rank resets. Keep climbing; everything you earn carries forward.</li>
      <li><b>Seasons, later:</b> they start only once enough people play. A new season gives ranks a gentle soft reset (never back to the bottom), and your career record, win % ball, conquests, badges, cards and House Loyalty never reset.</li>
    </ul>
  </main>`;
}

// ---------- nameplate: [badge] [rank] gamertag [win % ball], all on a banner ----------
/** A signed-in player's nameplate. The rank may get a soft reset once seasons begin; the win % ball never resets. */
function nameplate(pf, cls = '', { badge = cls === 'big' ? 30 : 18, ball = '0.85em', suit = '' } = {}) {
  const rank = pf.ranked_rank_index != null ? RK.RANKS[pf.ranked_rank_index] : null;
  const level = WR.levelFor(pf.ranked_wins || 0, pf.ranked_games || 0);
  return `<span class="nameplate np ${bannerClass(pf.banner)} ${cls}">${badgeHtml(pf.badge, Math.round(badge * 1.02))}${rankBadge(rank, badge)}<b>${esc(pf.gamertag)}</b>${WR.winBall(level, ball, '', pf.house || suit)}${pf.id_verified ? '<span class="check" title="Verified">✓</span>' : ''}</span>`;
}

/** Games played against other people (any mode) and how many this person won. */
function overallRecord(ids) {
  const mine = (list) => list.find((x) => ids.includes(x.id));
  let games = 0;
  let wins = 0;
  for (const g of db.games) {
    if (g.status !== 'done' || !(R.isCoop(g) || g.players.length > 1)) continue;
    const me = mine(R.people(g));
    if (!me) continue;
    games++;
    if (R.unitOf(g, me.id) === g.winnerId) wins++;
  }
  for (const q of db.quick) {
    if (q.status !== 'done' || q.players.length < 2 || !mine(q.players)) continue;
    games++;
    if (ids.includes(q.winnerId)) wins++;
  }
  return { games, wins };
}

/** The "Win %" section shared by local profiles and accounts. */
function winSection(overall, ranked) {
  const level = WR.levelFor(ranked.wins, ranked.games);
  const pct = (w, g) => (g ? `${Math.round((w / g) * 100)}%` : '—');
  const rankedNote = ranked.signedOut
    ? 'Ranked needs an account.'
    : ranked.games < WR.MIN_RANKED_GAMES
      ? WR.qualifyText(ranked.games)
      : `${ranked.wins} wins in ${ranked.games} ranked matches. Never resets.`;
  return `<div class="section-head"><h2>Win %</h2><button class="link" data-action="nav" data-view="winballs">How the golf balls are earned</button></div>
  <div class="win-grid">
    <div class="pct-tile win-tile">
      ${WR.myBall(level, 46)}
      <div class="pct-label">Ranked</div>
      <div class="pct-val">${pct(ranked.wins, ranked.games)}</div>
      <div class="pct-sub">${rankedNote}</div>
    </div>
    <div class="pct-tile">
      <div class="pct-label">Overall</div>
      <div class="pct-val">${pct(overall.wins, overall.games)}</div>
      <div class="pct-sub">${overall.games ? `${overall.wins} of ${overall.games} games against others` : 'No games against others yet'} · no ball</div>
    </div>
  </div>`;
}

function viewWinBalls() {
  const rows = WR.LEVELS.map((l) => `<li>
      ${WR.myBall(l, 44)}
      <span class="board-name">${l.name}</span>
      <span class="wb-min">${l.min === null ? `first ${WR.MIN_RANKED_GAMES} matches` : `${l.min}%+`}</span>
    </li>`).join('');
  const example = { gamertag: 'Tommy P.', ranked_rank_index: RK.RANKS.find((r) => r.name === 'Gold II').index, ranked_wins: 61, ranked_games: 100, badge: 'kog', banner: 'felt' };
  return `${topbar('Win % Breakdown', 'ranked')}
  <main class="page">
    <p>The golf ball at the end of your nameplate shows your <b>ranked win %</b> across every season. Ranks never reset in K.O.G.’s first year (the Founding Period), and when seasons begin later they get only a gentle soft reset; the ball never resets. It’s a flex that sticks, and it wears your House’s suit.</p>
    <section class="card np-example"><div class="eyebrow">How it looks</div>${nameplate(example, 'big', { badge: 34, ball: '1.2em', suit: WR.mySuit() || 'spades' })}<p class="muted small">Badge, Gold II rank, name and an orange ball for winning 61% of ranked matches, all on a banner.</p></section>
    <ol class="board plain wb-table">${rows}</ol>
    <ul class="rk-rules">
      <li>Only <b>ranked</b> matches count. Your overall win % shows on your profile but doesn’t earn a color.</li>
      <li>You need ${WR.MIN_RANKED_GAMES} ranked matches before the ball takes a color. Until then it’s the plain Unrated ball, whatever your win % (your wins, losses and win % still count from your first match).</li>
      <li>After that it’s set by your career ranked win % and moves up <i>or</i> down on its own. You can’t pick a ball, and season resets never touch it.</li>
      <li>Keep winning to keep your color.</li>
    </ul>
  </main>`;
}

// ---------- first open: account, Ruler, deck and House ----------
// Beta: nothing is locked in. Settings → "Start setup over" runs it again.
const SUIT_NAME = { spades: 'Spades', hearts: 'Hearts', clubs: 'Clubs', diamonds: 'Diamonds' };
/** Each ruler's legend: who they are, told from their card. The same for every look (v1 to v4). */
const LEGEND = {
  king: {
    spades: 'They say the King of Spades has never hurried a putt in his life. He reads a green the way his grandfather taught him: slowly, in silence, one hand in his pocket, as if the hole will wait for him. It always does. Kings sworn to Spades win quietly, and expect to.',
    hearts: 'It’s said the King of Hearts can hear his own heartbeat over a roaring crowd, and putts in the space between two beats. He’s on the green before sunrise and the last to leave it. Kings sworn to Hearts play every putt like it’s for the title.',
    clubs: 'Nobody has ever seen the King of Clubs in a hurry. He crouches, sips his iced coffee, squints down the line, and somehow the ball always finds the cup, as if the green just likes him. Kings sworn to Clubs play loose, laugh often, and win anyway.',
    diamonds: 'The King of Diamonds skated onto the green like he owned it, and by sundown he did. He talks the whole round and backs up every word, chain swinging as the ball drops. Kings sworn to Diamonds were made under pressure, and it shows.',
  },
  queen: {
    spades: 'The Queen of Spades runs the club, and everyone knows it. She has read the green, the wind and you before you finish your practice stroke, and she’s already three moves ahead. Queens sworn to Spades never raise their voice. They don’t have to.',
    hearts: 'The Queen of Hearts hates losing more than she loves winning, and she has done very little losing. She crouches over every putt like it owes her something, then knocks it in without blinking. The rose in her visor is the only soft thing about her game. Queens sworn to Hearts never concede a putt.',
    clubs: 'The Queen of Clubs will pour you a lemonade, compliment your stroke and then beat you by four. She learned on old wooden putters and still swears they roll truer. Queens sworn to Clubs win with a smile, and you’ll thank them for it.',
    diamonds: 'The Queen of Diamonds walks every green like a runway, and she’s filming, because she already knows how this ends. Every putt is a highlight; every miss somehow ends up on someone else’s reel. Queens sworn to Diamonds don’t chase the spotlight. It follows them.',
  },
};
const legendOf = (suit) => LEGEND[TN.currentRuler() === 'queen' ? 'queen' : 'king'][suit] || '';
const DECK_SUITS = ['spades', 'hearts', 'clubs', 'diamonds'];
const cardFor = (ruler, deck, suit) => TN.art(`assets/cards/king-${suit}.webp`, deck, ruler);
/** Your card (Ruler + deck + House), shown in Settings. */
/** Your House ('spades' …), or '' until you pick one on the House screen. */
const myHouse = () => getPref('kog.house', '');
const myCard = () => cardFor(TN.currentRuler(), TN.currentTone(), myHouse() || 'spades');

// ---------- Cards collected ----------
// Every King and Queen card in every look. A card turns face up once you've played someone who plays as it
// (win or lose: the match just has to finish). Your own card counts from the start.
const SUITS = ['spades', 'hearts', 'clubs', 'diamonds'];
const cardId = (ruler, suit, look) => `${ruler}-${suit}-${look}`;
const cardName = (ruler, suit) => `${ruler === 'queen' ? 'Queen' : 'King'} of ${SUIT_NAME[suit]}`;
/** Every card there is: one row per look (Kings v1–v4, then Queens v1–v4), four suits each. */
const cardRows = () => ['king', 'queen'].flatMap((ruler) => TN.looksFor(ruler).map(([look]) => ({ ruler, look })));
const allCardIds = () => new Set(cardRows().flatMap(({ ruler, look }) => SUITS.map((s) => cardId(ruler, s, look))));
const myCardId = () => cardId(TN.currentRuler(), myHouse() || 'spades', TN.currentTone());
// ---------- Sworn: loyalty to your House ----------
// Picking a deck doesn't give you its card, or players would switch decks to collect them all.
// - Days in your House count from the day you join it. You're Sworn once you have 15 days AND 3 ranked matches.
// - Stay active: at least 3 ranked matches in every 120-day period (periods start the day your days start). A
//   period that ends with fewer than 3 costs you Sworn, and your days start over from the end of that period.
// - Switching House while Sworn: your days in the new House only start 90 days later (stops boosting).
// - Your own card turns face up once you're Sworn and have held that card for 15 days (a new look restarts that).
// Ranked isn't open yet, so until it is, finished matches against other players stand in for ranked matches.
const SWORN_DAYS = 15;
const ACTIVE_MATCHES = 3;
const PERIOD_DAYS = 120;
const SWITCH_WAIT_DAYS = 90;
const DAY_MS = 864e5;
const sinceOf = (key) => Number(getPref(key, '')) || 0;
/** When your matches were played: finished games with someone else in them, with you as a player. */
function myMatchTimes() {
  return db.games
    .filter((g) => g.status === 'done' && g.players.length > 1 && R.people(g).some((p) => isMePerson(g, p)))
    .map((g) => Date.parse(g.date))
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
}
function sworn(now = Date.now()) {
  if (!myHouse()) return { noHouse: true, waiting: false, sworn: false, days: 0, matches: 0, cardEarned: false, cardLeft: SWORN_DAYS };
  const from = sinceOf('kog.countFrom') || sinceOf('kog.houseSince') || now;
  const cardDays = Math.floor((now - (sinceOf('kog.cardSince') || now)) / DAY_MS);
  if (now < from) {
    const waitLeft = Math.ceil((from - now) / DAY_MS);
    return { waiting: true, waitLeft, sworn: false, days: 0, matches: 0, cardEarned: false };
  }
  const times = myMatchTimes().filter((t) => t >= from);
  const count = (a, b) => times.filter((t) => t >= a && t < b).length;
  const P = PERIOD_DAYS * DAY_MS;
  // Walk the finished periods: one with too few matches starts your days over at its end.
  let start = from;
  let p = from;
  let lapsed = false;
  while (p + P <= now) {
    if (count(p, p + P) < ACTIVE_MATCHES) {
      start = p + P;
      lapsed = true;
    }
    p += P;
  }
  const days = Math.floor((now - start) / DAY_MS);
  const matches = count(start, now + 1);
  const isSworn = days >= SWORN_DAYS && matches >= ACTIVE_MATCHES;
  return {
    waiting: false,
    sworn: isSworn,
    days,
    lapsed,
    matches, // since your days (last) started
    start, // when they did
    periodMatches: count(p, now + 1),
    periodDaysLeft: Math.ceil((p + P - now) / DAY_MS),
    cardEarned: isSworn && cardDays >= SWORN_DAYS,
    cardLeft: Math.max(0, SWORN_DAYS - cardDays),
  };
}
/** Play as this card from now on. Only what really changed restarts its count. */
function setMyCard(ruler, look, house) {
  const now = Date.now();
  const sameCard = ruler === getPref('kog.ruler', '') && look === getPref('kog.tone', '') && house === getPref('kog.house', '');
  if (house && (house !== getPref('kog.house', '') || !sinceOf('kog.houseSince'))) {
    // Leaving a House you were Sworn to: the new House's days start after the wait.
    const wait = sinceOf('kog.houseSince') && sworn(now).sworn ? SWITCH_WAIT_DAYS * DAY_MS : 0;
    setPref('kog.houseSince', String(now));
    setPref('kog.countFrom', String(now + wait));
  }
  if (!sameCard || !sinceOf('kog.cardSince')) setPref('kog.cardSince', String(now));
  setPref('kog.ruler', ruler);
  setPref('kog.tone', look);
  setPref('kog.house', house);
  // Signed in: the server keeps its own clock for the 7 days (kog_set_card in supabase/cards.sql).
  if (A.accountsAvailable() && A.currentUser() && house) A.saveCard(look, house).catch(() => {});
}
/** Your card's 7 days before other players can collect it: whole days left (0 once it's collectible). */
const myCardDaysLeft = (now = Date.now()) => CR.daysUntilCollectible(sinceOf('kog.cardSince'), now);
const shortDate = (ms) => new Date(ms).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
/** The quiet line under the deck picker: when other players can collect the card you play as. */
function collectibleNote() {
  if (!myHouse()) return '';
  const left = myCardDaysLeft();
  const name = `${cardName(TN.currentRuler(), myHouse())} (${TN.lookName()})`;
  return left
    ? `<p class="cc-countdown">${ICON.clock}<span>Your ${name} becomes collectible by other players in ${plural(left, 'day')}, on ${shortDate(CR.collectibleAt(sinceOf('kog.cardSince')))}.</span></p>`
    : `<p class="cc-countdown ready"><span class="cc-cd-dot" aria-hidden="true">✦</span><span>Your ${name} is collectible by other players.</span></p>`;
}
/** Players from before Sworn: start their count today, and turn their own card back over (it was free until now). */
function startSworn() {
  if (!getPref('kog.onboarded', '') || !myHouse() || sinceOf('kog.houseSince')) return;
  const now = String(Date.now());
  setPref('kog.houseSince', now);
  setPref('kog.countFrom', now);
  setPref('kog.cardSince', now);
  try {
    const ids = JSON.parse(getPref('kog.cards', '[]'));
    if (Array.isArray(ids)) setPref('kog.cards', JSON.stringify(ids.filter((id) => id !== myCardId())));
  } catch { /* nothing saved */ }
}

/** The cards you've turned face up. */
function collected() {
  let ids = [];
  try { ids = JSON.parse(getPref('kog.cards', '[]')); } catch { /* start over */ }
  const have = new Set((Array.isArray(ids) ? ids : []).filter((id) => allCardIds().has(id)));
  // Your own card: once you're Sworn and have held it 15 days. Saved, so it stays face up if you switch later.
  if (getPref('kog.onboarded', '') && !have.has(myCardId()) && sworn().cardEarned) {
    have.add(myCardId());
    setPref('kog.cards', JSON.stringify([...have]));
  }
  return have;
}

/** House Loyalty challenges you've earned, in every House you've been in. Earned stays earned, even after your days
 *  start over or you switch House. */
const OLD_LOYALTY = ['sworn-in', 'true-colors', 'house-proud', 'pillar', 'forever']; // the first set, shared by every House
function loyaltyEarned() {
  let all = {};
  try { all = JSON.parse(getPref('kog.loyalty', '{}')) || {}; } catch { /* start over */ }
  let changed = false;
  for (const [h, ids] of Object.entries(all)) { // earned before each House had its own: keep them as that House's
    const fixed = ids.map((id) => (OLD_LOYALTY.includes(id) ? CH.LOYALTY[h]?.[OLD_LOYALTY.indexOf(id)] : id)).filter(Boolean);
    if (fixed.join() !== ids.join()) { all[h] = fixed; changed = true; }
  }
  const house = myHouse();
  const mine = new Set(all[house] || []);
  if (getPref('kog.onboarded', '')) {
    const s = sworn();
    const fresh = CH.loyaltyFor(house).filter(([id, d]) => s.sworn && s.days >= d && !mine.has(id)).map(([id]) => id);
    if (fresh.length) { fresh.forEach((id) => mine.add(id)); all[house] = [...mine]; changed = true; }
  }
  if (changed) setPref('kog.loyalty', JSON.stringify(all));
  return new Set(Object.values(all).flat());
}
/** The next House Loyalty challenge to reach, or null when you have them all. */
function nextLoyalty(days) {
  const next = CH.loyaltyFor(myHouse()).find(([id, d]) => d > days && !loyaltyEarned().has(id));
  return next ? { ch: CH.CHALLENGES.find((x) => x.id === next[0]), days: next[1] } : null;
}
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : word.endsWith('ch') ? 'es' : 's'}`;
/** The boosting warning, shown wherever you can switch House. */
const BOOST_NOTE = `Once you’re Sworn, switching House means a ${SWITCH_WAIT_DAYS}-day wait before your days start counting in your new House. This stops <i>boosting</i>: switching Houses so friends can earn another House’s banners and badges from conquests.`;
/** Your Sworn status, with how far along you are. */
let swornShownAt = 0;
function swornBox() {
  const s = sworn();
  // The golf ball rolls out to today's spot when the box first shows, not on every tap afterward.
  const grow = Date.now() - swornShownAt > 3000;
  swornShownAt = Date.now();
  if (s.noHouse) {
    return `<section class="card sworn-box">
    <div class="sworn-head"><b>Choose your House</b></div>
    <p class="small">Pick Spades, Hearts, Clubs or Diamonds. Then spend ${SWORN_DAYS} days in it and play ${ACTIVE_MATCHES} ranked matches to become <b>Sworn</b> and turn your own card face up.</p>
    <button class="btn small-btn" data-action="nav" data-view="house">Choose your House</button>
  </section>`;
  }
  const house = SUIT_NAME[myHouse()];
  let head;
  let bar;
  let lines;
  if (s.waiting) {
    head = `House of ${house}: your days start in ${plural(s.waitLeft, 'day')}`;
    bar = Math.round(((SWITCH_WAIT_DAYS - s.waitLeft) / SWITCH_WAIT_DAYS) * 100);
    lines = [`You were Sworn to another House, so there’s a ${SWITCH_WAIT_DAYS}-day wait before your days count here.`];
  } else if (s.sworn) {
    head = `Sworn to the House of ${house}`;
    bar = 100;
    lines = [
      `${plural(s.days, 'day')} in the House. ${s.cardEarned ? 'Your card is face up in your Cards Collected.' : `Your new look turns face up in ${plural(s.cardLeft, 'day')}.`}`,
      (() => { const n = nextLoyalty(s.days); return n ? `Next House Loyalty conquest: <b>${esc(n.ch.name)}</b> (${CH.RARITY[n.ch.rarity].label}) at ${n.days} days, ${plural(n.days - s.days, 'day')} to go.` : 'You’ve earned every House Loyalty conquest for this House.'; })(),
      s.periodMatches >= ACTIVE_MATCHES
        ? `This ${PERIOD_DAYS}-day period: ${ACTIVE_MATCHES} of ${ACTIVE_MATCHES} matches played ✓. The next period starts in ${plural(s.periodDaysLeft, 'day')}.`
        : `Stay Sworn: play ${plural(ACTIVE_MATCHES - s.periodMatches, 'more match')} in the next ${plural(s.periodDaysLeft, 'day')} (${s.periodMatches} of ${ACTIVE_MATCHES} so far this period).`,
    ];
  } else {
    const needDays = Math.max(0, SWORN_DAYS - s.days);
    const needMatches = Math.max(0, ACTIVE_MATCHES - s.matches);
    head = `Becoming Sworn to ${house}`;
    bar = Math.round(((Math.min(s.days, SWORN_DAYS) / SWORN_DAYS + Math.min(s.matches, ACTIVE_MATCHES) / ACTIVE_MATCHES) / 2) * 100);
    lines = [
      `${s.days >= SWORN_DAYS ? '✓' : '○'} ${Math.min(s.days, SWORN_DAYS)} of ${SWORN_DAYS} days in the House &nbsp; ${s.matches >= ACTIVE_MATCHES ? '✓' : '○'} ${Math.min(s.matches, ACTIVE_MATCHES)} of ${ACTIVE_MATCHES} matches`,
      `${needDays || needMatches ? `${[needDays && plural(needDays, 'more day'), needMatches && plural(needMatches, 'more match')].filter(Boolean).join(' and ')} to become Sworn and turn your own card face up.` : ''}${s.lapsed ? ` Your days started over because a ${PERIOD_DAYS}-day period ended with fewer than ${ACTIVE_MATCHES} matches.` : ''}`,
    ];
  }
  return `<section class="card sworn-box${s.sworn ? ' is-sworn' : ''}">
    <div class="sworn-head">${s.sworn ? '<span class="sworn-seal" aria-hidden="true">✦</span>' : ''}<b>${head}</b>${PS.veteranYear(s.days, s.sworn) ? `<span class="pf-seal">Year ${PS.veteranYear(s.days, s.sworn)}</span>` : ''}</div>
    <div class="sworn-bar${grow ? ' grow' : ''}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${bar}" style="--p:${bar / 100}"><span class="sworn-fill"></span><span class="sworn-ball" aria-hidden="true"></span></div>
    ${lines.filter(Boolean).map((l) => `<p class="small">${l}</p>`).join('')}
    <details class="sworn-why">
      <summary>See why</summary>
      <p class="muted small">Play at least ${ACTIVE_MATCHES} ranked matches in every ${PERIOD_DAYS}-day period to stay Sworn. ${BOOST_NOTE} Cards, badges and banners you’ve earned stay earned, even if your days start over.</p>
      <p class="muted small">Ranked isn’t open yet, so for now any finished match against someone else counts.</p>
    </details>
  </section>`;
}
/** Which card each opponent has given you (their permanent id → card id). One each, ever. */
function cardFromMap() {
  try { const m = JSON.parse(getPref('kog.cardFrom', '{}')); return m && typeof m === 'object' && !Array.isArray(m) ? m : {}; } catch { return {}; }
}
/** Everyone you've finished a match with, one entry per opponent per match, with the card they played as then.
    Until accounts are live, an opponent's permanent id is their saved player, and finished matches stand in for
    ranked ones (as for Sworn). Once ranked opens, the server's awards (supabase/cards.sql) are the record. */
function cardEncounters() {
  const valid = allCardIds();
  const out = [];
  const add = (g, people) => {
    const at = Date.parse(g.date);
    if (!Number.isFinite(at)) return;
    people.forEach((gp) => {
      if (isMePerson(g, gp)) return; // your own card comes from being Sworn
      const rid = rosterIdFor(gp.id);
      const c = gp.card || (db.players.find((x) => x.id === rid) || {}).card;
      if (!c || !c.ruler || !c.house) return;
      const card = CR.cardId(c.ruler, c.house, c.look || 'white');
      const opponentId = rid || gp.accountId || `name:${String(gp.name || '').trim().toLowerCase()}`;
      if (valid.has(card)) out.push({ matchId: g.id, at, opponentId, card, since: Number(c.since) || 0, verified: true, ranked: true });
    });
  };
  db.games.filter((g) => g.status === 'done').forEach((g) => add(g, R.people(g)));
  db.quick.filter((q) => q.status === 'done').forEach((q) => add(q, q.players));
  return out;
}
/** Turn face up the cards your finished matches have earned (CR.award); returns the ones that are new. */
function collectFromFinished() {
  const enc = cardEncounters();
  const state = { owned: collected(), from: cardFromMap() };
  // First run with this rule: credit the cards you already have to the opponents they came from.
  if (!getPref('kog.cardFromSet', '')) { CR.creditExisting(enc, state); setPref('kog.cardFromSet', '1'); setPref('kog.cardFrom', JSON.stringify(state.from)); }
  const fresh = CR.award(enc, state).map((x) => x.card);
  if (fresh.length) {
    setPref('kog.cards', JSON.stringify([...state.owned]));
    setPref('kog.cardFrom', JSON.stringify(state.from));
  }
  return fresh;
}

// ---------- A friend's card: King or Queen, House and look ----------
/** The card picture for a saved player, or null if it isn't set. */
const playerCardSrc = (pl) => (pl && pl.card ? cardFor(pl.card.ruler, pl.card.look || 'white', pl.card.house) : null);
function cardPickHtml() {
  const c = ui.cardPick;
  const pl = db.players.find((x) => x.id === c.pid);
  if (!pl) return '';
  const seg = (action, v, label, on) => `<button class="seg-opt" data-action="${action}" data-v="${v}" aria-pressed="${on}">${label}</button>`;
  const looks = TN.looksFor(c.ruler).map(([v]) => `<button class="cp-look${c.look === v ? ' on' : ''}" data-action="cp-look" data-v="${v}" aria-pressed="${c.look === v}"><img src="${cardFor(c.ruler, v, c.house)}" alt="" draggable="false"><b>${TN.lookName(v, c.ruler).split(' ')[1]}</b></button>`).join('');
  return `<div class="modal-backdrop" data-action="cp-cancel"></div>
  <div class="modal cp-modal" role="dialog" aria-modal="true" aria-labelledby="cp-title">
    <h2 id="cp-title">${esc(pl.name)}’s card</h2>
    <p class="muted small">The card ${esc(pl.name)} plays as. When you finish a game together, it turns face up in your Cards Collected.</p>
    <img class="cp-preview" src="${cardFor(c.ruler, c.look, c.house)}" alt="${cardName(c.ruler, c.house)}, ${TN.lookName(c.look, c.ruler)}">
    <div class="seg-wide cp-seg">${seg('cp-ruler', 'king', 'King', c.ruler === 'king')}${seg('cp-ruler', 'queen', 'Queen', c.ruler === 'queen')}</div>
    <div class="seg-wide cp-seg cp-houses">${SUITS.map((h) => seg('cp-house', h, SUIT_NAME[h], c.house === h)).join('')}</div>
    <div class="cp-looks${TN.looksFor(c.ruler).length === 4 ? ' four' : ''}">${looks}</div>
    <div class="modal-actions">
      ${pl.card ? '<button class="btn ghost" data-action="cp-clear">Clear</button>' : ''}
      <button class="btn" data-action="cp-cancel">Cancel</button>
      <button class="btn primary" data-action="cp-save">Save</button>
    </div>
  </div>`;
}
/** Can this friend still give you a card, and when? */
function friendCardStatus(pl) {
  const given = cardFromMap()[pl.id];
  if (given) return `You’ve collected the ${cardLabel(given)} from ${esc(pl.name)}. Each opponent gives one card.`;
  const id = CR.cardId(pl.card.ruler, pl.card.house, pl.card.look || 'white');
  if (collected().has(id)) return `You already have this card. ${esc(pl.name)} can still give you a card you don’t have.`;
  const left = CR.daysUntilCollectible(pl.card.since, Date.now());
  return left ? `New card: collectible in ${plural(left, 'day')}. Finish a match together after that to collect it.` : 'Finish a match together to collect it.';
}
/** "Their card" on a friend's profile. */
function playerCardSection(pl) {
  const src = playerCardSrc(pl);
  return `<section class="card pcard">
    ${src ? `<img src="${src}" alt="" draggable="false">` : '<img src="assets/card-back-black.svg" alt="" draggable="false">'}
    <div>
      <b>${src ? `${cardName(pl.card.ruler, pl.card.house)}` : 'Their card'}</b>
      <span class="muted small">${src ? `${TN.lookName(pl.card.look || 'white', pl.card.ruler)}. ${friendCardStatus(pl)}` : `Set the card ${esc(pl.name)} plays as. Each opponent can give you one card.`}</span>
      <button class="btn small-btn" data-action="cp-open" data-pid="${pl.id}">${src ? 'Change' : 'Set their card'}</button>
    </div>
  </section>`;
}
const cardLabel = (id) => {
  const [ruler, suit, look] = id.split('-');
  return `${cardName(ruler, suit)} (${TN.lookName(look, ruler)})`;
};

/** Home: Cards Collected, the Kings and Queens around the poker table, with the count on the felt. */
function cardsHomeBox() {
  const have = collected();
  preloadImgs([FELT_ART, ...SUIT_ORDER.map((k) => TN.art(`assets/cards/king-${k}.webp`))]); // ready for the deal
  return `<button class="choice wide-choice cards-choice" data-action="cards-open" aria-label="Cards Collected: ${have.size} of ${allCardIds().size} collected">
    <span class="ccb-art" aria-hidden="true"></span>
    <span class="ccb-text">
      <span class="choice-title ccb-title"><span class="ccb-black">Cards</span> <span class="ccb-red">Collected</span></span>
      <span class="ccb-count"><b>${have.size}</b> of ${allCardIds().size} Collected</span>
      <span class="ccb-sub">Collect cards from other decks when you play someone new</span>
    </span>
  </button>`;
}

const FELT_ART = 'assets/menu/felt.webp'; // the clear middle of the poker table's felt, cut from its picture
const SUIT_ORDER = ['spades', 'hearts', 'clubs', 'diamonds'];
const preloaded = new Set();
function preloadImgs(urls) {
  urls.forEach((u) => {
    if (preloaded.has(u)) return;
    preloaded.add(u);
    const img = new Image();
    img.src = u;
  });
}

/* Cards Collected opens close up on the poker table's felt: the four cards of your deck are dealt onto it one at a
   time, left to right. Timing in ms: a short pause, then a card every 180, each sliding for 350. Switching decks
   sweeps the old cards back to the dealer first. The deal runs off a start time, so a redraw part way through
   picks up where it was (negative animation delays) instead of starting over. */
const DEAL = { pause: 150, step: 180, move: 350, sweep: 260 };
const DEAL_TILT = ['-12deg', '-5deg', '7deg', '13deg'];
function startDeal(sweep = null) {
  ui.ccDeal = null;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const base = sweep ? DEAL.sweep + 40 : DEAL.pause;
  ui.ccDeal = { at: performance.now(), base, sweep };
  // Each card's sound snaps just as that card settles on the felt.
  if (dealSoundOn()) playDeals(SUIT_ORDER.map((_, i) => base + i * DEAL.step + DEAL.move - DEAL_SNAP_MS));
}
function tableStage() {
  const d = ui.ccDeal;
  const el = d ? performance.now() - d.at : Infinity;
  const dealing = d && el < d.base + 3 * DEAL.step + DEAL.move + 40;
  const sweeping = dealing && d.sweep && el < DEAL.sweep + 3 * 25;
  const card = (k, i, v) => `<img src="${TN.art(`assets/cards/king-${k}.webp`, v)}" alt="" draggable="false">`;
  const vars = (i) => `--i:${i};--r:${DEAL_TILT[i]}`;
  return `<section class="tbl-stage${dealing ? ' dealing' : ''}" aria-label="The four ${rulerWord()}s on the table" style="--el:${dealing ? -Math.round(el) : 0}ms;--base:${d ? d.base : 0}ms">
      ${sweeping ? `<div class="tbl-row tbl-old" aria-hidden="true">${SUIT_ORDER.map((k, i) => `<span class="tbl-card" style="${vars(i)}">${card(k, i, d.sweep)}</span>`).join('')}</div>` : ''}
      <div class="tbl-row">${SUIT_ORDER.map((k, i) => `<button class="tbl-card" style="${vars(i)}" data-action="card-open" data-v="${k}" aria-label="See the ${rulerWord()} of ${k[0].toUpperCase() + k.slice(1)} and switch your deck">${card(k, i)}</button>`).join('')}</div>
    </section>
    <p class="ch-deck-hint tbl-hint">Your deck: <b>${TN.lookName()}</b> · tap a card to switch</p>
    ${collectibleNote()}`;
}
function kingCardSheet() {
  // Tap a card: see it big, and switch every card's look (King v1 / v2 / v3).
  return ui.cardOpen ? `<div class="ch-pop" data-action="ch-close">
    <section class="ch-sheet card-sheet" role="dialog" aria-label="${rulerWord()} of ${ui.cardOpen}" data-action="ch-stay">
      <div class="ch-grab" aria-hidden="true"></div>
      <img class="card-big" src="${TN.art(`assets/cards/king-${ui.cardOpen}.webp`)}" alt="${rulerWord()} of ${ui.cardOpen}" draggable="false">
      <div class="card-looks${TN.looksFor().length === 4 ? ' four' : ''}" role="group" aria-label="Look">${TN.looksFor().map(([v]) => `<button class="card-look" data-action="king-tone" data-v="${v}" aria-pressed="${TN.currentTone() === v}"><img src="${TN.art(`assets/cards/king-${ui.cardOpen}.webp`, v)}" alt="" draggable="false"><span>${TN.lookName(v)}</span></button>`).join('')}</div>
      <p class="legend">${legendOf(ui.cardOpen)}</p>
      <p class="muted small">Picking a look changes all four ${rulerWord()}s, and their badges and banners as that art comes in.</p>
      ${collectibleNote()}
      <button class="btn primary wide" data-action="ch-close">Close</button>
    </section>
  </div>` : '';
}

function viewCards() {
  const have = collected();
  const row = ({ ruler, look }) => {
    const cells = SUITS.map((suit) => {
      const id = cardId(ruler, suit, look);
      return have.has(id)
        ? `<button class="cc-card up" data-action="cc-open" data-id="${id}" aria-label="${cardLabel(id)}"><img src="${cardFor(ruler, look, suit)}" alt="" draggable="false"></button>`
        : `<button class="cc-card down${ui.ccPeek?.has(id) ? ' peek' : ''}" data-action="cc-peek" data-id="${id}" aria-pressed="${!!ui.ccPeek?.has(id)}" aria-label="${cardLabel(id)}: locked. Play someone with this card to unlock it.">
            <span class="cc-inner">
              <img class="cc-back" src="assets/card-back-${ruler === 'queen' ? 'red' : 'black'}-${suit}.svg" alt="" draggable="false">
              <span class="cc-front"><img src="${cardFor(ruler, look, suit)}" alt="" draggable="false" loading="lazy"><span class="cc-lock">${ICON.lock}<b>Locked</b></span></span>
            </span>
          </button>`;
    }).join('');
    const n = SUITS.filter((s) => have.has(cardId(ruler, s, look))).length;
    return `<div class="cc-row"><div class="cc-row-head"><b>${TN.lookName(look, ruler)}</b><span>${n} of 4</span></div><div class="cc-cards">${cells}</div></div>`;
  };
  const rows = cardRows();
  const open = ui.ccOpen && have.has(ui.ccOpen) ? ui.ccOpen.split('-') : null;
  return `${topbar('Cards Collected')}
  <main class="page cc-page">
    ${tableStage()}
    <section class="cc-rules" aria-labelledby="cc-rules-title">
      <span class="cc-rules-crown" aria-hidden="true">♛</span>
      <h2 id="cc-rules-title">Your deck. Your identity. Your choice.</h2>
      <p>Change your deck whenever you wish. Newly selected decks become collectible after seven days. Each unique opponent can contribute one card to your collection, so expand your circle of rivals to complete your royal collection.</p>
      <p class="cc-rules-fine">A card turns face up when your match ends, win or lose. Your own card turns face up once you’re Sworn to your House. Cards you collect are yours for good. Tap a face-down card to peek at it. Ranked isn’t open yet, so for now any finished match against someone else counts.</p>
    </section>
    ${getPref('kog.onboarded', '') ? swornBox() : ''}
    <div class="cc-total"><b>${have.size}</b> of ${allCardIds().size} cards collected</div>
    <div class="section-head"><h2>Kings</h2></div>
    ${rows.filter((r) => r.ruler === 'king').map(row).join('')}
    <div class="section-head"><h2>Queens</h2></div>
    ${rows.filter((r) => r.ruler === 'queen').map(row).join('')}
  </main>
  ${open ? `<div class="cc-zoom" data-action="cc-close" role="dialog" aria-label="${cardLabel(ui.ccOpen)}">
    <img src="${cardFor(open[0], open[2], open[1])}" alt="">
    <b>${cardName(open[0], open[1])}</b><span>${TN.lookName(open[2], open[0])}</span>
  </div>` : ''}${kingCardSheet()}`;
}
/** Everyone shares one background: a ranked duos match, Kings and Queens on both teams, a few more watching. */
const APP_BG = 'assets/app-background.webp';
function applyBackground() {
  setPref('kog.card', APP_BG); // the opening screen reads this before the app loads
  document.documentElement.style.setProperty('--app-bg', `url("${new URL(APP_BG, location.href).href}")`);
}

const LIPS = `<svg class="lips" viewBox="0 0 60 34" aria-hidden="true"><path d="M2 16C8 8 16 3 24 6c3 1 5 3 6 4 1-1 3-3 6-4 8-3 16 2 22 10-12-1-20 0-28 1C22 16 14 15 2 16Z"/><path d="M3 18c11 0 19 1 27 1s16-1 27-1c-5 9-15 14-27 14S8 27 3 18Z"/><path class="crease" d="M12 22l2 5M20 23l1 6M28 24v6M36 23l-1 6M44 22l-2 5M16 11l1 3M42 11l-1 3"/></svg>`;
/** A little gold crown sitting on a capital letter of the title (the K of King, the Q of Queen). */
const T_CROWN = `<svg class="t-crown" viewBox="-1 -1 42 30" aria-hidden="true"><defs><linearGradient id="t-crown-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6c4"/><stop offset=".38" stop-color="#f4c847"/><stop offset=".7" stop-color="#b27a10"/><stop offset="1" stop-color="#e9bf4c"/></linearGradient></defs><path d="M4 25 2 8l6 7 3-10 5 9 4-12 4 12 5-9 3 10 6-7-2 17Z"/><rect x="3.5" y="22" width="33" height="5.2" rx="1.3"/><circle cx="2" cy="7" r="1.9"/><circle cx="11" cy="4" r="1.9"/><circle cx="20" cy="1" r="2"/><circle cx="29" cy="4" r="1.9"/><circle cx="38" cy="7" r="1.9"/><circle class="gem" cx="20" cy="17.5" r="2.2"/><circle class="gem" cx="20" cy="24.6" r="1.5"/><circle class="pearl" cx="11.5" cy="24.6" r="1.1"/><circle class="pearl" cx="28.5" cy="24.6" r="1.1"/></svg>`;
const crowned = (ch) => `<span class="t-crowned">${ch}${T_CROWN}</span>`;
const T_GREENS = '<span class="t-greens">Greens</span>';
/** The logo's putting green under "Greens": a swoosh of grass, a ball rolling toward the cup, and a red flag. */
const T_SWOOSH = `<svg class="t-swoosh" viewBox="0 0 300 60" aria-hidden="true"><defs>
<linearGradient id="t-sw-grass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a6ec72"/><stop offset=".45" stop-color="#3fae3a"/><stop offset="1" stop-color="#175a1c"/></linearGradient>
<linearGradient id="t-sw-trail" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".9"/></linearGradient>
<radialGradient id="t-sw-ball" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#bfc6cc"/></radialGradient></defs>
<path class="sw-depth" d="M2 46C70 40 150 30 230 24c32-3 62-2 66 6 2 8-16 14-56 16-70 4-150 4-238 0Z"/>
<path class="sw-grass" d="M2 46C70 40 150 30 230 24c32-3 62-2 66 6 2 8-16 14-56 16-70 4-150 4-238 0Z"/>
<path class="sw-trail" d="M135 39.5C165 37.5 192 36.2 216 35"/>
<ellipse cx="263" cy="32" rx="8.5" ry="2.8" fill="#0a1f0c"/>
<path class="sw-pole" d="M264 32V-30"/><path class="sw-flag" d="M264.8-30 289-23 264.8-16Z"/>
<circle cx="222" cy="34.5" r="4.6" fill="url(#t-sw-ball)"/></svg>`;
const T_GREENS_LOGO = `<span class="t-greens-wrap">${T_GREENS}${T_SWOOSH}</span>`;
const T_OF = '<span class="ht-of">of the</span>';
const T_QUEEN = `<span class="q-queen"><span class="q-word">${crowned('Q')}ueen</span>${LIPS}</span>`;
/** "King of the Greens", or for Queens the same title with King crossed out in lipstick and "Queen" written above it. with King crossed out in lipstick and "Queen" written above it. */
function titleHtml(cls, animate) {
  if (TN.currentRuler() !== 'queen') return `<h1 class="${cls}" aria-label="King of the Greens">${crowned('K')}ing ${T_OF} ${T_GREENS_LOGO}</h1>`;
  return `<h1 class="${cls} q-title${animate ? ' q-anim' : ''}" aria-label="Queen of the Greens"><span class="q-king">King<svg class="q-strike" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><path pathLength="100" d="M2 20C24 12 52 25 98 12"/></svg>${T_QUEEN}</span> ${T_OF} ${T_GREENS_LOGO}</h1>`;
}
/** Under the logo: the four suits (black spade, ruby heart, Masters-green club, ruby diamond) edged in the logo's gold,
    with tapered gold lines either side. Transparent, so it reads as part of the logo rather than a picture on top. */
const SUIT_RULE = (() => {
  const SUITS = [
    ['sr-blk', 'M0 -6.2C-2.6 -2.6 -6 -0.6 -6 2.4A2.8 2.8 0 0 0 -1 3.9L-2.3 6.6H2.3L1 3.9A2.8 2.8 0 0 0 6 2.4C6 -0.6 2.6 -2.6 0 -6.2Z'],
    ['sr-red', 'M0 6.2C-3.9 2.9 -6.4 0.6 -6.4 -2.2A3.3 3.3 0 0 1 0 -3.8A3.3 3.3 0 0 1 6.4 -2.2C6.4 0.6 3.9 2.9 0 6.2Z'],
    ['sr-grn', 'M-1 2.4A2.9 2.9 0 1 1 -1.5 -1.6A2.9 2.9 0 1 1 1.5 -1.6A2.9 2.9 0 1 1 1 2.4L2.3 6.6H-2.3Z'],
    ['sr-red', 'M0 -6.6L5 0L0 6.6L-5 0Z'],
  ];
  const suits = SUITS.map(([fill, d], i) => `<path d="${d}" transform="translate(${143 + i * 38} 20) scale(2.35)" fill="url(#${fill})"/>`).join('');
  // Tapered lines: a long middle one and two shorter ones, pointed at both ends, thickest near the suits.
  const line = (x0, x1, y, h) => `M${x0} ${y}L${x1 - 7} ${y - h}L${x1} ${y}L${x1 - 7} ${y + h}Z`;
  const side = [line(4, 118, 20, 1.5), line(34, 113, 14, 1.1), line(34, 113, 26, 1.1)].join('');
  return `<svg class="suit-rule" viewBox="0 0 400 40" aria-hidden="true">
    <defs>
      <linearGradient id="sr-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbe0"/><stop offset=".22" stop-color="#ffe37c"/><stop offset=".5" stop-color="#ecb92f"/><stop offset=".72" stop-color="#a86f0b"/><stop offset=".88" stop-color="#f2cf63"/><stop offset="1" stop-color="#c48c1b"/></linearGradient>
      <linearGradient id="sr-blk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a5a5a"/><stop offset=".45" stop-color="#1a1a1a"/><stop offset="1" stop-color="#000"/></linearGradient>
      <linearGradient id="sr-red" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff6b75"/><stop offset=".45" stop-color="#c8102e"/><stop offset="1" stop-color="#5e000e"/></linearGradient>
      <linearGradient id="sr-grn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4f9e68"/><stop offset=".45" stop-color="#155c34"/><stop offset="1" stop-color="#062915"/></linearGradient>
    </defs>
    <path d="${side}" fill="url(#sr-gold)"/>
    <path d="${side}" fill="url(#sr-gold)" transform="translate(400 0) scale(-1 1)"/>
    <g stroke="url(#sr-gold)" stroke-width=".72" stroke-linejoin="round">${suits}</g>
  </svg>`;
})();
/** The whole logo (title, putting green, K.O.G.) in a box of its own: the welcome screen and the Ranked / Casual top bars.
    `label` names the page for screen readers when the logo stands in for its title. */
function logoHtml(cls, label = '') {
  return logoImg(cls, false, label);
}
/** The logo picture (assets/logo.webp, exactly as designed). For Queens, "King" on it is crossed out in lipstick and
    "Queen" written above (live on the opening screen when `animate`). */
function logoImg(cls, animate = false, label = '') {
  const queen = TN.currentRuler() === 'queen';
  const name = label || `${queen ? 'Queen' : 'King'} of the Greens`;
  const over = queen ? `<span class="logo-q${animate ? ' q-anim' : ''}" aria-hidden="true"><svg class="q-strike" viewBox="0 0 100 30" preserveAspectRatio="none"><path pathLength="100" d="M2 20C24 12 52 25 98 12"/></svg>${T_QUEEN}</span>` : '';
  return `<div class="kog-logo ${cls}" role="heading" aria-level="1" aria-label="${name}"><img src="assets/logo.webp" alt="" draggable="false">${over}</div>`;
}
/** The opening screen: your card behind the title (tap to skip). */
function showIntro() {
  document.getElementById('splash')?.remove();
  const queen = TN.currentRuler() === 'queen';
  const el = document.createElement('div');
  el.className = `splash${queen ? ' queen' : ''}`;
  el.id = 'splash';
  el.innerHTML = `<img src="${APP_BG}" alt="">${logoImg('splash-title', true)}`;
  document.body.appendChild(el);
  const done = () => el.remove();
  el.addEventListener('click', () => { el.classList.add('out'); setTimeout(done, 400); }, { once: true });
  setTimeout(done, queen ? 5600 : 4200);
}

function viewOnboard() {
  const ob = ui.ob || (ui.ob = { step: 'join', ruler: null, deck: 'white' });
  const ruler = ob.ruler || 'king';
  const Ruler = ruler === 'queen' ? 'Queen' : 'King';
  const back = (step) => `<button class="ob-back" data-action="ob" data-v="${step}">‹ Back</button>`;
  const dots = ['join', 'verify', 'ruler', 'deck'].map((s) => `<i class="${s === ob.step ? 'on' : ''}"></i>`).join('');
  let body = '';
  if (ob.step === 'join') {
    const typed = ob.form || (ob.form = { first: getPref('kog.name.first', ''), last: getPref('kog.name.last', ''), nick: getPref('kog.name.nick', '') });
    const v = (k) => esc(typed[k] || '');
    body = `${logoHtml('ob-logo')}
      <p class="ob-sub">Make your account. It only takes a few seconds.</p>
      <form class="ob-join" data-form="ob-join" novalidate>
      <div class="name-fields ob-fields">
        <label class="field"><span>First name</span><input name="first" data-ob-field="first" value="${v('first')}" placeholder="Tommy" maxlength="24" autocomplete="given-name"></label>
        <label class="field"><span>Last name</span><input name="last" data-ob-field="last" value="${v('last')}" placeholder="Papanier" maxlength="24" autocomplete="family-name"></label>
        <label class="field"><span>Nickname (optional)</span><input name="nick" data-ob-field="nick" value="${v('nick')}" placeholder="TJ2Cozy" maxlength="24" autocomplete="off"></label>
      </div>
      <p class="ob-err"${ob.err ? '' : ' hidden'}>Add your first name to continue, or tap Create account again to skip it for now (you can add it in Settings).</p>
      <button class="btn primary wide" type="submit">Create account</button>
      </form>
      <p class="muted small ob-note">Beta: your account is saved on this phone for now. · build 137</p>`;
  } else if (ob.step === 'verify') {
    body = `${back('join')}<h1>Verify your account?</h1>
      <p class="ob-sub">A quick text to your phone confirms you’re a real player, one account per person.</p>
      <p class="ob-callout">*You need a verified account to play <b>ranked</b> matches.</p>
      <button class="btn primary wide" data-action="ob" data-v="ruler" data-verify="now">Verify now</button>
      <button class="btn wide" data-action="ob" data-v="ruler" data-verify="later">Skip, I’ll do it later</button>
      ${ob.verifyNote ? '<p class="muted small ob-note">Beta: phone verification opens with ranked play. We’ll ask again then.</p>' : ''}`;
  } else if (ob.step === 'ruler') {
    const pick = (r, label) => `<button class="ob-ruler" data-action="ob-ruler" data-v="${r}"><img src="${cardFor(r, 'white', 'hearts')}" alt="" draggable="false"><b>${label}</b></button>`;
    body = `${back('verify')}<h1>Choose your Ruler</h1>
      <p class="ob-sub">Kings and Queens play exactly the same. The only difference is the art on the badges and banners you earn.</p>
      <div class="ob-rulers">${pick('king', 'King')}${pick('queen', 'Queen')}</div>
      <p class="ob-warn">⚠ You can’t undo this choice once you pick a Ruler.</p>`;
  } else if (ob.step === 'deck') {
    // One suit per deck (v1 Spades, v2 Hearts, v3 Clubs, v4 Diamonds), so the four cards show off the whole deck.
    // Tapping one opens obSuitsSheet: the other three suits of that deck, and Continue with that suit as your House.
    const pick = ([v, n], i) => `<button class="ob-deck" data-action="ob-deck" data-v="${v}" data-suit="${DECK_SUITS[i]}"><img src="${cardFor(ruler, v, DECK_SUITS[i])}" alt="" draggable="false"><b>${Ruler} ${n}</b><small>Tap to see other suits</small></button>`;
    body = `${back('ruler')}<h1>Choose your deck</h1>
      <p class="ob-sub">${TN.looksFor(ruler).length === 4 ? 'Four' : 'Three'} looks for your ${Ruler}s. It’s the same game whichever you pick.</p>
      <div class="ob-decks${TN.looksFor(ruler).length === 4 ? ' four' : ''}">${TN.looksFor(ruler).map(pick).join('')}</div>
      <p class="muted small ob-note">*You can change your deck at any time.</p>`;
  }
  const suits = ob.suits ? `<div class="ch-pop" data-action="ob-suits" data-v="back">
    <section class="ch-sheet ob-suits" role="dialog" aria-label="Suits" data-action="ch-stay">${obSuitsSheet(ruler, ob)}</section></div>` : '';
  const confirm = ob.confirm ? `<div class="ch-pop" data-action="ob-confirm" data-v="no">
    <section class="ch-sheet ob-confirm" role="alertdialog" aria-label="Are you sure?" data-action="ch-stay">
      <img src="${cardFor(ruler, ob.deck, ob.suit || 'hearts')}" alt="" draggable="false">
      <h2>Are you sure you want to be a ${Ruler}?</h2>
      <p>You can change your ${Ruler} deck any time, but you can’t switch to ${ruler === 'queen' ? 'a King' : 'a Queen'}.</p>
      <button class="btn primary wide" data-action="ob-confirm" data-v="yes">Yes, I’m a ${Ruler}</button>
      <button class="btn wide" data-action="ob-confirm" data-v="no">Go back</button>
    </section></div>` : '';
  return `<main class="page ob-page"><div class="ob-dots" aria-hidden="true">${dots}</div><section class="card ob-card">${body}</section></main>${suits}${confirm}`;
}

/** First open, after tapping a deck: that deck's card big, the other three suits small underneath (tap one to swap it
 *  in), then Continue with that suit as your House, or Back to the four decks. */
function obSuitsSheet(ruler, ob) {
  const Ruler = ruler === 'queen' ? 'Queen' : 'King';
  const look = (TN.looksFor(ruler).find(([v]) => v === ob.deck) || [])[1] || '';
  const sym = (s) => `<i class="${s === 'hearts' || s === 'diamonds' ? 'red' : ''}">${{ spades: '♠', hearts: '♥', clubs: '♣', diamonds: '♦' }[s]}</i>`;
  const small = (s) => `<button class="ob-suit" data-action="ob-suit" data-v="${s}" aria-label="See the ${Ruler} of ${SUIT_NAME[s]}"><img src="${cardFor(ruler, ob.deck, s)}" alt="" draggable="false"><span>${sym(s)} ${SUIT_NAME[s]}</span></button>`;
  return `<h2>${Ruler} ${look} · ${sym(ob.suit)} ${SUIT_NAME[ob.suit]}</h2>
    <p class="ob-suits-sub">Tap to see the other suits in this deck. You’ll choose your House later, from the home screen.</p>
    <img class="ob-suit-big" src="${cardFor(ruler, ob.deck, ob.suit)}" alt="${Ruler} of ${SUIT_NAME[ob.suit]}" draggable="false">
    <div class="ob-suit-row">${DECK_SUITS.filter((s) => s !== ob.suit).map(small).join('')}</div>
    <button class="btn primary wide" data-action="ob-suits" data-v="go">Continue with ${Ruler} ${look}</button>
    <button class="btn wide" data-action="ob-suits" data-v="back">‹ Back</button>`;
}

// ---------- leaderboards ----------
function viewLeaderboards() {
  const st = ui.lb || (ui.lb = { tab: 'players', world: true, empire: 'US', realm: null, kingdom: null });
  return `${topbar('<h1 class="lb-title lb-top" aria-label="Leaderboards"><span class="lb-ink lb-glow" aria-hidden="true">Leaderboards</span><span class="lb-ink lb-front" aria-hidden="true">Leaderboards</span></h1>')}
  <main class="page lb-page">
    ${leaderboardsHtml(st)}
    <button class="btn wide" data-action="nav" data-view="players" data-back="leaderboards">Players &amp; stats on this phone</button>
  </main>`;
}

// ---------- Your House ----------
/** The small House card on the home screen: your card, your House and where you stand. */
function houseChip() {
  if (!getPref('kog.onboarded', '')) return '';
  const h = myHouse();
  const s = sworn();
  const sub = !h ? 'Choose your House'
    : s.sworn ? `Sworn · ${plural(s.days, 'day')}`
    : 'Pending'; // not Sworn yet (the House page has the details)
  return `<button class="house-chip${h ? ` hs hs-${h}` : ' none'}" data-action="nav" data-view="house" aria-label="${h ? `House of ${SUIT_NAME[h]}: ${sub}` : 'Choose your House'}">
    <span class="hc-card">${h ? `<img src="${myCard()}" alt="" draggable="false">` : `<img src="assets/card-back-${TN.currentRuler() === 'queen' ? 'red' : 'black'}.svg" alt="" draggable="false">`}${s.sworn ? '<span class="sworn-seal" aria-hidden="true">✦</span>' : ''}</span>
    <span class="hc-text"><b>${h ? `House of ${SUIT_NAME[h]}` : 'House Loyalty'}</b><small>${sub}</small></span>
    <span class="hc-go" aria-hidden="true">›</span>
  </button>`;
}

/** Everything about your House: your card and its legend, Sworn, the House Loyalty challenges, and switching. */
function viewHouse() {
  const h = myHouse();
  const ruler = TN.currentRuler() === 'queen' ? 'queen' : 'king';
  const Ruler = rulerWord();
  const look = TN.currentTone();
  const pick = ui.housePick;
  const option = (suit) => `<button class="house-opt${suit === h ? ' mine' : ''}" data-action="house-pick" data-v="${suit}" ${suit === h ? 'aria-current="true"' : ''}>
      <img src="${cardFor(ruler, look, suit)}" alt="" draggable="false"><span>${SUIT_NAME[suit]}</span></button>`;
  const others = DECK_SUITS.filter((x) => x !== h);
  const loyal = loyaltyEarned();
  const s = sworn();
  const tiles = h ? CH.loyaltyFor(h).map(([id, d]) => {
    const ch = CH.CHALLENGES.find((x) => x.id === id);
    const got = loyal.has(id);
    return `<div class="house-ch">${challengeTile(ch, got)}<span class="house-ch-days">${d} days${got ? ' · earned ✓' : !s.noHouse && !s.waiting && s.sworn && s.days < d ? ` · ${plural(d - s.days, 'day')} to go` : ''}</span></div>`;
  }).join('') : '';
  const confirm = pick ? `<div class="ch-pop" data-action="house-confirm" data-v="no">
    <section class="ch-sheet ob-confirm" role="alertdialog" aria-label="Choose this House?" data-action="ch-stay">
      <img src="${cardFor(ruler, look, pick)}" alt="" draggable="false">
      <h2>Join the House of ${SUIT_NAME[pick]}?</h2>
      <p class="legend">${LEGEND[ruler][pick]}</p>
      <p class="small">Spend ${SWORN_DAYS} days in your House and play ${ACTIVE_MATCHES} ranked matches to become <b>Sworn</b> and turn your own card face up.</p>
      ${h && s.sworn ? `<p class="small ob-warn"><b>You’re Sworn to the House of ${SUIT_NAME[h]}.</b> Switching to ${SUIT_NAME[pick]} means a ${SWITCH_WAIT_DAYS}-day wait before your days start counting there. ${BOOST_NOTE.replace(/^Once you’re Sworn, switching House means a \d+-day wait before your days start counting in your new House\. /, '')}</p>`
        : h ? `<p class="small ob-warn">Switching starts your days over in the House of ${SUIT_NAME[pick]}. Badges and banners you’ve earned stay yours.</p>` : ''}
      <button class="btn primary wide" data-action="house-confirm" data-v="yes">${h ? `Switch to ${SUIT_NAME[pick]}` : `Join the House of ${SUIT_NAME[pick]}`}</button>
      <button class="btn wide" data-action="house-confirm" data-v="no">Go back</button>
    </section></div>` : '';
  if (!h) {
    return `${topbar('House Loyalty')}
  <main class="page house-page">
    <h2 class="house-title">Choose your House</h2>
    <p class="muted">Every House plays the same game. Your House is your suit: it’s on your card, and it decides which House Loyalty conquests you can earn. Tap one to read its legend.</p>
    <div class="house-opts">${DECK_SUITS.map(option).join('')}</div>
    <p class="muted small">${BOOST_NOTE}</p>
  </main>${confirm}`;
  }
  return `${topbar('House Loyalty')}
  <main class="page house-page">
    <section class="card house-hero">
      <span class="ruler-pic"><img src="${myCard()}" alt="" draggable="false">${s.sworn ? '<span class="sworn-seal" title="Sworn">✦</span>' : ''}</span>
      <div><b>${Ruler} of ${SUIT_NAME[h]}</b><p class="legend">${legendOf(h)}</p></div>
    </section>
    ${swornBox()}
    <div class="section-head"><h2>House Loyalty conquests</h2></div>
    <p class="muted small">Five of them for the House of ${SUIT_NAME[h]}, earned by your days in the House. Earned ones stay yours, even if you switch.</p>
    <div class="house-chs">${tiles}</div>
    <button class="btn wide" data-action="nav" data-view="challenges">All conquests</button>
    <div class="section-head"><h2>Switch House</h2></div>
    <p class="muted small">${s.sworn ? `You’re Sworn, so switching means a ${SWITCH_WAIT_DAYS}-day wait before your days count in your new House.` : 'You’re not Sworn yet, so switching just starts your days over.'}</p>
    <div class="house-opts three">${others.map(option).join('')}</div>
  </main>${confirm}`;
}

// ---------- challenges ----------
/** A challenge's banner with its badge on it; dark and locked until it's earned. */
const SUIT_CHAR = { spades: '♠', hearts: '♥', diamonds: '♦', clubs: '♣' };
function challengeTile(ch, on, cls = '') {
  const lock = on ? '' : `<span class="ch-lock">${ICON.lock}</span>`;
  // The challenge's name across its banner (left off the big full-banner view in the details).
  const title = cls.includes('big') ? '' : `<span class="ch-name ink-glow-${ch.rarity}">${esc(ch.name)}</span>`;
  if (CH.ART.has(ch.id)) {
    return `<span class="ch-art rar-${ch.rarity} ${on ? 'on' : 'locked'} ${cls}">
    <img class="ch-bg" src="${TN.art(`assets/challenges/banner-${ch.id}.webp`)}" alt="" loading="lazy" draggable="false">
    <img class="ch-bn" src="${TN.art(`assets/challenges/banner-${ch.id}.webp`)}" alt="" loading="lazy" draggable="false">
    <img class="ch-bd" src="${TN.art(`assets/challenges/badge-${ch.id}.webp`)}" alt="" loading="lazy" draggable="false">
    ${title}${lock}
  </span>`;
  }
  // Placeholder until this challenge's badge and banner are made.
  return `<span class="ch-art ph rar-${ch.rarity} suit-${ch.suit} ${on ? 'on' : 'locked'} ${cls}">
    <span class="ch-ph-bd">${SUIT_CHAR[ch.suit]}</span>
    ${title}${on ? '<span class="ch-ph-note">Art coming</span>' : lock}
  </span>`;
}
const rarityInk = (r) => `<span class="ch-ink ink-${r}" style="color:${CH.RARITY[r].color}">${CH.RARITY[r].label}</span>`;

// Which challenge sections are folded up (remembered on this phone).
// Sections start closed; this remembers which ones you've opened (keyed by view, e.g. "rarity:rare").
const chOpened = () => { try { return JSON.parse(getPref('kog.chOpened', '[]')); } catch { return []; } };
const CH_VIEWS = [['type', 'Type'], ['rarity', 'Rarity'], ['solo', 'Solos'], ['duo', 'Duos']];
/** The groups for a view: [{ key, title, list, sub }]. Type, Solos and Duos group by type, A to Z. */
function chGroups(view) {
  const byName = (a, b) => a.name.localeCompare(b.name);
  if (view === 'rarity') {
    return Object.entries(CH.RARITY).map(([r, info]) => {
      const list = CH.CHALLENGES.filter((ch) => ch.rarity === r).sort(byName);
      return { key: `rarity:${r}`, title: `<span style="color:${info.color}">${info.label}</span> Conquests`, list, sub: `${list.length}` };
    });
  }
  const fits = (ch) => view === 'type' || CH.playOf(ch) === 'any' || CH.playOf(ch) === view;
  return [...CH.SECTIONS].sort((a, b) => a.localeCompare(b)).map((sec) => {
    let list = CH.CHALLENGES.filter((ch) => ch.section === sec && fits(ch));
    if (sec === 'House Loyalty') { // your own House's five first
      const mine = myHouse();
      list = [...list.filter((ch) => ch.suit === mine), ...list.filter((ch) => ch.suit !== mine)];
    }
    return { key: `${view}:${sec}`, title: `${esc(sec)} Conquests`, list, sub: `${list[0]?.mode === 'Ranked' ? 'Ranked · ' : ''}${list.length}` };
  }).filter((g) => g.list.length);
}

// ---------- Conquests: progress from your games (js/conquests.js), and the test mode ----------
const cqTestOn = () => getPref('kog.cqTest', '') === '1';
const cqAsRanked = () => getPref('kog.cqAsRanked', '') === '1';
const cqCache = new Map();
/** Your finished games as match records (from your side). */
function myMatchRecords() {
  const who = displayName(myName()).main;
  const out = [];
  for (const g of db.games) {
    if (g.status !== 'done') continue;
    const key = `${g.id}:${g.stages.length}:${g.winnerId}:${g.puttOff}:${who}`;
    if (!cqCache.has(key)) {
      const me = R.people(g).find((p) => isMePerson(g, p));
      cqCache.set(key, me ? CQ.matchFromGame(g, me.id) : null);
    }
    if (cqCache.get(key)) out.push(cqCache.get(key));
  }
  return out;
}
/** What the conquests need besides games: cards turned up, House Loyalty, Compass Putt tees. */
function myConquestProfile() {
  const prof = { cardsUp: collected().size, cards: collected(), loyal: loyaltyEarned(), compass: new Set(), compassGood: 0 };
  for (const q of db.quick) {
    const me = (q.players || []).find((p) => isMePerson({}, p));
    if (!me) continue;
    const c = CQ.compassFrom([q], me.id);
    c.compass.forEach((t) => prof.compass.add(t));
    prof.compassGood += c.compassGood;
  }
  return prof;
}
function cqTestData() {
  try {
    const d = JSON.parse(getPref('kog.cqTestData', '{}')) || {};
    return { matches: Array.isArray(d.matches) ? d.matches : [], profile: d.profile || {} };
  } catch { return { matches: [], profile: {} }; }
}
function saveCqTest(d) {
  setPref('kog.cqTestData', JSON.stringify({ matches: CQ.pack(d.matches), profile: d.profile }));
  cqMemo = null;
}
const earnedKey = () => (cqTestOn() ? 'kog.earnedTest' : 'kog.earned');
let cqMemo = null;
/**
 * Progress on every conquest, and the ones earned (earned stays earned). Newly earned ones get a toast;
 * the very first check only records what you already have. In test mode, test records count too.
 */
function conquests() {
  const test = cqTestOn();
  const t = test ? cqTestData() : null;
  const sig = [test, test && cqAsRanked(), db.games.filter((g) => g.status === 'done').map((g) => `${g.id}${g.winnerId}${g.stages.length}`).join(), db.quick.length,
    getPref('kog.cards', ''), loyaltyEarned().size, test ? getPref('kog.cqTestData', '') : '', displayName(myName()).main].join('|');
  if (cqMemo && cqMemo.sig === sig) return cqMemo;
  const real = myMatchRecords();
  const prof = myConquestProfile();
  const progress = test ? CQ.evaluate([...real, ...CQ.unpack(t.matches)], CQ.mergeProfile(prof, t.profile), { asRanked: cqAsRanked() }) : CQ.evaluate(real, prof);
  const key = earnedKey();
  const first = getPref(key, null) === null;
  let have;
  try { have = new Set(JSON.parse(getPref(key, '[]'))); } catch { have = new Set(); }
  const fresh = Object.keys(progress).filter((id) => progress[id].done && !have.has(id));
  if (fresh.length) {
    fresh.forEach((id) => have.add(id));
    setPref(key, JSON.stringify([...have]));
    if (!first) {
      let at = {};
      try { at = JSON.parse(getPref(`${key}At`, '{}')) || {}; } catch { /* start over */ }
      fresh.forEach((id) => { at[id] = Date.now(); });
      setPref(`${key}At`, JSON.stringify(at));
    }
    if (!first) {
      const names = fresh.map((id) => CH.CHALLENGES.find((c) => c.id === id)?.name).filter(Boolean);
      setTimeout(() => toast(`Conquest earned: ${names.slice(0, 2).join(', ')}${names.length > 2 ? ` and ${names.length - 2} more` : ''}`));
    }
  } else if (first) setPref(key, '[]');
  cqMemo = { sig, progress, earned: have };
  return cqMemo;
}
const fmtN = (n) => Number(n).toLocaleString('en-US');
/** Test mode: how far along a conquest is, as a bar. */
function cqBar(p) {
  if (!p) return '';
  const pct = p.done ? 100 : Math.round((Math.min(p.have, p.need) / p.need) * 100); // earned is full, even if the record has since slipped
  return `<span class="cq-bar${p.done ? ' done' : ''}" aria-label="${p.done ? 'Earned' : p.label || `${fmtN(p.have)} of ${fmtN(p.need)}`}"><i style="width:${pct}%"></i><b>${p.done ? 'Earned' : p.label || `${fmtN(p.have)} / ${fmtN(p.need)}`}</b></span>`;
}
function cqTestPanel(cq) {
  const t = cqTestData();
  const real = myMatchRecords().length;
  const n = t.matches.filter((m) => !m.bulk).length;
  const done = Object.values(cq.progress).filter((p) => p.done).length;
  return `<section class="card cq-test">
    <div class="eyebrow">Conquest test mode</div>
    <p class="small">Test records stay on this phone, apart from your real record. Turn test mode off in Settings.</p>
    <label class="switch-row compact"><input type="checkbox" data-cq-ranked="1" ${cqAsRanked() ? 'checked' : ''}><span><b>Count my finished games as ranked</b><span class="muted small">So the games you score in the app can earn ranked conquests while you test.</span></span></label>
    <p class="small cq-test-stats">Your finished games: <b>${real}</b> · Test matches: <b>${n}</b> · Earned: <b>${done}</b> of ${CH.CHALLENGES.length}</p>
    <div class="cq-test-btns">
      <button class="btn small-btn" data-action="cq-sim" data-n="1">Simulate a ranked match</button>
      <button class="btn small-btn" data-action="cq-sim" data-n="10">Simulate 10</button>
      <button class="btn small-btn" data-action="cq-clear">Clear test data</button>
    </div>
    <p class="muted small">Tap any conquest to see its progress and simulate a match that earns it.</p>
  </section>`;
}
function cqTestSheet(ch, cq) {
  // Earned stays earned (Crown Jewel after the win % drops, say), whatever the records say today.
  const p = cq.earned.has(ch.id) ? { ...cq.progress[ch.id], done: true } : cq.progress[ch.id];
  const count = CQ.CAREER_COUNTS.has(ch.id);
  return `<div class="cq-test-sheet">
    <div class="eyebrow">Test mode</div>
    ${cqBar(p)}
    ${CQ.NEEDS_SERVER.has(ch.id) ? '<p class="muted small">Your own games can’t earn this yet: it needs ranked details (opponents’ ratings, Houses or Kingdoms, where you played) that come with accounts. Test matches include them.</p>' : ''}
    <div class="cq-test-btns">
      ${p.done ? '' : `<button class="btn small-btn" data-action="cq-earn" data-v="${ch.id}">Simulate what earns this</button>`}
      ${count && !p.done && p.have < p.need - 1 ? `<button class="btn small-btn" data-action="cq-short" data-v="${ch.id}">Jump to ${fmtN(p.need - 1)}</button>` : ''}
      ${count && !p.done ? `<button class="btn small-btn" data-action="cq-plus" data-v="${ch.id}">+1</button>` : ''}
    </div>
  </div>`;
}

function viewChallenges() {
  const preview = Boolean(ui.chPreview);
  const loyal = loyaltyEarned();
  const cq = conquests();
  const test = cqTestOn();
  // Earned from your games (and, in test mode, test records); House Loyalty from your days in a House.
  const isDone = (ch) => preview || cq.earned.has(ch.id) || (!test && loyal.has(ch.id));
  const total = CH.CHALLENGES.length;
  const view = getPref('kog.chView', 'type');
  const opened = chOpened();
  const viewNote = {
    solo: 'Conquests you can earn playing on your own: solo ranked matches (1 v 1 or 1v1v1) and Compass Putt.',
    duo: 'Conquests you can earn in ranked duos (2 v 2), including the ones only duos can get.',
  }[view];
  const sections = chGroups(view).map(({ key, title, list, sub }) => {
    const shut = !opened.includes(key);
    return `<button class="section-head ch-head ch-toggle ${shut ? 'shut' : ''}" data-action="ch-section" data-v="${esc(key)}" aria-expanded="${!shut}">
      <h2>${title}</h2>
      <span class="ch-head-right"><span class="muted small">${sub}</span><span class="ch-chev" aria-hidden="true">${ICON.chevron}</span></span>
    </button>
    <div class="ch-grid" ${shut ? 'hidden' : ''}>${list.map((ch) => `<button class="ch-tile" data-action="ch-open" data-v="${ch.id}" aria-label="${isDone(ch) ? esc(ch.name) : 'Locked conquest'}">${challengeTile(ch, isDone(ch))}${test || (!isDone(ch) && cq.progress[ch.id]?.have > 0) ? cqBar(isDone(ch) && cq.progress[ch.id] ? { ...cq.progress[ch.id], done: true } : cq.progress[ch.id]) : ''}</button>`).join('')}</div>`;
  }).join('');
  const open = ui.chOpen ? CH.CHALLENGES.find((x) => x.id === ui.chOpen) : null;
  const sheet = open ? `<div class="ch-pop" data-action="ch-close">
    <section class="ch-sheet" role="dialog" aria-label="${esc(open.name)}" data-action="ch-stay">
      <div class="ch-grab" aria-hidden="true"></div>
      ${challengeTile(open, isDone(open), 'big')}
      <div class="ch-title"><h2>${esc(open.name)}</h2>${rarityInk(open.rarity)}</div>
      <div class="ch-mode">${open.mode}${isDone(open) ? ' · <b class="ch-earned">Earned</b>' : ' · Locked'}</div>
      ${test ? cqTestSheet(open, cq) : preview ? '' : cqBar(isDone(open) ? { ...(cq.progress[open.id] || { have: 1, need: 1 }), done: true } : cq.progress[open.id])}
      ${isDone(open) ? versionPicker(open) : ''}
      <p class="ch-how">${esc(open.how)}</p>
      <p class="muted small ch-reward">Earn it and you get both this badge and this banner. Mix and match them with your other badges and banners on your nameplate.</p>
      <details class="ch-artnote"><summary>Art idea</summary>
        <p><b>Badge:</b> ${esc(open.badge)}</p><p><b>Banner:</b> ${esc(open.banner)}</p>
        <p class="muted small">The art shown now is a stand-in from the suit Kings.</p></details>
      <button class="btn primary wide" data-action="ch-close">Close</button>
    </section>
  </div>` : '';
  return `${topbar('Conquests')}
  <main class="page challenges-page">
    <div class="ch-body">
    <section class="card ch-intro">
      <p>Every conquest earns a <b>badge</b> and a <b>banner</b>. Wear them together or mix and match. Almost all of them come from <b>ranked</b>, where both players confirm the score, so nobody can fake them.</p>
      <div class="ch-legend">${Object.keys(CH.RARITY).map(rarityInk).join('<span class="ch-dot">·</span>')}</div>
      <div class="ch-progress"><b>${preview ? total : CH.CHALLENGES.filter(isDone).length}</b> of ${total} unlocked</div>
      <label class="switch-row compact"><input type="checkbox" data-ch-preview="1" ${preview ? 'checked' : ''}><span><b>Preview them unlocked</b><span class="muted small">Light everything up to see the art. Real progress comes with accounts.</span></span></label>
    </section>
    ${test ? cqTestPanel(cq) : ''}
    <div class="seg-wide ch-views" role="group" aria-label="Show conquests by">${CH_VIEWS.map(([v, label]) => `<button class="seg-opt" data-action="ch-view" data-v="${v}" aria-pressed="${view === v}">${label}</button>`).join('')}</div>
    ${viewNote ? `<p class="muted small ch-view-note">${viewNote}</p>` : ''}
    ${sections}
    </div>
  </main>
  ${sheet}`;
}

/** The version you picked for each unlocked challenge. */
function artPicks() {
  try { return JSON.parse(getPref('kog.artPick', '{}')) || {}; } catch { return {}; }
}
/** On an unlocked challenge: wear its banner and badge as King (or Queen) v1, v2 or v3. */
function versionPicker(ch) {
  if (CH.NO_ROYALS.has(ch.id)) return '';
  const cur = TN.pickFor(ch.id);
  const banner = `assets/challenges/banner-${ch.id}.webp`;
  const opt = ([v]) => {
    const ready = TN.hasVersion(banner, v);
    return `<button class="ver-opt" data-action="art-pick" data-v="${v}" data-id="${ch.id}" aria-pressed="${cur === v}" ${ready ? '' : 'disabled'}>
      <img src="${ready ? TN.art(banner, v) : banner}" alt="" draggable="false"><span>${TN.lookName(v)}</span>${ready ? '' : '<small>coming soon</small>'}</button>`;
  };
  return `<div class="ver-pick"><div class="ver-head">Wear it as</div><div class="ver-opts${TN.looksFor().length === 4 ? ' four' : ''}">${TN.looksFor().map(opt).join('')}</div>
    <p class="muted small">Unlock it once and it’s yours in every ${rulerWord()} version.</p></div>`;
}

// ---------- accounts ----------
async function refreshProfile() {
  if (!A.currentUser()) {
    ui.profile = null;
    return render();
  }
  try {
    ui.profile = await A.loadProfile();
  } catch {
    ui.profile = null;
  }
  render();
}

/** Home: [badge] [rank] [gamertag] [win % crown] on a banner: a box that opens the signed-in player's profile. */
// ---------- player card name ----------
// Players go by their real name, shown one of three ways (picked in Settings):
//   Name & Initial: Tommy P.   Full Name: Tommy Papanier   Nickname: TJ2Cozy, with "Tommy" small underneath.
const NAME_EXAMPLE = { first: 'Tommy', last: 'Papanier', nick: 'TJ2Cozy', style: 'nick' };
function myName() {
  const v = (k) => getPref(`kog.name.${k}`, '').trim();
  const mine = { first: v('first'), last: v('last'), nick: v('nick'), style: getPref('kog.name.style', '') };
  return mine.first ? { ...mine, style: mine.style || 'initial' } : NAME_EXAMPLE;
}
/** { main, sub } for a name: `sub` is the small first name under a nickname. */
function displayName(n) {
  if (n.style === 'nick' && n.nick) return { main: n.nick, sub: n.first };
  if (n.style === 'full' && n.last) return { main: `${n.first} ${n.last}`, sub: '' };
  return { main: n.last ? `${n.first} ${n.last[0].toUpperCase()}.` : n.first, sub: '' };
}

/** "King" or "Queen", whichever you picked on Home. */
const rulerWord = () => (TN.currentRuler() === 'queen' ? 'Queen' : 'King');
function profileBox() {
  const pf = A.accountsAvailable() && A.currentUser() ? ui.profile : null;
  if (!pf) {
    // No accounts yet: your card with your name (from Settings), the badge and banner you wear, and your real
    // (so far, empty) ranked record: no example rank or win %.
    const dn = displayName(myName());
    const eq = equipped();
    const rec = PS.record(myRankedRecords());
    const bn = wornArt('banner', eq.banner);
    return `<div class="profile-box pb-example tappable" role="button" tabindex="0" data-action="nav" data-view="me" aria-label="Your player card: ${esc(dn.main)}. Tap for your profile and stats." data-peek="${bn}">
      ${bnFill(bn, 'pb')}<img class="pb-bn" src="${bn}" alt="" draggable="false">
      <span class="pb-plate">
        <img class="pb-badge" src="${wornArt('badge', eq.badge)}" alt="" draggable="false">
        ${rankBadge(myRank(), 40)}
        <span class="pb-name"><b class="pb-tag">${esc(dn.main)}</b>${dn.sub ? `<small class="pb-sub">${esc(dn.sub)}</small>` : ''}</span>
        ${WR.myBall(WR.levelFor(rec.wins, rec.played), 34)}
      </span>
    </div>
    <p class="pb-note">Tap your card for your profile and stats · choose how your name shows in <button class="link" data-action="nav" data-view="settings">Settings</button></p>`;
  }
  let inner;
  let sub;
  if (pf) {
    inner = `${pf.avatar_url ? `<img class="pb-avatar" src="${esc(pf.avatar_url)}" alt="">` : ''}${nameplate(pf, 'big', { badge: 30, ball: '1.05em', suit: WR.mySuit() })}`;
    sub = 'Your profile and stats';
  } else {
    // Signed out (or accounts not switched on yet): show the empty slots so it's clear what goes here.
    const label = !A.accountsAvailable() ? 'Your gamertag' : A.currentUser() ? 'Pick your gamertag' : 'Sign in';
    inner = `<span class="nameplate np ${bannerClass()} big">${badgeHtml('kog', 32)}${rankBadge(null, 30)}<b>${label}</b>${WR.myBall(WR.LEVELS[0], '1.05em')}</span>`;
    sub = A.accountsAvailable() ? 'Your profile and stats' : 'Accounts turn on with the KOG server';
  }
  return `<div class="profile-box">
    <button class="pb-main-btn" data-action="nav" data-view="account">
      <span class="pb-main">${inner}<span class="pb-sub">${sub}</span></span>
      <span class="pb-go">${ICON.chevron}</span>
    </button>
  </div>`;
}

function viewAccount() {
  const a = ui.acct;
  if (!A.accountsAvailable()) {
    return `${topbar('Account', 'settings')}
    <main class="page">
      <section class="card soon"><div class="eyebrow">Needs the KOG server</div>
      <p class="small">Accounts turn on once KOG is connected to its online database and has its own website. This preview link can’t reach outside servers.</p></section>
    </main>`;
  }
  const u = A.currentUser();
  const err = a.error ? `<p class="error" role="alert">${esc(a.error)}</p>` : '';
  const note = a.note ? `<p class="muted small">${esc(a.note)}</p>` : '';
  if (!u) {
    if (a.step === 'phone-code') {
      return `${topbar('Sign in', 'account')}
      <main class="page">
        <p>Enter the 6-digit code we texted to <b>${esc(a.phone)}</b>.</p>
        <form class="join-form" data-form="phone-code">
          <input name="code" class="code-input" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="123456" aria-label="Code">
          <button class="btn primary big" ${a.busy ? 'disabled' : ''}>${a.busy ? 'Checking…' : 'Sign in'}</button>
        </form>
        ${err}
        <button class="link" data-action="acct-step" data-v="choose">Use a different method</button>
      </main>`;
    }
    return `${topbar('Sign in')}
    <main class="page">
      <p>One account keeps your gamertag, photo and stats on every phone, and lets you play ranked.</p>
      <div class="stack">
        <button class="btn big signin google" data-action="acct-provider" data-v="google">Continue with Google</button>
        <button class="btn big signin apple" data-action="acct-provider" data-v="apple">Continue with Apple</button>
      </div>
      <div class="section-head"><h2>Phone number</h2></div>
      <form class="add-row" data-form="phone">
        <input name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="(555) 123-4567" value="${esc(a.phone)}" aria-label="Phone number">
        <button class="btn" ${a.busy ? 'disabled' : ''}>Text me</button>
      </form>
      <p class="muted small">Signing in with your phone also makes you phone-verified, which ranked play will need.</p>
      <div class="section-head"><h2>Email</h2></div>
      <form class="add-row" data-form="email">
        <input name="email" type="email" autocomplete="email" placeholder="you@example.com" value="${esc(a.email)}" aria-label="Email">
        <button class="btn" ${a.busy ? 'disabled' : ''}>Send link</button>
      </form>
      ${note}${err}
    </main>`;
  }
  const pf = ui.profile;
  if (!pf) {
    const states = { ok: '✓ Available', taken: '✗ Taken', invalid: '3–16 letters, numbers or _', checking: 'Checking…' };
    return `${topbar('Pick your gamertag', 'home')}
    <main class="page">
      <p>Your gamertag is how everyone finds you. It’s one of a kind, so nobody else can use it.</p>
      <form class="join-form" data-form="gamertag">
        <input id="gamertag" name="tag" class="tag-input" maxlength="16" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="KingOfTheGreens" value="${esc(a.tag)}" aria-label="Gamertag">
        <p id="tag-status" class="tag-status ${a.tagState}" aria-live="polite">${states[a.tagState] || '3–16 letters, numbers or _'}</p>
        <button class="btn primary big" ${a.busy ? 'disabled' : ''}>${a.busy ? 'Saving…' : 'Claim gamertag'}</button>
      </form>
      ${err}
      <p class="muted small">You can’t change it later for now. Paid renames are planned.</p>
    </main>`;
  }
  return `${topbar('Account', 'home')}
  <main class="page">
    <section class="profile-head">
      ${pf.avatar_url ? `<img class="avatar photo xl" src="${esc(pf.avatar_url)}" alt="">` : `<span class="avatar xl">${esc(pf.gamertag.slice(0, 1).toUpperCase())}</span>`}
      <div>
        <div class="acct-tag">${nameplate(pf, 'big', { suit: WR.mySuit() })}</div>
        <div class="muted small">${pf.phone_verified ? '✓ Phone-verified' : 'Not phone-verified yet'}</div>
        <div class="profile-actions" style="margin-top:8px">
          <label class="btn small-btn">${pf.avatar_url ? 'Change photo' : 'Add photo'}<input type="file" accept="image/*" class="visually-hidden" data-account-photo="1"></label>
        </div>
      </div>
    </section>
    ${err}
    ${winSection({ games: pf.overall_games || 0, wins: pf.overall_wins || 0 }, { wins: pf.ranked_wins || 0, games: pf.ranked_games || 0 })}
    <section class="card soon"><div class="eyebrow">Coming next</div><p class="small">Friends, your stats saved to your account, and ranked play.</p></section>
    <button class="btn ghost danger wide" data-action="acct-signout">Sign out</button>
  </main>`;
}

function viewHistory() {
  const done = db.games.filter((g) => g.status === 'done').sort((a, b) => b.date.localeCompare(a.date));
  const rows = done
    .map((g) => {
      const s = R.standings(g);
      const w = s.find((p) => p.id === g.winnerId);
      return `<button class="list-row" data-action="nav" data-view="card" data-game="${g.id}" data-back="history">
        <span class="avatar gold">${ICON.crown}</span>
        <span class="list-main">
          <span class="list-title">${esc(w.name)} ${scoreTag(w.total)}</span>
          <span class="muted small">${fmtDate(g.date)}${g.course ? ` · ${esc(g.course)}` : ''} · ${s.length} ${s.length === 1 ? 'player' : 'players'}</span>
        </span>
        ${ICON.chevron}
      </button>`;
    })
    .join('');
  const quick = db.quick.filter((q) => q.status === 'done').sort((a, b) => b.date.localeCompare(a.date));
  const qrows = quick
    .map((q) => `<div class="list-row static">
        <span class="avatar">${ICON.clock}</span>
        <span class="list-main">
          <span class="list-title">${q.players.length > 1 ? `${ICON.crown} ` : ''}${esc(qName(q, q.winnerId || q.players[0].id))} ${scoreTag(Q.playerScore(q, q.winnerId || q.players[0].id))}</span>
          <span class="muted small">${fmtDate(q.date)} · Compass${q.players.length > 1 ? ` · ${esc(qTitle(q))}` : ''} · ${distList(q.dists)}</span>
        </span>
      </div>`)
    .join('');
  return `${topbar('Past games')}
  <main class="page">
    ${done.length ? `<div class="list">${rows}</div>` : '<p class="muted">Finished games show up here.</p>'}
    ${quick.length ? `<div class="section-head"><h2>Compass Putt</h2></div><div class="list">${qrows}</div>` : ''}
  </main>`;
}

/** Behind a player banner: a soft blurred copy of it, showing only in the thin edges left when the banner is
 *  zoomed out a little (so less of the picture is cut off). */
const bnFill = (src, kind) => `<img class="bn-fill bn-fill-${kind}" src="${src}" alt="" aria-hidden="true" draggable="false">`;

/** A How to play picture (assets/howto). The words are part of the picture, so it shows full width. */
function htpPic(name, alt, w, h) {
  return `<figure class="htp-pic"><img src="assets/howto/${name}.webp" data-pic="${name}" width="${w}" height="${h}" alt="${alt}" loading="lazy" decoding="async" draggable="false"></figure>`;
}
const HTP_WIDE = [1536, 1024];
// The claude.ai preview copy has no room for the picture files and blocks pictures from other sites, so
// when one fails it comes from js/howto-pics.js instead (one file, loaded only then). Still failing: hide it.
let howtoPack = null;
function mountHowtoPics(root) {
  root.querySelectorAll('.htp-pic img').forEach((img) => {
    const hide = () => img.closest('.htp-pic')?.remove();
    const fallback = async () => {
      try {
        howtoPack ||= import('./howto-pics.js');
        const uri = (await howtoPack).HOWTO_PICS[img.dataset.pic];
        if (uri) {
          img.addEventListener('error', hide, { once: true });
          img.src = uri;
          return;
        }
      } catch { /* no pack: fall through */ }
      hide();
    };
    if (img.complete && !img.naturalWidth) fallback();
    else img.addEventListener('error', fallback, { once: true });
  });
}
const HTP_TALL = [1024, 1536];
/** How to play, "Played in person": a putter, a ball and the flag on a little green. */
const IP_ART = `<svg class="ip-art" viewBox="0 0 120 76" aria-hidden="true">
  <ellipse cx="66" cy="62" rx="44" ry="10" fill="#2c5a34" stroke="#d6aa3e" stroke-width="1.2"/>
  <ellipse cx="82" cy="62" rx="5.5" ry="2" fill="#0b120d"/>
  <path d="M22 6 L35.5 57" stroke="#d6aa3e" stroke-width="2.6" stroke-linecap="round"/>
  <path d="M35.5 57 L26 61.5 L23.5 58.5" fill="none" stroke="#d6aa3e" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="46" cy="58" r="4.6" fill="#fbf7ec" stroke="#b9b2a2" stroke-width=".7"/>
  <path d="M82 62 V10" stroke="#e9d9b0" stroke-width="2" stroke-linecap="round"/>
  <path d="M83 10 C92 7.5 100 12.5 108 10 V30 C100 32.5 92 27.5 83 30 Z" fill="#f4ead3" stroke="#c8102e" stroke-width="2" stroke-linejoin="round"/>
  <path d="M90.5 15.2C89.2 17 87.5 18 87.5 19.6A1.5 1.5 0 0 0 90 20.4L89.4 22H91.6L91 20.4A1.5 1.5 0 0 0 93.5 19.6C93.5 18 91.8 17 90.5 15.2Z" fill="#151515"/>
  <path d="M100.5 23.5C98.4 21.8 96.9 20.6 96.9 19A1.8 1.8 0 0 1 100.5 18.2A1.8 1.8 0 0 1 104.1 19C104.1 20.6 102.6 21.8 100.5 23.5Z" fill="#c8102e"/>
</svg>`;
/** Its three gold line icons: a flag, two people, a phone. */
const IP_ICON = {
  flag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 21V3.5M6 4.5c3-1.6 5.5 1.6 8.5 0s4 0 4 0v8c-1.3-.9-3-1-4.6 0-3 1.6-5.4-1.6-7.9 0"/></svg>',
  people: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.4"/><path d="M2.5 20c.4-3.6 3-5.6 6.5-5.6s6.1 2 6.5 5.6"/><circle cx="16.8" cy="8.6" r="2.7"/><path d="M17 14.4c2.6.2 4.2 2 4.5 4.6"/></svg>',
  phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="2.5" width="11" height="19" rx="2.6"/><path d="M10.5 18.3h3"/></svg>',
};
/** A small standing golf tee, the marker in the How to play diagrams. */
const MARKER_TEE = (fill, edge) => `<svg viewBox="-5 -7.5 10 14" width="13" height="19"><path d="M-3.6 -5.4 L3.6 -5.4 L1.1 -2.4 L0.95 3.7 L0 5.9 L-0.95 3.7 L-1.1 -2.4 Z" fill="${fill}" stroke="${edge}" stroke-width=".9" stroke-linejoin="round"/><ellipse cy="-5.4" rx="3.6" ry="1.05" fill="${fill}" stroke="${edge}" stroke-width=".7"/></svg>`;

/** How to play: which game the reader picked (Head-to-Head, 1v1v1 or Duos); nothing until they pick. */
const HTP_MODES = [
  ['h2h', 'Head-to-Head', '1 v 1'],
  ['3p', '1v1v1', '3 players'],
  ['duos', 'Duos', '2 v 2'],
];

/** Ball names in their ink: birdie ball white with a thin gold edge, par ball red, eagle ball purple. */
const INK = {
  birdie: (t = 'birdie ball') => `<span class="ink-birdie">${t}</span>`,
  par: (t = 'par ball') => `<span class="ink-par">${t}</span>`,
  eagle: (t = 'eagle ball') => `<span class="ink-eagle">${t}</span>`,
};
/** A How to play section that opens and closes. */
const htpSec = (title, body, cls = '') => `<details class="htp-sec ${cls}"><summary><h2>${title}</h2></summary><div class="htp-sec-body">${body}</div></details>`;
/** A tap-to-open line inside a section: bold and underlined. */
const htpLink = (label, body, cls = '') => `<details class="htp-link ${cls}"><summary>${label}</summary><div class="htp-link-body">${body}</div></details>`;

/** A finished scorecard for How a winner is crowned: lowest total wins. m: h2h, 3p or duos. */
function exampleCard(m) {
  const rows = {
    h2h: [['Ava', -2, -1, 0, -3], ['Ben', -1, 0, -1, -2]],
    '3p': [['Ava', -1, -2, -1, -3], ['Ben', -2, 0, -1, -2], ['Cole', -1, -1, 1, -1]],
    duos: [['Black Team <small>Ava &amp; Ben</small>', -3, -2, -1, -4], ['Red Team <small>Cole &amp; Amanda</small>', -2, -3, 0, -3]],
  }[m];
  const f = (v) => (v === 0 ? 'E' : v < 0 ? `−${-v}` : `+${v}`);
  const withTotals = rows.map(([n, ...r]) => [n, r, r.reduce((x, y) => x + y, 0)]);
  const best = Math.min(...withTotals.map((r) => r[2]));
  const body = withTotals
    .map(([n, r, t]) => `<tr class="${t === best ? 'ex-win' : ''}${m === 'duos' ? (n.startsWith('Red') ? ' ex-red' : ' ex-black') : ''}"><th>${t === best ? `<span class="ex-crown">${ICON.crown}</span>` : ''}${n}</th>${r.map((v) => `<td>${f(v)}</td>`).join('')}<td class="ex-total">${f(t)}</td></tr>`)
    .join('');
  const winner = withTotals.find((r) => r[2] === best)[0].replace(/ <small>.*<\/small>/, '');
  return `<div class="ex-card">
    <table class="stats rules-table ex-table">
      <thead><tr><th></th><th>${dn('S')}</th><th>${dn('M')}</th><th>${dn('L')}</th><th>🦅 Eagle</th><th>Total</th></tr></thead>
      <tbody>${body}</tbody>
    </table>
    <p class="muted small">${winner} finished with the lowest total, ${f(best)}, so ${winner} ${m === 'duos' ? 'are' : 'is'} crowned K.O.G.</p>
  </div>`;
}

/** The rules for one game, so each page only shows what’s true for it. m: h2h, 3p or duos. */
function rulesFor(m) {
  const duos = m === 'duos';
  const three = m === '3p';
  const fig = figures({ teams: duos, mode: m });
  const them = duos ? 'the other team' : three ? 'your opponents' : 'your opponent';
  const flip = {
    h2h: `<p>To start the game, stand across from each other and one of you flips a tee into the air. It doesn’t matter who flips it.</p>
      ${htpPic('face-off', 'The King of Spades, Player 1, and the Queen of Diamonds, Player 2, stand about 3 feet apart. The King holds a blue tee, ready to toss it.', ...HTP_WIDE)}
      ${htpPic('tee-flip', 'The King flicks the blue tee up and it spins in the air between them.', ...HTP_WIDE)}
      <p>Picture a line straight down the middle between you. Whoever the tee’s <b>pointed tip</b> lands facing <b>putts first</b>. Lands right on the line? Flip it again.</p>
      ${htpPic('tee-points', 'Seen from above: the tee pointing to Player 1’s side means Player 1 putts first, pointing to Player 2’s side means Player 2 putts first, and lying right on the line means re-flip.', ...HTP_TALL)}`,
    '3p': `<p>To start the game, stand in a triangle and one of you flips a tee into the air. It doesn’t matter who flips it.</p>
      <p>Picture three lines splitting the green into three slices, one in front of each player. Whoever’s slice the tee’s <b>pointed tip</b> points into <b>putts first</b> and steps away, and the other two flip again for who putts second. On a line? Flip it again.</p>
      ${htpPic('tee-points-3p', 'Three players in a triangle with three dashed lines between them. The tee points into Player 3’s slice, so Player 3 putts first. A tee lying on a line is re-flipped.', ...HTP_TALL)}`,
    duos: `<p>To start the game, the two teams stand across from each other and someone flips a tee into the air. It doesn’t matter who flips it.</p>
      ${htpPic('face-off-duos', 'Duos: the Black Team, the King and Queen of Spades, faces the Red Team, the Queen and King of Diamonds. The King of Spades holds the blue tee, ready to toss it.', ...HTP_WIDE)}
      ${htpPic('tee-flip-duos', 'The King of Spades flicks the tee up and all four players watch it spin.', ...HTP_WIDE)}
      <p>Picture a line straight down the middle between the teams. Whichever team the tee’s <b>pointed tip</b> lands facing <b>putts first</b>. Lands right on the line? Flip it again.</p>
      ${htpPic('tee-points', 'Seen from above: the tee pointing to one side means that side putts first, and lying right on the line means re-flip.', ...HTP_TALL)}`,
  }[m];
  const chooseHole = {
    h2h: `<p>After the tee flip, the tee points at who putts first. Whoever the tee is <b>not</b> pointing at <b>chooses the hole</b>. It can be any hole on the practice green.</p>
      <p>After that, for the ${dn('M')} and ${dn('L')} rounds, the <b>leader</b> has the option to choose which hole to play. If there’s a tie, the hole being played stays the same.</p>`,
    '3p': `<p>After the tee flips, the tee has pointed at who putts first and who putts second. Whoever the tee <b>never</b> pointed at <b>chooses the hole</b>. It can be any hole on the practice green.</p>
      <p>After that, for the ${dn('M')} and ${dn('L')} rounds, the <b>leader</b> has the option to choose which hole to play. If there’s a tie for the lead, the hole being played stays the same.</p>`,
    duos: `<p>After the tee flip, the tee points at the team that putts first. The team the tee is <b>not</b> pointing at <b>chooses the hole</b>. It can be any hole on the practice green.</p>
      <p>After that, for the ${dn('M')} and ${dn('L')} rounds, <b>the leading team</b> has the option to choose which hole to play. If there’s a tie, the hole being played stays the same.</p>`,
  }[m];
  const whoSets = {
    h2h: 'You each set one: Player 1 has Marker 1 and Player 2 has Marker 2.',
    '3p': 'Two of you set one each. Whoever is <b>furthest behind</b> doesn’t set a marker, but everyone still putts at both. In Round 1 nobody is behind yet, so the tee flips settle it: the 2nd and 3rd putters set the markers. Tied for last? Countback decides (the worse last round is further behind), and if it’s still level, whichever of them putts first.',
    duos: 'Each team sets one: the <b>Black Team</b> has Marker 1 and the <b>Red Team</b> has Marker 2.',
  }[m];
  const markers = `<p>Every round has <b>2 markers</b> at that round’s distance: ${dn('S')} 3–5 ft, ${dn('M')} 6–9 ft or ${dn('L')} 10–15 ft. ${whoSets}</p>
    <p class="marker-note"><span class="marker-tees" aria-hidden="true">${MARKER_TEE('#f4c430', '#6b4e00')}${MARKER_TEE('#3d8bfd', '#0a2a5e')}</span><span><b>Markers can be tees (recommended), ball markers, coins, etc.</b> In the pictures and the diagrams, Marker 1 is a yellow tee and Marker 2 a blue tee.</span></p>
    ${htpPic(duos ? 'markers-duos' : 'markers', duos ? 'Two tees on the green: the yellow tee is Marker 1, the Black Team’s marker, and the blue tee is Marker 2, the Red Team’s marker.' : 'Two tees on the green: the yellow tee is Marker 1, Player 1’s marker, and the blue tee is Marker 2, Player 2’s marker.', 1254, 720)}
    <h3>Determining the distance of each marker</h3>
    <p class="htp-key">Each round has a <b>closest</b> and a <b>furthest</b> spot a marker can go. There’s no need to measure: eyeball it and trust your judgment. K.O.G. is built this way on purpose, to respect your time and keep the game moving.</p>
    <details class="htp-more">
      <summary>For more accuracy on marker placement distances</summary>
      <p class="htp-dev">(A way to measure distances right in the app is in development.)</p>
      <p>For the sweats, or when you and ${them} can’t agree on a marker’s distance: <b>use your putter as a yardstick.</b> A standard putter is just under 3 ft, so two putters laid end to end from the hole, plus a few inches, make 6 ft.</p>
      ${htpPic('putter-measure', 'The King kneels and lays his putter on the green from the edge of the hole. A ruler beside it shows the putter is just under 3 feet.', ...HTP_WIDE)}
      ${htpPic('two-putters', 'The King and the Queen lay two putters end to end from the hole. Together they fall a few inches short of 6 feet.', ...HTP_WIDE)}
    </details>
    <details class="htp-more">
      <summary>Visual Example</summary>
      ${htpPic('markers-set', 'A practice green with several holes, each with a red flag. Around the chosen hole for the Medium round, ringed in red, the yellow tee sits about 9 feet away and the blue tee about 6 feet away, each with a set of balls beside it.', ...HTP_TALL)}
      ${fig.markers}
    </details>`;
  const ballsNeeded = duos
    ? `<b>Four balls per team*</b>: 3 ${INK.birdie('birdie balls')} and 1 ${INK.par()}. Note: the ${INK.par()} should be distinctly different from the ${INK.birdie('birdie balls')}.`
    : `<b>Three balls*</b>: 2 ${INK.birdie('birdie balls')} and 1 ${INK.par()}. Note: the ${INK.par()} should be distinctly different from the two ${INK.birdie('birdie balls')}.`;
  const need = `<ul class="htp-need">
      <li>${htpLink('<b><u>Two markers</u></b>', markers, 'htp-markers')}</li>
      <li><p>${ballsNeeded}</p>${htpLink('*click to see examples', `<p class="muted small">Three ways a set can look:</p>${parBallExamples(duos ? 3 : 2)}`, 'htp-small')}</li>
      <li><p>Your putter, and one more tee to flip.</p></li>
    </ul>
    <p>What each ball is worth:</p>
    <table class="stats rules-table">
      <thead><tr><th>Ball</th><th>1 putt</th><th>2 putts</th><th>3 putts</th></tr></thead>
      <tbody>
        <tr><th>${INK.birdie('Birdie ball')}</th><td>−1</td><td>E</td><td>+1</td></tr>
        <tr><th>${INK.par('Par ball')}</th><td>E</td><td>+1</td><td>+2</td></tr>
        <tr><th>${INK.eagle('Eagle ball')}</th><td>−2</td><td>−1</td><td>E</td></tr>
      </tbody>
    </table>
    <p class="muted small">No maximum and no pick-ups: every ball is holed out.</p>`;
  const setHow = duos
    ? `<p>At each marker your team putts <b>4 balls</b>: 3 ${INK.birdie('birdie balls')} and the ${INK.par()}, two per teammate, back to back. Then each of you holes out your own misses, closest first.</p>
      <table class="stats rules-table">
        <thead><tr><th></th><th>Birdie 1</th><th>Birdie 2</th><th>Birdie 3</th><th>Par</th></tr></thead>
        <tbody>
          <tr><th>Marker 1</th><td>A</td><td>A</td><td>B</td><td><b>B</b></td></tr>
          <tr><th>Marker 2</th><td>B</td><td>B</td><td>A</td><td><b>A</b></td></tr>
        </tbody>
      </table>
      <p>At Marker 1, teammate A putts Birdie balls 1 and 2, then B putts Birdie ball 3 and the ${INK.par()}. At Marker 2 it flips: B first, then A. It stays the same every round, so each teammate putts the ${INK.par()} 3 times. The app shows whose ball is whose.</p>
      <p><b>Everyone putts out their own misses.</b> You can’t putt your partner’s ball. Each player’s stats count only the balls they putted.</p>`
    : `<p>At each marker, putt both ${INK.birdie('birdie balls')} first, then the ${INK.par()}. Then hole out every ball that missed, closest first.</p>`;
  const order = {
    h2h: `<p>For the most part, putting order doesn’t matter until the Eagle round.</p>
      <p>The putting order is first decided by the tee flip: whoever it points at <b>putts first</b>, from their <b>opponent’s marker</b>. Then at the second marker, the <b>opponent putts first</b>.</p>
      <p>When you start Round 2, the <b>trailing player putts first</b>. If it’s tied, whoever the tee flip landed on to start the game putts first.</p>
      ${setHow}
      <p>While you putt, <b>the other player scores you</b>. When you finish your set, check it: does everything look correct? If yes, <b>submit</b>. If not, send your fix: they accept it, or you putt those balls again from the same marker.</p>`,
    '3p': `<p>For the most part, putting order doesn’t matter until the Eagle round.</p>
      <p>The putting order is first decided by the tee flips. Play goes <b>marker by marker</b>, and all three of you putt at both markers. Nobody leads off at their own marker: in Round 1, the 1st putter leads off at the 2nd putter’s marker (1st, 2nd, 3rd), then the 2nd putter leads off at the 3rd putter’s marker (2nd, 3rd, 1st).</p>
      <p>When you start Round 2, the <b>player in last putts first</b>. If it’s tied, whoever the tee flips put first to start the game goes first. The app shows who’s up.</p>
      ${setHow}
      <p>While you putt, <b>another player scores you</b>. When you finish your set, check it: does everything look correct? If yes, <b>submit</b>. If not, send your fix: they accept it, or you putt those balls again from the same marker.</p>`,
    duos: `<p>For the most part, putting order doesn’t matter until the Eagle round.</p>
      <p>The putting order is first decided by the tee flip: the team it points at <b>putts first</b>, from the <b>other team’s marker</b>. Then at the second marker, the <b>other team putts first</b>.</p>
      <p>When you start Round 2, the <b>trailing team putts first</b>. If it’s tied, the team the tee flip landed on to start the game putts first.</p>
      ${setHow}
      <p>While your team putts, <b>the other team scores you</b>. When your team finishes its set, check it: does everything look correct? If yes, <b>submit</b>. If not, send your fix: they accept it, or you putt those balls again from the same marker.</p>`,
  }[m];
  const balls = duos ? 'That’s 14 balls for each player, 28 per team.' : 'That’s 21 balls each.';
  const eagleSee = htpLink('Click here to see visual example', fig.eagle, 'htp-small');
  const eagle = {
    h2h: `<p>The last round, Round 4. The <b>player leading tosses a ball</b> onto the green. The <b>trailing player</b> picks between the two holes furthest from where it landed and <b>putts first</b>. The <b>leader putts last</b>, so they know exactly what they need.</p>
      <p>You each putt 3 ${INK.eagle('eagle balls')} from that spot. Each one is worth −2 if it drops, so the lead can change right at the end.</p>
      ${eagleSee}
      ${htpPic('eagle-toss', 'Eagle round: the Queen of Diamonds, the leader, tosses a ball onto the green while the King of Spades watches.', ...HTP_TALL)}
      ${htpPic('eagle-holes', 'The ball has landed. Dashed lines run from it to the two holes furthest away, each ringed in gold.', ...HTP_TALL)}
      ${htpPic('eagle-pick', 'From behind the ball: Option 1 and Option 2, the two furthest holes. Player 1 is trailing, so he picks the hole.', ...HTP_TALL)}`,
    '3p': `<p>The last round, Round 4. The <b>player leading tosses a ball</b> onto the green. The <b>player in last</b> picks between the two holes furthest from where it landed and <b>putts first</b>, then second place, and the <b>leader putts last</b>, so they know exactly what they need.</p>
      <p>Everyone putts 3 ${INK.eagle('eagle balls')} from that spot. Each one is worth −2 if it drops, so the lead can change right at the end.</p>
      ${eagleSee}
      ${htpPic('eagle-toss', 'Eagle round: the leader tosses a ball onto the green.', ...HTP_TALL)}
      ${htpPic('eagle-holes', 'The ball has landed. Dashed lines run from it to the two holes furthest away, each ringed in gold.', ...HTP_TALL)}
      ${htpPic('eagle-pick', 'From behind the ball: Option 1 and Option 2, the two furthest holes. The player in last picks the hole.', ...HTP_TALL)}`,
    duos: `<p>The last round, Round 4. <b>One of the players on the team that is currently leading tosses a ball</b> onto the green. <b>One of the players on the trailing team</b> picks between the two furthest holes from where it landed, and the trailing team <b>putts first</b>. The <b>leading team putts last</b>, so they know exactly what they need.</p>
      <p>Each team putts 4 ${INK.eagle('eagle balls')} from that spot, two per teammate, back to back. Each one is worth −2 if it drops, so the lead can change right at the end.</p>
      ${eagleSee}
      ${htpPic('eagle-toss-duos', 'Duos Eagle round: the Queen of Diamonds tosses a ball for the leading Red Team while the Black Team watches.', ...HTP_WIDE)}
      ${htpPic('eagle-holes', 'The ball has landed. Dashed lines run from it to the two holes furthest away, each ringed in gold.', ...HTP_TALL)}`,
  }[m];
  const who = duos ? 'team' : 'player';
  const countback = {
    h2h: `<p class="muted small">Both are at −4. Ryan had the better ${dn('L')} round, so Ryan leads: he tosses the ball and putts last, and Tommy picks the hole and putts first.</p>`,
    '3p': `<p class="muted small">Both are at −4. Ryan had the better ${dn('L')} round, so Ryan leads. Say a third player, Cole, is at −1: Cole putts first in the Eagle round, then Tommy, then Ryan.</p>`,
    duos: `<p class="muted small">Both teams are at −4. Ryan’s team had the better ${dn('L')} round, so they lead: one of them tosses the ball and they putt last, and Tommy’s team picks the hole and putts first.</p>`,
  }[m];
  const names = duos ? ['Tommy’s team', 'Ryan’s team'] : ['Tommy', 'Ryan'];
  const players = duos ? 'teams' : 'players';
  return `
    ${htpSec('3 · What you’ll need to play', need)}

    ${htpSec('4 · Start by flipping a tee', `${flip}
      <h3>Choosing which hole to play</h3>
      ${chooseHole}`)}

    ${htpSec('5 · Putting order', order)}

    ${htpSec('6 · Four rounds', `<p>Every game is <b>4 rounds</b>: Round 1 is all ${dn('S')}, Round 2 all ${dn('M')}, Round 3 all ${dn('L')}, then the 🦅 Eagle round. The putts get longer as the game goes on. ${balls}</p>
      ${fig.special}`)}

    ${htpSec('7 · 🦅 Eagle round', eagle)}

    ${htpSec('8 · How a winner is crowned K.O.G.', `<p>Lowest ${duos ? 'team ' : ''}total after the Eagle round wins the game.</p>
      ${htpLink('See example', exampleCard(m), 'htp-small')}
      <p><b>Match ended in a tie? Play Sudden Death:</b> Using the same marker location and chosen hole from the Eagle round, ${players} will essentially play “closest to the hole” to determine a winner. Sinking the putt outweighs any distance; otherwise closest to the hole wins. Still tied? Run it back until a winner is determined.</p>
      ${htpLink('Click here to see example', fig.tiebreak, 'htp-small')}`)}

    ${htpSec('Other rules', `<p class="muted">For the rare situations. You won’t need these most games.</p>

      <h3>Tied going into the Eagle round? Countback:</h3>
      <p>If the lead is tied after Round 3, countback decides who leads (who tosses the ball and putts last). Compare the last round, ${dn('L')}: the better score leads. Still level? Compare ${dn('M')}, then ${dn('S')}. Level in every round? Flip a tee. Countback never changes anyone’s score.</p>
      <table class="stats rules-table">
        <thead><tr><th></th><th>${dn('S')}</th><th>${dn('M')}</th><th>${dn('L')}</th><th>Total</th></tr></thead>
        <tbody>
          <tr><th>${names[0]}</th><td>−2</td><td>−1</td><td>−1</td><td>−4</td></tr>
          <tr><th>${names[1]}</th><td>−1</td><td>−1</td><td class="cb-hit">−2</td><td>−4</td></tr>
        </tbody>
      </table>
      ${countback}

      <h3>Ball in the way</h3>
      <p>If one of your putts stops short and blocks the line of your next putt, you may putt it out first, before your other balls. It counts as that ball’s next putt.</p>

      <h3>Moving to a different hole</h3>
      <p>Only the leading ${who} can move play, and only between rounds. If the lead is tied, everyone stays at the same hole.</p>

      <h3>The tee lands on a line</h3>
      <p>Flip it again.</p>`, 'rules-other')}`;
}

function viewRules() {
  return `${topbar('How to play')}
  <main class="page prose">${rulesContent()}</main>`;
}
/** How to play's page, also shown on top of the start of a game. */
function rulesContent() {
  const m = ui.htpMode;
  const modes = HTP_MODES.map(([k, name, sub]) => `<button class="htp-mode" data-action="htp-mode" data-mode="${k}" aria-pressed="${m === k}"><b>${name}</b><small>${sub}</small></button>`).join('');
  return `
    <section class="ip-hero" aria-labelledby="ip-title">
      ${IP_ART}
      <h2 class="ip-title" id="ip-title">Played in person</h2>
      <p class="ip-tag">Real greens. Real putts. Real competition.</p>
      <hr class="ip-rule">
      <p class="ip-text">King of the Greens is played on a real practice putting green using your own golf equipment. The app is your digital scorecard, not a virtual golf game.</p>
      <ul class="ip-points">
        <li>${IP_ICON.flag}<span>Real putting green</span></li>
        <li>${IP_ICON.people}<span>In-person opponents</span></li>
        <li>${IP_ICON.phone}<span>Digital scorecard</span></li>
      </ul>
    </section>
    <div class="ip-divider" aria-hidden="true"><span>♠ ♥ ♣ ♦</span></div>

    <h2>1 · Connect your phones</h2>
    <p>One of you starts the game and taps <b>Live</b>, then <b>Go live</b>. That phone shows a <b>QR code</b>, a <b>6-character game code</b> and a <b>Share invite</b> button.</p>
    <p>Everyone else <b>scans the QR code</b> with their phone’s camera. Or they tap <b>Join a game</b> on the home screen and type in the code, or open the invite link. Each phone then picks which player it is, and from there every score shows up on every phone in a couple of seconds.</p>
    <p class="muted small">Only one phone between you? That works too: one person can keep score for everyone.</p>

    <h2 id="htp-pick">2 · Pick your game</h2>
    <div class="htp-modes" role="group" aria-label="Pick your game">${modes}</div>
    ${m ? rulesFor(m) : '<p class="muted small htp-pick-hint">Tap one to see how it’s played.</p>'}`;
}

function nameSettings() {
  const n = myName() === NAME_EXAMPLE ? { first: '', last: '', nick: '', style: getPref('kog.name.style', '') || 'initial' } : myName();
  const field = (k, label, ph) => `<label class="field"><span>${label}</span><input data-name-field="${k}" value="${esc(n[k] || '')}" placeholder="${ph}" maxlength="24" autocomplete="off"></label>`;
  const opt = (v, label, eg) => `<button class="seg-opt" data-action="name-style" data-v="${v}" aria-pressed="${n.style === v}">${label}<small>${eg}</small></button>`;
  return `<div class="section-head"><h2>Your name on your player card</h2></div>
    <section class="card name-card">
      <div class="name-fields">${field('first', 'First name', 'Tommy')}${field('last', 'Last name', 'Papanier')}${field('nick', 'Nickname (optional)', 'TJ2Cozy')}</div>
      <div class="field"><span>Show it as</span><div class="seg-wide name-styles">${opt('initial', 'Name &amp; Initial', 'Tommy P.')}${opt('full', 'Full Name', 'Tommy Papanier')}${opt('nick', 'Nickname', 'TJ2Cozy (Tommy)')}</div></div>
      <p class="muted small">Your real name shows on your player card, so everyone on the green knows who they’re playing. Pick Nickname to show it big with your first name underneath.</p>
    </section>`;
}

function kingLookSettings() {
  const t = TN.currentTone();
  const opt = ([v]) => `<button class="seg-opt look-opt" data-action="king-tone" data-v="${v}" aria-pressed="${t === v}"><img src="${TN.art('assets/cards/king-spades.webp', v)}" alt="" draggable="false"><span>${TN.lookName(v)}</span></button>`;
  return `<div class="section-head"><h2>How your ${rulerWord()}s look</h2></div>
    <section class="card look-card">
      <div class="seg-wide look-opts" role="group" aria-label="How your ${rulerWord()}s look">${TN.looksFor().map(opt).join('')}</div>
      <p class="muted small">Pick a look for the ${rulerWord()}s on the cards, badges and banners. ${TN.currentRuler() === 'queen' ? 'Each look is a different woman; her outfit, pose and scene stay the same.' : 'Each look is a different man; his outfit, pose and scene stay the same.'} Changing your look starts the ${SWORN_DAYS} days for your own card over (you stay Sworn to your House). ${TN.lookReady(t) ? '' : `The ${TN.lookName(t)} art is still being made, so pictures that aren’t ready yet show ${rulerWord()} v1 for now.`}</p>
    </section>`;
}

function viewSettings() {
  return `${topbar('Settings')}
  <main class="page">
    ${nameSettings()}
    ${kingLookSettings()}
    <section class="card ruler-card">
      <span class="ruler-pic"><img src="${myCard()}" alt="" draggable="false">${sworn().sworn ? '<span class="sworn-seal" title="Sworn">✦</span>' : ''}</span>
      <div><b>${rulerWord()} · ${myHouse() ? `House of ${SUIT_NAME[myHouse()]}` : 'no House yet'}</b>
      <span class="muted small">Your Ruler is set when you join. Beta: you can start the setup over to try the other choice.</span>
      <button class="btn small-btn" data-action="nav" data-view="house">${myHouse() ? 'Your House' : 'Choose your House'}</button>
      <button class="btn small-btn" data-action="ob-restart">Start setup over (beta)</button></div>
    </section>
    <div class="section-head"><h2>Account</h2></div>
    <button class="btn wide" data-action="nav" data-view="account">${A.currentUser() ? (ui.profile ? `@${esc(ui.profile.gamertag)}` : 'Finish setting up your account') : 'Sign in'}</button>
    <div class="section-head"><h2>Sound</h2></div>
    <label class="switch-row">
      <input type="checkbox" id="sound" data-pref="sound" ${soundOn() ? 'checked' : ''}>
      <span><b>Eagle call</b><span class="muted small">Plays when someone drains an eagle putt. Turn off your phone’s silent switch to hear it.</span></span>
    </label>
    <button class="btn wide" data-action="test-sound">Play the eagle call</button>
    <label class="switch-row">
      <input type="checkbox" id="deal-sound" data-pref="dealSound" ${dealSoundOn() ? 'checked' : ''}>
      <span><b>Card sounds</b><span class="muted small">Each card dealt onto the felt when you open Cards Collected, and the flip when you turn a card over.</span></span>
    </label>

    <div class="section-head"><h2>Testing</h2></div>
    <label class="switch-row">
      <input type="checkbox" data-pref="cqTest" ${cqTestOn() ? 'checked' : ''}>
      <span><b>Conquest test mode</b><span class="muted small">Shows each conquest’s progress and lets you simulate matches to check they unlock. Test records stay apart from your real record.</span></span>
    </label>

    <section class="card soon">
      <div class="eyebrow">Coming next</div>
      <p class="small">Sign in with Google, Apple or your phone number, a profile picture that follows you, and friends from your contacts.</p>
    </section>
  </main>`;
}

/** Strokes between a player and the new KOG, in words. */
function gapText(diff) {
  const n = Math.abs(diff);
  const strokes = `${n} stroke${n === 1 ? '' : 's'}`;
  if (diff > 0) return `${strokes} behind the new KOG`;
  if (diff < 0) return `${strokes} ahead of the new KOG`;
  return 'tied with the new KOG';
}

function kogPopupHtml(pop) {
  const g = activeGame();
  if (!g || !g.stages[pop.stage]) return '';
  const t = R.totals(g, pop.stage);
  const newName = esc(playerName(g, pop.to));
  const oldName = esc(playerName(g, pop.from));
  const me = meUnit(g);
  const plural = R.isCoop(g); // a team: "are", "have"
  let title;
  let body;
  if (me && me === pop.from) {
    title = 'You have been dethroned!';
    body = `<p><b>${newName}</b> ${plural ? 'have' : 'has'} stolen your crown.</p><p>You are ${gapText(t[me] - t[pop.to])}.</p>`;
  } else if (me && me === pop.to) {
    title = 'You are the new KOG!';
    body = pop.from ? `<p>You took the crown from <b>${oldName}</b>.</p>` : '<p>You lead the game, so the crown is yours.</p>';
  } else if (me) {
    title = 'A Change to the current King!';
    body = `<p><b>${newName}</b> ${plural ? 'are' : 'is'} the current KOG.</p><p>You are currently ${gapText(t[me] - t[pop.to])}.</p>`;
  } else {
    // One shared phone: show where everyone stands against the new KOG.
    const rows = g.players
      .filter((p) => p.id !== pop.to)
      .map((p) => `<li><span>${esc(p.name)}${p.id === pop.from ? ' <em class="dethroned">dethroned</em>' : ''}</span><span>${gapText(t[p.id] - t[pop.to])}</span></li>`)
      .join('');
    title = 'A Change to the current King!';
    body = `<p><b>${newName}</b> ${plural ? 'are' : 'is'} the current KOG.</p><ul class="gap-list">${rows}</ul>`;
  }
  return `<div class="modal-backdrop" data-action="kog-close"></div>
  <div class="modal kog-pop" role="alertdialog" aria-modal="true" aria-labelledby="kog-title">
    <div class="kog-crown">${ICON.crown}</div>
    <h2 id="kog-title">${title}</h2>
    ${body}
    <button class="btn primary big" data-action="kog-close">OK</button>
  </div>`;
}

/** Strokes between a player and the KOG, in words. */
function kogGap(diff) {
  const n = Math.abs(diff);
  const strokes = `${n} stroke${n === 1 ? '' : 's'}`;
  if (diff > 0) return `${strokes} behind KOG`;
  if (diff < 0) return `${strokes} ahead of KOG`;
  return 'tied with KOG';
}

function orderPopupHtml(pop) {
  const g = activeGame();
  const st = g && g.stages[pop.stage];
  if (!st) return '';
  const def = R.stageDef(st);
  const t = R.totals(g, pop.stage - 1); // standings going into this round
  const gaps = pop.stage > 0;
  const me = meUnit(g);
  const coop = R.isCoop(g);
  if (R.perPlayer(g)) {
    const eagle = def.kind === 'eagle';
    const last = st.order.length - 1;
    // Three players with two markers: one line per marker (who leads off there), then who sets none.
    const twoOfThree = !eagle && g.checks && st.noMarker;
    const list = twoOfThree
      ? [0, 1].map((k) => {
        const [lead, owner] = R.markerOrder(g, pop.stage, k);
        return `<li><span class="pos">${ordinal(k + 1)}</span><span><b>${esc(playerName(g, lead))}${lead === me ? ' (you)' : ''}</b> leads off at marker ${k + 1} (${esc(playerName(g, owner))}’s)</span></li>`;
      }).join('') + `<li><span class="pos">–</span><span><b>${esc(playerName(g, st.noMarker))}${st.noMarker === me ? ' (you)' : ''}</b> sets no marker (${pop.stage === 0 ? 'putts first' : 'furthest behind'})</span></li>`
      : st.order
      .map((pid, i) => {
        const pos = ordinal(i + 1);
        const name = `${esc(playerName(g, pid))}${pid === me ? ' (you)' : ''}`;
        const note = eagle ? (i === last ? ' (the leader: tosses the ball)' : i === 0 ? ' and picks the hole' : '') : g.checks ? ` at marker ${i + 1} (${esc(playerName(g, R.markerOwner(g, pop.stage, i)))}’s)` : i === 0 ? ' at every marker' : '';
        if (g.checks && !eagle) return `<li><span class="pos">${pos}</span><span><b>${name}</b> ${coop ? 'lead' : 'leads'} off${note}</span></li>`;
        return `<li class="${eagle && i === last ? 'is-kog' : ''}"><span class="pos">${pos}</span><span>${eagle && i === last ? `<span class="gold">${ICON.crown}</span>` : ''}<b>${name}</b> ${coop ? 'putt' : 'putts'} ${pos}${note}</span></li>`;
      })
      .join('');
    const cb = st.countback;
    const why = eagle
      ? 'Furthest behind putts first and picks between the two holes furthest from the ball; the leader putts last.'
      : g.checks
        ? `The tee flip decided who leads off. Everyone putts each marker before moving on, and the lead passes on at every marker. ${coop ? 'The other team scores you' : 'The other player scores you'}; you check it and submit.`
        : `The tee flip decided it. ${esc(playerName(g, st.order[0]))} ${coop ? 'finish' : 'finishes'} a set at every marker before the next ${coop ? 'team' : 'player'} starts.`;
    return `<div class="modal-backdrop" data-action="order-close"></div>
    <div class="modal order-pop" role="dialog" aria-modal="true" aria-labelledby="order-title">
      <div class="eyebrow">${stageTitle(def, g)}${def.kind === 'special' ? ` · ${specialTitle(def)}` : ' · 🦅 Eagle round'}</div>
      <h2 id="order-title">For this round:</h2>
      <ol class="order-list">${list}</ol>
      <p class="muted small">${why}</p>
      ${cb ? `<div class="cb-box"><b>Why ${esc(playerName(g, cb.leader))} ${coop ? 'lead' : 'leads'}:</b> ${cb.tied.map((id) => esc(playerName(g, id))).join(' and ')} were tied at ${fs(cb.total)}. ${cb.flip ? 'They matched in every round, so a tee flip decided it.' : `Ties going into the Eagle round go to the better last round (countback): ${esc(playerName(g, cb.leader))} had the better ${R.DISTANCES[R.stagesFor(g)[cb.decidedBy].sets[0]].name} round.`} <button class="link" data-action="countback-open">What’s countback?</button></div>` : ''}
      <button class="btn primary big" data-action="order-close">Got it</button>
    </div>`;
  }
  const rows = st.order
    .map((pid, i) => {
      const pos = ordinal(i + 1);
      const name = `${esc(playerName(g, pid))}${pid === me ? ' (you)' : ''}`;
      if (pid === st.kingId) {
        return `<li class="is-kog"><span class="pos">${pos}</span><span><span class="gold">${ICON.crown}</span><b>${name} (KOG)</b> ${coop ? 'set the markers and putt' : 'is the marker placer and putts'} ${pos}</span></li>`;
      }
      return `<li><span class="pos">${pos}</span><span><b>${name}</b> ${coop ? 'putt' : 'putts'} ${pos}${gaps ? ` <span class="muted">(${kogGap(t[pid] - t[st.kingId])})</span>` : ''}</span></li>`;
    })
    .join('');
  const why = pop.stage === 0
    ? (g.toss && g.toss.ranking ? 'Furthest from the opening toss putts first.' : 'The tee flip decided who putts first.')
    : 'The leader (lowest total) putts first.';
  return `<div class="modal-backdrop" data-action="order-close"></div>
  <div class="modal order-pop" role="dialog" aria-modal="true" aria-labelledby="order-title">
    <div class="eyebrow">${stageTitle(def, g)}${def.kind === 'special' ? ` · ${specialTitle(def)}` : ''}</div>
    <h2 id="order-title">For this round:</h2>
    <ol class="order-list">${rows}</ol>
    <p class="muted small">${why}</p>
    <button class="btn primary big" data-action="order-close">Got it</button>
  </div>`;
}

// In-page dialog (browser confirm/prompt are blocked in some hosts and look out of place).
function dialogHtml(d) {
  return `<div class="modal-backdrop" data-action="dialog-cancel"></div>
  <div class="modal" role="dialog" aria-modal="true" aria-labelledby="dlg-title">
    <h2 id="dlg-title">${esc(d.title)}</h2>
    ${d.text ? `<p class="muted">${esc(d.text)}</p>` : ''}
    ${d.input != null ? `<input id="dlg-input" value="${esc(d.input)}" maxlength="20" autocomplete="off" enterkeyhint="done" aria-label="${esc(d.title)}">` : ''}
    <div class="modal-actions">
      <button class="btn" data-action="dialog-cancel">Cancel</button>
      <button class="btn ${d.danger ? 'danger-fill' : 'primary'}" data-action="dialog-ok">${esc(d.confirmLabel)}</button>
    </div>
  </div>`;
}
function ask(opts) {
  ui.dialog = opts;
  render();
  const input = document.getElementById('dlg-input');
  if (input) {
    input.focus();
    input.select();
  } else $app.querySelector('[data-action="dialog-ok"]').focus();
}

function render() {
  TN.setTone(getPref('kog.tone', 'white'));
  TN.setRuler(getPref('kog.ruler', 'king')); // King or Queen: picked when you first open the app
  startSworn();
  TN.setPicks(artPicks());
  if (!getPref('kog.onboarded', '') && ui.view === 'home') ui.view = 'onboard';
  const freshCards = collectFromFinished();
  // New conquests (after a game, a card turned up…): a toast the moment one is earned.
  if (getPref('kog.onboarded', '')) conquests();
  if (freshCards.length) setTimeout(() => toast(`New card${freshCards.length > 1 ? 's' : ''}: ${freshCards.map(cardLabel).join(', ')}`));
  applyBackground();
  const views = {
    home: viewHome, new: viewNew, game: viewGame, card: viewCard, round: viewRound, me: viewMe, players: viewPlayers, player: viewPlayer,
    history: viewHistory, rules: viewRules, pstat: viewPStat, precord: viewPRecord, rivals: viewRivals, rival: viewRival,
    passport: viewPassport, 'p-conquests': viewPConquests, 'p-cards': viewPCards, 'p-loyalty': viewPLoyalty, customize: viewCustomize, join: viewJoin, whoami: viewWhoami, share: viewShare, settings: viewSettings,
    'quick-setup': viewQuickSetup, quick: viewQuick, ranked: viewRanked, account: viewAccount, winballs: viewWinBalls,
    'ranked-modes': () => viewModes('ranked'), 'casual-modes': () => viewModes('casual'),
    'ranked-how': viewRankedHow, lfg: viewLfg, faq: viewFaq, challenges: viewChallenges, cards: viewCards, house: viewHouse, leaderboards: viewLeaderboards, onboard: viewOnboard,
  };
  // Keep a half-typed code if the screen redraws (e.g. a sync update).
  const codeInput = document.getElementById('join-code');
  if (codeInput) ui.join.code = codeInput.value;
  const sheet = document.querySelector('.htp-sheet-body');
  const sheetState = sheet ? { mode: ui.htpMode, top: sheet.scrollTop, open: [...sheet.querySelectorAll('details')].map((d) => d.open) } : null;
  $app.innerHTML =
    (views[ui.view] || viewHome)() +
    (ui.toast ? `<div class="toast" role="status">${esc(ui.toast)}</div>` : '') +
    // One window at a time: a change of KOG first, then the order for the next round.
    (ui.kogFlash
      ? `<div class="kog-flash" data-action="flash-close" role="img" aria-label="You are the new King of the Greens"><img src="${KOG_CARD}" alt=""><div class="kog-flash-text">New KOG!</div></div>`
      : ui.countback ? countbackHtml(activeGame()) : ui.kogPopup ? kogPopupHtml(ui.kogPopup) : ui.orderPopup ? orderPopupHtml(ui.orderPopup) : ui.ranksChart && !ui.playerOpen ? ranksChartHtml() : '') +
    (ui.dialog ? dialogHtml(ui.dialog) : '') +
    (ui.cardPick ? cardPickHtml() : '') +
    (ui.playerOpen ? LF.playerSheetHtml(ui.playerOpen) : '') +
    // Lists opened from a player card sit on top of it.
    (ui.playerOpen && ui.ranksChart ? ranksChartHtml() : '') +
    (ui.winBalls ? winBallsHtml() : '') +
    (ui.htpOverlay ? htpOverlayHtml() : '');
  if (ui.view === 'rules' || ui.view === 'game' || ui.htpOverlay) mountIllustrations($app);
  if (ui.view === 'rules' || ui.htpOverlay) mountHowtoPics($app);
  const sheet2 = document.querySelector('.htp-sheet-body');
  if (sheet2 && sheetState && sheetState.mode === ui.htpMode) {
    const ds = sheet2.querySelectorAll('details');
    if (ds.length === sheetState.open.length) ds.forEach((d, i) => { d.open = sheetState.open[i]; });
    sheet2.scrollTop = sheetState.top;
  }
  if (ui.view === 'leaderboards' && ui.lb) mountLeaderboards($app, ui.lb, render);
  homeWash();
}


// Home: the background picture shows bright at the top, then dims to the usual wash as you scroll down
// (so the menu stays easy to read). Every other screen keeps the usual wash.
function homeWash() {
  const t = Math.min(1, Math.max(0, window.scrollY / 420));
  document.documentElement.style.setProperty('--bg-wash', ui.view === 'home' ? `${Math.round(14 + t * 60)}%` : '');
}
window.addEventListener('scroll', homeWash, { passive: true });

// ---------- actions ----------
function addPlayer(name) {
  const existing = db.players.find((p) => p.name.toLowerCase() === name.toLowerCase());
  const p = existing || { id: uid(), name, createdAt: new Date().toISOString() };
  if (!existing) db.players.push(p);
  const max = ui.draft && ui.draft.mode === 'coop' ? R.COOP_PLAYERS : R.MAX_PLAYERS;
  if (ui.view === 'new' && !ui.draft.selected.includes(p.id) && ui.draft.selected.length < max) ui.draft.selected.push(p.id);
  if (ui.view === 'quick-setup' && !ui.qdraft.pids.includes(p.id) && ui.qdraft.pids.length < Q.MAX_PLAYERS) ui.qdraft.pids.push(p.id);
  return p;
}

function currentStage() {
  const g = activeGame();
  const idx = R.currentStageIdx(g);
  const st = g.stages[idx];
  // Always resolve whose sets are on screen, so a cleared selection can't block taps.
  return { g, idx, st, def: R.stageDef(st), pid: pickActive(g, idx) };
}

function startGame(playerIds, course = '', pairs = null, format = 'onemarker') {
  const find = (id) => db.players.find((p) => p.id === id);
  if (!R.FORMATS[format] || R.FORMATS[format].old || R.FORMATS[format].soon) format = 'onemarker'; // rematches of older games play the main game
  const g = pairs
    ? R.createGame({ id: uid(), teams: pairs.map((team) => team.map(find)), course, format })
    : R.createGame({ id: uid(), players: playerIds.map(find), course, format });
  db.games.push(g);
  db.activeGameId = g.id;
  ui.toss = [];
  ui.activePid = null;
}

/** Start a game; if it should be live, upload it and show the join code. */
async function launch(playerIds, course, live, pairs = null, format = 'onemarker') {
  startGame(playerIds, course, pairs, format);
  save(db);
  if (live && SYNC && playerIds.length > 1 && (await goLive())) go('share');
  else go('game');
}

/** Runs `then` once any unfinished game has been closed on this phone (asking first). */
function afterAbandoningActive(then) {
  const g = activeGame();
  if (!g || g.status === 'done') return then();
  ask({
    title: g.sync ? 'Leave the live game on this phone?' : 'Abandon the game in progress?',
    text: g.sync ? `It carries on for everyone else. You can rejoin with code ${g.sync.code}.` : 'Its scores will be lost.',
    confirmLabel: g.sync ? 'Leave game' : 'Abandon game',
    danger: true,
    onConfirm: () => {
      db.games = db.games.filter((x) => x.id !== g.id);
      db.activeGameId = null;
      then();
    },
  });
}

async function copyText(text, done) {
  try {
    await navigator.clipboard.writeText(text);
    toast(done);
  } catch {
    toast(`Code: ${activeGame()?.sync?.code || ''}`);
  }
}

const actions = {
  'dialog-cancel': () => {
    ui.dialog = null;
    render();
  },
  'dialog-ok': () => {
    const d = ui.dialog;
    const input = document.getElementById('dlg-input');
    ui.dialog = null;
    d.onConfirm(input ? input.value : undefined);
    render();
  },
  nav: (d) => {
    if (d.view === 'lfg' && ui.lfg) ui.lfg.pick = null; // opening the board always starts at the list
    if (d.view === 'cards') startDeal(); // deal the four cards onto the table each time Cards Collected opens
    if (d.view === 'card') ui.cardTipDone = true; // found the scorecard: the Round 1 tip has done its job
    go(d.view, { pid: d.pid, game: d.game, back: d.back, v: d.v });
    if (d.confetti === 'kings') kingRain();
  },
  // Profile
  'pf-season': (d) => { ui.pfSeason = d.v; render(); },
  'pf-mode': (d) => { ui.pfMode = d.v; render(); },
  'pf-board': (d) => {
    ui.lb = { tab: ['kingdoms', 'realms', 'empires'].includes(d.v) ? d.v : 'players', world: d.v === 'empires', empire: 'US', realm: null, kingdom: null };
    go('leaderboards');
  },
  equip: (d) => {
    if (!['badge', 'banner'].includes(d.k)) return;
    let e = {};
    try { e = JSON.parse(getPref('kog.equip', '{}')) || {}; } catch { /* start over */ }
    const ok = !d.v || (CH.ART.has(d.v) && earnedIds().has(d.v)); // only what you've earned
    if (!ok) return;
    e[d.k] = d.v || '';
    setPref('kog.equip', JSON.stringify(e));
    render();
  },
  'showcase-toggle': (d) => {
    if (!earnedIds().has(d.v)) return;
    const cur = showcase().map((c) => c.id);
    const next = cur.includes(d.v) ? cur.filter((id) => id !== d.v) : cur.length < 3 ? [...cur, d.v] : cur;
    if (next.length === cur.length && !cur.includes(d.v)) return toast('Your showcase holds 3. Tap one to take it off first.');
    setPref('kog.showcase', JSON.stringify(next));
    render();
  },
  'new-game': (d) => {
    ui.draft = { course: '', selected: [], live: true, mode: d.mode === 'coop' ? 'coop' : 'group', pair: 0, format: 'onemarker', ranked: d.ranked === '1' }; // K.O.G. Remix comes later, under Alternate games
    go('new');
  },
  'open-join': () => {
    ui.join = { code: '', error: '', busy: false };
    go('join');
  },
  'switch-pairs': () => {
    ui.draft.pair = ((ui.draft.pair || 0) + 1) % PAIRINGS.length;
    render();
  },
  'switch-coop': () => {
    ui.draft.mode = 'coop';
    render();
  },
  'toggle-player': (d) => {
    const s = ui.draft.selected;
    const max = ui.draft.mode === 'coop' ? R.COOP_PLAYERS : R.MAX_PLAYERS;
    const i = s.indexOf(d.pid);
    if (i >= 0) s.splice(i, 1);
    else if (s.length < max) s.push(d.pid);
    render();
  },
  'start-game': () => afterAbandoningActive(() => launch(ui.draft.selected, ui.draft.course.trim(), ui.draft.live, ui.draft.mode === 'coop' ? coopPairs(ui.draft) : null, ui.draft.format)),
  'go-live': async () => {
    if (await goLive()) render();
  },
  'set-me': (d) => {
    const g = activeGame();
    g.sync.me = d.pid || null;
    ui.activePid = null;
    save(db);
    go('game');
    shareMyCard();
  },
  'set-me-here': (d) => {
    const g = activeGame();
    g.sync.me = d.pid || null;
    ui.activePid = null;
    commit();
    shareMyCard();
  },
  'share-invite': () => {
    const { code } = activeGame().sync;
    const url = inviteLink(code);
    if (navigator.share) {
      navigator.share({ title: 'King of the Greens', text: `Join my KOG game. Code: ${code}`, url }).catch(() => {});
    } else copyText(url, 'Invite link copied');
  },
  'copy-code': () => copyText(activeGame().sync.code, 'Code copied'),
  'toss-pick': (d) => {
    if (!ui.toss.includes(d.pid) && ui.toss.length < 2) ui.toss.push(d.pid); // the KOG, then (three players) who putts first
    render();
  },
  'entry-close': () => {
    ui.entry = null;
    render();
    window.scrollTo(0, 0);
  },
  'open-round': (d) => {
    const g = db.games.find((x) => x.id === d.game);
    if (g) openRound(g, Number(d.i), ui.view === 'card' ? ui.params.back : 'game');
  },
  'req-start': (d) => {
    const g = db.games.find((x) => x.id === d.game);
    if (!g) return;
    const stage = d.stage === undefined ? null : Number(d.stage);
    if (g.sync && g.sync.me) return sendRequest(g, d.kind, stage, g.sync.me);
    ui.reqAsk = { game: g.id, kind: d.kind, stage };
    render();
  },
  'req-by': (d) => {
    const a = ui.reqAsk;
    ui.reqAsk = null;
    const g = a && db.games.find((x) => x.id === a.game);
    if (g) sendRequest(g, a.kind, a.stage, d.pid);
  },
  'req-cancel': () => {
    ui.reqAsk = null;
    render();
  },
  'req-vote': (d) => {
    const g = db.games.find((x) => x.id === d.game);
    if (!g) return;
    const req = (g.requests || []).find((r) => r.id === d.id);
    gameOp(g, { type: 'vote', id: d.id, who: d.who, yes: d.yes === '1' });
    if (req && req.status === 'approved') toast(req.kind === 'end' ? 'Match ended.' : 'Approved: the round is open to fix.');
    else if (req && req.status === 'denied') toast('Request denied.');
  },
  'fix-set': (d) => {
    const g = db.games.find((x) => x.id === d.game);
    const st = g && g.stages[Number(d.i)];
    if (!st) return;
    const e = st.entries[d.pid][Number(d.k)];
    const now = R.setScore(e, R.ballTypes(R.stageDef(st), e.balls.length)) ?? 0;
    gameOp(g, { type: 'fix', stage: Number(d.i), pid: d.pid, k: Number(d.k), score: now + Number(d.d) });
  },
  relock: (d) => {
    const g = db.games.find((x) => x.id === d.game);
    if (!g) return;
    gameOp(g, { type: 'relock', stage: Number(d.i) });
    toast('Round locked with the new scores.');
  },
  'irl-x': () => {
    ui.irlAsk = !ui.irlAsk;
    render();
  },
  'irl-keep': () => {
    ui.irlAsk = false;
    render();
  },
  // Hide the in-person box: it folds away and everything under it slides up.
  // "Don't show this again" hides it for good; otherwise it's back the next time the app opens.
  'irl-hide': () => {
    if (document.getElementById('irl-never')?.checked) setPref('kog.irl', 'off');
    const done = () => {
      ui.irlHidden = true;
      ui.irlAsk = false;
      render();
    };
    const box = document.querySelector('.irl-card');
    if (!box || matchMedia('(prefers-reduced-motion: reduce)').matches) return done();
    box.querySelector('.irl-coach')?.remove();
    box.style.height = `${box.offsetHeight}px`;
    void box.offsetHeight;
    box.classList.add('irl-closing');
    setTimeout(done, 420);
  },
  'cp-open': (d) => {
    const pl = db.players.find((x) => x.id === d.pid);
    if (!pl) return;
    const c = pl.card || {};
    ui.cardPick = { pid: pl.id, ruler: c.ruler || 'king', house: c.house || 'spades', look: c.look || 'white' };
    render();
  },
  'cp-ruler': (d) => {
    ui.cardPick.ruler = d.v;
    if (!TN.looksFor(d.v).some(([v]) => v === ui.cardPick.look)) ui.cardPick.look = 'white';
    render();
  },
  'cp-house': (d) => {
    ui.cardPick.house = d.v;
    render();
  },
  'cp-look': (d) => {
    ui.cardPick.look = d.v;
    render();
  },
  'cp-save': () => {
    const c = ui.cardPick;
    const pl = db.players.find((x) => x.id === c.pid);
    if (pl) {
      // A changed card starts its 7 days again; the first card you set for someone counts from before.
      const was = pl.card || pl.cardWas;
      const same = was && was.ruler === c.ruler && was.house === c.house && (was.look || 'white') === c.look;
      pl.card = { ruler: c.ruler, house: c.house, look: c.look, since: same ? Number(was.since) || 0 : was ? Date.now() : 0 };
      delete pl.cardWas;
    }
    ui.cardPick = null;
    save(db);
    render();
  },
  'cp-clear': () => {
    const pl = db.players.find((x) => x.id === ui.cardPick.pid);
    if (pl) { if (pl.card) pl.cardWas = pl.card; delete pl.card; } // remembered, so setting it again isn't a fresh start
    ui.cardPick = null;
    save(db);
    render();
  },
  'cp-cancel': () => {
    ui.cardPick = null;
    render();
  },
  // A face-down card flips over to show who it is, in black and white and locked. Tap again to turn it back.
  'cc-peek': (d, el) => {
    ui.ccPeek = ui.ccPeek || new Set();
    const on = !ui.ccPeek.has(d.id);
    if (on) ui.ccPeek.add(d.id);
    else ui.ccPeek.delete(d.id);
    el.classList.toggle('peek', on);
    el.setAttribute('aria-pressed', String(on));
    if (dealSoundOn()) playFlip();
  },
  'cc-open': (d) => {
    ui.ccOpen = d.id;
    ui.chIntroDone = true;
    render();
  },
  'cc-close': () => {
    ui.ccOpen = null;
    render();
  },
  'card-tip-ok': () => {
    if (document.getElementById('card-tip-never')?.checked) setPref('kog.tip.card', 'off');
    ui.cardTipDone = true;
    render();
  },
  'toss-reset': () => {
    ui.toss = [];
    render();
  },
  'toss-confirm': () => {
    ui.activePid = null;
    const g = activeGame();
    if (g && R.perPlayer(g)) dispatch({ type: 'roundflip', stage: g.stages.length, first: ui.toss[0], second: ui.toss[1] || null });
    else dispatch({ type: 'flip', king: ui.toss[0], first: ui.toss[1] || null });
    ui.toss = [];
    window.scrollTo(0, 0);
  },
  'flip-back': () => {
    const g = activeGame();
    ui.toss = [];
    if (g) dispatch({ type: 'unflip', stage: g.stages.length - 1 });
    window.scrollTo(0, 0);
  },
  'countback-open': () => {
    ui.orderPopup = null;
    ui.countback = true;
    render();
  },
  'countback-close': () => {
    ui.countback = false;
    render();
  },

  'select-player': (d) => {
    ui.activePid = d.pid;
    render();
    window.scrollTo(0, 0);
  },
  ball: (d) => {
    const { g, idx, st, pid } = currentStage();
    const k = Number(d.k);
    const j = Number(d.j);
    const draft = draftFor(g, idx, pid, k);
    let p = (draft || st.entries[pid][k]).balls[j];
    if (d.v === 'in') p = p === 1 ? null : 1;
    else if (d.v === 'miss') p = p >= 2 ? null : 2;
    else if (d.v === 'inc') p = Math.max(2, (p || 1) + 1);
    else if (d.v === 'dec') p = Math.max(2, (p || 2) - 1);
    if (draft) {
      draft.mode = 'balls';
      draft.balls[j] = p;
      return render();
    }
    dispatch({ type: 'ball', stage: idx, pid, k, j, putts: p, by: g.sync?.me || null });
  },
  'toggle-mode': (d) => {
    const { g, idx, st, def, pid } = currentStage();
    const k = Number(d.k);
    const draft = draftFor(g, idx, pid, k);
    const e = draft || st.entries[pid][k];
    if (draft) {
      if (e.mode !== 'quick') e.score = R.setScore(e, R.ballTypes(def, e.balls.length));
      e.mode = e.mode === 'quick' ? 'balls' : 'quick';
      return render();
    }
    dispatch({ type: 'mode', stage: idx, pid, k, mode: e.mode === 'quick' ? 'balls' : 'quick', by: g.sync?.me || null });
  },
  quick: (d) => {
    const { g, idx, st, pid } = currentStage();
    const k = Number(d.k);
    const v = Number(d.v);
    const draft = draftFor(g, idx, pid, k);
    const e = draft || st.entries[pid][k];
    if (draft) {
      draft.mode = 'quick';
      draft.score = e.score === v ? null : v;
      return render();
    }
    dispatch({ type: 'quick', stage: idx, pid, k, score: e.score === v ? null : v, by: g.sync?.me || null });
  },
  'quick-more': (d) => {
    const { g, idx, st, def, pid } = currentStage();
    const k = Number(d.k);
    const draft = draftFor(g, idx, pid, k);
    const e = draft || st.entries[pid][k];
    const score = Math.max(e.score ?? -Infinity, R.minSetScore(def, e.balls.length) + 7) + 1;
    if (draft) {
      draft.mode = 'quick';
      draft.score = score;
      return render();
    }
    dispatch({ type: 'quick', stage: idx, pid, k, score, by: g.sync?.me || null });
  },
  // Checked games (marker by marker): pick a set, submit it, send a fix, answer a fix.
  'select-turn': (d) => {
    ui.turnSel = d.follow ? null : { pid: d.pid, k: Number(d.k) };
    ui.fix = null;
    render();
    if (d.follow) window.scrollTo(0, 0);
  },
  'submit-set': () => {
    const { idx, pid } = currentStage();
    dispatch({ type: 'submit', stage: idx, pid, k: ui.turnK });
    ui.turnSel = null;
    toast('Submitted');
  },
  unsubmit: () => {
    const { idx, pid } = currentStage();
    dispatch({ type: 'unsubmit', stage: idx, pid, k: ui.turnK });
  },
  'self-score': () => {
    const { g, idx, pid } = currentStage();
    ui.selfScore = fixKey(g, idx, pid, ui.turnK);
    render();
  },
  'fix-start': () => {
    const { g, idx, st, pid } = currentStage();
    ui.fix = { key: fixKey(g, idx, pid, ui.turnK), e: clone(st.entries[pid][ui.turnK]) };
    render();
  },
  'fix-cancel': () => {
    ui.fix = null;
    render();
  },
  'fix-send': () => {
    const { g, idx, pid } = currentStage();
    const draft = draftFor(g, idx, pid, ui.turnK);
    if (!draft) return;
    ui.fix = null;
    dispatch({ type: 'dispute', stage: idx, pid, k: ui.turnK, by: g.sync?.me || null, fix: { mode: draft.mode, balls: draft.balls, score: draft.score } });
  },
  'fix-answer': (d) => {
    const { idx, pid } = currentStage();
    dispatch({ type: 'resolve', stage: idx, pid, k: ui.turnK, accept: d.v === 'yes' });
  },
  'finish-stage': () => {
    dispatch({ type: 'finish', stage: currentStage().idx });
    window.scrollTo(0, 0);
  },
  'next-stage': () => {
    ui.activePid = null;
    ui.toss = [];
    dispatch({ type: 'next', stage: currentStage().idx });
    window.scrollTo(0, 0);
  },
  reopen: () => {
    ui.activePid = null;
    dispatch({ type: 'reopen', stage: currentStage().idx });
    window.scrollTo(0, 0);
  },
  'puttoff-win': (d) => dispatch({ type: 'puttoff', pid: d.pid }),
  // Tie-breaker: the closest putter wins (for their team in co-op).
  'tiebreak-win': (d) => {
    const g = activeGame();
    dispatch({ type: 'puttoff', pid: R.unitOf(g, d.pid) });
    window.scrollTo(0, 0);
  },
  'tiebreak-retoss': () => {
    dispatch({ type: 'retoss' });
    toast(R.perPlayer(activeGame()) ? `Go ${activeGame().tieTosses}: everyone tied putts one more ball.` : `Toss ${activeGame().tieTosses}: toss again and everyone putts.`);
  },
  'quick-new': () => {
    const last = db.quick[db.quick.length - 1];
    const known = (id) => db.players.some((x) => x.id === id);
    ui.qdraft = { pids: last ? last.players.map((x) => x.id).filter(known) : [], dists: last ? [...last.dists] : ['S', 'M', 'L'] };
    go('quick-setup');
  },
  'quick-dist': (d) => {
    const ds = ui.qdraft.dists;
    ui.qdraft.dists = ds.includes(d.d) ? ds.filter((x) => x !== d.d) : ['S', 'M', 'L'].filter((x) => ds.includes(x) || x === d.d);
    render();
  },
  'quick-player': (d) => {
    const ps = ui.qdraft.pids;
    const i = ps.indexOf(d.pid);
    if (i >= 0) ps.splice(i, 1);
    else if (ps.length < Q.MAX_PLAYERS) ps.push(d.pid);
    render();
  },
  'quick-start': () => {
    const old = activeQuick();
    if (old && old.status !== 'done') db.quick = db.quick.filter((x) => x.id !== old.id); // one session at a time
    const players = ui.qdraft.pids.map((id) => db.players.find((x) => x.id === id));
    const q = Q.createQuick({ id: uid(), players, dists: ui.qdraft.dists });
    db.quick.push(q);
    db.activeQuickId = q.id;
    ui.qstep = 0;
    ui.qtee = null;
    ui.qtoss = [];
    save(db);
    go('quick');
  },
  'qtoss-pick': (d) => {
    if (!ui.qtoss.includes(d.pid)) ui.qtoss.push(d.pid);
    // Once one player is left, they go last: no flip needed.
    const left = activeQuick().players.filter((p) => !ui.qtoss.includes(p.id));
    if (left.length === 1) ui.qtoss.push(left[0].id);
    render();
  },
  'qtoss-reset': () => {
    ui.qtoss = [];
    render();
  },
  'qtoss-confirm': () => {
    Q.applyQuickToss(activeQuick(), ui.qtoss);
    commit();
  },
  qball: (d) => {
    const q = activeQuick();
    const t = Number(d.t);
    const j = Number(d.j);
    let p = q.tees[d.p][d.d][t][j];
    if (d.v === 'in') p = p === 1 ? null : 1;
    else if (d.v === 'miss') p = p >= 2 ? null : 2;
    else if (d.v === 'inc') p = Math.max(2, (p || 1) + 1);
    else if (d.v === 'dec') p = Math.max(2, (p || 2) - 1);
    q.tees[d.p][d.d][t][j] = p;
    ui.qtee = t; // stay on this tee while scoring it
    commit();
  },
  'quick-tab': (d) => {
    ui.qstep = Number(d.i);
    ui.qtee = null;
    render();
    window.scrollTo(0, 0);
  },
  'quick-tee': (d) => {
    ui.qtee = Number(d.t);
    render();
    window.scrollTo(0, 0);
  },
  'quick-finish': () => {
    Q.finishQuick(activeQuick());
    commit();
    window.scrollTo(0, 0);
  },
  'qtb-win': (d) => {
    Q.setQuickWinner(activeQuick(), d.pid);
    commit();
    window.scrollTo(0, 0);
  },
  'qtb-retoss': () => {
    const q = activeQuick();
    Q.retossQuick(q);
    commit();
    toast(`Toss ${q.tieTosses}: toss again and everyone putts.`);
  },
  'quick-again': () => {
    const q = activeQuick();
    ui.qdraft = { pids: q.players.map((x) => x.id).filter((id) => db.players.some((x) => x.id === id)), dists: [...q.dists] };
    actions['quick-start']();
  },
  'quick-close': () => {
    db.activeQuickId = null;
    save(db);
    go('home');
  },
  'quick-delete': () =>
    ask({
      title: 'Delete this Compass Putt session?',
      text: 'Its putts won’t count toward stats.',
      confirmLabel: 'Delete',
      danger: true,
      onConfirm: () => {
        db.quick = db.quick.filter((x) => x.id !== db.activeQuickId);
        db.activeQuickId = null;
        save(db);
        go('home');
      },
    }),
  'acct-provider': (d) => A.signInWithProvider(d.v),
  'acct-step': (d) => {
    ui.acct.step = d.v;
    ui.acct.error = '';
    render();
  },
  'acct-signout': async () => {
    await A.signOut();
    ui.profile = null;
    ui.acct = { step: 'choose', phone: '', email: '', tag: '', tagState: '', busy: false, error: '', note: '' };
    go('home');
  },
  'rkd-play': (d) => {
    ui.rkd.result = d.v;
    render();
  },
  'rk-play': (d) => {
    ui.rk.result = d.v;
    render();
  },
  'close-game': () => {
    db.activeGameId = null;
    save(db);
    go('home');
  },
  'delete-active': () => {
    const g = activeGame();
    if (!g) return;
    ask({
      title: g.sync ? 'Leave this live game?' : 'Delete this game?',
      text: g.sync ? `It carries on for everyone else. You can rejoin with code ${g.sync.code}.` : 'Its scores will be lost. This can’t be undone.',
      confirmLabel: g.sync ? 'Leave game' : 'Delete game',
      danger: true,
      onConfirm: () => {
        db.games = db.games.filter((x) => x.id !== g.id);
        db.activeGameId = null;
        save(db);
        go('home');
      },
    });
  },
  'test-sound': () => playHawk(),
  'flash-close': () => {
    clearTimeout(flashTimer);
    ui.kogFlash = false;
    render();
  },
  'kog-close': () => {
    ui.kogPopup = null;
    render();
  },
  'order-close': () => {
    ui.orderPopup = null;
    render();
  },
  'lb-tab': (d) => {
    ui.lb.tab = d.v;
    render();
  },
  'lb-map': (d) => {
    lbMapTap(ui.lb, d.v);
    render();
  },
  // Filter by Friends: on top of whichever Kingdom, Realm, Empire or World is picked, on the Players board.
  'lb-friends': () => {
    ui.lb.friends = !ui.lb.friends;
    if (ui.lb.friends) ui.lb.tab = 'players';
    render();
  },
  'king-tone': (d) => {
    if (!ui.ccPrevTone) ui.ccPrevTone = TN.currentTone(); // the deck on the table, swept away when this closes
    setMyCard(getPref('kog.ruler', 'king'), d.v, myHouse());
    ui.chIntroDone = true;
    render();
  },
  'art-pick': (d) => {
    const picks = artPicks();
    picks[d.id] = d.v;
    setPref('kog.artPick', JSON.stringify(picks));
    ui.chIntroDone = true;
    render();
  },
  // How to play: show the rules for the game picked, and keep its buttons in view.
  // Conquest test mode
  'cq-sim': (d) => {
    const t = cqTestData();
    for (let i = 0; i < Number(d.n || 1); i++) t.matches.push(CQ.randomMatch());
    saveCqTest(t);
    ui.chIntroDone = true;
    render();
  },
  'cq-earn': (d) => {
    const t = cqTestData();
    const ex = CQ.EXAMPLES[d.v]();
    t.matches.push(...(ex.matches || []));
    const p = ex.profile || {};
    t.profile = {
      ...t.profile, ...p,
      loyal: [...new Set([...(t.profile.loyal || []), ...(p.loyal || [])])],
      compass: [...new Set([...(t.profile.compass || []), ...(p.compass || [])])],
      cardsUp: Math.max(t.profile.cardsUp || 0, p.cardsUp || 0),
    };
    saveCqTest(t);
    ui.chIntroDone = true;
    render();
  },
  'cq-short': (d) => {
    const extra = CQ.oneShort(d.v, conquests().progress);
    if (!extra) return;
    const t = cqTestData();
    t.matches.push(...extra);
    saveCqTest(t);
    ui.chIntroDone = true;
    render();
  },
  'cq-plus': (d) => {
    const t = cqTestData();
    t.matches.push(...(CQ.oneMore(d.v) || []));
    saveCqTest(t);
    ui.chIntroDone = true;
    render();
  },
  'cq-clear': () => {
    saveCqTest({ matches: [], profile: {} });
    setPref('kog.earnedTest', '[]');
    ui.chIntroDone = true;
    toast('Test data cleared');
  },
  'htp-overlay': () => {
    const g = activeGame();
    if (g && !ui.htpMode) ui.htpMode = R.isCoop(g) ? 'duos' : g.players.length > 2 ? '3p' : 'h2h';
    ui.htpOverlay = true;
    render();
  },
  'htp-overlay-close': () => {
    ui.htpOverlay = false;
    render();
  },
  'htp-mode': (d) => {
    ui.htpMode = d.mode;
    render();
    document.getElementById('htp-pick')?.scrollIntoView({ block: 'start' });
  },
  // Home: tapping Cards Collected zooms the table picture into its felt as the words fade, then opens the menu.
  'cards-open': (d, el) => {
    const go2 = () => actions.nav({ view: 'cards' });
    if (!el || el.classList.contains('zooming') || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return go2();
    el.classList.add('zooming');
    // The table picture lifts out of its box and grows to fill the whole screen while it zooms into the felt;
    // the menu then opens underneath and the picture fades into it.
    const r = el.getBoundingClientRect();
    const vw = document.documentElement.clientWidth, vh = window.innerHeight;
    const zoom = document.createElement('div');
    zoom.className = 'felt-zoom';
    const img = document.createElement('div');
    img.className = 'felt-zoom-img';
    Object.assign(img.style, { width: `${r.width}px`, height: `${r.height}px` });
    zoom.append(img);
    Object.assign(zoom.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    document.body.append(zoom);
    zoom.getBoundingClientRect(); // start from the box
    Object.assign(zoom.style, { left: '0px', top: '0px', width: `${vw}px`, height: `${vh}px`, borderRadius: '0px' });
    img.style.transform = `translate(-50%, -50%) scale(${(Math.max(vw / r.width, vh / r.height) * 2.4).toFixed(2)})`;
    setTimeout(() => {
      go2();
      zoom.classList.add('out');
      setTimeout(() => zoom.remove(), 450);
    }, 1000);
  },
  'card-open': (d) => {
    ui.cardOpen = d.v;
    ui.chIntroDone = true;
    render();
  },
  ob: (d, el) => {
    if (el && el.dataset.verify) {
      setPref('kog.verify', el.dataset.verify);
      if (el.dataset.verify === 'now' && !ui.ob.verifyNote) {
        ui.ob.verifyNote = true; // beta: show the note once, then carry on
        render();
        return;
      }
    }
    ui.ob.step = d.v;
    render();
    window.scrollTo(0, 0);
  },
  'ob-join': (d, formEl) => {
    const typed = ui.ob.form || {};
    const el = formEl && formEl.elements ? formEl : document.querySelector('form.ob-join');
    const fromForm = (k) => (el && el.elements && el.elements[k] ? el.elements[k].value : '');
    const fromBoxes = (k) => [...document.querySelectorAll(`[data-ob-field="${k}"]`)].map((i) => i.value).find((x) => x && x.trim()) || '';
    const val = (k) => String(fromForm(k) || fromBoxes(k) || typed[k] || '').trim();
    if (!val('first') && !ui.ob.err) {
      ui.ob.err = true; // a second tap carries on, so nobody gets stuck here
      document.querySelector('.ob-err')?.removeAttribute('hidden');
      return;
    }
    for (const k of ['first', 'last', 'nick']) setPref(`kog.name.${k}`, val(k));
    if (!getPref('kog.name.style', '')) setPref('kog.name.style', val('nick') ? 'nick' : 'initial');
    ui.ob.err = false;
    ui.ob.step = 'verify';
    render();
    window.scrollTo(0, 0);
  },
  'ob-ruler': (d) => {
    ui.ob.ruler = d.v;
    ui.ob.step = 'deck';
    render();
  },
  'ob-deck': (d) => {
    ui.ob.deck = d.v;
    ui.ob.suit = d.suit || 'hearts';
    ui.ob.suits = true;
    render();
  },
  'ob-suit': (d) => {
    ui.ob.suit = d.v;
    const sheet = document.querySelector('.ob-suits');
    if (sheet) sheet.innerHTML = obSuitsSheet(ui.ob.ruler || 'king', ui.ob); // swap in place, no re-opening the panel
    else render();
  },
  'ob-suits': (d) => {
    ui.ob.suits = false;
    if (d.v === 'go') ui.ob.confirm = true;
    render();
  },
  'ob-confirm': (d) => {
    ui.ob.confirm = false;
    if (d.v === 'yes') return actions['ob-done']();
    ui.ob.suits = true; // Go back: to the suits of that deck
    render();
  },
  'ob-done': () => {
    setMyCard(ui.ob.ruler, ui.ob.deck, myHouse()); // a beta restart keeps the House you had
    setPref('kog.onboarded', '1');
    ui.ob = null;
    ui.view = 'home';
    render();
    window.scrollTo(0, 0);
    showIntro();
  },
  'house-pick': (d) => {
    if (d.v === myHouse()) return;
    ui.housePick = d.v;
    render();
  },
  'house-confirm': (d) => {
    const suit = ui.housePick;
    ui.housePick = null;
    if (d.v === 'yes' && suit) {
      setMyCard(TN.currentRuler() === 'queen' ? 'queen' : 'king', TN.currentTone(), suit);
      swornShownAt = 0; // roll the ball out again for the new House
      window.scrollTo(0, 0);
    }
    render();
  },
  'ob-restart': () => {
    setPref('kog.onboarded', '');
    ui.ob = { step: 'ruler', ruler: null, deck: getPref('kog.tone', 'white') };
    ui.view = 'onboard';
    render();
    window.scrollTo(0, 0);
  },
  'name-style': (d) => {
    setPref('kog.name.style', d.v);
    render();
  },
  'ch-view': (d) => {
    setPref('kog.chView', d.v);
    ui.chIntroDone = true;
    render();
  },
  'ch-section': (d) => {
    const list = chOpened();
    setPref('kog.chOpened', JSON.stringify(list.includes(d.v) ? list.filter((x) => x !== d.v) : [...list, d.v]));
    ui.chIntroDone = true;
    render();
  },
  'ch-open': (d) => {
    ui.chOpen = d.v;
    ui.chIntroDone = true;
    render();
  },
  'ch-close': () => {
    if (ui.cardOpen && ui.ccPrevTone && ui.ccPrevTone !== TN.currentTone()) startDeal(ui.ccPrevTone);
    ui.ccPrevTone = null;
    ui.chOpen = null;
    ui.playerOpen = null;
    ui.ranksChart = false;
    ui.winBalls = null;
    ui.cardOpen = null;
    render();
  },
  'player-open': (d) => {
    ui.playerOpen = d.v;
    render();
  },
  'how-tab': (d) => {
    ui.howTab = d.v;
    ui.howSlide = 0;
    render();
  },
  'how-slide': (d) => {
    ui.howSlide = Math.max(0, Math.min(Number(d.v), LF.HOW_COUNT[ui.howTab || '1v1'] - 1));
    render();
  },
  'lfg-tab': (d) => {
    lfgState().tab = d.v;
    render();
  },
  'lfg-show': (d) => {
    lfgState().show = d.v;
    render();
  },
  'lfg-pick': (d) => {
    Object.assign(lfgState(), { pick: d.v, step: 0, outcome: 'show' });
    render();
    window.scrollTo(0, 0);
  },
  'lfg-step': (d) => {
    lfgState().step = Number(d.v);
    render();
    window.scrollTo(0, 0);
  },
  'lfg-outcome': (d) => {
    lfgState().outcome = d.v;
    render();
  },
  'lfg-decline': () => toast('They declined: you get a polite “not this time”. Tap Accept to keep the walkthrough going.'),
  'lfg-done': () => {
    Object.assign(lfgState(), { pick: null, step: 0, tab: 'find' });
    render();
    window.scrollTo(0, 0);
  },
  'lfg-form-mode': (d) => {
    lfgState().form.mode = d.v;
    render();
  },
  'lfg-course': (d) => {
    const f = lfgState().form;
    f.courses = f.courses.includes(d.v) ? f.courses.filter((c) => c !== d.v) : [...f.courses, d.v];
    render();
  },
  'lfg-post': () => {
    const st = lfgState();
    st.mine = LF.formToPost(st.form);
    Object.assign(st, { tab: 'find', show: 'all', miles: 50 });
    render();
    window.scrollTo(0, 0);
    toast('Posted (demo). It’s at the top of Find Match.');
  },
  'ranks-open': (d) => {
    ui.ranksChart = d && d.v != null && d.v !== '' ? { index: Number(d.v), who: d.who } : true;
    render();
    const me = document.querySelector('.ranks-list .me');
    if (me) me.scrollIntoView({ block: 'center' });
  },
  'ranks-close': () => {
    ui.ranksChart = false;
    render();
  },
  'winballs-open': (d) => {
    ui.winBalls = { index: Number(d.v), who: d.who, suit: d.suit };
    render();
    document.querySelector('.ranks-list .me')?.scrollIntoView({ block: 'center' });
  },
  'winballs-close': () => {
    ui.winBalls = null;
    render();
  },
  'show-order': () => {
    const g = activeGame();
    ui.orderPopup = { stage: R.currentStageIdx(g) };
    render();
  },
  'remove-photo': (d) => {
    const p = db.players.find((x) => x.id === d.pid);
    delete p.photo;
    commit();
  },
  rematch: () => {
    const g = activeGame();
    if (R.isCoop(g)) {
      const pairs = Object.values(g.teams).map((team) => team.map((m) => rosterIdFor(m.id)));
      if (pairs.flat().some((id) => !id)) return;
      launch(pairs.flat(), g.course, Boolean(g.sync), pairs, g.format);
      return;
    }
    const ids = g.players.map((p) => rosterIdFor(p.id)).filter(Boolean);
    if (!ids.length) return;
    launch(ids, g.course, Boolean(g.sync), null, g.format);
  },
  'rename-player': (d) => {
    const p = db.players.find((x) => x.id === d.pid);
    ask({
      title: 'Rename player',
      input: p.name,
      confirmLabel: 'Save',
      onConfirm: (value) => {
        const name = String(value || '').trim().slice(0, 20);
        if (!name || name === p.name) return;
        p.name = name;
        // Unfinished local games pick up the new name; finished and live games keep the name used there.
        db.games.filter((g) => g.status !== 'done' && !g.sync).forEach((g) => g.players.forEach((gp) => gp.id === p.id && (gp.name = name)));
        save(db);
      },
    });
  },
  'delete-player': (d) => {
    const p = db.players.find((x) => x.id === d.pid);
    ask({
      title: `Remove ${p.name}?`,
      text: 'Past scorecards keep their scores.',
      confirmLabel: 'Remove',
      danger: true,
      onConfirm: () => {
        db.players = db.players.filter((x) => x.id !== d.pid);
        save(db);
        go('players');
      },
    });
  },
  'delete-game': (d) =>
    ask({
      title: 'Delete this game?',
      text: 'It’s removed from this phone. This can’t be undone.',
      confirmLabel: 'Delete game',
      danger: true,
      onConfirm: () => {
        db.games = db.games.filter((g) => g.id !== d.game);
        save(db);
        go('history');
      },
    }),
};

// Press and hold a banner (your player card) to see the whole picture
// full screen; it closes when you let go.
let peekTimer = null;
let peekOpen = false;
let peekJustClosed = false;
document.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('[data-peek]');
  if (!el) return;
  clearTimeout(peekTimer);
  peekTimer = setTimeout(() => {
    peekOpen = true;
    const d = document.createElement('div');
    d.className = 'peek';
    d.innerHTML = `<img src="${el.dataset.peek}" alt="" draggable="false">`;
    document.body.appendChild(d);
    if (navigator.vibrate) navigator.vibrate(10);
  }, 320);
});
function endPeek() {
  clearTimeout(peekTimer);
  if (!peekOpen) return;
  peekOpen = false;
  document.querySelectorAll('.peek').forEach((n) => n.remove());
  peekJustClosed = true; // the lift that closes it shouldn't also count as a tap
  setTimeout(() => { peekJustClosed = false; }, 450);
}
['pointerup', 'pointercancel'].forEach((t) => document.addEventListener(t, endPeek));
document.addEventListener('contextmenu', (e) => { if (e.target.closest('[data-peek], .peek')) e.preventDefault(); });

document.addEventListener('click', (e) => {
  unlockAudio(); // phones only allow sound after a tap
  if (peekJustClosed) return;
  if (swallowClick()) return; // the lift after holding the Leaderboards box (its full board is open)
  if (reveal) return finishReveal(); // a tap during the pause skips it
  const el = e.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const fn = actions[el.dataset.action];
  if (!fn) return;
  // A menu box with a picture: the picture grows and brightens and its words turn to dust for 2.5 s, then the menu opens.
  if (el.matches('.art-choice, .choice.art-mode, .lb-choice, .home .challenges-choice, .home .rules-choice') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    // Conquests: a longer, grander opening, 2.7 s (see .art-pop.epic).
    // K.O.G. Ranked: its words hold on the picture 0.3 s longer before they blow away, and the opening runs 0.3 s
    // longer too (2.8 s).
    const epic = el.matches('.home .challenges-choice');
    const ranked = el.matches('.home .art-ranked');
    const dustAt = ranked ? performance.now() + DUST_WAIT + 300 : null;
    reveal = { el, epic, go: () => fn(el.dataset, el), timer: setTimeout(finishReveal, epic ? 2700 : ranked ? 2800 : 2500), pop: popArt(el, dustAt) };
    if (epic) reveal.pop.forEach((n) => n.classList.contains('art-pop') && n.classList.add('epic'));
    return;
  }
  fn(el.dataset, el);
});

let reveal = null;
function finishReveal() {
  const r = reveal;
  reveal = null;
  clearTimeout(r.timer);
  r.go();
  r.el.classList.remove('revealing'); // in case the menu didn't redraw the screen
  for (const n of r.pop) { n.classList.add('out'); setTimeout(() => n.remove(), 350); } // fades into the new screen
}

/** The tapped box's picture lifts out and grows to the middle of the screen while the rest dims, and the box's words
 *  (copied onto the picture) crumble away to dust, left to right. Returns the added pieces, so finishReveal can fade
 *  them away. */
function popArt(el, dustAt) {
  const r = el.getBoundingClientRect();
  const dust = dustCanvas(el, r, dustAt); // copy the words before the box starts to fade them
  el.classList.add('revealing');
  // Head-to-Head and Duos boxes: the picture stays in its box (it just brightens); only the words turn to dust.
  if (el.matches('.art-mode')) {
    const stay = document.createElement('div');
    stay.className = 'art-pop art-stay';
    Object.assign(stay.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    stay.append(dust);
    document.body.append(stay);
    return [stay];
  }
  const art = el.matches('.art-choice') ? getComputedStyle(el, '::before') : getComputedStyle(el.querySelector('.mode-art') || el);
  if (!art.backgroundImage || art.backgroundImage === 'none') return [];
  const shade = document.createElement('div');
  shade.className = 'art-shade';
  const pop = document.createElement('div');
  pop.className = 'art-pop';
  const img = document.createElement('div');
  img.className = 'art-pop-img';
  img.style.backgroundImage = art.backgroundImage;
  img.style.backgroundPosition = art.backgroundPosition;
  // The words keep the box's shape and sit along the bottom of the picture as it grows, so they never stretch.
  const words = document.createElement('div');
  words.className = 'art-pop-words';
  words.style.aspectRatio = `${r.width} / ${r.height}`;
  words.append(dust);
  pop.append(img, words);
  Object.assign(pop.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, borderRadius: getComputedStyle(el).borderRadius });
  document.body.append(shade, pop);
  // Where it grows to: the whole picture in its own shape (a square picture in a wide box would lose heads and feet),
  // as big as the screen allows, in the middle.
  const vw = document.documentElement.clientWidth, vh = window.innerHeight;
  const ratio = artRatio(art.backgroundImage) || r.width / r.height;
  let w = Math.min(vw - 24, 620), h = w / ratio;
  if (h > vh * 0.7) { h = vh * 0.7; w = h * ratio; }
  pop.getBoundingClientRect(); // start the move from the box
  Object.assign(pop.style, { left: `${(vw - w) / 2}px`, top: `${(vh - h) / 2}px`, width: `${w}px`, height: `${h}px` });
  pop.classList.add('open');
  shade.classList.add('on');
  return [shade, pop];
}

/** Width over height of the (last) picture in a background, from the copy the page already loaded; 0 if not known. */
function artRatio(bg) {
  const urls = [...(bg || '').matchAll(/url\("?([^")]+)"?\)/g)];
  if (!urls.length) return 0;
  const im = new Image();
  im.src = urls[urls.length - 1][1];
  return im.naturalWidth && im.naturalHeight ? im.naturalWidth / im.naturalHeight : 0;
}

/** A canvas laid over the picture with the box's words, icons and tags drawn on it; after a moment (DUST_WAIT, or at
 *  the performance.now() time `dustAt`) they blow away as dust (each speck drifts up and right and fades, sweeping
 *  from left to right). It stretches with the picture. */
const DUST_WAIT = 150;
function dustCanvas(el, r, dustAt) {
  const S = 2; // canvas pixels per screen pixel
  const M = 40; // room around the box for the dust to drift into
  const W = Math.ceil((r.width + 2 * M) * S), H = Math.ceil((r.height + 2 * M) * S);
  const cv = document.createElement('canvas');
  cv.className = 'art-pop-dust';
  cv.width = W;
  cv.height = H;
  Object.assign(cv.style, { left: `${(-M / r.width) * 100}%`, top: `${(-M / r.height) * 100}%`, width: `${((r.width + 2 * M) / r.width) * 100}%`, height: `${((r.height + 2 * M) / r.height) * 100}%` });
  const ctx = cv.getContext('2d');
  ctx.scale(S, S);
  const at = (b) => [b.left - r.left + M, b.top - r.top + M];
  const skip = (n) => n.closest('.mode-art, .mode-lock');
  // Tags and icon tiles with a coloured background.
  for (const n of el.querySelectorAll('*')) {
    if (skip(n)) continue;
    const cs = getComputedStyle(n);
    if (cs.backgroundColor === 'rgba(0, 0, 0, 0)' || cs.backgroundImage !== 'none') continue;
    const b = n.getBoundingClientRect();
    if (!b.width) continue;
    const [x, y] = at(b);
    ctx.fillStyle = cs.backgroundColor;
    ctx.beginPath();
    ctx.roundRect(x, y, b.width, b.height, parseFloat(cs.borderTopLeftRadius) || 0);
    ctx.fill();
  }
  // The words, one at a time where they sit on screen.
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  ctx.textBaseline = 'middle';
  for (let t; (t = walk.nextNode());) {
    const p = t.parentElement;
    if (!p || skip(p)) continue;
    const cs = getComputedStyle(p);
    ctx.font = cs.font || `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    ctx.fillStyle = cs.color;
    ctx.globalAlpha = parseFloat(cs.opacity) || 1;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
    ctx.shadowBlur = 3;
    for (const m of t.data.matchAll(/\S+/g)) {
      range.setStart(t, m.index);
      range.setEnd(t, m.index + m[0].length);
      const b = range.getClientRects()[0];
      if (!b) continue;
      const [x, y] = at(b);
      ctx.fillText(m[0], x, y + b.height / 2);
    }
  }
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
  // The little icons (drawn from their SVG, which takes a moment to load).
  const icons = [...el.querySelectorAll('svg')].filter((s) => !skip(s)).map((svg) => new Promise((done) => {
    const b = svg.getBoundingClientRect();
    const copy = svg.cloneNode(true);
    copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    copy.setAttribute('width', b.width);
    copy.setAttribute('height', b.height);
    copy.style.color = getComputedStyle(svg).color;
    const im = new Image();
    im.onload = () => { const [x, y] = at(b); ctx.drawImage(im, x, y, b.width, b.height); done(); };
    im.onerror = done;
    im.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  }));
  const blowAt = dustAt ?? performance.now() + DUST_WAIT;
  Promise.race([Promise.all(icons), new Promise((ok) => setTimeout(ok, 300))]).then(() => setTimeout(() => blowAway(cv, ctx, W, H), Math.max(0, blowAt - performance.now())));
  return cv;
}

function blowAway(cv, ctx, W, H) {
  if (!cv.isConnected) return;
  const src = ctx.getImageData(0, 0, W, H).data;
  const B = 2; // each speck is a 2×2 block of the drawing, so before it flies it looks exactly like the words
  const specks = [];
  for (let y = 0; y < H; y += B) {
    for (let x = 0; x < W; x += B) {
      let any = false;
      const px = new Uint8ClampedArray(B * B * 4);
      for (let j = 0; j < B; j++) {
        for (let i = 0; i < B; i++) {
          if (x + i >= W || y + j >= H) continue;
          const k = ((y + j) * W + x + i) * 4;
          if (src[k + 3] > 6) any = true;
          px.set(src.subarray(k, k + 4), (j * B + i) * 4);
        }
      }
      if (!any) continue;
      const life = 900 + Math.random() * 700;
      specks.push({
        x, y, px, life,
        wait: (x / W) * 650 + Math.random() * 300, // sweeps from left to right
        vx: ((30 + Math.random() * 70) * 2) / life,
        vy: (-(20 + Math.random() * 70) * 2) / life,
        wob: Math.random() * 6, ph: Math.random() * 6.28,
      });
    }
  }
  const out = ctx.createImageData(W, H);
  const o = out.data;
  const t0 = performance.now();
  const frame = (now) => {
    if (!cv.isConnected) return;
    const t = now - t0;
    o.fill(0);
    let left = 0;
    for (const s of specks) {
      const e = t - s.wait;
      if (e > s.life) continue;
      left++;
      let a = 1, X = s.x, Y = s.y;
      if (e > 0) {
        const k = e / s.life;
        a = 1 - k * k;
        X += s.vx * e + Math.sin(s.ph + e * 0.006) * s.wob;
        Y += s.vy * e;
      }
      X = Math.round(X);
      Y = Math.round(Y);
      for (let j = 0; j < B; j++) {
        for (let i = 0; i < B; i++) {
          const xx = X + i, yy = Y + j;
          if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          const q = (j * B + i) * 4;
          const al = s.px[q + 3] * a;
          if (al < 1) continue;
          const k = (yy * W + xx) * 4;
          o[k] = s.px[q]; o[k + 1] = s.px[q + 1]; o[k + 2] = s.px[q + 2]; o[k + 3] = al;
        }
      }
    }
    ctx.putImageData(out, 0, 0);
    if (left) requestAnimationFrame(frame);
    else cv.remove();
  };
  requestAnimationFrame(frame);
}

/** Shrink a chosen photo to a small square so it fits in the phone's storage. */
async function photoToDataUrl(file, size = 160) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = url;
    });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    canvas.getContext('2d').drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size);
    return canvas.toDataURL('image/jpeg', 0.82);
  } finally {
    URL.revokeObjectURL(url);
  }
}

document.addEventListener('change', async (e) => {
  const t = e.target;
  if (t.dataset.nameField) {
    setPref(`kog.name.${t.dataset.nameField}`, t.value.trim());
    render();
    return;
  }
  if (t.dataset.chPreview) {
    ui.chPreview = t.checked;
    ui.chIntroDone = true; // don't replay the neon intro on a redraw
    render();
    return;
  }
  if (t.dataset.lfg) {
    lfgState()[t.dataset.lfg] = Number(t.value);
    render();
    return;
  }
  if (t.dataset.lfgForm) {
    const f = lfgState().form;
    const k = t.dataset.lfgForm;
    f[k] = k === 'wrFrom' || k === 'wrTo' ? Number(t.value) : t.value;
    // Keep the ranges the right way round.
    if (LF.rankByName(f.to).index < LF.rankByName(f.from).index) f.to = f.from;
    if (f.wrTo <= f.wrFrom) f.wrTo = 100;
    render();
    return;
  }
  if (t.dataset.rkd) {
    ui.rkd[t.dataset.rkd] = Number(t.value);
    ui.rkd.result = null;
    render();
    return;
  }
  if (t.dataset.rk) {
    if (t.dataset.rk === 'placement') ui.rk.placement = t.checked;
    else ui.rk[t.dataset.rk] = Number(t.value);
    ui.rk.result = null;
    render();
    return;
  }
  if (t.dataset.pref === 'cqTest') {
    setPref('kog.cqTest', t.checked ? '1' : '');
    cqMemo = null;
    toast(t.checked ? 'Conquest test mode on: open Conquests' : 'Conquest test mode off');
    return;
  }
  if (t.dataset.cqRanked) {
    setPref('kog.cqAsRanked', t.checked ? '1' : '');
    ui.chIntroDone = true;
    render();
    return;
  }
  if (t.dataset.pref === 'sound') {
    setPref('kog.sound', t.checked ? 'on' : 'off');
    return;
  }
  if (t.dataset.pref === 'dealSound') {
    setPref('kog.dealSound', t.checked ? 'on' : 'off');
    return;
  }
  if (t.dataset.accountPhoto && t.files && t.files[0]) {
    acctTask(async () => {
      const blob = await (await fetch(await photoToDataUrl(t.files[0], 320))).blob();
      ui.profile = await A.uploadAvatar(blob);
    });
    return;
  }
  if (t.dataset.photoPid && t.files && t.files[0]) {
    const p = db.players.find((x) => x.id === t.dataset.photoPid);
    try {
      p.photo = await photoToDataUrl(t.files[0]);
      if (!save(db)) {
        delete p.photo;
        toast('This phone is out of storage for photos.');
      }
      render();
    } catch {
      toast('That photo couldn’t be opened. Try a JPG or PNG.');
    }
  }
});
// Swipe a challenge's panel down to close it (as well as the Close button).
let sheetY = null;
let sheetDy = 0;
document.addEventListener('touchstart', (e) => {
  const sheet = e.target.closest('.ch-sheet');
  sheetY = sheet && sheet.scrollTop <= 0 ? e.touches[0].clientY : null;
  sheetDy = 0;
}, { passive: true });
document.addEventListener('touchmove', (e) => {
  if (sheetY === null) return;
  const sheet = document.querySelector('.ch-sheet');
  sheetDy = e.touches[0].clientY - sheetY;
  if (!sheet || sheetDy <= 0) return;
  e.preventDefault(); // drag the panel instead of scrolling the page
  sheet.style.transition = 'none';
  sheet.style.transform = `translateY(${sheetDy}px)`;
  const pop = sheet.parentElement;
  if (pop) pop.style.background = `rgba(0, 0, 0, ${Math.max(0, 0.6 - sheetDy / 600)})`;
}, { passive: false });
document.addEventListener('touchend', () => {
  if (sheetY === null) return;
  sheetY = null;
  const sheet = document.querySelector('.ch-sheet');
  if (!sheet) return;
  if (sheetDy > 90) {
    sheet.style.transition = 'transform 0.2s ease-in';
    sheet.style.transform = 'translateY(110%)';
    setTimeout(() => {
      if (ui.cardOpen && ui.ccPrevTone && ui.ccPrevTone !== TN.currentTone()) startDeal(ui.ccPrevTone); // swiped the card away after switching decks
      ui.ccPrevTone = null;
      ui.chOpen = null; ui.playerOpen = null; ui.cardOpen = null; ui.housePick = null; if (ui.ob) { ui.ob.suits = false; ui.ob.confirm = false; } render(); }, 180);
  } else {
    sheet.style.transition = 'transform 0.2s ease-out';
    sheet.style.transform = '';
    if (sheet.parentElement) sheet.parentElement.style.background = '';
  }
});

// Swipe the How it works slides left and right.
let swipeX = null;
document.addEventListener('touchstart', (e) => {
  swipeX = e.target.closest('.hw-slide') ? e.touches[0].clientX : null;
}, { passive: true });
document.addEventListener('touchend', (e) => {
  if (swipeX === null) return;
  const dx = e.changedTouches[0].clientX - swipeX;
  swipeX = null;
  if (Math.abs(dx) < 40) return;
  ui.howSlide = Math.max(0, Math.min((ui.howSlide || 0) + (dx < 0 ? 1 : -1), LF.HOW_COUNT[ui.howTab || '1v1'] - 1));
  render();
});
let tagTimer;
document.addEventListener('input', (e) => {
  if (e.target.id !== 'gamertag') return;
  const tag = e.target.value.trim();
  ui.acct.tag = tag;
  const status = document.getElementById('tag-status');
  const show = (state, text) => {
    ui.acct.tagState = state;
    if (status) {
      status.className = `tag-status ${state}`;
      status.textContent = text;
    }
  };
  clearTimeout(tagTimer);
  if (!A.validGamertag(tag)) return show('invalid', '3–16 letters, numbers or _');
  show('checking', 'Checking…');
  tagTimer = setTimeout(async () => {
    try {
      const ok = await A.gamertagAvailable(tag);
      if (ui.acct.tag === tag) show(ok ? 'ok' : 'taken', ok ? '✓ Available' : '✗ Taken');
    } catch {
      show('', 'Couldn’t check right now');
    }
  }, 400);
});
function onBind(e) {
  const b = e.target.dataset && e.target.dataset.bind;
  if (!b || !ui.draft) return;
  if (b === 'course') ui.draft.course = e.target.value;
  if (b === 'live') ui.draft.live = e.target.checked;
  if (b === 'live') render();
}
document.addEventListener('input', onBind);
// Setup: keep what you type, even if the screen redraws
const keepObField = (e) => {
  const k = e.target.dataset && e.target.dataset.obField;
  if (!k || !ui.ob) return;
  (ui.ob.form || (ui.ob.form = {}))[k] = e.target.value;
  if (k === 'first' && e.target.value.trim()) {
    ui.ob.err = false;
    document.querySelector('.ob-err')?.setAttribute('hidden', '');
  }
};
for (const ev of ['input', 'change', 'keyup', 'blur']) document.addEventListener(ev, keepObField, true);
document.addEventListener('change', onBind);
document.addEventListener('keydown', (e) => {
  if (ui.kogPopup && !ui.dialog && e.key === 'Escape') return actions['kog-close']();
  if (ui.orderPopup && !ui.dialog && e.key === 'Escape') return actions['order-close']();
  if (ui.ranksChart && e.key === 'Escape') return actions['ranks-close']();
  if (!ui.dialog) return;
  if (e.key === 'Escape') actions['dialog-cancel']();
  else if (e.key === 'Enter' && e.target.id === 'dlg-input') {
    e.preventDefault();
    actions['dialog-ok']();
  }
});
/** US numbers can be typed plainly; anything else needs a leading +country code. */
function normalizePhone(raw) {
  const digits = String(raw || '').replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) return digits;
  const d = digits.replace(/\D/g, '');
  return d.length === 10 ? `+1${d}` : d.length === 11 && d.startsWith('1') ? `+${d}` : `+${d}`;
}

async function acctTask(fn) {
  ui.acct.busy = true;
  ui.acct.error = '';
  render();
  try {
    await fn();
  } catch (err) {
    ui.acct.error = err.message || 'Something went wrong. Try again.';
  } finally {
    ui.acct.busy = false;
    render();
  }
}

document.addEventListener('submit', (e) => {
  const acctForm = e.target.dataset.form;
  if (acctForm === 'ob-join') {
    e.preventDefault();
    actions['ob-join']({}, e.target);
    return;
  }
  if (['phone', 'phone-code', 'email', 'gamertag'].includes(acctForm)) {
    e.preventDefault();
    const v = (name) => String(new FormData(e.target).get(name) || '').trim();
    if (acctForm === 'phone') {
      ui.acct.phone = normalizePhone(v('phone'));
      acctTask(async () => {
        await A.sendPhoneCode(ui.acct.phone);
        ui.acct.step = 'phone-code';
      });
    } else if (acctForm === 'phone-code') {
      acctTask(async () => {
        await A.verifyPhoneCode(ui.acct.phone, v('code'));
        await refreshProfile();
        go('account');
      });
    } else if (acctForm === 'email') {
      ui.acct.email = v('email');
      acctTask(async () => {
        await A.sendEmailLink(ui.acct.email);
        ui.acct.note = `Check ${ui.acct.email} for a sign-in link, then open it on this phone.`;
      });
    } else {
      ui.acct.tag = v('tag');
      acctTask(async () => {
        ui.profile = await A.createProfile(ui.acct.tag);
      });
    }
    return;
  }
  const form = e.target.dataset.form;
  if (form === 'join') {
    e.preventDefault();
    joinGame(new FormData(e.target).get('code'));
    return;
  }
  if (form !== 'add-player') return;
  e.preventDefault();
  const name = String(new FormData(e.target).get('name') || '').trim().slice(0, 20);
  if (!name) return;
  addPlayer(name);
  commit();
  const input = $app.querySelector('[data-form="add-player"] input');
  if (input && !input.disabled) input.focus();
});

// ---------- start ----------
if (A.accountsAvailable()) A.handleRedirect().then(refreshProfile);
new Image().src = KOG_CARD; // preload the King card so it flashes instantly
if (activeGame() && activeGame().status !== 'done') ui.view = 'game';
const joinParam = new URLSearchParams(location.search).get('join');
if (joinParam && SYNC) {
  history.replaceState(null, '', location.pathname);
  ui.join = { code: S.normalizeCode(joinParam), error: '', busy: false };
  ui.view = 'join';
}
render();
if (ui.view === 'join' && ui.join.code) joinGame(ui.join.code);

if (SYNC) {
  setInterval(poll, 2500);
  document.addEventListener('visibilitychange', poll);
  window.addEventListener('online', () => {
    flush();
    poll();
  });
  flush();
  poll();
}

// A conquest picture missing in your deck shows the same picture from another deck instead of a broken image: first
// its v1 version, then the v1 King's. (The Claude app copy has a file limit, so it only carries some decks' pictures.)
document.addEventListener('error', (e) => {
  const img = e.target;
  if (!(img instanceof HTMLImageElement)) return;
  const src = img.getAttribute('src') || '';
  if (!src.includes('assets/challenges/')) return;
  let next = src.replace(/-(brown|black|eastasian)\.webp$/, '.webp');
  if (next === src) next = src.replace('assets/challenges/queen-', 'assets/challenges/');
  if (next !== src) img.src = next;
}, true);

// Offline support where the host allows service workers (not inside a claude.ai preview, where even asking throws).
try {
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(() => {});
} catch {
  /* not available here */
}
try {
  preloadKings();
  // Opening splash (markup in index.html, timing in CSS): tap to skip, and tidy it away when done.
  const splash = document.getElementById('splash');
  if (splash) {
    const queen = getPref('kog.onboarded', '') && getPref('kog.ruler', 'king') === 'queen';
    if (queen) {
      splash.classList.add('queen');
      splash.querySelector('.splash-title').outerHTML = logoImg('splash-title', true);
    } else {
      // The logo picture, the same as on the home screen.
      splash.querySelector('.splash-title').outerHTML = logoImg('splash-title');
    }
    const done = () => splash.remove();
    splash.addEventListener('click', () => { splash.classList.add('out'); setTimeout(done, 400); }, { once: true });
    setTimeout(done, queen ? 5600 : 4200);
  }
} catch {
  /* not available here */
}
