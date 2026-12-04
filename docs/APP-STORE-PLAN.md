# App Store plan: King of the Greens on the iPhone by spring 2027

**Goal:** K.O.G. on sale in the Apple App Store by **spring 2027**. To leave room for Apple's review and a bounce or two, the working target is to **send the app to Apple by March 31, 2027**, so it's live by late April.

Written December 4, 2026. Today the game runs as a website (GitHub Pages) that people can add to their home screen. Accounts are built but **not switched on yet** (no Supabase project).

---

## 1. How the website becomes an App Store app

We keep the game we've built and put it inside a real iPhone app with **Capacitor**, a free tool made for exactly this. The same screens and rules run inside an app shell, and the shell gives us the iPhone features a website can't use.

Apple turns down apps that are "just a website in a box" (App Review Guideline 4.2), so the app needs real iPhone features. K.O.G. will have several:

| iPhone feature | What it's for |
|---|---|
| **Sign in with Apple** | One-tap sign-up. Apple requires it (or an equally private option) when an app offers Google sign-in. |
| **Push notifications** | "Your ranked match is locked in," "Ben accepted your invite," "Your round is ready to check." |
| **In-app subscription** | The $9.99/year ranked subscription, the free trial and the Founding 500 free year. |
| **Zero the hole** (optional, for try-hards) | Exact putt distances with the camera. See section 4. |
| **Haptics and sounds** | A buzz when a ball drops, the hawk on an eagle. |
| **Location** (later) | Checking in at a course for Find Match. |

The website can keep running for friends who already use it.

---

## 2. What you'll need to do (only you can)

1. **Join the Apple Developer Program: $99 a year, as yourself** (decided December 4, 2026). Do this first; everything else waits on it.
   - Easiest on your iPhone: install Apple's free **Apple Developer** app, sign in with your Apple ID (it needs two-factor sign-in turned on), tap **Account → Enroll Now**, and follow the steps. Use your legal name exactly as on your ID.
   - Pay the $99 in the app. Approval usually takes a day or two, and Apple emails you.
   - The App Store will show your own name as the seller. If you form a company later, Apple can move the account over to it.
2. **Get a way to build iPhone apps.** Apple only lets iPhone apps be built on a Mac (with its free Xcode program). This computer is Windows, so pick one:
   - **A Mac mini** (about $600 new, less refurbished). This is the most reliable choice: I can build, test and send updates from it directly. **Recommended.**
   - **A cloud build service** (for example Codemagic, free for small use): the app is built on a Mac in the cloud. This is cheaper, but slower to fix problems and harder to test the camera feature.
3. **Your iPhone for testing.** You'll install test builds through Apple's **TestFlight** app.
4. **Bank and tax forms in App Store Connect** so Apple can pay you for subscriptions.
5. **Turn on accounts** (Supabase): the steps are already written in [ACCOUNTS-SETUP.md](ACCOUNTS-SETUP.md).

---

## 3. Money: the subscription

The plan stays as decided: **no ads, ranked costs $9.99 a year**, with a long free trial at launch.

