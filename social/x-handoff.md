# Content → X handoff (Claude → Grok)

Set up 2026-12-18 from Milind's brief. Claude is the content strategist and editorial brain; Grok is the X execution and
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

## What we've learned
- (empty until the first weekly report)

---

## Idea bank

### XH-001 · proposed · building in public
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

### XH-002 · proposed · product/PM · AI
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
- **Opinion to confirm:** "the spec is the product".

### XH-003 · proposed · building in public · The Hour Brief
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

### XH-004 · proposed · product/PM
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
   > Same asks. Different timing. Completely different answers.
5. **Hooks:** "The question isn't what you ask users. It's when." · "Three asks I moved, and why."
6. **Follow-up:** the welcome cut to two screens (12 Dec) and what that taught.
7. **Type:** product/PM
- Facts: rating ask after quiz (29 Nov); sign-in moved out of the welcome (4 Dec); notification ask delayed (4 Dec); welcome cut to two screens (12 Dec).
- **Note:** "Completely different answers" implies a measured result. Keep it only if Milind has seen the numbers; otherwise use "and it felt far less pushy".

### XH-005 · proposed · AI · consumer tech
1. **Core insight:** News is now consumed inside AI assistants; publishers should be callable, not just crawlable.
2. **Why interesting:** Timely (MCP adoption), concrete (The Hour Brief is in the official MCP registry), and has a clear opinion.
3. **Format:** long post.
4. **Draft:**
   > People increasingly ask ChatGPT or Claude "what happened today" instead of opening a news site.
   >
   > So I made The Hour Brief callable: an MCP connector, listed in the official MCP registry. Add it and ask "what's in today's Hour Brief?" and you get sourced stories with links back.
   >
   > Being crawlable was the old game. Being callable is the new one.
5. **Hooks:** "SEO was about being found. The next thing is being called." · "My news brief now lives inside ChatGPT and Claude. Here's why."
6. **Follow-up:** the same tools power a Telegram bot, one source, many surfaces.
7. **Type:** AI · The Hour Brief
- Facts: MCP server live 17 Dec 2026, registry name io.github.Milindroy699/the-hour-brief, 12 tools.
- **Opinion to confirm:** "being callable is the new game". Don't claim people "increasingly" do this as a statistic; it's framed as an observation.
