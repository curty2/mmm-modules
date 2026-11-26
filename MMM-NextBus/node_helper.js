/* MMM-NextBus node_helper — polls the Winnipeg Transit Open Data Web Service
 * stop-schedules endpoint and returns upcoming departures.
 * 12-second overall timeout (manual timer: req.setTimeout does NOT cover a
 * hanging TCP connect). No key -> "no-key" so the front end can prompt.
 */
const NodeHelper = require("node_helper");
const https = require("https");

module.exports = NodeHelper.create({
  start() {
    this.timer = null;
    this.config = null;
  },

  socketNotificationReceived(notif, payload) {
    if (notif === "NEXTBUS_CONFIG") {
      this.config = payload;
      this.fetchSchedules();
      if (this.timer) clearInterval(this.timer);
      const mins = Math.max(1, parseInt(this.config.updateMinutes, 10) || 2);
      this.timer = setInterval(() => this.fetchSchedules(), mins * 60 * 1000);
    }
  },

  // stopNumbers (array) is the current config; the old singular
  // stopNumber is still honoured for backward compatibility.
  stopList() {
    const cfg = this.config || {};
    if (Array.isArray(cfg.stopNumbers) && cfg.stopNumbers.length) return cfg.stopNumbers;
    if (cfg.stopNumber) return [cfg.stopNumber];
    return [20408];
  },

  fetchSchedules() {
    const cfg = this.config || {};
    if (!cfg.apiKey) {
      this.sendSocketNotification("NEXTBUS_DATA", { error: "no-key" });
      return;
    }
    const perRoute = cfg.maxPerRoute || 2;
    const usage = cfg.usage || "short";
    const destCfg = cfg.destinations || {};
    const schedUrl = (stop, mpr) =>
      "https://api.winnipegtransit.com/v3/stops/" + stop + "/schedule.json" +
      "?api-key=" + encodeURIComponent(cfg.apiKey) +
      "&max-results-per-route=" + mpr +
      "&usage=" + encodeURIComponent(usage);
    // One request per stop, in parallel; a failing stop reports its own
    // error instead of sinking the whole board.
    const origins = Promise.all(this.stopList().map((stop) =>
      fetchJson(schedUrl(stop, perRoute), 12000).then(
        (data) => ({ stopNumber: stop, parsed: parseSchedule(data, cfg, stop) }),
        (err) => ({ stopNumber: stop, error: String((err && err.message) || err) })
      )
    ));
    // Destination stops for the "arrives" column, fetched in parallel too.
    // destinations shape: { "<originStop>": { "<route>": <destStop>, ... } }
    const destStops = [...new Set(
      Object.values(destCfg).flatMap((m) => Object.values(m || {})).filter(Boolean)
    )];
    const dests = Promise.all(destStops.map((dstop) =>
      fetchJson(schedUrl(dstop, Math.max(6, perRoute)), 12000).then(
        (data) => ({ stop: dstop, arrivals: parseArrivals(data) }),
        () => ({ stop: dstop, arrivals: [] }) // destination down: just no arrivals
      )
    ));
    Promise.all([origins, dests]).then(([originList, destList]) => {
      const byDest = {};
      for (const d of destList) byDest[d.stop] = d.arrivals;
      for (const o of originList) {
        if (o.error || !o.parsed) continue;
        const routeDests = destCfg[String(o.stopNumber)] || {};
        for (const r of o.parsed.rows) {
          const dstop = routeDests[String(r.route)];
          if (!dstop) continue;
          const hit = findArrival(byDest[dstop] || [], r);
          if (hit) { r.arrives = hit.t; r.arrivesLive = hit.live; r.arrivesAt = dstop; }
        }
      }
      this.sendSocketNotification("NEXTBUS_DATA", { info: { stops: originList } });
    });
  }
});

// Flatten a destination stop's schedule into candidate arrivals:
// { route, vkey, vname, t (ms), live }.
function parseArrivals(data) {
  const root = (data && (data["stop-schedule"] || data.stopSchedule)) || {};
  const routeSchedules = root["route-schedules"] || root.routeSchedules || [];
  const out = [];
  for (const rs of routeSchedules) {
    const route = rs.route || {};
    const rnum = String(route.number || route.key || "?");
    const stops = rs["scheduled-stops"] || rs.scheduledStops || [];
    for (const ss of stops) {
      const cancelled = ss.cancelled;
      if (cancelled === true || cancelled === "true") continue;
      const times = ss.times || {};
      const tm = times.arrival || times.departure || {};
      const est = tm.estimated || tm.scheduled;
      if (!est) continue;
      const t = Date.parse(est);
      if (isNaN(t)) continue;
      const variant = ss.variant || {};
      out.push({
        route: rnum,
        vkey: variant.key || "",
        vname: variant.name || "",
        t: t,
        live: !!tm.estimated
      });
    }
  }
  return out;
}

