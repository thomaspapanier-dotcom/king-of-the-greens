# Launch offer, recruiting and Houses

A plan for three things, written down so they're ready when we get to them. **Only Sworn is built so far** (on the phone, see below). Challenges are on hold until the game itself is right.

1. **The Founding 500:** a free first year for the first 500 verified players.
2. **Your Court:** badges and banners for bringing friends to K.O.G.
3. **Houses:** picking a suit, and the rules that keep suit challenges honest.

"Verified" throughout means the same thing the app already uses: the player confirmed their phone number with a texted code. One phone number, one account.

---

## 1. The Founding 500

**The offer:** the first 500 players to verify their accounts get their **first year free**, plus a **Founding Member** badge and banner.

- **No code needed.** The app counts verified accounts in order. Accounts 1 to 500 are Founding Members automatically, so there's no code to share around or type in.
- **The badge is the lasting prize.** Once the 500th player verifies, nobody can ever earn it again. A year from now, the free year is over, but the badge still says "I was here first."
- **The badge shows the number:** "Founding Member #37". Lower numbers become bragging rights.

### Codes, too (optional)

Codes are still useful when we want to hand out a free year on purpose, outside the 500. Examples: a golf club, a league, an event or a creator with an audience. Each code would have:
- a name (`PINEHURST-2027`), a number of uses (say 50) and an end date;
- the same free year, but **not** the Founding Member badge (that stays with the first 500).

### To check before launch

- **What "free" means.** This assumes K.O.G. charges for something (a subscription or a one-time unlock). We'll need to decide what that is first.
- **Apple and Google rules.** If K.O.G. is sold through the App Store or Google Play, their own systems handle free periods and offer codes, and they have rules about it. Check the current rules at launch time.

---

## 2. Your Court (recruiting)

Every player gets a personal code. When a friend signs up with it and verifies, that friend becomes a **Knight** of your Court. The more Knights you have, the rarer the badge and banner.

### How it reads in the app

> **Build your Court**
> Share your code **TOMMY-K7Q**. Every friend who joins with it and verifies their account becomes a Knight of your Court.
>
> | Knights | Reward |
> |---|---|
> | 1 | Common badge & banner |
> | 3 | Rare badge & banner |
> | 5 | Very Rare badge & banner |
> | 10 | Legendary badge & banner |
> | 15 | Impossible badge & banner |

A plainer version, if the Court theme is too much: **"Friends who join with your code: 1 → Common, 3 → Rare, 5 → Very Rare, 10 → Legendary, 15 → Impossible."**

### Suggested names (art to come)

| Knights | Rarity | Name |
|---|---|---|
| 1 | Common | **First Knight** |
| 3 | Rare | **The Royal Guard** |
| 5 | Very Rare | **Raise the Banners** |
| 10 | Legendary | **Holding Court** |
| 15 | Impossible | **Kingmaker** (Queens: **Queenmaker**) |

### When a friend counts as a Knight

