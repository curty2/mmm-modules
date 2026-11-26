/* MMM-ZCOM — ZCOM (BMO Broad Commodity ETF, Cboe CA) quote as one line:
 *   ZCOM: 39.67 / -1.25%  39.51 / 40.17  8,353 / 58,088
 *   price / % change    day low / high   volume / avg volume
 * Data: TradingView scanner API (ticker NEO:ZCOM), refreshed every
 * updateMinutes; Yahoo Finance chart API (ZCOM.NE) as fallback.
 * Average volume is the 90-day daily mean.
 */
Module.register("MMM-ZCOM", {
  defaults: {
    updateMinutes: 5,          // refresh cadence
    tvSymbol: "NEO:ZCOM",      // TradingView ticker for ZCOM (Cboe CA listing)
    symbol: "ZCOM.NE"          // Yahoo Finance symbol (fallback source)
  },

  start() {
    this.info = null;
    this.error = null;
  },

  // DOM_OBJECTS_CREATED fires after sockets are connected — sending the
  // config from start() risks it being dropped before the helper is ready.
  notificationReceived(notif) {
    if (notif === "DOM_OBJECTS_CREATED") {
      this.sendSocketNotification("ZCOM_CONFIG", this.config);
    }
  },

  socketNotificationReceived(notif, payload) {
    if (notif !== "ZCOM_DATA") return;
    if (payload.error) {
      this.error = payload.error;
      this.info = null;
    } else {
      this.info = payload.info;
      this.error = null;
    }
    this.updateDom();
  },

  getDom() {
    const d = document.createElement("div");
    d.className = "zcom";

    if (this.error) {
      d.textContent = "ZCOM: " + this.error;
      return d;
    }
    if (!this.info) {
      d.textContent = "ZCOM: loading…";
      return d;
    }

    const z = this.info;
    const px = (v) => v == null ? "-.--" : (Math.round(v * 100) / 100).toFixed(2);
    const pct = (v) => v == null ? "-.--%" : (v > 0 ? "+" : "") + v.toFixed(2) + "%";
    const int = (v) => v == null ? "-" :
      String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    d.innerHTML =
      "ZCOM: " + px(z.price) + " / " + pct(z.changePct) +
      "<span class='z-sep'></span>" + px(z.low) + " / " + px(z.high) +
      "<span class='z-sep'></span>" + int(z.volume) + " / " + int(z.avgVolume);
    return d;
  },

  getStyles() {
    return ["MMM-ZCOM.css"];
  }
});
