# MMM-PhotoScroll

MagicMirror module: Anita's pictures drift slowly from right to left along
the bottom of the mirror, growing from small thumbnails at the right edge
to full size at the left edge (coverflow style), in an endless seamless loop.

## Install (on the Pi)

```bash
cd ~/MagicMirror/modules
rm -rf MMM-PhotoScroll
unzip ~/Downloads/MMM-PhotoScroll.zip   # or wherever you saved it
```

Add to `~/MagicMirror/config/config.js` inside `modules: [ ... ]`:

```js
{
  module: "MMM-PhotoScroll",
  position: "lower_third",   // wide strip across the bottom; bottom_bar works too
  config: {
    scrollSeconds: 360,  // seconds for the full set to cycle across once
    imageHeight: 150,    // base picture height in px (before growing)
    minScale: 0.5,       // thumbnail size at the right edge
    maxScale: 1.4        // full size at the left edge
  }
},
```

Restart MagicMirror (`pm2 restart mm`).

## Adding pictures

Copy image files (jpg, png, gif, webp) into the module's `photos/` folder:

```bash
cp /path/to/picture.jpg ~/MagicMirror/modules/MMM-PhotoScroll/photos/
```

The module rescans the folder every 30 minutes, or pick up new pictures
immediately with `pm2 restart mm`. The folder is created automatically on
first run if it doesn't exist.

Tip: from a phone or laptop on the same wifi, `scp` works, e.g.
`scp photo.jpg pi@10.0.0.109:~/MagicMirror/modules/MMM-PhotoScroll/photos/`
(replace `pi` if your Pi username differs).

## Notes

- Pictures enter as thumbnails at the right, grow smoothly as they drift left,
  and loop forever. Bigger pictures overlap smaller ones, coverflow-style.
- `scrollSeconds`: higher = slower drift. 360 = one full cycle every 6 minutes.
- `minScale`/`maxScale`: how small the thumbnails start vs how big they grow.
- The set repeats automatically if there are too few pictures to fill the width.
- If the strip is empty you'll see a hint line instead of pictures.
