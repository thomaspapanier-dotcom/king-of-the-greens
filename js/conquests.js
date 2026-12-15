// Conquests: when each one is earned, worked out from a player's match records (and a few profile facts).
//
// A MATCH RECORD is one finished game seen from one player's side. Local games become records through
// matchFromGame(); ranked matches from the server will carry the same fields plus who the opponents were
// (King or Queen, House, Elo, Kingdom) and where it was played. Fields:
//   id, date (ms), ranked, mode ('h2h' | '3p' | 'duos'), won, lost, margin (strokes: won → ahead of 2nd; lost → behind
//   the winner), score (my total; Duos: my team's), puttOff (went to sudden death), ballsKnown,
//   rounds [{ kind: 'special' | 'normal' | 'eagle', d }], balls [{ ri, k, d: 'S'|'M'|'L'|'E', type, putts, mine }]
//   (my side's balls; in Duos `mine` marks my own), leaders [unit id | null after each round], myUnit,
//   behind [strokes behind the leader after each round], ahead [strokes ahead of the next best after each round; ≤ 0 when not
//   leading alone], opponents [{ id, ruler, suit, elo, rankedWins, kingdom,
//   country, friend, won }], partner { id, ruler, suit, country, friend, firstRanked } (Duos), me { elo, house,
//   ruler, kingdom, country }, course { id, kingdom, country, miles (from Home Court), home }, hour (0–23).
//   bulk: true marks a test record that only adds to career counts (it is never "a match" on its own).
// The PROFILE: { placed, bestTier (a TIERS key), cardsUp, cards (Set of card ids face up), loyal (Set of House Loyalty ids), kingMonth,
//   compass (Set of 'north' | 'east' | 'south' | 'west'), compassGood (Compass Putt balls in for par or better) }.

import * as R from './rules.js';
import { TIERS, rankFor } from './ranked.js';
import { REALMS } from './kingdoms.js';
import { breakdown } from './cards.js';

// ---------- reading a record ----------
const made = (b) => b.putts === 1;
const isSolo = (m) => m.mode === 'h2h' || m.mode === '3p';
const isDuos = (m) => m.mode === 'duos';
const EVEN = { birdie: 2, par: 1, eagle: 3 };
const ballScore = (b) => b.putts - EVEN[b.type];
const mineOf = (m) => (m.balls || []).filter((b) => b.mine);
const teamBalls = (m) => m.balls || [];
/** Balls of the first three rounds at one distance (not the Eagle round). */
const atDist = (balls, d) => balls.filter((b) => b.d === d);
const roundOf = (m, kind, d) => m.rounds.findIndex((r) => r.kind === kind && (!d || r.d === d));
const ballsIn = (m, ri) => teamBalls(m).filter((b) => b.ri === ri);
const bogeys = (balls) => balls.filter((b) => ballScore(b) >= 1).length;
const eagleMakes = (balls) => balls.filter((b) => b.type === 'eagle' && made(b)).length;
const lastRound = (m) => m.rounds.length - 1;
/** Leading (alone) going into the last round, the Eagle round. */
const ledIntoEagle = (m) => m.rounds[lastRound(m)]?.kind === 'eagle' && m.leaders[lastRound(m) - 1] === m.myUnit;
const tookLeadInEagle = (m) => m.won && !m.puttOff && m.rounds[lastRound(m)]?.kind === 'eagle' && m.leaders[lastRound(m) - 1] !== m.myUnit;
const beaten = (m) => (m.won ? m.opponents : []);
const tierOf = (elo) => (Number.isFinite(elo) ? TIERS.findIndex((t) => t.key === rankFor(elo).tier) : null);
const STATE_REALM = Object.fromEntries(REALMS.flatMap((r) => r.states.map((s) => [s, r.id])));
const realmOf = (kingdom) => STATE_REALM[kingdom] || (kingdom ? String(kingdom).split('-')[0] : null);
const RED = new Set(['hearts', 'diamonds']);
const dn = (m, solo, duo) => (isDuos(m) ? duo : solo);

// ---------- rule shapes ----------
// Each returns (matches, profile) → { have, need }; a conquest is earned once have >= need (or, where a rule
// has more than one requirement, when it says done; `label` then says what the bar shows).
/** The best single match: `value(m)` against `need` (a number, or per match). */
const best = (value, need, only = () => true) => (ms) => {
  let out = { have: 0, need: typeof need === 'function' ? null : need };
  let top = -1;
  for (const m of ms) {
    if (m.bulk || !only(m)) continue;
    const n = typeof need === 'function' ? need(m) : need;
    const v = Math.max(0, value(m) || 0);
    if (v / n > top) { top = v / n; out = { have: v, need: n }; }
  }
  if (out.need === null) out.need = need({ mode: 'h2h' });
  return out;
};
const any = (test) => best((m) => (test(m) ? 1 : 0), 1);
/** Added up across matches (bulk test records count too). */
const sum = (value, need, only = () => true) => (ms) => ({ have: ms.filter(only).reduce((a, m) => a + (value(m) || 0), 0), need });
/** Matches that pass `test`. */
const count = (test, need) => (ms) => ({ have: ms.filter((m) => !m.bulk && test(m)).length, need });
/** Different people / places: `keys(m)` lists the keys a match adds. */
const distinct = (keys, need) => (ms) => {
  const seen = new Set();
  ms.forEach((m) => { if (!m.bulk) (keys(m) || []).forEach((k) => k != null && seen.add(k)); });
  return { have: seen.size, need };
};
/** Most matches passing `test` with the same key (the same partner). */
const most = (key, test, need) => (ms) => {
  const n = {};
  ms.forEach((m) => { if (!m.bulk && test(m)) { const k = key(m); if (k != null) n[k] = (n[k] || 0) + 1; } });
  return { have: Math.max(0, ...Object.values(n)), need };
};
/** Longest run of matches in a row passing `test`. */
const streak = (test, need) => (ms) => {
  let run = 0;
  let top = 0;
  ms.filter((m) => !m.bulk).forEach((m) => { run = test(m) ? run + 1 : 0; top = Math.max(top, run); });
  return { have: top, need };
};
const fromProfile = (value, need) => (ms, p) => ({ have: value(p) || 0, need });
const has = (fn) => fromProfile((p) => (fn(p) ? 1 : 0), 1);

// Which records a conquest looks at.
const RANKED = 'ranked';
/** Crown Jewel: this many ranked matches, at this career win % or better. */
export const CROWN_JEWEL = { matches: 50, pct: 65 };
const CASUAL = 'casual';
const ALL = 'all';

const wonWith = (test) => any((m) => m.won && test(m));
const beatOne = (test) => any((m) => beaten(m).some(test));
const realmWin = (id) => any((m) => m.won && realmOf(m.course?.kingdom) === id);
// Crown vs. crown: a King's conquests are about Queens and a Queen's about Kings (her wording in js/challenges.js).
const mine = (m) => (m.me && m.me.ruler === 'queen' ? 'queen' : 'king');
const other = (m) => (mine(m) === 'queen' ? 'king' : 'queen');
const ruler = (r, suit) => beatOne((o) => o.ruler === r && o.suit === suit);
const milesWin = (mi) => any((m) => m.won && (m.course?.miles || 0) >= mi);
const usWins = (m) => (m.won && m.course?.kingdom && STATE_REALM[m.course.kingdom] ? [m.course.kingdom] : []);
const beatProven = (n) => distinct((m) => beaten(m).filter((o) => (o.rankedWins || 0) >= 1).map((o) => o.id), n);
const scoreAt = (solo, duo) => best((m) => -m.score, (m) => dn(m, solo, duo));
const marginWin = (solo, duo) => best((m) => (m.won ? m.margin : 0), (m) => dn(m, solo, duo));
const fewBogeys = (under) => any((m) => isSolo(m) && m.ballsKnown && bogeys(mineOf(m)) < under);
const careerBalls = (test, need) => sum((m) => mineOf(m).filter(test).length, need);
const goodBall = (b) => ballScore(b) <= 0;
const partnerScore = (m) => teamBalls(m).filter((b) => !b.mine).reduce((a, b) => a + ballScore(b), 0);
const myBallsScore = (m) => mineOf(m).reduce((a, b) => a + ballScore(b), 0);
const duoWin = (test = () => true) => any((m) => isDuos(m) && m.won && test(m));
const loyal = (id) => has((p) => p.loyal && p.loyal.has(id));

