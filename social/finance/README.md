# Finance films, one a day

`films.json` lists the narrated Blender films by date (IST). On its date a film:

- takes the place of the 18:30 quiz on Instagram, YouTube Shorts and the X message on Telegram (owner, 2026-12-30). `insta.mjs --make-evening` picks it up; a date with no film, or a film that cannot be fetched, gets the quiz (or the AI model card) as before;
- plays all day in the app's stories as its own ring, "Finance" (`home.js`). The daily explainer keeps its own ring and its own posts.

Adding one: put `<slug>.mp4` (1080x1920, under 60 MB), `<slug>-app.mp4` (720x1280, about 1600k) and `<slug>.jpg` (cover) in the draft release `finance-films`, add the entry here, then push. `finance-films.yml` copies the files to storage (`finance/`) and writes `finance/<date>.json`, which the app reads. `node tools/social/finance.mjs --check` checks the list.
