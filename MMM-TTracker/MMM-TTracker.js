/* MMM-TTracker.js — MagicMirror module: Telus covered-call tracker vs profit target */
Module.register("MMM-TTracker", {
  defaults: {
    updateMinutes: 5,
    shareQty: 300,
    shareBase: 17.5153,       // 260 @ ~$18.46 Feb–Mar 2026 ($4,800.20) + 40 @ $11.36 Oct 13 ($454.40); total $5,254.60, avg $17.52
    targetPrice: 19,      // Koert's Dec 31 price target (Nov 18, 2026); old 25%-ann. $194.22 target retired with the $11.34 cost basis
    q4Dividend: 56.25,       // 300 x $0.1875, record Dec 11, payable Jan 4, 2027 — counted in the Dec 31 target (entitlement), not yet banked
    targetDate: "2026-12-31",
    anchorPnl: -1219.64,    // total P&L with the call leg in on Nov 18, 2026, when the $14.50 target was set — the progress bar's 0% (see getDom)
    netCredit: 69.35,         // 2x $0.29 (-$9.45 comm.) + 1x $0.29 (-$8.20 comm.; FHSA $0 promo is stocks only)
    dividendsBanked: 266.31,  // actually received: $108.78 Apr 1 + $108.78 Jul 2 + $48.75 Oct 1 (260 sh); Q4 $56.25 lands Jan 4, 2027
    legs: [
      { label: "Dec'26 $12 Call", kind: "call", K: 12,
        expiry: "2026-12-18", iv: 0.3876, qty: -3, fill: 0.29,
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
    const shortfall = t.profit - d.totalPnl; // >0: still to recover by Dec 31
    h += `<div class="${cls(d.totalPnl)}">P&amp;L ${money(d.totalPnl)} / $${t.profit.toFixed(0)} Dec 31 target</div>`;
    // Progress bar: the target is a loss limit (-$913), not a profit, so the
    // bar measures recovery from the anchor — total P&L when the target was
    // set (Nov 18: -$1,219.64) — to the target. 0% at the anchor, 100% at
    // the target. Below the anchor it stays empty and red; at/above the
    // target it fills gold. At $14.50 on Dec 31 it reads ~82% because the
    // $56.25 Q4 dividend is counted in the target but only banked Jan 4.
    const anchor = this.config.anchorPnl;
    const span = t.profit - anchor;
    let frac = span !== 0 ? (d.totalPnl - anchor) / span : 0;
    frac = Math.max(0, Math.min(1, frac));
    const fillCls = d.totalPnl >= t.profit ? "tfill hit" : (d.totalPnl < anchor ? "tfill neg" : "tfill");
    h += `<div class="tbar"><div class="${fillCls}" style="width:${(frac * 100).toFixed(0)}%"></div></div>`;
    h += `<div class="dimmed xsmall">${shortfall > 0 ? "$" + shortfall.toFixed(0) + " to recover by " + t.date + " at $" + t.price.toFixed(2) : "Dec 31 target reached"}</div>`;
    w.innerHTML = h;
    return w;
  },

  getStyles() { return ["MMM-TTracker.css"]; }
});
