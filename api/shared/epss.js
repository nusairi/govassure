// EPSS (Exploit Prediction Scoring System) from FIRST.org: the estimated chance that a CVE is exploited
// in the next 30 days. Free, no key. https://www.first.org/epss/api
// Used only for the featured KEV entry, so it is one small call. It never throws: a failure returns null
// and the KEV card is shown without a score.
const CVE_RE = /^CVE-\d{4}-\d{4,}$/;
const EPSS_URL = "https://api.first.org/data/v1/epss?cve=";
const KEEP_MS = 6 * 3600 * 1000; // FIRST publishes scores once a day
const cache = new Map();

// Turn FIRST's answer into { score, percentile } (both 0 to 1), or null when it has no usable score.
function parse(body, cve) {
  const rows = body && Array.isArray(body.data) ? body.data : [];
  const row = rows.find((r) => r && r.cve === cve);
  if (!row) return null;
  const score = Number(row.epss);
  const percentile = Number(row.percentile);
  if (!Number.isFinite(score) || score < 0 || score > 1) return null;
  return { score, percentile: Number.isFinite(percentile) && percentile >= 0 && percentile <= 1 ? percentile : null, date: typeof row.date === "string" ? row.date.slice(0, 10) : null };
}

async function epssFor(cve, timeoutMs = 3000, now = Date.now()) {
  if (!CVE_RE.test(cve || "")) return null;
  const hit = cache.get(cve);
  if (hit && now - hit.at < KEEP_MS) return hit.value;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(EPSS_URL + encodeURIComponent(cve), {
      signal: ctrl.signal,
      headers: { "User-Agent": "www.govassured.com-dashboard/1.0", Accept: "application/json" },
    });
    if (!r.ok) throw new Error("EPSS upstream " + r.status);
    const value = parse(await r.json(), cve);
    cache.set(cve, { at: now, value });
    if (cache.size > 50) cache.delete(cache.keys().next().value);
    return value;
  } catch (e) {
    return hit ? hit.value : null;
  } finally {
    clearTimeout(t);
  }
}

module.exports = { epssFor, parse, _reset: () => cache.clear() };
