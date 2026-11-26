# MMM-TTracker

MagicMirror module: tracks Koert's Telus position against a
hard profit target — 300 T shares in the FHSA (base $11.34; 260 from Oct 8
plus 40 @ $11.36 on Oct 13), short 3x Dec 18 2026 $12 calls ($69.35 net credit: 2x $0.29 minus $9.45 commission
Oct 8, plus 1x $0.29 minus $8.20 Oct 13; FHSA $0-commission promo to
Mar 31, 2027 covers stock trades only, options as usual).
**Update Nov 16, 2026:** the 3 calls were bought back — $390.00 premium +
$10.70 commission = $400.70 all-in, realized leg P&L −$331.35. The 300
shares are now unhedged; the module shows the closed leg and the net
position against the same $194.22 target.

Shows: T.TO price (~15 min delayed, free Stooq feed with Yahoo fallback),
Black-Scholes model price of the short calls, delta, theta/day, days to
expiry, per-piece P&L, dividends banked, and total P&L as a progress bar
against the target: **25% annualized, blended = $169.63** on the original
$2,948.40 (84d) **+ $24.59** on the added $454.40 (79d) **= $194.22**
on the $3,402.00 base**.

## Install (on the Pi)

```bash
cd ~/MagicMirror/modules
unzip ~/Downloads/MMM-TTracker.zip   # or wherever you saved it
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
    shareBase: 11.34,
    targetPct: 0.057089,   // blended 25% ann.: $169.63 (84d) + $24.59 (79d)
    targetDate: "2026-12-31",
    netCredit: 69.35,      // 2x $0.29 (-$9.45) + 1x $0.29 (-$8.20); stocks $0 comm.
    dividendsBanked: 0,    // set to 56.25 when the Q4 dividend lands
    legs: [
      { label: "Dec'26 $12 Call", kind: "call", K: 12,
        expiry: "2026-12-18", iv: 0.25, qty: -3, fill: 0.29,
        closed: true, closeCost: 400.70 }
        // bought back Nov 16: $390.00 + $10.70 comm.; leg P&L = 69.35 - 400.70
    ]
  }
},
```

Restart MagicMirror (`pm2 restart mm` or however you run it).

## Notes

- **Model prices, not market quotes.** The module prices the short calls with
  Black-Scholes (5% rate, 6.7% Telus dividend yield) from the delayed stock
  price. Good for watching the position breathe; not for trading decisions.
- **IV is manual.** Seeded 0.25 from the Oct 13 CIBC chain. If a later quote
  shows it has drifted, update the `iv:` value in config.js.
- **Dividends are manual.** Only dividends actually received count toward the
  target. When the Q4 dividend lands, set `dividendsBanked: 56.25`
  (300 x $0.1875, declared Nov 6; record Dec 11, payable Jan 4, 2027).
  If the shares were assigned before the ex-div date, leave it 0.
- **Bought-back legs** show as "BOUGHT BACK" with the all-in close cost and
  the realized leg P&L (credit kept minus close cost). Set `closed: true`
  and `closeCost:` on the leg; no live pricing is done for it.
- **After Dec 18 expiry:** expired legs show as "expired" and the module
  assumes the $69.35 credit was kept. If the shares were assigned at $12
  instead, update the config (reduce `shareQty`, drop the leg) to reconcile.
- All 300 shares are covered by the 3 short calls — no free runners.
- **Dev note:** never store module state in `this.data` — MagicMirror reserves
  it for module metadata. This module uses `this.quote` (same fix as
  MMM-SLFCollar, Oct 5 2026).