/** Every conquest: which records it reads, and how far along you are. */
export const RULES = {
  // Compass Putt (its own records: the profile's compass tees)
  north: { from: ALL, of: has((p) => p.compass?.has('north')) },
  west: { from: ALL, of: has((p) => p.compass?.has('west')) },
  east: { from: ALL, of: has((p) => p.compass?.has('east')) },
  south: { from: ALL, of: has((p) => p.compass?.has('south')) },
  'compass-rose': { from: ALL, of: fromProfile((p) => p.compass?.size || 0, 4) },
  // Firsts
  'built-for-this': { from: RANKED, of: any((m) => isSolo(m) && m.won) },
  'off-the-record': { from: CASUAL, of: any((m) => m.won) },
  // Eagles (Duos: your team's balls count together)
  'big-wings': { from: RANKED, of: best((m) => eagleMakes(teamBalls(m)), 1) },
  'birds-of-prey': { from: RANKED, of: best((m) => eagleMakes(teamBalls(m)), (m) => dn(m, 2, 3)) },
  'king-of-skies': { from: RANKED, of: any((m) => { const e = teamBalls(m).filter((b) => b.type === 'eagle'); return e.length >= dn(m, 3, 4) && e.every(made); }) },
  // Money rounds
  'flawless-shawty': { from: RANKED, of: any((m) => { const b = ballsIn(m, roundOf(m, 'special', 'S')); return b.length >= dn(m, 6, 8) && b.every(made); }) },
  'dead-center': { from: RANKED, of: best((m) => ballsIn(m, roundOf(m, 'special', 'M')).filter(made).length, (m) => dn(m, 5, 6)) },
  'long-live': { from: RANKED, of: best((m) => ballsIn(m, roundOf(m, 'special', 'L')).filter(made).length, (m) => dn(m, 5, 6)) },
  'triple-threat': {
    from: RANKED,
    of: any((m) => {
      const sets = {};
      atDist(teamBalls(m), 'L').forEach((b) => { (sets[`${b.ri}.${b.k}`] = sets[`${b.ri}.${b.k}`] || []).push(b); });
      return Object.values(sets).some((s) => s.length >= dn(m, 3, 4) && s.every(made));
    }),
  },
  // Scoring
  'even-steven': { from: RANKED, of: any((m) => isSolo(m) && m.score <= 0) },
  'under-radar': { from: RANKED, of: scoreAt(2, 5) },
  'seeing-red': { from: RANKED, of: scoreAt(5, 9) },
  'lights-out': { from: RANKED, of: scoreAt(8, 12) },
  untouchable: { from: RANKED, of: scoreAt(11, 16) },
  'damage-control': { from: RANKED, of: fewBogeys(4) },
  'keep-it-tidy': { from: RANKED, of: fewBogeys(3) },
  spotless: { from: RANKED, of: fewBogeys(2) },
  'clean-sheet': { from: RANKED, of: fewBogeys(1) },
  immaculate: { from: RANKED, of: any((m) => isDuos(m) && m.ballsKnown && bogeys(teamBalls(m)) === 0) },
  // Beatdowns
  'might-be-him': { from: RANKED, of: marginWin(2, 2) },
  himothy: { from: RANKED, of: marginWin(6, 7) },
  him: { from: RANKED, of: marginWin(9, 10) },
  calculated: { from: RANKED, of: any((m) => m.won && m.margin === 1) },
  // Upsets
  underdog: { from: RANKED, of: beatOne((o) => false) }, // replaced below (needs my Elo)
  'giant-slayer': { from: RANKED, of: beatOne((o) => false) },
  faking: { from: RANKED, of: any((m) => m.lost && m.opponents.some((o) => o.won && Number.isFinite(o.elo) && o.elo <= m.me.elo - 100)) },
  // Long range (Duos: your team's count together)
  downtown: { from: RANKED, of: best((m) => atDist(teamBalls(m), 'L').filter(made).length, 2) },
  sharpshooter: { from: RANKED, of: best((m) => atDist(teamBalls(m), 'L').filter(made).length, 3) },
  sniper: { from: RANKED, of: best((m) => atDist(teamBalls(m), 'L').filter(made).length, 4) },
  iso: { from: RANKED, of: any((m) => atDist(mineOf(m), 'L').some((b) => b.type === 'par' && made(b))) },
  // Clutch
  'not-so-fast': { from: RANKED, of: any(tookLeadInEagle) },
  'wire-to-wire': { from: RANKED, of: any((m) => m.won && (m.ahead || []).length > 0 && m.ahead.every((x) => x >= 3)) },
  regicide: { from: RANKED, of: any((m) => m.won && m.leaders.some((u, i) => i >= 2 && u === m.myUnit && m.leaders[i - 1] && m.leaders[i - 1] !== m.myUnit && m.leaders[i - 2] === m.leaders[i - 1])) },
  comeback: { from: RANKED, of: any((m) => m.won && Math.max(0, ...m.behind) >= 5) },
  'ice-cold': { from: RANKED, of: any((m) => m.won && m.puttOff) },
  smooth: { from: RANKED, of: any((m) => m.ballsKnown && mineOf(m).length > 0 && mineOf(m).every((b) => b.type === 'eagle' || b.putts < 3)) }, // 3 is par on an eagle ball
  'back-from-dead': {
    from: RANKED,
    of: (ms) => {
      const list = ms.filter((m) => !m.bulk);
      const hit = list.some((m, i) => i > 0 && m.won && list[i - 1].lost && m.opponents.some((o) => list[i - 1].opponents.some((p) => p.id === o.id && p.won)));
      return { have: hit ? 1 : 0, need: 1 };
    },
  },
  'sudden-death': { from: RANKED, of: any((m) => m.puttOff) },
  'lights-too-bright': { from: RANKED, of: any((m) => m.lost && m.puttOff) },
  'choke-artist': { from: RANKED, of: count((m) => m.lost && ledIntoEagle(m), 5) },
  'king-clutch': { from: RANKED, of: count(tookLeadInEagle, 5) },
  // Duos & groups
  'two-better': { from: RANKED, of: duoWin() },
  'dynamic-duo': { from: RANKED, of: most((m) => m.partner?.id, (m) => isDuos(m) && m.won, 5) },
  'full-house': { from: RANKED, of: any((m) => m.mode === '3p' && m.won) },
  'pickup-game': { from: RANKED, of: duoWin((m) => m.partner && m.partner.friend === false) },
  'shoulder-burden': { from: RANKED, of: duoWin((m) => m.ballsKnown && partnerScore(m) - myBallsScore(m) >= 3) },
  'lead-the-way': { from: RANKED, of: duoWin((m) => m.leaders.filter((u) => u === m.myUnit).length >= 3) },
  'follow-me': { from: RANKED, of: duoWin((m) => m.partner?.firstRanked) },
  'goose-maverick': { from: RANKED, of: most((m) => m.partner?.id, (m) => isDuos(m) && m.won, 10) },
  'win-forever': { from: RANKED, of: most((m) => m.partner?.id, (m) => isDuos(m) && m.won, 20) },
  scavenger: { from: RANKED, of: duoWin((m) => m.ballsKnown && myBallsScore(m) - partnerScore(m) >= 3) },
  'hit-it-end-it': { from: RANKED, of: any((m) => isDuos(m) && tookLeadInEagle(m)) },
  // The climb
  'fresh-blood': { from: RANKED, of: any(() => true) }, // your first ranked match
  'silver-lining': { from: RANKED, of: has((p) => p.placed) }, // your first rank
  'heart-of-gold': { from: RANKED, of: has((p) => tierAtLeast(p, 'gold')) },
  platinum: { from: RANKED, of: has((p) => tierAtLeast(p, 'platinum')) },
  'diamond-hands': { from: RANKED, of: has((p) => tierAtLeast(p, 'diamond')) },
  'putt-master': { from: RANKED, of: has((p) => tierAtLeast(p, 'master')) },
  // Streaks
  'hat-trick': { from: RANKED, of: streak((m) => m.won, 3) },
  heater: { from: RANKED, of: streak((m) => m.won, 5) },
  dynasty: { from: RANKED, of: streak((m) => m.won, 10) },
  // Career
  'four-of-a-kind': { from: RANKED, of: distinct((m) => (m.won ? [m.course?.id] : []), 4) },
  'stranger-danger': { from: RANKED, of: distinct((m) => m.opponents.map((o) => o.id), 5) },
  'new-faces': { from: RANKED, of: distinct((m) => m.opponents.map((o) => o.id), 10) },
  'social-butterfly': { from: RANKED, of: distinct((m) => m.opponents.map((o) => o.id), 25) },
  'royal-court': { from: RANKED, of: distinct((m) => m.opponents.map((o) => o.id), 50) },
  'triple-digits': { from: RANKED, of: distinct((m) => m.opponents.map((o) => o.id), 100) },
  'iron-man': { from: RANKED, of: count(() => true, 100) },
  'dawn-patrol': { from: RANKED, of: any((m) => Number.isFinite(m.hour) && m.hour < 8) },
  'crown-jewel': {
    from: RANKED,
    // At least 50 ranked matches AND a career ranked win % of 65 or more, both at once. The exact win % decides
    // (65 wins in 100 is in; 64.99% isn't), never a rounded one. Once earned it stays earned (the app keeps it).
    of: (ms) => {
      const list = ms.filter((m) => !m.bulk);
      const n = list.length;
      const wins = list.filter((m) => m.won).length;
      if (n < CROWN_JEWEL.matches) return { have: n, need: CROWN_JEWEL.matches, done: false, label: `${n} / ${CROWN_JEWEL.matches} matches` };
      const ok = wins * 100 >= CROWN_JEWEL.pct * n;
      const pct = (wins / n) * 100;
      return { have: ok ? CROWN_JEWEL.pct : Math.floor(pct * 10) / 10, need: CROWN_JEWEL.pct, done: ok, label: `${pct.toFixed(1)}% / ${CROWN_JEWEL.pct}%` };
    },
  },
  'worthy-opponent': { from: RANKED, of: beatProven(5) },
  'battle-tested': { from: RANKED, of: beatProven(10) },
  'run-the-gauntlet': { from: RANKED, of: beatProven(15) },
  'throne-breaker': { from: RANKED, of: beatProven(25) },
  'king-of-kings': { from: RANKED, of: beatProven(50) },
  // Road trips
  'away-game': { from: RANKED, of: milesWin(50) },
  'fellow-traveler': { from: RANKED, of: milesWin(100) },
  'long-way-home': { from: RANKED, of: milesWin(500) },
  'foreign-soil': { from: RANKED, of: milesWin(1000) },
  northeast: { from: RANKED, of: realmWin('ivy') },
  southeast: { from: RANKED, of: realmWin('magnolia') },
  midwest: { from: RANKED, of: realmWin('plains') },
  southwest: { from: RANKED, of: realmWin('desert') },
  'mountain-west': { from: RANKED, of: realmWin('peaks') },
  'west-coast-region': { from: RANKED, of: realmWin('pacific') },
  'coast-to-coast': { from: RANKED, of: distinct((m) => usWins(m).map((k) => STATE_REALM[k]), 6) },
  // Kingdoms & realms
  'defend-throne': { from: RANKED, of: count((m) => m.won && m.course?.kingdom && m.course.kingdom === m.me.kingdom, 25) },
  'kingdom-hopper': { from: RANKED, of: distinct(usWins, 5) },
  'realm-raider': { from: RANKED, of: count((m) => m.won && m.course?.kingdom && realmOf(m.course.kingdom) !== realmOf(m.me.kingdom), 10) },
  conqueror: { from: RANKED, of: distinct(usWins, 15) },
  'high-king': { from: RANKED, of: distinct(usWins, 35) },
  'fifty-crowns': { from: RANKED, of: distinct(usWins, 50) },
  'field-trip': { from: RANKED, of: count((m) => m.won && m.course?.kingdom === m.me.kingdom && m.course && !m.course.home, 5) },
  'home-turf': { from: RANKED, of: count((m) => m.won && m.course?.kingdom === m.me.kingdom && m.course && !m.course.home, 10) },
  // Milestones (your own balls; bulk test records count)
  'birdie-100': { from: RANKED, of: careerBalls((b) => b.type === 'birdie' && made(b), 100) },
  'birdie-500': { from: RANKED, of: careerBalls((b) => b.type === 'birdie' && made(b), 500) },
  'birdie-1000': { from: RANKED, of: careerBalls((b) => b.type === 'birdie' && made(b), 1000) },
  'par-100': { from: RANKED, of: careerBalls((b) => b.type === 'par' && made(b), 100) },
  'par-500': { from: RANKED, of: careerBalls((b) => b.type === 'par' && made(b), 500) },
  'short-250': { from: RANKED, of: careerBalls((b) => b.d === 'S' && made(b), 250) },
  'medium-250': { from: RANKED, of: careerBalls((b) => b.d === 'M' && made(b), 250) },
  'long-100': { from: RANKED, of: careerBalls((b) => b.d === 'L' && made(b), 100) },
  'eagle-10': { from: RANKED, of: careerBalls((b) => b.type === 'eagle' && made(b), 10) },
  botanist: { from: ALL, of: (ms, p) => ({ have: careerBalls(goodBall, 0)(ms).have + (p.compassGood || 0), need: 500 }) },
  greensreader: { from: ALL, of: (ms, p) => ({ have: careerBalls(goodBall, 0)(ms).have + (p.compassGood || 0), need: 1000 }) },
  'master-gardener': { from: ALL, of: (ms, p) => ({ have: careerBalls(goodBall, 0)(ms).have + (p.compassGood || 0), need: 5000 }) },
  // Crown vs. crown
  'royal-rivalry': { from: RANKED, of: any((m) => beaten(m).some((o) => o.ruler === other(m))) },
  'court-of-rivals': { from: RANKED, of: distinct((m) => beaten(m).filter((o) => o.ruler === other(m)).map((o) => o.id), 10) },
  usurper: { from: RANKED, of: any((m) => beaten(m).some((o) => o.ruler === other(m) && tierOf(o.elo) !== null && tierOf(m.me.elo) !== null && tierOf(o.elo) - tierOf(m.me.elo) >= 2)) },
  'mixed-court': { from: RANKED, of: any((m) => m.mode === '3p' && m.won && m.opponents.some((o) => o.ruler === 'king') && m.opponents.some((o) => o.ruler === 'queen')) },
  'royal-couple': { from: RANKED, of: duoWin((m) => m.partner?.ruler === other(m)) },
  'power-couple': { from: RANKED, of: count((m) => isDuos(m) && m.won && m.partner?.ruler === other(m), 25) },
  'royal-wedding': { from: RANKED, of: most((m) => m.partner?.id, (m) => isDuos(m) && m.won && m.partner?.ruler === other(m), 10) },
  brotherhood: { from: RANKED, of: duoWin((m) => m.partner?.ruler === mine(m)) }, // Sisterhood for a Queen
  'battle-of-crowns': { from: RANKED, of: duoWin((m) => m.partner?.ruler === other(m) && m.opponents.length === 2 && m.opponents.every((o) => o.ruler === mine(m))) },
  'ruler-of-realm': { from: RANKED, of: has((p) => p.kingMonth) },
  // Royals from afar
  'royal-visit': { from: RANKED, of: any((m) => m.opponents.some((o) => o.ruler === other(m) && o.kingdom && o.kingdom !== m.me.kingdom)) },
  'royal-tour': { from: RANKED, of: any((m) => m.opponents.some((o) => o.ruler === other(m) && o.kingdom && realmOf(o.kingdom) !== realmOf(m.me.kingdom))) },
  'foreign-royalty': { from: RANKED, of: any((m) => m.opponents.some((o) => o.ruler === other(m) && o.country && o.country !== m.me.country)) },
  'arranged-marriage': { from: RANKED, of: duoWin((m) => m.partner?.country && m.partner.country !== m.me.country) },
  // Cross-suit
  'times-up': { from: RANKED, of: ruler('king', 'spades') },
  checkmate: { from: RANKED, of: ruler('queen', 'spades') },
  'skipped-beat': { from: RANKED, of: ruler('king', 'hearts') },
  'off-with-her-head': { from: RANKED, of: ruler('queen', 'hearts') },
  'last-call': { from: RANKED, of: ruler('king', 'clubs') },
  'sour-lemonade': { from: RANKED, of: ruler('queen', 'clubs') },
  'cracked-ice': { from: RANKED, of: ruler('king', 'diamonds') },
  'delete-footage': { from: RANKED, of: ruler('queen', 'diamonds') },
  'house-divided': { from: RANKED, of: any((m) => beaten(m).some((o) => o.suit && o.suit === m.me.house)) },
  'suit-wars': { from: RANKED, of: distinct((m) => beaten(m).filter((o) => o.suit && m.me.house && RED.has(o.suit) !== RED.has(m.me.house)).map((o) => o.id), 5) },
  'matching-suits': { from: RANKED, of: duoWin((m) => m.partner?.ruler === other(m) && m.partner.suit && m.partner.suit === m.me.house) },
  'royal-sweep': { from: RANKED, of: distinct((m) => beaten(m).filter((o) => o.ruler && o.suit).map((o) => `${o.ruler}-${o.suit}`), 8) },
  // Card collecting
  'starting-hand': { from: ALL, of: fromProfile((p) => p.cardsUp, 4) },
  'card-shark': { from: ALL, of: fromProfile((p) => p.cardsUp, 8) },
  'court-cards': { from: ALL, of: fromProfile((p) => p.cardsUp, 12) },
  'stacked-deck': { from: ALL, of: fromProfile((p) => p.cardsUp, 16) },
  'house-of-cards': { from: ALL, of: fromProfile((p) => p.cardsUp, 32) },
  'suited-up': { from: ALL, of: fromProfile((p) => breakdown(p.cards).bestHouse, 8) },
  'kings-court': { from: ALL, of: fromProfile((p) => breakdown(p.cards).kings, 16) },
  'queens-court': { from: ALL, of: fromProfile((p) => breakdown(p.cards).queens, 16) },
};
// Upsets: beat someone rated well above you.
RULES.underdog.of = any((m) => beaten(m).some((o) => Number.isFinite(o.elo) && Number.isFinite(m.me.elo) && o.elo - m.me.elo >= 200 && o.elo - m.me.elo < 400));
RULES['giant-slayer'].of = any((m) => beaten(m).some((o) => Number.isFinite(o.elo) && Number.isFinite(m.me.elo) && o.elo - m.me.elo >= 400));
// House Loyalty: days in a House (worked out in app.js, passed in as profile.loyal).
const LOYALTY_IDS = ['dress-code', 'inner-circle', 'old-money', 'founders-portrait', 'legacy', 'heartbeat', 'bleed-red', 'heartbreaker', 'heart-of-house', 'lionheart',
  'island-time', 'golden-hour', 'four-leaf', 'endless-summer', 'paradise-found', 'rough-cut', 'iced-out', 'under-pressure', 'brilliant-cut', 'priceless'];
