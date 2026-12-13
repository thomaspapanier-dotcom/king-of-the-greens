// King of the Greens (KOG) — rules engine.
// Pure functions over a plain, JSON-serializable game object, so the same
// engine can later run on a server (live sync) or inside a native app.

/** A regular game is 1–3 players. A foursome plays co-op: two teams of two. */
export const MAX_PLAYERS = 3;
export const COOP_PLAYERS = 4;

export const DISTANCES = {
  S: { key: 'S', name: 'Short', range: '3–5 ft', min: 3, max: 5 },
  M: { key: 'M', name: 'Medium', range: '6–9 ft', min: 6, max: 9 },
  L: { key: 'L', name: 'Long', range: '10–15 ft', min: 10, max: 15 },
};

// Round types. Ids are unique across formats so a saved game always maps back to the right round.
const normal = (n) => ({ id: `${n}N`, num: n, label: `Round ${n}`, col: `R${n}`, kind: 'normal', sets: ['S', 'M', 'L'] });
const special = (n, d) => ({ id: `${n}${d}`, num: n, label: `Round ${n}`, col: `R${n}`, kind: 'special', title: `${DISTANCES[d].name}-putt round`, sets: [d, d, d] });
const eagle = (n) => ({ id: `${n}E`, num: n, label: `Round ${n}`, col: `R${n}`, kind: 'eagle', title: 'Eagle round', sets: [null] });
// The one-marker-per-player game: same round types, own ids. How many markers a round has depends on the
// game (one per player or team, at least two), so `sets` here is only the distance.
const own = (def) => ({ ...def, id: `${def.id}p` });

// Games saved before formats existed: 9 rounds with the Eagle round between Rounds 7 and 8.
const legacyNormal = (n) => ({ ...normal(n), id: `R${n}` });
const legacySpecial = (n, d) => ({ ...special(n, d), id: `R${n}` });

export const FORMATS = {
  // The main game, 4 rounds: all Short, all Medium, all Long, then the Eagle round, so it builds to the finish.
  // Every round has TWO markers and everyone putts a set at each. Head to Head and Duos: one marker per player
  // or team. Three players: the player furthest behind sets no marker (Round 1: whoever putts first, since nobody
  // trails yet); the other two set one each. (Games saved before that had one marker per player, 3 with three.)
  // A tee flip starts the game and decides who putts first in Round 1. Rounds 2 and 3: the trailing player
  // putts first (tied: whoever putts earlier in Round 1, the opening flip's order). (Games saved before that
  // flipped a tee before each of the first three rounds.) Play goes marker by marker: the first putter starts
  // at an opponent's marker, then everyone putts that marker; the lead passes on at each marker so everyone leads
  // once. (Games saved before that: the first putter finished the whole round first.) The Eagle round: the
  // leader tosses, the trailing player picks the hole and putts first, and the leader putts last.
  onemarker: {
    key: 'onemarker',
    name: 'Standard',
    blurb: 'Short, Medium, Long, then the Eagle round',
    rounds: 4,
    perPlayer: true,
    stages: [own(special(1, 'S')), own(special(2, 'M')), own(special(3, 'L')), own(eagle(4))],
  },
  // Games saved before one marker per player: the KOG set three markers every round.
  kog4: {
    key: 'kog4',
    name: 'Standard (3 markers)',
    old: true,
    blurb: 'Short, Medium, Long, then the Eagle round',
    rounds: 4,
    stages: [special(1, 'S'), special(2, 'M'), special(3, 'L'), eagle(4)],
  },
  // K.O.G. Remix (coming soon, under Alternate games), also 4 rounds: Short, Medium and Long in every round,
  // then the Eagle round. Same balls as Standard (9 Short, 9 Medium, 9 Long, 3 Eagle), so scores compare directly.
  classic4: {
    key: 'classic4',
    name: 'Remix',
    soon: true,
    blurb: 'Short, Medium and Long every round, then the Eagle round',
    rounds: 4,
    stages: [normal(1), normal(2), normal(3), eagle(4)],
  },
  // Games saved before the 4-round versions: 7 rounds.
  standard: {
    key: 'standard',
    name: 'Original (7 rounds)',
    old: true,
    rounds: 7,
    stages: [normal(1), special(2, 'S'), normal(3), special(4, 'M'), normal(5), special(6, 'L'), eagle(7)],
  },
  legacy: {
    key: 'legacy',
    name: 'Original (9 rounds)',
    old: true,
    rounds: 9,
    stages: [
      legacyNormal(1), legacyNormal(2), legacySpecial(3, 'S'), legacyNormal(4), legacyNormal(5), legacySpecial(6, 'M'), legacyNormal(7),
      { id: 'EAGLE', num: null, label: 'Eagle round', col: 'Eagle', kind: 'eagle', title: 'Eagle round', sets: [null] },
      legacyNormal(8), legacySpecial(9, 'L'),
    ],
  },
};
export const STAGE_BY_ID = Object.fromEntries(Object.values(FORMATS).flatMap((f) => f.stages.map((s) => [s.id, s])));

