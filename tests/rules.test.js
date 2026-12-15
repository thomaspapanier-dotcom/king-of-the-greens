import * as R from '../js/rules.js';
import { applyOp } from '../js/ops.js';
import * as Q from '../js/quick.js';
import * as RK from '../js/ranked.js';
import * as WR from '../js/winrate.js';
import * as RY from '../js/royal.js';
import * as FL from '../js/flags.js';
import * as KG from '../js/kingdoms.js';
import * as CQ from '../js/conquests.js';
import * as CH from '../js/challenges.js';
import * as CR from '../js/cards.js';
import * as PS from '../js/profilestats.js';

const results = [];
function test(name, fn) {
  try {
    fn();
    results.push({ name, ok: true });
  } catch (e) {
    results.push({ name, ok: false, msg: e.message });
  }
}
function eq(a, b, msg = '') {
  const A = JSON.stringify(a), B = JSON.stringify(b);
  if (A !== B) throw new Error(`${msg} expected ${B}, got ${A}`);
}
function throws(fn, msg) {
  try { fn(); } catch { return; }
  throw new Error(`expected throw: ${msg}`);
}

const P = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, name: `P${i + 1}` }));
const balls = (...putts) => ({ mode: 'balls', balls: putts, score: null });
const quick = (score) => ({ mode: 'quick', balls: [null, null, null], score });

/** Fill the current stage so each player's sets score the given totals (via quick entry). */
function fillStage(game, perPlayer) {
  const idx = R.currentStageIdx(game);
  const st = game.stages[idx];
  // Checked games (the main game with 2+ players): every set is also submitted, as if each putter confirmed it.
  for (const [pid, sets] of Object.entries(perPlayer)) st.entries[pid] = sets.map((s) => ({ ...(typeof s === 'number' ? quick(s) : s), ...(game.checks ? { ok: true } : {}) }));
}
function playStage(game, perPlayer) {
  fillStage(game, perPlayer);
  R.finishStage(game);
}

// ---- Ball and set scoring ----
test('birdie ball: 1 putt −1, 2 putts E, 3 putts +1', () => {
  eq([1, 2, 3].map((n) => R.ballScore('birdie', n)), [-1, 0, 1]);
});
test('par ball: 1 putt E, 2 putts +1, 3 putts +2', () => {
  eq([1, 2, 3].map((n) => R.ballScore('par', n)), [0, 1, 2]);
});
test('eagle ball: 1 putt −2, 2 putts −1, 3 putts E, 4 putts +1', () => {
  eq([1, 2, 3, 4].map((n) => R.ballScore('eagle', n)), [-2, -1, 0, 1]);
});
test('rules doc examples: both birdies + par = −2, one birdie + par = −1', () => {
  eq(R.setScore(balls(1, 1, 1)), -2);
  eq(R.setScore(balls(1, 2, 1)), -1);
});
test('missed par then made = +1; missed everything then cleaned up = +1', () => {
  eq(R.setScore(balls(2, 2, 2)), 1);
  eq(R.setScore(balls(1, 1, 2)), -1);
});
test('no pick-ups: large putt counts still score', () => {
  eq(R.setScore(balls(5, 4, 6)), 3 + 2 + 5);
});
test('incomplete set is null; quick entry is used as-is', () => {
  eq(R.setScore(balls(1, null, 1)), null);
  eq(R.setScore(quick(-1)), -1);
  eq(R.setScore(quick(null)), null);
});
test('minimum set scores', () => {
  eq(R.minSetScore(R.STAGE_BY_ID['1N']), -2);
  eq(R.minSetScore(R.STAGE_BY_ID['7E']), -6);
});

/** Play every round of a game; `scores(def)` returns each player's set scores for that round. */
function playGame(g, scores) {
  R.stagesFor(g).forEach((def, i) => {
    if (i) R.startNextStage(g);
    playStage(g, scores(def, i));
  });
}

