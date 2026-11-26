# MMM-Navtex

Lake Winnipeg south basin marine forecast, rendered as a NAVTEX-style
teletype message, from the Environment Canada Atom feed. The EC prose is
converted into proper NAVTEX shorthand: wind in Beaufort, abbreviated
directions and verbs, terse visibility and temperature.

Note: NAVTEX is a coastal service on 518 kHz and is NOT broadcast for
Lake Winnipeg. This module re-renders the EC text in NAVTEX format; it
is not a live NAVTEX reception.

## Source

https://www.weather.gc.ca/rss/marine/08600_e.xml

## Install

Delete the old module folder, remove old zips, unzip fresh, restart
MagicMirror:

```
rm -rf ~/MagicMirror/modules/MMM-Navtex
cd ~/MagicMirror/modules
unzip MMM-Navtex.zip
pm2 restart mm
```

## Config

```js
{
  module: "MMM-Navtex",
  position: "top_left",
  header: "NAVTEX — Lake Winnipeg South Basin",
  config: {}
}
```

All settings live in the module defaults; nothing needs overriding.

| Option | Default | Notes |
|---|---|---|
| `feedUrl` | `https://www.weather.gc.ca/rss/marine/08600_e.xml` | Environment Canada south basin Atom feed |
| `updateInterval` | `30 * 60 * 1000` | 30 minutes |
| `stationId` | `"L"` | NAVTEX B1 station letter (header reads ZCZC LE01) |
| `serial` | `"01"` | NAVTEX B3B4 serial number |

## Behaviour

Renders the full report as one NAVTEX message, with the EC text converted
to shorthand (knots to Beaufort, INCR/DECR/BACK/BECMG, VIS, TEMP, FRZG
SPRAY, day and time abbreviations):

```
ZCZC LE01
222130 UTC NOV 26
LAKE WINNIPEG - SOUTH BASIN
MARINE WEATHER FORECAST

1. WARNINGS:
FRZG SPRAY WARNING
STRONG WIND WARNING

2. FORECAST:
N 5 DECR TO NW 4 LATE EVE THEN BACK TO SW 4 MON PM
TEMP -3 FALLING TO -8 MON AM
FRZG SPRAY ENDING MON AM
FRZG SPRAY BEGINNING MON EVE

3. EXTENDED FORECAST:
TUE: W 4 BACK TO S 4 IN THE PM
WED: SW 5 BACK TO S 6 LATE DAY
THU: S 6 DECR TO S 4 LATE DAY

NNNN
```

- Uppercase, monospace, lines wrapped at 68 characters.
- The date-time group comes from the forecast's update time (UTC).
- The warnings section is omitted when no warnings are in effect.
- When the feed cannot be reached, shows "Marine forecast unavailable".
