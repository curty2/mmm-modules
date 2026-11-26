/* MMM-Navtex
 * Lake Winnipeg south basin marine forecast in NAVTEX teletype format
 * (Environment Canada Atom feed).
 */
Module.register("MMM-Navtex", {
  defaults: {
    feedUrl: "https://www.weather.gc.ca/rss/marine/08600_e.xml",
    updateInterval: 30 * 60 * 1000, // 30 minutes
    retryDelay: 5000,
    animationSpeed: 1000,
    stationId: "L", // NAVTEX B1 station letter
    serial: "01" // NAVTEX B3B4 serial number
  },

  requiresVersion: "2.1.0",

  start: function () {
    this.navtex = null;
    this.loaded = false;
    this.fetchReport();
    this.scheduleUpdate();
  },

  scheduleUpdate: function () {
    const self = this;
    setInterval(function () {
      self.fetchReport();
    }, this.config.updateInterval);
  },

  fetchReport: function () {
    this.sendSocketNotification("NAVTEX_FETCH", {
      url: this.config.feedUrl,
      stationId: this.config.stationId,
      serial: this.config.serial
    });
  },

  socketNotificationReceived: function (notification, payload) {
    if (notification === "NAVTEX_DATA") {
      this.navtex = payload.navtex;
      this.loaded = true;
      this.updateDom(this.config.animationSpeed);
    }
  },

  getDom: function () {
    const wrapper = document.createElement("div");
    wrapper.className = "navtex";

    if (!this.loaded) {
      wrapper.innerHTML = "Loading marine forecast&hellip;";
      wrapper.className += " dimmed light small";
      return wrapper;
    }

    if (!this.navtex) {
      wrapper.innerHTML = "Marine forecast unavailable";
      wrapper.className += " dimmed light small";
      return wrapper;
    }

    const pre = document.createElement("pre");
    pre.className = "navtex-text";
    pre.textContent = this.navtex;
    wrapper.appendChild(pre);
    return wrapper;
  },

  getStyles: function () {
    return ["MMM-Navtex.css"];
  }
});