/** The rounds of this game, in play order. */
export const stagesFor = (game) => FORMATS[game.format || 'legacy'].stages;
/** How many numbered rounds this game has (for "Round 3 of 7"). */
export const roundsIn = (game) => FORMATS[game.format || 'legacy'].rounds;
/** True for the main game: one marker per player (or team), a tee flip every round. */
export const perPlayer = (game) => Boolean(game && FORMATS[game.format || 'legacy'].perPlayer);
/** Markers in each of the first three rounds of the main game: two (games saved before that: one per player, at least two). */
export const markerCount = (game) => game.markers ?? Math.max(2, game.players.length);

// Ball types and the putt count that scores even (E) for each.
// Birdie ball: in on the 1st putt = −1, 2nd = E, 3rd = +1 …
// Par ball:    in on the 1st putt = E,  2nd = +1 …
// Eagle ball:  in on the 1st putt = −2, 2nd = −1, 3rd = E …
// No maximum and no pick-ups.
export const SET_BALLS = ['birdie', 'birdie', 'par'];
// Duos in the main game: 4 balls a set, 3 birdie balls and the par ball, two per teammate, back to back.
export const DUO_SET_BALLS = ['birdie', 'birdie', 'birdie', 'par'];
export const EAGLE_BALLS = ['eagle', 'eagle', 'eagle'];
const EVEN_AT = { birdie: 2, par: 1, eagle: 3 };

export function ballScore(type, putts) {
  return Number.isInteger(putts) && putts >= 1 ? putts - EVEN_AT[type] : null;
}

/** Ball types of a set: `n` is how many balls it has (a 4-ball set outside the Eagle round is Duos: 3 birdie + par). */
export function ballTypes(def, n = 3) {
  if (def.kind === 'eagle') return EAGLE_BALLS;
  return n === 4 ? DUO_SET_BALLS : SET_BALLS;
}

/** Lowest possible score for one set of this stage (all balls in on the first putt). */
/** Ball type at position j. Extra balls repeat the last type (co-op's 4th Eagle ball). */
export const typeAt = (types, j) => types[Math.min(j, types.length - 1)];

/** Lowest possible score for a set (every ball in on the first putt). */
export function minSetScore(def, ballCount = 3) {
  const types = ballTypes(def, ballCount);
  let sum = 0;
  for (let j = 0; j < ballCount; j++) sum += ballScore(typeAt(types, j), 1);
  return sum;
}

/** Eagle balls per team: 3, or 4 in co-op so each teammate putts two. */
export const eagleBallCount = (game) => (game && game.teams ? 4 : 3);

// A set entry is either ball-by-ball ({mode:'balls', balls:[putts|null ×3]})
// or a typed-in set score ({mode:'quick', score}).
export function blankSet(balls = 3) {
  return { mode: 'balls', balls: Array(balls).fill(null), score: null };
}

export function setScore(entry, types = SET_BALLS) {
  if (!entry) return null;
  if (entry.mode === 'quick') return Number.isInteger(entry.score) ? entry.score : null;
  let sum = 0;
  for (let i = 0; i < entry.balls.length; i++) {
    const s = ballScore(typeAt(types, i), entry.balls[i]);
    if (s === null) return null;
    sum += s;
  }
  return sum;
}

function blankEntries(def, game) {
  if (def.kind === 'eagle') return [blankSet(eagleBallCount(game))];
  if (perPlayer(game)) return Array.from({ length: markerCount(game) }, () => blankSet(isCoop(game) ? 4 : 3));
  return def.sets.map(() => blankSet(3));
}

export function stageDef(stage) {
  return STAGE_BY_ID[stage.id];
}

/** A player's score for one stage. Null until every set is complete, unless partial. */
export function playerStageScore(game, stageIdx, pid, { partial = false } = {}) {
  const stage = game.stages[stageIdx];
  const def = stageDef(stage);
  let sum = 0;
  let any = false;
  for (const entry of stage.entries[pid]) {
    const s = setScore(entry, ballTypes(def, entry.balls.length));
    if (s === null) {
      if (!partial) return null;
      continue;
    }
    sum += s;
    any = true;
  }
  return partial && !any ? null : sum;
}

export function playerDone(game, stageIdx, pid) {
  return playerStageScore(game, stageIdx, pid) !== null;
}

export function stageComplete(game, stageIdx) {
  if (!game.players.every((p) => playerDone(game, stageIdx, p.id))) return false;
  return !game.checks || game.players.every((p) => game.stages[stageIdx].entries[p.id].every((e) => e.ok));
}

// ---------- Marker by marker, and checking each set (games with `checks`) ----------
// New games of the main game with 2+ players or teams go marker by marker, and every set is checked:
// an opponent scores the putter, then the putter checks it and submits (one phone: just Submit). If the
// putter says it's wrong, they send a fix; the scorer accepts it, or the balls in question are putted again.