A friend counts once they have done **all three**:
1. signed up with your code (it can't be added afterward);
2. verified their phone number;
3. played **3 ranked matches against at least 2 different players**.

Step 3 is what keeps this honest. Without it, someone could make 15 fake accounts with spare phone numbers and earn Impossible without bringing in a single real golfer. Three real matches is easy for a real friend and a lot of work for a fake one.

Other rules:
- A player can only ever be one person's Knight.
- Your Court shows each friend as "joined" until they finish step 3, then "Knighted", so you can see who still needs to play.
- No end date. If K.O.G. gets big, the higher tiers get harder to reach, which only makes them rarer.

### To decide

- **Impossible at 15 or 25?** 15 is the original plan. Golfers have big group chats, though, and one well-connected player could reach 15 in a weekend. 25 would keep Impossible truly rare. Either works.

---

## 3. Houses

When a player verifies, they pick **King or Queen** (already planned in [QUEENS.md](QUEENS.md), and that choice is permanent) and a **House**: Spades, Hearts, Diamonds or Clubs. Together that's their card: **King of Hearts**, **Queen of Spades**, and so on.

Houses open up a whole family of challenges ("Beat a King of Hearts", "Beat a ruler of a black suit while you're a red suit", "Beat a King or Queen of every suit"). See [QUEENS.md](QUEENS.md) for the first ideas.

### The problem: switching to help a friend

If changing House is free, these challenges can be faked. Your friend switches to Hearts, you beat him, he switches to Diamonds, you beat him again, and so on until you have the badge. That's boosting.

### The fix: four rules

1. **Switching has a cooldown.** You can change House **once every 90 days**. (Alternative: once per season, if K.O.G. has seasons by then.) The app shows when your next switch is allowed.
2. **"Sworn" status.** A player becomes **Sworn** to their House after **30 days** in it. Switching House starts the 30 days over. In the app, a Sworn player's card shows a small seal; it's a badge of pride as well as a rule.
3. **House challenges only count Sworn opponents.** "Beat a King of Hearts" counts only if that King of Hearts was Sworn when you played. A friend who keeps switching is never Sworn, so beating him never counts.
4. **Each opponent counts once per challenge.** "Beat a King of every suit" needs four different people. Beating the same friend in four Houses doesn't work, even if he waits out every cooldown.

Every ranked match also saves each player's House and Sworn status **as they were at the time**. Switching later never changes a past result, and it never takes away a badge already earned.

These four rules are enough to make any House challenge safe, so we can be as creative with them as we like.

### Built: Sworn and your own card (beta, on the phone)

- **Picking a deck doesn't give you its card.** Otherwise players would switch decks to collect every card.
- **Sworn after 30 days in your House.** Your card in Settings gets a red seal, and Settings and Cards Collected show the count ("day 12 of 30").
- **Your own card turns face up after 30 days with that same card.** The first time, that's the day you become Sworn. Changing your look (or, in the beta, King or Queen) restarts the 30 days for your card but keeps you Sworn. Switching House restarts both.
- **Earned stays earned.** A card that turned face up is saved, so switching later never takes it away.
- Players from before this start at day 0, and their own card went back face down.
- Not built yet: the 90-day switching cooldown, House challenges counting only Sworn opponents, and the loyalty badges below. They need accounts and ranked play, and the dates live on the phone until then.

### House Loyalty badges

A badge and banner for staying with your House. They count **match days**: days you played at least one ranked match in that House. Calendar days don't count. Otherwise a player could pick Hearts, never play, and collect Impossible a year later.

| Match days in one House | Rarity | Suggested name |
|---|---|---|
| 30 | Common | **Sworn In** |
| 60 | Rare | **True Colors** |
| 90 | Very Rare | **House Proud** |
| 180 | Legendary | **Pillar of the House** |
| 365 | Impossible | **Forever [House]** (e.g. **Forever Hearts**) |

- **Switching House resets the count.** That's the reason to stay loyal, and it's what makes 365 match days genuinely close to impossible.
- **Earned badges stay earned.** Reaching 60 days in Hearts and then switching keeps your Rare Hearts badge. Only the count toward the next one starts over.
- **One set per House.** Each House has its own version (its suit, its King and Queen in the art), so a player who switches loses progress, not the art they already have.

### To decide

- **Cooldown:** 90 days, or once per season?
- **Sworn after 30 days:** or a number of ranked matches instead (say 10)? Days are simpler to explain; matches are harder to game.
- **Picking a House:** at verification along with King or Queen, or later, the first time a player opens ranked?

---

## When this gets built (notes for later)

What the app will need to keep track of:
- **Founding 500:** the order accounts were verified in, and a "founding number" on each of the first 500.
- **Codes:** each code's name, uses left and end date; and which code each player used.
- **Your Court:** each player's personal code; who recruited whom (set once, at sign-up); and each recruit's progress toward Knighted.
- **Houses:** each player's House, the date they joined it, their match days in it and when they can next switch; and each player's House and Sworn status saved with every ranked match.

All of it depends on real accounts and ranked play, which aren't live yet (see [RANKED-PLAN.md](RANKED-PLAN.md) and [ACCOUNTS-SETUP.md](ACCOUNTS-SETUP.md)).
