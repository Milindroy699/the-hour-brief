# The day's highlights film: how to write the script

One file a day, `social/highlights/<edition date>.json`. It turns the five stories in the app's story rings into one film of
about 90 seconds for YouTube Shorts and Instagram Reels (posted 11:45 IST), and into five separate pieces for the app. The voice
is the morning recording, so the words are fixed: you decide where scenes cut and what is drawn. Pushing the file makes the film.
Write it **after** the daily explainer (`social/explainer`), in its own commit. A missing script is better than a wrong one.

## Steps
1. `(cd tools/audio && npm ci --silent); (cd tools/video && npm ci --silent)`
2. `node tools/video/highlights/highlights.mjs --stories DATE` lists the five stories, their narration and sources.
3. Read each in full in `archive/DATE.html`.
4. Write `social/highlights/DATE.json` (`2026-12-30.json` is a full example).
5. `node tools/video/highlights/highlights.mjs --check DATE` until it says OK.
6. Commit only that file and push to `main`.

## Which stories
All five, in the order listed. Leave one out only when it is about a death, a disaster, a crime against a person or a communal
or religious subject: the drawings are playful. At least 3 must remain, otherwise write no file. In the app a story that is
left out keeps its picture.

## The file
| field | what | at most |
|---|---|---|
| `date` | the edition date | |
| `title` | the hook, about the first or most surprising story; first line on YouTube | 60 |
| `ask` | a question for the comments about the day's stories, ends with `?` | 48 |
| `caption` | two short paragraphs, the hook first, then what else is in the film. No hashtags, no links | 420 |
| `x` | the X post. No link, no hashtag. Say "markets", not "Indian markets" | 180 |
| `tags` | up to 5 hashtags without `#` | |
| `stories` | 3 to 5 of {`story`: the id, `source`: the publisher as written on the story, `scenes`} | |

`scenes` work exactly as in [the explainer's guide](../explainer/README.md): 4 to 8 a story, `say` + `key` + `art` and its
fields, the same drawings and the same rules on figures and names. Two differences: `h` is not needed, and 4 or 5 scenes a
story are enough. If today's explainer is on one of the five, copy its scenes. Start each story with `people`, `person`,
`place`, `item`, `versus` or `number`, and vary the drawings between stories.
