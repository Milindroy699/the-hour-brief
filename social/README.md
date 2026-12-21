Daily post kit: one file per edition, `social/<YYYY-MM-DD>.json` (IST date), written each
morning (~07:15 IST since 2026-11-30; the edition itself publishes by ~07:00) by the "Daily post writer" Claude Code
routine from that day's `archive/<date>.html`. Nothing here is fetched from the web.

## Voice: make people want to read it (owner, 2026-11-29; every text field below follows this)
Every opening line (`insight`, `status`, `push.title`, the first line of `linkedin` / `page` / `x`, the thread's first
post, `leaders.post`, the weekly recap's `title` and `intro`) does two jobs at once:
1. **Intrigue:** lead with the tension, the surprising number or the open question in the story, not a summary of it.
   ("Ola's loss shrank. That's the bad news." beats "Ola Electric reported its Q2 results.")
2. **Why it matters to the reader personally:** their money, career, product, team, city or daily life, said plainly
   in the next few words. ("If you hold EV stocks, this is the number to watch.")

Pattern: *[surprise or tension] + [what it means for you]*. Never a generic opener ("Big news", "In today's edition",
"Here's what happened", "Let's dive in"). Never a hook the story doesn't pay off, and nothing beyond the facts in the
edition: the intrigue comes from the real facts, never from exaggeration.

```json
{
  "date": "2026-11-18",
  "edition": 92,
  "lane": "ai | biz | mkt",
  "storyId": "ai-2",
  "storyTitle": "the headline of the story the insight comes from",
  "insight": "the idea in one sentence, <=150 chars (goes on the status image)",
  "linkedin": "short, punchy personal LinkedIn post on the insight (40-80 words): hook, 2-3 lines, CTA link, hashtags",
  "status": "WhatsApp status caption, <=200 chars including the edition link",
  "push": { "title": "<=45 chars", "body": "<=110 chars" },
  "page": "LinkedIn Page morning post (brand voice, 70-130 words, no link; one is added)",
  "x": "X post on the insight, <=260 characters counting the edition link as 23 (posted by hand: Telegram/kit link opens X filled in)",
  "leaders": { "id": "tech-ai-2026-11-17", "category": "tech-ai", "title": "the article's title",
               "post": "weekdays only: short, punchy LinkedIn post on ONE Thought Leaders article (40-80 words),
                        hook + 2-3 lines + CTA to https://www.thehourbrief.com/voices/<id>.html + hashtags" },
  "weekly": { "Sundays only: What actually mattered this week",
    "title": "What actually mattered this week", "from": "<that week's Monday>", "intro": "one sentence, <=160 chars",
    "items": [ { "date": "YYYY-MM-DD", "storyId": "ai-2", "lane": "ai|biz|mkt", "headline": "as published", "why": "<=200 chars" } ],
    "linkedin": "80-150 words, the five as numbered lines, link https://the-hour-brief.vercel.app/week.html?d=<date> (auto-posted to the owner's profile)",
    "x": "<=260 characters counting the link as 23",
    "reddit": { "title": "<=120 chars", "body": "150-300 words, Reddit markdown, one disclosed link", "subs": ["IndianStockMarket", "indianstartups"] } },
  "xpack": { "the day's X plan, sent to the owner's Telegram through the day (api/_kit.js deliverXSlot)",
    "thread": ["5-7 posts, each <=270 chars counting a link as 23; only the last has a link"],
    "posts": [ { "time": "15:00", "text": "standalone post + its story link" }, { "time": "18:00", "text": "..." } ],
    "poll": { "question": "from the day's quiz", "options": ["2-4 options, <=25 chars each"], "answer": "reply to post under the poll" },
    "replies": { "facts": ["8 one-sentence facts from the edition, for replies"], "searches": ["4 X searches, <=30 chars"] },
    "formats": [ { "id": "S1", "goal": "save|reply|reach", "text": "native post, NO link, no brand (social/x-formats.md)", "sendsTo": "who forwards it to whom", "reply": "optional self-reply with the link" } ] },
  "generatedAt": "ISO timestamp"
}
```

X plan timetable (IST, Telegram): 9:30 `x` with a Post button · 10:00 thread + native post 1 (xpack.formats, social/x-formats.md) · 11:00 reply round 1 (facts + X
search buttons) + quote round · 15:00 V2 check, posts[0] (link moved to a self-reply) + native post 2 · 18:00 posts[1] + native post 3 + poll + reply round 2 + quote round · 19:00 scorecard (X visits / app taps /
installs + the checklist) linking to growth.html#plan, where the owner ticks tasks and logs followers / impressions.

On Sundays the day's LinkedIn post (and the owner's automatic profile post) is `weekly.linkedin`; the recap's
page is `/week.html?d=<date>` (rendered from this file). X and Reddit are posted by hand: Telegram and
share-kit.html carry links that open X / the subreddit's submit page with the text filled in.

