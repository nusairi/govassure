// Post-quantum news from an allowlist of official and vendor feeds.
// The PQC site keeps its curated list as the base and fallback. This function
// returns headline, source, date and link only. Summaries are used for filtering
// and are not sent to the browser.

const { fetchFeedKeep, decode } = require("./_rss");
const safeUrl = require("./_url");

const SOURCES = [
  { source: "NCSC", url: "https://www.ncsc.gov.uk/api/1/services/v1/all-rss-feed.xml", hosts: ["www.ncsc.gov.uk", "ncsc.gov.uk"], vendor: false },
  { source: "NCSC", url: "https://www.ncsc.gov.uk/api/1/services/v1/guidance-rss-feed.xml", hosts: ["www.ncsc.gov.uk", "ncsc.gov.uk"], vendor: false },
  { source: "NIST", url: "https://www.nist.gov/news-events/news/rss.xml", hosts: ["www.nist.gov", "nist.gov"], vendor: false },
  { source: "CISA", url: "https://www.cisa.gov/news.xml", hosts: ["www.cisa.gov", "cisa.gov"], vendor: false },
  { source: "BSI", url: "https://www.bsi.bund.de/SiteGlobals/Functions/RSSFeed/RSSNewsfeed/RSSNewsfeed_Presse_Veranstaltungen.xml", hosts: ["www.bsi.bund.de", "bsi.bund.de"], vendor: false, lang: "de" },
  { source: "ANSSI", url: "https://cyber.gouv.fr/actualites/rss/", hosts: ["cyber.gouv.fr", "www.cyber.gouv.fr"], vendor: false, lang: "fr" },
  { source: "CCCS", url: "https://www.cyber.gc.ca/api/cccs/atom/v1/get?feed=news_events_guidance&lang=en", hosts: ["cyber.gc.ca", "www.cyber.gc.ca"], vendor: false, cccs: true },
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

const MAX_ITEMS = 24;
const MAX_PER_VENDOR = 3;
const MAX_VENDOR_ITEMS = 12;
const MAX_PER_OFFICIAL = 6;
const MAX_AGE_DAYS = 90;
const FEED_TIMEOUT_MS = 4000;
const CCCS_CONTENT_CHARS = 1000;
const KEEP_MS = 6 * 3600 * 1000;
const lastCccs = new Map();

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

function strongMatch(text) {
  return STRONG.some((re) => re.test(text || ""));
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
    u.hostname = u.hostname.toLowerCase().replace(/^www\./, "");
    if (u.pathname.length > 1) u.pathname = u.pathname.replace(/\/+$/, "");
    return u.href;
  } catch {
    return "";
  }
}

