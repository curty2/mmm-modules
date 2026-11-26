# MMM-NextBus

MagicMirror module: upcoming Winnipeg Transit departures for one stop,
via the official **Winnipeg Transit Open Data Web Service**
(`api.winnipegtransit.com`) — the same real-time feed behind their
app/Navigo. Shows the next buses with live countdowns.

## 1. Get a free API key (one time)

1. Go to **https://api.winnipegtransit.com/** and sign up.
2. Copy your API key.

## 2. Install

```bash
cd ~/MagicMirror/modules
rm -rf MMM-NextBus
unzip ~/MMM-NextBus.zip
```

No `npm install` needed (uses Node built-ins only).

## 3. Configure

All behaviour lives in the module defaults. The **only** thing that goes
in `config.js` is your private API key:

```js
{
    module: "MMM-NextBus",
    position: "top_right",
    header: "Next Bus",
    config: {
        apiKey: "YOUR-KEY-HERE"
    }
},
```

Then `pm2 restart mm`.

## Module defaults (edit in MMM-NextBus.js if you want)

| key            | default        | meaning                                  |
|----------------|----------------|------------------------------------------|
| `updateMinutes`| 2              | refresh cadence                          |
| `apiKey`       | ""             | **required** — set in config.js          |
| `stopNumbers`  | [20246, 20248] | Winnipeg Transit stop numbers (old singular `stopNumber` still works) |
| `routeFilter`  | {"20248": ["70","220","223"]} | optional per-stop route allowlist; stops not listed show all routes |
| `destinations` | see below      | per origin stop: destination stop + routes that get an arrival column |
| `maxPerRoute`  | 2              | departures requested per route           |
| `maxRows`      | 6              | rows shown **per stop**                  |
| `usage`        | "short"        | short route/variant names                |

Default `destinations` (edit in MMM-NextBus.js) — per origin stop, each
route maps to its endpoint stop:

```js
destinations: {
  "20246": { "70": 10562, "D15": 10562 },
  "20248": { "70": 20600, "220": 20600, "223": 20600 }
},
```

For each mapped route, the module fetches the endpoint stop's schedule
and matches the same bus by route + variant, showing when it arrives there.
Matching is by first arrival after the departure at your stop; `(sched)`
marks a non-live estimate, same as departures. Hover an arrival time to see
which stop it refers to.

## Display

- One section per stop ("Stop 20246 · name"), each with its own departures.
  A stop that fails to load shows its error inline without hiding the others.
- `4 min` — live GPS estimate; `(sched)` marks a scheduled time when no
  live estimate is available.
- `now` — departing within the minute.
- Green bicycle icon — the API reports a bike rack on that bus. Shown only
  on an affirmative "yes" from the feed; no icon means unknown, not "no rack".
- `→ 10:42` — arrival time at the route's endpoint stop (header lists the
  endpoints, e.g. `→ 20304, 10562`), only for routes mapped under
  `destinations`.
- Times are Winnipeg local (the API returns local times, no UTC math).

## Notes

- 2-minute polling is ~720 API calls/day, well within the free tier.
- 12-second fetch timeout with fail-fast error display (same hardening
  as the TTracker/SLFCollar modules).
- Times with no timezone suffix are parsed as Pi-local; keep the Pi on
  America/Winnipeg.
