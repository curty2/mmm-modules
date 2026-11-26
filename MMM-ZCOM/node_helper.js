/* MMM-ZCOM node_helper — quote for ZCOM (BMO Broad Commodity ETF,
 * Cboe CA listing): price, % change, day low/high, volume, avg volume.
 *
 * Primary source: TradingView's scanner API (canada/scan, ticker
 * NEO:ZCOM) — no key, and its volume is the consolidated figure, so it
 * matches e.g. the Globe's numbers. Fallback: Yahoo Finance chart API
 * (symbol ZCOM.NE, query1 then query2); note Yahoo reports Cboe-only
 * volume, which runs lower than consolidated.
 *
 * Failures back off exponentially (base, ×2, ×4 … capped at 60 min) so
 * a throttled source gets time to recover; a success restores the
 * normal cadence. Failures keep the last good quote on screen.
 */
const NodeHelper = require("node_helper");
const https = require("https");

const MAX_BACKOFF_MIN = 60;

module.exports = NodeHelper.create({
  start() {
    this.config = null;
    this.timer = null;
    this.quote = null;    // last good quote
    this.failStreak = 0;  // consecutive failed cycles
  },

  socketNotificationReceived(notif, payload) {
    if (notif !== "ZCOM_CONFIG") return;
    this.config = payload;
    this.schedule(0);
  },

  baseMinutes() {
    return Math.max(1, parseInt(this.config.updateMinutes, 10) || 5);
  },

  // Self-rescheduling timeout (not setInterval) so the delay can grow
  // while a source is failing and shrink back after a success.
  schedule(delayMin) {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.fetchQuote(), delayMin * 60 * 1000);
  },

  async fetchQuote() {
    try {
      const q = await this.fetchTradingView();
      this.onFetchOk(q);
    } catch (tvErr) {
      try {
        const q = await this.fetchYahoo();
        this.onFetchOk(q);
      } catch (yErr) {
        this.onFetchFail(yErr);
      }
    }
  },

  onFetchOk(q) {
    this.quote = q;
    this.failStreak = 0;
    this.sendSocketNotification("ZCOM_DATA", { info: q });
    this.schedule(this.baseMinutes());
  },

  onFetchFail(err) {
    this.failStreak++;
    const delay = Math.min(MAX_BACKOFF_MIN,
      this.baseMinutes() * Math.pow(2, this.failStreak));
    console.log("[MMM-ZCOM] fetch failed (" +
      String((err && err.message) || err) + "), failStreak " +
      this.failStreak + ", next try in " + delay + " min");
    // Keep the last good quote on screen; only surface an error if
    // nothing has loaded yet.
    if (!this.quote) {
      this.sendSocketNotification("ZCOM_DATA", {
        error: String((err && err.message) || err) +
          " — retrying in " + delay + " min"
      });
    }
    this.schedule(delay);
  },

  // TradingView scanner: one POST returns close, % change, day high/low,
  // volume and the 90-day average volume for NEO:ZCOM.
  fetchTradingView() {
    const cfg = this.config || {};
    const ticker = cfg.tvSymbol || "NEO:ZCOM";
    const body = JSON.stringify({
      symbols: { tickers: [ticker] },
      columns: ["close", "change", "high", "low", "volume",
        "average_volume_90d_calc"]
    });
    return postJson("https://scanner.tradingview.com/canada/scan", body, 15000)
      .then((data) => {
        const row = data && data.data && data.data[0];
        const d = row && row.d;
        if (!d || !d.every(isFinite)) throw new Error("TV: no data");
        return {
          price: d[0], changePct: d[1], high: d[2], low: d[3],
          volume: d[4], avgVolume: d[5]
        };
      });
  },

  // Yahoo fallback: tries query1 then query2 (per-host rate limits).
  async fetchYahoo() {
    const cfg = this.config || {};
    const sym = cfg.symbol || "ZCOM.NE";
    const path = "/v8/finance/chart/" + encodeURIComponent(sym) +
      "?interval=1d&range=3mo";
    let lastErr = null;
    for (const host of ["query1.finance.yahoo.com", "query2.finance.yahoo.com"]) {
      try {
        const data = await fetchJson("https://" + host + path, 15000);
        const q = parseZcom(data);
        if (q) return q;
        lastErr = new Error("no data in response");
      } catch (e) { lastErr = e; }
    }
    throw lastErr || new Error("Yahoo: no data");
  }
});

// Yahoo chart response: chart.result[0].meta carries the quote fields;
// indicators.quote[0].volume is the daily volume series. Average volume is
// the mean of that series excluding the last point (today, still forming).
function parseZcom(data) {
  const r = data && data.chart && data.chart.result && data.chart.result[0];
  if (!r || !r.meta) return null;
  const m = r.meta;
  const out = {
    price: m.regularMarketPrice,
    changePct: m.regularMarketChangePercent,
    low: m.regularMarketDayLow,
    high: m.regularMarketDayHigh,
    volume: m.regularMarketVolume,
    avgVolume: null
  };
  if (![out.price, out.changePct, out.low, out.high, out.volume].every(isFinite)) {
    return null;
  }
  const vols = r.indicators && r.indicators.quote && r.indicators.quote[0] &&
    r.indicators.quote[0].volume;
  if (Array.isArray(vols)) {
    const past = vols.slice(0, -1).filter((v) => isFinite(v));
    if (past.length) {
      out.avgVolume = past.reduce((a, b) => a + b, 0) / past.length;
    }
  }
  return out;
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
      family: 4, // IPv4: some CDNs stall the default path
      headers: {
        "User-Agent": "Mozilla/5.0 (X11; Linux) AppleWebKit/537.36 " +
          "(KHTML, like Gecko) Chrome/120 Safari/537.36",
        "Accept": "application/json",
        "Accept-Language": "en-CA,en;q=0.9",
        "Referer": "https://finance.yahoo.com/"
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

function postJson(url, body, timeoutMs) {
  return new Promise((resolve, reject) => {
    let done = false;
    const finish = (fn, v) => {
      if (!done) { done = true; clearTimeout(timer); fn(v); }
    };
    const timer = setTimeout(
      () => finish(reject, new Error("fetch timeout after " + timeoutMs + "ms")),
      timeoutMs
    );
    const req = https.request(url, {
      method: "POST",
      family: 4,
      headers: {
        "User-Agent": "Mozilla/5.0 (X11; Linux) AppleWebKit/537.36 " +
          "(KHTML, like Gecko) Chrome/120 Safari/537.36",
        "Accept": "application/json",
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(body),
        "Origin": "https://www.tradingview.com",
        "Referer": "https://www.tradingview.com/"
      }
    }, (res) => {
      let data = "";
      res.on("data", (c) => { data += c; });
      res.on("end", () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          try { finish(resolve, JSON.parse(data)); }
          catch (e) { finish(reject, e); }
        } else {
          finish(reject, new Error("HTTP " + res.statusCode));
        }
      });
    });
    req.on("error", (e) => finish(reject, e));
    req.write(body);
    req.end();
  });
}
