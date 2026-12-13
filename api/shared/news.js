// UK cyber-threat news from security-press, official and UK news RSS/Atom feeds.
//
// Replaces the earlier GDELT-backed version: GDELT's free API rate-limits to ~1 request
// / 5s per IP and Vercel runs functions on shared IPs, so it returned HTTP 429 almost
// every time. These RSS feeds don't rate-limit, are reachable server-side, and give
// cleaner UK-relevant signal. Each source degrades independently if briefly unavailable.
//
// Specialist security press and NCSC items are already on-topic, so they are included as
// published. BBC, The Guardian and GOV.UK are general feeds, so only cyber-relevant
// items are kept (plus official GOV.UK notices of a department service incident).

const crypto = require("crypto");
const { fetchFeedKeep, cleanImage } = require("./_rss");
const safeUrl = require("./_url");
const { fetchIco } = require("./ico");
const { enrichImages } = require("./ogimage");
const { verifyWithSummary, extractIncident, groupIncidents } = require("./incidents");

const PRESS = [
  { url: "https://www.infosecurity-magazine.com/rss/news/", source: "Infosecurity Magazine" },
  { url: "https://www.theregister.com/security/headlines.atom", source: "The Register" },
  { url: "https://www.bleepingcomputer.com/feed/", source: "BleepingComputer" },
  { url: "https://feeds.feedburner.com/TheHackersNews", source: "The Hacker News" },
  { url: "https://grahamcluley.com/feed/", source: "Graham Cluley" },
  { url: "https://www.computerweekly.com/rss/IT-security.xml", source: "Computer Weekly" },
  // SC Media's main feed (Atom). The UK edition's own site no longer completes a TLS handshake.
  { url: "https://www.scworld.com/feed/topic/latest", source: "SC Media" },
];

const OFFICIAL = [
  { url: "https://www.ncsc.gov.uk/api/1/services/v1/news-rss-feed.xml", source: "NCSC" },
];

// General UK / government feeds. Items are included only when isCyberNews matches.
const GENERAL = [
  { url: "https://feeds.bbci.co.uk/news/politics/rss.xml", source: "BBC" },
  { url: "https://feeds.bbci.co.uk/news/uk/rss.xml", source: "BBC" },
  { url: "https://feeds.bbci.co.uk/news/technology/rss.xml", source: "BBC" },
  { url: "https://www.theguardian.com/uk-news/rss", source: "The Guardian" },
  { url: "https://www.theguardian.com/uk/technology/rss", source: "The Guardian" },
  { url: "https://www.gov.uk/search/news-and-communications.atom", source: "GOV.UK" },
];

// The newest HEAD_ITEMS are always kept (they feed the ticker and the top of the card). Older stories are
// kept for up to MAX_AGE_DAYS, at most PER_DAY per calendar day so one busy day cannot use up the whole
// list, and MAX_ITEMS in total. The card groups the older ones by week and month.
const MAX_ITEMS = 60;
const HEAD_ITEMS = 12;
const PER_DAY = 5;
const MAX_AGE_DAYS = 14;

// The dedicated /news/ page asks for ?view=all: the same feeds (no extra upstream calls), but a longer
// window and no per-day cap, with a short snippet where the feed gives one. The homepage card is unchanged.
const ALL_VIEW = { limit: 300, maxAgeDays: 30, perDay: 100, head: 0, summary: true, incidents: true };

// Tracking params that news RSS links often append; stripped so the same story dedupes
// and the public URL stays clean.
const TRACKING = /^(at_|utm_|fbclid|gclid|mc_eid|ito|ocid|ns_|CMP|cmp$)/i;

const CYBER = [
  /\bcyber[\s-]?security\b/i,
  /\bcyber[\s-]?attacks?\b/i,
  /\bcyber[\s-]?incidents?\b/i,
  /\bcyber[\s-]?threats?\b/i,
  /\bcyber[\s-]?crime\b/i,
  /\bransomware\b/i,
  /\bmalware\b/i,
  /\bphishing\b/i,
  /\bhackers?\b/i,
  /\bhacked\b/i,
  /\bhacking\b/i,
  /\bdata\s+breach(?:es)?\b/i,
  /\bsecurity\s+breach(?:es)?\b/i,
  /\bdata\s+(?:leak|leaked|stolen|exfiltrated|accessed)\b/i,
  /\b(?:stolen|leaked)\s+(?:data|records|information)\b/i,
  /\bzero[\s-]?days?\b/i,
  /\bvulnerabilit(?:y|ies)\b/i,
  /\bNCSC\b/,
  /\bGCHQ\b/,
  /\bAction\s+Fraud\b/i,
  /\bDDoS\b/i,
  /\bdistributed\s+denial[\s-]+of[\s-]+service\b/i,
];

