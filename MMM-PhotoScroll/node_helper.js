/* node_helper for MMM-PhotoScroll — lists image files in the photos folder. */
const NodeHelper = require("node_helper");
const fs = require("fs");
const path = require("path");

module.exports = NodeHelper.create({
  start() {
    this.timer = null;
    this.dir = null;
  },

  socketNotificationReceived(notif, payload) {
    if (notif !== "PHOTOSCROLL_CONFIG") return;
    this.dir = path.resolve(__dirname, payload.photoDir || "photos");
    if (!fs.existsSync(this.dir)) {
      fs.mkdirSync(this.dir, { recursive: true });
    }
    console.log("[MMM-PhotoScroll] watching " + this.dir);
    const send = () => {
      const files = this.listFiles();
      console.log("[MMM-PhotoScroll] " + files.length + " picture(s)");
      this.sendSocketNotification("PHOTOSCROLL_LIST", files);
    };
    send();
    const mins = Math.max(1, payload.updateMinutes || 30);
    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(send, mins * 60 * 1000);
  },

  listFiles() {
    try {
      return fs.readdirSync(this.dir)
        .filter(f => /\.(jpe?g|png|gif|webp|bmp)$/i.test(f))
        .sort((a, b) => a.localeCompare(b));
    } catch (e) {
      console.error("[MMM-PhotoScroll] cannot read " + this.dir + ": " + e.message);
      return [];
    }
  }
});