LOYALTY_IDS.forEach((id) => { RULES[id] = { from: ALL, of: loyal(id) }; });

function tierAtLeast(p, key) {
  const want = TIERS.findIndex((t) => t.key === key);
  const got = TIERS.findIndex((t) => t.key === p.bestTier);
  return got >= 0 && got >= want;
}

/** What a conquest needs that local games can't give yet (shown in test mode). */
export const NEEDS_SERVER = new Set([
  'underdog', 'giant-slayer', 'faking', 'pickup-game', 'follow-me', 'fresh-blood', 'silver-lining', 'heart-of-gold', 'platinum', 'diamond-hands', 'putt-master',
  'four-of-a-kind', 'worthy-opponent', 'battle-tested', 'run-the-gauntlet', 'throne-breaker', 'king-of-kings', 'away-game', 'fellow-traveler', 'long-way-home',
  'foreign-soil', 'northeast', 'southeast', 'midwest', 'southwest', 'mountain-west', 'west-coast-region', 'coast-to-coast', 'defend-throne', 'kingdom-hopper',
  'realm-raider', 'conqueror', 'high-king', 'fifty-crowns', 'field-trip', 'home-turf', 'court-of-rivals', 'usurper', 'ruler-of-realm', 'royal-visit',
  'royal-tour', 'foreign-royalty', 'arranged-marriage', 'house-divided', 'suit-wars', 'matching-suits',
]);

