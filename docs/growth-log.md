# The Hour Brief: growth, SEO and AEO log

A running record of what was done to grow The Hour Brief: the app, search (SEO) and AI answers (AEO). Newest first. Each entry is
a date, what was done, by whom, and where it lives, so the history can be retold (write-ups, the YouTube series) and the work isn't
repeated.

---

## 26 December 2026

### Play Console snapshot (owner's screenshot, Android only)
![Play Console overview, 26 Dec 2026](story/2026-12-26-play-console.png)

The day after the Christmas gift campaign went live (25 Dec), with release 1.2.1 (vc21) in review:

| Metric | Value | Change |
|---|---|---|
| Device acquisitions | 40 | +567% |
| Device first opens | 33 | +450% |
| Monthly active devices | 52 | +300% |

- The change is against the previous period, as the Play Console overview shows it. The screenshot doesn't say which period.
- Store ratings the same day: Play 5.0 (8 reviews, 50+ downloads), App Store 5.0 (7 ratings).
- Going on in the same window:
  - gift referral campaign (25 Dec);
  - The Hour Word as the one daily game;
  - the 5-minute sprint;
  - "Continue in the app" from the web.

## 13 December 2026

### Redesign and speed (Claude, after the audit)
- **Learn and Voices** now use the landing page's night theme:
  - one top menu across Today's brief, Voices, Learn and Topics;
  - search plus instant category chips on the hubs;
  - card grids, with Voices cards on their theme artwork;
  - a reading-progress bar and related-article cards on article pages.

  Lighthouse: SEO 100, accessibility 94–95, speed 90–100.
- **Landing hero:** cut to the headline and two buttons, with parallax (the sky and text move at different speeds, phones fan out in 3D on scroll) and 3D rise and tilt on cards.
- **Every daily brief's footer** links to the landing page ("Get The Hour Brief app").
- **Edition speed went from 66 to 73–80** (main content in about 4.8 s, was 6.9 s). Google Analytics and Clarity now load after the page draws, and the phone loading screen is capped at 2.5 s, including past editions at deploy. Going further needs a rework of how Home builds itself.

### Free SEO audit (Claude, in place of Semrush until its limits reset in January)
- **Crawl of all 220 sitemap pages:** no errors, no redirects, no duplicate titles, every canonical correct, no broken internal links.
- **Fixed:**
  - titles longer than 70 characters on 179 pages (the brand is now added only when it fits);
  - descriptions over 160 characters on 141 pages;
  - two main headings on 8 static pages (the logo text was an h1).
- **Lighthouse (phone):**
  - SEO 100 on every page type;
  - the landing page went from 59 to 99–100 for speed (hero visible at first paint, stars start after load);
  - Learn and Voices pages score 100.