/**
 * Who putts at marker k, in order: the lead moves on one place at every marker, so everyone leads once.
 * Three players with two markers: marker k belongs to the k-th player (in flip order) who sets one, and the
 * player before them putts first there, so nobody leads at their own marker.
 */
export function markerOrder(game, idx, k) {
  const st = game.stages[idx];
  return markerOrderOf(st.order, st.noMarker, k);
}
/** markerOrder from a round's putting order and who (if anyone) sets no marker. */
export function markerOrderOf(order, noMarker, k) {
  let s = k % order.length;
  if (noMarker) {
    const owner = order.filter((id) => id !== noMarker)[k % (order.length - 1)];
    s = (order.indexOf(owner) - 1 + order.length) % order.length;
  }
  return [...order.slice(s), ...order.slice(0, s)];
}
/** Three players, two markers: who would set no marker in round `idx` with this putting order. */
export const noMarkerOf = (game, idx, order) => noMarkerFor(game, idx, order);

/** Whose marker marker k is: the player (or team) who putts second there, so the first putter plays an opponent's marker. */
export function markerOwner(game, idx, k) {
  const o = markerOrder(game, idx, k);
  return o[1 % o.length];
}

/** Every set of a round in play order: [{ pid, k }]. Marker by marker in checked games, otherwise player by player. */
export function turnsOf(game, idx) {
  const st = game.stages[idx];
  const def = stageDef(st);
  if (!game.checks || def.kind === 'eagle') return st.order.flatMap((pid) => st.entries[pid].map((_, k) => ({ pid, k })));
  const n = st.entries[st.order[0]].length;
  return Array.from({ length: n }, (_, k) => markerOrder(game, idx, k).map((pid) => ({ pid, k }))).flat();
}

const setOf = (game, idx, pid, k) => {
  const e = game.stages[idx]?.entries[pid]?.[k];
  if (!e) throw new Error('No such set');
  return e;
};
const typesOf = (game, idx, e) => ballTypes(stageDef(game.stages[idx]), e.balls.length);
export const setComplete = (game, idx, e) => setScore(e, typesOf(game, idx, e)) !== null;

/** The set is right: lock it in. */
export function submitSet(game, idx, pid, k) {
  const e = setOf(game, idx, pid, k);
  if (!setComplete(game, idx, e)) throw new Error('Score every ball first');
  if (e.dispute) throw new Error('Settle the fix first');
  e.ok = true;
}

/** Open a submitted set again (it has to be checked and submitted again). */
export function unsubmitSet(game, idx, pid, k) {
  delete setOf(game, idx, pid, k).ok;
}

/** "This isn't right": `by` (a player or team) sends their fix, { mode, balls, score }, to whoever scored it. */
export function disputeSet(game, idx, pid, k, by, fix) {
  const e = setOf(game, idx, pid, k);
  if (e.ok || e.dispute) throw new Error('Not open for a fix');
  const f = { mode: fix.mode === 'quick' ? 'quick' : 'balls', balls: [...fix.balls], score: fix.score ?? null };
  if (f.balls.length !== e.balls.length || setScore(f, typesOf(game, idx, e)) === null) throw new Error('Score every ball in the fix');
  if (f.mode === e.mode && f.score === e.score && f.balls.every((p, j) => p === e.balls[j])) throw new Error('Nothing changed');
  e.dispute = { by, ...f };
  e.disputes = (e.disputes || 0) + 1;
}

/** Balls the fix changes (all of them when either side typed a set score). */
export function disputedBalls(e) {
  const d = e.dispute;
  if (!d) return [];
  if (d.mode !== 'balls' || e.mode !== 'balls') return e.balls.map((_, j) => j);
  return e.balls.map((p, j) => (p === d.balls[j] ? -1 : j)).filter((j) => j >= 0);
}

/** The scorer answers a fix: accept it (the set is submitted with the fix), or the balls in question are putted again. */
export function resolveDispute(game, idx, pid, k, accept) {
  const e = setOf(game, idx, pid, k);
  const d = e.dispute;
  if (!d) throw new Error('No fix to answer');
  const again = disputedBalls(e);
  delete e.dispute;
  if (accept) {
    e.mode = d.mode;
    e.balls = [...d.balls];
    e.score = d.score;
    e.ok = true;
    return;
  }
  e.replays = (e.replays || 0) + 1;
  if (e.mode !== 'balls') {
    e.mode = 'balls';
    e.score = null;
  }
  for (const j of again) e.balls[j] = null;
}

/** Running totals (completed sets only) through the given stage index. */
export function totals(game, throughIdx = game.stages.length - 1) {
  const t = Object.fromEntries(game.players.map((p) => [p.id, 0]));
  for (let i = 0; i <= throughIdx && i < game.stages.length; i++) {
    for (const p of game.players) {
      const s = playerStageScore(game, i, p.id, { partial: true });
      if (s !== null) t[p.id] += s;
    }
  }
  return t;
}

