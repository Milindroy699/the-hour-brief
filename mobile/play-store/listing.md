# Google Play — release package (v1.0.0)

## 1.2.1 (versionCode 20), 2026-12-25: paste these

- **Bundle:** `mobile/dist/play/TheHourBrief-1.2.1-vc21.aab` (signed, verified). It replaces 1.2.0 vc19 and 1.2.1 vc20: discard either if it is still a draft or in review.
- **Feature graphic:** `mobile/play-store/feature-graphic-1024x500.png` (re-rendered 25 Dec: today's Home, "Quiz & games" chip).
- **Phone screenshots:** `mobile/play-store/screenshots/` 01–08 (01 welcome, 02 Home, 03 story, 04 Listen, 05 the 5-minute sprint, 06 quiz, 07 The Hour Word, 08 Voices). Delete the old ones first.
- **Christmas season, Play only (until 6 Jan):** use `mobile/play-store/screenshots-xmas/` 01–08 instead (Home with the gift card, the gift tree, night frames) and `mobile/play-store/icon-512-xmas.png` as the app icon (Store presence › Main store listing › Graphics; listing only, phones keep the normal icon). **On 6 Jan:** swap back to `screenshots/` and `icon-512.png`. These are listing edits, so they need no new release (Play may review them, usually within hours). App Store stays on the normal set (it only changes screenshots with a new version).
- **Short description (76/80):** Daily AI, business & stock market news in 7 min, plus a quiz and a word game
- **Release notes (275/500):**
```
<en-US>
New: the 5-minute sprint. At 7:30 AM the morning notification becomes a 5-minute countdown: swipe today's brief, take the quiz and play The Hour Word before it runs out.
Also: links from thehourbrief.com now open straight in the app, a refreshed welcome, and smaller fixes.
</en-US>
```
- **Full description (1.2.1, 2404/4000):**

```
Get your morning hour back. The Hour Brief is your daily news summary for India: the top headlines in AI and technology, business and startup news from India and the world, and stock market news on what Sensex and Nifty did and why (share market news without the noise). Ready by 7 AM, and about 7 minutes to listen.

Every edition has three sections:
• AI & Tech: the AI and tech news that actually mattered today
• Product & Business: business and startup news from India and around the world
• Stock Market: how Sensex, Nifty and the US markets closed, the day's movers, and why

New: the 5-minute sprint
• At 7:30 AM the morning notification becomes a 5-minute countdown: swipe the brief, take the quiz, play The Hour Word
• Beat your best time, or skip a day; it's your choice

Read it, listen to it, or both:
• Swipe through one story at a time: a short summary, a one-line takeaway, and a link to the original source
• Listen in about 7 minutes: the brief read aloud in an AI-generated Indian-English voice, with the screen off. The same episode is a podcast on Spotify, Apple Podcasts and Amazon Music.
• A morning reminder at the time you choose, and a home screen widget with today's top story

Daily quiz and games:
• Five quick questions on the day's news, about a minute
• The Hour Word: a five-letter word from the day's news, six tries
• Streaks, badges and a score you can share; play the quiz with friends, your class or your office in a private league
• Good practice for current affairs: interviews, MBA and CAT prep, UPSC and banking exams

Voices, for deeper reading:
• Every week, one long read each on Tech & AI, Business, Product and Finance: the best thinking from the week's podcasts, newsletters and talks
• Every piece names who said it and links to the original

Also:
• Past editions archive, a day look and a night look, works offline
• The brief every morning on WhatsApp and Telegram too

How it's made: each edition is researched and written with AI from public reporting and market data, and every item links to its source. Voices pieces are written with AI from the podcasts, newsletters and talks they cite. The Stock Market section is reviewed by a person each morning after it publishes, and corrections are noted on the story. Nothing here is investment advice.

Free, no ads, and no sign-up needed to read. Sign in (optional) to keep your streak on every phone.
```

Assets (git-ignored, upload from here): `mobile/dist/play-store/`
`icon-512.png` (App icon) · `feature-graphic-1024x500.png` (Feature graphic, made by `node tools/brand/feature-graphic.mjs`) · `screenshots/` (8 phone screenshots, 1080×1919; `node tools/brand/screenshots.mjs` remakes them). All of these are in this folder now; the old copies in `mobile/dist/play-store/` show the retired stopwatch icon, do not upload those.

## Release

| | |
|---|---|
| Package | `app.thehourbrief` |
| Version name | **1.0.0** |
| Version code | **2** (Play rejected code 1 as already used; bump by 1 for every later upload) |
| Bundle | `mobile/dist/the-hour-brief-1.0.0-vc2.aab` — signed with the upload key (SHA-256 `CE:1E:B6:18:…:F1:E5:35`) |
| Release name (Console) | `2 (1.0.0)` |
| Track order | Internal testing → Closed testing (12+ testers, 14 days) → Production |

### Which bundle to upload

- **Upload `the-hour-brief-1.1.2-vc6.aab`** (versionCode 6). It supersedes everything before it, including `1.1.1-vc4` and `1.1.2-vc5` (the Console rejected vc5 as "already used"; a version code can never be reused, so bump it again if 6 is ever refused).
- New in vc5/vc6: the app icon and launch screen (from the Stitch design). The redesigned screens (app bar, tabs, Audio, quiz) ship with the website, which the app loads, so they appear as soon as the site is deployed. Fresh Play screenshots (1080x1919, light and dark) are in `mobile/play-store/screenshots/` (`node tools/brand/screenshots.mjs` remakes them); replace the old ones in the Console. Upload `play-store/icon-512.png` as the **App icon** in Main store listing so the store and the installed app match.
- `1.0.0-vc2` was rejected under the News and Magazines policy (no easy-to-find contact page). That is fixed in the site the app loads (`/contact.html`, a Contact link in every edition's nav and footer) and in the Console fields listed below. `1.1.0-vc3` was never uploaded; do not use it.
- What it contains vs 1.0.0: daily reminder (local notification), image sharing (Filesystem plugin, cache folder only), a native rating prompt (in-app review), and Listen (text-to-speech plugin for the on-device fallback; the main recording is a web audio file). Permissions: `INTERNET`, `VIBRATE`, `POST_NOTIFICATIONS`, `RECEIVE_BOOT_COMPLETED`, `WAKE_LOCK`. No exact-alarm and no storage permissions. Target and compile SDK 36, min SDK 24.
- Notes for 1.1.2 (370 chars): `<en-US>` Listen to today's brief in an AI-generated Indian-English voice, with an Audio screen and chapters. Take the daily quiz with a weekly streak calendar and challenge friends in private leagues. Choose which sections you see and in what order. Save stories, set a daily reminder and pick a text size. New app icon, launch screen and a refreshed design, plus a Contact page. </en-US>

### Release notes ("What's new", max 500 chars — paste with the tags)

1.1.4 (versionCode 10), 2026-11-21:
```
<en-US>
• Morning notifications with the day's sharpest story, plus an evening quiz teaser
• Leagues: play the daily quiz against friends, your class or your office; invite with a 6-character code
• Voices: weekly long reads on what the best minds in tech, business, product and finance are saying
• The brief is now a podcast on Spotify, Apple Podcasts and Amazon Music
• Steadier loading and a cleaner swipe-card reader
</en-US>
```


```
<en-US>
Welcome to The Hour Brief for Android.

• A fresh edition every morning: AI & tech, product & business, and the Indian and global markets
• Built for one sitting: every story has a short summary you can expand and a one-line takeaway
• Share any edition, pull down to refresh any time, and the next edition opens on its own once it's ready
• Follows your phone's light or dark theme
</en-US>
```

Internal / closed testing note: `Testing build 1.0.0 — please check that it installs, opens today's edition, links open in your browser, and Share works.`

## Release notes 1.1.9 (vc18, 2026-12-13)

A redesigned home-screen widget: today's lead story with its picture, plus Listen and the daily quiz in one tap. Add it straight from the app. Links now open the right story, the widget picks up the new edition each morning, and there's a new notification icon.

## Release notes 1.1.8 (vc16, 2026-12-05)

```
• A home screen widget: today's top story in AI, business and markets, plus one tap to the daily quiz
• Story pictures in notifications
• Opens faster, and Voices scrolls smoothly
• Read first: no sign-in needed to start, and your progress stays put
• Share a story with its picture card
```

## Store listing

- **App name (26/30):** The Hour Brief: Daily News   _(was "The Hour Brief"; updated 2026-11-21 for search)_
- **Short description (75/80, 2026-12-05):** Daily news summary: AI, business & stock market headlines in 7 min + a quiz
  _(was: AI, business & stock market news daily. Read or listen in 7 min, then the quiz.)_
- **Category:** News & Magazines · **Free** · **No ads**
- **Contact:** milindroy101292@gmail.com · website https://www.thehourbrief.com (from 2026-12-13) · contact page https://the-hour-brief.vercel.app/contact.html
- **Privacy policy:** https://the-hour-brief.vercel.app/privacy.html

**Full description**  _(updated 2026-12-05 for search: daily news, news summary, business news, stock market / share market news, AI news, headlines, current affairs; adds the widget, picture notifications, Today tab)_

```
The Hour Brief is your daily news summary for India: the top headlines in AI and technology, business and startup news from India and the world, and stock market news on what Sensex and Nifty did and why. One short brief every morning, ready by 7 AM, built for one sitting of about 10 minutes.

Every day's news, in three sections:
• AI news & tech: the AI and technology stories that actually mattered today
• Business news: companies, startups, IPOs and the economy, in India and worldwide
• Stock market news: how Sensex, Nifty and the US markets closed, the day's movers, and why (share market news without the noise)

Read it, listen to it, or both:
• Swipe through today's news one story at a time in the Today tab
• Every story has a short summary, a one-line takeaway, and a link to its original source
• Listen in about 7 minutes: the morning brief read aloud in an AI-generated Indian-English voice, with the screen off. The same episode is a podcast on Spotify, Apple Podcasts and Amazon Music.
• Choose the sections you want and set your own text size

On your home screen:
• A home screen widget with today's top headline in AI, business and markets, and one tap to the daily quiz
• A morning notification with the day's biggest story and its picture

Daily current affairs quiz:
• Five quick questions on today's news, about a minute
• Streaks, badges and themes you unlock, and a score you can share
• Leagues: play against friends, your college class or your office team, and compare scores every day
• Great practice for current affairs and GK: interviews, MBA and CAT prep, UPSC and banking exams

Voices, for deeper reading:
• Every week, one long read each on Tech & AI, Business, Product and Finance: the best thinking from the people worth listening to, from the week's podcasts, newsletters and talks
• Every piece names who said it and links to the original

Also:
• Past editions archive, light and dark mode, works offline
• The brief every morning on WhatsApp and Telegram too
• Free, no ads, and no sign-up needed to read. Sign in (optional) to keep your streak on every phone.

How it's made: each edition is researched and written with AI from public reporting and market data, and every item links to its source. The Stock Market section is reviewed by a person each morning after it publishes, and corrections are noted on the story. Nothing here is investment advice.

Daily news, made short. Free.
```

## App content answers

- **App access:** all functionality available without login.
- **Ads:** No. **Advertising ID:** No.
- **Target audience:** 18 and over (avoids the Families policy).
- **News app declaration:** yes, it's a news/information app. It is AI-researched and says so on the About page.
- **Financial features:** none (market figures are informational, no trading or accounts).
- **Content rating (IARC):** category *Reference, News or Educational*. Answer honestly for tech, business and market news: no violence, sexual content, profanity, drugs or gambling; no user-to-user interaction (comments are hidden in the app); no location sharing; no purchases.

## Data safety

Nothing is sold. League members can see each other's generated name and score (that is the feature); declare it as not "shared" with third parties. Vercel, MailerLite and Upstash process data on your behalf (service providers, not "sharing"). Data is encrypted in transit (HTTPS). Users can request deletion by email (see privacy policy).

| Data type | Collected | Why | Optional |
|---|---|---|---|
| Email address (Personal info) | Yes | App functionality (newsletter delivery via MailerLite) | Yes — only if they subscribe |
| App interactions (App activity) | Yes | Analytics; app functionality (👍/👎 vote totals) | No |
| Device or other IDs | Yes | Fraud prevention (one-way IP hash kept ~24 h to stop repeat voting) and App functionality (the random app-generated ID used only if the reader joins a friends league, linked to a generated name and daily score, kept ~120 days) | No (leagues part: only if they use leagues) |
| Other actions (App activity) | Yes | App functionality — the daily quiz score shown to league members | Yes — only if they use leagues |

Judgement calls to confirm before submitting:
- Vercel Web Analytics also reports country, device and browser in aggregate. To be conservative, also declare **Approximate location** and **App info and performance**, and consider adding "country, device type and browser" to the analytics sentence in `privacy.html` (it currently says only page views and referrers). Declaring slightly more than you collect is safe; declaring less is what gets apps rejected.
- **Comments are hidden inside the app** (`capacitor-bridge.js`), so no user-generated content is collected or shown via the app. Play's UGC policy would otherwise require in-app reporting and blocking.

## News and Magazines policy: contact requirements

Play flagged the app for lacking an easy-to-find contact page. Fixes shipped in the site (the app loads it): `/contact.html` (labelled "Contact us", email address, reply time), a "Contact" pill in every edition's section nav, a labelled "Contact us:" block with the email in every edition's footer, and a link from About, Privacy and the archive. A CI check fails if the latest edition ever loses the link. Console values:

- **Grow users → Store presence → Store settings → Store listing contact details:** Email `milindroy101292@gmail.com`; Website `https://the-hour-brief.vercel.app`.
- **App content → News and Magazines declaration:** category News app, contact information URL `https://the-hour-brief.vercel.app/contact.html`; re-check every answer is still accurate.
- Social media links do not count as contact information. The app must show content under three months old (a new edition every day) and name the original source of each article (each story links its publisher).

## Before you submit

1. **Deploy the site first.** The comments-hiding and reading-layout changes live in `capacitor-bridge.js`, `mobile.css` and `mobile.js`, which the app loads from the live site. Play's reviewers will see the comments section until those are deployed.
2. Upload `the-hour-brief-1.0.0-vc2.aab`. Play rejects reused version codes, so bump `versionCode` in `android/app/build.gradle` before every future build (`./gradlew bundleRelease`).
3. Keep `mobile/android/thb-upload-key.jks` + `keystore.properties` backed up (copies are in `~`).
