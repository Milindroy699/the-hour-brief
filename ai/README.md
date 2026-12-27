# AI tracker: latest AI models, what they're good for, new AI tools

Two files, kept current by the morning edition run (step 12c of the daily routine, from 2026-12-27). They feed:
- the web pages `/ai/` (hub), `/ai/latest-ai-models.html` and `/ai/new-ai-tools.html`, built on every deploy by
  `tools/seo/ai.mjs` (search pages: the owner wants strong SEO on this);
- the "New in AI" card and sheet on Home in the app (home.js).

Why (owner, 2026-12-27): most people care about three things: **which AI models are the latest**, **what they can use them
for**, and **which new tools are launching**. Every entry answers those three.

Check before committing: `node tools/seo/ai.mjs --check` (exit code 0 = fine). Never commit a file that fails.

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
- `kind: tool` covers new apps, agents, browser extensions, developer tools and AI features that are a product of their
  own. Indian launches are welcome when they are real and usable.