export function standings(game) {
  const t = totals(game);
  return game.players.map((p) => ({ ...p, total: t[p.id] })).sort((a, b) => a.total - b.total);
}

/** Lowest total (the leader) first with 'asc', highest first with 'desc'. Ties keep previous order. */
export function orderByTotal(prevOrder, t, dir) {
  return [...prevOrder].sort((a, b) => (dir === 'asc' ? t[a] - t[b] : t[b] - t[a]));
}

function pushStage(game, idx, kingId, order) {
  const def = stagesFor(game)[idx];
  game.stages.push({
    id: def.id,
    kingId,
    order,
    entries: Object.fromEntries(order.map((pid) => [pid, blankEntries(def, game)])),
    result: null,
  });
  if (perPlayer(game) && def.kind !== 'eagle' && order.length > markerCount(game)) game.stages[idx].noMarker = noMarkerFor(game, idx, order);
}

/**
 * Three players, two markers: who sets no marker this round. The player furthest behind after the last round
 * (tied: countback, the worse last round is further behind; still tied: whoever putts first of them).
 * Round 1, nobody trails yet: whoever putts first.
 */
function noMarkerFor(game, idx, order) {
  if (idx === 0) return order[0];
  const last = trailingAfter(game, idx - 1);
  return order.find((id) => last.includes(id));
}

/** Who is furthest behind after round `idx` (countback breaks a tie; more than one id when it can't). */
export function trailingAfter(game, idx) {
  const cmp = countbackCmp(game, idx, totals(game, idx));
  const ids = game.players.map((p) => p.id);
  const worst = ids.reduce((w, id) => (cmp(id, w) > 0 ? id : w), ids[0]);
  return ids.filter((id) => cmp(id, worst) === 0);
}

/**
 * New game. Regular: `players` (1–3). Co-op: `teams`, two pairs of players; each team then
 * plays as one unit (one score, one turn) and its members split the balls.
 */
export function createGame({ id, players, teams, course = '', date = new Date().toISOString(), format = 'onemarker' }) {
  if (!FORMATS[format]) throw new Error('Unknown game format');
  let teamMap;
  if (teams) {
    if (teams.length !== 2 || teams.some((t) => t.length !== 2)) throw new Error('Co-op is two teams of two');
    players = teams.map((t, i) => ({ id: `team${i + 1}`, name: `${t[0].name} & ${t[1].name}` }));
    teamMap = Object.fromEntries(players.map((p, i) => [p.id, teams[i].map((m) => ({ id: m.id, name: m.name }))]));
  } else if (!players || !players.length || players.length > MAX_PLAYERS) {
    throw new Error(`KOG is for 1–${MAX_PLAYERS} players (4 play co-op)`);
  }
  const game = {
    v: 2,
    id,
    format,
    course,
    date,
    players: players.map((p) => ({ id: p.id, name: p.name })),
    ...(teamMap ? { teams: teamMap } : {}),
    status: 'toss',
    toss: null,
    stages: [],
    winnerId: null,
    tiedIds: null,
    puttOff: false,
  };
  // Marker by marker, every set checked by the putter (see markerOrder).
  if (perPlayer(game) && players.length > 1) game.checks = true;
  // Two markers a round, whatever the number of players.
  if (perPlayer(game)) game.markers = 2;
  // Duos: each teammate putts their two balls back to back (see ballOwner).
  if (perPlayer(game) && teamMap) game.duoOrder = 'pairs';
  if (players.length === 1) {
    if (perPlayer(game)) {
      pushStage(game, 0, null, [players[0].id]);
      game.status = 'playing';
    } else applyToss(game, [players[0].id]);
  }
  return game;
}

// ---------- co-op ----------
export const isCoop = (game) => Boolean(game.teams);
/** Everyone holding a putter: team members in co-op, otherwise the players. */
export const people = (game) => (isCoop(game) ? Object.values(game.teams).flat() : game.players);
/** The scoring unit (team id in co-op, otherwise the player id) for a person. */
export function unitOf(game, personId) {
  if (!isCoop(game)) return personId;
  const hit = Object.entries(game.teams).find(([, ms]) => ms.some((m) => m.id === personId));
  return hit ? hit[0] : null;
}
/** How many sets were played before set k of this stage (drives the par-ball rotation). */
function setNumber(game, stageIdx, k) {
  const stages = stagesFor(game);
  let n = 0;
  for (let i = 0; i < stageIdx; i++) n += stages[i].sets.length;
  return n + k;
}
/**
 * Who putts ball j of set k for a team. Birdie ball 1 is always teammate A, birdie
 * ball 2 teammate B, and the par ball alternates every set across the whole game:
 * A, B, A, then B starts the next round, and so on. The Eagle round has 4 balls, two each.
 */
