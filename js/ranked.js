// Ranked KOG: the rating math. Pure functions, so the same code can run on the server
// once accounts exist (ranked results must be decided server-side, never on one phone).
//
// Model: Elo-style MMR, like the hidden ratings behind Rocket League and Rainbow Six Siege.
// - Expected result = 1 / (1 + 10^((theirs − yours) / 400)). Beat someone rated higher and
//   you gain more; lose to someone rated lower and you lose more. Bigger gap, bigger swing.
// - Placements: the first 10 ranked matches use a much larger K, so MMR moves a lot while
//   the app learns your level; you're "Unranked" until all 10 are played.
// - 31 visible ranks: Copper V (lowest) … Diamond I, then Putt Master at the very top, 40 MMR apart.
// - Like Rocket League's "overlapping" ranges, you only drop a division once you're a
//   little below its floor, so a single loss at the edge doesn't flip your badge back and forth.

// color = the metal, light = its highlight, dark = its shadow (badges use all three for shine).
export const TIERS = [
  { key: 'copper', name: 'Copper', color: '#c0713a', light: '#f6c39d', dark: '#5e2f10' },
  { key: 'bronze', name: 'Bronze', color: '#cd8a3e', light: '#f8d9a6', dark: '#6b3f12' },
  { key: 'silver', name: 'Silver', color: '#b9c2cc', light: '#ffffff', dark: '#525e6b' },
  { key: 'gold', name: 'Gold', color: '#f2c230', light: '#fff4b8', dark: '#7d5800' },
  { key: 'platinum', name: 'Platinum', color: '#8fe3d8', light: '#effffc', dark: '#22706a' },
  { key: 'diamond', name: 'Diamond', color: '#8cc8ff', light: '#f1f9ff', dark: '#1f4f96' },
  // The top of the ladder: a single rank, no divisions.
  { key: 'master', name: 'Putt Master', color: '#d4007a', light: '#ff7cc8', dark: '#4d0030', single: true },
];
export const NUMERALS = ['V', 'IV', 'III', 'II', 'I'];
export const PLACEMENT_MATCHES = 10;
export const START_MMR = 1450; // Silver I: the middle of the ladder, like a bell curve's peak
export const DIVISION_WIDTH = 40;
export const FLOOR = 900; // Copper IV starts here; Copper V is everything below
export const DEMOTION_BUFFER = 15;
export const BAIL_PENALTY = 30; // quitting a locked match within the last hour

/** All 31 ranks, lowest first, with the MMR where each one starts. */
export const RANKS = TIERS.flatMap((tier) => (tier.single ? [''] : NUMERALS).map((numeral, i) => ({ tier, numeral, i }))).map(({ tier, numeral, i }, index) => ({
  index,
  tier: tier.key,
  tierName: tier.name,
  numeral,
  balls: tier.single ? 0 : 5 - i, // V = five golf balls on the badge … I = one
  name: numeral ? `${tier.name} ${numeral}` : tier.name,
  min: index === 0 ? -Infinity : FLOOR + (index - 1) * DIVISION_WIDTH,
}));
RANKS.forEach((r, i) => (r.max = i < RANKS.length - 1 ? RANKS[i + 1].min - 1 : Infinity));

/** The rank an MMR falls in (ignoring the demotion buffer). */
export function rankFor(mmr) {
  for (let i = RANKS.length - 1; i >= 0; i--) if (mmr >= RANKS[i].min) return RANKS[i];
  return RANKS[0];
}

/** Rank shown after a change: promote on crossing a floor, demote only below floor − buffer. */
export function displayedRank(prevIndex, mmr) {
  const raw = rankFor(mmr);
  if (prevIndex == null || raw.index >= prevIndex) return raw;
  const prev = RANKS[prevIndex];
  return mmr >= prev.min - DEMOTION_BUFFER ? prev : rankFor(mmr);
}

export const expected = (mine, theirs) => 1 / (1 + 10 ** ((theirs - mine) / 400));