const EMPTY_PROFILE = { placed: false, bestTier: null, cardsUp: 0, cards: new Set(), loyal: new Set(), kingMonth: false, compass: new Set(), compassGood: 0 };
const byDate = (a, b) => (a.date || 0) - (b.date || 0) || String(a.id).localeCompare(String(b.id));

/**
 * Progress on every conquest. `matches`: match records (any order). Returns { [id]: { have, need, done } }.
 * `asRanked`: test mode, count every record as ranked (casual-only conquests then have nothing to count).
 */
export function evaluate(matches, profile = {}, { asRanked = false } = {}) {
  const p = { ...EMPTY_PROFILE, ...profile };
  // The same match counts once, however many times its record arrives (server and phone, or a resend).
  const seen = new Set();
  const ms = [...matches].filter((m) => !m.id || (seen.has(m.id) ? false : seen.add(m.id))).sort(byDate)
    .map((m) => (asRanked ? { ...m, ranked: true } : m));
  const pools = { [RANKED]: ms.filter((m) => m.ranked), [CASUAL]: ms.filter((m) => !m.ranked), [ALL]: ms };
  const out = {};
  for (const [id, rule] of Object.entries(RULES)) {
    const { have, need, done, label } = rule.of(pools[rule.from], p);
    out[id] = { have: Math.min(have, need), need, done: done ?? have >= need, ...(label ? { label } : {}) };
  }
  return out;
}

// ---------- local games → match records ----------
/**
 * One finished local game, from `meId`'s side (a person id). Null when the game isn't finished, was ended early,
 * or `meId` didn't play. `extra` adds what the server knows (opponents' details, course, ranked).
 */
