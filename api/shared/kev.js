// CISA Known Exploited Vulnerabilities (KEV) — newest entries + "latest exploited vuln".
const safeUrl = require("./_url");
const { epssMany } = require("./epss");
const CVE_RE = /^CVE-\d{4}-\d{4,}$/;
const KEV_URL = "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json";
const DAY = 86400000;
const MAX_AGE_DAYS = 90;

// The catalogue is one ~2 MB JSON file on CISA's CDN. Each fetch is conditional (If-None-Match), so an
// unchanged catalogue costs a small 304 rather than a fresh download. If CISA fails or answers badly, the
// last good copy this instance saw is served for up to 6 hours, so the card does not go blank and two
// instances do not disagree because one of them hit a failure.
const KEEP_MS = 6 * 3600 * 1000;
let lastGood = null;
async function fetchCatalogue(timeoutMs = 6000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const headers = { "User-Agent": "www.govassured.com-dashboard/1.0", Accept: "application/json" };
    if (lastGood && lastGood.etag) headers["If-None-Match"] = lastGood.etag;
    const r = await fetch(KEV_URL, { signal: ctrl.signal, headers });
    if (r.status === 304 && lastGood) { lastGood.at = Date.now(); return { data: lastGood.data, stale: false }; }
    if (!r.ok) throw new Error("KEV upstream " + r.status);
    const data = await r.json();
    if (!Array.isArray(data.vulnerabilities) || !data.vulnerabilities.length) throw new Error("KEV upstream empty");
    lastGood = { at: Date.now(), etag: r.headers && r.headers.get ? r.headers.get("etag") : null, data };
    return { data, stale: false };
  } catch (e) {
    if (lastGood && Date.now() - lastGood.at < KEEP_MS) return { data: lastGood.data, stale: true };
    throw e;
  } finally {
    clearTimeout(t);
  }
}

// Entries CISA added in the last 90 days, newest first, not counting the featured one (shown above the card).
function recentItems(vulns, featuredId, now = Date.now()) {
  // Compare calendar days, so an entry added on the day 90 days ago is kept whatever the time of day.
  const cutoff = new Date(now - MAX_AGE_DAYS * DAY).toISOString().slice(0, 10);
  return vulns
    .filter((v) => v.cveID !== featuredId && /^\d{4}-\d{2}-\d{2}$/.test(v.dateAdded || "") && v.dateAdded >= cutoff)
    .slice(0, 400);
}

module.exports = async (req, res) => {
  // Rebuilt on every request (the adapter does not cache "kev" per instance); CISA answers 304 when unchanged.
  res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=1800");
  try {
    const { data } = await fetchCatalogue();

    const vulns = (data.vulnerabilities || [])
      .map((v) => ({
        cveID: v.cveID,
        vendor: v.vendorProject,
        product: v.product,
        name: v.vulnerabilityName,
        dateAdded: v.dateAdded,
        dueDate: v.dueDate,
        action: v.requiredAction,
        description: (v.shortDescription || "").slice(0, 240),
        ransomware: v.knownRansomwareCampaignUse === "Known",
        url: CVE_RE.test(v.cveID || "") ? safeUrl("https://nvd.nist.gov/vuln/detail/" + v.cveID) : null,
      }))
      .sort((a, b) => (a.dateAdded < b.dateAdded ? 1 : -1));

    // Latest exploited vulnerability: take CISA's most recent publication (the entries
    // sharing the newest dateAdded) and prefer a ransomware-linked one; otherwise the
    // single newest. This updates whenever CISA adds new KEV entries.
    const newest = vulns[0] || null;
    const latestBatch = newest ? vulns.filter((v) => v.dateAdded === newest.dateAdded) : [];
    const picked = latestBatch.find((v) => v.ransomware) || newest;
    const pickedId = picked ? picked.cveID : null;
    // Exclude the featured CVE from the list so it isn't shown twice.
    const recent = recentItems(vulns, pickedId);

    // Add the FIRST.org EPSS score to the featured entry and every listed entry. One batch lookup (split only
    // when the list outgrows FIRST's limits), cached for 6 hours; epss is null when FIRST is unavailable.
    const scores = await epssMany([pickedId, ...recent.map((v) => v.cveID)].filter(Boolean));
    const withEpss = (v) => ({ ...v, epss: scores.get(v.cveID) || null });
    const featured = picked ? withEpss(picked) : null;
    const items = recent.map(withEpss);

    // Last-30-days trend from CISA dateAdded (UTC days, oldest first).
    const today = Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate());
    const trend = [];
    for (let i = 29; i >= 0; i--) trend.push({ date: new Date(today - i * DAY).toISOString().slice(0, 10), count: 0 });
    const idx = Object.fromEntries(trend.map((d, i) => [d.date, i]));
    for (const v of vulns) { const k = (v.dateAdded || "").slice(0, 10); if (k in idx) trend[idx[k]].count++; }
    const added30 = trend.reduce((n, d) => n + d.count, 0);

    res.status(200).json({
      updated: data.dateReleased || new Date().toISOString(),
      added30,
      trend,
      total: data.count || vulns.length,
      featured,
      items,
    });
  } catch (e) {
    res.status(200).json({ error: "KEV feed temporarily unavailable", items: [], featured: null });
  }
};

Object.assign(module.exports, { MAX_AGE_DAYS, recentItems, fetchCatalogue, _reset: () => { lastGood = null; } });
