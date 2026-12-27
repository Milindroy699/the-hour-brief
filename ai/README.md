# AI tracker: latest AI models, what they're good for, new AI tools

Two files, kept current by the morning edition run (step 12c of the daily routine, from 2026-12-27). They feed:
- the web pages `/ai/` (hub), `/ai/latest-ai-models.html` and `/ai/new-ai-tools.html`, built on every deploy by
  `tools/seo/ai.mjs` (search pages: the owner wants strong SEO on this);
- the "New in AI" card and sheet on Home in the app (home.js).

Why (owner, 2026-12-27): most people care about three things: **which AI models are the latest**, **what they can use them
for**, and **which new tools are launching**. Every entry answers those three.

Check before committing: `node tools/seo/ai.mjs --check` (exit code 0 = fine). Never commit a file that fails.
`--check` also adds a page stub `ai/models/<id>.html` for any new model id: **commit those files too** (the host only serves
pages that exist in git; the deploy fills them in).

## Rules (all entries)
- **Released only.** Something people can use today (app, website, API or download), not an announcement, a waitlist,
  a leak or a rumour. "Rolling out" counts only once it has started for real users.
- **A real, working source**, preferably the maker's own announcement, docs or release notes. A news report (Reuters,
  The Verge, TechCrunch, The Information is paywalled: avoid) when there is no official post.
- **Never invent** a name, date, price, benchmark or feature. If a fact can't be confirmed, leave it out.
- **No rankings and no "best".** Benchmarks only as the maker's claim ("Google says it leads on…"), never as our verdict. Leave out leaderboard places and "ahead of X" lines entirely, even when the maker says them; `--check` rejects "rank", "leaderboard", "ahead of", "best" and "#1".
- **Plain words** for a working professional or student in India: what changed and what they can do with it. No jargon
  without a one-line explanation. Prices in the maker's currency, with ₹ when the maker publishes an Indian price.
- Text fields are plain text: no HTML, no markdown.

## `ai/models.json`: the latest model from each family
```json
{
  "updated": "2026-12-27",
  "models": [
    {
      "id": "openai-gpt",               // stable per family: maker + family, lowercase, hyphens
      "name": "GPT-5.2",
      "maker": "OpenAI",
      "released": "2026-11-12",          // the day it became usable
      "type": "Chat and reasoning",      // e.g. Chat and reasoning · Coding · Image · Video · Voice · Open-weights · Small/on-device
      "what": "One or two sentences: what it is and what is new compared with the previous version (max 280 characters).",
      "good_for": ["Three to five short, concrete uses", "e.g. Summarise a 50-page annual report", "Draft a cold email to a recruiter"],
      "access": "Where and how to use it, and the price if published (max 200 characters).",
      "open": false,                     // true when the weights are downloadable
      "source": { "name": "OpenAI", "url": "https://openai.com/..." }
    }
  ]
}
```
- **One entry per family** (e.g. OpenAI's GPT, OpenAI's image model, Anthropic's Claude, Google's Gemini, Google's Veo,
  Meta's Llama, xAI's Grok, Mistral, DeepSeek, Alibaba's Qwen, Microsoft, Amazon Nova, plus Indian models such as Sarvam
  when they ship). When a newer model in the family is released, **replace** the entry (same `id`) and add the launch to
  `launches.json`.
- Keep 8-20 families. Drop a family when its latest model is over 12 months old and nobody uses it.
- `good_for`: things a reader can actually try, starting with a verb. Only uses the maker or a solid report supports.

