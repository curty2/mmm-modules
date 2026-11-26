/* MMM-TTracker node_helper.js
 * Fetches T.TO (free, ~15 min delayed) and prices Koert's short
 * Telus calls with Black-Scholes (cont. div yield), then scores
 * the position against his Dec 31 target: hold at $14.50 + Q4
 * dividend $56.25, projected total P&L -$913.39 (set Nov 18, 2026).
 */
const NodeHelper = require("node_helper");
const https = require("https");

const R = 0.05;  // risk-free rate
const Q = 0.043; // Telus dividend yield (~$0.1875/qtr at $17.52)

function normCDF(x) {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = 0.3989422804014327 * Math.exp(-x * x / 2);
  const p = d * t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x > 0 ? 1 - p : p;
}
function normPDF(x) { return Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI); }

function bs(S, K, T, vol, kind) {
  const d1 = (Math.log(S / K) + (R - Q + 0.5 * vol * vol) * T) / (vol * Math.sqrt(T));
  const d2 = d1 - vol * Math.sqrt(T);
  const dr = Math.exp(-R * T), dq = Math.exp(-Q * T);
  const price = kind === "call"
    ? S * dq * normCDF(d1) - K * dr * normCDF(d2)
    : K * dr * normCDF(-d2) - S * dq * normCDF(-d1);
  const delta = kind === "call" ? dq * normCDF(d1) : dq * (normCDF(d1) - 1);
  const gamma = dq * normPDF(d1) / (S * vol * Math.sqrt(T));
  const t1 = -(S * normPDF(d1) * vol * dq) / (2 * Math.sqrt(T));
  const thetaAnn = kind === "call"
    ? t1 - R * K * dr * normCDF(d2) + Q * S * dq * normCDF(d1)
    : t1 + R * K * dr * normCDF(-d2) - Q * S * dq * normCDF(-d1);
  return { price, delta, gamma, theta: thetaAnn / 365 };
}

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
    // req.setTimeout misses). Fail fast so the Yahoo fallback runs.
    const timer = setTimeout(() => {
      req.destroy();
      done(reject, new Error("fetch timeout after " + timeoutMs + "ms"));
    }, timeoutMs);
  });
}

module.exports = NodeHelper.create({
  start() { this.timer = null; },

  socketNotificationReceived(notif, payload) {
    if (notif === "TTRACKER_CONFIG") {
      this.config = payload;
      console.log("[MMM-TTracker] config received, starting updates");
      this.schedule();
    }
  },

  schedule() {
    this.update();
    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(() => this.update(), (this.config.updateMinutes || 5) * 60 * 1000);
  },

  async update() {
    if (!this.config) { console.log("[MMM-TTracker] no config yet, skipping"); return; }
    try {
      const S = await this.getQuote();
      console.log("[MMM-TTracker] T quote: " + S);
      const now = new Date();
      const legs = this.config.legs.map((leg) => {
        if (leg.closed) {
          // Bought back: realized P&L is the credit kept minus the all-in close cost.
          const price = leg.closeCost / (Math.abs(leg.qty) * 100);
          return Object.assign({}, leg, { closed: true, price, pnl: this.config.netCredit - leg.closeCost, daysLeft: 0 });
        }
        const daysLeft = (new Date(leg.expiry + "T16:00:00") - now) / 86400000;
        if (daysLeft <= 0) {
          // Expired: assume the full net credit was kept; reconcile
          // manually if shares were assigned instead.
          return Object.assign({}, leg, { expired: true, pnl: this.config.netCredit });
        }
        const g = bs(S, leg.K, daysLeft / 365, leg.iv, leg.kind);
        const buyback = Math.abs(leg.qty) * g.price * 100;
        const pnl = this.config.netCredit - buyback; // short-leg P&L vs credit kept
        return Object.assign({}, leg, g, { pnl, buyback, daysLeft: Math.round(daysLeft) });
      });
      const sharePnl = this.config.shareQty * (S - this.config.shareBase);
      const dividends = this.config.dividendsBanked || 0;
      const totalPnl = sharePnl + legs.reduce((s, l) => s + (l.pnl || 0), 0) + dividends;
      // Dec 31 target (Koert, Nov 18, 2026): hold at $14.50 + Q4 dividend $56.25.
      // Projected total P&L at the target price = -$913.39. The old 25%-annualized
      // profit target is retired; the bar is now the shortfall to that figure.
      const targetTotal = this.config.shareQty * (this.config.targetPrice - this.config.shareBase)
        + legs.reduce((s, l) => s + (l.pnl || 0), 0) + dividends + (this.config.q4Dividend || 0);
      this.sendSocketNotification("TTRACKER_DATA", {
        price: S,
        at: new Date().toISOString(),
        legs,
        shareQty: this.config.shareQty,
        shareBase: this.config.shareBase,
        sharePnl,
        netCredit: this.config.netCredit,
        dividendsBanked: dividends,
        totalPnl,
        target: { profit: targetTotal, date: this.config.targetDate, price: this.config.targetPrice }
      });
    } catch (e) {
      this.sendSocketNotification("TTRACKER_ERROR", String(e));
    }
  },

  async getQuote() {
    try { // Stooq: free, ~15 min delayed
      const csv = await fetch("https://stooq.com/q/l/?s=t.to&f=sd2t2ohlcv&h&e=csv");
      const close = parseFloat(csv.trim().split("\n")[1].split(",")[6]);
      if (close > 0) return close;
    } catch (e) { /* fall through to Yahoo */ }
    const j = JSON.parse(await fetch(
      "https://query1.finance.yahoo.com/v8/finance/chart/T.TO?interval=1d&range=1d"));
    return j.chart.result[0].meta.regularMarketPrice;
  }
});
