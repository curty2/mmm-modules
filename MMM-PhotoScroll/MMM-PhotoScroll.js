/* MMM-PhotoScroll.js — MagicMirror module: photo filmstrip.
 * Pictures drift right to left along the bottom, growing from small
 * thumbnails at the right edge to full size at the left edge (coverflow).
 * Driven by requestAnimationFrame; each frame positions every picture from
 * its own x coordinate, so size follows position smoothly and the loop is
 * seamless. */
Module.register("MMM-PhotoScroll", {
  defaults: {
    photoDir: "photos",  // folder inside this module holding the pictures
    scrollSeconds: 360,   // seconds for the full set to cycle across once
    imageHeight: 150,     // base picture height in px (before growing)
    minScale: 0.5,        // thumbnail size at the right edge
    maxScale: 1.4,        // full size at the left edge
    gap: 14,              // px between pictures
    updateMinutes: 30     // rescan the folder this often
  },

  start() {
    // NOTE: never use this.data — MagicMirror reserves it for module metadata.
    this.files = [];
    this.items = [];   // {img, w, x}
    this.span = 0;     // total width of one full set (loop period)
    this.wrapW = 0;    // visible width of the strip container
    this.raf = null;
    this.lastT = 0;
    this.wrapEl = null;
  },

  notificationReceived(notif) {
    // DOM_OBJECTS_CREATED fires after sockets are connected.
    if (notif === "DOM_OBJECTS_CREATED") {
      this.sendSocketNotification("PHOTOSCROLL_CONFIG", {
        photoDir: this.config.photoDir,
        updateMinutes: this.config.updateMinutes
      });
    }
  },

  socketNotificationReceived(notif, payload) {
    if (notif === "PHOTOSCROLL_LIST") {
      this.files = payload;
      if (this.wrapEl) this.refresh();
      else this.updateDom();
    }
  },

  getDom() {
    if (!this.wrapEl) {
      this.wrapEl = document.createElement("div");
      this.wrapEl.className = "photoscroll";
      this.refresh();
    }
    return this.wrapEl;
  },

  stopLoop() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = null;
  },

  refresh() {
    this.stopLoop();
    const el = this.wrapEl;
    if (!el) return;
    el.innerHTML = "";
    this.items = [];
    this.span = 0;
    if (!this.files.length) {
      el.style.height = "";
      el.innerHTML = '<div class="dimmed small">photos: add pictures to the module&apos;s ' +
        this.config.photoDir + '/ folder</div>';
      return;
    }
    el.style.height = Math.ceil(this.config.imageHeight * this.config.maxScale) + "px";
    const H = this.config.imageHeight;
    const gap = this.config.gap;
    const W = el.clientWidth || 1200;
    // Repeat the set until the strip comfortably exceeds the visible width,
    // otherwise the loop would show gaps.
    let files = this.files.slice();
    let est = files.length * (H * 1.33 + gap);
    let guard = 0;
    while (est < W * 1.5 && guard++ < 4) {
      files = files.concat(this.files);
      est *= 2;
    }
    const loads = files.map(f => new Promise(res => {
      const img = document.createElement("img");
      img.className = "photoscroll-img";
      img.alt = "";
      img.onload = () => res(img);
      img.onerror = () => res(null);
      img.src = this.file(this.config.photoDir + "/" + encodeURIComponent(f));
    }));
    Promise.all(loads).then(imgs => {
      let x = 0;
      for (const img of imgs) {
        if (!img || !img.naturalWidth) continue;
        const wpx = Math.max(1, Math.round(H * img.naturalWidth / img.naturalHeight));
        img.style.height = H + "px";
        img.style.width = wpx + "px";
        this.items.push({ img, w: wpx, x });
        x += wpx + gap;
        el.appendChild(img);
      }
      this.span = x;
      if (this.items.length && this.span > 0) this.startLoop();
    });
  },

  startLoop() {
    this.stopLoop();
    const el = this.wrapEl;
    this.wrapW = el.clientWidth || 1200;
    const minS = this.config.minScale;
    const maxS = this.config.maxScale;
    const speed = this.span / Math.max(1, this.config.scrollSeconds); // px per second
    this.lastT = performance.now();
    const step = now => {
      const dt = Math.min(0.1, Math.max(0, (now - this.lastT) / 1000));
      this.lastT = now;
      const dx = speed * dt;
      const W = this.wrapW;
      for (const it of this.items) {
        it.x -= dx;
        if (it.x + it.w < 0) it.x += this.span;   // wrap: seamless, content is periodic
        const cx = it.x + it.w / 2;               // centre x on screen
        let t = 1 - cx / W;                       // 1 at left edge, 0 at right edge
        t = Math.max(0, Math.min(1, t));
        t = t * t * (3 - 2 * t);                  // smoothstep easing
        const s = minS + (maxS - minS) * t;
        it.img.style.transform =
          "translate(" + it.x.toFixed(1) + "px,-50%) scale(" + s.toFixed(3) + ")";
        it.img.style.zIndex = Math.round(s * 100); // bigger pictures on top
      }
      this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  },

  suspend() { this.stopLoop(); },
  resume() { if (this.items.length && this.span > 0) this.startLoop(); },

  getStyles() { return ["MMM-PhotoScroll.css"]; }
});
