/* MMM-Livefix
 * Shows the last live GPS fix from the S10, via Tailscale.
 * Data comes from livefix.json in the module folder by default,
 * or from config.dataUrl (e.g. a JSON file served over the tailnet).
 */
Module.register("MMM-Livefix", {
  defaults: {
    updateInterval: 5 * 60 * 1000, // re-read every 5 minutes
    dataUrl: "",                    // optional: http(s) URL returning the same JSON
    title: "S10 LIVE FIX",
  },

  start: function () {
    this.fix = null;
    this.error = null;
    this.getFix();
    setInterval(() => this.getFix(), this.config.updateInterval);
  },

  getFix: function () {
    this.sendSocketNotification("GET_FIX", { dataUrl: this.config.dataUrl });
  },

  socketNotificationReceived: function (notification, payload) {
    if (notification === "FIX_DATA") {
      this.fix = payload.fix || null;
      this.error = payload.error || null;
      this.updateDom();
    }
  },

  getDom: function () {
    const wrapper = document.createElement("div");
    wrapper.className = "mmm-livefix";

    const title = document.createElement("div");
    title.className = "livefix-title";
    title.textContent = this.config.title;
    wrapper.appendChild(title);

    if (this.error) {
      const e = document.createElement("div");
      e.className = "livefix-error";
      e.textContent = this.error;
      wrapper.appendChild(e);
      return wrapper;
    }

    if (!this.fix) {
      const w = document.createElement("div");
      w.className = "livefix-wait";
      w.textContent = "Waiting for fix…";
      wrapper.appendChild(w);
      return wrapper;
    }

    const f = this.fix;
    const lat = document.createElement("div");
    lat.className = "livefix-coords";
    lat.textContent = `${Number(f.latitude).toFixed(6)}, ${Number(f.longitude).toFixed(6)}`;
    wrapper.appendChild(lat);

    if (f.address) {
      const a = document.createElement("div");
      a.className = "livefix-address";
      a.textContent = f.address;
      wrapper.appendChild(a);
    }

    const meta = document.createElement("div");
    meta.className = "livefix-meta";
    const bits = [];
    if (f.accuracy_meters != null) bits.push(`±${Math.round(f.accuracy_meters)} m`);
    if (f.timestamp) {
      const d = new Date(f.timestamp);
      bits.push(d.toLocaleString("en-CA", { timeZone: "America/Winnipeg" }));
    }
    meta.textContent = bits.join("  ·  ");
    wrapper.appendChild(meta);

    return wrapper;
  },
});
