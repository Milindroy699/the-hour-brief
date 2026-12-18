# Content → X handoff (Claude → Grok)

Set up 2026-12-18 from Milind's brief. Approval (2026-12-18): Milind trusts Claude's judgement, so ideas Claude proposes count as approved unless he objects, except anything that states a personal experience or opinion he hasn't expressed (Claude keeps those out, or marks them). Claude is the content strategist and editorial brain; Grok is the X execution and
growth layer. The goal is a recognisable personal brand for Milind, a PM who builds, not maximum impressions.

## Pillars
Product management · AI · building products · fintech · consumer technology · startups · product thinking · lessons from
operating and building · The Hour Brief · the journey of a PM who builds.

## Content principles
Prioritise, in order: interesting ideas, original observations, real experiences, specific examples, useful insights,
strong opinions Milind can defend. No manufactured controversy or engagement bait. **Never invent experiences, numbers,
achievements or opinions.** An opinion is only "Milind's" once he has approved it; until then it is marked *proposed*.

## Fact sources Claude may use (nothing else)
- The project's own history: git log, release notes, `docs/growth-log.md`, the 30-day plan (`social/x-30day.json`).
- Numbers from the growth page (Search Console, installs, channels) with the date they were read.
- What Milind has said in conversation. Fintech or past-job experiences only when Milind supplies them.

## Per idea (Claude's output, for Milind's approval)
1. Core insight
2. Why it is interesting
3. Recommended X format (single post · long post (Premium) · thread · reply · quote · poll)
4. Draft X post
5. Two alternate hooks
6. Optional follow-up angle
7. Type: personal brand · building in public · product/PM · AI · The Hour Brief

Status flow: `proposed` → `approved` (Milind) → `handed off` (to Grok) → `posted` → `reviewed` (weekly loop).

## Handoff to Grok (only for approved ideas)
```
CONTENT ID:
CONTENT PILLAR:
CORE IDEA:
APPROVED COPY:
HOOK:
CONTEXT:
KEY FACTS / NUMBERS:
DO NOT CHANGE:
OPTIONAL X ANGLES:
```
Grok may: shorten the copy, improve the hook, adapt formatting for X, suggest variations, find relevant conversations,
schedule the approved post.
Grok may NOT: invent facts, change the underlying opinion, manufacture personal experiences, turn every post into
engagement bait, force The Hour Brief into unrelated content, publish without approval.

## Weekly feedback loop (Grok → Claude, every Sunday)
Grok sends, per post: content ID, date/time, format, hook used, impressions, engagements, replies (and how many were real
conversations), profile visits, follows attributed, link clicks, notable repliers (who they are: PMs, founders, students…).
Claude analyses: which ideas resonated · which topics drew the right audience (PMs, builders, founders) · which hooks and
formats worked · which posts started real conversations · which gained followers · which only gained impressions.
Output: 5 bullets (keep / change / stop / try / audience note) and updates to this file's "What we've learned". Strategy
follows the brand goal, not the highest-impression format.


## Engagement plan (from 21 Dec 2026)

**Goal:** become known as *the PM who builds in public with AI*. Judge success by the right people following and talking,
not impressions.

