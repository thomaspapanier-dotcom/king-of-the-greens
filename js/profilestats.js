// Player profile statistics, worked out from RANKED match records only (the same records the conquests read; see
// the MATCH RECORD notes at the top of js/conquests.js). Casual games never count here. Pure functions, so the
// server can use the same math once ranked matches live there.
import { realmOf, empireOf } from './kingdoms.js';

export const DISTS = { S: 'Short', M: 'Medium', L: 'Long', E: 'Eagle' };
/** Matches against one opponent before they can be your rival. */
export const RIVAL_MIN = 5;
/** Fewer tries than this and a percentage is a small sample (shown, but marked). */
export const SMALL_SAMPLE = 30;

const EVEN = { birdie: 2, par: 1, eagle: 3 }; // a ball's par, by type (js/rules.js scores the same way)
const ballScore = (b) => b.putts - EVEN[b.type];
const byDate = (a, b) => (a.date || 0) - (b.date || 0) || String(a.id).localeCompare(String(b.id));
const pctOf = (made, tries) => (tries ? (made / tries) * 100 : null);
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/** Ranked records, oldest first, each match once: a record sent twice never counts twice. */
export function rankedRecords(records) {
  const seen = new Set();
  const out = [];
  for (const m of [...(records || [])].sort(byDate)) {
    if (!m || !m.ranked || seen.has(m.id)) continue;
    seen.add(m.id);
    out.push(m);
  }
  return out;
}
/** Real matches (test "bulk" records only add balls to career totals; they're never a match of their own). */
export const matchesOf = (ms) => ms.filter((m) => !m.bulk);

/** Your own balls with a known number of putts (in Duos, the ones you putted). */
const myBalls = (m) => (m.balls || []).filter((b) => b.mine && Number.isInteger(b.putts) && EVEN[b.type] != null);

/** A stat over some records: { made, tries, pct }. */
const tally = (ms, isTry, isMade) => {
  let made = 0;
  let tries = 0;
  for (const m of ms) for (const b of myBalls(m)) if (isTry(b)) { tries++; if (isMade(b)) made++; }
  return { made, tries, pct: pctOf(made, tries) };
};

/**
 * The six profile stats.
 *  S, M, L, E: FIRST-PUTT MAKES from that distance (every ball there: birdie balls, the par ball, eagle balls).
 *  birdie: BIRDIE OR BETTER, out of the balls where a birdie is possible (birdie balls and eagle balls; a par ball's
 *          best is par): a birdie ball in on the first putt, an eagle ball in two or fewer.
 *  par:    PAR OR BETTER, out of every ball: a birdie ball in two, the par ball in one, an eagle ball in three.
 */
export const STATS = {
  S: { name: 'Short', kind: 'first', of: (ms) => tally(ms, (b) => b.d === 'S', (b) => b.putts === 1) },
  M: { name: 'Medium', kind: 'first', of: (ms) => tally(ms, (b) => b.d === 'M', (b) => b.putts === 1) },
  L: { name: 'Long', kind: 'first', of: (ms) => tally(ms, (b) => b.d === 'L', (b) => b.putts === 1) },
  E: { name: 'Eagle', kind: 'first', of: (ms) => tally(ms, (b) => b.d === 'E', (b) => b.putts === 1) },
  birdie: { name: 'Birdie', kind: 'outcome', of: (ms) => tally(ms, (b) => b.type !== 'par', (b) => ballScore(b) <= -1) },
  par: { name: 'Par', kind: 'outcome', of: (ms) => tally(ms, () => true, (b) => ballScore(b) <= 0) },
};
export const stat = (key, ms) => STATS[key].of(ms);

/** Career and your last 10, 25 and 50 ranked matches. */
export function windows(key, ms) {
  const real = matchesOf(ms);
  return {
    matches: real.length,
    career: stat(key, ms),
    last10: stat(key, real.slice(-10)),
    last25: stat(key, real.slice(-25)),
    last50: stat(key, real.slice(-50)),
  };
}

/** For the graph: after each match, the make % over the last `size` matches (points with no tries are skipped). */
export function trend(key, ms, size = 10) {
  const real = matchesOf(ms);
  return real.map((m, i) => ({ i, date: m.date, ...stat(key, real.slice(Math.max(0, i - size + 1), i + 1)) })).filter((p) => p.tries);
}

/**
 * Improving or slipping: your latest stretch of matches against the same number just before it (up to 25 each).
 * Null until there are 20 matches and enough tries on both sides to mean something.
 */
export function change(key, ms) {
  const real = matchesOf(ms);
  if (real.length < 20) return null;
  const size = Math.min(25, Math.floor(real.length / 2));
  const recent = stat(key, real.slice(-size));
  const before = stat(key, real.slice(-2 * size, -size));
  if (recent.tries < 15 || before.tries < 15) return null;
  return { size, recent, before, diff: recent.pct - before.pct };
}

