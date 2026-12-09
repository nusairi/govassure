// NCSC advisories, alerts, threat reports, news, blogs and guidance (+ best-effort Action Fraud alerts).
// Covers the last 90 days. Each source degrades on its own: a feed that fails serves its last good copy.
const { fetchFeedKeep } = require("./_rss");
const safeUrl = require("./_url");

const NCSC = "https://www.ncsc.gov.uk/api/1/services/v1/";
// The NCSC publishes five RSS feeds (https://www.ncsc.gov.uk/information/rss-feeds), each capped at the
// newest 20 items. "news" and "report" reach back months, so they carry every advisory and alert in the
// window. "all" is a mixed feed that only reaches back about nine weeks, so the dedicated blog and
// guidance feeds are read too, to keep those types complete for the full 90 days.
const SOURCES = [
  { url: NCSC + "news-rss-feed.xml", source: "NCSC News" },
  { url: NCSC + "report-rss-feed.xml", source: "NCSC Reports" },
  { url: NCSC + "blog-post-rss-feed.xml", source: "NCSC Blog" },
  { url: NCSC + "guidance-rss-feed.xml", source: "NCSC Guidance" },
  { url: NCSC + "all-rss-feed.xml", source: "NCSC" },
  // Action Fraud sits behind a bot filter and often answers 403 or not at all, so it gets a short timeout:
  // the card must not wait on it (the response is rebuilt on every request).
  { url: "https://www.actionfraud.police.uk/feeds/alerts", source: "Action Fraud", timeout: 2000 },
];

const MAX_AGE_DAYS = 90;
const MAX_ITEMS = 150;

function ts(d) {
  const n = Date.parse(d);
  return isNaN(n) ? 0 : n;
}

// One label per NCSC page type, taken from the URL, so the same page reads the same whichever feed carried it.
function sourceOf(link, fallback) {
  const m = /^https?:\/\/(?:www\.)?ncsc\.gov\.uk\/([a-z-]+)\//i.exec(link || "");
  if (!m) return fallback;
  const kind = { news: "NCSC News", report: "NCSC Report", reports: "NCSC Report", blogs: "NCSC Blog", guidance: "NCSC Guidance", collection: "NCSC Guidance", alert: "NCSC Alert" }[m[1].toLowerCase()];
  return kind || "NCSC";
}

function canonical(link) {
  try {
    const u = new URL(link);
    return (u.hostname.replace(/^www\./, "") + u.pathname.replace(/\/+$/, "")).toLowerCase();
  } catch {
    return String(link || "").toLowerCase();
  }
}

// Newest first, de-duplicated by page, only items inside the window. Items with no usable date are
// dropped (they cannot be placed in a period). A future-dated item is kept (clock skew, embargoed posts).
function collectAdvisories(items, now = Date.now()) {
  const seen = new Set();
  const cutoff = now - MAX_AGE_DAYS * 86400000;
  return (Array.isArray(items) ? items : [])
    .filter((i) => i && i.title && i.link && ts(i.date) >= cutoff)
    .filter((i) => {
      const k = canonical(i.link);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .sort((a, b) => ts(b.date) - ts(a.date))
    .slice(0, MAX_ITEMS)
    .map((i) => ({
      title: i.title,
      url: safeUrl(i.link),
      date: new Date(ts(i.date)).toISOString(),
      summary: i.summary,
      source: sourceOf(i.link, i.source),
    }));
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=1800");
  try {
    const results = await Promise.all(SOURCES.map((s) => fetchFeedKeep(s.url, s.source, s.timeout)));
    const items = collectAdvisories(results.flat());
    if (!items.length) res.setHeader("Cache-Control", "s-maxage=60");
    res.status(200).json({ updated: new Date().toISOString(), items });
  } catch (e) {
    res.setHeader("Cache-Control", "s-maxage=60");
    res.status(200).json({ error: "Advisory feeds temporarily unavailable", items: [] });
  }
};

Object.assign(module.exports, { SOURCES, MAX_AGE_DAYS, MAX_ITEMS, sourceOf, canonical, collectAdvisories });
