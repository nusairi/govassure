// Information Commissioner's Office (ICO): news and enforcement from the ICO's public site search, as JSON.
//
//   POST https://ico.org.uk/api/search  {"filters":[],"pageNumber":1,"order":"newest","rootPageId":<id>}
//
// 2816 = news and blogs, 17222 = enforcement ("action we've taken"). Contains public sector information from
// the Information Commissioner's Office licensed under the Open Government Licence v3.0.
//
// Only security- and breach-related items are kept: ICO news about cyber incidents, breaches, hacking,
// passwords, phishing and the fines and reprimands that follow, and enforcement entries (reprimands,
// enforcement notices, monetary penalties) that are about security or a breach. Nuisance-call and marketing
// fines, prosecutions (which name individuals), site maintenance notices and Welsh duplicates are dropped.
// The ICO's own date for sorting and display is createdDateTime (enforcement decision dates can be months
// earlier). A failed call falls back to the last good list for up to 6 hours.

const { icoAction } = require("./incidents");

const ICO_ORIGIN = "https://ico.org.uk";
const ENDPOINT = ICO_ORIGIN + "/api/search";
const NEWS_ROOT = 2816;
const ENFORCEMENT_ROOT = 17222;

const NEWS_KEEP = /cyber|hack|ransomware|attack|breach|security|password|phishing|incident|exposed|leak|unauthori[sz]ed access|scam|fraud|\bfin(?:e|ed|es)\b|penalt|reprimand/i;
const SECURITY_KEEP = /cyber|hack|ransomware|attack|breach|security|password|phishing|incident|exposed|leak|unauthori[sz]ed access|encrypt|malware|data loss|lost|stolen|failure to (?:protect|secure)|appropriate (?:technical|organisational)|article 32/i;
const NEWS_DROP = /maintenance|unavailable|scheduled|website (?:is|will be)|out of hours|opening hours|consultation|job|vacanc|apprentice|speech|webinar|podcast/i;
const MARKETING = /nuisance|unsolicited|direct marketing|marketing (?:calls?|messages?|texts?|emails?)|\bPECR\b|\bTPS\b|cold call|spam|telephone preference|regulations? 21|regulation 22|electronic marketing/i;
// Welsh pages repeat the English story; they are recognisable by Welsh words or letters.
const WELSH = /\b(?:ddim|wedi|swyddfa|cerydd\w*|sefydliad\w*|cymreig|gwybodaeth|gyda|mae|dyw|ar ôl|yn|ac)\b/gi;
function looksWelsh(text, url) {
  if (/\/cy\/|-cy\/|\/cymraeg\//i.test(url || "")) return true;
  if (/[ŵŷŴŶ]/.test(text)) return true;
  const hits = new Set((String(text).match(WELSH) || []).map((w) => w.toLowerCase()));
  return hits.size >= 3;
}

function absUrl(u) {
  if (typeof u !== "string" || !u.startsWith("/") || u.startsWith("//")) return "";
  return ICO_ORIGIN + u;
}
function cleanText(s) {
  let t = String(s == null ? "" : s);
  // Drop markup, repeating so a tag hidden inside another (`<scr<script>ipt>`) cannot leave "<script".
  // A single /<[^>]*>/ pass is the incomplete strip CodeQL rejects.
  let prev;
  do {
    prev = t;
    let out = "";
    for (let i = 0; i < t.length; i++) {
      if (t[i] === "<" && /[A-Za-z/!]/.test(t[i + 1] || "")) {
        const end = t.indexOf(">", i + 1);
        if (end !== -1) { i = end; out += " "; continue; }
        continue;
      }
      out += t[i];
    }
    t = out;
  } while (t !== prev);
  return t.replace(/[\u00a0\s]+/g, " ").trim();
}

// results: the search API's `results` array. Returns normalised rows, or [] for anything unexpected.
function parseResults(json, kind) {
  const rows = Array.isArray(json && json.results) ? json.results : [];
  const out = [];
  for (const r of rows) {
    if (!r || typeof r.title !== "string") continue;
    const url = absUrl(r.url);
    const date = Date.parse(r.createdDateTime) ? new Date(r.createdDateTime).toISOString() : "";
    if (!url || !date) continue;
    out.push({
      id: r.id,
      kind,
      title: cleanText(r.title),
      description: cleanText(r.description),
      meta: cleanText(r.filterItemMetaData),
      url,
      date,
    });
  }
  return out;
}

function keepNews(r) {
  const text = r.title + " " + r.description;
  if (looksWelsh(text, r.url)) return false;
  if (NEWS_DROP.test(r.title) && !/breach|cyber|ransomware|hack/i.test(r.title)) return false;
  if (/^(?:speech|podcast)\b/i.test(r.meta.replace(/^\d{1,2} \w+ \d{4},?\s*/, ""))) return false;
  if (MARKETING.test(text)) return false;              // nuisance-call and marketing fines are not cyber news
  return NEWS_KEEP.test(text);
}
function keepEnforcement(r) {
  if (/prosecution/i.test(r.meta)) return false;       // names individuals
  if (!icoAction(r.meta)) return false;                // reprimands, notices and penalties only
  const text = r.title + " " + r.description;
  if (MARKETING.test(text)) return false;
  if (looksWelsh(text, r.url)) return false;
  return SECURITY_KEEP.test(text);
}

// Feed items in the shape the news collector takes ({ title, link, date, source, summary, ico }).
function toItems(news, enforcement) {
  const out = [];
  for (const r of news.filter(keepNews)) {
    out.push({ title: r.title, link: r.url, date: r.date, source: "ICO", summary: r.description, ico: { kind: "news" } });
  }
  for (const r of enforcement.filter(keepEnforcement)) {
    const action = icoAction(r.meta);
    out.push({
      title: "ICO " + action.toLowerCase() + ": " + r.title, link: r.url, date: r.date, source: "ICO",
      summary: r.description, ico: { kind: "enforcement", action, org: r.title },
    });
  }
  return out;
}

async function post(rootPageId, timeoutMs = 5000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(ENDPOINT, {
      method: "POST",
      signal: ctrl.signal,
      headers: { "content-type": "application/json", accept: "application/json", "User-Agent": "www.govassured.com-dashboard/1.0" },
      body: JSON.stringify({ filters: [], pageNumber: 1, order: "newest", rootPageId }),
    });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

const KEEP_MS = 6 * 3600 * 1000;
const last = new Map();
async function fetchKind(root, kind) {
  const json = await post(root);
  const rows = json ? parseResults(json, kind) : [];
  if (rows.length) { last.set(root, { at: Date.now(), rows }); return rows; }
  const prev = last.get(root);
  return prev && Date.now() - prev.at < KEEP_MS ? prev.rows : rows;
}

// Both calls run in parallel; a failure of either leaves that half empty (or its last good list).
async function fetchIco() {
  const [news, enforcement] = await Promise.all([fetchKind(NEWS_ROOT, "news"), fetchKind(ENFORCEMENT_ROOT, "enforcement")]);
  return toItems(news, enforcement);
}

module.exports = { fetchIco, parseResults, keepNews, keepEnforcement, toItems, looksWelsh, ENDPOINT, NEWS_ROOT, ENFORCEMENT_ROOT };