export function ballOwner(game, stageIdx, teamId, k, j) {
  const [a, b] = game.teams[teamId];
  // Back to back (main-game Duos from Dec 2026 on): each teammate putts two balls in a row, which saves walking.
  // Marker 1: A, A, then B, B (B putts the par ball). Marker 2: B, B, then A, A (A putts the par ball).
  // Eagle round: A, A, B, B. The same every round, so each teammate putts the par ball 3 times in all.
  if (game.duoOrder === 'pairs') {
    if (stagesFor(game)[stageIdx].kind === 'eagle') return j < 2 ? a.id : b.id;
    const first = k % 2 === 0 ? a : b;
    return (j < 2 ? first : first === a ? b : a).id;
  }
  // Games saved before that: teammates alternate.
  // Eagle round in co-op: 4 balls, teammates alternate A, B, A, B (two each).
  if (stagesFor(game)[stageIdx].kind === 'eagle') return j % 2 === 0 ? a.id : b.id;
  // Main game: 4 balls a set, teammates alternate. Marker 1: A, B, A, par ball B. Marker 2: B, A, B, par ball A.
  if (perPlayer(game)) return (j + k) % 2 === 0 ? a.id : b.id;
  if (j === 0) return a.id;
  if (j === 1) return b.id;
  return setNumber(game, stageIdx, k) % 2 === 0 ? a.id : b.id;
}

/**
 * Opening tee flip: someone flips a tee and whoever it points at (a player, or a team in co-op) is
 * the KOG for Round 1 and sets the markers. The other player or team putts first. With three
 * players the other two flip again: the tee points at who putts first, and the third goes second.
 */
export function applyTeeFlip(game, kingId, firstId) {
  const ids = game.players.map((p) => p.id);
  if (!ids.includes(kingId)) throw new Error('The tee must point at a player');
  const others = ids.filter((id) => id !== kingId);
  if (others.length > 1 && !others.includes(firstId)) throw new Error('Pick who putts first');
  const first = others.length > 1 ? firstId : others[0];
  game.toss = { flip: { kingId, firstId: first || kingId } };
  pushStage(game, 0, kingId, first ? [first, ...others.filter((id) => id !== first), kingId] : [kingId]);
  game.status = 'playing';
}

/**
 * Opening toss (games started before the tee flip). `ranking` lists everyone from closest to the hole to furthest.
 * Closest is KOG for Round 1; furthest putts first. In co-op everyone putts, the
 * closest player's team is KOG, and the furthest player's team putts first.
 */
export function applyToss(game, ranking) {
  const ids = people(game).map((p) => p.id);
  if (ranking.length !== ids.length || new Set(ranking).size !== ids.length || !ids.every((id) => ranking.includes(id))) {
    throw new Error('Rank every player exactly once');
  }
  game.toss = { ranking: [...ranking] };
  if (isCoop(game)) {
    const king = unitOf(game, ranking[0]);
    const first = unitOf(game, ranking[ranking.length - 1]);
    const other = game.players.find((p) => p.id !== king).id;
    pushStage(game, 0, king, first === king ? [king, other] : [first, king]);
  } else {
    pushStage(game, 0, ranking[0], [...ranking].reverse());
  }
  game.status = 'playing';
}

// ---------- The main game: a tee flip every round, countback, the Eagle round order ----------

/** The one player (or team) with the lowest total through stage `idx`, or null when the lead is tied (or before Round 1). */
export function outrightLeader(game, idx) {
  if (idx < 0) return null;
  const t = totals(game, idx);
  const low = Math.min(...Object.values(t));
  const top = game.players.filter((p) => t[p.id] === low);
  return top.length === 1 ? top[0].id : null;
}

/**
 * Who leads going into the Eagle round. Lowest total leads; a tie is broken by countback: the better
 * last round (Long), then the round before (Medium), then the first (Short). Returns
 * { leader, tied, total, decidedBy, flip }: `tied` lists everyone who shared the lowest total (one id when nobody
 * tied), `decidedBy` the stage index whose score settled it, and `flip` the players still tied after countback,
 * who flip a tee (then `leader` is null).
 */
export function leadAfter(game, idx) {
  const t = totals(game, idx);
  const low = Math.min(...Object.values(t));
  const tied = game.players.filter((p) => t[p.id] === low).map((p) => p.id);
  let alive = tied;
  let decidedBy = null;
  for (let i = idx; i >= 0 && alive.length > 1; i--) {
    const sc = (id) => playerStageScore(game, i, id, { partial: true }) ?? 0;
    const best = Math.min(...alive.map(sc));
    const next = alive.filter((id) => sc(id) === best);
    if (next.length < alive.length) decidedBy = i;
    alive = next;
  }
  return { leader: alive.length === 1 ? alive[0] : null, tied, total: low, decidedBy: alive.length === 1 ? decidedBy : null, flip: alive.length > 1 ? alive : null };
}