function sameVariant(r, a) {
  if (r.vkey && a.vkey) return r.vkey === a.vkey;
  if (r.vname && a.vname) return r.vname === a.vname;
  return true; // not enough info to distinguish — accept
}

// First arrival of the same route+variant at the destination after this
// departure (60s tolerance for rounding).
function findArrival(arrivals, row) {
  let best = null;
  for (const a of arrivals) {
    if (a.route !== String(row.route)) continue;
    if (!sameVariant(row, a)) continue;
    if (a.t < row.dep - 60000) continue;
    if (!best || a.t < best.t) best = a;
  }
  return best;
}

// Defensive parse: the API mirrors its XML structure in JSON
// (stop-schedule -> route-schedules[] -> scheduled-stops[] -> times).
// Tolerates camelCase variants in case the shape drifts.
function parseSchedule(data, cfg, stopNumber) {
  const root = (data && (data["stop-schedule"] || data.stopSchedule)) || {};
  const stopInfo = root.stop || {};
  const routeSchedules = root["route-schedules"] || root.routeSchedules || [];
  const now = Date.now();
  const rows = [];
  // Optional per-stop route allowlist (e.g. hide BLUE at 20245).
  const rf = cfg.routeFilter || {};
  const allowList = (rf[String(stopNumber)] || []).map(String);

  for (const rs of routeSchedules) {
    const route = rs.route || {};
    const rnum = route.number || route.key || "?";
    if (allowList.length && !allowList.includes(String(rnum))) continue;
    const stops = rs["scheduled-stops"] || rs.scheduledStops || [];
    for (const ss of stops) {
      const cancelled = ss.cancelled;
      if (cancelled === true || cancelled === "true") continue;
      const times = ss.times || {};
      const dep = times.departure || {};
      const arr = times.arrival || {};
      const est = dep.estimated || arr.estimated || dep.scheduled || arr.scheduled;
      if (!est) continue;
      // "YYYY-MM-DDTHH:MM:SS" with no zone = Winnipeg local; the Pi runs
      // America/Winnipeg, so Date.parse treats it as local. Correct.
      const t = Date.parse(est);
      if (isNaN(t)) continue;
      const mins = Math.round((t - now) / 60000);
      if (mins < -1) continue; // already gone
      const variant = ss.variant || {};
      // Bike-rack availability: the official app shows a bicycle icon per
      // bus, but the exact field name/shape in the open API is not
      // documented publicly, so probe the plausible locations. Only an
      // affirmative value ("yes"/true/1) counts — anything missing or
      // falsy means "unknown", never "no rack".
      const bus = ss.bus || {};
      const rackRaw = bus["bike-rack"] ?? bus.bikeRack ?? ss["bike-rack"] ?? ss.bikeRack;
      const bikeRack = rackRaw === true || rackRaw === 1 ||
        (typeof rackRaw === "string" && /^(yes|true|1|y)$/i.test(rackRaw.trim()));
      rows.push({
        route: String(rnum),
        dest: variant.name || "",
        mins: Math.max(0, mins),
        live: !!(dep.estimated || arr.estimated),
        bikeRack: bikeRack,
        dep: t,                       // departure timestamp (ms) — for arrival matching
        vkey: variant.key || "",
        vname: variant.name || ""
      });
    }
  }
  rows.sort((a, b) => a.mins - b.mins);
  return {
    stopNumber: stopNumber,
    stopName: stopInfo.name || "",
    rows: rows.slice(0, cfg.maxRows || 6)
  };
}

function fetchJson(url, timeoutMs) {
  return new Promise((resolve, reject) => {
    let done = false;
    const finish = (fn, v) => {
      if (!done) { done = true; clearTimeout(timer); fn(v); }
    };
    // Overall timeout, also covering a hanging TCP connect (which
    // req.setTimeout misses). Fail fast so the front end shows the error.
    const timer = setTimeout(
      () => finish(reject, new Error("fetch timeout after " + timeoutMs + "ms")),
      timeoutMs
    );
    https.get(url, (res) => {
      let body = "";
      res.on("data", (c) => { body += c; });
      res.on("end", () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          try { finish(resolve, JSON.parse(body)); }
          catch (e) { finish(reject, e); }
        } else {
          finish(reject, new Error("HTTP " + res.statusCode));
        }
      });
    }).on("error", (e) => finish(reject, e));
  });
}
