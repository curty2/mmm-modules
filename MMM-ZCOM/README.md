# MMM-ZCOM

ZCOM (BMO Broad Commodity ETF) quote as a single line — price / % change,
day low / day high, volume / average volume:

```
ZCOM: 39.67 / -1.25%  39.51 / 40.17  8,353 / 58,088
```

Data comes from TradingView's scanner API for `NEO:ZCOM` (ZCOM lists on
Cboe Canada, not the TSX) — no API key needed. Yahoo Finance's chart API
(`ZCOM.NE`) is kept as a fallback.

## Install

1. Unzip so the `MMM-ZCOM` folder sits in `~/MagicMirror/modules/`.
2. Add the config block below to `config.js`. No overrides needed —
   all settings live in the module defaults.
3. Restart MagicMirror.

## Config

```js
{
  module: "MMM-ZCOM",
  position: "bottom_left",
  header: "ZCOM",
  config: {}
},
```

| key             | default   | meaning                                   |
|-----------------|-----------|-------------------------------------------|
| key             | default     | meaning                                   |
|-----------------|-------------|-------------------------------------------|
| `updateMinutes` | 5           | refresh cadence                           |
| `tvSymbol`      | "NEO:ZCOM"  | TradingView ticker (primary source)       |
| `symbol`        | "ZCOM.NE"   | Yahoo Finance symbol (fallback source)    |

## Notes

Volume is the consolidated figure (all venues), so it matches e.g. the
Globe and Mail's numbers; the Yahoo fallback reports Cboe-only volume,
which runs lower. Average volume is the 90-day daily mean. Outside
market hours the line shows the last close's figures.

If a source fails or throttles (Yahoo's HTTP 429), polling backs off
exponentially — 10, 20, 40 minutes, capped at an hour — and returns to
the normal cadence on the first success. Once a quote has loaded,
later failures keep the last good figures on screen.
