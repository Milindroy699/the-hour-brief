# Learn: The Hour Brief's search articles

One long-form article a day, written by the **"SEO writer"** routine, so people searching Google, or asking ChatGPT,
Perplexity or Gemini, find The Hour Brief. Owner's brief (2026-11-29): get organic readers, followers and app installs with
trending explainers, evergreen guides (product management, tech, AI, finance) linked to the brief, long-form pieces on what
happened (from the editions and Voices), and India-focused finance news.

## Each article
`learn/src/<slug>.json`, rendered by `node tools/seo/learn.mjs` into `learn/<slug>.html` + the hub. Commit the JSON **and**
the rendered HTML, `learn/index.html` and `learn/index.json`. `node tools/seo/learn.mjs --check` must pass first.

```json
{
  "slug": "what-rbi-repo-rate-cut-means-for-your-emi",
  "type": "explainer | interview | markets | finance | ai | product | voices | weekly",
  "audience": "mba | gmat | jobs | pro | investor (who this is for, see above)",
  "keyword": "the main search query this answers, as people type it (e.g. \"rbi repo rate cut emi impact\")",
  "tags": ["2-5 related queries"],
  "title": "20-70 chars, the query's words near the front, and a reason to click",
  "description": "70-160 chars: the answer in brief plus why it matters to the reader",
  "date": "YYYY-MM-DD (today, IST)",
  "updated": "YYYY-MM-DD (only when you revise an older article)",
  "answer": "120-600 chars: a direct, complete answer to the query in plain words. AI assistants and Google's snippets quote this. No preamble.",
  "why": "one sentence: why this matters to the reader personally (money, career, product, daily life)",
  "sections": [ { "h": "a question-shaped or clearly descriptive heading", "paras": ["…"], "list": ["optional bullet points"] } ],
  "faq": [ { "q": "a real question people ask (People also ask style)", "a": "a 1-3 sentence answer" } ],
  "brief": [ { "title": "a related story or Voices piece", "url": "/archive/2026-11-29.html#mkt-1 or /leaders.html#a=<id>" } ],
  "sources": [ { "title": "…", "url": "https://…", "publisher": "…" } ]
}
```
In `paras` only `**bold**` and `[text](url)` are allowed. Use 3-7 sections, 900-1,500 words in all, and 4-6 FAQs. Link at least
one story from an edition or a Voices piece in `brief` whenever there is one on the topic; that is how readers reach the app.

## Who it's for (owner, 2026-11-29): write every article for ONE of these readers, and say so in `audience`
| `audience` | Who | What they search | Why The Hour Brief helps them |
|---|---|---|---|
| `mba` | CAT / XAT / SNAP / NMAT takers and MBA aspirants heading into GD, WAT and PI rounds | "GD topics 2026", "current affairs for MBA interview", "WAT topics with answers", "PI questions on <news topic>" | 10 minutes a day keeps them interview-ready on business, economy and tech news, with a take for each story |
| `gmat` | GMAT / GRE takers applying to MBA and master's programmes in India and abroad | "MBA interview current affairs", "why MBA essay examples", "business news for MBA applicants" | the global business and tech context interviewers expect, daily |
| `jobs` | students and freshers preparing for job interviews: product, consulting, analyst, STEM and tech roles; campus placements | "product manager interview questions", "guesstimate questions with answers", "case interview examples", "tech interview current affairs" | real, current examples to use in answers; the quiz keeps them sharp |
| `pro` | working professionals who want to stay current and build product sense and first-principles thinking | "<concept> explained", "first principles thinking examples", "<company> strategy explained" | the day's news with the implication spelled out, plus Voices' best long-form thinking |
| `investor` | everyday Indian investors | "why is Sensex falling today", "<company> results explained", "SIP vs lump sum" | what moved the market and why, in plain words (never advice) |

Formats that work for these readers (use them often, alongside the weekday plan below):
- **"GD topics this week"** (`mba`): 5 topics from the week's editions, each with background, 3 points for, 3 against, a strong opening line and a data point to quote. Sunday is a good day for it (it can replace the weekly roundup on alternate Sundays).
- **"Current affairs for interviews"** (`mba`, `gmat`, `jobs`): the month's or week's stories an interviewer may ask about, each with a likely question and how to answer it.
- **Interview question banks** (`jobs`): product sense, guesstimates, metrics and case questions built on a real company from the editions, with a worked answer.
- **First principles / product teardown** (`pro`): one company move from the news, broken down: the problem, the options, why they chose this, what it teaches.
Every article ends by showing that reader how the app fits their routine (the rendered page adds a call to action written for their `audience`; in the body, one natural line is enough, never a sales pitch).