export function matchFromGame(g, meId, extra = {}) {
  if (!g || g.status !== 'done' || g.endedEarly) return null;
  const coop = R.isCoop(g);
  const myUnit = coop ? Object.keys(g.teams).find((t) => g.teams[t].some((p) => p.id === meId)) : g.players.find((p) => p.id === meId)?.id;
  if (!myUnit) return null;
  const defs = R.stagesFor(g);
  const n = g.stages.length;
  const t = R.totals(g);
  const mine = t[myUnit];
  const others = g.players.filter((p) => p.id !== myUnit).map((p) => t[p.id]);
  const won = g.winnerId === myUnit;
  const winnerTotal = g.winnerId ? t[g.winnerId] : Math.min(...Object.values(t));
  const balls = [];
  let ballsKnown = true;
  g.stages.forEach((st, ri) => {
    const def = R.stageDef(st);
    (st.entries[myUnit] || []).forEach((e, k) => {
      if (!e || e.mode === 'quick' || !Array.isArray(e.balls)) { ballsKnown = false; return; }
      const types = R.ballTypes(def, e.balls.length);
      const d = def.kind === 'eagle' ? 'E' : def.sets[k] || def.sets[0];
      e.balls.forEach((putts, j) => {
        if (!Number.isInteger(putts)) { ballsKnown = false; return; }
        balls.push({ ri, k, d, type: R.typeAt(types, j), putts, mine: coop ? R.ballOwner(g, ri, myUnit, k, j) === meId : true });
      });
    });
  });
  const leaders = [];
  const behind = [];
  const ahead = [];
  for (let i = 0; i < n; i++) {
    leaders.push(R.outrightLeader(g, i));
    const ti = R.totals(g, i);
    behind.push(ti[myUnit] - Math.min(...Object.values(ti)));
    ahead.push(Math.min(...Object.entries(ti).filter(([u]) => u !== myUnit).map(([, t]) => t)) - ti[myUnit]);
  }
  const cards = g.cards || {};
  const person = (p) => ({ id: p.id, name: p.name || '', ruler: cards[p.id]?.ruler || null, suit: cards[p.id]?.suit || null, elo: null, rankedWins: null, kingdom: null, country: null, friend: null });
  const opponents = coop
    ? Object.keys(g.teams).filter((u) => u !== myUnit).flatMap((u) => g.teams[u].map((p) => ({ ...person(p), won: g.winnerId === u })))
    : g.players.filter((p) => p.id !== myUnit).map((p) => ({ ...person(p), won: g.winnerId === p.id }));
  const mate = coop ? g.teams[myUnit].find((p) => p.id !== meId) : null;
  const when = Date.parse(g.date) || 0;
  return {
    id: g.id,
    date: when,
    ranked: Boolean(g.ranked),
    mode: coop ? 'duos' : g.players.length > 2 ? '3p' : 'h2h',
    won,
    lost: Boolean(g.winnerId) && !won,
    margin: won ? (g.puttOff ? 0 : Math.min(...others) - mine) : mine - winnerTotal,
    score: mine,
    puttOff: Boolean(g.puttOff),
    ballsKnown,
    rounds: defs.slice(0, n).map((d) => ({ kind: d.kind, d: d.kind === 'special' ? d.sets[0] : null })),
    balls,
    leaders,
    myUnit,
    behind,
    ahead,
    opponents,
    partner: mate ? { ...person(mate), firstRanked: null } : null,
    me: { elo: null, house: null, ruler: null, kingdom: null, country: null },
    course: g.course ? { id: String(g.course).trim().toLowerCase(), kingdom: null, country: null, miles: null, home: null } : null,
    hour: when ? new Date(when).getHours() : null,
    ...extra,
  };
}

/** Compass Putt sessions → the tees where `meId` made a Long putt, and balls in for par or better. */
export function compassFrom(sessions, meId) {
  const tees = new Set();
  let good = 0;
  const names = ['north', 'east', 'south', 'west'];
  for (const q of sessions || []) {
    const mine = q.tees && q.tees[meId];
    if (!mine) continue;
    Object.entries(mine).forEach(([d, byTee]) => (byTee || []).forEach((balls, ti) => (balls || []).forEach((putts) => {
      if (!Number.isInteger(putts)) return;
      if (putts <= 2) good++; // every Compass Putt ball is a birdie ball: in on the 2nd putt is par
      if (d === 'L' && putts === 1) tees.add(names[ti]);
    })));
  }
  return { compass: tees, compassGood: good };
}

// ---------- test records ----------
const STATES = Object.keys(STATE_REALM);
const SUITS = ['spades', 'hearts', 'clubs', 'diamonds'];
const DECKS = ['white', 'brown', 'black', 'eastasian']; // the four decks (looks) every card comes in
let seq = 0;
const tid = (p) => `${p}-${Date.now().toString(36)}-${(seq++).toString(36)}`;

/**
 * A plain ranked match to build test records from: a loss at +7 with no first-putt makes, a bogey on every set
 * and one 3-putt on a Long ball, so on its own it earns nothing. `o` overrides any field.
 */
export function testMatch(o = {}) {
  const mode = o.mode || 'h2h';
  const duos = mode === 'duos';
  const rounds = [{ kind: 'special', d: 'S' }, { kind: 'special', d: 'M' }, { kind: 'special', d: 'L' }, { kind: 'eagle', d: null }];
  const balls = [];
  rounds.forEach((r, ri) => {
    if (r.kind === 'eagle') {
      (duos ? [3, 3, 3, 4] : [3, 3, 4]).forEach((putts, j) => balls.push({ ri, k: 0, d: 'E', type: 'eagle', putts, mine: !duos || j < 2 }));
      return;
    }
    [0, 1].forEach((k) => (duos ? ['birdie', 'birdie', 'birdie', 'par'] : ['birdie', 'birdie', 'par']).forEach((type, j) => {
      balls.push({ ri, k, d: r.d, type, putts: 2, mine: !duos || (k === 0 ? j < 2 : j >= 2) });
    }));
  });
  balls.find((b) => b.ri === 2 && b.k === 1 && b.mine && b.type === 'birdie').putts = 3; // the 3-putt (on a Long ball: eagle 3-putts are par)
  const opp = (i) => ({ id: `opp-${i}`, ruler: 'king', suit: 'spades', elo: 1450, rankedWins: 0, kingdom: 'FL', country: 'US', friend: true, won: !o.won });
  return {
    id: tid('t'),
    date: Date.now() + seq,
    ranked: true,
    mode,
    won: false,
    lost: true,
    margin: 3,
    score: 7,
    puttOff: false,
    ballsKnown: true,
    rounds,
    balls,
    leaders: ['them', 'them', 'them', 'them'],
    myUnit: 'me',
    behind: [1, 2, 2, 3].map((x) => Math.min(x, 2)),
    ahead: [-1, -2, -2, -2],
    opponents: mode === 'h2h' ? [opp(1)] : [opp(1), opp(2)],
    partner: duos ? { id: 'mate-1', ruler: 'king', suit: 'hearts', country: 'US', friend: true, firstRanked: false } : null,
    me: { elo: 1450, house: 'hearts', ruler: 'king', kingdom: 'FL', country: 'US' },
    course: { id: 'home-course', kingdom: 'FL', country: 'US', miles: 0, home: true },
    hour: 15,
    ...o,
  };
}
// A plain win: by 2, level after Round 1, leading only after Rounds 3 and 4 (so no crown-taking conquest on its own).
const win = (o = {}) => testMatch({ won: true, lost: false, margin: 2, score: 1, leaders: [null, 'them', 'me', 'me'], behind: [0, 1, 0, 0], ahead: [0, -1, 1, 2], ...o, opponents: (o.opponents || testMatch({ mode: o.mode }).opponents).map((p) => ({ ...p, won: false })) });
const loss = (o = {}) => testMatch(o);
const setPutts = (m, test, putts) => { m.balls.forEach((b) => { if (test(b)) b.putts = putts; }); return m; };
const bulk = (balls) => ({ id: tid('bulk'), date: Date.now() + seq++, ranked: true, bulk: true, mode: 'h2h', balls, rounds: [], leaders: [], behind: [], opponents: [], me: {} });
const many = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const oppAt = (i, extra = {}) => ({ id: `rival-${i}`, ruler: i % 2 ? 'queen' : 'king', suit: SUITS[i % 4], elo: 1450, rankedWins: 1, kingdom: STATES[i % STATES.length], country: 'US', friend: true, won: false, ...extra });
const cleanSolo = (bogeyCount) => { const m = win({ score: -3 }); setPutts(m, () => true, 1); setPutts(m, (b) => b.type === 'eagle', 3); m.balls.filter((b) => b.d !== 'E').slice(0, bogeyCount).forEach((b) => { b.putts = b.type === 'par' ? 2 : 3; }); return m; };

