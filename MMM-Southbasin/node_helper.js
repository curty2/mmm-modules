/* MMM-Southbasin node_helper
 * Fetches the Environment Canada Lake Winnipeg south basin Atom feed
 * and extracts the marine warning entries.
 */
const NodeHelper = require("node_helper");

module.exports = NodeHelper.create({
  start: function () {
    this.fetching = false;
  },

  socketNotificationReceived: function (notification, payload) {
    if (notification === "SOUTHBASIN_FETCH") {
      this.fetchWarnings(payload.url);
    }
  },

  fetchWarnings: async function (url) {
    if (this.fetching) {
      return;
    }
    this.fetching = true;
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "MagicMirror/MMM-Southbasin" }
      });
      if (!res.ok) {
        throw new Error("HTTP " + res.status);
      }
      const xml = await res.text();
      const warnings = parseWarnings(xml);
      this.sendSocketNotification("SOUTHBASIN_DATA", { warnings: warnings });
    } catch (e) {
      console.error("[MMM-Southbasin] fetch failed: " + e.message);
      this.sendSocketNotification("SOUTHBASIN_DATA", { warnings: null });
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

function parseWarnings(xml) {
  const entries = parseEntries(xml);
  return entries
    .filter(function (e) {
      return e.category === "Marine Warnings and Watches";
    })
    .map(function (e) {
      const title = e.title
        .replace(/,\s*Lake Winnipeg - south basin\s*$/i, "")
        .trim();
      const parts = splitSummary(e.summary);
      const issued = parts.find(function (p) {
        return /^issued/i.test(p);
      }) || "";
      return { title: title, issued: issued };
    });
}