/** How far one match moves you: big during placements, then settling down. */
export function kFactor(gamesPlayed) {
  if (gamesPlayed < PLACEMENT_MATCHES) return 64;
  if (gamesPlayed < 30) return 40;
  return 32;
}

/**
 * Playing the same opponent over and over counts less (stops two friends trading wins
 * to boost each other): full value, then half, then a quarter within a day.
 */
export const repeatFactor = (timesPlayedToday) => [1, 0.5, 0.25][Math.min(timesPlayedToday, 2)];

/** A new player's rating. */
export const newRating = () => ({ mmr: START_MMR, games: 0, rankIndex: null });
export const isPlaced = (r) => r.games >= PLACEMENT_MATCHES;

/**
 * Rating change from one result. `score`: 1 win, 0.5 tie, 0 loss.
 * `scale` shrinks K for multi-opponent games and repeat matchups.
 */
export function delta(mine, theirs, score, gamesPlayed, scale = 1) {
  return Math.round(kFactor(gamesPlayed) * scale * (score - expected(mine, theirs)));
}

function apply(r, change) {
  const mmr = r.mmr + change;
  const games = r.games + 1;
  // Rank only appears once placements are done; it's computed fresh at that moment.
  const rankIndex = games >= PLACEMENT_MATCHES ? displayedRank(r.games >= PLACEMENT_MATCHES ? r.rankIndex : null, mmr).index : null;
  return { mmr, games, rankIndex, change };
}

/** 1 v 1 (head-to-head Compass, a 2-player KOG game). */
export function rate1v1(a, b, scoreA, { repeats = 0 } = {}) {
  const f = repeatFactor(repeats);
  return [apply(a, delta(a.mmr, b.mmr, scoreA, a.games, f)), apply(b, delta(b.mmr, a.mmr, 1 - scoreA, b.games, f))];
}

/**
 * Free-for-all (a 3-player KOG game): every pair is a mini-match decided by final
 * placing, each worth 1/(players − 1) of a full match. `places`: 1 = winner (ties share).
 */
export function rateFreeForAll(ratings, places) {
  const n = ratings.length;
  return ratings.map((r, i) => {
    let change = 0;
    ratings.forEach((o, j) => {
      if (i === j) return;
      const score = places[i] < places[j] ? 1 : places[i] > places[j] ? 0 : 0.5;
      change += delta(r.mmr, o.mmr, score, r.games, 1 / (n - 1));
    });
    return apply(r, change);
  });
}

/**
 * Ranked duos (2 v 2, any ranks can team up). Each player is measured on their own
 * rating against the other team's average, so within a team the higher-rated player
 * is expected to do more: on a loss they lose more than their teammate, on a win they
 * gain less. Example: Silver III + Platinum IV losing to Copper III + Bronze II, both
 * lose, the Platinum loses more.
 */
export function rateTeams(teamA, teamB, scoreA, { repeats = 0 } = {}) {
  const avg = (t) => t.reduce((s, r) => s + r.mmr, 0) / t.length;
  const [ma, mb] = [avg(teamA), avg(teamB)];
  const f = repeatFactor(repeats);
  return [
    teamA.map((r) => apply(r, delta(r.mmr, mb, scoreA, r.games, f))),
    teamB.map((r) => apply(r, delta(r.mmr, ma, 1 - scoreA, r.games, f))),
  ];
}

/**
 * Who may play a ranked match: every player must be verified (the server checks this
 * again). Duos need exactly four verified players; any ranks can pair up.
 */
export function rankedEligible(players, mode = '1v1') {
  const need = mode === 'duos' ? 4 : 2;
  if (players.length !== need) return { ok: false, reason: `${mode === 'duos' ? 'Ranked duos' : 'Ranked'} needs ${need} players.` };
  const unverified = players.filter((p) => !p.phone_verified).map((p) => p.gamertag);
  if (unverified.length) return { ok: false, reason: `Not verified yet: ${unverified.join(', ')}.` };
  return { ok: true };
}