/** Countback order: lower total first, then the better last round, then the one before. 0 when still level. */
function countbackCmp(game, idx, t) {
  return (a, b) => {
    if (t[a] !== t[b]) return t[a] - t[b];
    for (let i = idx; i >= 0; i--) {
      const d = (playerStageScore(game, i, a, { partial: true }) ?? 0) - (playerStageScore(game, i, b, { partial: true }) ?? 0);
      if (d) return d;
    }
    return 0;
  };
}

/** Start the Eagle round: furthest behind putts first, the leader (who tossed the ball) putts last. */
function pushEagle(game, idx, leader, lead) {
  const prev = game.stages[idx - 1];
  const cmp = countbackCmp(game, idx - 1, totals(game, idx - 1));
  const worstFirst = [...prev.order].sort((a, b) => cmp(b, a)).filter((id) => id !== leader);
  pushStage(game, idx, leader, [...worstFirst, leader]);
  if (lead.tied.length > 1) {
    game.stages[idx].countback = { tied: lead.tied, total: lead.total, leader, decidedBy: lead.decidedBy, flip: lead.decidedBy === null };
  }
  game.status = 'playing';
}

/**
 * The tee flip before a round of the main game. Rounds 1–3: the tee points at who putts first; with three
 * players the other two flip again and it points at who putts second. Before the Eagle round (only when the
 * lead is still tied after countback): the tee points at the leader.
 */
export function applyRoundFlip(game, firstId, secondId = null) {
  if (game.status !== 'toss') throw new Error('No flip due');
  const idx = game.stages.length;
  const def = stagesFor(game)[idx];
  const ids = game.players.map((p) => p.id);
  if (def.kind === 'eagle') {
    const lead = leadAfter(game, idx - 1);
    if (!lead.flip || !lead.flip.includes(firstId)) throw new Error('The tee must point at one of the tied leaders');
    pushEagle(game, idx, firstId, { ...lead, decidedBy: null });
    return;
  }
  if (!ids.includes(firstId)) throw new Error('The tee must point at a player');
  const rest = ids.filter((id) => id !== firstId);
  if (rest.length > 1 && !rest.includes(secondId)) throw new Error('Flip again for who putts second');
  const order = [firstId, ...(rest.length > 1 ? [secondId, ...rest.filter((id) => id !== secondId)] : rest)];
  pushStage(game, idx, outrightLeader(game, idx - 1), order);
  game.stages[idx].flip = { first: firstId, second: rest.length > 1 ? secondId : null };
  game.status = 'playing';
}

/**
 * Putting order for Rounds 2 and 3 of the main game: highest total (furthest behind) first, the leader last.
 * Tied: whoever the opening tee flip put earlier in Round 1 goes first.
 */
export function trailingFirst(game, idx) {
  const t = totals(game, idx);
  const opening = game.stages[0].order;
  return [...opening].sort((a, b) => t[b] - t[a] || opening.indexOf(a) - opening.indexOf(b));
}

/** Go back from the flip to the review of the round just played (the main game). */
export function cancelFlip(game) {
  if (game.status !== 'toss' || !game.stages.length) throw new Error('Nothing to go back to');
  game.status = 'summary';
}

export function currentStageIdx(game) {
  return game.stages.length - 1;
}

/** Close the current stage: record scores and decide the next King. */
export function finishStage(game) {
  const idx = currentStageIdx(game);
  if (game.status !== 'playing') throw new Error('No stage in progress');
  if (!stageComplete(game, idx)) throw new Error('Not every player has finished');
  const stage = game.stages[idx];
  const scores = Object.fromEntries(game.players.map((p) => [p.id, playerStageScore(game, idx, p.id)]));
  const low = Math.min(...Object.values(scores));
  const lowIds = game.players.filter((p) => scores[p.id] === low).map((p) => p.id);
  if (perPlayer(game)) {
    // The main game: the crown goes to whoever leads overall. Tied for the lead: nobody holds it, and play stays at the same hole.
    const leader = outrightLeader(game, idx);
    stage.result = { scores, low, lowIds, kingKept: false, nextKingId: leader };
  } else {
    // Outright low score becomes King; any tie and the current King sets again.
    const kingKept = lowIds.length !== 1;
    stage.result = { scores, low, lowIds, kingKept, nextKingId: kingKept ? stage.kingId : lowIds[0] };
  }
  if (idx === stagesFor(game).length - 1) resolveFinal(game);
  else game.status = 'summary';
}

export function startNextStage(game) {
  if (game.status !== 'summary') throw new Error('Finish the current stage first');
  const idx = currentStageIdx(game);
  const prev = game.stages[idx];
  if (perPlayer(game)) {
    const next = stagesFor(game)[idx + 1];
    if (game.players.length === 1) {
      pushStage(game, idx + 1, null, [...prev.order]);
      game.status = 'playing';
    } else if (next.kind === 'eagle') {
      const lead = leadAfter(game, idx);
      if (lead.leader) pushEagle(game, idx + 1, lead.leader, lead);
      else game.status = 'toss'; // still tied after countback: flip a tee for the leader
    } else {
      // Rounds 2 and 3: no flip. The trailing player (or team) putts first, the leader last.
      pushStage(game, idx + 1, outrightLeader(game, idx), trailingFirst(game, idx));
      game.status = 'playing';
    }
    return;
  }
  // Rounds 2–9 and the Eagle round: the leader (lowest running total, most under par) putts first.
  const order = orderByTotal(prev.order, totals(game, idx), 'asc');
  pushStage(game, idx + 1, prev.result.nextKingId, order);
  game.status = 'playing';
}

