// Shared NVD CVE API 2.0 client for /api/cve-stats and /api/cve-lookup.
// Without an API key the NVD allows 5 requests in a rolling 30-second window per address. Every call made by
// this instance goes through one limiter that keeps under that (4 in any 31 seconds, leaving room for other
// instances), and after a refusal (403/429/503) the NVD is left alone for a minute. Calls that cannot get a
// slot in time are skipped rather than queued, so a page view never waits on the NVD for long.
const NVD = "https://services.nvd.nist.gov/rest/json/cves/2.0";
const WINDOW_MS = 31000;
const MAX_IN_WINDOW = 4;
const BACKOFF_MS = 60000;
let stamps = [];
let downUntil = 0;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Wait for a request slot for at most maxWaitMs. Returns false (and takes nothing) when none comes in time.
// leave: slots to keep free for others (the statistics refresh leaves one for CVE lookups).
async function takeSlot(maxWaitMs = 0, now = Date.now, leave = 0) {
  for (;;) {
    const t = now();
    if (t < downUntil) return false;
    stamps = stamps.filter((s) => t - s < WINDOW_MS);
    if (stamps.length < MAX_IN_WINDOW - leave) { stamps.push(t); return true; }
    const wait = stamps[0] + WINDOW_MS - t + 50;
    if (wait > maxWaitMs) return false;
    maxWaitMs -= wait;
    await sleep(wait);
  }
}

function query(params) {
  // noRejected and hasKev are flags with no value in the NVD API.
  return Object.entries(params).map(([k, v]) => (v === true ? k : k + "=" + encodeURIComponent(v))).join("&");
}

// GET one NVD page. Resolves to the parsed body, or null when there was no slot or the NVD failed.
async function nvdGet(params, { timeoutMs = 12000, maxWaitMs = 0, leave = 0 } = {}) {
  if (!(await takeSlot(maxWaitMs, Date.now, leave))) return null;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(NVD + "?" + query(params), { signal: ctrl.signal, headers: { "User-Agent": "www.govassured.com-dashboard/1.0", Accept: "application/json" } });
    if (r.status === 403 || r.status === 429 || r.status === 503) { downUntil = Date.now() + BACKOFF_MS; return null; }
    if (!r.ok) return null;
    const body = await r.json();
    return body && typeof body.totalResults === "number" ? body : null;
  } catch (e) {
    return null;
  } finally {
    clearTimeout(t);
  }
}

const pad = (n) => String(n).padStart(2, "0");
// Month key ("2026-11") and its NVD publish window in UTC.
function monthWindow(key) {
  const [y, m] = key.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { pubStartDate: key + "-01T00:00:00.000Z", pubEndDate: key + "-" + pad(last) + "T23:59:59.999Z" };
}
function monthKey(d) { return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1); }
function lastMonths(n, now = Date.now()) {
  const d = new Date(now), out = [];
  for (let i = n - 1; i >= 0; i--) out.push(monthKey(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1))));
  return out;
}

// The CVSS score shown for a record. Prefer a metric whose source is the NVD (nvd@nist.gov), then a
// Primary metric, then the first one. Version order is v3.1, v4.0, v3.0, v2. "Primary" is not the NVD:
// a CNA can be the primary source, so the scorer comes from source, not type.
const METRICS = [["cvssMetricV31", "3.1"], ["cvssMetricV40", "4.0"], ["cvssMetricV30", "3.0"], ["cvssMetricV2", "2.0"]];
function isNvdSource(m) { return String((m && m.source) || "").toLowerCase() === "nvd@nist.gov"; }
function bestCvss(cve) {
  const m = (cve && cve.metrics) || {};
  for (const [k, ver] of METRICS) {
    const list = Array.isArray(m[k]) ? m[k] : [];
    if (!list.length) continue;
    const pick = list.find(isNvdSource) || list.find((x) => x && x.type === "Primary") || list[0];
    const d = (pick && pick.cvssData) || {};
    const score = Number(d.baseScore);
    const sev = String(d.baseSeverity || (pick && pick.baseSeverity) || "").toLowerCase();
    if (!Number.isFinite(score)) continue;
    return { version: ver, score, severity: /^(critical|high|medium|low|none)$/.test(sev) ? sev : null, vector: typeof d.vectorString === "string" ? d.vectorString.slice(0, 200) : null, by: isNvdSource(pick) ? "NVD" : "CNA" };
  }
  return null;
}
function englishDescription(cve, max = 700) {
  const d = ((cve && cve.descriptions) || []).find((x) => x && x.lang === "en");
  const s = d && typeof d.value === "string" ? d.value.replace(/\s+/g, " ").trim() : "";
  return s.length > max ? s.slice(0, max - 1) + "…" : s;
}
function cweIds(cve) {
  const set = new Set();
  for (const w of (cve && cve.weaknesses) || []) for (const d of w.description || []) if (/^CWE-\d{1,5}$/.test(d.value)) set.add(d.value);
  return [...set].slice(0, 6);
}

module.exports = { nvdGet, takeSlot, monthWindow, monthKey, lastMonths, bestCvss, englishDescription, cweIds, query, _reset: () => { stamps = []; downUntil = 0; } };