/**
 * Test records (and profile facts) that earn each conquest, for the automated checks and test mode's
 * "Simulate a match that earns this". Each returns { matches, profile }.
 */
export const EXAMPLES = {
  north: () => ({ profile: { compass: new Set(['north']) } }),
  west: () => ({ profile: { compass: new Set(['west']) } }),
  east: () => ({ profile: { compass: new Set(['east']) } }),
  south: () => ({ profile: { compass: new Set(['south']) } }),
  'compass-rose': () => ({ profile: { compass: new Set(['north', 'east', 'south', 'west']) } }),
  'built-for-this': () => ({ matches: [win()] }),
  'off-the-record': () => ({ matches: [win({ ranked: false })] }),
  'big-wings': () => ({ matches: [loss({ balls: eagleBalls([1, 3, 4]) })] }),
  'birds-of-prey': () => ({ matches: [loss({ balls: eagleBalls([1, 1, 4]) })] }),
  'king-of-skies': () => ({ matches: [loss({ balls: eagleBalls([1, 1, 1]) })] }),
  'flawless-shawty': () => ({ matches: [setPutts(loss(), (b) => b.d === 'S', 1)] }),
  'dead-center': () => ({ matches: [setPutts(loss(), (b) => b.d === 'M' && !(b.k === 1 && b.type === 'par'), 1)] }),
  'long-live': () => ({ matches: [setPutts(loss(), (b) => b.d === 'L' && !(b.k === 1 && b.type === 'par'), 1)] }),
  'triple-threat': () => ({ matches: [setPutts(loss(), (b) => b.d === 'L' && b.k === 0, 1)] }),
  'even-steven': () => ({ matches: [loss({ score: 0 })] }),
  'under-radar': () => ({ matches: [loss({ score: -2 })] }),
  'seeing-red': () => ({ matches: [loss({ score: -5 })] }),
  'lights-out': () => ({ matches: [loss({ score: -8 })] }),
  untouchable: () => ({ matches: [loss({ score: -11 })] }),
  'damage-control': () => ({ matches: [cleanSolo(3)] }),
  'keep-it-tidy': () => ({ matches: [cleanSolo(2)] }),
  spotless: () => ({ matches: [cleanSolo(1)] }),
  'clean-sheet': () => ({ matches: [cleanSolo(0)] }),
  immaculate: () => { const m = loss({ mode: 'duos' }); setPutts(m, (b) => b.type !== 'eagle', 1); setPutts(m, (b) => b.type === 'eagle', 3); return { matches: [m] }; },
  'might-be-him': () => ({ matches: [win({ margin: 2 })] }),
  himothy: () => ({ matches: [win({ margin: 6 })] }),
  him: () => ({ matches: [win({ margin: 9 })] }),
  calculated: () => ({ matches: [win({ margin: 1 })] }),
  underdog: () => ({ matches: [win({ opponents: [oppAt(1, { elo: 1650 })] })] }),
  'giant-slayer': () => ({ matches: [win({ opponents: [oppAt(1, { elo: 1850 })] })] }),
  faking: () => ({ matches: [loss({ opponents: [{ ...oppAt(1, { elo: 1350 }), won: true }] })] }),
  downtown: () => ({ matches: [setPutts(loss(), (b) => b.d === 'L' && b.k === 0 && b.type === 'birdie', 1)] }),
  sharpshooter: () => ({ matches: [setPutts(loss(), (b) => b.d === 'L' && b.k === 0, 1)] }),
  sniper: () => ({ matches: [setPutts(loss(), (b) => b.d === 'L' && b.type === 'birdie', 1)] }),
  iso: () => ({ matches: [setPutts(loss(), (b) => b.d === 'L' && b.type === 'par' && b.k === 0, 1)] }),
  'not-so-fast': () => ({ matches: [win({ leaders: ['them', 'them', 'them', 'me'] })] }),
  'wire-to-wire': () => ({ matches: [win({ margin: 4, leaders: ['me', 'me', 'me', 'me'], ahead: [3, 4, 3, 4] })] }),
  regicide: () => ({ matches: [win({ leaders: ['them', 'them', 'me', 'me'] })] }),
  comeback: () => ({ matches: [win({ behind: [5, 1, 0, 0], leaders: ['them', 'them', 'me', 'me'] })] }),
  'ice-cold': () => ({ matches: [win({ puttOff: true, margin: 0 })] }),
  smooth: () => ({ matches: [setPutts(loss(), (b) => b.putts >= 3 && b.type !== 'eagle', 2)] }),
  'back-from-dead': () => { const a = loss({ opponents: [{ ...oppAt(7), won: true }] }); const b = win({ opponents: [oppAt(7)] }); b.date = a.date + 1; return { matches: [a, b] }; },
  'sudden-death': () => ({ matches: [loss({ puttOff: true, margin: 0 })] }),
  'lights-too-bright': () => ({ matches: [loss({ puttOff: true, margin: 0 })] }),
  'choke-artist': () => ({ matches: many(5, () => loss({ leaders: ['me', 'me', 'me', 'them'] })) }),
  'king-clutch': () => ({ matches: many(5, () => win({ leaders: ['them', 'them', 'them', 'me'] })) }),
  'two-better': () => ({ matches: [win({ mode: 'duos' })] }),
  'dynamic-duo': () => ({ matches: many(5, () => win({ mode: 'duos' })) }),
  'full-house': () => ({ matches: [win({ mode: '3p' })] }),
  'pickup-game': () => ({ matches: [win({ mode: 'duos', partner: { id: 'stranger', ruler: 'king', suit: 'clubs', country: 'US', friend: false } })] }),
  'shoulder-burden': () => { const m = win({ mode: 'duos' }); setPutts(m, (b) => b.mine && b.type === 'birdie' && b.d !== 'E', 1); return { matches: [m] }; },
  'lead-the-way': () => ({ matches: [win({ mode: 'duos', leaders: ['them', 'me', 'me', 'me'] })] }),
  'follow-me': () => ({ matches: [win({ mode: 'duos', partner: { id: 'rookie', ruler: 'king', suit: 'clubs', country: 'US', friend: true, firstRanked: true } })] }),
  'goose-maverick': () => ({ matches: many(10, () => win({ mode: 'duos' })) }),
  'win-forever': () => ({ matches: many(20, () => win({ mode: 'duos' })) }),
  scavenger: () => { const m = win({ mode: 'duos' }); setPutts(m, (b) => !b.mine && b.type === 'birdie' && b.d !== 'E', 1); return { matches: [m] }; },
  'hit-it-end-it': () => ({ matches: [win({ mode: 'duos', leaders: ['them', 'them', 'them', 'me'] })] }),
  'fresh-blood': () => ({ matches: [loss()] }),
  'silver-lining': () => ({ profile: { placed: true } }),
  'heart-of-gold': () => ({ profile: { placed: true, bestTier: 'gold' } }),
  platinum: () => ({ profile: { placed: true, bestTier: 'platinum' } }),
  'diamond-hands': () => ({ profile: { placed: true, bestTier: 'diamond' } }),
  'putt-master': () => ({ profile: { placed: true, bestTier: 'master' } }),
  'hat-trick': () => ({ matches: many(3, () => win()) }),
  heater: () => ({ matches: many(5, () => win()) }),
  dynasty: () => ({ matches: many(10, () => win()) }),
  'four-of-a-kind': () => ({ matches: many(4, (i) => win({ course: { id: `course-${i}`, kingdom: 'FL', country: 'US', miles: 5, home: false } })) }),
  'stranger-danger': () => ({ matches: many(5, (i) => loss({ opponents: [{ ...oppAt(i), won: true }] })) }),
  'new-faces': () => ({ matches: many(10, (i) => loss({ opponents: [{ ...oppAt(i), won: true }] })) }),
  'social-butterfly': () => ({ matches: many(25, (i) => loss({ opponents: [{ ...oppAt(i), won: true }] })) }),
  'royal-court': () => ({ matches: many(50, (i) => loss({ opponents: [{ ...oppAt(i), won: true }] })) }),
  'triple-digits': () => ({ matches: many(100, (i) => loss({ opponents: [{ ...oppAt(i), won: true }] })) }),
  'iron-man': () => ({ matches: many(100, () => loss()) }),
  'dawn-patrol': () => ({ matches: [loss({ hour: 7 })] }),
  'crown-jewel': () => ({ matches: [...many(35, () => win()), ...many(15, () => loss())] }), // 70% over 50
  'worthy-opponent': () => ({ matches: many(5, (i) => win({ opponents: [oppAt(i)] })) }),
  'battle-tested': () => ({ matches: many(10, (i) => win({ opponents: [oppAt(i)] })) }),
  'run-the-gauntlet': () => ({ matches: many(15, (i) => win({ opponents: [oppAt(i)] })) }),
  'throne-breaker': () => ({ matches: many(25, (i) => win({ opponents: [oppAt(i)] })) }),
  'king-of-kings': () => ({ matches: many(50, (i) => win({ opponents: [oppAt(i)] })) }),
  'away-game': () => ({ matches: [win({ course: { id: 'away', kingdom: 'FL', country: 'US', miles: 60, home: false } })] }),
  'fellow-traveler': () => ({ matches: [win({ course: { id: 'away', kingdom: 'GA', country: 'US', miles: 150, home: false } })] }),
  'long-way-home': () => ({ matches: [win({ course: { id: 'away', kingdom: 'TX', country: 'US', miles: 900, home: false } })] }),
  'foreign-soil': () => ({ matches: [win({ course: { id: 'away', kingdom: 'CA', country: 'US', miles: 2200, home: false } })] }),
  northeast: () => ({ matches: [win({ course: { id: 'ny', kingdom: 'NY', country: 'US', miles: 1000, home: false } })] }),
  southeast: () => ({ matches: [win({ course: { id: 'ga', kingdom: 'GA', country: 'US', miles: 300, home: false } })] }),
  midwest: () => ({ matches: [win({ course: { id: 'oh', kingdom: 'OH', country: 'US', miles: 900, home: false } })] }),
  southwest: () => ({ matches: [win({ course: { id: 'tx', kingdom: 'TX', country: 'US', miles: 1000, home: false } })] }),
  'mountain-west': () => ({ matches: [win({ course: { id: 'co', kingdom: 'CO', country: 'US', miles: 1700, home: false } })] }),
  'west-coast-region': () => ({ matches: [win({ course: { id: 'ca', kingdom: 'CA', country: 'US', miles: 2200, home: false } })] }),
  'coast-to-coast': () => ({ matches: ['NY', 'GA', 'OH', 'TX', 'CO', 'CA'].map((k) => win({ course: { id: k, kingdom: k, country: 'US', miles: 999, home: false } })) }),
  'defend-throne': () => ({ matches: many(25, () => win()) }),
  'kingdom-hopper': () => ({ matches: STATES.slice(0, 5).map((k) => win({ course: { id: k, kingdom: k, country: 'US', miles: 500, home: false } })) }),
  'realm-raider': () => ({ matches: many(10, () => win({ course: { id: 'tx', kingdom: 'TX', country: 'US', miles: 1000, home: false } })) }),
  conqueror: () => ({ matches: STATES.slice(0, 15).map((k) => win({ course: { id: k, kingdom: k, country: 'US', miles: 500, home: false } })) }),
  'high-king': () => ({ matches: STATES.slice(0, 35).map((k) => win({ course: { id: k, kingdom: k, country: 'US', miles: 500, home: false } })) }),
  'fifty-crowns': () => ({ matches: STATES.map((k) => win({ course: { id: k, kingdom: k, country: 'US', miles: 500, home: false } })) }),
  'field-trip': () => ({ matches: many(5, () => win({ course: { id: 'other-fl', kingdom: 'FL', country: 'US', miles: 30, home: false } })) }),
  'home-turf': () => ({ matches: many(10, () => win({ course: { id: 'other-fl', kingdom: 'FL', country: 'US', miles: 30, home: false } })) }),
  'birdie-100': () => ({ matches: [bulk(many(100, () => ({ d: 'S', type: 'birdie', putts: 1, mine: true })))] }),
  'birdie-500': () => ({ matches: [bulk(many(500, () => ({ d: 'S', type: 'birdie', putts: 1, mine: true })))] }),
  'birdie-1000': () => ({ matches: [bulk(many(1000, () => ({ d: 'S', type: 'birdie', putts: 1, mine: true })))] }),
  'par-100': () => ({ matches: [bulk(many(100, () => ({ d: 'M', type: 'par', putts: 1, mine: true })))] }),
  'par-500': () => ({ matches: [bulk(many(500, () => ({ d: 'M', type: 'par', putts: 1, mine: true })))] }),
  'short-250': () => ({ matches: [bulk(many(250, () => ({ d: 'S', type: 'birdie', putts: 1, mine: true })))] }),
  'medium-250': () => ({ matches: [bulk(many(250, () => ({ d: 'M', type: 'birdie', putts: 1, mine: true })))] }),
  'long-100': () => ({ matches: [bulk(many(100, () => ({ d: 'L', type: 'birdie', putts: 1, mine: true })))] }),
  'eagle-10': () => ({ matches: [bulk(many(10, () => ({ d: 'E', type: 'eagle', putts: 1, mine: true })))] }),
  botanist: () => ({ matches: [bulk(many(500, () => ({ d: 'S', type: 'birdie', putts: 2, mine: true })))] }),
  greensreader: () => ({ matches: [bulk(many(1000, () => ({ d: 'S', type: 'birdie', putts: 2, mine: true })))] }),
  'master-gardener': () => ({ matches: [bulk(many(5000, () => ({ d: 'S', type: 'birdie', putts: 2, mine: true })))] }),
  'royal-rivalry': () => ({ matches: [win({ opponents: [oppAt(1)] })] }),
  'court-of-rivals': () => ({ matches: many(10, (i) => win({ opponents: [oppAt(2 * i + 1)] })) }),
  usurper: () => ({ matches: [win({ opponents: [oppAt(1, { elo: 1780 })] })] }),
  'mixed-court': () => ({ matches: [win({ mode: '3p', opponents: [oppAt(0), oppAt(1)] })] }),
  'royal-couple': () => ({ matches: [win({ mode: 'duos', partner: { id: 'queen-mate', ruler: 'queen', suit: 'clubs', country: 'US', friend: true } })] }),
  'power-couple': () => ({ matches: many(25, (i) => win({ mode: 'duos', partner: { id: `queen-${i}`, ruler: 'queen', suit: 'clubs', country: 'US', friend: true } })) }),
  'royal-wedding': () => ({ matches: many(10, () => win({ mode: 'duos', partner: { id: 'queen-mate', ruler: 'queen', suit: 'clubs', country: 'US', friend: true } })) }),
  brotherhood: () => ({ matches: [win({ mode: 'duos' })] }),
  'battle-of-crowns': () => ({ matches: [win({ mode: 'duos', partner: { id: 'queen-mate', ruler: 'queen', suit: 'clubs', country: 'US', friend: true }, opponents: [oppAt(0), oppAt(2)] })] }),
  'ruler-of-realm': () => ({ profile: { kingMonth: true } }),
  'royal-visit': () => ({ matches: [loss({ opponents: [{ ...oppAt(1, { kingdom: 'GA' }), won: true }] })] }),
  'royal-tour': () => ({ matches: [loss({ opponents: [{ ...oppAt(1, { kingdom: 'TX' }), won: true }] })] }),
  'foreign-royalty': () => ({ matches: [loss({ opponents: [{ ...oppAt(1, { kingdom: 'GB-fife', country: 'GB' }), won: true }] })] }),
  'arranged-marriage': () => ({ matches: [win({ mode: 'duos', partner: { id: 'abroad', ruler: 'king', suit: 'clubs', country: 'GB', friend: true } })] }),
  'times-up': () => ({ matches: [win({ opponents: [oppAt(0, { ruler: 'king', suit: 'spades' })] })] }),
  checkmate: () => ({ matches: [win({ opponents: [oppAt(0, { ruler: 'queen', suit: 'spades' })] })] }),
  'skipped-beat': () => ({ matches: [win({ opponents: [oppAt(0, { ruler: 'king', suit: 'hearts' })] })] }),
  'off-with-her-head': () => ({ matches: [win({ opponents: [oppAt(0, { ruler: 'queen', suit: 'hearts' })] })] }),
  'last-call': () => ({ matches: [win({ opponents: [oppAt(0, { ruler: 'king', suit: 'clubs' })] })] }),
  'sour-lemonade': () => ({ matches: [win({ opponents: [oppAt(0, { ruler: 'queen', suit: 'clubs' })] })] }),
  'cracked-ice': () => ({ matches: [win({ opponents: [oppAt(0, { ruler: 'king', suit: 'diamonds' })] })] }),
  'delete-footage': () => ({ matches: [win({ opponents: [oppAt(0, { ruler: 'queen', suit: 'diamonds' })] })] }),
  'house-divided': () => ({ matches: [win({ opponents: [oppAt(0, { suit: 'hearts' })] })] }),
  'suit-wars': () => ({ matches: many(5, (i) => win({ opponents: [oppAt(i, { suit: i % 2 ? 'spades' : 'clubs' })] })) }),
  'matching-suits': () => ({ matches: [win({ mode: 'duos', partner: { id: 'queen-mate', ruler: 'queen', suit: 'hearts', country: 'US', friend: true } })] }),
  'royal-sweep': () => ({ matches: many(8, (i) => win({ opponents: [oppAt(i, { ruler: i < 4 ? 'king' : 'queen', suit: SUITS[i % 4] })] })) }),
  'starting-hand': () => ({ profile: { cardsUp: 4 } }),
  'card-shark': () => ({ profile: { cardsUp: 8 } }),
  'court-cards': () => ({ profile: { cardsUp: 12 } }),
  'stacked-deck': () => ({ profile: { cardsUp: 16 } }),
  'house-of-cards': () => ({ profile: { cardsUp: 32 } }),
  'suited-up': () => ({ profile: { cards: new Set(['king', 'queen'].flatMap((r) => DECKS.map((d) => `${r}-hearts-${d}`))) } }),
  'kings-court': () => ({ profile: { cards: new Set(SUITS.flatMap((h) => DECKS.map((d) => `king-${h}-${d}`))) } }),
  'queens-court': () => ({ profile: { cards: new Set(SUITS.flatMap((h) => DECKS.map((d) => `queen-${h}-${d}`))) } }),
};
LOYALTY_IDS.forEach((id) => { EXAMPLES[id] = () => ({ profile: { loyal: new Set([id]) } }); });