- **It has to be sold through Apple** inside the iPhone app (Apple's in-app purchase).
- **Apple's cut is 15%**, not 30%. Small businesses (under $1 million a year) get 15% through Apple's Small Business Program, which you sign up for once. That's about $8.49 to you per $9.99 subscription, before taxes.
- **Free trial:** Apple has this built in ("introductory offer"). A 3-month free trial at launch is fine, and it can be shortened to 1 month later.
- **The Founding 500 free year:** done on our server (the first 500 verified accounts get ranked free for a year). Apple's **offer codes** can handle the gift codes for clubs and events.
- **Paying on the website instead of through Apple:** US courts are still fighting over what Apple may charge when an app links to a website to pay. A ruling is expected sometime in 2027. **For launch, sell only through Apple** and look again once it's settled.
- **Optional helper:** **RevenueCat** handles the subscription bookkeeping (who's paid, trials, renewals) and is free until revenue is about $2,500 a month. It saves weeks of work.

---

## 4. "Zero the hole": exact distances for try-hards

### What it does

An **optional** measuring mode:
1. Point the camera at the cup with the crosshair on the hole, and tap **Zero the hole**.
2. Walk out with the camera pointed at the green. A big live readout shows the distance: **7 ft 4 in**.
3. The readout turns green while you're inside the round's range (Short 3–5 ft, Medium 6–9 ft, Long 10–15 ft). Drop your marker there.
4. Re-zero any time (a new hole after the leader moves play).

Up to 40–50 feet, so it also works for the Eagle round toss.

Players who don't care just pace it off like always. Nothing in the game requires it.

### Why it needs the App Store app

The website can only use GPS (accurate to 10–15 feet, useless on a green) and the motion sensors alone (they drift several feet in seconds). The app can use **ARKit**, the same technology as Apple's Measure app. ARKit watches the green through the camera while it tracks the phone's movement, so it stays accurate. iPhone Safari still has no way for a website to use it.

**Camera on the hole, not the phone in the cup.** ARKit needs to *see* the ground to lock on. A phone lying in the cup sees nothing, so we zero by pointing at the hole instead. It's just as quick.

### How accurate (to be tested)

These are expectations, not measurements:
- **Short and Medium:** within an inch or two.
- **Long, and out to 40–50 feet:** within a few inches. It gets a bit less exact the farther you walk.
- iPhones with a LiDAR sensor (the Pro models) lock on faster and hold better. Other recent iPhones work too.

### Bonus once distances are exact

- **Stats by real distance:** make % from exactly 4 ft, 8 ft or 12 ft, not just Short, Medium or Long.
- **Challenges** like "make a 14-footer in ranked" become possible (art later).

### Risk and plan

This is the hardest and least certain piece, so it's **built first, as a test, in January**. If it's accurate enough, it ships in version 1. If not, it waits for version 1.1 and doesn't hold up the launch.

---

## 5. Apple's other must-haves

- **Delete account inside the app.** Apple requires a button that deletes the account and its data.
- **Privacy policy** (a web page) and the App Store **privacy labels** (what data we collect and why: name, gamertag, photo, scores, phone number for verification, location if used).
- **A support page** (a simple web page with an email is enough).
- **A demo account for Apple's reviewer**, plus a note explaining the game is played on a real putting green. The reviewer can't putt, so solo play and a finished sample game should let them see everything.
- **Age rating:** the questionnaire. K.O.G. should land at 4+ or 9+, depending on chat and user photos.
- **No real brands** anywhere: logos, course names or famous tournaments (already our rule for the art).
- **App name:** check that "King of the Greens" is free in the App Store. The listing also gets a 30-character subtitle, for example "Putting game for real greens."

### The listing

- App icon at 1024 × 1024 (we have the art).
- Screenshots for the large iPhone size: the home screen, a round in play, the scorecard, the House page and challenges.
- Description, keywords, the support page and the privacy policy page.

---

## 6. Timeline

| When | What |
|---|---|
| **December 2026** | You: join the Apple Developer Program (as yourself) and pick a Mac mini or cloud builds. Me: finish the game rules and help switch on accounts (Supabase). |
| **January 2027** | The app shell running on your iPhone through TestFlight. Sign in with Apple. **Zero the hole test**: does it measure well enough? |
| **February 2027** | Subscription and free trial (in Apple's test mode). Founding 500. Delete account. Push notifications. Ranked matches over live sync. Privacy policy and support pages. |
| **March 2027** | Beta with friends on TestFlight (Apple does a quick check before outside testers can join). Fix what they find. Listing, screenshots, demo account. **Send to Apple by March 31.** |
| **April 2027** | Apple's review: usually 1–3 days, longer if they send it back with questions. **Launch.** |
| **May 2027** | Buffer for anything that slips. |

---

## 7. Costs

| Item | Cost |
|---|---|
| Apple Developer Program | $99 a year |
| Mac mini (if you go that way) | about $600 once |
| Cloud builds (instead of a Mac) | free to about $50 a month |
| Supabase (accounts and ranked) | free to start, $25 a month once it grows |
| Texts for phone verification (Twilio) | a few cents a text, plus about $1–2 a month for the number |
| RevenueCat (optional) | free until about $2,500 a month in revenue |
| Website pages (privacy and support) | free on GitHub Pages |

---

## 8. To decide

1. ~~Join Apple as yourself or as a company?~~ **Decided: as yourself.**
2. **Mac mini or cloud builds?** (Recommended: Mac mini.)
3. **Google Play too?** The same Capacitor app can build for Android ($25 once). Launch both together, or iPhone first?
4. **Countries:** the US only at launch, or everywhere Apple sells?
5. **Zero the hole in version 1 or 1.1?** This gets decided by the January test.

See also: [LAUNCH-AND-HOUSES.md](LAUNCH-AND-HOUSES.md) (Founding 500, recruiting, Houses), [RANKED-PLAN.md](RANKED-PLAN.md) (ranked and Find Match), [ACCOUNTS-SETUP.md](ACCOUNTS-SETUP.md) (turning on accounts).
