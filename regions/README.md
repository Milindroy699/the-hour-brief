# Regional packs

`regions/<YYYY-MM-DD>/us.json` and `regions/<YYYY-MM-DD>/eu.json` (eu = the UK and the EU together), written in the
morning edition run (2026-12-06). Shown in the app and on phones only: "For you in the US / the UK & Europe" on Home
(home.js regionSection) and `region.html`. India and everywhere else get the edition as it is. Listen, the quiz and the
voice are the same for everyone.

Light by design: **1-2 stories per region**, no market section (the edition already covers the US market).

```json
{
  "region": "us",
  "date": "2026-12-07",
  "stories": [
    { "lane": "business", "title": "...", "summary": "2-3 sentences", "takeaway": "one sentence", "source": { "name": "...", "url": "https://..." } }
  ]
}
```
Lanes: `business` or `tech`. Skip a region (no file) on a day with nothing solid.
