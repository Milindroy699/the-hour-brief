# Regional packs

`regions/<YYYY-MM-DD>/<us|uk|eu>.json`, written by the morning edition routine (2026-12-06). Shown in the app and on
phones only: the "Your markets" section on Home (home.js regionSection) and `region.html`. The reader's region comes
from their country (`/api/track?action=geo`) or their choice in You (localStorage `hb-region-v1`).

```json
{
  "region": "uk",
  "date": "2026-12-07",
  "market": {
    "headline": "One line on how the market closed and why",
    "indices": [{ "name": "FTSE 100", "close": "8,312.4", "change": "+0.6%" }],
    "summary": "2-3 sentences: the movers and the reason.",
    "source": { "name": "Reuters", "url": "https://..." }
  },
  "stories": [
    { "lane": "business", "title": "...", "summary": "2-3 sentences", "takeaway": "one sentence", "source": { "name": "...", "url": "https://..." } }
  ]
}
```
Lanes: `business` or `tech`. 3-4 stories per region.
