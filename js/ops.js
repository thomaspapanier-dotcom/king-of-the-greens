// Every change to a game is an "op": a small piece of plain data.
// Ops can be queued while offline and replayed on top of other phones' changes,
// so two people scoring different players at the same moment never overwrite each other.
import * as R from './rules.js';

const entry = (g, op) => g.stages[op.stage]?.entries[op.pid]?.[op.k];
const scoringOpen = (g, op) => g.status === 'playing' && R.currentStageIdx(g) === op.stage;
// Checked games: a submitted set, or one waiting on a fix, can't be changed ball by ball; otherwise remember
// whose phone scored it last (null on one phone), so the other side checks it.
const editable = (g, e, op) => {
  if (!g.checks) return true;
  if (e.ok || e.dispute) return false;
  e.by = op.by ? R.unitOf(g, op.by) : null;
  return true;
};

const APPLY = {
  // Opening tee flip: who the tee pointed at (KOG for Round 1) and who putts first.
  flip: (g, op) => {
    if (g.status !== 'toss') return false;
    R.applyTeeFlip(g, op.king, op.first);
  },
  // The main game: the tee flip before a round (who putts first, then second), or before the Eagle round
  // when the lead is still tied after countback (who leads).
  roundflip: (g, op) => {
    if (g.status !== 'toss' || g.stages.length !== op.stage) return false;
    R.applyRoundFlip(g, op.first, op.second || null);
  },
  // Back from that flip to the review of the round just played.
  unflip: (g, op) => {
    if (g.status !== 'toss' || g.stages.length !== op.stage + 1) return false;
    R.cancelFlip(g);
  },
  // Opening toss from older versions of the app: ranking is closest → furthest.
  toss: (g, op) => {
    if (g.status !== 'toss') return false;
    R.applyToss(g, op.ranking);
  },
  // Set one ball's putt count (null clears it).
  ball: (g, op) => {
    const e = entry(g, op);
    if (!e || !scoringOpen(g, op) || !editable(g, e, op)) return false;
    e.mode = 'balls';
    e.balls[op.j] = op.putts;
  },
  // Switch a set between ball-by-ball and typed-in score.
  mode: (g, op) => {
    const e = entry(g, op);
    if (!e || !scoringOpen(g, op) || !editable(g, e, op)) return false;
    if (op.mode === 'quick' && e.mode !== 'quick') e.score = R.setScore(e, R.ballTypes(R.stageDef(g.stages[op.stage]), e.balls.length));
    e.mode = op.mode === 'quick' ? 'quick' : 'balls';
  },
  // Typed-in set score (null clears it).
  quick: (g, op) => {
    const e = entry(g, op);
    if (!e || !scoringOpen(g, op) || !editable(g, e, op)) return false;
    e.mode = 'quick';
    e.score = op.score;
  },
  // Checked games: the set is right (submit), open it again, send a fix, or answer a fix.
  submit: (g, op) => {
    if (!scoringOpen(g, op)) return false;
    R.submitSet(g, op.stage, op.pid, op.k);
  },
  unsubmit: (g, op) => {
    if (!scoringOpen(g, op)) return false;
    R.unsubmitSet(g, op.stage, op.pid, op.k);
  },
  dispute: (g, op) => {
    if (!scoringOpen(g, op)) return false;
    R.disputeSet(g, op.stage, op.pid, op.k, op.by ? R.unitOf(g, op.by) : null, op.fix);
  },
  resolve: (g, op) => {
    if (!scoringOpen(g, op)) return false;
    R.resolveDispute(g, op.stage, op.pid, op.k, op.accept);
  },
  finish: (g, op) => {
    if (!scoringOpen(g, op)) return false;
    R.finishStage(g);
  },
  next: (g, op) => {
    if (g.status !== 'summary' || R.currentStageIdx(g) !== op.stage) return false;
    R.startNextStage(g);
  },
  reopen: (g, op) => {
    if (!['summary', 'puttoff', 'done'].includes(g.status) || R.currentStageIdx(g) !== op.stage) return false;
    R.reopenStage(g);
  },
  // Tie-breaker too close to call: toss again.
  retoss: (g) => {
    if (g.status !== 'puttoff') return false;
    R.retossTiebreak(g);
  },
  puttoff: (g, op) => {
    if (g.status !== 'puttoff') return false;
    R.setPuttOffWinner(g, op.pid);
  },
  // Ask to change a finished round, or to end the match; the other side votes from their own phone.
  request: (g, op) => {
    R.addRequest(g, op.req);
  },
  vote: (g, op) => {
    R.castVote(g, op.id, op.who, op.yes);
  },
  // A player's card (banner, rank, House, King or Queen, look, name), sent in by their own phone so the
  // other phones show it on the scorecards and the winner picture.
  card: (g, op) => {
    if (!R.people(g).some((p) => p.id === op.pid)) return false;
    const c = op.card || {};
    const word = (v) => (typeof v === 'string' && /^[a-z0-9-]{1,40}$/.test(v) ? v : '');
    const text = (v) => (typeof v === 'string' ? v.trim().slice(0, 30) : '');
    const card = {
      art: word(c.art),
      badge: word(c.badge), // worn apart from the banner (older phones send only art)
      rank: text(c.rank),
      pct: c.pct == null ? null : Math.max(0, Math.min(100, Math.round(Number(c.pct) || 0))), // null: no ranked win % yet
      suit: ['spades', 'hearts', 'clubs', 'diamonds'].includes(c.suit) ? c.suit : '',
      ruler: c.ruler === 'queen' ? 'queen' : 'king',
      tone: word(c.tone),
      look: word(c.look),
      nick: text(c.nick),
      first: text(c.first),
      last: text(c.last),
    };
    if (g.cards && JSON.stringify(g.cards[op.pid]) === JSON.stringify(card)) return false;
    g.cards = { ...(g.cards || {}), [op.pid]: card };
  },
  // Fix a set in a round opened by an approved change, then lock it again.
  fix: (g, op) => {
    R.fixSet(g, op.stage, op.pid, op.k, op.score);
  },
  relock: (g, op) => {
    R.relockStage(g, op.stage);
  },
};

/**
 * Apply an op to a game in place. Returns false (and leaves the game unchanged)
 * when the op no longer fits, e.g. another phone already finished that round.
 */
export function applyOp(game, op) {
  const fn = APPLY[op && op.type];
  if (!fn) return false;
  const before = JSON.stringify(game);
  try {
    if (fn(game, op) === false) return false;
    return true;
  } catch {
    // Roll back any partial change.
    const restored = JSON.parse(before);
    for (const k of Object.keys(game)) delete game[k];
    Object.assign(game, restored);
    return false;
  }
}