function eagleBalls(putts) {
  const m = testMatch();
  let j = 0;
  return m.balls.map((b) => (b.type === 'eagle' ? { ...b, putts: putts[j++] } : b));
}

/** Career counts of balls: test mode can jump these to one short. */
export const CAREER_COUNTS = new Set(['birdie-100', 'birdie-500', 'birdie-1000', 'par-100', 'par-500', 'short-250', 'medium-250', 'long-100', 'eagle-10', 'botanist', 'greensreader', 'master-gardener']);
/** Test records that bring a career count to one short of `id` (null for conquests that aren't counts). */
export function oneShort(id, progress) {
  const p = progress[id];
  if (!p || p.done || !CAREER_COUNTS.has(id)) return null;
  const ex = EXAMPLES[id]().matches[0];
  const each = ex.balls[0];
  const missing = p.need - 1 - p.have;
  return missing > 0 ? [bulk(many(missing, () => ({ ...each })))] : null;
}

/** One random ranked match, for filling test mode with believable records. */
export function randomMatch() {
  const rnd = (n) => Math.floor(Math.random() * n);
  const mode = ['h2h', 'h2h', '3p', 'duos'][rnd(4)];
  const m = testMatch({ mode });
  const odds = { S: 0.6, M: 0.38, L: 0.18, E: 0.22 };
  m.balls.forEach((b) => { b.putts = Math.random() < odds[b.d] ? 1 : Math.random() < 0.82 ? 2 : 3; });
  m.score = m.balls.reduce((a, b) => a + ballScore(b), 0);
  const won = Math.random() < 0.5;
  m.won = won;
  m.lost = !won;
  m.margin = won ? 1 + rnd(4) : 1 + rnd(5);
  m.puttOff = Math.random() < 0.06;
  if (m.puttOff) m.margin = 0;
  m.leaders = m.rounds.map((_, i) => (i === m.rounds.length - 1 ? (won ? 'me' : 'them') : Math.random() < 0.45 ? 'me' : 'them'));
  m.behind = m.leaders.map((u) => (u === 'me' ? 0 : rnd(4)));
  m.ahead = m.leaders.map((u, i) => (u === 'me' ? 1 + rnd(4) : -m.behind[i]));
  m.opponents = m.opponents.map(() => ({ id: `rival-${rnd(60)}`, ruler: Math.random() < 0.4 ? 'queen' : 'king', suit: SUITS[rnd(4)], elo: 1150 + rnd(700), rankedWins: rnd(3), kingdom: STATES[rnd(STATES.length)], country: Math.random() < 0.95 ? 'US' : 'GB', friend: Math.random() < 0.5, won: !won }));
  if (m.partner) m.partner = { id: `mate-${rnd(4)}`, ruler: Math.random() < 0.4 ? 'queen' : 'king', suit: SUITS[rnd(4)], country: 'US', friend: Math.random() < 0.7, firstRanked: Math.random() < 0.1 };
  const k = STATES[rnd(STATES.length)];
  const home = Math.random() < 0.5;
  m.course = home ? { id: 'home-course', kingdom: 'FL', country: 'US', miles: 0, home: true } : { id: `course-${rnd(30)}`, kingdom: Math.random() < 0.5 ? 'FL' : k, country: 'US', miles: rnd(1500), home: false };
  m.hour = 6 + rnd(14);
  return m;
}

