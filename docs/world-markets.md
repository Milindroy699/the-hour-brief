# World markets line (edition routine, from 2026-12-20)

Owner, 2026-12-19: "a short world-markets line (US, Europe, Asia) at the top of the section" so the brief fits a global reader.
The edition routine reads this file every run (step 3, Stock Market).

**Where:** in `<section class="lane mkt" id="mkt">`, directly after `</div>` that closes `.lane-head` and BEFORE `<div class="ticker">`.

**Markup (exactly):**

```html
<p class="world-mkts"><span class="wm-label">World</span> <b>US</b> S&amp;P 500 +0.4% &middot; <b>Europe</b> STOXX 600 &minus;0.2% &middot; <b>Asia</b> Nikkei +0.8%, Hang Seng &minus;0.5% &mdash; <span class="wm-why">one short clause (max ~15 words) on what moved world markets</span></p>
```

**Rules**
- Latest completed session for each (say "Fri" in the why clause on Mondays if useful). Percent change, one decimal, `+` / `&minus;`.
- US: S&P 500. Europe: STOXX Europe 600. Asia: Nikkei 225 and Hang Seng. Optional: Nasdaq instead of S&P when tech drove the day.
- Every figure verified against a source in the same verification pass as the rest of the edition (Reuters, CNBC, Bloomberg, MarketWatch, Investing.com, the exchanges). If a figure can't be verified, leave that market out; never estimate. If none can be verified, leave the whole line out.
- The why clause states a fact from a source (e.g. "Fed minutes and chip stocks lifted US shares"), no predictions, no advice.
- Archive copy gets the same line. Don't add it to the email or social posts unless their own instructions say so.
- CSS for `.world-mkts` lives in index.html's `<style>`; keep it.
