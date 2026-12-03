/* MMM-SLFCollar.js — MagicMirror module: SLF diagonal-collar watch */
Module.register("MMM-SLFCollar", {
  defaults: {
    updateMinutes: 5,
    shareQty: 120,
    shareCost: 107.18,
    targetProfit: 1063.63,     // year-end gain target, by targetDate
    targetDate: "2026-12-31",
    dividendsBanked: 216,       // Sept $96 banked; add Q4 $120 when it lands (payable Dec 31)
    legs: [
      { label: "Jan'27 $115 Call", kind: "call", K: 115, expiry: "2027-01-15", iv: 0.1754, qty: -1, fill: 2.95 },
      { label: "Dec'26 $96 Put", kind: "put", K: 96, expiry: "2026-12-18", iv: 0.2466, qty: 1, fill: 0.80 },
      { label: "Jan'27 $90 Put", kind: "put", K: 90, expiry: "2027-01-15", iv: 0.2646, qty: 1, fill: 0.57 }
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
      this.sendSocketNotification("SLFCOLLAR_CONFIG", this.config);
    }
  },

  socketNotificationReceived(notif, payload) {
    if (notif === "SLFCOLLAR_DATA") { this.quote = payload; this.error = null; this.updateDom(); }
    if (notif === "SLFCOLLAR_ERROR") { this.error = payload; this.updateDom(); }
  },

  getDom() {
    const w = document.createElement("div");
    w.className = "slfcollar";
    if (!this.quote) {
      w.innerHTML = this.error ? "SLF collar: feed error" : "SLF collar: loading…";
      w.className += " dimmed small";
      return w;
    }
    const d = this.quote;
    const at = new Date(d.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    let h = `<div class="bright medium">SLF $${d.price.toFixed(2)}</div>`;
    h += `<div class="dimmed xsmall">as of ${at}</div><table class="small">`;
    for (const l of d.legs) {
      if (l.expired) { h += `<tr><td>${l.label}</td><td colspan="2">expired</td></tr>`; continue; }
      const side = l.qty < 0 ? "SHORT" : "LONG";
      const pc = l.pnl >= 0 ? "pos" : "neg";
      h += `<tr><td>${side} ${l.label}</td><td>$${l.price.toFixed(2)}</td>` +
           `<td class="dimmed">&Delta; ${l.delta.toFixed(2)} &theta; ${l.theta.toFixed(3)}/d</td></tr>`;
      h += `<tr><td class="dimmed xsmall">fill $${l.fill.toFixed(2)} &middot; ${l.daysLeft}d left</td>` +
           `<td colspan="2" class="${pc}">${l.pnl >= 0 ? "+" : ""}$${l.pnl.toFixed(0)}</td></tr>`;
    }
    if (d.dividendsBanked > 0) {
      h += `<tr><td>Dividends banked</td><td class="pos">+$${d.dividendsBanked.toFixed(2)}</td></tr>`;
    }
    h += `</table>`;
    const total = (d.totalPnl != null) ? d.totalPnl
      : d.sharePnl + d.legs.reduce((s, l) => s + (l.pnl || 0), 0); // fallback if helper is stale
    const tc = total >= 0 ? "pos" : "neg";
    const tProfit = this.config.targetProfit || 0;
    const tDate = this.config.targetDate || "";
    const pct = tProfit ? (total / tProfit) * 100 : 0;
    const uw = total < 0; // underwater: bar goes full red
    const bar = uw ? 100 : Math.max(0, Math.min(100, pct));
    const hit = tProfit ? total >= tProfit : false;
    h += `<div class="${tc}">Position P&amp;L: ${total >= 0 ? "+" : ""}$${total.toFixed(0)}` +
         (tProfit ? ` / $${tProfit.toFixed(0)} target` : "") + `</div>`;
    if (tProfit) {
      h += `<div class="tbar"><div class="tfill${hit ? " hit" : ""}${uw ? " neg" : ""}" style="width:${bar.toFixed(1)}%"></div></div>`;
      h += `<div class="dimmed xsmall">${hit ? "TARGET HIT &mdash; " : ""}${pct.toFixed(0)}% of target &middot; by ${tDate}</div>`;
    }
    h += `<div class="dimmed xsmall">shares ${d.sharePnl >= 0 ? "+" : ""}$${d.sharePnl.toFixed(0)} &middot; model prices, ~15 min delayed</div>`;
    w.innerHTML = h;
    return w;
  },

  getStyles() { return ["MMM-SLFCollar.css"]; }
});
