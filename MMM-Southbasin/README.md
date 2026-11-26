# MMM-Southbasin

Lake Winnipeg south basin marine warnings, from the Environment Canada
Atom feed. Shows warning entries only.

## Source

https://www.weather.gc.ca/rss/marine/08600_e.xml

## Install

Delete the old module folder, remove old zips, unzip fresh, restart
MagicMirror:

```
rm -rf ~/MagicMirror/modules/MMM-Southbasin
cd ~/MagicMirror/modules
unzip MMM-Southbasin.zip
pm2 restart mm
```

## Config

```js
{
  module: "MMM-Southbasin",
  position: "top_left",
  header: "Lake Winnipeg South Basin",
  config: {}
}
```

All settings live in the module defaults; nothing needs overriding.

| Option | Default | Notes |
|---|---|---|
| `feedUrl` | `https://www.weather.gc.ca/rss/marine/08600_e.xml` | Environment Canada south basin Atom feed |
| `updateInterval` | `30 * 60 * 1000` | 30 minutes |
| `maxWarnings` | `5` | Max warnings shown |

## Behaviour

- Shows each active warning title (e.g. STRONG WIND WARNING IN EFFECT)
  with its issued time underneath.
- When no warnings are in effect, shows NO WARNINGS IN EFFECT.
- When the feed cannot be reached, shows "Marine warnings unavailable".