const ORG = [
  /\bDWP\b/,
  /\bDepartment for Work and Pensions\b/i,
  /\bHMRC\b/,
  /\bNHS\b/,
  /\bHome Office\b/i,
  /\bCabinet Office\b/i,
  /\bMinistry of Defence\b/i,
  /\bMoD\b/,
  /\bDVLA\b/,
  /\bHMPPS\b/,
  /\bMinistry of Justice\b/i,
  /\bDHSC\b/,
  /\bDepartment of Health\b/i,
  /\bFCDO\b/,
  /\bDSIT\b/,
  /\bNational Crime Agency\b/i,
  /\bNCA\b/,
  /\bInformation Commissioner's Office\b/i,
  /\bInformation Commissioner\b/i,
];

const SERVICE_INCIDENT = [
  /\boffline\b/i,
  /\bdisrupt(?:ion|ed|ions)\b/i,
  /\bunavailable\b/i,
  /\boutages?\b/i,
  /\bincidents?\b/i,
  /\bbreach(?:es)?\b/i,
  /\bcompromise[ds]?\b/i,
];

function ts(d) {
  const n = Date.parse(d);
  return isNaN(n) ? 0 : n;
}

function haystack(item) {
  return [item && item.title, item && item.summary].filter(Boolean).join(" ");
}

// General UK/government headlines: keep cyber stories. For official GOV.UK notices,
// also keep a named department when its online services are disrupted, even if the
// short title does not use the word "cyber".
function isCyberNews(item, opts) {
  const text = haystack(item);
  if (!text.trim()) return false;
  if (CYBER.some((r) => r.test(text))) return true;
  if (opts && opts.allowOrgIncidents && ORG.some((r) => r.test(text)) && SERVICE_INCIDENT.some((r) => r.test(text))) {
    return true;
  }
  return false;
}

function canonicalUrl(u) {
  const href = safeUrl(u);
  if (!href) return null;
  try {
    const p = new URL(href);
    for (const k of [...p.searchParams.keys()]) {
      if (TRACKING.test(k)) p.searchParams.delete(k);
    }
    p.hash = "";
    let out = p.href;
    if (out.endsWith("?")) out = out.slice(0, -1);
    return out;
  } catch {
    return href;
  }
}

// Some feeds double-escape punctuation in titles and descriptions (e.g. "&#8217;"), which survives the
// parser's single decode. Turn leftover character references into text (the page escapes it on output).
const NAMED = { hellip: "…", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", ndash: "–", mdash: "—", amp: "&", quot: '"', apos: "'", nbsp: " " };
function plain(s) {
  return String(s == null ? "" : s)
    .replace(/&#(\d{1,6});|&#x([0-9a-f]{1,5});/gi, (m, d, h) => {
      const c = d ? Number(d) : parseInt(h, 16);
      return c >= 32 && c < 0x110000 && c !== 60 && c !== 62 && !(c >= 0xd800 && c <= 0xdfff) ? String.fromCodePoint(c) : "";
    })
    .replace(/&([a-z]+);/gi, (m, n) => (Object.prototype.hasOwnProperty.call(NAMED, n.toLowerCase()) ? NAMED[n.toLowerCase()] : m));
}

// A short stable id for a story (first 10 hex of a SHA-1 of its canonical URL), used for /news/#<id> links.
function newsId(url) {
  return crypto.createHash("sha1").update(String(url || "").replace(/\/$/, "")).digest("hex").slice(0, 10);
}

// A short plain-text snippet from the feed's own description, or "" when it only repeats the headline.
function snippet(item) {
  let t = plain(item.summary).replace(/\s+/g, " ").trim();
  t = t.replace(/\s*The post .{0,200} appeared first on .{0,80}\.?$/i, "").replace(/\s*(?:\[…\]|\[\.\.\.\]|…)\s*$/, "").trim();
  const title = String(item.title || "").trim().toLowerCase();
  if (!t || t.toLowerCase() === title || t.toLowerCase().startsWith(title)) return "";
  if (t.length > 200) t = t.slice(0, 200).replace(/\s+\S*$/, "") + "…";
  return t;
}

