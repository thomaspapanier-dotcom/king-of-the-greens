# Launch offer, recruiting and Houses

A plan for three things, written down so they're ready when we get to them. **Only Sworn is built so far** (on the phone, see Houses below). Challenges are on hold until the game itself is right.

1. **The Founding 500:** a free first year for the first 500 verified players.
2. **Your Court:** badges and banners for bringing friends to K.O.G.
3. **Houses:** picking a suit, and the rules that keep suit challenges honest.

"Verified" throughout means the same thing the app already uses: the player confirmed their phone number with a texted code. One phone number, one account.

---

## 1. The Founding 500

**The offer:** the first 500 players to verify their accounts get their **first year free**, plus a **Founding Member** badge and banner.

*Not to be confused with the **Founding Period**: the first 12 months after launch, when there are no seasons and no rank resets. See [SEASONS.md](SEASONS.md).*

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
> | 15 | Mythic badge & banner |

A plainer version, if the Court theme is too much: **"Friends who join with your code: 1 → Common, 3 → Rare, 5 → Very Rare, 10 → Legendary, 15 → Mythic."**

### Suggested names (art to come)

| Knights | Rarity | Name |
|---|---|---|
| 1 | Common | **First Knight** |
| 3 | Rare | **The Royal Guard** |
| 5 | Very Rare | **Raise the Banners** |
| 10 | Legendary | **Holding Court** |
| 15 | Mythic | **Kingmaker** (Queens: **Queenmaker**) |

### When a friend counts as a Knight

A friend counts once they have done **all three**:
1. signed up with your code (it can't be added afterward);
2. verified their phone number;
3. played **3 ranked matches against at least 2 different players**.

Step 3 is what keeps this honest. Without it, someone could make 15 fake accounts with spare phone numbers and earn Mythic without bringing in a single real golfer. Three real matches is easy for a real friend and a lot of work for a fake one.

Other rules:
- A player can only ever be one person's Knight.
- Your Court shows each friend as "joined" until they finish step 3, then "Knighted", so you can see who still needs to play.
- No end date. If K.O.G. gets big, the higher tiers get harder to reach, which only makes them rarer.

### To decide

- **Mythic at 15 or 25?** 15 is the original plan. Golfers have big group chats, though, and one well-connected player could reach 15 in a weekend. 25 would keep Mythic truly rare. Either works.

---

## 3. Houses

When a player verifies, they pick **King or Queen** (already planned in [QUEENS.md](QUEENS.md), and that choice is permanent) and a **House**: Spades, Hearts, Diamonds or Clubs. Together that's their card: **King of Hearts**, **Queen of Spades**, and so on.

Houses open up a whole family of challenges ("Beat a King of Hearts", "Beat a ruler of a black suit while you're a red suit", "Beat a King or Queen of every suit"). See [QUEENS.md](QUEENS.md) for the first ideas.

### The problem: switching to help a friend

If changing House is free, these challenges can be faked. Your friend switches to Hearts, you beat him, he switches to Diamonds, you beat him again, and so on until you have the badge. That's boosting.

### The fix: four rules

1. **A 90-day wait after switching.** Once you're Sworn, switching House means your days in the new House only start counting **90 days later**. The app explains why: this stops *boosting*, switching Houses so friends can earn another House's banners and badges from challenges. (Not Sworn yet? Switching just starts your days over.)
2. **"Sworn" status.** You become **Sworn** to your House once you have **15 days** in it **and 3 ranked matches**. To stay Sworn, play **at least 3 ranked matches in every 120-day period** (periods start the day your days start). A period that ends with fewer than 3 costs you Sworn, and your days start over from the end of that period. A Sworn player's card shows a small red seal.
3. **House challenges only count Sworn opponents.** "Beat a King of Hearts" counts only if that King of Hearts was Sworn when you played. A friend who keeps switching is never Sworn, so beating him never counts.
4. **Each opponent counts once per challenge.** "Beat a King of every suit" needs four different people. Beating the same friend in four Houses doesn't work, even if he waits out every wait.

Every ranked match also saves each player's House and Sworn status **as they were at the time**. Switching later never changes a past result, and it never takes away a badge already earned.

These four rules are enough to make any House challenge safe, so we can be as creative with them as we like.

**Example (why 120 days):** Tommy joins the House of Hearts on January 1. It's too cold to putt until spring. He plays 3 ranked matches between March 21 and April 17 (period 1, Jan 1 to Apr 30: met, and he's Sworn on April 17). Next he plays one match on July 6 and two on July 17 (period 2, May 1 to Aug 28: met). He plays 3 more before the season ends in October (period 3, Aug 29 to Dec 26: met). Four months gives cold-weather players room; three months might not.

