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

## Crypto and US stocks, for Indian readers (owner, 2026-12-26: "make sure markets cover information about crypto and US stocks in the Indian market. Don't overindex, keep it as it's useful")

Many Indian readers now hold some Bitcoin or US shares (through LRS apps, international mutual funds or GIFT City). Give
them what they need in a line, not a section. The Stock Market section stays about Indian markets first.

**1. Bitcoin in the world line, every day (one figure).** Append it as the last market, before the why clause:
`&middot; <b>Crypto</b> Bitcoin $97,400 (+1.8%)`. Price in US dollars, rounded to the nearest hundred, with the 24-hour
change at one decimal, from CoinMarketCap, CoinGecko, Reuters or CNBC at the time you write. If you can't verify it, leave it out.
Mention crypto in the why clause only if it was the day's main mover.

**2. US stocks: already covered by the world line.** Use Nasdaq instead of the S&P 500 when tech drove the day (rule above).
Name a single US company in the why clause only when it moved the whole market (e.g. "Nvidia results lifted chip stocks").

**3. At most ONE story a day on crypto or US stocks, and only when it clears this bar** (most days nothing will):
- it changes something for an Indian investor: crypto or overseas-investing tax, TDS, LRS limits, SEBI / RBI / FIU rules,
  GIFT City or international fund limits, an Indian exchange (CoinDCX, WazirX, CoinSwitch) or broker news, rupee costs of
  investing abroad; or
- it is a big move people will ask about: Bitcoin up or down 5%+ in a day or a new record; a US move of 2%+ in the S&P 500
  or Nasdaq; Fed decisions; results from a mega-cap that move Indian IT or the Nifty IT index.

Write it like every other market story: what happened, why, and **what it means for an Indian reader** (₹, tax, the IT
index, the rupee), with a takeaway. Put it in the Stock Market section, after the India stories.

**Never:** price predictions, "buy the dip", coin or stock tips, token promotions, or more than one such story a day. If a
day has no qualifying news, write none. Crypto is volatile and lightly regulated in India; say so plainly when relevant.
The same verification rules as the rest of the edition apply: every figure from a named source.
