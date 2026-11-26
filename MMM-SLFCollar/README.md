# MMM-SLFCollar

MagicMirror module: watches Koert's SLF diagonal collar —
120 SLF shares, short Jan 15 2027 $115 call, long Dec 18 2026 $96 put.

Shows: SLF.TO price (~15 min delayed, free Stooq feed with Yahoo fallback),
Black-Scholes model price per option leg, delta, theta/day, days to expiry,
per-leg P&L vs your actual fills, and total position P&L.

## Install (on the Pi)

```bash
cd ~/MagicMirror/modules
unzip ~/Downloads/MMM-SLFCollar.zip   # or wherever you saved it
```

Add to `~/MagicMirror/config/config.js` inside `modules: [ ... ]`:

```js
{
  module: "MMM-SLFCollar",
  position: "top_right",
  header: "SLF Collar",
  config: {
    updateMinutes: 5,
    shareQty: 120,
    shareCost: 107.18,
    targetProfit: 1063.63,    // year-end gain target…
    targetDate: "2026-12-31", // …shown as a progress bar, a la MMM-TTracker
    dividendsBanked: 96,      // update manually when a dividend lands
    legs: [
      { label: "Jan'27 $115 Call", kind: "call", K: 115,
        expiry: "2027-01-15", iv: 0.1747, qty: -1, fill: 2.95 },
      { label: "Dec'26 $96 Put", kind: "put", K: 96,
        expiry: "2026-12-18", iv: 0.2985, qty: 1, fill: 0.80 }
    ]
  }
},
```

Restart MagicMirror (`pm2 restart mm` or however you run it).

## Notes

- **Model prices, not market quotes.** The module prices the options with
  Black-Scholes (5% rate, 3.4% dividend yield) from the delayed stock price.
  Good for watching theta bleed and delta drift; not for trading decisions.
- **IVs are manual.** Seeded Oct 5 2026 (call 0.1747, put 0.2985); refreshed Oct 8
  close (call 0.16, put 0.30). When the Saturday Greeks summary shows IV has
  drifted, update the `iv:` values in config.js to keep the model honest.
- If you roll to new strikes, update the `legs:` entries (and `fill:` to the
  new net prices).
- Expired legs show as "expired" automatically.
- **Dividends banked** (`dividendsBanked`, default 96 for the Sept dividend)
  appear as their own P&L row and count toward the target, a la MMM-TTracker.
  Bump it when the next dividend lands.
- **Dev note (Oct 5 2026):** never store module state in `this.data` — MagicMirror
  reserves it for module metadata (position, header, identifier…). Overwriting it
  breaks the whole mirror (null `position`/`hiddenOnStartup` crashes). Use
  `this.quote` for the quote payload instead.