/** Re-open the last finished stage for corrections. */
export function reopenStage(game) {
  if (!['summary', 'puttoff', 'done'].includes(game.status)) throw new Error('Nothing to reopen');
  game.stages[currentStageIdx(game)].result = null;
  game.status = 'playing';
  game.winnerId = null;
  game.tiedIds = null;
  game.puttOff = false;
  delete game.tieTosses;
}

function resolveFinal(game) {
  const s = standings(game);
  const tied = s.filter((x) => x.total === s[0].total).map((x) => x.id);
  if (tied.length === 1) {
    game.status = 'done';
    game.winnerId = tied[0];
  } else {
    game.status = 'puttoff';
    game.tiedIds = tied;
    game.tieTosses = 1;
  }
}

/**
 * Tie-breaker for the lowest final total: a ball is tossed onto the green, the tied
 * players putt from where it lands to the hole furthest from it, and the closest wins.
 * If it's too close to call, toss again.
 */
export function retossTiebreak(game) {
  if (game.status !== 'puttoff') throw new Error('No tie-breaker in progress');
  game.tieTosses = (game.tieTosses || 1) + 1;
}

/** Record the tie-breaker winner (a player, or a team in co-op). */
export function setPuttOffWinner(game, pid) {
  if (game.status !== 'puttoff' || !game.tiedIds.includes(pid)) throw new Error('Not in the putt-off');
  game.winnerId = pid;
  game.puttOff = true;
  game.status = 'done';
}

// ---------- Requests: changing a finished round, ending a match early ----------
// A finished round is locked. Anyone can ask to change its scores; the other side has to allow it (one
// "yes" from each opposing player or team). Ending a match early needs the other player to agree, and in
// Duos three of the four people (the one asking counts).

/** Ask for something. `req` = { id, kind: 'change' | 'end', stage (for a change), by (a person id) }. */
export function addRequest(game, req) {
  if (!['change', 'end'].includes(req.kind)) throw new Error('Unknown request');
  if (game.status === 'toss') throw new Error('The game hasn’t started');
  if (req.kind === 'end' && game.status === 'done') throw new Error('The game is over');
  if (!people(game).some((p) => p.id === req.by)) throw new Error('Only a player can ask');
  if (req.kind === 'change') {
    const st = game.stages[req.stage];
    if (!st || !st.result) throw new Error('Only a finished round can be changed');
    if (st.unlocked) throw new Error('That round is already open');
  }
  game.requests = game.requests || [];
  if (game.requests.some((r) => r.status === 'pending' && r.kind === req.kind && r.stage === req.stage)) throw new Error('Already asked');
  game.requests.push({ id: req.id, kind: req.kind, stage: req.kind === 'change' ? req.stage : null, by: req.by, votes: {}, status: 'pending' });
}

/** Who still has a say: for a change, people on the other side(s); for ending, everyone else. */
export function canVote(game, req, personId) {
  if (req.status !== 'pending' || personId === req.by || personId in req.votes) return false;
  if (!people(game).some((p) => p.id === personId)) return false;
  return req.kind === 'end' || unitOf(game, personId) !== unitOf(game, req.by);
}

/** 'pending', 'approved' or 'denied', from the votes so far. */
export function requestOutcome(game, req) {
  const votes = Object.entries(req.votes);
  if (req.kind === 'change') {
    const mine = unitOf(game, req.by);
    const sides = game.players.map((p) => p.id).filter((u) => u !== mine);
    if (votes.some(([who, yes]) => !yes && unitOf(game, who) !== mine)) return 'denied';
    return sides.every((u) => votes.some(([who, yes]) => yes && unitOf(game, who) === u)) ? 'approved' : 'pending';
  }
  const others = people(game).filter((p) => p.id !== req.by);
  const need = isCoop(game) ? 2 : others.length; // Duos: three of four, counting the one who asked
  const yes = votes.filter(([, v]) => v).length;
  const no = votes.filter(([, v]) => !v).length;
  if (yes >= need) return 'approved';
  return others.length - no < need ? 'denied' : 'pending';
}

/** Record a yes or no. When it's decided, an approved change opens the round; an approved end finishes the game. */
export function castVote(game, id, personId, yes) {
  const req = (game.requests || []).find((r) => r.id === id);
  if (!req || !canVote(game, req, personId)) throw new Error('Not your vote');
  req.votes[personId] = Boolean(yes);
  req.status = requestOutcome(game, req);
  if (req.status !== 'approved') return;
  if (req.kind === 'change') game.stages[req.stage].unlocked = true;
  else endMatch(game);
}

