/* MMM-TTracker.js — MagicMirror module: Telus covered-call tracker vs profit target */
Module.register("MMM-TTracker", {
  defaults: {
    updateMinutes: 5,
    shareQty: 300,
    shareBase: 11.34,          // 260 @ $11.34 (Oct 8) + 40 @ $11.36 (Oct 13, $0 comm.)
    targetPct: 0.057089,      // blended 25% ann.: $169.63 on $2,948.40 (84d Oct 8→Dec 31) + $24.59 on $454.40 (79d Oct 13→Dec 31) = $194.22
    targetDate: "2026-12-31",
    netCredit: 69.35,         // 2x $0.29 (-$9.45 comm.) + 1x $0.29 (-$8.20 comm.; FHSA $0 promo is stocks only)
    dividendsBanked: 0,       // update manually when a dividend lands
    legs: [
      { label: "Dec'26 $12 Call", kind: "call", K: 12,
        expiry: "2026-12-18", iv: 0.28, qty: -3, fill: 0.29,
        closed: true, closeCost: 400.70 }
        // bought back Nov 16, 2026: $390.00 premium + $10.70 comm. = $400.70 all-in
        // realized leg P&L = 69.35 - 400.70 = -$331.35; shares now unhedged
    ]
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
      this.sendSocketNotification("TTRACKER_CONFIG", this.config);
    }
  },

  socketNotificationReceived(notif, payload) {
    if (notif === "TTRACKER_DATA") { this.quote = payload; this.error = null; this.updateDom(); }
    if (notif === "TTRACKER_ERROR") { this.error = payload; this.updateDom(); }
  },

  getDom() {
    const w = document.createElement("div");
    w.className = "ttracker";
    if (!this.quote) {
      w.innerHTML = this.error ? "T tracker: feed error" : "T tracker: loading…";
      w.className += " dimmed small";
      return w;
    }
    const d = this.quote;
    const at = new Date(d.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const money = (n) => (n >= 0 ? "+" : "") + "$" + n.toFixed(0);
    const cls = (n) => (n >= 0 ? "pos" : "neg");

    let h = `<div class="bright medium">T $${d.price.toFixed(2)}</div>`;
    h += `<div class="dimmed xsmall">as of ${at} &middot; ~15 min delayed</div><table class="small">`;
    h += `<tr><td>${d.shareQty} sh @ $${d.shareBase.toFixed(2)}</td>` +
         `<td class="${cls(d.sharePnl)}">${money(d.sharePnl)}</td></tr>`;
    for (const l of d.legs) {
      if (l.expired) {
        h += `<tr><td>SHORT ${l.label}</td><td colspan="2">expired — reconcile</td></tr>`;
        continue;
      }
      if (l.closed) {
        h += `<tr><td>BOUGHT BACK ${l.label}</td><td>$${l.price.toFixed(2)}</td>` +
             `<td class="${cls(l.pnl)}">${money(l.pnl)}</td></tr>`;
        h += `<tr><td class="dimmed xsmall">closed Nov 16 &middot; $${l.closeCost.toFixed(0)} all-in</td>` +
             `<td colspan="2" class="dimmed xsmall">fill $${l.fill.toFixed(2)}</td></tr>`;
        continue;
      }
      h += `<tr><td>SHORT ${Math.abs(l.qty)}&times; ${l.label}</td><td>$${l.price.toFixed(2)}</td>` +
           `<td class="dimmed">&Delta; ${l.delta.toFixed(2)} &theta; ${l.theta.toFixed(3)}/d</td></tr>`;
      h += `<tr><td class="dimmed xsmall">fill $${l.fill.toFixed(2)} &middot; ${l.daysLeft}d left</td>` +
           `<td colspan="2" class="${cls(l.pnl)}">${money(l.pnl)}</td></tr>`;
    }
    h += `<tr><td>Dividends banked</td><td class="pos">+$${(d.dividendsBanked || 0).toFixed(2)}</td></tr>`;
    h += `</table>`;
    const t = d.target;
    const pct = (d.totalPnl / t.profit) * 100;
    const uw = d.totalPnl < 0; // underwater: bar goes full red
    const bar = uw ? 100 : Math.max(0, Math.min(100, pct));
    const hit = d.totalPnl >= t.profit;
    h += `<div class="${cls(d.totalPnl)}">P&amp;L ${money(d.totalPnl)} / $${t.profit.toFixed(0)} target</div>`;
    h += `<div class="tbar"><div class="tfill${hit ? " hit" : ""}${uw ? " neg" : ""}" style="width:${bar.toFixed(1)}%"></div></div>`;
    h += `<div class="dimmed xsmall">${hit ? "TARGET HIT — " : ""}${pct.toFixed(0)}% of target &middot; by ${t.date}</div>`;
    w.innerHTML = h;
    return w;
  },

  getStyles() { return ["MMM-TTracker.css"]; }
});
