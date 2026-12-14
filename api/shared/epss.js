// EPSS (Exploit Prediction Scoring System) from FIRST.org: the estimated chance that a CVE is exploited
// in the next 30 days. Free, no key. https://api.first.org/epss/
// Used for the featured KEV entry and every row of the KEV list. It never throws: a failure leaves the
// score null and the KEV card is shown without it.
const CVE_RE = /^CVE-\d{4}-\d{4,}$/;
const EPSS_URL = "https://api.first.org/data/v1/epss?cve=";
const KEEP_MS = 6 * 3600 * 1000; // FIRST publishes scores once a day
const FAIL_MS = 5 * 60 * 1000; // after FIRST fails, don't call it again for 5 minutes
const MAX_PARAM = 2000; // FIRST accepts at most 2000 characters (commas included) in the cve parameter
const MAX_CACHE = 2000;
const cache = new Map(); // cve -> { at, value }
let downUntil = 0;
let inflight = null; // one batch refresh at a time; concurrent requests wait for it

function readScore(row) {
  const score = Number(row.epss);
  const percentile = Number(row.percentile);
  if (!Number.isFinite(score) || score < 0 || score > 1) return null;
  return { score, percentile: Number.isFinite(percentile) && percentile >= 0 && percentile <= 1 ? percentile : null, date: typeof row.date === "string" ? row.date.slice(0, 10) : null };
}

// Turn FIRST's answer into { score, percentile } (both 0 to 1), or null when it has no usable score.
function parse(body, cve) {
  const rows = body && Array.isArray(body.data) ? body.data : [];
  const row = rows.find((r) => r && r.cve === cve);
  return row ? readScore(row) : null;
}

// Split ids into batches whose comma-joined length stays within FIRST's 2000-character limit.
function chunk(ids, max = MAX_PARAM) {
  const out = [];
  let cur = [], len = 0;
  for (const id of ids) {
    const add = (cur.length ? 1 : 0) + id.length;
    if (cur.length && len + add > max) { out.push(cur); cur = []; len = 0; }
    cur.push(id);
    len += add;
  }
  if (cur.length) out.push(cur);
  return out;
}

async function fetchBatch(ids, timeoutMs) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    // limit = batch size: FIRST returns at most 100 rows by default.
    const r = await fetch(EPSS_URL + ids.join(",") + "&limit=" + ids.length, {
      signal: ctrl.signal,
      headers: { "User-Agent": "www.govassured.com-dashboard/1.0", Accept: "application/json" },
    });
    if (!r.ok) throw new Error("EPSS upstream " + r.status);
    const body = await r.json();
    if (!body || !Array.isArray(body.data)) throw new Error("EPSS upstream bad body");
    const want = new Set(ids);
    const found = new Map();
    for (const row of body.data) if (row && want.has(row.cve)) found.set(row.cve, readScore(row));
    return found;
  } finally {
    clearTimeout(t);
  }
}

// Scores for many CVEs: Map cve -> { score, percentile, date } or null. Fresh cached scores are reused;
// only the missing or aged ones are asked for, in as few batch calls as FIRST's limits allow.
async function epssMany(cves, timeoutMs = 3000, now = Date.now()) {
  const ids = [...new Set((cves || []).filter((c) => typeof c === "string" && CVE_RE.test(c)))];
  const out = new Map();
  const need = [];
  for (const id of ids) {
    const hit = cache.get(id);
    if (hit && now - hit.at < KEEP_MS) out.set(id, hit.value);
    else need.push(id);
  }
  if (!need.length) return out;
  const fallback = () => { for (const id of need) { const hit = cache.get(id); out.set(id, hit ? hit.value : null); } return out; };
  if (now < downUntil) return fallback();
  if (inflight) { try { await inflight; } catch (e) {} return epssMany(ids, timeoutMs, now); }
  const run = (async () => {
    const batches = chunk(need);
    const results = await Promise.allSettled(batches.map((b) => fetchBatch(b, timeoutMs)));
    let failed = false;
    results.forEach((res, i) => {
      if (res.status !== "fulfilled") { failed = true; return; }
      for (const id of batches[i]) cache.set(id, { at: now, value: res.value.has(id) ? res.value.get(id) : null });
    });
    if (failed) downUntil = now + FAIL_MS;
    if (cache.size > MAX_CACHE) for (const k of cache.keys()) { if (cache.size <= MAX_CACHE) break; cache.delete(k); }
  })();
  inflight = run;
  try { await run; } finally { inflight = null; }
  for (const id of need) {
    const hit = cache.get(id);
    if (hit && now - hit.at < KEEP_MS) out.set(id, hit.value);
    else out.set(id, hit ? hit.value : null); // stale score if we have one, else null
  }
  return out;
}

async function epssFor(cve, timeoutMs = 3000, now = Date.now()) {
  if (typeof cve !== "string" || !CVE_RE.test(cve)) return null;
  const m = await epssMany([cve], timeoutMs, now);
  return m.has(cve) ? m.get(cve) : null;
}

module.exports = { epssFor, epssMany, parse, chunk, _reset: () => { cache.clear(); downUntil = 0; inflight = null; } };
