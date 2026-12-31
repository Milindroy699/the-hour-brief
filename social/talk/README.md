# The conversation episode: how to write the script

One file a day, `social/talk/<edition date>.json`: Asha and Arjun, our two AI voices, talk through the day's top stories for about
7 minutes. Not a reading of the news: what happened in two lines, then who it touches, and **what happens next because of that**.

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

## Sound
- Short sentences, spoken words, contractions. A friend explains; nobody lectures. No markets jargon without a plain word next to it.
- They disagree now and then, correct each other and ask real questions. One of them is not always the teacher.
- Turns of 5 to 40 words, a few very short ones ("Nearly two months."). No "hmm", "haha" or "wow".
- Figures: at most one or two in a turn. Money as "500 crore rupees". No brackets, dashes or signs.
- The welcome, "we're AI voices", "not financial advice" and the goodbye are added by themselves.
