/* MMM-GFSWind.js — MagicMirror module: GFS model surface wind (10m wind + gusts) */
Module.register("MMM-GFSWind", {
  defaults: {
    updateMinutes: 360,      // GFS runs 4x daily; 30 min polling is plenty
    latitude: 49.8973,      // Arnes, MB 50.8022 -96.99424
    longitude: -97.2024,
    label: "Winnipeg",
    units: "kn",           // kmh | ms | mph | kn
  },

  start() {
    // NOTE: never use this.data — MagicMirror reserves it for module metadata
    // (position, header, identifier…). Use this.quote for the quote payload.
    this.quote = null;
    this.error = null;
  },

  // DOM_OBJECTS_CREATED fires after sockets are connected — sending the
  // config from start() risks it being dropped before the helper is ready.
  notificationReceived(notif) {
    if (notif === "DOM_OBJECTS_CREATED") {
      this.sendSocketNotification("GFSWIND_CONFIG", this.config);
    }
  },

  socketNotificationReceived(notif, payload) {
    if (notif === "GFSWIND_DATA") { this.quote = payload; this.error = null; this.updateDom(); }
    if (notif === "GFSWIND_ERROR") { this.error = payload; this.updateDom(); }
  },

  getDom() {
    const w = document.createElement("div");
    w.className = "gfswind";
    if (!this.quote) {
      w.innerHTML = this.error ? "Wind: feed error" : "Wind: loading…";
      w.className += " dimmed small";
      return w;
    }
    const d = this.quote;
    const cur = d.current;
    const unit = { kmh: "km/h", ms: "m/s", mph: "mph", kn: "kn" }[d.units] || d.units;
    const hhmm = (iso) => iso.slice(11, 16) + "Z"; // all model times are UTC

    let h = `<div class="bright medium">${d.label} ${Math.round(cur.speed)} <span class="dimmed small">${unit}</span></div>`;
    h += `<div class="small">${cur.dir} ${Math.round(cur.dirDeg)}&deg; &middot; gust ${Math.round(cur.gust)} ${unit}</div>`;
    h += `<div class="dimmed xsmall">GFS 10m &middot; ${hhmm(cur.time)}</div>`;
    h += `<table class="small">`;
    for (const r of d.hours) {
      h += `<tr><td class="dimmed">${hhmm(r.time)}</td>` +
           `<td>${Math.round(r.speed)} ${unit}</td>` +
           `<td class="dimmed">${r.dir} ${Math.round(r.dirDeg)}&deg;</td>` +
           `<td class="dimmed">g ${Math.round(r.gust)}</td></tr>`;
    }
    h += `</table>`;
    w.innerHTML = h;
    return w;
  },

  getStyles() { return ["MMM-GFSWind.css"]; }
});