- **Still to do:**
  - edition pages: speed 66 (LCP 6.9 s, from the app shell's code);
  - Learn and Voices accessibility 93 (some muted text needs more contrast).

### Reddit drafts in the content plan
- `social/reddit-queue.json` holds 5 drafts, sent at 11:00 IST to the owner's Telegram on 15–19 Dec. Each comes with "Find a thread" buttons and the text to copy, and the owner posts by hand.
- The landing page shows 6 real store reviews from `testimonials.json`. They're quoted word for word, and the founder's own review is left out.

### Off-site work (owner, with Claude in Chrome)
The goal was **entity consistency**: the same name, description, founder, year, website and app IDs everywhere, tied together by Wikidata.

| Where | Status | Link / ID |
|---|---|---|
| Wikidata | Created | Q142536226: news website + mobile app, India, English, inception 2026, Instagram, YouTube, Crunchbase, AlternativeTo, App Store and Play IDs. Founder conflict-of-interest note on User:MilindRoy. "Founded by" not set: needs a founder item, which needs independent coverage first. |
| Product Hunt | Updated | Website → thehourbrief.com/?src=producthunt, plus store links |
| Crunchbase | Live | organization/the-hour-brief, person/milind-roy |
| AlternativeTo | In review | Alternative to Google News, Flipboard, SmartNews, Ground News. Untagged link (not allowed), so it shows as referrer alternativeto.net |
| SaaSHub | In review | 11 competitors (Inshorts, Morning Brew, Finshots, Google News…) |
| Indie Hackers | Live | indiehackers.com/product/the-hour-brief |
| Quora | 5 answers posted | P/E, block vs bulk deals, FDE, repo rate and EMIs, open-weight vs open-source; Learn links ?src=quora |
| LinkedIn Article | Published | Adapted "AI PM interview questions"; ?src=linkedin-article |
| Reddit | 5 drafts, not posted | Post by hand, one or two a day, after checking each subreddit's rules |
| BetaList | Skipped | Paid plan needed to go live |
| X brand handle | Created | x.com/Thehourbrief (growth stays on the founder's x.com/mRoyisRoyal) |
| Semrush | Free project | thehourbrief.com; Site Audit weekly on Saturdays; Position Tracking to switch to India/Mobile + 10 keywords |
| Search Console + Bing Webmaster | Verified, sitemap submitted (12 Dec) | Keep the Google TXT and Bing CNAME records in Cloudflare |

Source: the owner's `AEO-SEO-offsite-log-2026-12-13.md`, plus the directory listing kit, Quora/LinkedIn drafts and Reddit drafts.

### On-site and system changes (Claude)
- **Landing page** at www.thehourbrief.com (`landing.html`, served at "/" on the www host by `middleware.js`):
  - night-sky hero with live 3D phone mockups and an OS-aware download button;
  - today's lead stories and pictures, live from the edition;
  - why, features, how it works, where to get it (stores, QR, channels), FAQ, and a countdown to 7 AM;
  - full organisation, app and FAQ schema;
  - a testimonials section fed only by real quotes in `testimonials.json` (hidden while empty);
  - returning readers skip straight to the brief, and the apps and the-hour-brief.vercel.app still show the edition at "/".
- **Entity data (`tools/seo/build.mjs`):**
  - `sameAs`: Wikidata, Crunchbase, Product Hunt, Indie Hackers, X, Instagram, YouTube, Substack, the LinkedIn Page, the app stores, the podcast and the channels;
  - `founder`: Milind Roy, with his personal X, LinkedIn and Crunchbase.
- **AEO:**
  - `llms-full.txt`: the full text of every Learn and Voices piece, rebuilt on every deploy and linked from `llms.txt`.
  - The Learn writer must use question headings and dated figures, checked by `learn.mjs --check` from 14 Dec.
  - The Voices writer adds an "In short" line, dated facts, full names and a question subheading. The pages show "In short" as their quotable answer.
- **Tracking:**
  - a Growth tile for visits from AI assistants (ChatGPT, Perplexity, Gemini, Claude, Copilot);
  - Voices page views counted;
  - Telegram, Substack and Threads referrals counted as social;
  - clicks between pages on the new domain no longer counted as an outside source.
- **Store listings:** iOS keywords for 1.1.9 (`mba` and `widget` in, `startup` and `economy` out), the website set to thehourbrief.com, and 1.1.9 release notes.

## 12 December 2026

- **Domain:** thehourbrief.com bought on Cloudflare, connected to Vercel (bare domain redirects to www), with email forwarding for hello@.
  - Search-facing addresses (canonical tags, sitemap, schema, Learn, Voices, Topics) use www.thehourbrief.com.
  - Pushes, the widget, share links and the apps stay on the-hour-brief.vercel.app, the only address the apps claim. That address must never redirect.
  - The R2 storage rules allow the new domain (story pictures, web Listen).
- **Every outgoing post uses the new address:**
  - X, LinkedIn, Telegram, WhatsApp, Reddit, YouTube and Shorts, the podcast text, the share kit, and the promo and SEO routines;
  - Voices links go to their own pages;
  - a final check converts every push link back to the app address.
- **Voices as search pages:** 29 pieces got their own indexable pages plus a hub, rebuilt by `voices-pages.yml` when Voices updates.
- **Learn analytics bug:** the article script crashed (a template string dropped regex backslashes), so views read zero from launch. Fixed and verified.
- **Retention changes:**
  - the morning push teases the story instead of giving it away;
  - the welcome is 2 screens, with the name asked once on a later day;
  - question 1 is shown on the Challenge card;
  - phone-web story cards get a "Continue in the app" line.

  Baseline numbers are in memory; compare on 19 Dec.
- **App 1.1.9:** Android build 18 (AAB in mobile/dist/play) and iOS build 10 (uploaded). Contents:
  - the widget redesign (featured story by time of day, pictures, Listen and Quiz) on both platforms;
  - one-tap "Add widget" on Android;
  - the widget picks up the new edition each morning;
  - links open the linked page first;
  - the new notification icon.

  The owner releases on 14 Dec.
- **Tried and reverted:** vertical Cards (both a paging version and a feed version). The owner chose to keep horizontal swiping.

---

## The plan

### What Claude does next (system)
1. **19 Dec report:**
   - next-day and 7-day return before and after the 12 Dec changes;
   - morning push opens, onboarding completion and quiz starts;
   - new-domain visits, AI-referred visits, Learn and Voices views;
   - early Search Console data.
2. **After the 1.1.9 release:**
   - set `app-version.json` to 1.1.9 so the update card and push go out;
   - make the widget screenshot (#2 in both stores);
   - cut a store preview video from `brand/promo`.
3. **App build 1.2.0:**
   - teach the apps to open www.thehourbrief.com links (iOS associated domains + Android intent filter, plus `assetlinks.json` and `apple-app-site-association` on the new domain);
   - an App Group so the iPhone widget shows the streak.
4. **Semrush Site Audit:** fix whatever it reports once the owner sends it.
5. **Directories:** add AlternativeTo and SaaSHub to `sameAs` once approved.
6. **Monthly AEO check:**
   - ask ChatGPT, Perplexity, Gemini and Google AI Mode "What is The Hour Brief?", "Who founded it?", "Best daily news brief apps in India for AI and the stock market" and "Alternatives to Inshorts / Finshots / Morning Brew";
   - log whether the brand appears, whether the facts are right, and which sources are cited.

### What the owner does
- Release 1.1.9 (14 Dec), test the iPhone widget on TestFlight first, and paste the new keywords and Marketing URL.
- Post the Reddit drafts, one or two a day.
- Collect 3–6 real reader quotes (name + role, with permission) for `testimonials.json`.
- Update profile website links with the `?src=` tags from the plan.

### Two-week app go-to-market (14–28 December)
Turns this week's assets into installs.

| Days | Push | Assets already built | Measure (Growth page) |
|---|---|---|---|
| 14–15 Dec | **Release 1.1.9 + "new widget" moment.** A post on X, LinkedIn, Instagram and the WhatsApp channel with a 15-second widget clip; the update push to existing readers | Widget, release notes, update card and push | Installs per day, update-tap rate |
| 14–20 Dec | **Ratings drive.** Ask league players, friends, college and office groups and channel members for an honest rating; the in-app review prompt runs too | In-app review | Store ratings count (target 20+ at 4.5+) |
| 15–28 Dec | **Landing page as the hub.** Every profile, post and directory points to www.thehourbrief.com; the landing page converts with OS-aware download buttons | Landing page, `?src=` tags | "On thehourbrief.com" visits → "Get the app" taps → installs |
| 15–28 Dec | **Search and AI answers.** Learn daily (now quotable), Voices pages, Quora and Reddit answers, directories live | Learn, Voices, llms-full.txt, Wikidata | Learn/Voices views, AI-assistant visits, Search Console clicks |
| 16–28 Dec | **Web to app.** 5× more people read on the web: "Continue in the app" on story cards, the install bar, and the landing page dock | Continue-in-app line | `story-card` and `landing-*` taps |
| 21–22 Dec | **Weekly recap moment.** The Sunday recap as a carousel, a Short and a Substack post, each linking the landing page | Recap, carousel, Short, Substack kit | Sunday spike in visits and installs |
| 26–28 Dec | **"Year in brief" special.** A 2026-in-review edition and quiz (shareable score) | Quiz share, OG images | Shares, quiz plays, new installs |
| Daily | **Retention.** Teaser morning push, quiz on the Challenge card, streak pushes, the widget on the home screen | All live | Next-day return (target from ~0 to 20%+), streak count |

**Target for 28 Dec:**
- 3× the current daily new installs;
- 20+ store ratings;
- 20% of new users coming back the next day;
- the first organic search and AI-assistant visits showing on the Growth page.