## What to write: one a day, by IST weekday
| Day | type | What |
|---|---|---|
| Mon | `explainer` | The biggest India business or tech story in today's edition, explained: what happened, why, what it means for you, what to watch next. |
| Tue | `product` | Interview prep or product thinking: a PM / case / guesstimate question bank on a real company from the editions (`jobs`), or an evergreen product guide from the backlog (`pro`). |
| Wed | `markets` | India markets and the economy: today's market story explained (Sensex, Nifty, RBI, GDP, inflation, IPOs, results) for an ordinary investor. |
| Thu | `ai` | AI and technology: a concept people are searching for right now, explained with this week's news (agents, a new model, a breach, chips). |
| Fri | `voices` | The week's strongest Voices roundup turned into a standalone long read for people searching the idea (link the Voices piece). |
| Sat | `finance` | Evergreen personal finance for India (backlog below), with current numbers from the editions where they apply. |
| Sun | `weekly` | Alternate Sundays: "GD topics this week" for MBA aspirants (`mba`), or "This week in India business and tech" (the five stories from Sunday's recap, each with what it means). |

Choosing the query (you cannot see search volumes, so use judgement):
- Prefer what people in India actually type: "what is…", "why is… falling", "… explained", "… meaning", "how does… affect…", "… news today", plus company, product and policy names.
- If your web search tool works, search the topic and use the related questions you see for the FAQ. If it doesn't, write the FAQ from the questions a reader would obviously have.
- Never repeat a `keyword` already in `learn/index.json`; to cover a topic again, update the old article (set `updated`) instead of writing a near-copy.
- Take evergreen topics from `learn/backlog.json` (oldest first) and remove the one you used.

## Trending today: read `learn/trends.json` first (from 2026-12-25; owner: "if crude is trending, write on it")
Every morning at 07:00 IST `.github/workflows/trends.yml` scores what is trending in India right now: how many of Google
News India's top business and tech headlines mention each topic against that topic's own usual (its last 7 days), plus
Google Trends India searches. Trending searches get most of their traffic in the first day or two, so this comes first:
1. If `trends.json` is dated today and its first pick with `"strong": true` has `"action": "write"`, **today's new article
   is on that trend**, whatever the weekday type (use the pick's `type`, or the type that fits better). On a refresh day,
   do the refresh too: that is the only day you write two.
2. A pick is a cluster ("Crude oil", "Sensex and Nifty", "AI models"). Read its `news` headlines and choose the **specific
   story** behind the spike; the keyword is what a worried reader types today: "crude oil price today why rising",
   "why is sensex falling today 25 december", "petrol price hike india december 2026". Put the date or month in the title
   ("Crude oil price today (25 Dec 2026): why it jumped and what it means for India"), answer why it moved, what it
   means for an Indian reader (petrol, rupee, inflation, stocks, EMIs, jobs), and what to watch next.
3. The headlines in `news` are leads, not sources: find the original reports with web search and cite those (and the
   edition's own story in `brief` when there is one). If you can't confirm the facts from real sources, skip the trend
   and follow the weekday plan. Never invent prices, numbers or quotes; never tell readers to buy or sell.
4. `"action": "refresh"` means a Learn article on it exists from the last 7 days (`article`): make today's piece an update
   of that article instead of a new one (keep its slug, set `updated`, add a dated "What changed on <date>" section).
   `"covered"` means it was written in the last 2 days: leave it and take the next strong pick, else the weekday plan.
5. Say "Trend: <topic>" in the commit message so the Growth page can tell trend pieces apart.
If the file is missing, not dated today, or has no strong pick, use the learning loop and weekday plan below as usual.

## Learning loop: read `learn/signals.json` first (from 2026-12-18)
Every morning before you run, `.github/workflows/seo-signals.yml` reads Google Search Console and writes
`learn/signals.json`: what Google shows us for, at what position, and which kinds of article earn visibility. It is the
score for your past choices. **Read it before choosing today's topic and follow it:**
1. **`lessons`**: plain rules learned from our own numbers. Treat them as part of this spec (they beat any general SEO advice).
2. **Refresh day:** if today's date is divisible by `policy.refreshEvery` (day-of-month % 3 == 0) **and** `refresh` has a
   Learn article with 10+ impressions, improve that article instead of writing a new one: keep its slug and keyword, set
   `updated` to today, add a section or FAQ that answers each search in its `queries` list in the searcher's own words,
   refresh dated numbers, and add internal links (today pages, topic pages, newer Learn articles). Commit as usual.
   (Today and topic pages in `refresh` are rebuilt by code, not by you; ignore them for refresh days.)
   If no Learn article qualifies, strengthen the first page in `topicsToStrengthen` instead: in `tools/seo/topics.json`, give
   that topic an `about` (2-3 short paragraphs: what it is, why it matters to an Indian reader now, what to watch; dated
   numbers; link a Learn article or today page) , a `faq` of 3-5 `{ "q", "a" }` that answer its `queries` in the searcher's
   words, and `aboutUpdated` (today). Same rules: sourced facts only, not advice. Then run `node tools/seo/build.mjs --check`
   if it exists, else just commit `tools/seo/topics.json` (the deploy rebuilds the page).
3. **New article days:** keep the weekday type, but choose the topic so it scores well:
   - prefer a search in `gaps` that fits today's type (we are already shown for it, with no page made for it);
   - prefer types in `policy.doMore`; still write types in `policy.explore` when their weekday comes (that is how we learn);
   - make it **specific and current**: dated, tied to this week's edition, Indian context in the keyword and title
     ("… in India", "… for freshers", "… results Q3 FY27", "… vs …"), not a broad head term big sites already own;
   - when a broad article in `pages` ranks past position 50, write a narrower spin-off of it and link the two both ways.
4. **Never game it:** no near-duplicate articles, no keyword stuffing, no invented facts to chase a query. If the signals
   file is missing or older than 3 days, follow the weekday plan as before.

## Topical map: `learn/hubs.json` (from 2026-12-23)
Five guide hubs (stock market basics, IPOs, AI explained, PM interview prep, MBA GD/PI). Every new article sets
`"hub": "<hub slug>"` when it fits one, and you add its slug to that hub's `articles` list (in reading order: basics
before advanced). On new-article days, after the signals rules above, **prefer a topic from a hub's `plan` list** that
fits today's type (remove it from `plan` when written). Link the hub page once in the body
(`/learn/<hub slug>.html`). Never force an article into a hub that doesn't fit; leave `hub` out instead.

## Competition check (before choosing a keyword)
- Prefer queries where `learn/signals.json` shows us at positions 8-30 (striking distance) or in `gaps`.
- Prefer long, specific questions (4+ words, Indian context, a date or company name) over head terms.
- If your web search works, search the exact keyword: if the whole first page is Moneycontrol, Economic Times,
  Groww, Zerodha Varsity, Investopedia or Wikipedia AND none of them is specific to this week's news, pick a narrower
  angle (a company, a date, "for freshers", "vs") instead. Write down the angle you chose in the commit message.

## Linking (internal links are how new pages get found and ranked)
- In the body, link 1-3 times to the most relevant fixed pages: `/today/sensex-nifty-today.html` (markets), `/today/ai-news-today.html`
  (AI), `/today/business-news-india-today.html` (business), `/today/news-today-india.html` (current affairs, GD/interview prep).
- Link one earlier Learn article on a related topic when one exists (`learn/index.json`), with descriptive anchor text, never "click here".

## Rules
- Every fact comes from a source you list (the editions' own linked sources, Voices sources, or official pages). No invented numbers or quotes. Not investment advice: never tell readers to buy or sell.
- Write for a smart reader in a hurry, not for a crawler: a real point of view, concrete examples and Indian context (₹, Indian companies) where relevant. No keyword stuffing, no filler intros.
- Follow the voice rules in `social/README.md`: titles and the first line create intrigue and say why it matters to the reader.

## Written to be quoted by AI assistants (from 2026-12-14; `node tools/seo/learn.mjs --check` enforces the first two)
ChatGPT, Perplexity, Gemini and Copilot answer questions by lifting a clear sentence and crediting its page. Make that easy:
- **At least 2 section headings are questions people actually type** ("How is the P/E ratio calculated?"), and the first sentence under each answers it in full on its own.
- **Date every number**: "As of 12 December 2026, the repo rate is 5.75%", not "currently". The `answer` must contain at least one figure or date.
- One-sentence definitions for each key term ("A block deal is a single trade of at least ₹10 crore…"), so the sentence still makes sense when quoted alone.
- Where something is compared (two options, before and after, two companies), a short `list` with the same points for each side.
- Name the entities in full at first mention (Reserve Bank of India (RBI), Securities and Exchange Board of India (SEBI)).