// items: already tagged with source and optionally filtered. Returns the payload list.
function collectNews(items, limit = MAX_ITEMS, now = Date.now(), opts = {}) {
  const maxAgeDays = opts.maxAgeDays || MAX_AGE_DAYS;
  const perDayCap = opts.perDay || PER_DAY;
  const seen = new Set();
  const sorted = (Array.isArray(items) ? items : [])
    .filter((i) => i && i.title && i.link)
    .map((i) => {
      const o = { title: plain(i.title), url: canonicalUrl(i.link), date: i.date || "", source: i.source || "News" };
      const img = cleanImage(i.image); // publisher-supplied in its own feed, https only
      if (img) { o.image = img; if (i.imageW) o.imageW = i.imageW; }
      if (opts.summary) { const sn = snippet(i); if (sn) o.summary = sn; }
      if (opts.incidents) {
        // Tracker: an ICO enforcement entry names its organisation as its title; anything else is read from the headline only.
        if (i.ico && i.ico.kind === "enforcement") o.incident = { org: i.ico.org, type: "ico", action: i.ico.action, confidence: 1 };
        else { const inc = verifyWithSummary(extractIncident(o.title), snippet(i)); if (inc) o.incident = { org: inc.org, type: inc.type, confidence: inc.confidence }; }
      }
      return o;
    })
    .filter((i) => {
      if (!i.url) return false;
      const key = i.url.replace(/\/$/, "");
      if (seen.has(key)) return false;
      seen.add(key);
      i.id = newsId(i.url);
      return true;
    })
    .sort((a, b) => ts(b.date) - ts(a.date));
  const head = Math.min(opts.head === undefined ? HEAD_ITEMS : opts.head, limit);
  const perDay = new Map();
  const out = [];
  for (const i of sorted) {
    const t = ts(i.date);
    if (out.length >= head) {
      if (!t || now - t > maxAgeDays * 86400000) continue;
      const day = new Date(t).toISOString().slice(0, 10);
      if ((perDay.get(day) || 0) >= perDayCap) continue;
    }
    if (t) {
      const day = new Date(t).toISOString().slice(0, 10);
      perDay.set(day, (perDay.get(day) || 0) + 1);
    }
    out.push(i);
    if (out.length >= limit) break;
  }
  return out;
}

async function fetchNews(view) {
  const icoItems = fetchIco().catch(() => []);
  const press = PRESS.map((s) => fetchFeedKeep(s.url, s.source).catch(() => []));
  const official = OFFICIAL.map((s) => fetchFeedKeep(s.url, s.source).catch(() => []));
  const general = GENERAL.map((s) => fetchFeedKeep(s.url, s.source).catch(() => []));
  const [pressRows, officialRows, generalRows] = await Promise.all([
    Promise.all(press),
    Promise.all(official),
    Promise.all(general),
  ]);
  const items = [
    ...pressRows.flat(),
    ...officialRows.flat(),
    ...(await icoItems),
    ...generalRows.flat().filter((i) => isCyberNews(i, { allowOrgIncidents: i.source === "GOV.UK" })),
  ];
  if (view !== "all") return collectNews(items);
  const list = collectNews(items, ALL_VIEW.limit, Date.now(), ALL_VIEW);
  // pictures the feeds do not carry: the publisher's own og:image, newest first, cached, with a hard deadline
  await enrichImages(list).catch(() => {});
  return list;
}

module.exports = async (req, res) => {
  // 2 minutes: near-live for breaking UK incidents, still cheap on the existing SWA function.
  res.setHeader("Cache-Control", "s-maxage=120, stale-while-revalidate=600");
  try {
    const all = !!(req && req.query && req.query.view === "all");
    const items = await fetchNews(all ? "all" : "");
    if (!items.length) res.setHeader("Cache-Control", "s-maxage=60");
    const body = { updated: new Date().toISOString(), items };
    if (all) body.incidents = groupIncidents(items);
    res.status(200).json(body);
  } catch (e) {
    res.setHeader("Cache-Control", "s-maxage=60");
    res.status(200).json({ error: "News feed temporarily unavailable", items: [] });
  }
};

Object.assign(module.exports, {
  PRESS,
  OFFICIAL,
  GENERAL,
  MAX_ITEMS,
  HEAD_ITEMS,
  PER_DAY,
  MAX_AGE_DAYS,
  isCyberNews,
  canonicalUrl,
  ALL_VIEW,
  newsId,
  plain,
  snippet,
  collectNews,
  fetchNews,
});