On weekdays the day's LinkedIn post is `leaders.post` (Monday to Friday walk the week's Thought
Leaders articles in pillar order, one per day, never repeating); otherwise it's `linkedin`. The
app link (the smart link /app, which sends phones to their store and shows desktops a QR code,
tagged ?src=<channel>) is added on delivery, never written into the file.

Used by:
- `share-kit.html` (private, noindex): the "Today's post" section with Share image (WhatsApp →
  My Status), Copy & open LinkedIn, and the caption.
- `/api/og?type=status&i=<insight>&d=<date>&n=<edition>&lane=<lane>`: the 1080x1920 status image.
- The "Daily post writer" routine itself: right after committing the file, it adds the day's row to
  the owner's Notion database "The Hour Brief · Daily posts" through the Claude Notion connector
  (no Notion token anywhere).
- `api/_kit.js`, from Vercel Cron via `api/post-digest.js`: the owner's Telegram message and phone
  push (~09:30-10:30 IST), and the second daily push to every app user (~18:00-19:00 IST, linking
  to the story).
- `api/_linkedin.js`: the `page` text is the LinkedIn Page's morning post (falls back to the
  edition's three lane headlines when missing).

## Voices promo: hooks and email (from 2026-12-20)

Owner, 2026-12-19: "the first sentence needs to be very catchy and needs to come with personal touch or clickbait attention
grabbing. same for the mail" + "automate this". The Daily post writer adds two fields to `leaders` every day it writes one:

```json
"leaders": { "id": "...", "category": "...", "title": "...", "post": "...",
  "hooks": ["...", "...", "...", "..."],
  "email": { "subject": "...", "preview": "...", "intro": "..." } }
```

- **hooks**: 4 alternative first lines for the LinkedIn post, each at most 20 words, each a different angle:
  1. reader's voice (LINKEDIN ONLY; owner, 2026-12-19): the owner shares as a THIRD-PARTY READER of The Hour Brief, never as its builder or founder (owner,
     2026-12-19: he is employed elsewhere). Never write "I build / run / made / founded / write The Hour Brief" or
     anything that implies he owns it. Frame it as a reader recommending a source, and let the line speak to the
     quality of the piece and its research: e.g. "Best thing I read this week, and it cites the actual data.", "This
     Hour Brief piece does what most takes don't: shows where the idea breaks.", "Rare: a news explainer that gives
     both sides and the sources." Never invent a personal experience, habit, feeling or result ("I couldn't finish…",
     "I tried this and…").
  2. a number or surprising specific from the article, first.
  3. a provocation or contrarian line ("You're probably not going to finish this post. Researchers have a name for why.").
  4. a direct question to the reader.
  The `post` itself keeps its own line 1; these are options the owner swaps in.
- **email**: `subject` at most 50 characters, curiosity first, no clickbait the article doesn't pay off; `preview` at most
  90 characters; `intro` 60-100 words, plain text, opening with a catchy line in The Hour Brief's own voice ("we", the publication; the reader's-voice rule is for LinkedIn only). Never claim what the team did or felt ("we've thought about it all week", "we loved this"): open with the article's sharpest fact, question or tension instead, then
  the idea and its source (name the creator), the "use it at work" point if the article has one, and end with
  `Read it 👉 https://www.thehourbrief.com/voices/<brief id>.html?src=voices-email` then
  `Daily brief by 7 AM 👉 https://www.thehourbrief.com/app?src=voices-email`.
- Every claim from the article; never a number that isn't in it. No hashtags in hooks or email.
- Quality lines must be true of the piece: only say "cites the data" / "shows where it breaks" / "gives both sides" when the article actually does (Voices pieces have Sources and an "Our analysis" with where it holds up and where it breaks).
- Delivered to the owner's Telegram with the Voices pick (api/_kit.js toTelegramLeaders).