function tag(block, name) {
  const m = String(block || "").match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)<\\/${name}>`, "i"));
  return m ? m[1] : "";
}

// Canada only. An empty <summary> is common, and the shared parser then falls
// through to <content> only when the summary tag is missing. Here an empty
// decoded summary is treated as missing, but only the first 1000 characters of
// the page body are searched, and only when the title already looks cryptographic.
function cccsFilterText(title, summary, content) {
  const cleanSummary = plain(summary);
  if (cleanSummary) return cleanSummary;
  if (!/crypt|encrypt|quantum/i.test(title || "")) return "";
  return plain(content).slice(0, CCCS_CONTENT_CHARS);
}

function parseCccs(xml) {
  const items = [];
  for (const block of String(xml || "").match(/<entry[\s\S]*?<\/entry>/gi) || []) {
    const linkM = block.match(/<link[^>]*href="([^"]+)"/i);
    const title = plain(tag(block, "title"));
    items.push({
      title,
      link: linkM ? linkM[1] : plain(tag(block, "id")),
      date: tag(block, "updated") || tag(block, "published") || "",
      summary: cccsFilterText(title, tag(block, "summary"), tag(block, "content")),
    });
  }
  return items;
}

function looksEnglish(title) {
  const text = title || "";
  if (/[äöüßàâçéèêëîïôùûœ]/i.test(text)) return false;
  return /\b(the|and|for|with|from|will|says|guidance|security)\b/i.test(text);
}

function headlineLang(title, sourceLang) {
  if (sourceLang !== "de" && sourceLang !== "fr") return "";
  if (looksEnglish(title)) return "";
  if (sourceLang === "de" && (/[äöüß]/i.test(title) || /\b(der|die|das|und|für|auf|zum|zur|nicht|mit|rät)\b/i.test(title))) return "de";
  if (sourceLang === "fr" && (/[àâçéèêëîïôùûœ]/i.test(title) || /\b(les|des|une|pour|dans|sur|avec|avis|aux)\b/i.test(title))) return "fr";
  return "";
}

function byDate(a, b) {
  return a.date < b.date ? 1 : a.date > b.date ? -1 : a.title.localeCompare(b.title);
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
    kept.push({
      date,
      source: item.source,
      title,
      url,
      vendor: !!item.vendor,
      lang: headlineLang(title, item.lang || ""),
    });
  }
  const official = kept.filter((item) => !item.vendor).sort(byDate);
  const vendor = kept.filter((item) => item.vendor).sort(byDate);
  const perOfficial = new Map();
  const officialKept = [];
  for (const item of official) {
    const n = perOfficial.get(item.source) || 0;
    if (n >= MAX_PER_OFFICIAL) continue;
    perOfficial.set(item.source, n + 1);
    officialKept.push(item);
  }
  const perVendor = new Map();
  const vendorKept = [];
  for (const item of vendor) {
    if (vendorKept.length >= MAX_VENDOR_ITEMS) break;
    const n = perVendor.get(item.source) || 0;
    if (n >= MAX_PER_VENDOR) continue;
    perVendor.set(item.source, n + 1);
    vendorKept.push(item);
  }
  // Official items fill the cap first. Vendor items take only the remaining places,
  // and never more than half the cap.
  return officialKept.concat(vendorKept).slice(0, MAX_ITEMS).map((item) => {
    const out = { date: item.date, source: item.source, title: item.title, url: item.url, official: !item.vendor };
    if (item.lang) out.lang = item.lang;
    return out;
  });
}

async function fetchCccs(src) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), FEED_TIMEOUT_MS);
  try {
    const response = await fetch(src.url, {
      signal: ctrl.signal,
      headers: { "User-Agent": "www.govassured.com-dashboard/1.0", Accept: "application/atom+xml, application/xml, text/xml" },
    });
    if (!response.ok) throw new Error("cccs feed");
    const items = parseCccs(await response.text());
    if (items.length) lastCccs.set(src.url, { at: Date.now(), items });
    return items;
  } catch {
    const prev = lastCccs.get(src.url);
    return prev && Date.now() - prev.at < KEEP_MS ? prev.items : [];
  } finally {
    clearTimeout(timer);
  }
}

async function fetchSource(src, fetchOne = fetchFeedKeep) {
  try {
    const items = src.cccs && fetchOne === fetchFeedKeep
      ? await fetchCccs(src)
      : await fetchOne(src.url, src.source, FEED_TIMEOUT_MS, 4000);
    return (items || []).map((item) => ({ ...item, source: src.source, hosts: src.hosts, vendor: src.vendor, lang: src.lang || "" }));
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
    attribution: "Automatic headlines are unreviewed. NCSC material is reused under the Open Government Licence v3.0. Canadian Centre for Cyber Security items are headline and link only.",
  });
}

module.exports = handler;
module.exports.SOURCES = SOURCES;
module.exports.STRONG = STRONG;
module.exports.MAX_ITEMS = MAX_ITEMS;
module.exports.MAX_PER_VENDOR = MAX_PER_VENDOR;
module.exports.MAX_VENDOR_ITEMS = MAX_VENDOR_ITEMS;
module.exports.MAX_PER_OFFICIAL = MAX_PER_OFFICIAL;
module.exports.MAX_AGE_DAYS = MAX_AGE_DAYS;
module.exports.plain = plain;
module.exports.relevant = relevant;
module.exports.allowedLink = allowedLink;
module.exports.normUrl = normUrl;
module.exports.cccsFilterText = cccsFilterText;
module.exports.parseCccs = parseCccs;
module.exports.headlineLang = headlineLang;
module.exports.selectItems = selectItems;
module.exports.collectPqcNews = collectPqcNews;