/** Both sides agreed to stop: the lowest total so far wins (a tie for the lead has no winner). */
export function endMatch(game) {
  const s = standings(game);
  const top = s.filter((x) => x.total === s[0].total);
  game.endedEarly = { stage: currentStageIdx(game) };
  game.winnerId = top.length === 1 ? top[0].id : null;
  game.tiedIds = top.length === 1 ? null : top.map((x) => x.id);
  game.puttOff = false;
  game.status = 'done';
}

/** Fix one set's score in a round that was opened by an approved request. */
export function fixSet(game, si, pid, k, score) {
  const st = game.stages[si];
  if (!st || !st.unlocked || !st.entries[pid] || !st.entries[pid][k]) throw new Error('That round is locked');
  if (!Number.isInteger(score)) throw new Error('Pick a score');
  st.entries[pid][k] = { ...st.entries[pid][k], mode: 'quick', score };
}

/** Done fixing: lock the round again and update its result (who was KOG next stays as it was played). */
export function relockStage(game, si) {
  const st = game.stages[si];
  if (!st || !st.unlocked) throw new Error('That round isn’t open');
  delete st.unlocked;
  const scores = Object.fromEntries(game.players.map((p) => [p.id, playerStageScore(game, si, p.id)]));
  const low = Math.min(...Object.values(scores));
  st.result = { ...st.result, scores, low, lowIds: game.players.filter((p) => scores[p.id] === low).map((p) => p.id) };
  // The last round decides the game: settle the winner again with the fixed scores.
  if (si === stagesFor(game).length - 1 && ['done', 'puttoff'].includes(game.status) && !game.endedEarly) {
    game.winnerId = null;
    game.tiedIds = null;
    game.puttOff = false;
    delete game.tieTosses;
    resolveFinal(game);
  }
}

export function formatScore(n) {
  if (n === null || n === undefined) return '–';
  if (n === 0) return 'E';
  return n > 0 ? `+${n}` : `−${-n}`;
}

// ---------- Stats ----------

const pct = ([made, tries]) => (tries ? made / tries : null);

/**
 * Stats for one person across finished games. `ids` is their player id, or a list of ids
 * when the same person appears under different ids (e.g. games joined from another phone).
 */
export function playerStats(games, ids) {
  ids = [].concat(ids);
  // Where this person sits in a game: their scoring unit, and (co-op) their own id for ball credit.
  const seat = (g) => {
    const person = people(g).find((p) => ids.includes(p.id));
    return person ? { unit: unitOf(g, person.id), person: isCoop(g) ? person.id : null } : null;
  };
  const idIn = (g) => (seat(g) || {}).unit;
  const finished = games.filter((g) => g.status === 'done' && idIn(g));
  const byDist = {};
  for (const k of Object.keys(DISTANCES)) byDist[k] = { birdie: [0, 0], par: [0, 0], setSum: 0, sets: 0 };
  const s = { games: finished.length, wins: 0, best: null, avg: null, eagle: [0, 0], kingRounds: 0, roundWins: 0, threePlus: 0, balls: 0 };
  let sumTotals = 0;

  for (const g of finished) {
    const { unit: pid, person } = seat(g);
    const total = totals(g)[pid];
    sumTotals += total;
    if (s.best === null || total < s.best) s.best = total;
    if (g.winnerId === pid) s.wins++;

    g.stages.forEach((stage, si) => {
      const def = stageDef(stage);
      if (stage.kingId === pid) s.kingRounds++;
      if (stage.result && stage.result.lowIds.length === 1 && stage.result.lowIds[0] === pid) s.roundWins++;
      stage.entries[pid].forEach((entry, k) => {
        const dist = def.sets[k];
        const types = ballTypes(def, entry.balls.length);
        const sc = setScore(entry, types);
        if (dist && sc !== null) {
          byDist[dist].setSum += sc;
          byDist[dist].sets++;
        }
        if (entry.mode !== 'balls') return;
        entry.balls.forEach((putts, j) => {
          if (!Number.isInteger(putts)) return;
          if (person && ballOwner(g, si, pid, k, j) !== person) return; // a teammate's ball
          s.balls++;
          if (putts >= 3) s.threePlus++;
          const type = typeAt(types, j);
          const bucket = type === 'eagle' ? s.eagle : byDist[dist][type];
          bucket[1]++;
          if (putts === 1) bucket[0]++;
        });
      });
    });
  }
  if (s.games) s.avg = sumTotals / s.games;
  s.byDist = Object.fromEntries(
    Object.entries(byDist).map(([k, d]) => [k, { birdiePct: pct(d.birdie), birdie: d.birdie, parPct: pct(d.par), par: d.par, avgSet: d.sets ? d.setSum / d.sets : null }]),
  );
  s.eaglePct = pct(s.eagle);
  return s;
}
