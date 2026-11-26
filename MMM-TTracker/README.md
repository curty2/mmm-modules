# MMM-TTracker

MagicMirror module: tracks Koert's Telus position against his
Dec 31 target — 300 T shares in the FHSA (base $17.52 avg; 260 @ ~$18.46
Feb–Mar 2026 plus 40 @ $11.36 on Oct 13; total cost $5,254.60), short 3x
Dec 18 2026 $12 calls ($69.35 net credit, bought back Nov 16 for $400.70,
net −$331.35). The 300 shares are now unhedged; the module shows the
closed leg and the net position against the Dec 31 target.
**Rebuilt Nov 18, 2026:** cost basis corrected from the wrong $11.34 avg
(Oct 8 buy never happened) to $17.52, dividends banked set to the $266.31
actually received, and the old 25%-annualized $194.22 profit target retired.

Shows: T.TO price (~15 min delayed, free Stooq feed with Yahoo fallback),
per-piece P&L, dividends banked, and total P&L against the Dec 31 target:
**hold at $14.50 + Q4 dividend $56.25 → projected total P&L −$913.39**.
The display reads "P&L −$1,219 / −$913 Dec 31 target" with the dollars
still to recover (about $306 at $13.67 on Nov 18).

## Install (on the Pi — new card, once it's up)

```bash
cd ~/MagicMirror/modules
rm -rf MMM-TTracker
unzip ~/Downloads/MMM-TTracker.zip   # check the md5 first — see below
grep -n "shareBase: 17.5153" MMM-TTracker/MMM-TTracker.js
grep -n "closeCost: 400.70" MMM-TTracker/MMM-TTracker.js
pm2 restart mm
```

Add to `~/MagicMirror/config/config.js` inside `modules: [ ... ]`:

```js
{
  module: "MMM-TTracker",
  position: "top_right",
  header: "T Tracker",
  config: {
    updateMinutes: 5,
    shareQty: 300,
    shareBase: 17.5153,  // avg $17.52; total cost $5,254.60
    targetPrice: 14.50,  // Koert's Dec 31 price target (Nov 18, 2026)
    q4Dividend: 56.25,   // 300 x $0.1875, record Dec 11, payable Jan 4, 2027
    targetDate: "2026-12-31",
    netCredit: 69.35,      // 2x $0.29 (-$9.45) + 1x $0.29 (-$8.20); stocks $0 comm.
    dividendsBanked: 266.31, // $108.78 Apr 1 + $108.78 Jul 2 + $48.75 Oct 1
    legs: [
      { label: "Dec'26 $12 Call", kind: "call", K: 12,
        expiry: "2026-12-18", iv: 0.28, qty: -3, fill: 0.29,
        closed: true, closeCost: 400.70 }
        // bought back Nov 16: $390.00 + $10.70 comm.; leg P&L = 69.35 - 400.70
    ]
  }
},
```

Restart MagicMirror (`pm2 restart mm` or however you run it).

## Notes

- **Model prices, not market quotes.** The module prices the short calls with
  Black-Scholes (5% rate, 4.3% Telus dividend yield) from the delayed stock
  price. The calls are closed, so no live option pricing runs now; the leg
  shows its realized −$331.35.
- **IV is manual.** Seeded 0.28 from the CIBC chain. Only matters if a new
  short leg is ever added.
- **Dividends are manual.** Only dividends actually received count toward the
  total. Banked so far: $266.31. When the Q4 dividend lands (payable Jan 4,
  2027), set `dividendsBanked: 322.56` (266.31 + 56.25). The Dec 31 target
  already counts the $56.25 as an entitlement (record Dec 11), so on
  Dec 31 itself at $14.50 the module will still show $56 to recover —
  that last $56 closes when the cash lands and the banked figure is updated.
- **Bought-back legs** show as "BOUGHT BACK" with the all-in close cost and
  the realized leg P&L (credit kept minus close cost). Set `closed: true`
  and `closeCost:` on the leg; no live pricing is done for it.
- **After Dec 18 expiry:** expired legs show as "expired" and the module
  assumes the $69.35 credit was kept. If the shares were assigned at $12
  instead, update the config (reduce `shareQty`, drop the leg) to reconcile.
  Assignment is moot here — the calls were bought back Nov 16.
- **Dev note:** never store module state in `this.data` — MagicMirror reserves
  it for module metadata. This module uses `this.quote` (same fix as
  MMM-SLFCollar, Oct 5 2026).
