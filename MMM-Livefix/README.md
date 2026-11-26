# MMM-Livefix

Shows the last live GPS fix from the S10 on the MagicMirror.

## How it gets the fix

By default the module reads `livefix.json` in the module folder
(the last fix Sanne pulled from the S10). To refresh it, get a new
fix from the S10 and overwrite `livefix.json` with:

```json
{
  "latitude": 49.9048049,
  "longitude": -97.1647635,
  "accuracy_meters": 26.78,
  "address": "834 McDermot Ave, Winnipeg, MB R3E 0T7, Canada",
  "timestamp": "2026-11-23T15:44:47Z",
  "device": "Koert's S10e"
}
```

To fetch it over Tailscale instead, set `dataUrl` in config to a URL
that returns the same JSON (e.g. a file served from lysmarine), and
the module will fetch that on each refresh instead of the local file.

## Config (clean shell)

```js
{
  module: "MMM-Livefix",
  position: "top_left",
  header: "S10 live fix",
  config: {}
}
```

Optional config:

- `updateInterval` — re-read interval in ms (default 5 minutes)
- `dataUrl` — URL returning the fix JSON (default: local livefix.json)
- `title` — heading shown above the fix (default "S10 LIVE FIX")