// ---- Game formats ----
test('Standard (the main game): 4 rounds, all Short, all Medium, all Long, then the Eagle round', () => {
  const g = R.createGame({ id: 'g', players: P(2) });
  eq(g.format, 'onemarker');
  eq(R.stagesFor(g).map((s) => [s.num, s.kind, s.sets.join('')]), [[1, 'special', 'SSS'], [2, 'special', 'MMM'], [3, 'special', 'LLL'], [4, 'eagle', '']]);
  eq(R.roundsIn(g), 4);
});
test('K.O.G. Remix (coming soon): 4 rounds, Short-Medium-Long three times, then the Eagle round', () => {
  const g = R.createGame({ id: 'g', players: P(2), format: 'classic4' });
  eq(R.stagesFor(g).map((s) => [s.num, s.kind, s.sets.join('')]), [[1, 'normal', 'SML'], [2, 'normal', 'SML'], [3, 'normal', 'SML'], [4, 'eagle', '']]);
});
test('both versions use the same balls: 9 Short, 9 Medium, 9 Long sets-worth and 1 Eagle set', () => {
  const count = (k) => R.FORMATS[k].stages.flatMap((s) => s.sets).reduce((m, d) => ({ ...m, [d || 'E']: (m[d || 'E'] || 0) + 1 }), {});
  eq(count('kog4'), count('classic4'));
  eq(count('kog4'), { S: 3, M: 3, L: 3, E: 1 });
});
test('7-round games saved before the 4-round versions still load', () => {
  const g = R.createGame({ id: 'g', players: P(2), format: 'standard' });
  eq(R.stagesFor(g).map((s) => [s.num, s.kind, s.sets.join('')]), [
    [1, 'normal', 'SML'], [2, 'special', 'SSS'], [3, 'normal', 'SML'], [4, 'special', 'MMM'],
    [5, 'normal', 'SML'], [6, 'special', 'LLL'], [7, 'eagle', ''],
  ]);
  eq(R.roundsIn(g), 7);
});
test('games saved before formats keep their old layout (Eagle between 7 and 8)', () => {
  const old = { players: P(1), stages: [] }; // no format field
  eq(R.stagesFor(old).map((s) => s.id), ['R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'EAGLE', 'R8', 'R9']);
  eq(R.STAGE_BY_ID.R3.sets, ['S', 'S', 'S']);
});
test('unknown format is rejected', () => {
  throws(() => R.createGame({ id: 'g', players: P(2), format: 'mega' }), 'bad format');
});
test('distances follow the rules doc', () => {
  eq([R.DISTANCES.S.range, R.DISTANCES.M.range, R.DISTANCES.L.range], ['3–5 ft', '6–9 ft', '10–15 ft']);
});

// ---- Game flow ----
test('regular games are 1–3 players; a foursome plays co-op', () => {
  throws(() => R.createGame({ id: 'g', players: [], format: 'kog4' }), '0 players');
  throws(() => R.createGame({ id: 'g', players: P(4), format: 'kog4' }), '4 players without co-op');
  R.createGame({ id: 'g', players: P(3), format: 'kog4' });
  throws(() => R.createGame({ id: 'g', teams: [P(3), P(1)], format: 'kog4' }), 'uneven teams');
});
test('solo game skips the toss', () => {
  const g = R.createGame({ id: 'g', players: P(1), format: 'kog4' });
  eq(g.status, 'playing');
  eq(g.stages[0].kingId, 'p1');
});
test('toss: closest is KOG for R1, furthest putts first', () => {
  const g = R.createGame({ id: 'g', players: P(3), format: 'kog4' });
  eq(g.status, 'toss');
  R.applyToss(g, ['p2', 'p3', 'p1']); // p2 closest, p1 furthest
  eq(g.stages[0].kingId, 'p2');
  eq(g.stages[0].order, ['p1', 'p3', 'p2']);
});
test('tee flip: two players, the tee picks the KOG and the other putts first', () => {
  const g = R.createGame({ id: 'g', players: P(2), format: 'kog4' });
  R.applyTeeFlip(g, 'p2');
  eq([g.status, g.stages[0].kingId, g.stages[0].order], ['playing', 'p2', ['p1', 'p2']]);
});
test('tee flip: three players, a second flip picks who putts first', () => {
  const g = R.createGame({ id: 'g', players: P(3), format: 'kog4' });
  R.applyTeeFlip(g, 'p1', 'p3');
  eq([g.stages[0].kingId, g.stages[0].order], ['p1', ['p3', 'p2', 'p1']]);
  throws(() => R.applyTeeFlip(R.createGame({ id: 'g', players: P(3), format: 'kog4' }), 'p1'), 'needs who putts first');
  throws(() => R.applyTeeFlip(R.createGame({ id: 'g', players: P(3), format: 'kog4' }), 'p1', 'p1'), 'KOG cannot putt first');
  throws(() => R.applyTeeFlip(R.createGame({ id: 'g', players: P(2), format: 'kog4' }), 'zz'), 'not a player');
});
test('ops: tee flip syncs, and only once', () => {
  const g = R.createGame({ id: 'g', players: P(2), format: 'kog4' });
  eq(applyOp(g, { type: 'flip', king: 'p1' }), true);
  eq(applyOp(g, { type: 'flip', king: 'p2' }), false);
  eq(g.stages[0].kingId, 'p1');
});
test('toss must rank everyone once', () => {
  const g = R.createGame({ id: 'g', players: P(3), format: 'kog4' });
  throws(() => R.applyToss(g, ['p1', 'p2']), 'missing player');
  throws(() => R.applyToss(g, ['p1', 'p1', 'p2']), 'duplicate');
});
test('cannot finish a stage until everyone is done', () => {
  const g = R.createGame({ id: 'g', players: P(2), format: 'kog4' });
  R.applyToss(g, ['p1', 'p2']);
  fillStage(g, { p1: [0, 0, 0] });
  throws(() => R.finishStage(g), 'p2 not done');
});
test('outright low round score becomes KOG', () => {
  const g = R.createGame({ id: 'g', players: P(3), format: 'kog4' });
  R.applyToss(g, ['p1', 'p2', 'p3']);
  playStage(g, { p1: [0, 0, 0], p2: [-1, 0, 0], p3: [1, 0, 0] });
  eq(g.stages[0].result.nextKingId, 'p2');
  eq(g.stages[0].result.kingKept, false);
});
test('tie for low: current KOG sets again (even if not in the tie)', () => {
  const g = R.createGame({ id: 'g', players: P(3), format: 'kog4' });
  R.applyToss(g, ['p1', 'p2', 'p3']); // p1 KOG
  playStage(g, { p1: [1, 0, 0], p2: [-1, 0, 0], p3: [-1, 0, 0] });
  eq(g.stages[0].result.nextKingId, 'p1');
  eq(g.stages[0].result.kingKept, true);
});
test('rounds 2+: the leader (lowest total) putts first, ties keep previous order', () => {
  const g = R.createGame({ id: 'g', players: P(3), format: 'kog4' });
  R.applyToss(g, ['p1', 'p2', 'p3']); // order p3, p2, p1
  playStage(g, { p1: [-1, 0, 0], p2: [1, 0, 0], p3: [1, 0, 0] });
  R.startNextStage(g);
  eq(g.stages[1].order, ['p1', 'p3', 'p2']);
  eq(g.stages[1].kingId, 'p1');
});
test('eagle round is last: leader putts first and it can decide the game', () => {
  const g = R.createGame({ id: 'g', players: P(3), format: 'standard' }); // the 7-round layout, so R2–R6 are even
  R.applyToss(g, ['p1', 'p2', 'p3']);
  // R1: p1 −2, p2 +1, p3 0; R2–R6 all even
  playStage(g, { p1: [-1, -1, 0], p2: [1, 0, 0], p3: [0, 0, 0] });
  for (let i = 1; i < 6; i++) {
    R.startNextStage(g);
    playStage(g, { p1: [0, 0, 0], p2: [0, 0, 0], p3: [0, 0, 0] });
  }
  R.startNextStage(g);
  eq(R.stageDef(g.stages[6]).kind, 'eagle');
  eq(g.stages[6].order, ['p1', 'p3', 'p2']);
  playStage(g, { p1: [balls(2, 2, 2)], p2: [balls(1, 1, 1)], p3: [balls(3, 3, 3)] }); // −3, −6, 0
  eq(g.stages[6].result.scores, { p1: -3, p2: -6, p3: 0 });
  // p2 came from +1 to −5 and wins on the last round
  eq(R.totals(g), { p1: -5, p2: -5, p3: 0 });
  eq(g.status, 'puttoff');
  eq(g.tiedIds, ['p1', 'p2']);
});
test('full standard game: lowest total wins; eagle counts toward total', () => {
  const g = R.createGame({ id: 'g', players: P(2), format: 'kog4' });
  R.applyToss(g, ['p1', 'p2']);
  playGame(g, (def) => (def.kind === 'eagle' ? { p1: [0], p2: [-2] } : { p1: [-1, 0, 0], p2: [0, 0, 0] }));
  eq(g.stages.length, 4);
  eq(R.totals(g), { p1: -3, p2: -2 });
  eq(g.status, 'done');
  eq(g.winnerId, 'p1');
});
test('final tie goes to a putt-off', () => {
  const g = R.createGame({ id: 'g', players: P(3), format: 'kog4' });
  R.applyToss(g, ['p1', 'p2', 'p3']);
  playGame(g, (def) => (def.kind === 'eagle' ? { p1: [0], p2: [0], p3: [0] } : { p1: [0, 0, 0], p2: [0, 0, 0], p3: [1, 0, 0] }));
  eq(g.status, 'puttoff');
  eq(g.tiedIds, ['p1', 'p2']);
  throws(() => R.setPuttOffWinner(g, 'p3'), 'p3 not tied');
  R.setPuttOffWinner(g, 'p2');
  eq([g.status, g.winnerId, g.puttOff], ['done', 'p2', true]);
});
test('reopen a finished stage to fix a score', () => {
  const g = R.createGame({ id: 'g', players: P(2), format: 'kog4' });
  R.applyToss(g, ['p1', 'p2']);
  playStage(g, { p1: [0, 0, 0], p2: [-1, 0, 0] });
  R.reopenStage(g);
  eq([g.status, g.stages[0].result], ['playing', null]);
  playStage(g, { p1: [-2, 0, 0], p2: [-1, 0, 0] });
  eq(g.stages[0].result.nextKingId, 'p1');
});
test('formatScore', () => {
  eq([-2, 0, 3, null].map(R.formatScore), ['−2', 'E', '+3', '–']);
});

// ---- Stats ----
test('stats: make % by distance, eagle %, wins, KOG rounds', () => {
  const g = R.createGame({ id: 'g', players: P(2), format: 'kog4' });
  R.applyToss(g, ['p1', 'p2']);
  playGame(g, (def) =>
    def.kind === 'eagle'
      ? { p1: [balls(1, 2, 3)], p2: [balls(3, 3, 3)] }
      : { p1: def.sets.map(() => balls(1, 2, 1)), p2: def.sets.map(() => quick(0)) },
  );
  const s = R.playerStats([g], 'p1');
  eq([s.games, s.wins], [1, 1]);
  // Standard: the Short round has 3 Short sets: 6 birdie balls, 3 par balls
  eq(s.byDist.S.birdie, [3, 6]);
  eq(s.byDist.S.par, [3, 3]);
  eq(s.byDist.L.birdie, [3, 6]);
  eq(s.byDist.M.avgSet, -1);
  eq(s.eagle, [1, 3]);
  eq([s.kingRounds, s.roundWins, s.threePlus, s.balls], [4, 4, 1, 30]); // 9 sets × 3 + 3 Eagle balls
  // Quick-entered sets count toward totals but not ball stats
  const s2 = R.playerStats([g], 'p2');
  eq([s2.games, s2.wins, s2.byDist.S.birdie, s2.byDist.S.avgSet], [1, 0, [0, 0], 0]);
});

test('stats still read games saved in the old layout', () => {
  const g = R.createGame({ id: 'g', players: P(1), format: 'kog4' });
  delete g.format; // looks like a game saved before formats existed
  g.stages = [];
  R.applyToss(g, ['p1']);
  playGame(g, (def) => ({ p1: def.kind === 'eagle' ? [balls(1, 1, 1)] : def.sets.map(() => balls(1, 1, 1)) }));
  eq(g.stages.length, 10);
  const s = R.playerStats([g], 'p1');
  eq([s.games, s.eagle, s.byDist.S.birdie], [1, [3, 3], [18, 18]]);
});

test('stats follow a person across ids (alias from a joined game)', () => {
  const g = R.createGame({ id: 'g', players: [{ id: 'remote-tom', name: 'Tom' }], format: 'kog4' });
  playGame(g, (def) => ({ 'remote-tom': def.kind === 'eagle' ? [0] : [0, 0, 0] }));
  eq(R.playerStats([g], 'local-tom').games, 0);
  eq(R.playerStats([g], ['local-tom', 'remote-tom']).games, 1);
});


// ---- Requests: change a finished round, end the match ----
test('score change: the other player must allow it; then the round opens, and locks again with new scores', () => {
  const g = R.createGame({ id: 'g', players: P(2), format: 'kog4' });
  R.applyTeeFlip(g, 'p1');
  playStage(g, { p1: [-1, 0, 0], p2: [0, 0, 0] });
  throws(() => R.fixSet(g, 0, 'p2', 0, -2), 'locked');
  R.addRequest(g, { id: 'r1', kind: 'change', stage: 0, by: 'p2' });
  throws(() => R.castVote(g, 'r1', 'p2', true), 'cannot approve your own');
  R.castVote(g, 'r1', 'p1', true);
  eq([g.requests[0].status, g.stages[0].unlocked], ['approved', true]);
  R.fixSet(g, 0, 'p2', 0, -2);
  R.relockStage(g, 0);
  eq([g.stages[0].unlocked, g.stages[0].result.scores.p2, g.stages[0].result.nextKingId], [undefined, -2, 'p1']);
  eq(R.totals(g), { p1: -1, p2: -2 });
});
test('score change: a no from the other side denies it', () => {
  const g = R.createGame({ id: 'g', players: P(2), format: 'kog4' });
  R.applyTeeFlip(g, 'p1');
  playStage(g, { p1: [0, 0, 0], p2: [0, 0, 0] });
  R.addRequest(g, { id: 'r', kind: 'change', stage: 0, by: 'p1' });
  R.castVote(g, 'r', 'p2', false);
  eq([g.requests[0].status, Boolean(g.stages[0].unlocked)], ['denied', false]);
});
test('duos score change: one yes from the other team is enough; teammates can’t vote', () => {
  const g = R.createGame({ id: 'g', teams: [[{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], [{ id: 'c', name: 'C' }, { id: 'd', name: 'D' }]], format: 'kog4' });
  R.applyTeeFlip(g, 'team1');
  playStage(g, { team1: [0, 0, 0], team2: [0, 0, 0] });
  R.addRequest(g, { id: 'r', kind: 'change', stage: 0, by: 'a' });
  throws(() => R.castVote(g, 'r', 'b', true), 'teammate');
  R.castVote(g, 'r', 'd', true);
  eq(g.requests[0].status, 'approved');
});
test('end match: 1 v 1 needs the other player; duos needs three of four', () => {
  const g = R.createGame({ id: 'g', players: P(2), format: 'kog4' });
  R.applyTeeFlip(g, 'p1');
  playStage(g, { p1: [-1, 0, 0], p2: [0, 0, 0] });
  R.addRequest(g, { id: 'e', kind: 'end', by: 'p2' });
  R.castVote(g, 'e', 'p1', true);
  eq([g.status, g.winnerId, g.endedEarly.stage], ['done', 'p1', 0]);
  const d = R.createGame({ id: 'd', teams: [[{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], [{ id: 'c', name: 'C' }, { id: 'e2', name: 'E' }]], format: 'kog4' });
  R.applyTeeFlip(d, 'team1');
  R.addRequest(d, { id: 'x', kind: 'end', by: 'a' });
  R.castVote(d, 'x', 'c', true);
  eq([d.requests[0].status, d.status], ['pending', 'playing']);
  R.castVote(d, 'x', 'b', true);
  eq([d.requests[0].status, d.status, d.winnerId], ['approved', 'done', null]); // tied at E: no winner
});
test('ops: requests and votes sync like any other change', () => {
  const g = R.createGame({ id: 'g', players: P(2), format: 'kog4' });
  applyOp(g, { type: 'flip', king: 'p1' });
  fillStage(g, { p1: [0, 0, 0], p2: [0, 0, 0] });
  applyOp(g, { type: 'finish', stage: 0 });
  eq(applyOp(g, { type: 'request', req: { id: 'r', kind: 'change', stage: 0, by: 'p1' } }), true);
  eq(applyOp(g, { type: 'vote', id: 'r', who: 'p1', yes: true }), false); // can't approve your own
  eq(applyOp(g, { type: 'vote', id: 'r', who: 'p2', yes: true }), true);
  eq(applyOp(g, { type: 'fix', stage: 0, pid: 'p1', k: 2, score: 1 }), true);
  eq(applyOp(g, { type: 'relock', stage: 0 }), true);
  eq(applyOp(g, { type: 'fix', stage: 0, pid: 'p1', k: 2, score: 0 }), false); // locked again
});

// ---- Co-op (2 vs 2) ----
const FOUR = [{ id: 'a', name: 'Ann' }, { id: 'b', name: 'Bo' }, { id: 'c', name: 'Cy' }, { id: 'd', name: 'Di' }];
const coopGame = () => R.createGame({ id: 'g', teams: [[FOUR[0], FOUR[1]], [FOUR[2], FOUR[3]]], format: 'kog4' });
test('tee flip: co-op, the tee points at a team; the other team putts first', () => {
  const g = coopGame();
  R.applyTeeFlip(g, 'team2');
  eq([g.stages[0].kingId, g.stages[0].order], ['team2', ['team1', 'team2']]);
});
test('co-op: two teams play as two units named after their players', () => {
  const g = coopGame();
  eq(g.players, [{ id: 'team1', name: 'Ann & Bo' }, { id: 'team2', name: 'Cy & Di' }]);
  eq(R.people(g).map((p) => p.id), ['a', 'b', 'c', 'd']);
  eq([R.unitOf(g, 'c'), R.unitOf(g, 'b')], ['team2', 'team1']);
});
test('co-op toss: closest player’s team is KOG, furthest player’s team putts first', () => {
  let g = coopGame();
  R.applyToss(g, ['a', 'c', 'b', 'd']); // Ann closest (team1), Di furthest (team2)
  eq([g.stages[0].kingId, g.stages[0].order], ['team1', ['team2', 'team1']]);
  g = coopGame();
  R.applyToss(g, ['a', 'c', 'd', 'b']); // closest and furthest both team1
  eq([g.stages[0].kingId, g.stages[0].order], ['team1', ['team1', 'team2']]);
  throws(() => R.applyToss(coopGame(), ['team1', 'team2']), 'teams are not people');
});
test('co-op balls: birdie 1 = A, birdie 2 = B, par ball alternates; Eagle round 4 balls, 2 each', () => {
  const g = coopGame();
  const owners = (si) => [0, 1, 2].map((k) => [0, 1, 2].map((j) => R.ballOwner(g, si, 'team1', k, j)).join(''));
  eq(owners(0), ['aba', 'abb', 'aba']); // Round 1: par ball A, B, A
  eq(owners(1), ['abb', 'aba', 'abb']); // Round 2 starts with B
  eq([0, 1, 2, 3].map((j) => R.ballOwner(g, 3, 'team1', 0, j)), ['a', 'b', 'a', 'b']); // Eagle (Round 4): two each
});
test('co-op stats credit each ball to the teammate who putted it', () => {
  const g = coopGame();
  R.applyToss(g, ['a', 'c', 'b', 'd']);
  playGame(g, (def) => {
    const sets = def.kind === 'eagle' ? [balls(1, 2, 1, 2)] : def.sets.map(() => balls(1, 2, 1));
    return { team1: sets, team2: sets.map(() => quick(0)) };
  });
  const ann = R.playerStats([g], 'a');
  const bo = R.playerStats([g], 'b');
  eq([ann.games, ann.wins, bo.games, bo.wins], [1, 1, 1, 1]);
  eq(ann.balls + bo.balls, 9 * 3 + 4); // every ball credited once (4 Eagle balls)
  eq(ann.byDist.S.birdie, [3, 3]); // Ann always has birdie ball 1, which always dropped
  eq(bo.byDist.S.birdie, [0, 3]); // Bo’s birdie ball 2 always took 2 putts
  eq([ann.eagle, bo.eagle], [[2, 2], [0, 2]]); // two Eagle putts each
  eq(R.playerStats([g], 'c').byDist.S.birdie, [0, 0]); // typed-in scores: no ball credit
});

test('co-op Eagle round: 4 balls per team, scored and finished like any set', () => {
  const g = coopGame();
  R.applyToss(g, ['a', 'c', 'b', 'd']);
  for (let i = 0; i < 3; i++) {
    if (i) R.startNextStage(g);
    playStage(g, { team1: [0, 0, 0], team2: [0, 0, 0] });
  }
  R.startNextStage(g);
  eq(g.stages[3].entries.team1[0].balls.length, 4);
  eq(R.minSetScore(R.stageDef(g.stages[3]), 4), -8);
  playStage(g, { team1: [balls(1, 1, 1, 1)], team2: [balls(2, 2, 2, 3)] }); // −8 vs −3
  eq([g.status, g.winnerId], ['done', 'team1']);
});
test('regular Eagle round stays 3 balls', () => {
  const g = R.createGame({ id: 'g', players: P(1), format: 'kog4' });
  for (let i = 0; i < 3; i++) {
    if (i) R.startNextStage(g);
    playStage(g, { p1: [0, 0, 0] });
  }
  R.startNextStage(g);
  eq(g.stages[3].entries.p1[0].balls.length, 3);
});

// ---- Tie-breaker ----
test('tie-breaker: toss again until there’s a winner; tosses are counted', () => {
  const g = R.createGame({ id: 'g', players: P(2), format: 'kog4' });
  R.applyToss(g, ['p1', 'p2']);
  playGame(g, (def) => (def.kind === 'eagle' ? { p1: [0], p2: [0] } : { p1: [0, 0, 0], p2: [0, 0, 0] }));
  eq([g.status, g.tieTosses], ['puttoff', 1]);
  R.retossTiebreak(g);
  R.retossTiebreak(g);
  eq(g.tieTosses, 3);
  R.setPuttOffWinner(g, 'p2');
  eq([g.status, g.winnerId, g.puttOff, g.tieTosses], ['done', 'p2', true, 3]);
  throws(() => R.retossTiebreak(g), 'game already decided');
});
test('tie-breaker re-toss travels as a live-sync op', () => {
  const g = R.createGame({ id: 'g', players: P(2), format: 'kog4' });
  R.applyToss(g, ['p1', 'p2']);
  eq(applyOp(g, { type: 'retoss' }), false); // no tie yet
  playGame(g, (def) => (def.kind === 'eagle' ? { p1: [0], p2: [0] } : { p1: [0, 0, 0], p2: [0, 0, 0] }));
  eq(applyOp(g, { type: 'retoss' }), true);
  eq(g.tieTosses, 2);
});

// ---- Quick Play: Compass ----
const TOM = { id: 'p1', name: 'Tom' };
const ANN = { id: 'p2', name: 'Ann' };
const CY = { id: 'p3', name: 'Cy' };
test('compass solo: 4 tees × 3 balls per distance, every ball a birdie ball', () => {
  const q = Q.createQuick({ id: 'q', players: [TOM], dists: ['L', 'S'] });
  eq([q.dists, q.status, q.order], [['S', 'L'], 'playing', ['p1']]);
  eq(Q.ballCount(q), 24);
  q.tees.p1.S.forEach((tee) => tee.fill(1)); // all 12 short putts drop
  eq(Q.distScore(q, 'p1', 'S'), -12);
  eq(Q.playerScore(q, 'p1'), null); // Long not scored yet
  q.tees.p1.L.forEach((tee, t) => tee.fill(t === 0 ? 3 : 2)); // north three-putts, rest two-putt
  eq([Q.teeScore(q, 'p1', 'L', 0), Q.distScore(q, 'p1', 'L'), Q.playerScore(q, 'p1')], [3, 3, -9]);
  Q.finishQuick(q);
  eq([q.status, q.winnerId], ['done', 'p1']);
  throws(() => Q.createQuick({ id: 'x', players: [TOM], dists: [] }), 'no distance');
  throws(() => Q.createQuick({ id: 'x', players: [TOM, ANN, CY, { id: 'p4' }, { id: 'p5' }], dists: ['S'] }), '5 players');
});
test('compass head-to-head: toss sets first putter, order rotates every tee', () => {
  const q = Q.createQuick({ id: 'q', players: [TOM, ANN, CY], dists: ['S', 'M'] });
  eq(q.status, 'toss');
  Q.applyQuickToss(q, ['p2', 'p3', 'p1']); // Ann closest
  eq(q.status, 'playing');
  eq(Q.teeOrder(q, 'S', 0), ['p2', 'p3', 'p1']);
  eq(Q.teeOrder(q, 'S', 1), ['p3', 'p1', 'p2']);
  eq(Q.teeOrder(q, 'S', 2), ['p1', 'p2', 'p3']);
  eq(Q.teeOrder(q, 'M', 0), ['p3', 'p1', 'p2']); // keeps rotating across distances (tee #5)
});
test('compass head-to-head: lowest total wins, a tie goes to the toss tie-breaker', () => {
  let q = Q.createQuick({ id: 'q', players: [TOM, ANN], dists: ['S'] });
  Q.applyQuickToss(q, ['p1', 'p2']);
  q.tees.p1.S.forEach((tee) => tee.fill(1));
  q.tees.p2.S.forEach((tee) => tee.fill(2));
  Q.finishQuick(q);
  eq([q.status, q.winnerId], ['done', 'p1']);
  q = Q.createQuick({ id: 'q', players: [TOM, ANN, CY], dists: ['S'] });
  Q.applyQuickToss(q, ['p1', 'p2', 'p3']);
  q.tees.p1.S.forEach((tee) => tee.fill(1));
  q.tees.p2.S.forEach((tee) => tee.fill(1));
  q.tees.p3.S.forEach((tee) => tee.fill(2));
  Q.finishQuick(q);
  eq([q.status, q.tiedIds, q.tieTosses], ['tiebreak', ['p1', 'p2'], 1]);
  Q.retossQuick(q);
  throws(() => Q.setQuickWinner(q, 'p3'), 'p3 was not tied');
  Q.setQuickWinner(q, 'p2');
  eq([q.status, q.winnerId, q.tieTosses], ['done', 'p2', 2]);
});
test('compass putts count toward profile stats; old 4-ball solo sessions still read', () => {
  const q = Q.createQuick({ id: 'q', players: [TOM, ANN], dists: ['M'] });
  Q.applyQuickToss(q, ['p1', 'p2']);
  q.tees.p1.M.forEach((tee) => { tee[0] = 1; tee[1] = 2; tee[2] = 3; });
  q.tees.p2.M.forEach((tee) => tee.fill(2));
  q.tees.p2.M[0][0] = 3; // Ann +1, Tom E: Tom wins
  eq(Q.quickStats([q], 'p1').sessions, 0); // not finished yet
  Q.finishQuick(q);
  const s = Q.quickStats([q], 'p1');
  eq([s.sessions, s.wins, s.balls, s.byDist.M, s.threePlus], [1, 1, 12, [4, 12], 4]);
  eq(Q.quickStats([q], 'p2').wins, 0);
  const old = { id: 'o', player: TOM, dists: ['S'], tees: { S: [[1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1]] }, status: 'done' };
  eq(Q.quickStats([old], 'p1').byDist.S, [16, 16]);
  eq(Q.playerScore(Q.normalizeQuick(old), 'p1'), -16);
});

// ---- Ranked ----
test('ranked ladder: 31 ranks, Copper V lowest, Diamond I, then Putt Master on top', () => {
  eq(RK.RANKS.length, 31);
  eq([RK.RANKS[0].name, RK.RANKS[29].name, RK.RANKS[30].name], ['Copper V', 'Diamond I', 'Putt Master']);
  eq([RK.RANKS[30].balls, RK.RANKS[30].min, RK.RANKS[29].max], [0, 2060, 2059]);
  eq([RK.RANKS[0].balls, RK.RANKS[4].balls, RK.RANKS[13].name, RK.RANKS[13].balls], [5, 1, 'Silver II', 2]);
  eq([RK.rankFor(0).name, RK.rankFor(899).name, RK.rankFor(900).name, RK.rankFor(2059).name, RK.rankFor(5000).name], ['Copper V', 'Copper V', 'Copper IV', 'Diamond I', 'Putt Master']);
  eq(RK.rankFor(RK.START_MMR).name, 'Silver I');
});
test('ranked: beating a higher rank gains more; losing to a lower rank costs more', () => {
  const placed = (mmr) => ({ mmr, games: 40, rankIndex: RK.rankFor(mmr).index });
  const [even] = RK.rate1v1(placed(1500), placed(1500), 1);
  const [upset] = RK.rate1v1(placed(1500), placed(1800), 1);
  const [expectedWin] = RK.rate1v1(placed(1800), placed(1500), 1);
  eq([even.change, upset.change > even.change, expectedWin.change < even.change], [16, true, true]);
  const [, favouriteLoses] = RK.rate1v1(placed(1500), placed(1800), 1);
  eq(favouriteLoses.change < -even.change, true); // the higher rank loses more than 16
});
test('ranked placements: unranked for 10 matches, big swings, then a rank appears', () => {
  let me = RK.newRating();
  const opp = { mmr: 1450, games: 40, rankIndex: RK.rankFor(1450).index };
  let firstChange = null;
  for (let i = 0; i < 9; i++) {
    [me] = RK.rate1v1(me, opp, 1);
    if (firstChange === null) firstChange = me.change;
    eq(me.rankIndex, null);
  }
  eq(firstChange, 32); // placement K is double the settled K (an even match is worth 32, not 16)
  [me] = RK.rate1v1(me, opp, 1);
  eq([me.games, RK.isPlaced(me), me.rankIndex != null], [10, true, true]);
});
test('ranked: no flip-flopping at a division edge (15 MMR buffer)', () => {
  const gold5 = RK.RANKS.find((r) => r.name === 'Gold V');
  eq(RK.displayedRank(gold5.index, gold5.min - 10).name, 'Gold V');
  eq(RK.displayedRank(gold5.index, gold5.min - 16).name, 'Silver I');
  eq(RK.displayedRank(gold5.index - 1, gold5.min).name, 'Gold V'); // promotion is immediate
});
test('ranked: free-for-all, teams, repeat opponents and bailing', () => {
  const r = (mmr) => ({ mmr, games: 40, rankIndex: RK.rankFor(mmr).index });
  const ffa = RK.rateFreeForAll([r(1500), r(1500), r(1500)], [1, 2, 3]);
  eq(ffa.map((x) => x.change), [16, 0, -16]);
  const [ta, tb] = RK.rateTeams([r(1400), r(1600)], [r(1500), r(1500)], 1);
  eq([ta[0].change, ta[1].change, tb[0].change], [20, 12, -16]); // weaker teammate gains more
  const [first] = RK.rate1v1(r(1500), r(1500), 1, { repeats: 0 });
  const [third] = RK.rate1v1(r(1500), r(1500), 1, { repeats: 2 });
  eq([first.change, third.change], [16, 4]);
  const b = RK.bail(r(1500));
  eq([b.mmr, b.games], [1500 - RK.BAIL_PENALTY, 40]);
});

// ---- Founding Period and seasons (js/seasons.js) ----
test('seasons: nothing resets in the beta or the Founding Period, and seasons start only when turned on', () => {
  eq(RK.CALENDAR.launchDate, null); // not launched yet
  eq(RK.CALENDAR.seasonsEnabled, false);
  eq(RK.CALENDAR.houseWarsEnabled, false);
  eq(RK.phase(), 'beta');
  eq(RK.currentSeason(), null);
  const cal = { ...RK.CALENDAR, launchDate: '2027-04-01' };
  const t = (d) => new Date(`${d}T12:00:00`).getTime();
  eq(RK.phase(t('2027-03-31'), cal), 'beta');
  eq(RK.phase(t('2027-04-01'), cal), 'founding');
  eq(RK.phase(t('2028-03-31'), cal), 'founding');
  eq(RK.phase(t('2028-04-01'), cal), 'open');
  eq(RK.reviewDates(cal).map((r) => r.months), [6, 12]);
  // a season inside the Founding Period is refused; one after it waits for seasons to be turned on
  const early = { id: 's1', name: 'Season 1', start: '2027-10-01', end: '2028-03-31' };
  if (!RK.checkSeason(early, cal).some((m) => m.includes('Founding Period'))) throw new Error('season inside the Founding Period allowed');
  const s1 = { id: 's1', name: 'Season 1', start: '2028-04-01', end: '2028-09-30' };
  eq(RK.checkSeason(s1, cal), []);
  eq(RK.currentSeason(t('2028-05-01'), { ...cal, seasons: [s1] }), null); // seasons off
  eq(RK.currentSeason(t('2028-05-01'), { ...cal, seasons: [s1], seasonsEnabled: true }).name, 'Season 1');
  eq(RK.currentSeason(t('2028-10-05'), { ...cal, seasons: [s1], seasonsEnabled: true }), null); // between seasons
  eq(RK.houseWarsOn(t('2028-05-01'), { ...cal, seasons: [{ ...s1, houseWars: true }], seasonsEnabled: true }), false); // House Wars off
  // a season using a reset rule that isn't approved is refused
  if (!RK.checkSeason({ ...s1, reset: 'halfway-3' }, cal).some((m) => m.includes('approved'))) throw new Error('unapproved reset allowed');
});
test('seasons: soft resets need an approved rule and never touch the career peak', () => {
  const r = { mmr: 1850, games: 40, rankIndex: RK.rankFor(1850).index };
  eq(RK.softReset(r, 'halfway-3'), r); // not approved: nothing changes
  eq(RK.softReset(r, { pull: 0.5, placements: 3, approved: true }), { mmr: 1650, games: 7, rankIndex: null });
  let peak = RK.careerPeak(null, { mmr: 1500, games: 5, rankIndex: null });
  eq(peak, { mmr: null, rankIndex: null }); // placements don't set a peak
  peak = RK.careerPeak(peak, r);
  peak = RK.careerPeak(peak, RK.softReset(r, { pull: 0.5, placements: 3, approved: true }));
  eq(peak, { mmr: 1850, rankIndex: RK.rankFor(1850).index });
});

test('ranked duos: both lose, the higher-ranked teammate loses more (your example)', () => {
  const at = (name) => { const rk = RK.RANKS.find((x) => x.name === name); return { mmr: rk.min + 20, games: 40, rankIndex: rk.index }; };
  // Team 1: Silver III + Platinum IV, Team 2: Copper III + Bronze II; Team 2 wins.
  const [t1, t2] = RK.rateTeams([at('Silver III'), at('Platinum IV')], [at('Copper III'), at('Bronze II')], 0);
  eq(t1.every((x) => x.change < 0), true);
  eq(t1[1].change < t1[0].change, true); // Platinum loses more than Silver
  eq(t2.every((x) => x.change > 0), true);
  eq(t2[0].change > t2[1].change, true); // the lower-ranked winner (Copper) gains the most
});
test('ranked duos: all four must be verified, any ranks can team up', () => {
  const v = (tag, ok = true) => ({ gamertag: tag, phone_verified: ok });
  eq(RK.rankedEligible([v('a'), v('b'), v('c'), v('d')], 'duos'), { ok: true });
  eq(RK.rankedEligible([v('a'), v('b'), v('c', false), v('d')], 'duos').reason, 'Not verified yet: c.');
  eq(RK.rankedEligible([v('a'), v('b'), v('c')], 'duos').ok, false);
});

// ---- Win % golf balls ----
test('win % ball: unrated under 25 ranked matches, then colored by lifetime ranked win %', () => {
  eq(WR.MIN_RANKED_GAMES, 25);
  eq(WR.levelFor(0, 0).key, 'unrated');
  eq(WR.levelFor(10, 10).key, 'unrated'); // 100% but only 10 matches
  eq(WR.levelFor(24, 24).key, 'unrated'); // 100% but only 24
  eq(WR.levelFor(17, 25).key, 'magenta'); // 68% at 25: qualified
  eq(WR.levelFor(10, 25).key, 'unrated'); // 40% at 25: below the first color
  eq(WR.levelFor(13, 25).key, 'green'); // 52% at 25
  eq(WR.qualifyText(18), '18/25 Ranked Matches — 7 remaining to qualify.');
  eq(WR.qualifyText(25), null);
  eq(WR.levelFor(4, 10).key, 'unrated'); // 40%: below the first color
  eq(WR.levelFor(48, 100).key, 'blue');
  eq(WR.levelFor(50, 100).key, 'teal');
  eq(WR.levelFor(57, 100).key, 'yellow');
  eq(WR.levelFor(61, 100).key, 'orange');
  eq(WR.levelFor(64, 100).key, 'red');
  eq(WR.levelFor(65, 100).key, 'magenta');
  eq(WR.levelFor(90, 100).key, 'magenta');
  eq(WR.LEVELS.map((l) => l.min), [null, 48, 50, 52, 54, 56, 58, 60, 62, 65]);
});
test('win % ball: follows the career win % up and down once qualified (49, 50, 100 matches)', () => {
  eq(WR.levelFor(32, 49).key, 'magenta'); // 65.3%
  eq(WR.levelFor(32, 50).key, 'red'); // a loss takes it to 64%: down a color
  eq(WR.levelFor(33, 51).key, 'red'); // 64.7%: still red (never rounded up)
  eq(WR.levelFor(34, 52).key, 'magenta'); // 65.4%: back up
  eq(WR.levelFor(65, 100).key, 'magenta');
});

// ---- Crown Jewel: 50 ranked matches at 65% or better ----
const cjRecords = (wins, losses, extra = {}) => [
  ...Array.from({ length: wins }, () => CQ.testMatch({ won: true, lost: false, ...extra })),
  ...Array.from({ length: losses }, () => CQ.testMatch({ ...extra })),
];
const cj = (ms) => CQ.evaluate(ms)['crown-jewel'];
test('Crown Jewel: needs 50 ranked matches and 65% at the same time', () => {
  eq(CQ.CROWN_JEWEL, { matches: 50, pct: 65 });
  eq(cj([]).done, false); // 0 matches
  eq(cj(cjRecords(10, 0)).done, false); // 10 matches at 100%
  eq(cj(cjRecords(24, 0)).done, false);
  eq(cj(cjRecords(25, 0)).done, false);
  eq(cj(cjRecords(17, 8)).done, false); // 68% but only 25 matches
  eq(cj(cjRecords(49, 0)).done, false); // 49 matches at 100%
  eq(cj(cjRecords(32, 18)).done, false); // 64% at 50
  eq(cj(cjRecords(33, 17)).done, true); // 66% at 50
  eq(cj(cjRecords(65, 35)).done, true); // exactly 65% at 100
  eq(cj(cjRecords(64, 36)).done, false); // 64% at 100
  eq(cj(cjRecords(13, 7)).label, '20 / 50 matches');
  eq(cj(cjRecords(32, 18)).label, '64.0% / 65%');
});
test('Crown Jewel: casual matches and repeated records don’t count', () => {
  eq(cj([...cjRecords(33, 17).map((m) => ({ ...m, ranked: false }))]).done, false); // all casual
  const ms = cjRecords(33, 16); // 49 ranked
  const dup = { ...ms[0] }; // the same match arriving twice
  eq(cj([...ms, dup]).done, false);
  eq(cj([...ms, dup]).have, 49);
  eq(cj([...ms, ...cjRecords(1, 0)]).done, true); // a real 50th
});

// ---- Ops (live sync) ----
const clone = (o) => JSON.parse(JSON.stringify(o));
function liveGame() {
  const g = R.createGame({ id: 'g', players: P(2), format: 'kog4' });
  applyOp(g, { type: 'toss', ranking: ['p1', 'p2'] });
  return g;
}
test('ops: two phones scoring different players merge in either order', () => {
  const base = liveGame();
  const a = { type: 'ball', stage: 0, pid: 'p1', k: 0, j: 0, putts: 1 };
  const b = { type: 'quick', stage: 0, pid: 'p2', k: 1, score: -1 };
  const x = clone(base), y = clone(base);
  applyOp(x, a); applyOp(x, b);
  applyOp(y, b); applyOp(y, a);
  eq(x, y);
  eq(R.setScore(x.stages[0].entries.p2[1]), -1);
});
test('ops: second "finish round" from another phone is ignored', () => {
  const g = liveGame();
  fillStage(g, { p1: [0, 0, 0], p2: [-1, 0, 0] });
  eq(applyOp(g, { type: 'finish', stage: 0 }), true);
  eq(applyOp(g, { type: 'finish', stage: 0 }), false);
  eq(applyOp(g, { type: 'next', stage: 0 }), true);
  eq(applyOp(g, { type: 'next', stage: 0 }), false);
  eq(g.stages.length, 2);
});
test('ops: a late tap on a finished round is dropped, not applied', () => {
  const g = liveGame();
  fillStage(g, { p1: [0, 0, 0], p2: [-1, 0, 0] });
  applyOp(g, { type: 'finish', stage: 0 });
  const before = JSON.stringify(g);
  eq(applyOp(g, { type: 'ball', stage: 0, pid: 'p1', k: 0, j: 0, putts: 3 }), false);
  eq(JSON.stringify(g), before);
});
test('ops: invalid op leaves the game untouched', () => {
  const g = R.createGame({ id: 'g', players: P(2), format: 'kog4' });
  const before = JSON.stringify(g);
  eq(applyOp(g, { type: 'toss', ranking: ['p1'] }), false);
  eq(applyOp(g, { type: 'nope' }), false);
  eq(JSON.stringify(g), before);
});
test('ops: switching to typed-in score keeps the ball-by-ball total', () => {
  const g = liveGame();
  [1, 2, 1].forEach((putts, j) => applyOp(g, { type: 'ball', stage: 0, pid: 'p1', k: 0, j, putts }));
  applyOp(g, { type: 'mode', stage: 0, pid: 'p1', k: 0, mode: 'quick' });
  eq(g.stages[0].entries.p1[0].score, -1);
});

// ---- The main game: one marker per player, a tee flip to start, then the trailing player putts first ----
/** Play Rounds 1–3 of a main game with these round scores (one typed-in set at each marker carries the round score). */
function mainRounds(g, rounds, first = null) {
  rounds.forEach((scores, i) => {
    if (i) R.startNextStage(g);
    const ids = g.players.map((p) => p.id);
    if (!i) R.applyRoundFlip(g, first || ids[0], ids.length > 2 ? ids[1] : null);
    fillStage(g, Object.fromEntries(Object.entries(scores).map(([pid, v]) => [pid, [v, ...Array(R.markerCount(g) - 1).fill(0)]])));
    R.finishStage(g);
  });
}
test('main game: new games default to it; 4 rounds S, M, L, Eagle', () => {
  const g = R.createGame({ id: 'g', players: P(2) });
  eq(R.perPlayer(g), true);
  eq(R.stagesFor(g).map((d) => d.kind === 'eagle' ? 'E' : d.sets[0]), ['S', 'M', 'L', 'E']);
  eq(g.status, 'toss');
});
test('main game 1v1: the tee points at who putts first; 2 markers of 3 balls each', () => {
  const g = R.createGame({ id: 'g', players: P(2) });
  R.applyRoundFlip(g, 'p2');
  eq(g.stages[0].order, ['p2', 'p1']);
  eq(g.stages[0].kingId, null);
  eq(g.stages[0].entries.p1.length, 2);
  eq(g.stages[0].entries.p1[0].balls.length, 3);
  throws(() => R.applyRoundFlip(g, 'p1'), 'only one flip per round');
});
test('main game 1v1v1: first flip, then the other two flip for second; 2 markers, the first putter sets none in Round 1', () => {
  const g = R.createGame({ id: 'g', players: P(3) });
  throws(() => R.applyRoundFlip(R.createGame({ id: 'g', players: P(3) }), 'p3'), 'needs who putts second');
  throws(() => R.applyRoundFlip(R.createGame({ id: 'g', players: P(3) }), 'p3', 'p3'), 'second must be someone else');
  R.applyRoundFlip(g, 'p3', 'p1');
  eq(g.stages[0].order, ['p3', 'p1', 'p2']);
  eq(g.stages[0].entries.p2.length, 2);
  eq(g.stages[0].noMarker, 'p3');
  eq([R.markerOwner(g, 0, 0), R.markerOwner(g, 0, 1)], ['p1', 'p2']);
  eq([R.markerOrder(g, 0, 0), R.markerOrder(g, 0, 1)], [['p3', 'p1', 'p2'], ['p1', 'p2', 'p3']]);
  eq(R.turnsOf(g, 0).length, 6);
});
test('main game 1v1v1: whoever trails sets no marker; nobody putts first at their own marker', () => {
  const g = R.createGame({ id: 'g', players: P(3) });
  mainRounds(g, [{ p1: -2, p2: 0, p3: -1 }]); // p2 trails
  R.startNextStage(g); // no flip: trailing first, p2, p3, p1
  eq(g.stages[1].order, ['p2', 'p3', 'p1']);
  eq(g.stages[1].noMarker, 'p2');
  eq([R.markerOwner(g, 1, 0), R.markerOwner(g, 1, 1)], ['p3', 'p1']);
  eq([R.markerOrder(g, 1, 0), R.markerOrder(g, 1, 1)], [['p2', 'p3', 'p1'], ['p3', 'p1', 'p2']]);
  // Tied for last: countback (the worse last round) decides, so p1 (−1 then +1) trails p3 (+1 then −1).
  const h = R.createGame({ id: 'h', players: P(3) });
  mainRounds(h, [{ p1: -1, p2: -3, p3: 1 }, { p1: 1, p2: 0, p3: -1 }]);
  R.startNextStage(h);
  eq(h.stages[2].noMarker, 'p1');
  fillStage(h, { p1: [0, 0], p2: [0, 0], p3: [0, 0] });
  R.finishStage(h);
  R.startNextStage(h);
  eq([h.stages[3].noMarker, h.stages[3].entries.p1.length], [undefined, 1]); // the Eagle round has no markers
});
test('main game: games saved with one marker per player keep 3 markers with three players', () => {
  const g = R.createGame({ id: 'g', players: P(3) });
  delete g.markers;
  R.applyRoundFlip(g, 'p3', 'p1');
  eq([g.stages[0].entries.p2.length, g.stages[0].noMarker], [3, undefined]);
  eq(R.markerOwner(g, 0, 2), 'p3');
});
test('main game: no flip before Rounds 2 and 3; the trailing player putts first', () => {
  const g = R.createGame({ id: 'g', players: P(2) });
  mainRounds(g, [{ p1: -2, p2: 0 }]);
  eq(g.stages[0].result.nextKingId, 'p1');
  R.startNextStage(g);
  eq(g.status, 'playing');
  eq(g.stages[1].order, ['p2', 'p1']);
  eq(g.stages[1].kingId, 'p1'); // the leader wears the crown
  eq(g.stages[1].flip, undefined);
});
test('main game: tied going into Round 2, whoever the opening flip landed on putts first', () => {
  const g = R.createGame({ id: 'g', players: P(2) });
  mainRounds(g, [{ p1: -1, p2: -1 }], 'p2'); // the tee pointed at p2
  R.startNextStage(g);
  eq(g.stages[1].order, ['p2', 'p1']);
  const h = R.createGame({ id: 'h', players: P(3) });
  mainRounds(h, [{ p1: 0, p2: 0, p3: -1 }]); // opening order p1, p2, p3; p1 and p2 tied for last
  R.startNextStage(h);
  eq(h.stages[1].order, ['p1', 'p2', 'p3']);
});
test('main game: a tied lead leaves nobody with the crown', () => {
  const g = R.createGame({ id: 'g', players: P(2) });
  mainRounds(g, [{ p1: -1, p2: -1 }]);
  eq(g.stages[0].result.nextKingId, null);
  eq(R.outrightLeader(g, 0), null);
});
test('main game Eagle round: furthest behind putts first, the leader last', () => {
  const g = R.createGame({ id: 'g', players: P(3) });
  mainRounds(g, [{ p1: -2, p2: 0, p3: -1 }, { p1: -1, p2: 0, p3: -1 }, { p1: 0, p2: 0, p3: 0 }]);
  R.startNextStage(g);
  eq(g.status, 'playing');
  eq(g.stages[3].order, ['p2', 'p3', 'p1']);
  eq(g.stages[3].kingId, 'p1');
  eq(g.stages[3].countback, undefined);
  eq(g.stages[3].entries.p1[0].balls.length, 3);
});
test('countback 1v1: tied at −4, the better Long round leads', () => {
  const g = R.createGame({ id: 'g', players: [{ id: 'tommy', name: 'Tommy' }, { id: 'ryan', name: 'Ryan' }] });
  mainRounds(g, [{ tommy: -2, ryan: -1 }, { tommy: -1, ryan: -1 }, { tommy: -1, ryan: -2 }]);
  const lead = R.leadAfter(g, 2);
  eq([lead.leader, lead.decidedBy, lead.total], ['ryan', 2, -4]);
  R.startNextStage(g);
  eq(g.stages[3].order, ['tommy', 'ryan']);
  eq(g.stages[3].countback, { tied: ['tommy', 'ryan'], total: -4, leader: 'ryan', decidedBy: 2, flip: false });
});
test('countback 1v1v1: Long level, Medium decides; Eagle order Cole, Ava, Ben', () => {
  const g = R.createGame({ id: 'g', players: [{ id: 'ava', name: 'Ava' }, { id: 'ben', name: 'Ben' }, { id: 'cole', name: 'Cole' }] });
  mainRounds(g, [{ ava: -2, ben: -1, cole: 0 }, { ava: -2, ben: -3, cole: -1 }, { ava: -1, ben: -1, cole: -1 }]);
  R.startNextStage(g);
  eq(g.stages[3].order, ['cole', 'ava', 'ben']);
  eq(g.stages[3].countback.leader, 'ben');
  eq(g.stages[3].countback.decidedBy, 1);
});
test('countback can’t separate them: flip a tee for the leader', () => {
  const g = R.createGame({ id: 'g', players: P(2) });
  mainRounds(g, [{ p1: -1, p2: -1 }, { p1: 0, p2: 0 }, { p1: -2, p2: -2 }]);
  R.startNextStage(g);
  eq(g.status, 'toss');
  throws(() => R.applyRoundFlip(g, 'zz'), 'must be a tied leader');
  R.applyRoundFlip(g, 'p2');
  eq(g.stages[3].order, ['p1', 'p2']);
  eq(g.stages[3].countback.flip, true);
});
test('main game: tied after the Eagle round goes to sudden death', () => {
  const g = R.createGame({ id: 'g', players: P(2) });
  mainRounds(g, [{ p1: -2, p2: 0 }, { p1: 0, p2: 0 }, { p1: 0, p2: 0 }]);
  R.startNextStage(g);
  playStage(g, { p1: [0], p2: [-2] });
  eq(g.status, 'puttoff');
  eq(g.tiedIds, ['p1', 'p2']);
  R.retossTiebreak(g);
  R.setPuttOffWinner(g, 'p2');
  eq([g.status, g.winnerId], ['done', 'p2']);
});
test('main game Duos: 2 markers, 4-ball sets (3 birdie + par), teammates back to back every round', () => {
  const g = R.createGame({ id: 'g', teams: [[{ id: 'tommy', name: 'Tommy' }, { id: 'ryan', name: 'Ryan' }], [{ id: 'c', name: 'C' }, { id: 'd', name: 'D' }]] });
  R.applyRoundFlip(g, 'team2');
  eq(g.stages[0].order, ['team2', 'team1']);
  eq(g.stages[0].entries.team1.length, 2);
  eq(g.stages[0].entries.team1[0].balls.length, 4);
  const who = (si, k) => [0, 1, 2, 3].map((j) => R.ballOwner(g, si, 'team1', k, j));
  eq(g.duoOrder, 'pairs');
  eq(who(0, 0), ['tommy', 'tommy', 'ryan', 'ryan']); // Marker 1: Tommy, Tommy, Ryan, par ball Ryan
  eq(who(0, 1), ['ryan', 'ryan', 'tommy', 'tommy']); // Marker 2: Ryan, Ryan, Tommy, par ball Tommy
  eq(R.setScore(balls(1, 1, 1, 1), R.ballTypes(R.stageDef(g.stages[0]), 4)), -3);
  eq(R.setScore(balls(1, 2, 1, 2), R.ballTypes(R.stageDef(g.stages[0]), 4)), -1);
  eq(R.minSetScore(R.stageDef(g.stages[0]), 4), -3);
  fillStage(g, { team1: [-1, -1], team2: [0, 0] });
  R.finishStage(g);
  R.startNextStage(g);
  eq(g.stages[1].order, ['team2', 'team1']); // the trailing team putts first
  eq(who(1, 0), ['tommy', 'tommy', 'ryan', 'ryan']); // locked from Round 1
  eq([0, 1, 2, 3].map((j) => R.ballOwner(g, 3, 'team1', 0, j)), ['tommy', 'tommy', 'ryan', 'ryan']); // Eagle round: back to back too
  // A Duos game saved before back to back keeps alternating.
  delete g.duoOrder;
  eq(who(0, 0), ['tommy', 'ryan', 'tommy', 'ryan']);
  eq(R.ballOwner(g, 3, 'team1', 0, 3), 'ryan');
  eq(R.eagleBallCount(g), 4);
});
test('main game solo: 2 markers, no flips', () => {
  const g = R.createGame({ id: 'g', players: P(1) });
  eq(g.status, 'playing');
  eq(g.stages[0].entries.p1.length, 2);
  playStage(g, { p1: [-1, 0] });
  R.startNextStage(g);
  eq([g.status, g.stages.length], ['playing', 2]);
});
test('ops: round flip and back sync like any other change', () => {
  const g = R.createGame({ id: 'g', players: P(2) });
  eq(applyOp(g, { type: 'roundflip', stage: 0, first: 'p1' }), true);
  eq(applyOp(g, { type: 'roundflip', stage: 0, first: 'p2' }), false);
  fillStage(g, { p1: [0, 0], p2: [-1, 0] });
  applyOp(g, { type: 'finish', stage: 0 });
  applyOp(g, { type: 'next', stage: 0 });
  eq(g.status, 'playing');
  eq(g.stages[1].order, ['p1', 'p2']); // p1 trails, so p1 putts first
});

test('main game Duos stats: each teammate gets their own balls, par ball included', () => {
  const g = R.createGame({ id: 'g', teams: [[{ id: 'tommy', name: 'Tommy' }, { id: 'ryan', name: 'Ryan' }], [{ id: 'c', name: 'C' }, { id: 'd', name: 'D' }]] });
  R.applyRoundFlip(g, 'team1');
  fillStage(g, { team1: [balls(1, 1, 1, 2), -1], team2: [0, 0] });
  R.finishStage(g);
  for (let i = 1; i < 4; i++) {
    R.startNextStage(g);
    if (g.status === 'toss') R.applyRoundFlip(g, 'team1');
    fillStage(g, i === 3 ? { team1: [-2], team2: [0] } : { team1: [0, 0], team2: [0, 0] });
    R.finishStage(g);
  }
  eq(g.status, 'done');
  const ryan = R.playerStats([g], 'ryan');
  const tommy = R.playerStats([g], 'tommy');
  eq(ryan.byDist.S.par, [0, 1]);
  eq(ryan.byDist.S.birdie, [1, 1]);
  eq(tommy.byDist.S.birdie, [2, 2]);
});

test('Royal Court scores: color by the number, sign and label, empty when unplayed', () => {
  eq(RY.royalScore(null), '');
  eq(RY.royalScore(undefined), '');
  const neg = RY.royalScore(-3);
  if (!neg.includes('rs-neg') || !neg.includes('−3') || !neg.includes('aria-label="minus 3"')) throw new Error(neg);
  const pos = RY.royalScore(12, { size: 'total' });
  if (!pos.includes('rs-pos') || !pos.includes('+12') || !pos.includes('rs-total') || !pos.includes('aria-label="plus 12"')) throw new Error(pos);
  const even = RY.royalScore(0);
  if (!even.includes('rs-even') || !even.includes('>E<') || !even.includes('aria-label="Even"')) throw new Error(even);
  // Wider numbers get a wider box, so +12 and -100 are never squeezed.
  const w = (h) => Number(h.match(/viewBox="0 4 ([\d.]+)/)[1]);
  if (!(w(RY.royalScore(-100)) > w(RY.royalScore(12)) && w(RY.royalScore(12)) > w(RY.royalScore(3)))) throw new Error('widths');
});

test('Royal Team Total: plaque tone and label follow the total', () => {
  if (!RY.royalTeamTotal(-7).includes('rtt-neg') || !RY.royalTeamTotal(-7).includes('Team total: minus 7')) throw new Error('neg');
  if (!RY.royalTeamTotal(3).includes('rtt-pos')) throw new Error('pos');
  if (!RY.royalTeamTotal(0).includes('rtt-even')) throw new Error('even');
  if (!RY.royalTeamTotal(null).includes('no score yet')) throw new Error('none');
});

test('Flag bars: every Empire has one, with its rating and a spoken name', () => {
  for (const code of Object.keys(KG.EMPIRES)) {
    const bar = FL.flagBar(code, 1500, KG.EMPIRES[code].country);
    if (!FL.hasFlag(code)) throw new Error(`no flag for ${code}`);
    if (bar.includes("rivet") || !bar.includes(`fl-${code}`) || !bar.includes(`--ar:${FL.flagRatio(code)}`)) throw new Error(`${code}: not the true-shape flag`);
    if (!bar.includes('>1500<') || !bar.includes(`aria-label="${KG.EMPIRES[code].country} flag, rating 1500"`)) throw new Error(code);
  }
});

// ---------- Conquests (js/conquests.js) ----------
const CQ_LABEL = (id) => (CH.CHALLENGES.find((c) => c.id === id) || { name: id }).name;

test('Conquests: every one has a rule and an example that earns it', () => {
  const ids = CH.CHALLENGES.map((c) => c.id);
  const noRule = ids.filter((id) => !CQ.RULES[id]);
  const noEx = ids.filter((id) => !CQ.EXAMPLES[id]);
  const extra = Object.keys(CQ.RULES).filter((id) => !ids.includes(id));
  if (noRule.length || noEx.length || extra.length) throw new Error(`no rule: ${noRule} · no example: ${noEx} · unknown: ${extra}`);
});

test('Conquests: a plain loss earns none of them', () => {
  const got = CQ.evaluate([CQ.testMatch()]);
  const earned = Object.keys(got).filter((id) => got[id].done && id !== 'fresh-blood'); // any ranked match earns Fresh Blood
  eq(earned, [], 'earned');
  const duos = CQ.evaluate([CQ.testMatch({ mode: 'duos' }), CQ.testMatch({ mode: '3p' })]);
  eq(Object.keys(duos).filter((id) => duos[id].done && id !== 'fresh-blood'), [], 'earned in duos/3p');
});

// One check per conquest: its example earns it, starting from a plain loss.
for (const ch of CH.CHALLENGES) {
  test(`Conquest earned: ${ch.name} (${ch.id})`, () => {
    const ex = CQ.EXAMPLES[ch.id]();
    const got = CQ.evaluate([CQ.testMatch(), ...(ex.matches || [])], ex.profile || {});
    if (!got[ch.id].done) throw new Error(`not earned: ${got[ch.id].have} of ${got[ch.id].need}`);
  });
}

test('Conquests: the 1,000th birdie earns Birdie 1000, not the 999th', () => {
  const birdies = (n) => ({ ...CQ.testMatch(), bulk: true, balls: Array.from({ length: n }, () => ({ d: 'S', type: 'birdie', putts: 1, mine: true })) });
  let got = CQ.evaluate([birdies(999)]);
  eq([got['birdie-1000'].have, got['birdie-1000'].done, got['birdie-500'].done], [999, false, true]);
  const m = CQ.testMatch();
  m.balls[0].putts = 1; // one birdie ball in on the first putt
  got = CQ.evaluate([birdies(999), m]);
  eq([got['birdie-1000'].have, got['birdie-1000'].done], [1000, true]);
  // A bulk record never counts as a match on its own
  eq(got['built-for-this'].done || got['iron-man'].have > 1, false);
});

test('Conquests: thresholds sit exactly where the descriptions say', () => {
  const ev = (ms, id) => CQ.evaluate(ms)[id].done;
  const win = (o) => CQ.testMatch({ won: true, lost: false, opponents: [{ id: 'x', won: false }], ...o });
  eq([ev([win({ margin: 1 })], 'calculated'), ev([win({ margin: 2 })], 'calculated')], [true, false], 'calculated');
  eq([ev([win({ margin: 2 })], 'might-be-him'), ev([win({ margin: 1 })], 'might-be-him')], [true, false], 'might be him');
  eq([ev([win({ mode: 'duos', margin: 6 })], 'himothy'), ev([win({ mode: 'duos', margin: 7 })], 'himothy')], [false, true], 'himothy duos');
  eq([ev([win({ margin: 8 })], 'him'), ev([win({ margin: 9 })], 'him')], [false, true], 'him');
  eq([ev([win({ behind: [4, 0, 0, 0] })], 'comeback'), ev([win({ behind: [5, 0, 0, 0] })], 'comeback')], [false, true], 'comeback king');
  eq([ev([win({ ahead: [3, 3, 2, 3] })], 'wire-to-wire'), ev([win({ ahead: [3, 3, 3, 3] })], 'wire-to-wire')], [false, true], 'wire to wire');
  { const clean = () => { const m = CQ.testMatch(); m.balls.forEach((b) => { b.putts = b.type === 'eagle' ? 3 : 2; }); return m; };
    const longThree = clean(); longThree.balls.find((b) => b.d === 'L').putts = 3;
    eq([ev([clean()], 'smooth'), ev([longThree], 'smooth')], [true, false], 'smooth: eagle 3-putts are fine, a Long 3-putt is not'); }
  eq([ev([CQ.testMatch({ score: -1 })], 'under-radar'), ev([CQ.testMatch({ score: -2 })], 'under-radar')], [false, true], 'under the radar');
  eq([ev([CQ.testMatch({ mode: 'duos', score: -4 })], 'under-radar'), ev([CQ.testMatch({ mode: 'duos', score: -5 })], 'under-radar')], [false, true], 'duos −5');
  eq(ev([CQ.testMatch({ score: 0, mode: 'duos' })], 'even-steven'), false, 'even steven is solo only');
  const streak = [win(), win(), CQ.testMatch(), win(), win()];
  streak.forEach((m, i) => { m.date = i; });
  eq(ev(streak, 'hat-trick'), false, 'a loss breaks the streak');
  eq(CQ.evaluate([CQ.testMatch({ ranked: false, won: true, lost: false })])['off-the-record'].done, true, 'casual win');
  eq(CQ.evaluate([CQ.testMatch({ ranked: false, won: true, lost: false })])['built-for-this'].done, false, 'a casual win isn’t ranked');
  eq(CQ.evaluate([CQ.testMatch({ ranked: false, won: true, lost: false })], {}, { asRanked: true })['built-for-this'].done, true, 'test mode counts it as ranked');
});

test('Conquests: Crown vs. crown flips for a Queen (beat a King; Sisterhood)', () => {
  const asQueen = { elo: 1450, house: 'hearts', ruler: 'queen', kingdom: 'FL', country: 'US' };
  const beat = (ruler) => CQ.testMatch({ won: true, lost: false, me: asQueen, opponents: [{ id: 'x', ruler, suit: 'clubs', won: false }] });
  eq([CQ.evaluate([beat('king')])['royal-rivalry'].done, CQ.evaluate([beat('queen')])['royal-rivalry'].done], [true, false], 'royal rivalry');
  const duo = (partnerRuler) => CQ.testMatch({ mode: 'duos', won: true, lost: false, me: asQueen, partner: { id: 'p', ruler: partnerRuler } });
  eq([CQ.evaluate([duo('queen')]).brotherhood.done, CQ.evaluate([duo('king')]).brotherhood.done], [true, false], 'sisterhood');
  eq(CQ.evaluate([duo('king')])['royal-couple'].done, true, 'royal couple with a King');
});

test('Conquests: a real finished game becomes a match record', () => {
  const g = R.createGame({ id: 'cq1', players: P(2) });
  R.applyRoundFlip(g, 'p1');
  // Every ball in on the first putt for P1; P2 two-putts everything
  const play = () => {
    const st = g.stages[R.currentStageIdx(g)];
    const sets = (pid) => st.entries[pid].map((e) => balls(...e.balls.map(() => (pid === 'p1' ? 1 : 2))));
    playStage(g, { p1: sets('p1'), p2: sets('p2') });
  };
  play();
  for (let guard = 0; g.status !== 'done' && guard < 10; guard++) {
    if (g.status === 'summary') R.startNextStage(g);
    else if (g.status === 'toss') R.applyRoundFlip(g, 'p1');
    if (g.status === 'playing') play();
  }
  eq(g.status, 'done', 'game over');
  const m = CQ.matchFromGame(g, 'p1');
  eq([m.mode, m.won, m.lost, m.ballsKnown, m.rounds.length, m.leaders.every((u) => u === 'p1')], ['h2h', true, false, true, 4, true]);
  const got = CQ.evaluate([m], {}, { asRanked: true });
  for (const id of ['built-for-this', 'wire-to-wire', 'king-of-skies', 'flawless-shawty', 'clean-sheet', 'sniper', 'iso', 'smooth']) {
    if (!got[id].done) throw new Error(`${CQ_LABEL(id)} not earned`);
  }
  eq(CQ.evaluate([CQ.matchFromGame(g, 'p2')], {}, { asRanked: true })['built-for-this'].done, false, 'the loser');
  eq(CQ.matchFromGame(g, 'nobody'), null, 'not in the game');
});

test('Conquests: Compass Putt tees and par-or-better balls', () => {
  const q = { tees: { me: { L: [[1, 2, 3], [2, 2, 2], [3, 1, 2], [null, null, null]], S: [[1, 1, 1]] } } };
  const c = CQ.compassFrom([q], 'me');
  eq([[...c.compass].sort(), c.compassGood], [['north', 'south'], 10]); // 2 + 3 + 2 at Long, 3 at Short
});

const out = document.getElementById('out');

// ---------- Cards Collected: deck switching and one card per opponent ----------
{
  const D = CR.DAY_MS;
  const T0 = Date.UTC(2027, 0, 1);
  const enc = (o) => ({ matchId: 'm1', at: T0, opponentId: 'acct-ava', card: 'queen-hearts-white', since: 0, verified: true, ranked: true, ...o });
  const run = (list, state = CR.emptyState(), opts) => ({ got: CR.award(list, state, opts).map((x) => x.card), state });

  test('Cards: a card held 7+ days is collected; one held 6 days is not', () => {
    eq(run([enc({ since: T0 - 7 * D })]).got, ['queen-hearts-white'], '7 days');
    eq(run([enc({ since: T0 - 6 * D })]).got, [], '6 days');
    eq(CR.daysUntilCollectible(T0, T0 + 2.5 * D), 5, '4.5 days left rounds up to 5');
    eq(CR.daysUntilCollectible(T0 - 8 * D, T0), 0, 'already collectible');
  });

  test('Cards: switching deck again restarts the 7 days', () => {
    // Ava switched on day 0, then again on day 5: on day 8 her card has only 3 days.
    eq(run([enc({ at: T0 + 8 * D, since: T0 + 5 * D, card: 'queen-hearts-black' })]).got, [], 'day 8, switched day 5');
    eq(run([enc({ at: T0 + 12 * D, since: T0 + 5 * D, card: 'queen-hearts-black' })]).got, ['queen-hearts-black'], 'day 12');
  });

  test('Cards: one card per opponent, even after they change deck or House', () => {
    const state = CR.emptyState();
    run([enc({ since: T0 - 30 * D })], state);
    const later = [
      enc({ matchId: 'm2', at: T0 + 20 * D, since: T0 + 10 * D, card: 'queen-hearts-black' }), // new deck
      enc({ matchId: 'm3', at: T0 + 40 * D, since: T0 + 25 * D, card: 'queen-spades-black' }), // new House
    ];
    eq(run(later, state).got, [], 'no second card');
    eq(state.from['acct-ava'], 'queen-hearts-white', 'still credited with the first');
  });

  test('Cards: a too-new card or one you have does not use up the opponent', () => {
    const state = CR.emptyState();
    state.owned.add('queen-hearts-white'); // already have it from someone else
    eq(run([enc({ since: T0 - 30 * D })], state).got, [], 'duplicate card: nothing');
    eq(run([enc({ matchId: 'm2', at: T0 + 1 * D, since: T0, card: 'queen-hearts-black' })], state).got, [], 'too new: nothing');
    eq(state.from['acct-ava'], undefined, 'Ava still has a card to give');
    eq(run([enc({ matchId: 'm3', at: T0 + 9 * D, since: T0, card: 'queen-hearts-black' })], state).got, ['queen-hearts-black'], 'after 7 days she gives one');
  });

  test('Cards: tracked by account id, not name, deck or House', () => {
    const state = CR.emptyState();
    run([enc({ since: 0 })], state);
    // Same person, renamed and in another House: same account id, so nothing more.
    eq(run([enc({ matchId: 'm2', at: T0 + 30 * D, card: 'queen-clubs-brown', name: 'Ava B.' })], state).got, [], 'same account');
    // A different account playing the very same deck can still give a card you don't have.
    eq(run([enc({ matchId: 'm3', opponentId: 'acct-zoe', at: T0 + 30 * D, card: 'queen-clubs-brown' })], state).got, ['queen-clubs-brown'], 'new rival');
  });

  test('Cards: the same match sent twice awards once', () => {
    const state = CR.emptyState();
    const e = enc({ opponentId: 'acct-ben', card: 'king-clubs-white' });
    eq(run([e, { ...e }], state).got, ['king-clubs-white'], 'one award');
    eq(run([e], state).got, [], 'and nothing on a resend');
    eq(state.owned.size, 1, 'one card owned');
  });

  test('Cards: unverified or unranked matches award nothing and use nothing up', () => {
    const state = CR.emptyState();
    eq(run([enc({ verified: false })], state).got, [], 'opponent not verified');
    eq(run([enc({ ranked: false })], state).got, [], 'not ranked');
    eq(run([enc()], state, { meVerified: false }).got, [], 'me not verified');
    eq(Object.keys(state.from).length, 0, 'nothing used up');
    eq(run([enc()], state).got, ['queen-hearts-white'], 'a real one later still counts');
  });

  test('Cards: oldest match first, whatever order they arrive in', () => {
    const a = [enc({ matchId: 'late', at: T0 + 5 * D, card: 'queen-hearts-brown' }), enc({ matchId: 'early', at: T0, card: 'queen-hearts-white' })];
    eq(run(a).got, ['queen-hearts-white'], 'the earlier match gives the card');
  });

  test('Cards: existing collections stay, and are credited to who they came from', () => {
    const state = CR.emptyState();
    ['king-spades-white', 'queen-hearts-white'].forEach((c) => state.owned.add(c));
    const old = [
      enc({ matchId: 'old1', at: T0 - 50 * D, opponentId: 'acct-ava', card: 'queen-hearts-white' }),
      enc({ matchId: 'old2', at: T0 - 40 * D, opponentId: 'acct-mia', card: 'queen-hearts-white' }), // same card, someone else
    ];
    CR.creditExisting(old, state);
    eq([state.owned.size, state.from['acct-ava'], state.from['acct-mia']], [2, 'queen-hearts-white', undefined], 'Ava credited, Mia still free');
    // Ava now plays another deck: she has already given her card.
    eq(run([enc({ matchId: 'new', at: T0 + 20 * D, since: T0, card: 'queen-hearts-black' })], state).got, [], 'no second card from Ava');
    eq(run([enc({ matchId: 'new2', at: T0 + 20 * D, opponentId: 'acct-mia', since: T0, card: 'queen-diamonds-white' })], state).got, ['queen-diamonds-white'], 'Mia still can');
  });

  test('Cards: a card collected stays when its owner switches away', () => {
    const state = CR.emptyState();
    run([enc()], state);
    run([enc({ matchId: 'm2', at: T0 + 30 * D, since: T0 + 1 * D, card: 'queen-spades-eastasian' })], state);
    eq(state.owned.has('queen-hearts-white'), true, 'still face up');
  });
}

// ---------- Player profile stats (js/profilestats.js): ranked match records only ----------
{
  // A ranked 1 v 1 record. `balls`: [d, type, putts] for my balls; opponent `opp`.
  let n = 0;
  const rec = (o = {}) => ({
    id: o.id || `r${++n}`, date: o.date || n * 1000, ranked: o.ranked !== false, mode: o.mode || 'h2h',
    won: Boolean(o.won), lost: !o.won, margin: o.margin ?? 2, score: o.score ?? 0, ballsKnown: true,
    balls: (o.balls || []).map(([d, type, putts]) => ({ d, type, putts, mine: true })),
    opponents: [{ id: o.opp || 'ava', name: 'Ava', ruler: o.ruler || 'queen', suit: o.suit || 'hearts', kingdom: o.kingdom || 'FL', country: 'US', won: !o.won }],
    course: o.course === null ? null : { id: o.course || 'spruce', kingdom: o.at || 'FL', country: 'US' },
  });

  test('Profile: casual games never count in ranked stats', () => {
    const ms = PS.rankedRecords([rec({ ranked: false, won: true, balls: [['S', 'birdie', 1]] }), rec({ balls: [['S', 'birdie', 2]] })]);
    eq(ms.length, 1);
    eq(PS.stat('S', ms).made, 0);
    eq(PS.record(ms).wins, 0);
  });

  test('Profile: a match record sent twice counts once', () => {
    const a = rec({ id: 'same', won: true, balls: [['S', 'birdie', 1]] });
    const ms = PS.rankedRecords([a, { ...a }]);
    eq(PS.record(ms).played, 1);
    eq(PS.stat('S', ms).tries, 1);
  });

  test('Profile: first-putt makes by distance, with the number of tries', () => {
    const ms = PS.rankedRecords([rec({ balls: [['S', 'birdie', 1], ['S', 'par', 1], ['S', 'birdie', 2], ['L', 'birdie', 1], ['E', 'eagle', 2]] })]);
    const s = PS.stat('S', ms);
    eq([s.made, s.tries], [2, 3]);
    eq(PS.stat('L', ms).pct, 100);
    eq([PS.stat('E', ms).made, PS.stat('E', ms).tries], [0, 1]);
    eq(PS.stat('M', ms).pct, null, 'no Medium tries: no %');
  });

  test('Profile: birdie % counts birdie and eagle balls; par % counts every ball', () => {
    // birdie ball in 1 (birdie), birdie ball in 2 (par), par ball in 1 (par), par ball in 2 (bogey), eagle in 2 (birdie), eagle in 3 (par)
    const ms = PS.rankedRecords([rec({ balls: [['S', 'birdie', 1], ['S', 'birdie', 2], ['S', 'par', 1], ['M', 'par', 2], ['E', 'eagle', 2], ['E', 'eagle', 3]] })]);
    const b = PS.stat('birdie', ms);
    eq([b.made, b.tries], [2, 4], 'par balls are no birdie chance');
    const p = PS.stat('par', ms);
    eq([p.made, p.tries], [5, 6]);
  });

  test('Profile: record, streaks, margins and best score', () => {
    const ms = PS.rankedRecords([rec({ won: true, margin: 3, score: -2 }), rec({ won: false, margin: 1, score: 4 }), rec({ won: true, margin: 5, score: -6 }), rec({ won: true, margin: 1, score: 0 })]);
    const r = PS.record(ms);
    eq([r.played, r.wins, r.losses], [4, 3, 1]);
    eq(r.pct, 75);
    eq([r.streak, r.longest], [2, 2]);
    eq(r.avgWin, 3);
    eq(r.avgLoss, 1);
    eq(r.best, -6);
    eq(PS.record(ms, 'duos').played, 0, 'by mode');
  });

  test('Profile: last 10 / 25 / 50 windows', () => {
    const ms = PS.rankedRecords([...Array(30)].map((_, i) => rec({ balls: [['S', 'birdie', i < 20 ? 2 : 1]] })));
    const w = PS.windows('S', ms);
    eq(w.career.made, 10);
    eq(w.last10.pct, 100);
    eq(w.last25.made, 10);
    eq(w.matches, 30);
  });

  test('Profile: improving or slipping needs 20 matches', () => {
    eq(PS.change('S', PS.rankedRecords([...Array(19)].map(() => rec({ balls: [['S', 'birdie', 1]] })))), null);
    const ms = PS.rankedRecords([...Array(40)].map((_, i) => rec({ balls: [['S', 'birdie', i < 20 ? 2 : 1]] })));
    const c = PS.change('S', ms);
    eq(c.size, 20);
    eq(c.diff, 100);
  });

  test('Profile: head-to-head records and the primary rival', () => {
    const ms = PS.rankedRecords([
      rec({ opp: 'ben', won: true, margin: 4 }), rec({ opp: 'ben', won: false, margin: 2 }), rec({ opp: 'ben', won: true, margin: 1 }),
      rec({ opp: 'ben', won: true, margin: 6 }), rec({ opp: 'ava', won: true }),
    ]);
    const list = PS.rivals(ms);
    eq(list[0].id, 'ben');
    eq([list[0].played, list[0].wins, list[0].losses], [4, 3, 1]);
    eq([list[0].streak, list[0].longest], [2, 2]);
    eq([list[0].bestWin, list[0].worstLoss], [6, 2]);
    eq(PS.primaryRival(list), null, '4 matches is not a rivalry yet');
    const more = PS.rankedRecords([...ms, rec({ opp: 'ben', won: false, margin: 3 })]);
    eq(PS.primaryRival(PS.rivals(more)).id, 'ben');
    eq(PS.rivals(more)[0].streak, 0, 'a loss ends the streak');
  });

  test('Profile: passport separates places played from where opponents are from', () => {
    const ms = PS.rankedRecords([
      rec({ opp: 'ava', ruler: 'queen', suit: 'hearts', kingdom: 'CA', at: 'FL', course: 'spruce', won: true }),
      rec({ opp: 'ben', ruler: 'king', suit: 'spades', kingdom: 'NY', at: 'GA', course: 'oaks' }),
      rec({ opp: 'ava', ruler: 'queen', suit: 'hearts', kingdom: 'CA', at: 'FL', course: 'spruce' }),
    ]);
    const p = PS.passport(ms);
    eq([p.met, p.beat, p.kings, p.queens], [2, 1, 1, 1]);
    eq(p.houses.hearts, 1);
    eq([...p.visited.kingdoms].sort(), ['FL', 'GA']);
    eq([...p.visited.realms], ['magnolia']);
    eq([...p.from.kingdoms].sort(), ['CA', 'NY']);
    eq([...p.from.realms].sort(), ['ivy', 'pacific']);
    eq(p.visited.courses.size, 2);
    eq([...p.from.leagues], ['US']);
  });

  test('Profile: veteran years on the Sworn seal', () => {
    eq(PS.veteranYear(364, true), null);
    eq(PS.veteranYear(365, true), 2);
    eq(PS.veteranYear(1500, true), 5);
    eq(PS.veteranYear(800, false), null, 'only while Sworn');
  });

  test('Cards: collection breakdown and the card-set conquests', () => {
    const decks = ['white', 'brown', 'black', 'eastasian'];
    const hearts = ['king', 'queen'].flatMap((r) => decks.map((d) => `${r}-hearts-${d}`));
    const b = CR.breakdown(new Set(hearts));
    eq([b.total, b.bestHouse, b.kings, b.queens, b.houses.spades], [8, 8, 4, 4, 0]);
    const pr = CQ.evaluate([], { cards: new Set(hearts), cardsUp: 8 });
    eq(pr['suited-up'].done, true);
    eq(pr['kings-court'].have, 4);
    const kings = ['spades', 'hearts', 'clubs', 'diamonds'].flatMap((h) => decks.map((d) => `king-${h}-${d}`));
    eq(CQ.evaluate([], { cards: new Set(kings) })['kings-court'].done, true);
    eq(CQ.evaluate([], { cards: new Set(kings) })['queens-court'].done, false);
  });
}

const failed = results.filter((r) => !r.ok);
out.innerHTML =
  `<h1 class="${failed.length ? 'bad' : 'good'}">${results.length - failed.length}/${results.length} passed</h1>` +
  results.map((r) => `<div class="${r.ok ? 'good' : 'bad'}">${r.ok ? '✓' : '✗'} ${r.name}${r.ok ? '' : ` — ${r.msg}`}</div>`).join('');
window.__testResults = { passed: results.length - failed.length, failed };