/** Bailing on a locked match within an hour of tee time. */
export function bail(r) {
  return { ...apply(r, -BAIL_PENALTY), games: r.games }; // a penalty, not a match played
}

// No season resets here. The first year after launch (the Founding Period) never resets anything, and a later
// season's soft reset needs a rule an administrator has approved: see softReset in js/seasons.js.

/** Highest career rank and rating, kept forever (a season reset never lowers them). Placements don't set one. */
export function careerPeak(peak, r) {
  const p = { mmr: null, rankIndex: null, ...peak };
  if (r.rankIndex == null) return p;
  return { mmr: p.mmr == null ? r.mmr : Math.max(p.mmr, r.mmr), rankIndex: p.rankIndex == null ? r.rankIndex : Math.max(p.rankIndex, r.rankIndex) };
}

// ---------- The competitive calendar: the Founding Period, future seasons, soft resets and House Wars ----------
//
// THE FOUNDING PERIOD is the first year after K.O.G.'s official public launch (not the beta, not testing). During
// it nothing resets: no rank resets, no Elo resets, no seasons, no seasonal House Wars or championships. Players
// keep climbing the one ranked ladder and keep everything they earn.
//
// Reviews about 6 and 12 months after launch are reminders for the administrator to look at the numbers in
// REVIEW_METRICS. They never start a season or reset anything on their own: seasons start only when an
// administrator turns them on and adds a season with real dates (see docs/SEASONS.md).
//
// What a season can never touch: CAREER_KEEPS below (career record, win % ball, conquests, cards and so on).

/** The administrator's settings. Today: not launched, seasons off, House Wars off. */
export const CALENDAR = {
  launchDate: null, // the official public launch day, 'YYYY-MM-DD'. Null while K.O.G. is in beta.
  foundingMonths: 12, // the Founding Period: this long after launch, nothing resets
  reviewMonths: [6, 12], // administrator reviews (reminders only)
  seasonsEnabled: false, // only an administrator turns this on, after a review, and never inside the Founding Period
  seasonMonths: 6, // the planned length of a season; 4 later if enough people play
  seasons: [], // added by an administrator: { id, name, start: 'YYYY-MM-DD', end: 'YYYY-MM-DD', reset, rewards, houseWars }
  houseWarsEnabled: false, // seasonal House Wars: off until seasons run and a scoring formula is approved
};

/** What the 6- and 12-month reviews look at (each needs the server's numbers). */
export const REVIEW_METRICS = [
  ['players', 'Total registered players'],
  ['mau', 'Monthly active players'],
  ['wau', 'Weekly active players'],
  ['rankedPlayers', 'Active ranked players'],
  ['rankedMatches', 'Ranked matches completed'],
  ['daysBetween', 'Average days between ranked matches'],
  ['rankProgress', 'Average rank progression'],
  ['houses', 'House population and participation'],
  ['geography', 'Where players are (Leagues, Realms, Kingdoms)'],
  ['retention', 'Player retention'],
];

/** Never reset by a season (the list players are promised, in the app and in the docs). */
export const CAREER_KEEPS = ['Career ranked wins and losses', 'Career win %', 'Lifetime putting stats', 'Your win % golf ball',
  'Conquests', 'Badges and banners', 'Cards collected', 'Royal Passport', 'Royal Rivals', 'House Loyalty', 'Sworn status',
  'Veteran years'];

/**
 * Soft reset rules a season can use. None is approved: a season can't reset ranks until an administrator approves
 * a rule (approved: true). `pull`: how far each rating moves back toward the middle (0.5 = halfway);
 * `placements`: placement matches to replay. A soft reset never sends anyone to the bottom of the ladder.
 */
export const RESET_RULES = {
  'halfway-3': { name: 'Halfway back to the middle, 3 placement matches', pull: 0.5, placements: 3, approved: false },
};

