// Post-quantum news from an allowlist of official and vendor feeds.
// The PQC site keeps its curated list as the base and fallback. This function
// returns headline, source, date and link only. Summaries are used for filtering
// and are not sent to the browser.

const { fetchFeedKeep, parseFeed, decode } = require("./_rss");
const safeUrl = require("./_url");

const SOURCES = [
  { source: "NCSC", url: "https://www.ncsc.gov.uk/api/1/services/v1/all-rss-feed.xml", hosts: ["www.ncsc.gov.uk", "ncsc.gov.uk"], vendor: false },
  { source: "NCSC", url: "https://www.ncsc.gov.uk/api/1/services/v1/guidance-rss-feed.xml", hosts: ["www.ncsc.gov.uk", "ncsc.gov.uk"], vendor: false },
  { source: "NIST", url: "https://www.nist.gov/news-events/news/rss.xml", hosts: ["www.nist.gov", "nist.gov"], vendor: false },
  { source: "CISA", url: "https://www.cisa.gov/news.xml", hosts: ["www.cisa.gov", "cisa.gov"], vendor: false },
  { source: "BSI", url: "https://www.bsi.bund.de/SiteGlobals/Functions/RSSFeed/RSSNewsfeed/RSSNewsfeed_Presse_Veranstaltungen.xml", hosts: ["www.bsi.bund.de", "bsi.bund.de"], vendor: false },
  { source: "ANSSI", url: "https://cyber.gouv.fr/actualites/rss/", hosts: ["cyber.gouv.fr", "www.cyber.gouv.fr"], vendor: false },
  { source: "Cloudflare", url: "https://blog.cloudflare.com/tag/post-quantum/rss/", hosts: ["blog.cloudflare.com"], vendor: true },
  { source: "Google", url: "https://blog.google/technology/safety-security/rss/", hosts: ["blog.google"], vendor: true },
  { source: "Microsoft", url: "https://www.microsoft.com/en-us/security/blog/feed/", hosts: ["www.microsoft.com", "microsoft.com"], vendor: true },
  { source: "AWS", url: "https://aws.amazon.com/blogs/security/feed/", hosts: ["aws.amazon.com"], vendor: true },
  { source: "IETF", url: "https://www.ietf.org/blog/feed/", hosts: ["www.ietf.org", "ietf.org"], vendor: false },
];

const STRONG = [
  /post[\s-]?quantum/i,
  /quantum[\s-]?(?:safe|resistant|readiness|ready)/i,
  /\bPQC\b/,
  /\bML-KEM\b/i,
  /\bML-DSA\b/i,
  /\bSLH-DSA\b/i,
  /\bFN-DSA\b/i,
  /quantensicher/i,
  /post[\s-]?quanten/i,
  /post[\s-]?quantique/i,
];

const MAX_ITEMS = 16;
const MAX_PER_VENDOR = 3;
const MAX_AGE_DAYS = 90;
const FEED_TIMEOUT_MS = 4000;

function decodeNumeric(s) {
  return String(s || "").replace(/&#(x?[0-9a-f]+);/gi, (all, n) => {
    const code = n[0] === "x" || n[0] === "X" ? parseInt(n.slice(1), 16) : parseInt(n, 10);
    if (!Number.isFinite(code) || code < 32 || code > 0x10ffff) return "";
    try { return String.fromCodePoint(code); } catch { return ""; }
  });
}

function plain(s) {
  return decodeNumeric(decode(s)).replace(/[<>]/g, "").replace(/\s+/g, " ").trim();
}

function relevant(title, summary) {
  const text = `${title || ""} ${summary || ""}`;
  if (STRONG.some((re) => re.test(text))) return true;
  return /\bquantum\b/i.test(title || "") && /\b(?:cryptograph|encryption|cipher|TLS|PKI)\w*/i.test(text);
}

function hostOf(url) {
  try { return new URL(url).hostname.toLowerCase(); } catch { return ""; }
}

function allowedLink(url, hosts) {
  const safe = safeUrl(url);
  if (!safe || !safe.startsWith("https://")) return null;
  const host = hostOf(safe);
  return hosts.includes(host) ? safe : null;
}

function isoDate(raw) {
  const t = Date.parse(raw);
  if (!Number.isFinite(t)) return "";
  return new Date(t).toISOString().slice(0, 10);
}

function normUrl(url) {
  try {
    const u = new URL(url);
    u.hash = "";
    u.hostname = u.hostname.toLowerCase();
    if (u.pathname.length > 1) u.pathname = u.pathname.replace(/\/+$/, "");
    return u.href;
  } catch {
    return "";
  }
}

function selectItems(rawItems, now = Date.now()) {
  const cutoff = now - MAX_AGE_DAYS * 86400000;
  const seen = new Set();
  const kept = [];
  for (const item of rawItems) {
    const title = plain(item.title).slice(0, 240);
    const summary = plain(item.summary);
    const url = allowedLink(item.link, item.hosts || []);
    const date = isoDate(item.date);
    if (!title || !url || !date) continue;
    if (Date.parse(date + "T00:00:00Z") < cutoff) continue;
    if (!relevant(title, summary)) continue;
    const key = normUrl(url);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    kept.push({ date, source: item.source, title, url, vendor: !!item.vendor });
  }
  kept.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.title.localeCompare(b.title)));
  const perVendor = new Map();
  const out = [];
  for (const item of kept) {
    if (item.vendor) {
      const n = perVendor.get(item.source) || 0;
      if (n >= MAX_PER_VENDOR) continue;
      perVendor.set(item.source, n + 1);
    }
    out.push({ date: item.date, source: item.source, title: item.title, url: item.url });
    if (out.length >= MAX_ITEMS) break;
  }
  return out;
}

async function fetchSource(src, fetchOne = fetchFeedKeep) {
  try {
    const items = await fetchOne(src.url, src.source, FEED_TIMEOUT_MS, 4000);
    return (items || []).map((item) => ({ ...item, source: src.source, hosts: src.hosts, vendor: src.vendor }));
  } catch {
    return [];
  }
}

async function collectPqcNews(fetchOne = fetchFeedKeep, now = Date.now()) {
  const batches = await Promise.all(SOURCES.map((src) => fetchSource(src, fetchOne)));
  return selectItems(batches.flat(), now);
}

async function handler(req, res) {
  const items = await collectPqcNews();
  res.setHeader("Cache-Control", "public, max-age=900, s-maxage=3600");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.json({
    updated: new Date().toISOString(),
    items,
    attribution: "Automatic headlines are unreviewed. NCSC material is reused under the Open Government Licence v3.0.",
  });
}

module.exports = handler;
module.exports.SOURCES = SOURCES;
module.exports.STRONG = STRONG;
module.exports.MAX_ITEMS = MAX_ITEMS;
module.exports.MAX_PER_VENDOR = MAX_PER_VENDOR;
module.exports.MAX_AGE_DAYS = MAX_AGE_DAYS;
module.exports.plain = plain;
module.exports.relevant = relevant;
module.exports.allowedLink = allowedLink;
module.exports.selectItems = selectItems;
module.exports.collectPqcNews = collectPqcNews;
module.exports.parseFeed = parseFeed;
