# MagicMirror modules — Koert's Pi 3 (RPI3)

Every folder from `~/MagicMirror/modules/` on the bedroom Pi 3, as it
stood Nov 26, 2026. The Pi 3's SD card died Nov 25, 2026 (EXT4
corruption, filesystem remounted read-only); it came back up Nov 26
and the modules were copied off it that day. This repo is the durable
copy. A full tarball of the modules folder (including the PhotoScroll
photos, which are NOT in this repo) is kept at
`~/workspace/rpi3-modules-backup/rpi3-modules-2026-11-26.tar.gz`.
The Nov 12 Seagate tarball also holds config.js and the modules as
they stood then.

## Modules

- **MMM-SLFCollar** — SLF diagonal-collar tracker (120 shares, target
  $1,063.63, IVs updated from the Nov 17 MX snapshot).
- **MMM-TTracker** — Telus FHSA tracker (300 T, $17.52 avg, Dec $12
  calls bought back Nov 16). `old-TTracker` and `rev-TTracker` are the
  older and revised copies kept alongside it on the Pi 3.
- **MMM-NextBus** — Winnipeg Transit next-bus for stops 20246/20248
  (Portage at Buchanan / St. Charles). MMM-NextBus-20600.zip is the
  byte-identical build for stop 20600.
- **MMM-Southbasin** — Lake Winnipeg south-basin marine warnings from
  the Environment Canada Atom feed. Built Nov 22, 2026.
- **MMM-Navtex** — Same feed rendered in NAVTEX shorthand (Beaufort,
  ZCZC header, numbered sections). Built Nov 22, 2026.
- **MMM-Livefix** — Last live GPS fix from the S10, read from
  `livefix.json` in the module folder (or `dataUrl`). Built Nov 24,
  2026. Current fix: Morrissette Park, 52 Jewett Bay, Nov 25, 2026.
- **MMM-CostcoGas** — Costco gas prices (in progress, Nov 2026).
- **MMM-GFSWind** — GFS wind display (in progress, Nov 2026).
- **MMM-ZCOM** — ZCOM tracker (in progress, Nov 2026).
- **MMM-PhotoScroll** — Photo slideshow. Code only here — the
  `photos/` folder (28 MB of personal family photos) is deliberately
  NOT in this repo and must not be pushed to a public remote.
- **MMM-Remote-Control** — Upstream MMM-Remote-Control (Jopyth) as
  installed on the Pi 3, including its docs, translations and tests.
  Binary images under `img/` are not pushed (connector limit).

## Rebuild (new SD card)

Fresh Raspberry Pi OS, install MagicMirror, restore config.js from the
Seagate tarball, unzip each module into `~/MagicMirror/modules/`, add
the clean config blocks (module, position, header, config only), restart.

## Note

The Transit API key lives in config.js (Seagate tarball only) — it is
not in this repo.
