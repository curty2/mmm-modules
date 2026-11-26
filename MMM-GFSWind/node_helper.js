/* MMM-GFSWind node_helper.js
 * Fetches GFS model surface data — 10m wind speed/direction and surface
 * wind gusts — from Open-Meteo (free, no API key; models=gfs_seamless),
 * then ships the current hour plus a 3-hourly 12h outlook to the frontend.
 */
const NodeHelper = require("node_helper");
const https = require("https");

function fetch(url, timeoutMs = 12000) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const done = (fn, val) => { if (!settled) { settled = true; clearTimeout(timer); fn(val); } };
    const req = https.get(url, { headers: { "User-Agent": "Mozilla/5.0 (MagicMirror)" } }, (res) => {
      let data = "";
      res.on("data", (c) => { data += c; });
      res.on("end", () => {
        if (res.statusCode === 200) done(resolve, data);
        else done(reject, new Error("HTTP " + res.statusCode));
      });
    });
    req.on("error", (e) => done(reject, e));
    // Overall timeout, also covering a hanging TCP connect (which
    // req.setTimeout misses). Fail fast instead of hanging the module.
    const timer = setTimeout(() => {
      req.destroy();
      done(reject, new Error("fetch timeout after " + timeoutMs + "ms"));
    }, timeoutMs);
  });
}

function compass(deg) {
  const pts = ["N","NNE","NE","ENE","E","ESE","SE","SSE","S","SSW","SW","WSW","W","WNW","NW","NNW"];
  return pts[Math.round(deg / 22.5) % 16];
}

module.exports = NodeHelper.create({
  start() { this.timer = null; },

  socketNotificationReceived(notif, payload) {
    if (notif === "GFSWIND_CONFIG") {
      this.config = payload;
      console.log("[MMM-GFSWind] config received, starting updates");
      this.schedule();
    }
  },

  schedule() {
    this.update();
    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(() => this.update(), (this.config.updateMinutes || 30) * 60 * 1000);
  },

  async update() {
    if (!this.config) return;
    try {
      const c = this.config;
      const url = "https://api.open-meteo.com/v1/forecast" +
        `?latitude=${c.latitude}&longitude=${c.longitude}` +
        "&hourly=wind_speed_10m,wind_direction_10m,wind_gusts_10m" +
        `&wind_speed_unit=${encodeURIComponent(c.units || "kmh")}` +
        "&models=gfs_seamless&forecast_days=3&timezone=UTC";
      const j = JSON.parse(await fetch(url));
      const h = j.hourly;
      // Latest hour at or before now (times are location-local, no offset).
      const nowMs = Date.now();
      let i = 0;
      for (let k = 0; k < h.time.length; k++) {
        if (new Date(h.time[k]).getTime() <= nowMs) i = k;
        else break;
      }
      const row = (k) => ({
        time: h.time[k],
        speed: h.wind_speed_10m[k],
        dirDeg: h.wind_direction_10m[k],
        dir: compass(h.wind_direction_10m[k]),
        gust: h.wind_gusts_10m[k],
      });
      const hours = [];
      for (let n = 1; n <= 4; n++) {          // +3h, +6h, +9h, +12h
        const k = i + n * 3;
        if (k < h.time.length) hours.push(row(k));
      }
      this.sendSocketNotification("GFSWIND_DATA", {
        label: c.label || "Arnes",
        units: c.units || "kmh",
        model: "GFS",
        at: new Date().toISOString(),
        current: row(i),
        hours,
      });
    } catch (e) {
      console.log("[MMM-GFSWind] fetch failed: " + (e.message || e));
      this.sendSocketNotification("GFSWIND_ERROR", String(e.message || e));
    }
  },
});
