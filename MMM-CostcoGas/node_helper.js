/* MMM-CostcoGas node_helper — polls the Costco warehouse gas-price service
 * (https://www.costco.ca/AjaxGetGasPricesService?warehouseid=<id>, the same
 * call the costco.ca warehouse page makes; no key required) and maintains a
 * per-day price history for the 7- and 14-day moving averages.
 *
 * One history sample per calendar day: the reading closest to sampleHour
 * (default noon, Pi-local) wins, so morning/evening polls don't shift it.
 * History lives in a JSON file that defaults to the MagicMirror root so it
 * survives module reinstalls.
 */
const NodeHelper = require("node_helper");
const https = require("https");
const fs = require("fs");
const path = require("path");

module.exports = NodeHelper.create({
  start() {
    this.config = null;
    this.timer = null;
    this.history = [];   // [{ date: "YYYY-MM-DD", price: 1.659, ts: <ms> }]
    this.current = null; // latest fetched price ($/L)
    this.retries = 0;    // consecutive failures before first success
  },

  socketNotificationReceived(notif, payload) {
    if (notif !== "COSTCOGAS_CONFIG") return;
    this.config = payload;
    this.loadHistory();
    this.fetchPrice();
    if (this.timer) clearInterval(this.timer);
    const mins = Math.max(5, parseInt(this.config.checkMinutes, 10) || 30);
    this.timer = setInterval(() => this.fetchPrice(), mins * 60 * 1000);
  },

  historyPath() {
    const rel = (this.config && this.config.historyFile) || "../../costcogas-history.json";
    return path.resolve(__dirname, rel);
  },

  loadHistory() {
    try {
      const arr = JSON.parse(fs.readFileSync(this.historyPath(), "utf8"));
      if (Array.isArray(arr)) {
        this.history = arr.filter((e) => e && e.date && isFinite(e.price));
      }
    } catch (e) {
      this.history = [];
    }
  },

  saveHistory() {
    try {
      fs.writeFileSync(this.historyPath(), JSON.stringify(this.history, null, 1));
    } catch (e) { /* read-only fs: averages just won't persist */ }
  },

  fetchPrice() {
    const cfg = this.config || {};
    const wid = String(cfg.warehouseId || 1747);
    const url = "https://www.costco.ca/AjaxGetGasPricesService?warehouseid=" +
      encodeURIComponent(wid);
    fetchJson(url, 15000).then((data) => {
      const price = parsePrice(data, wid, cfg.fuel || "regular");
      if (price == null) {
        if (this.current == null) this.pushError("no price in Costco response");
        return;
      }
      this.current = price;
      this.retries = 0;
      if (recordSample(this.history, price, new Date(), cfg.sampleHour || 12)) {
        this.trimHistory(cfg.maxHistoryDays || 400);
        this.saveHistory();
      }
      this.pushData();
    }).catch((err) => {
      // Keep showing the last good data; only surface an error if we
      // have never fetched successfully — and retry a few times so a
      // transient stall (Costco's CDN does this) doesn't sit on screen
      // until the next scheduled poll.
      if (this.current == null) {
        this.pushError(String((err && err.message) || err));
        if (this.retries < 3) {
          this.retries++;
          setTimeout(() => this.fetchPrice(), 20000);
        }
      }
    });
  },

  trimHistory(maxDays) {
    this.history.sort((a, b) => (a.date < b.date ? -1 : 1));
    if (this.history.length > maxDays) {
      this.history = this.history.slice(this.history.length - maxDays);
    }
  },

  pushData() {
    const a = computeAverages(this.history);
    this.sendSocketNotification("COSTCOGAS_DATA", {
      info: {
        current: this.current,
        avg7: a.avg7,
        avg14: a.avg14,
        days7: a.n7,
        days14: a.n14,
        updated: Date.now()
      }
    });
  },

  pushError(msg) {
    this.sendSocketNotification("COSTCOGAS_DATA", { error: msg });
  }
});

// Response shape: {"1747":{"premium":"1.899","regular":"1.659"}} — prices
// are strings in $/L. Returns null on anything unexpected or implausible.
function parsePrice(data, warehouseId, fuel) {
  const rec = data && data[String(warehouseId)];
  const raw = rec && rec[fuel];
  const price = parseFloat(raw);
  if (!isFinite(price) || price < 0.5 || price > 3.5) return null;
  return price;
}

function dateKey(d) {
  const p = (n) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
}

// Record today's sample: the reading closest to sampleHour wins.
// Returns true when the history changed.
function recordSample(history, price, now, sampleHour) {
  const key = dateKey(now);
  const noon = new Date(now.getFullYear(), now.getMonth(), now.getDate(),
    sampleHour, 0, 0, 0).getTime();
  const dist = Math.abs(now.getTime() - noon);
  const idx = history.findIndex((e) => e.date === key);
  if (idx === -1) {
    history.push({ date: key, price: price, ts: now.getTime() });
    return true;
  }
  const e = history[idx];
  if (Math.abs((e.ts || 0) - noon) > dist) {
    e.price = price;
    e.ts = now.getTime();
    return true;
  }
  return false;
}

// Moving averages over the most recent daily samples (today included).
function computeAverages(history) {
  const sorted = [...history].sort((a, b) => (a.date < b.date ? 1 : -1));
  const avg = (n) => {
    const s = sorted.slice(0, n);
    if (!s.length) return null;
    return s.reduce((acc, e) => acc + e.price, 0) / s.length;
  };
  return {
    avg7: avg(7), n7: Math.min(7, sorted.length),
    avg14: avg(14), n14: Math.min(14, sorted.length)
  };
}

function fetchJson(url, timeoutMs) {
  return new Promise((resolve, reject) => {
    let done = false;
    const finish = (fn, v) => {
      if (!done) { done = true; clearTimeout(timer); fn(v); }
    };
    // Overall timeout, also covering a hanging TCP connect.
    const timer = setTimeout(
      () => finish(reject, new Error("fetch timeout after " + timeoutMs + "ms")),
      timeoutMs
    );
    const req = https.get(url, {
      family: 4, // IPv4: the CDN occasionally stalls the default path
      headers: {
        "User-Agent": "Mozilla/5.0 (X11; Linux) AppleWebKit/537.36 " +
          "(KHTML, like Gecko) Chrome/120 Safari/537.36",
        "Accept": "application/json"
      }
    }, (res) => {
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
    });
    req.on("error", (e) => finish(reject, e));
  });
}
