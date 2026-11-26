/* MMM-NextBus.js — MagicMirror module: upcoming Winnipeg Transit departures
 * for one stop, via the official Winnipeg Transit Open Data Web Service
 * (api.winnipegtransit.com — the same real-time feed behind their app/Navigo).
 *
 * Needs a free API key: sign up at https://api.winnipegtransit.com/
 * then put ONLY the key in config.js:
 *
 *   {
 *       module: "MMM-NextBus",
 *       position: "top_right",
 *       header: "Next Bus",
 *       config: { apiKey: "YOUR-KEY-HERE" }
 *   }
 *
 * Everything else lives in the defaults below.
 */
Module.register("MMM-NextBus", {
  defaults: {
    updateMinutes: 2,          // refresh cadence; buses move fast
    apiKey: "",                // REQUIRED — free key from api.winnipegtransit.com
    stopNumbers: [20246, 20248], // Winnipeg Transit stop numbers (old singular stopNumber still works)
    routeFilter: {             // optional per-stop allowlist; stops not listed show all routes
      "20248": ["70", "220", "223"]
    },
    destinations: {            // per origin stop: route -> destination stop for the arrival column
      "20246": { "70": 10562, "D15": 10562 },
      "20248": { "70": 20600, "220": 20600, "223": 20600 }
    },
    maxPerRoute: 2,            // departures requested per route
    maxRows: 6,                // rows shown per stop
    usage: "short"             // short route/variant names
  },

  start() {
    // NOTE: never use this.data — MagicMirror reserves it for module metadata
    // (position, header, identifier…). Use this.info for the payload.
    this.info = null;
    this.error = null;
  },

  // DOM_OBJECTS_CREATED fires after sockets are connected — sending the
  // config from start() risks it being dropped before the helper is ready.
  notificationReceived(notif) {
    if (notif === "DOM_OBJECTS_CREATED") {
      this.sendSocketNotification("NEXTBUS_CONFIG", this.config);
    }
  },

  socketNotificationReceived(notif, payload) {
    if (notif === "NEXTBUS_DATA") {
      if (payload.error) {
        this.error = payload.error;
        this.info = null;
      } else {
        this.info = payload.info;
        this.error = null;
      }
      this.updateDom();
    }
  },

  getDom() {
    const d = document.createElement("div");
    d.className = "nextbus";

    if (this.error === "no-key") {
      d.innerHTML =
        "NextBus: set apiKey<br>" +
        "<span class='nb-hint'>free key at api.winnipegtransit.com</span>";
      return d;
    }
    if (this.error) {
      d.textContent = "NextBus: " + this.error;
      return d;
    }
    if (!this.info) {
      d.textContent = "NextBus: loading…";
      return d;
    }

    const stops = this.info.stops || [];
    const destCfg = this.config.destinations || {};
    let h = "";
    for (const s of stops) {
      const p = s.parsed || {};
      const routeDests = destCfg[String(s.stopNumber)] || {};
      const destList = [...new Set(Object.values(routeDests).filter(Boolean))];
      const showArr = destList.length > 0;
      h += "<div class='nb-stop'>Stop " + esc(s.stopNumber);
      if (s.error) {
        h += " · <span class='nb-err'>" + esc(s.error) + "</span>";
      } else if (p.stopName) {
        h += " · " + esc(p.stopName);
      }
      if (showArr) h += " → " + destList.map(esc).join(", ");
      h += "</div>";

      const rows = p.rows || [];
      if (rows.length) {
        h += "<table class='nb-table'>";
        for (const r of rows) {
          const when = r.mins <= 1 ? "now" : r.mins + " min";
          const live = r.live ? "" : " <span class='nb-sched'>(sched)</span>";
          const bike = r.bikeRack
            ? " <span class='fa fa-bicycle nb-bike' title='Bike rack available'></span>"
            : "";
          let arr = "";
          if (showArr && r.arrives) {
            const at = new Date(r.arrives);
            const hh = String(at.getHours()).padStart(2, "0");
            const mm = String(at.getMinutes()).padStart(2, "0");
            arr = "<span title='Arrives at stop " + esc(r.arrivesAt) + "'>→ " +
                  hh + ":" + mm + "</span>" +
              (r.arrivesLive ? "" : " <span class='nb-sched'>(sched)</span>");
          }
          h += "<tr><td class='nb-route'>" + esc(r.route) + bike + "</td>" +
               "<td class='nb-dest'>" + esc(r.dest) + "</td>" +
               "<td class='nb-mins'>" + when + live + "</td>" +
               (showArr ? "<td class='nb-arr'>" + arr + "</td>" : "") + "</tr>";
        }
        h += "</table>";
      } else if (!s.error) {
        h += "<div class='nb-empty'>No upcoming departures</div>";
      }
    }
    d.innerHTML = h;
    return d;
  },

  getStyles() {
    return ["MMM-NextBus.css"];
  }
});

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}
