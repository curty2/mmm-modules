/* MMM-Navtex node_helper
 * Fetches the Environment Canada Lake Winnipeg south basin Atom feed
 * and renders the full report as a NAVTEX-style teletype message,
 * converting the EC prose into NAVTEX shorthand (Beaufort, abbreviations).
 *
 * Note: NAVTEX is a coastal service on 518 kHz and is NOT broadcast for
 * Lake Winnipeg. This module re-renders the EC text in NAVTEX format;
 * it is not a live NAVTEX reception.
 */
const NodeHelper = require("node_helper");

module.exports = NodeHelper.create({
  start: function () {
    this.fetching = false;
  },

  socketNotificationReceived: function (notification, payload) {
    if (notification === "NAVTEX_FETCH") {
      this.fetchReport(payload.url, payload.stationId, payload.serial);
    }
  },

  fetchReport: async function (url, stationId, serial) {
    if (this.fetching) {
      return;
    }
    this.fetching = true;
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "MagicMirror/MMM-Navtex" }
      });
      if (!res.ok) {
        throw new Error("HTTP " + res.status);
      }
      const xml = await res.text();
      const report = parseReport(xml);
      const navtex = buildNavtex(report, stationId, serial);
      this.sendSocketNotification("NAVTEX_DATA", { navtex: navtex });
    } catch (e) {
      console.error("[MMM-Navtex] fetch failed: " + e.message);
      this.sendSocketNotification("NAVTEX_DATA", { navtex: null });
    } finally {
      this.fetching = false;
    }
  }
});

/* ---- Atom parsing helpers ---- */

function decodeEntities(str) {
  if (!str) {
    return "";
  }
  return str
    .replace(/&#(\d+);/g, function (m, n) {
      return String.fromCharCode(parseInt(n, 10));
    })
    .replace(/&#x([0-9a-fA-F]+);/g, function (m, h) {
      return String.fromCharCode(parseInt(h, 16));
    })
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function extractTag(block, tag) {
  const re = new RegExp("<" + tag + "(?:\\s[^>]*)?>([\\s\\S]*?)<\\/" + tag + ">", "i");
  const m = block.match(re);
  return m ? m[1].trim() : "";
}

function extractAttr(block, tag, attr) {
  const re = new RegExp("<" + tag + "\\s[^>]*" + attr + '="([^"]*)"', "i");
  const m = block.match(re);
  return m ? m[1] : "";
}

function parseEntries(xml) {
  const entries = [];
  const entryRe = /<entry>([\s\S]*?)<\/entry>/gi;
  let m;
  while ((m = entryRe.exec(xml)) !== null) {
    const block = m[1];
    entries.push({
      title: decodeEntities(extractTag(block, "title")),
      category: extractAttr(block, "category", "term"),
      summary: decodeEntities(extractTag(block, "summary")),
      updated: extractTag(block, "updated")
    });
  }
  return entries;
}

function cleanText(s) {
  return (s || "").replace(/\s+/g, " ").trim();
}

function splitSummary(summary) {
  return summary.split(/<br\s*\/?>/i).map(cleanText).filter(Boolean);
}

function parseReport(xml) {
  const entries = parseEntries(xml);
  const warnings = entries
    .filter(function (e) {
      return e.category === "Marine Warnings and Watches";
    })
    .map(function (e) {
      return e.title
        .replace(/,\s*Lake Winnipeg - south basin\s*$/i, "")
        .trim();
    });

  const forecastEntry = entries.find(function (e) {
    return e.category === "Marine Forecasts" && /^forecast for/i.test(e.title);
  });
  const extendedEntry = entries.find(function (e) {
    return e.category === "Marine Forecasts" && /^extended forecast/i.test(e.title);
  });

  let forecast = "";
  let forecastUpdated = "";
  if (forecastEntry) {
    const parts = splitSummary(forecastEntry.summary);
    forecast = parts
      .filter(function (p) {
        return !/^issued/i.test(p);
      })
      .join(" ");
    forecastUpdated = forecastEntry.updated;
  }

  let extended = [];
  if (extendedEntry) {
    const parts = splitSummary(extendedEntry.summary);
    extended = parts.filter(function (p) {
      return !/^issued/i.test(p);
    });
  }

  return {
    warnings: warnings,
    forecast: forecast,
    forecastUpdated: forecastUpdated,
    extended: extended
  };
}

/* ---- NAVTEX shorthand converter ---- */

const DIRS = {
  north: "N", northeast: "NE", east: "E", southeast: "SE",
  south: "S", southwest: "SW", west: "W", northwest: "NW",
  "north-northeast": "NNE", "east-northeast": "ENE",
  "east-southeast": "ESE", "south-southeast": "SSE",
  "south-southwest": "SSW", "west-southwest": "WSW",
  "west-northwest": "WNW", "north-northwest": "NNW"
};