**Weekly rhythm (one considered brand post a day at ~10:30 IST, on top of the 30-day plan's daily posts):**
| Day | Pillar | Kind of idea |
|---|---|---|
| Mon | Product / PM | a rule or framework learned from building (XH-004 style) |
| Tue | AI | how AI changes the work: agents, specs, evals, being callable (XH-002, XH-005) |
| Wed | Building in public | a real number from the growth page, what it taught (XH-003) |
| Thu | Product thinking | a teardown of a company move from the week's editions: the problem, the options, the choice |
| Fri | Building in public | a deletion, a failure, a fix (XH-001) |
| Sat | Personal / fintech / consumer tech | a story or view only Milind can tell (needs his input; skipped if none) |
| Sun | Reflection | what the week taught + the weekly review below |

**Mix target (per 4 weeks):** PM/product 30% · AI 25% · building in public 25% · consumer tech/fintech/startups 10% ·
The Hour Brief 10%. The Hour Brief appears only where it's genuinely the example.

**Engagement habits (Grok helps, Milind decides):**
- Reply to every thoughtful reply within the first hour; ask a follow-up question back.
- Each brand post gets one follow-up reply with the evidence (dates, screenshot, link) so the post itself stays clean.
- 10–20 replies a day on posts by PMs, founders and AI builders (the 30-day plan's reply sessions), adding one fact or angle.
- Repost-with-comment one good PM/AI post a day from someone else; credit them.

**Experiments (one variable at a time, one week each):**
1. Week of 21 Dec: format: single post vs long post (Premium) for the same pillar.
2. Week of 28 Dec: hook style: a number first ("4 months, 120 editions…") vs a claim first ("My best decisions were deletions").
3. Week of 4 Jan: time: 10:30 vs 20:00 IST for the brand post.
4. Week of 11 Jan: evidence: post with a screenshot vs without.

**Scorecard (what "working" means, in order):**
1. Follows per 1,000 impressions (are the right people choosing to follow?)
2. Replies from target people (PMs, founders, builders, students preparing for PM roles) that become real conversations
3. Profile visits, then clicks to thehourbrief.com/x (visits show on the growth page under X)
4. Bookmarks (people saving an idea)
5. Impressions last: reach without follows is noise.

**The weekly loop (Sunday):** Grok sends the numbers above per post (template in "Weekly feedback loop"). Claude scores
each post, keeps the pillar/format/hook rows of the table below up to date, writes 5 bullets (keep · change · stop · try ·
audience note) and adjusts next week's ideas: more of what earns follows and conversations from the right people, fewer of
what only earns impressions. The mix target only moves if a pillar keeps underperforming for 3 weeks.

| Week | Best post (follows/1k) | Worst | Format result | Hook result | Audience note | Change for next week |
|---|---|---|---|---|---|---|
| 21–27 Dec | | | | | | |

## What we've learned
- (empty until the first weekly report)

---

## Idea bank

### XH-001 · approved · building in public
1. **Core insight:** Most of the product's best changes were removals, not additions.
2. **Why interesting:** Builders talk about shipping; few show the deletion log. It's counter-intuitive and checkable.
3. **Format:** single post, then a reply listing the removals with dates.
4. **Draft:**
   > Four months of building The Hour Brief, and the changes that helped most were deletions.
   >
   > A 13-minute audio version. A section-reorder screen on first launch. A vertical swipe feed. A 2.5-second "open in app" screen.
   >
   > All shipped. All removed. The product got better each time.
5. **Hooks:** "My best product decisions this year were all deletions." · "The fastest way I improved my app: I removed things."
6. **Follow-up:** how to tell a feature should die (nobody uses it vs. people use it and leave).
7. **Type:** building in public · product/PM
- Facts (from git history): 13-minute Full reading switched off 25 Sep 2026; section picker moved off first launch 26 Sep; vertical cards trial removed 12 Dec; 2.5 s white app page removed 14 Dec.

### XH-002 · approved · product/PM · AI
1. **Core insight:** With an AI agent doing the writing, the spec is the product.
2. **Why interesting:** PMs worry AI replaces them; this reframes the PM job as writing the brief the agent works from, and checking where mistakes cost most.
3. **Format:** long post (Premium).
4. **Draft:**
   > An AI agent writes every edition of The Hour Brief. I don't write the news.
   >
   > What I do: decide what it covers, how long, in what tone, what it must never do, and which section I check by hand every morning (the stock market, where an error costs readers most).
   >
   > That turned out to be the PM job, just with a different teammate. The spec is the product.
5. **Hooks:** "AI didn't take my PM job. It made the spec the whole job." · "If you can't write it down, your AI agent can't build it."
6. **Follow-up:** what a good spec for an agent contains (examples of good output, hard rules, where a human checks).
7. **Type:** product/PM · AI
- Facts: AI agent writes each edition; Milind reviews the Stock Market section every morning since 21 Nov 2026; corrections logged publicly.
- Opinion approved by Milind (2026-12-18): "the spec is the product".

### XH-003 · approved · building in public · The Hour Brief
1. **Core insight:** On a new site, fresh and specific pages beat broad evergreen ones in Google.
2. **Why interesting:** Most SEO advice says "write evergreen"; real early data from a new domain says otherwise. Builders like real numbers.
3. **Format:** single post with a screenshot of the growth page's "What's working" table.
4. **Draft:**
   > My first weeks of Google data on a brand-new domain:
   >
   > Pages about today's news: average position ~46.
   > Broad evergreen explainers: ~75.
   > My daily "news today India" page: position 6.
   >
   > On a new site, freshness and specificity win. Big sites already own the broad terms.
5. **Hooks:** "Everyone says write evergreen content. My data says the opposite (for now)." · "A brand-new site can't win broad searches. It can win today's."
6. **Follow-up:** the learning loop: the site now reads its own search data every morning and adjusts what it writes.
7. **Type:** building in public · The Hour Brief
- Facts: Search Console, 12–18 Dec 2026, about 90–520 impressions depending on window; re-check the numbers on the day of posting.

### XH-004 · approved · product/PM
1. **Core insight:** Timing is UX: when you ask matters as much as what you ask.
2. **Why interesting:** A concrete, reusable rule set from a real app.
3. **Format:** single post.
4. **Draft:**
   > Rules I ended up with after 4 months of building a consumer app:
   >
   > Ask for a review after a good moment (finishing the quiz), not at launch.
   > Ask for sign-in after value, not on screen one.
   > Ask for notifications after day 1.
   >
   > Same asks. Different timing. It felt far less pushy.
5. **Hooks:** "The question isn't what you ask users. It's when." · "Three asks I moved, and why."
6. **Follow-up:** the welcome cut to two screens (12 Dec) and what that taught.
7. **Type:** product/PM
- Facts: rating ask after quiz (29 Nov); sign-in moved out of the welcome (4 Dec); notification ask delayed (4 Dec); welcome cut to two screens (12 Dec).
- Edited at approval: "Completely different answers" → "It felt far less pushy" (no measured result to claim yet).

### XH-005 · approved · AI · consumer tech
1. **Core insight:** News is now consumed inside AI assistants; publishers should be callable, not just crawlable.
2. **Why interesting:** Timely (MCP adoption), concrete (The Hour Brief is in the official MCP registry), and has a clear opinion.
3. **Format:** long post.
4. **Draft:**
   > You can now ask ChatGPT or Claude "what happened today" instead of opening a news site.
   >
   > So I made The Hour Brief callable: an MCP connector, listed in the official MCP registry. Add it and ask "what's in today's Hour Brief?" and you get sourced stories with links back.
   >
   > Being crawlable was the old game. Being callable is the new one.
5. **Hooks:** "SEO was about being found. The next thing is being called." · "My news brief now lives inside ChatGPT and Claude. Here's why."
6. **Follow-up:** the same tools power a Telegram bot, one source, many surfaces.
7. **Type:** AI · The Hour Brief
- Facts: MCP server live 17 Dec 2026, registry name io.github.Milindroy699/the-hour-brief, 12 tools.
- Opinion approved by Milind (2026-12-18): "being callable is the new game". Don't claim people "increasingly" do this as a statistic; it's framed as an observation.

---

## Handoffs to Grok (approved)

```
CONTENT ID: XH-001
CONTENT PILLAR: Building in public · Product
CORE IDEA: The product's best changes were deletions, not additions.
APPROVED COPY:
Four months of building The Hour Brief, and the changes that helped most were deletions.

A 13-minute audio version. A section-reorder screen on first launch. A vertical swipe feed. A 2.5-second "open in app" screen.

All shipped. All removed. The product got better each time.
HOOK: Four months of building The Hour Brief, and the changes that helped most were deletions.
CONTEXT: Milind (PM) builds The Hour Brief, a daily AI, business and Indian-markets brief, solo with an AI agent.
KEY FACTS / NUMBERS: 13-minute audio switched off 25 Sep 2026 · reorder screen moved off first launch 26 Sep · vertical cards removed 12 Dec · 2.5 s "open in app" page removed 14 Dec.
DO NOT CHANGE: the four examples; "All shipped. All removed."; no claim of a measured uplift.
OPTIONAL X ANGLES: reply with the dated list; follow-up post on how to tell a feature should die.
SLOT: Fri 25 Dec, 10:30 IST
```

```
CONTENT ID: XH-002
CONTENT PILLAR: Product / PM · AI
CORE IDEA: With an AI agent doing the writing, the spec is the product.
APPROVED COPY:
An AI agent writes every edition of The Hour Brief. I don't write the news.

What I do: decide what it covers, how long, in what tone, what it must never do, and which section I check by hand every morning (the stock market, where an error costs readers most).

That turned out to be the PM job, just with a different teammate. The spec is the product.
HOOK: An AI agent writes every edition of The Hour Brief. I don't write the news.
CONTEXT: Milind reviews the Stock Market section every morning since 21 Nov 2026; corrections are logged publicly.
KEY FACTS / NUMBERS: AI agent writes each edition; daily human review of markets since 21 Nov 2026.
DO NOT CHANGE: "The spec is the product." ; that he reviews the markets section by hand.
OPTIONAL X ANGLES: long post (Premium); follow-up: what a good agent spec contains.
SLOT: Tue 22 Dec, 10:30 IST
```

```
CONTENT ID: XH-003
CONTENT PILLAR: Building in public · The Hour Brief
CORE IDEA: On a new domain, fresh and specific pages beat broad evergreen ones in Google.
APPROVED COPY:
My first weeks of Google data on a brand-new domain:

Pages about today's news: average position ~46.
Broad evergreen explainers: ~75.
My daily "news today India" page: position 6.

On a new site, freshness and specificity win. Big sites already own the broad terms.
HOOK: My first weeks of Google data on a brand-new domain:
CONTEXT: From Google Search Console, 12–18 Dec 2026. Claude re-checks the numbers on the posting day (growth page › SEO › What's working) and updates them before handoff.
KEY FACTS / NUMBERS: fresh ~46 · evergreen ~75 · news-today-india position ~6 (as of 18 Dec 2026).
DO NOT CHANGE: the numbers (except Claude's posting-day refresh); "for a new site" framing (not a universal SEO rule).
OPTIONAL X ANGLES: attach a screenshot of the What's working table; follow-up on the daily learning loop.
SLOT: Wed 23 Dec, 10:30 IST
```

```
CONTENT ID: XH-004
CONTENT PILLAR: Product / PM
CORE IDEA: Timing is UX: when you ask matters as much as what you ask.
APPROVED COPY:
Rules I ended up with after 4 months of building a consumer app:

Ask for a review after a good moment (finishing the quiz), not at launch.
Ask for sign-in after value, not on screen one.
Ask for notifications after day 1.

Same asks. Different timing. It felt far less pushy.
HOOK: Rules I ended up with after 4 months of building a consumer app:
CONTEXT: Changes shipped 29 Nov (rating ask after quiz), 4 Dec (sign-in out of the welcome, notification ask later), 12 Dec (welcome cut to two screens).
KEY FACTS / NUMBERS: the dates above; no conversion numbers.
DO NOT CHANGE: no claim of measured results.
OPTIONAL X ANGLES: follow-up on cutting the welcome to two screens.
SLOT: Mon 21 Dec, 10:30 IST
```

```
CONTENT ID: XH-005
CONTENT PILLAR: AI · The Hour Brief
CORE IDEA: Publishers should be callable by AI assistants, not just crawlable.
APPROVED COPY:
You can now ask ChatGPT or Claude "what happened today" instead of opening a news site.

So I made The Hour Brief callable: an MCP connector, listed in the official MCP registry. Add it and ask "what's in today's Hour Brief?" and you get sourced stories with links back.

Being crawlable was the old game. Being callable is the new one.
HOOK: Being crawlable was the old game. Being callable is the new one.
CONTEXT: MCP server live 17 Dec 2026 at thehourbrief.com/mcp; docs at thehourbrief.com/developers.html.
KEY FACTS / NUMBERS: official MCP registry entry io.github.Milindroy699/the-hour-brief; 12 tools; free, read-only.
DO NOT CHANGE: "callable" framing; no usage statistics (the first line is an observation, not a measured trend).
OPTIONAL X ANGLES: reply with setup steps (thehourbrief.com/developers.html); follow-up on the Telegram bot built on the same tools.
SLOT: Thu 24 Dec, 10:30 IST
```
