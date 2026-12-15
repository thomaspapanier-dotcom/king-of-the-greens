# The Founding Period, seasons and House Wars

The settings are in `js/ranked.js`, in the "competitive calendar" section at the end of the file. The server tables are in `supabase/seasons.sql`. That file is prepared but **not run yet**.

## 1. The Founding Period (the first year)

The Founding Period is the **first 12 months after K.O.G.'s official public launch**. It doesn't count from the beta or from testing.

During it:

- No rank resets and no rating (Elo / MMR) resets. Players keep climbing the one ranked ladder.
- No official seasons.
- No seasonal House Wars and no seasonal championships.
- Everything players earn carries forward.

"Founding 500" is a different thing: it's the launch offer for the first 500 players (see [LAUNCH-AND-HOUSES.md](LAUNCH-AND-HOUSES.md)).

**On launch day:** set `CALENDAR.launchDate` to the launch date, for example `'2027-04-01'`. Until then the app is in its beta (`phase()` returns `'beta'`). From that date the app shows "Founding Period until …" with the real end date.

## 2. The 6- and 12-month reviews

`reviewDates()` gives the two review dates: about 6 and 12 months after launch. They are **reminders only**. A review never starts a season or resets anything by itself. Whether to start seasons is the administrator's decision.

What to look at (`REVIEW_METRICS`, all from the server):

- total registered players;
- monthly and weekly active players;
- active ranked players;
- ranked matches completed;
- average days between ranked matches;
- average rank progression;
- House population and participation;
- where players are (Leagues, Realms, Kingdoms);
- player retention.

## 3. Turning seasons on (after the Founding Period, when there are enough players)

1. **Add a season** to `CALENDAR.seasons`: `{ id, name, start: 'YYYY-MM-DD', end: 'YYYY-MM-DD', reset, rewards, houseWars }`. On the server it's a row in `seasons`.
   - The plan is **6-month seasons** (`CALENDAR.seasonMonths = 6`).
   - 4-month seasons are possible later if enough people play. `checkSeason` accepts about 4 to 6 months.
2. **Check it:** `checkSeason(season)` must return no problems. It refuses a season that:
   - starts inside the Founding Period;
   - has no real dates;
   - overlaps another season;
   - uses a rank reset rule that isn't approved.
3. **Approve a soft reset rule** (see section 4), or leave `reset` out for a season without a rank reset.
4. **Turn seasons on:** set `CALENDAR.seasonsEnabled = true`.

Only then does `currentSeason()` return the season, and only between its real start and end dates. Then:

- the profile's **Career / Current season** switch appears;
- the season's name and end date show.

Nothing in the app makes up season dates, countdowns or results.

## 4. Soft rank resets (need approval)

A new season never sends anyone back to the bottom of the ladder. A soft reset moves each rating part of the way back toward the middle (1450). It then replays a few placement matches, so the ladder re-sorts quickly and matchmaking stays fair.

The rules are in `RESET_RULES`. The only one written so far is a proposal, **not approved**:

| Rule | What it does | Approved |
|---|---|---|
| `halfway-3` | Halfway back to 1450, then 3 placement matches. Example: Gold at 1850 starts the season at 1650. | **No** |

`softReset(rating, rule)` changes nothing until the rule has `approved: true`. Approving it, or writing a different formula, is the administrator's call.

## 5. What a season never resets

The list is `CAREER_KEEPS` in `js/ranked.js`:

- career ranked wins and losses;
- career win %;
- lifetime putting stats;
- the win % golf ball;
- conquests;
- badges and banners;
- cards collected;
- Royal Passport;
- Royal Rivals;
- House Loyalty, Sworn status and veteran years.

The **highest career rank and rating** are kept forever too (`careerPeak`). A reset never lowers them.

## 6. Competitive history on the profile

My profile has a **Competitive history** section. Today it shows only:

- **Highest career rank** and **highest career rating:** blank until the server stores them (`profiles.ranked_peak_rank_index`, `ranked_peak_mmr`).
- A line saying where the calendar stands: beta, Founding Period until a date, or the current season.

Previous season finishes, championships and House Wars points appear only from real rows in `season_results` once seasons have run. Nothing shows during the Founding Period.

## 7. House Wars (later)

House Wars stay off (`CALENDAR.houseWarsEnabled = false`). They only run inside a real season that has `houseWars: true`. The scoring formula is decided and approved separately (`HOUSE_WARS.formula` is empty). Whatever formula is chosen, House Wars must:

- set **all four Houses** against each other;
- count **each player's contribution** to their House;
- be **fair to small Houses** (scored per active player, not raw totals);
- crown a **seasonal champion House**, kept in a **permanent championship history**;
- **name the top contributors**;
- have **safeguards against exploits:**
  - only verified ranked matches count;
  - a repeat opponent counts less (the same `repeatFactor` as ranked);
  - points don't follow a player who switches House mid-season;
  - the server, not a phone, decides the score.
