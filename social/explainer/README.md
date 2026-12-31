# The daily explainer: how to write today's script

One file a day, `social/explainer/<edition date>.json`, turns the day's biggest story into an illustrated video of about 20
seconds. It goes to YouTube Shorts (Instagram gets the highlights film instead), to X by hand from the Telegram message, and to the app ("Explained" in
the stories on Home). The voice is that story's own part of the morning recording, so the words are fixed: you decide where the
scenes cut, what the headline says and what is drawn. Pushing the file to `main` starts the video (`.github/workflows/short.yml`).

If there is no script by 08:45 IST, the older "3 things that mattered today" video goes out instead. A missing script is
better than a wrong one.

## Steps
1. `(cd tools/audio && npm ci --silent); (cd tools/video && npm ci --silent)`
2. `node tools/video/explainer/explainer.mjs --say DATE` lists every story with its narration and length.
3. Pick the story (below) and read it in full in `archive/DATE.html`.
4. Write `social/explainer/DATE.json`.
5. `node tools/video/explainer/explainer.mjs --check DATE` until it says OK.
6. `node tools/video/explainer/explainer.mjs --frames DATE --out /tmp/f.png`, then look at the picture. Fix anything that is
   cut off, covers something else, or does not show what the words say.
7. Commit only that file.

## Which story
- The one most people will talk about today, that can be **shown**: a fight, a vote, a deadline, a big number, a before and after.
- Narration of 12 to 30 seconds. Never one that needs a chart to make sense.
- Not a death, disaster, crime against a person, communal or religious subject: the drawings are playful.
- Not the same company or subject as the last 3 scripts in this folder.
- Not advice to buy or sell anything.

## The file
| field | what | at most |
|---|---|---|
| `date` | the edition date | |
| `story` | the id from `--say`, like `biz-1` | |
| `title` | the hook, a question or a surprise; first line on YouTube | 60 |
| `ask` | a question people can answer in the comments, ends with `?` | 48 |
| `source` | the publisher, as written on the story | 60 |
| `caption` | Instagram caption: two short paragraphs, the hook first. No hashtags, no link | 320 |
| `x` | the X post. No link, no hashtag. Say "markets", not "Indian markets" | 180 |
| `tags` | up to 4 hashtags without `#`, letters and digits only | |
| `scenes` | 4 to 8 scenes | |

Every scene has:
- `say`: the next piece of the narration, 14 to 90 characters. All `say` parts joined with spaces must be **exactly** the
  narration. Cut where a person would breathe.
- `key`: the 1 to 3 words of `say` that carry the scene, copied word for word, at most 18 characters. Every word appears on screen
  the moment it is spoken; these come **very big**. Pick what someone would remember: a name, a verb, a turn ("never coming",
  "sold out"). Keep a full name together. Not something the drawing already shows (its `stamp`, `value` or `big`), and not the
  first word of the scene when you can avoid it.
- `h`: two headline lines, at most 24 characters each, in plain words. They add to the voice, not repeat it. Only the plain look
  shows them (see below), but they are always needed.
- `art`: one of the drawings below, and its fields.

Use at least 4 different drawings, and never the same one twice in a row. The first scene is also the cover: start with
`people`, `person`, `place`, `item`, `versus` or `number`.

## The drawings
`!` = needed. The number is the most characters. `tone` is `good`, `bad`, `gold` or `violet`.

| art | shows | fields |
|---|---|---|
| `people` | 1 to 3 people at a table | `people`! list of {`name` 22, `role` 26, `look`}, `doc` 24, `stamp` 12, `tone` |
| `person` | one person | `name`! 22, `role` 28, `look`, `hand` true = hand raised, `stamp` 12, `tone` |
| `scale` | a balance tipping | `left`! 10, `right`! 10, `tip`! left, right or even, `who` 22, `role` 28 |
| `share` | a ring, part of it filled | `pct`! number, `big` 12 (words like "Two-thirds"; needed when the story gives no percentage), `label`! 34, `sub` 40, `tone` |
| `split` | two people, a crack between | `left`! and `right`! {`name`! 22, `role` 26, `look`} |
| `deadline` | an hourglass | `stamp`! 12, `note` 34, `tone` |
| `number` | one big figure | `value`! 14, `label`! 56, `arrow` up, down or none, `tone` |
| `bars` | 2 to 4 bars | `items`! list of {`label`! 14, `show`! 10, `value`! number, `hot` true for the one that matters}, `tone` |
| `move` | a line going up or down | `dir`! up or down, `from` 14, `to` 14, `label` 34, `sub` 40 |
| `place` | a building | `kind`! office, bank, capitol, factory, shop or exchange, `sign`! 16, `label` 34, `sub` 40, `stamp` 12, `tone` |
| `doc` | a document | `title`! 38, `lines` up to 4 of 26, `stamp` 12, `tone` |
| `flow` | money or goods going from one to another | `from`! 18, `to`! 18, `amount` 14, `label` 34, `sub` 40 |
| `chip` | a computer chip | `label`! 16, `sub` 30, `stamp` 12, `tone` |
| `phone` | a phone screen | `title`! 16, `big` 10, `text` 60, `stamp` 12, `tone` |
| `quote` | words someone said | `text`! 110, word for word from the story, `who`! 24, `role` 28 |
| `versus` | two sides | `left`! and `right`! {`title`! 20, `sub` 48}, `label` 36 |
| `crowd` | many people | `value`! 14, `label`! 34, `tone` |
| `item` | one object | `icon`! lock, shield, globe, truck, ship, plane, car, oil, gold, gavel, bulb, magnifier, rocket, robot, food, pill, battery or cart, `label` 34, `sub` 40, `stamp` 12, `tone` |

`look` (all optional): `hair` short, long, bun, bald or turban; `hairColor` black, brown, grey, blonde, white or red; `skin`
light, medium or dark; `outfit` suit, blouse or hoodie; `glasses` true; `beard` true.

## How it looks
From 2026-12-30 the video is a 3D film: people sit together in a boardroom at night, objects stand in a studio, and the spoken
words are set around them (`tools/video/editorial`). `people`, `person`, `split`, `scale`, `deadline`, `doc`, `quote` and `place`
play in the dark, the others in a light studio: mix both kinds, and open with `people` or `person` when the story has them.
`--frames` still shows the plain look, which goes out if the 3D one fails, so check it too. The same person must have the same
`name` in every scene: that keeps their clothes the same.

## Rules
- Every figure and name must be in the story as published. The check enforces this. If a drawing needs a number the story does
  not have, pick another drawing.
- People are drawn without faces. The name tag says who it is, so give the right name and role, and nothing unkind in the look.
  When you are not sure how someone looks, leave `look` out.
- No company logos: the drawings have none, a name on a sign is enough.
- `stamp` states a fact (Approved, Blocked, Dissent), never an opinion.
- Plain words, no jargon, no "BREAKING", no exclamation marks.

`2026-12-28.json` is a full example.
