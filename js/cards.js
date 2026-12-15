// Cards Collected: who can give you which card, and when. Pure rules, no storage, so the phone and the tests use
// the same code. The server applies the same rules in supabase/cards.sql (kog_award_cards); once ranked opens, its
// record is the one that counts.
//
// - A card is a Ruler, a House and a deck: 'king-hearts-white'. Your Ruler never changes; your deck and House can.
// - Newly selected card: a player's card becomes collectible by others only after it has been their card for
//   7 days in a row. Changing deck (or House, which changes the card too) starts the 7 days again.
// - One card per opponent, ever, tracked by their permanent account id (never their name, deck or House).
// - An encounter that gives nothing (not eligible yet, or a card you already have) doesn't use up that opponent.
// - Cards you have stay yours, whatever the opponent does later.

export const ELIGIBLE_DAYS = 7;
export const DAY_MS = 864e5;
export const SUITS = ['spades', 'hearts', 'clubs', 'diamonds'];

export const cardId = (ruler, house, deck) => `${ruler}-${house}-${deck}`;

/** When a card held since `since` (ms) becomes collectible. No `since` (cards set before this rule): already. */
export const collectibleAt = (since) => (Number(since) || 0) + ELIGIBLE_DAYS * DAY_MS;
export const isCollectible = (since, at) => !Number(since) || at >= collectibleAt(since);
/** Whole days until collectible, rounded up (0 when it already is). */
export const daysUntilCollectible = (since, now) => Math.max(0, Math.ceil((collectibleAt(since) - now) / DAY_MS));

/** A fresh collection state: cards owned, and which card each opponent gave (opponent id → card id). */
export const emptyState = () => ({ owned: new Set(), from: {} });

/**
 * Why one encounter gives nothing, or null when it gives its card. An encounter is one opponent in one finished
 * match: { matchId, at (ms), opponentId, card, since, verified, ranked }; `meVerified` is the collector.
 */
export function whyNot(e, state, { meVerified = true } = {}) {
  if (!e || !e.opponentId || !e.card) return 'unknown';
  if (!e.ranked) return 'not-ranked';
  if (!meVerified || !e.verified) return 'not-verified';
  if (state.from[e.opponentId]) return 'already-from-them';
  if (!isCollectible(e.since, e.at)) return 'too-new';
  if (state.owned.has(e.card)) return 'already-owned'; // doesn't use up this opponent
  return null;
}

/**
 * Award cards from these encounters, oldest match first (ties by match id, so the order never depends on how they
 * arrive). Changes `state` and returns the new awards. Running it again over the same encounters, or the same
 * match twice, awards nothing more.
 */
export function award(encounters, state, opts = {}) {
  const list = [...encounters].sort((a, b) => a.at - b.at || String(a.matchId).localeCompare(String(b.matchId)));
  const out = [];
  for (const e of list) {
    if (whyNot(e, state, opts)) continue;
    state.owned.add(e.card);
    state.from[e.opponentId] = e.card;
    out.push({ opponentId: e.opponentId, card: e.card, matchId: e.matchId });
  }
  return out;
}

/**
 * Collections from before this rule: each card you already have is credited to the first opponent (oldest match
 * first) who plays as it and hasn't given you one, so old opponents can't give a second card. Cards stay as they
 * are; only `from` is filled in.
 */
export function creditExisting(encounters, state) {
  const credited = new Set(Object.values(state.from));
  const list = [...encounters].sort((a, b) => a.at - b.at || String(a.matchId).localeCompare(String(b.matchId)));
  for (const e of list) {
    if (!e.opponentId || state.from[e.opponentId] || !state.owned.has(e.card) || credited.has(e.card)) continue;
    state.from[e.opponentId] = e.card;
    credited.add(e.card);
  }
  return state;
}

/** How a collection splits up: each House out of 8 (its King and Queen in all 4 decks), Kings and Queens out of 16. */
export function breakdown(owned) {
  const ids = [...(owned || [])];
  const houses = Object.fromEntries(SUITS.map((h) => [h, ids.filter((id) => id.split('-')[1] === h).length]));
  return {
    total: ids.length,
    houses,
    bestHouse: Math.max(0, ...Object.values(houses)),
    kings: ids.filter((id) => id.startsWith('king-')).length,
    queens: ids.filter((id) => id.startsWith('queen-')).length,
  };
}
