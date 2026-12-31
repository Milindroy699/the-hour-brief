# The conversation episode: how to write the script

One file a day, `social/talk/<edition date>.json`: Asha and Arjun, our two AI voices, talk through the day's top stories for about
7 minutes. Not a reading of the news: what happened in two lines, then who it touches, and **what happens next because of that**.

It is the day's podcast episode (since 1 January 2027), and the app offers it next to the reading. Pushing the file is all it takes:
`talk.yml` makes the sound and publishes it in about 5 minutes. No file by 09:30 IST: the podcast apps get the reading that day.
`title` is the episode's name on Spotify: the day's two or three subjects in plain words, under 70 characters, no date in it.

## Steps
1. `(cd tools/audio && npm ci --silent)`
2. `node tools/audio/talk.mjs --stories DATE` prints every story in full. Read all of them.
3. Pick 4 to 7 stories and group them into 3 or 4 subjects that belong together, plus a short last part that joins them with one thread.
4. Write the file (`2026-12-31.json` is a full example), then `node tools/audio/talk.mjs --check DATE` until it says OK.
5. Read every claim again against the story. Then commit only that file.

## Each subject goes
fact → who it touches first → "and then what?" (the second order effect) → what would prove us wrong, or the date to watch.
The second order effect is the point of the show. It should be one step further than the story's own takeaway, and reach something a
listener knows: a home loan, a job, a price, a contract, a supplier.

## Truth
- Facts, names and figures only from the edition. The check refuses a figure that isn't in the stories of that part.
- Common knowledge may explain a fact (India buys most of its oil abroad). Never add a new event, number or quote from memory.
- What may happen is said as what **may** happen: could, may, if it lasts, I think. Never "will".
- **Mind the clock and the cause.** New York opens after Mumbai closes. Two things on one day are not cause and effect unless the source says so.
- No advice to buy, sell or hold. No blame on a person beyond what the source reports. No jokes about deaths, disasters or crimes against people.

## Feeling
A mood goes in square brackets before a sentence and holds until the next one: `[excited] That's nearly two months! [quiet] And nobody knew.`

| mood | sounds | for |
|---|---|---|
| plain | even | facts and steps |
| excited | higher, louder, faster | a surprise, a twist, good news, agreeing |
| curious | higher, livelier | real questions |
| warm | easy, friendly | explaining, the other side |
| firm | louder, slower | the sentence to remember |
| serious | lower, slower | losses, breaches, disputes |
| quiet | softest, slowest | the line that should sink in |

- Every turn starts with a mood. Use all seven; no mood over 40% (checked). Change it inside a turn when the thought turns.
- Never excited about somebody's loss, a crime, an accident or a falling market. Surprise at a delay or a twist is fine.
- One quiet line after a loud one works better than three loud ones.

## Sound
- Short sentences, spoken words, contractions. A friend explains; nobody lectures. No markets jargon without a plain word next to it.
- They disagree now and then, correct each other and ask real questions. One of them is not always the teacher.
- Turns of 5 to 40 words, a few very short ones ("Nearly two months."). No "hmm", "haha" or "wow".
- Figures: at most one or two in a turn. Money as "500 crore rupees". No brackets, dashes or signs.
- The welcome, "we're AI voices", "not financial advice" and the goodbye are added by themselves.