### Built: Sworn and your own card (beta, on the phone)

- **Picking a deck doesn't give you its card.** Otherwise players would switch decks to collect every card.
- **Sworn, the 120-day periods and the 90-day wait work as above.** Settings and Cards Collected show your days, your matches this period and how long until the next one, and the confirm screen warns a Sworn player before switching House.
- **Ranked isn't open yet,** so until it is, finished matches against someone else (with you as a player) stand in for ranked matches.
- **Your own card turns face up once you're Sworn and have held that card 15 days.** Changing your look (or, in the beta, King or Queen) restarts the 15 days for your card but keeps you Sworn.
- **Earned stays earned.** A card that turned face up is saved, so switching later never takes it away.
- Players from before this start at day 0, and their own card went back face down.
- **The House Loyalty challenges are in the app** (Challenges → House Loyalty, your own House's five first): each House has five of its own, so 20 in all. They're earned for real from your days, and saved: if a missed 120-day period starts your days over, or you switch House, your badges and banners stay. Their art is being made in ChatGPT (prompts in [CHALLENGE-PROMPTS.md](CHALLENGE-PROMPTS.md)).
- **Every ruler has a legend** (`LEGEND` in js/app.js): two or three sentences about who that King or Queen is, told from their card's outfit and pose, ending with a line about the House. It shows on the ruler card in Settings and on the big card view, and is the same for every look.
- Not built yet: House challenges counting only Sworn opponents. It needs accounts and ranked play, and the dates live on the phone until then.

### House Loyalty badges

A badge and banner for staying with your House. They count your **days in the House**, which only keep counting while you play at least 3 ranked matches in every 120-day period (the same rule as staying Sworn). So a player can't pick Hearts, never play, and collect Mythic a year later.

| Days in one House | Rarity | Spades | Hearts | Clubs | Diamonds |
|---|---|---|---|---|---|
| 30 | Common | Dress Code | Heartbeat | Island Time | Rough Cut |
| 60 | Rare | Inner Circle | Bleed Red | Golden Hour | Iced Out |
| 90 | Very Rare | Old Money | Heartbreaker | Four-Leaf | Made Under Pressure |
| 180 | Legendary | Founder’s Portrait | Heart of the House | Endless Summer | Brilliant Cut |
| 365 | Mythic | Legacy | Lionheart | Paradise Found | Priceless |

- **Switching House resets the count** (with the 90-day wait if you were Sworn). That's the reason to stay loyal.
- **Earned badges stay earned.** Reaching 60 days in Hearts and then switching keeps your Rare Hearts badge. Only the count toward the next one starts over.
- **Each House has its own five,** with their own names and art in that House's world. A player who switches loses progress, not the badges they already have, and can start on the new House's five.

### To decide

- ~~Picking a House~~ **Decided:** not at sign-up. Setup is just King or Queen and a deck; players choose their House later from the small House card on the home screen, which opens the House screen (legend, Sworn, House Loyalty challenges, switching).

---

## When this gets built (notes for later)

What the app will need to keep track of:
- **Founding 500:** the order accounts were verified in, and a "founding number" on each of the first 500.
- **Codes:** each code's name, uses left and end date; and which code each player used.
- **Your Court:** each player's personal code; who recruited whom (set once, at sign-up); and each recruit's progress toward Knighted.
- **Houses:** each player's House, the date they joined it, their match days in it and when they can next switch; and each player's House and Sworn status saved with every ranked match.

All of it depends on real accounts and ranked play, which aren't live yet (see [RANKED-PLAN.md](RANKED-PLAN.md) and [ACCOUNTS-SETUP.md](ACCOUNTS-SETUP.md)).