### The model card fields (owner, 2026-12-27: one card per model in the app and one search page per model)
Every model also carries these. They fill the swipeable model cards on Home and `/ai/models/<id>.html`:
```json
      "use_cases": ["Use it to turn a 40-page RFP into a one-page bid/no-bid summary", "Use it to ..."],   // 3-5, each starts "Use it to ", max 140
      "benefits": ["Handles a whole codebase or a 300-page PDF in one go (1M-token context, per Anthropic)"],    // 2-4, max 160: why people pick it
      "limits": ["Slower and pricier than Sonnet for quick everyday questions (Anthropic's own guidance)"],      // 0-3, max 160: what to watch out for
      "sources": [{ "name": "The Verge review", "url": "https://..." }]                                          // 0-4 more sources, besides `source`
```
- **Use cases first**: concrete jobs a working professional or student can do, in plain words, with an Indian example where natural.
- **Benefits and limits are claims, so each one needs support** in `source` or `sources` (the maker's announcement, model
  card, docs or pricing page; or a named review or test by a known outlet). Say whose claim it is when it's a maker claim.
- **Limits only when sourced.** Makers' own stated limits (model card "limitations", higher price, slower speed, region or
  plan restrictions, knowledge cutoff, no image input…) count. **If nothing sourced exists, use `[]`**: never guess a
  weakness, never compare with a named rival unless the source does.
- Same no-rankings rule: no "best", "ahead of", "#1".

## `ai/launches.json`: what launched, newest first
```json
{
  "updated": "2026-12-27",
  "items": [
    {
      "date": "2026-12-26",              // the day it became available (IST date of the announcement is fine)
      "name": "Gemini Neon",
      "maker": "Google",
      "kind": "model",                   // model | tool | feature (a new capability inside an existing product)
      "what": "What it is, one or two sentences (max 280 characters).",
      "use": "Use it to ... one concrete thing a reader can do with it (max 160 characters, starts with 'Use it to').",
      "access": "Free in the Gemini app; API for developers (max 200 characters).",
      "source": { "name": "Google blog", "url": "https://blog.google/..." },
      "story": "2026-12-26#ai-2"          // optional: the edition story that covered it (date#data-story-id)
    }
  ]
}
```
- Each morning: add launches from the last 1-2 days (0-5 a day; **zero is fine**, never pad). No duplicates: same
  `name` + `maker` is one entry.
- Keep 90 days; drop older items.
- `top` (optional, true): **the day's top events, at most 3 a day** (`--check` enforces it). The app's New in AI cards show
  only these as full cards; everything else sits on one "Everything else in AI" card and on the web pages, so nothing is
  lost. Owner, 2026-12-27: "synthesise the information and show the top events only daily, otherwise there will be too much
  AI and information overload … think from the user's hat and ensure nothing is missed."
  Pick by what changes things for a working professional or student: a new flagship model from a major lab, something
  free/usable by millions today (in India too), or a launch several creators covered (see creator leads). Not: minor
  version bumps, enterprise-only betas, developer-only SDK changes. A day with nothing big gets 0 or 1 top item; never pad.
- `explained_by` (optional): `{ "name": "Vaibhav Sisinty", "url": "https://www.youtube.com/watch?v=..." }` when a watched
  creator's video explains this launch well. It is shown as "Explained by" next to the source; it is **never** the source.

## Creator leads: `ai/creator-leads.json` (read it every morning)
A Vercel job (api/leaders.js `?job=ai`, 06:00 IST) reads the uploads of the AI creators in `ai/creators.json` (Vaibhav
Sisinty, Matt Wolfe, The AI Advantage, Skill Leap AI, Varun Mayya) and commits the last 14 days of launch-looking videos:
title, description and, for a few a month, the full transcript. Use them so **nothing important is missed**:
1. Go through every lead from the last 3 days. For each launch it mentions, find the maker's own announcement (or a named
   news report). Confirmed and released → add it (or it is already there). Not confirmed, announced-only, a rumour, a
   waitlist, or the creator's opinion → leave it out. Never copy a claim, number or ranking from a video.
2. A launch two or more creators covered is a strong `top` candidate.
3. Add `explained_by` with the clearest creator video about it (one link). Roundup videos ("28 AI updates") explain many
   launches: link them only when the video clearly covers that launch.
- `kind: tool` covers new apps, agents, browser extensions, developer tools and AI features that are a product of their
  own. Indian launches are welcome when they are real and usable.
