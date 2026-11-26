# MMM-CostcoGas

Costco warehouse gas price for one grade, with 7-day and 14-day moving
averages, shown as a single line:

```
now: $1.66  7d: $1.64  14d: $1.63
```

Prices come from the same service the costco.ca warehouse page uses
(`https://www.costco.ca/AjaxGetGasPricesService?warehouseid=<id>`) —
no API key needed. Prices are $/L, rounded to the nearest cent.

## Install

1. Unzip so the `MMM-CostcoGas` folder sits in `~/MagicMirror/modules/`.
2. Add the config block below to `config.js`. No overrides needed —
   all settings live in the module defaults.
3. Restart MagicMirror.

## Config

```js
{
  module: "MMM-CostcoGas",
  position: "bottom_left",
  header: "Costco Gas",
  config: {}
},
```

| key            | default                        | meaning                                   |
|----------------|--------------------------------|-------------------------------------------|
| `warehouseId`  | 1747                           | Costco warehouse number (1747 = W Winnipeg, 4077 Portage Ave) |
| `fuel`         | "regular"                      | grade to track: "regular" or "premium"    |
| `sampleHour`   | 12                             | the day's sample is the reading closest to this local hour |
| `checkMinutes` | 30                             | poll interval for the "now" price         |
| `historyFile`  | "../../costcogas-history.json" | sample history, relative to the module folder |
| `maxHistoryDays` | 400                          | history entries kept                      |

## How the averages work

The helper polls the price every `checkMinutes` and keeps one sample per
calendar day — the reading closest to `sampleHour` (noon). Samples are
stored in `costcogas-history.json` in the MagicMirror root (not the module
folder), so reinstalling the module does not reset the averages. The 7d
and 14d figures are the means of the most recent 7 and 14 daily samples,
today included; until enough days accumulate they average what exists.