/** Your ranked record. `mode`: 'h2h' (1 v 1), '3p' (1v1v1), 'duos', or none for all. Any finish but first is a loss. */
export function record(ms, mode = null) {
  const list = matchesOf(ms).filter((m) => !mode || m.mode === mode);
  const wins = list.filter((m) => m.won).length;
  let run = 0;
  let longest = 0;
  for (const m of list) { run = m.won ? run + 1 : 0; longest = Math.max(longest, run); }
  const scores = list.filter((m) => Number.isFinite(m.score)).map((m) => m.score);
  return {
    played: list.length,
    wins,
    losses: list.length - wins,
    pct: pctOf(wins, list.length),
    streak: run,
    longest,
    avgWin: mean(list.filter((m) => m.won && Number.isFinite(m.margin)).map((m) => m.margin)),
    avgLoss: mean(list.filter((m) => !m.won && Number.isFinite(m.margin)).map((m) => m.margin)),
    avgScore: mean(scores),
    best: scores.length ? Math.min(...scores) : null,
    recent: list.slice(-10).reverse(),
  };
}

/**
 * Head-to-head against everyone you've played in ranked, most-played first. A win is a match you won; a loss is one
 * they (or their team) won. In a 1v1v1 a third player can win, which is neither.
 */
export function rivals(ms) {
  const by = new Map();
  for (const m of matchesOf(ms)) {
    for (const o of m.opponents || []) {
      if (!o || !o.id) continue;
      if (!by.has(o.id)) by.set(o.id, { id: o.id, name: o.name || '', ruler: null, suit: null, games: [] });
      const r = by.get(o.id);
      r.name = o.name || r.name;
      r.ruler = o.ruler || r.ruler;
      r.suit = o.suit || r.suit;
      r.games.push({ m, won: Boolean(m.won), lost: !m.won && Boolean(o.won) });
    }
  }
  return [...by.values()].map((r) => {
    let run = 0;
    let longest = 0;
    for (const x of r.games) { run = x.won ? run + 1 : 0; longest = Math.max(longest, run); }
    const wins = r.games.filter((x) => x.won);
    const losses = r.games.filter((x) => x.lost);
    const marg = (xs) => xs.map((x) => x.m.margin).filter(Number.isFinite);
    return {
      id: r.id, name: r.name, ruler: r.ruler, suit: r.suit,
      played: r.games.length, wins: wins.length, losses: losses.length,
      streak: run, longest,
      bestWin: marg(wins).length ? Math.max(...marg(wins)) : null,
      worstLoss: marg(losses).length ? Math.max(...marg(losses)) : null,
      last: r.games[r.games.length - 1].m.date,
      games: r.games.slice().reverse(),
    };
  }).sort((a, b) => b.played - a.played || b.last - a.last);
}
/** Your rival: the opponent you've played most in ranked, once that's at least RIVAL_MIN matches. */
export const primaryRival = (list) => (list[0] && list[0].played >= RIVAL_MIN ? list[0] : null);

/** Where your ranked play has taken you, and who you've met. Places you played vs. places your opponents are from. */
export function passport(ms) {
  const real = matchesOf(ms);
  const met = new Map();
  const beat = new Set();
  const visited = { kingdoms: new Set(), realms: new Set(), leagues: new Set(), courses: new Set() };
  const from = { kingdoms: new Set(), realms: new Set(), leagues: new Set() };
  const place = (sets, kingdom, country) => {
    if (kingdom) {
      sets.kingdoms.add(kingdom);
      const r = realmOf(kingdom);
      if (r) sets.realms.add(r.id);
    }
    const league = country || (kingdom ? empireOf(kingdom) : null);
    if (league) sets.leagues.add(league);
  };
  for (const m of real) {
    if (m.course) {
      if (m.course.id) visited.courses.add(m.course.id);
      place(visited, m.course.kingdom, m.course.country);
    }
    for (const o of m.opponents || []) {
      if (!o || !o.id) continue;
      met.set(o.id, o);
      if (m.won) beat.add(o.id);
      place(from, o.kingdom, o.country);
    }
  }
  const opp = [...met.values()];
  const houses = { spades: 0, hearts: 0, clubs: 0, diamonds: 0 };
  opp.forEach((o) => { if (houses[o.suit] != null) houses[o.suit]++; });
  return {
    matches: real.length,
    met: opp.length,
    beat: beat.size,
    kings: opp.filter((o) => o.ruler === 'king').length,
    queens: opp.filter((o) => o.ruler === 'queen').length,
    houses,
    visited,
    from,
  };
}

/** House Loyalty past a year: "Year 2" once 365 qualifying days are done, "Year 3" at 730, and so on. */
export const veteranYear = (days, sworn) => (sworn && days >= 365 ? Math.floor(days / 365) + 1 : null);

/** A percentage for the screen: one decimal under 100, "—" with nothing to show. */
export const fmtPct = (p) => (p == null ? '—' : `${p >= 99.95 || p === 0 ? Math.round(p) : p.toFixed(1)}%`);