/** One more ball of the kind a career count is counting (test mode's +1). */
export function oneMore(id) {
  if (!CAREER_COUNTS.has(id)) return null;
  return [bulk([{ ...EXAMPLES[id]().matches[0].balls[0] }])];
}

/** Saving test records: a bulk record of identical balls is kept as one ball and a count. */
export const pack = (ms) => ms.map((m) => {
  if (!m.bulk || !m.balls || m.balls.length < 2) return m;
  const one = JSON.stringify(m.balls[0]);
  if (!m.balls.every((b) => JSON.stringify(b) === one)) return m;
  const { balls, ...rest } = m;
  return { ...rest, ball: balls[0], n: balls.length };
});
export const unpack = (ms) => ms.map((m) => (m.bulk && m.ball ? { ...m, balls: Array.from({ length: m.n }, () => ({ ...m.ball })) } : m));

/** Test profile facts on top of the real ones (test mode). Sets are saved as lists. */
export function mergeProfile(real, test = {}) {
  const tiers = TIERS.map((t) => t.key);
  const set = (a, b) => new Set([...(a || []), ...(b || [])]);
  return {
    ...real,
    placed: Boolean(real.placed || test.placed),
    bestTier: tiers.indexOf(test.bestTier) > tiers.indexOf(real.bestTier) ? test.bestTier : real.bestTier || null,
    cardsUp: Math.max(real.cardsUp || 0, test.cardsUp || 0, set(real.cards, test.cards).size),
    cards: set(real.cards, test.cards),
    loyal: set(real.loyal, test.loyal),
    kingMonth: Boolean(real.kingMonth || test.kingMonth),
    compass: set(real.compass, test.compass),
    compassGood: (real.compassGood || 0) + (test.compassGood || 0),
  };
}