const DAY = 864e5;
const parse = (d) => (d ? new Date(`${d}T00:00:00`) : null);
function addMonths(date, months) {
  const d = new Date(date.getTime());
  d.setMonth(d.getMonth() + months);
  return d;
}

/** When the Founding Period ends (null before launch). */
export function foundingEnds(cal = CALENDAR) {
  const start = parse(cal.launchDate);
  return start ? addMonths(start, cal.foundingMonths) : null;
}

/** 'beta' before launch, 'founding' in the first year, then 'open' (seasons possible, if turned on). */
export function phase(now = Date.now(), cal = CALENDAR) {
  const start = parse(cal.launchDate);
  if (!start || now < start.getTime()) return 'beta';
  return now < foundingEnds(cal).getTime() ? 'founding' : 'open';
}

/** The review dates (reminders for the administrator; they change nothing). */
export function reviewDates(cal = CALENDAR) {
  const start = parse(cal.launchDate);
  return start ? cal.reviewMonths.map((m) => ({ months: m, date: addMonths(start, m) })) : [];
}

/** Problems with a season an administrator wants to add (empty = fine). */
export function checkSeason(s, cal = CALENDAR) {
  const out = [];
  const start = parse(s.start);
  const end = parse(s.end);
  if (!s.id || !s.name) out.push('A season needs an id and a name.');
  if (!start || !end || !(end > start)) out.push('A season needs a start date before its end date.');
  const ends = foundingEnds(cal);
  if (!ends) out.push('Seasons wait for the public launch date.');
  else if (start && start < ends) out.push('No season can start inside the Founding Period.');
  if (start && end) {
    const months = (end - start) / (30.44 * DAY);
    if (months < 3.5 || months > 6.5) out.push('A season runs about 4 to 6 months.');
  }
  if (s.reset && !(RESET_RULES[s.reset] && RESET_RULES[s.reset].approved)) out.push('Its rank reset rule isn’t approved yet.');
  for (const o of cal.seasons) {
    if (o.id === s.id) continue;
    if (parse(o.start) < end && start < parse(o.end)) out.push(`It overlaps ${o.name}.`);
  }
  return out;
}

/**
 * The season running now, or null. Null whenever seasons are off, during the beta and the Founding Period, and
 * between seasons. Only a season with real dates counts: nothing here makes one up.
 */
export function currentSeason(now = Date.now(), cal = CALENDAR) {
  if (!cal.seasonsEnabled || phase(now, cal) !== 'open') return null;
  return cal.seasons.find((s) => !checkSeason(s, cal).length && parse(s.start).getTime() <= now && now < parse(s.end).getTime() + DAY) || null;
}

/** House Wars run only in a real season that has them, with House Wars turned on. */
export const houseWarsOn = (now = Date.now(), cal = CALENDAR) => {
  const s = currentSeason(now, cal);
  return !!(s && s.houseWars && cal.houseWarsEnabled);
};

/**
 * A season's soft reset for one rating ({ mmr, games, rankIndex }), or the rating unchanged when the rule isn't
 * approved. Moves toward START_MMR and replays some of the PLACEMENT_MATCHES.
 */
export function softReset(rating, ruleId) {
  const rule = typeof ruleId === 'object' ? ruleId : RESET_RULES[ruleId];
  if (!rule || !rule.approved) return rating;
  return {
    mmr: Math.round(rating.mmr + (START_MMR - rating.mmr) * rule.pull),
    games: Math.max(0, PLACEMENT_MATCHES - rule.placements),
    rankIndex: null,
  };
}

/**
 * House Wars, for later. The scoring formula is decided separately; until one is approved there is no House Wars
 * score. What it must do: all four Houses compete; each player's matches add to their House; scores are fair
 * to small Houses (per active player, not raw totals); a season crowns a champion House, kept forever; top
 * contributors are named. Safeguards: only verified ranked matches count, a repeat opponent counts less
 * (repeatFactor above), a House switch mid-season doesn't carry points across, and the server decides.
 */
export const HOUSE_WARS = { formula: null, approved: false };
