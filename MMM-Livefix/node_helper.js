/* MMM-Livefix node_helper
 * Loads the last S10 live fix. By default reads livefix.json from the
 * module folder. If config.dataUrl is set, fetches that URL instead
 * (e.g. a JSON file served over Tailscale from lysmarine).
 */
const NodeHelper = require("node_helper");
const fs = require("fs");
const path = require("path");

module.exports = NodeHelper.create({
  socketNotificationReceived: function (notification, payload) {
    if (notification === "GET_FIX") {
      this.loadFix(payload && payload.dataUrl);
    }
  },

  loadFix: function (dataUrl) {
    if (dataUrl) {
      const lib = dataUrl.startsWith("https") ? require("https") : require("http");
      lib
        .get(dataUrl, (res) => {
          let body = "";
          res.on("data", (c) => (body += c));
          res.on("end", () => {
            try {
              const fix = JSON.parse(body);
              this.sendSocketNotification("FIX_DATA", { fix });
            } catch (e) {
              this.sendSocketNotification("FIX_DATA", { error: "Bad fix JSON from " + dataUrl });
            }
          });
        })
        .on("error", (e) => {
          this.sendSocketNotification("FIX_DATA", { error: "Could not fetch fix: " + e.message });
        });
      return;
    }

    const file = path.join(__dirname, "livefix.json");
    fs.readFile(file, "utf8", (err, data) => {
      if (err) {
        this.sendSocketNotification("FIX_DATA", { error: "No livefix.json yet" });
        return;
      }
      try {
        const fix = JSON.parse(data);
        this.sendSocketNotification("FIX_DATA", { fix });
      } catch (e) {
        this.sendSocketNotification("FIX_DATA", { error: "Bad livefix.json" });
      }
    });
  },
});
