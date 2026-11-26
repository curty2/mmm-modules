/* MMM-Southbasin
 * Lake Winnipeg south basin marine warnings (Environment Canada Atom feed).
 * Shows warning entries only.
 */
Module.register("MMM-Southbasin", {
  defaults: {
    feedUrl: "https://www.weather.gc.ca/rss/marine/08600_e.xml",
    updateInterval: 30 * 60 * 1000, // 30 minutes
    retryDelay: 5000,
    animationSpeed: 1000,
    maxWarnings: 5
  },

  requiresVersion: "2.1.0",

  start: function () {
    this.warnings = null;
    this.loaded = false;
    this.fetchWarnings();
    this.scheduleUpdate();
  },

  scheduleUpdate: function () {
    const self = this;
    setInterval(function () {
      self.fetchWarnings();
    }, this.config.updateInterval);
  },

  fetchWarnings: function () {
    this.sendSocketNotification("SOUTHBASIN_FETCH", { url: this.config.feedUrl });
  },

  socketNotificationReceived: function (notification, payload) {
    if (notification === "SOUTHBASIN_DATA") {
      this.warnings = payload.warnings;
      this.loaded = true;
      this.updateDom(this.config.animationSpeed);
    }
  },

  getDom: function () {
    const wrapper = document.createElement("div");
    wrapper.className = "southbasin";

    if (!this.loaded) {
      wrapper.innerHTML = "Loading marine warnings&hellip;";
      wrapper.className += " dimmed light small";
      return wrapper;
    }

    if (this.warnings === null) {
      wrapper.innerHTML = "Marine warnings unavailable";
      wrapper.className += " dimmed light small";
      return wrapper;
    }

    if (this.warnings.length === 0) {
      const none = document.createElement("div");
      none.className = "southbasin-none bright";
      none.innerHTML = "NO WARNINGS IN EFFECT";
      wrapper.appendChild(none);
      return wrapper;
    }

    this.warnings.slice(0, this.config.maxWarnings).forEach(function (w) {
      const row = document.createElement("div");
      row.className = "southbasin-warning";

      const title = document.createElement("div");
      title.className = "southbasin-title bright";
      title.innerHTML = w.title;
      row.appendChild(title);

      if (w.issued) {
        const issued = document.createElement("div");
        issued.className = "southbasin-issued dimmed light small";
        issued.innerHTML = w.issued;
        row.appendChild(issued);
      }

      wrapper.appendChild(row);
    });

    return wrapper;
  },

  getStyles: function () {
    return ["MMM-Southbasin.css"];
  }
});
