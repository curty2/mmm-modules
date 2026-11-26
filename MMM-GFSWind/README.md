# MMM-GFSWind

MagicMirror module showing GFS model surface wind: 10m wind speed/direction
plus surface gusts, with a 3-hourly 12-hour outlook. Data from Open-Meteo
(`models=gfs_seamless`), free with no API key.

## Install

```bash
cd ~/MagicMirror/modules
unzip ~/MMM-GFSWind.zip   # or copy the MMM-GFSWind folder here
pm2 restart mm
```

## Config (`~/MagicMirror/config/config.js`)

```js
{
    module: "MMM-GFSWind",
    position: "top_right",   // your pick
    config: {
        latitude: 50.8022,   // Arnes, MB (default)
        longitude: -96.99424,
        label: "Arnes",
        units: "kmh",        // kmh | ms | mph | kn
        updateMinutes: 30,   // GFS runs 4x daily; 30 min is plenty
    }
},
```

## Notes

- The helper picks the latest model hour at or before the Pi's clock; the
  Pi's timezone should match the location (both America/Winnipeg here).
- Fetch has a 12s overall timeout so a dead feed fails fast instead of
  hanging the module on "loading…".
- Never assign `this.data` in the frontend — MagicMirror reserves it.
