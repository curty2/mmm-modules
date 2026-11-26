/* MMM-CostcoGas — Costco warehouse gas price with 7- and 14-day moving
 * averages, as a single line:
 *   now: $1.66  7d: $1.64  14d: $1.63
 * Prices are $/L from costco.ca's warehouse gas-price service, rounded to
 * the nearest cent for display. The helper samples once a day (~noon) into
 * a history file the averages are computed from.
 */
Module.register("MMM-CostcoGas", {
  defaults: {
    warehouseId: 1747,         // Costco warehouse number (1747 = W Winnipeg, 4077 Portage Ave)
    fuel: "regular",           // grade to track: "regular" or "premium"
    sampleHour: 12,            // the day's sample is the reading closest to this local hour
    checkMinutes: 30,          // poll interval for the "now" price
    historyFile: "../../costcogas-history.json", // relative to the module folder; MagicMirror root by default so reinstalls keep the history
    maxHistoryDays: 400        // history entries kept
  },

  start() {
    this.info = null;
    this.error = null;
    this.sendSocketNotification("COSTCOGAS_CONFIG", this.config);
  },

  socketNotificationReceived(notif, payload) {
    if (notif !== "COSTCOGAS_DATA") return;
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
    d.className = "costcogas";

    if (this.error) {
      d.textContent = "Costco gas: " + this.error;
      return d;
    }
    if (!this.info) {
      d.textContent = "Costco gas: loading…";
      return d;
    }

    const money = (v) => v == null ? "$-.--" : "$" + (Math.round(v * 100) / 100).toFixed(2);
    d.innerHTML =
      "COSTCO: " + money(this.info.current) +
      "<span class='cg-sep'></span>7d: " + money(this.info.avg7) +
      "<span class='cg-sep'></span>14d: " + money(this.info.avg14);
    return d;
  },

  getStyles() {
    return ["MMM-CostcoGas.css"];
  }
});