function knotsToBeaufort(k) {
  k = parseInt(k, 10);
  if (k < 1) return 0;
  if (k <= 3) return 1;
  if (k <= 6) return 2;
  if (k <= 10) return 3;
  if (k <= 16) return 4;
  if (k <= 21) return 5;
  if (k <= 27) return 6;
  if (k <= 33) return 7;
  if (k <= 40) return 8;
  if (k <= 47) return 9;
  if (k <= 55) return 10;
  if (k <= 63) return 11;
  return 12;
}

function convertWindSpeeds(text) {
  const dirNames = Object.keys(DIRS).sort(function (a, b) {
    return b.length - a.length;
  }).join("|");
  const re = new RegExp("\\b(" + dirNames + ")\\s+(\\d+)(?:\\s+knots)?\\b", "gi");
  let out = text.replace(re, function (m, dir, num) {
    return DIRS[dir.toLowerCase()] + " " + knotsToBeaufort(num);
  });
  out = out.replace(/\bvariable\s+(\d+)(?:\s+knots)?\b/gi, function (m, num) {
    return "VRB " + knotsToBeaufort(num);
  });
  return out;
}

// Longest phrases first so "late this evening" wins over "this evening"/"evening".
const REPLACEMENTS = [
  [/late this evening/gi, "LATE EVE"],
  [/early in the morning/gi, "EARLY AM"],
  [/this evening/gi, "THIS EVE"],
  [/this afternoon/gi, "THIS PM"],
  [/this morning/gi, "THIS AM"],
  [/late in the day/gi, "LATE DAY"],
  [/diminishing to/gi, "DECR TO"],
  [/increasing to/gi, "INCR TO"],
  [/backing to/gi, "BACK TO"],
  [/veering to/gi, "VEER TO"],
  [/becoming/gi, "BECMG"],
  [/occasionally/gi, "OCNL"],
  [/locally/gi, "LOC"],
  [/freezing spray/gi, "FRZG SPRAY"],
  [/freezing rain/gi, "FRZG RAIN"],
  [/visibility/gi, "VIS"],
  [/temperatures/gi, "TEMP"],
  [/temperature/gi, "TEMP"],
  [/afternoon/gi, "PM"],
  [/morning/gi, "AM"],
  [/evening/gi, "EVE"],
  [/monday/gi, "MON"],
  [/tuesday/gi, "TUE"],
  [/wednesday/gi, "WED"],
  [/thursday/gi, "THU"],
  [/friday/gi, "FRI"],
  [/saturday/gi, "SAT"],
  [/sunday/gi, "SUN"],
  [/\bminus\s+(\d+)/gi, "-$1"],
  [/\bwind\s+/gi, ""],
  [/\s+knots\b/gi, ""]
];

function toNavtex(text) {
  let out = convertWindSpeeds(text);
  REPLACEMENTS.forEach(function (pair) {
    out = out.replace(pair[0], pair[1]);
  });
  out = out.toUpperCase().replace(/\s+/g, " ").trim();
  return out;
}

function convertWarning(title) {
  let w = title.replace(/\s+in effect\s*$/i, "");
  w = w.replace(/freezing spray/gi, "FRZG SPRAY");
  return w.toUpperCase().trim();
}

function navtexDateTime(iso) {
  const d = new Date(iso);
  if (isNaN(d.getTime())) {
    return "";
  }
  const day = String(d.getUTCDate()).padStart(2, "0");
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  const mon = months[d.getUTCMonth()];
  const yy = String(d.getUTCFullYear()).slice(2);
  return day + hh + mm + " UTC " + mon + " " + yy;
}

function wrapText(text, width) {
  const words = text.split(" ");
  const lines = [];
  let line = "";
  words.forEach(function (w) {
    const next = line ? line + " " + w : w;
    if (next.length > width) {
      lines.push(line);
      line = w;
    } else {
      line = next;
    }
  });
  if (line) {
    lines.push(line);
  }
  return lines.join("\n");
}

function buildNavtex(report, stationId, serial) {
  const lines = [];
  lines.push("ZCZC " + stationId + "E" + serial);
  const dtg = navtexDateTime(report.forecastUpdated);
  if (dtg) {
    lines.push(dtg);
  }
  lines.push("LAKE WINNIPEG - SOUTH BASIN");
  lines.push("MARINE WEATHER FORECAST");
  lines.push("");
  if (report.warnings.length > 0) {
    lines.push("1. WARNINGS:");
    report.warnings.forEach(function (w) {
      lines.push(convertWarning(w));
    });
    lines.push("");
  }
  if (report.forecast) {
    lines.push("2. FORECAST:");
    const sentences = report.forecast
      .split(/(?<=[.!?])\s+/)
      .map(function (s) {
        return s.replace(/[.!?]\s*$/, "").trim();
      })
      .filter(Boolean);
    sentences.forEach(function (s) {
      lines.push(wrapText(toNavtex(s), 68));
    });
    lines.push("");
  }
  if (report.extended.length > 0) {
    lines.push("3. EXTENDED FORECAST:");
    report.extended.forEach(function (day) {
      lines.push(wrapText(toNavtex(day.replace(/[.!?]\s*$/, "")), 68));
    });
    lines.push("");
  }
  lines.push("NNNN");
  return lines.join("\n");
}
