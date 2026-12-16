#!/usr/bin/env node
// Builds api/shared/cve-snapshot.json: the slow-changing history behind /cves/ (monthly and yearly CVE counts,
// Microsoft-assigned counts, severity by month, top weakness types and vendors, Patch Tuesday totals and
// the NVD publish dates of KEV entries). The live API (api/shared/cve-stats.js) refreshes the current and
// previous month on top of this file, so the page stays current between snapshot refreshes.
//
// Usage: node scripts/build_cve_snapshot.js [out.json] [--cache <dir>]
// Without an NVD API key the NVD allows 5 requests in a rolling 30 seconds, so calls are spaced 6.5 s apart
// and a full run takes about 20 minutes. Set NVD_API_KEY to go faster (the key is sent as a header and never
// written anywhere). Responses can be cached in --cache <dir> so an interrupted run resumes.
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const NVD = "https://services.nvd.nist.gov/rest/json/cves/2.0";
const MSRC = "https://api.msrc.microsoft.com/cvrf/v3.0";
const UA = "www.govassured.com-dashboard/1.0";
const MS_SOURCE = "secure@microsoft.com";
const KEY = process.env.NVD_API_KEY || "";
const GAP_MS = KEY ? 700 : 6500;

const args = process.argv.slice(2);
const out = args[0] && !args[0].startsWith("--") ? args[0] : path.join(__dirname, "..", "api", "shared", "cve-snapshot.json");
const ci = args.indexOf("--cache");
const cacheDir = ci >= 0 ? args[ci + 1] : null;
if (cacheDir) fs.mkdirSync(cacheDir, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let lastNvd = 0;
async function nvd(params, { cacheable = true } = {}) {
  const qs = new URLSearchParams(params).toString().replace(/noRejected=(&|$)/, "noRejected$1").replace(/hasKev=(&|$)/, "hasKev$1");
  const file = cacheDir && cacheable ? path.join(cacheDir, crypto.createHash("sha1").update(qs).digest("hex") + ".json") : null;
  if (file && fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf8"));
  for (let attempt = 0; attempt < 6; attempt++) {
    const wait = lastNvd + GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastNvd = Date.now();
    try {
      const headers = { "User-Agent": UA, Accept: "application/json" };
      if (KEY) headers.apiKey = KEY;
      const r = await fetch(NVD + "?" + qs, { headers, signal: AbortSignal.timeout(120000) });
      if (r.ok) {
        const body = await r.json();
        if (typeof body.totalResults !== "number") throw new Error("no totalResults");
        if (file) fs.writeFileSync(file, JSON.stringify(body));
        return body;
      }
      console.error("NVD", r.status, qs);
    } catch (e) {
      console.error("NVD error", e.message, qs);
    }
    await sleep(15000 * (attempt + 1));
  }
  throw new Error("NVD failed: " + qs);
}

const pad = (n) => String(n).padStart(2, "0");
const monthKey = (y, m) => y + "-" + pad(m + 1);
function monthWindow(y, m) {
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return { pubStartDate: y + "-" + pad(m + 1) + "-01T00:00:00.000Z", pubEndDate: y + "-" + pad(m + 1) + "-" + pad(last) + "T23:59:59.999Z" };
}
async function count(win, extra = {}) {
  const body = await nvd({ ...win, resultsPerPage: "1", noRejected: "", ...extra });
  return body.totalResults;
}

// Severity of one CVE record: the first CVSS metric found, preferring NVD's own (Primary) score.
const SEV_ORDER = ["cvssMetricV31", "cvssMetricV40", "cvssMetricV30", "cvssMetricV2"];
function severity(cve) {
  const m = cve.metrics || {};
  for (const k of SEV_ORDER) {
    const list = Array.isArray(m[k]) ? m[k] : [];
    if (!list.length) continue;
    const pick = list.find((x) => x.type === "Primary") || list[0];
    const s = (pick.cvssData && pick.cvssData.baseSeverity) || pick.baseSeverity;
    if (s) return String(s).toLowerCase();
  }
  return "none";
}
function cwes(cve) {
  const set = new Set();
  for (const w of cve.weaknesses || []) for (const d of w.description || []) if (/^CWE-\d+$/.test(d.value)) set.add(d.value);
  return [...set];
}
function vendors(cve) {
  const set = new Map();
  for (const a of cve.affected || []) for (const d of a.affectedData || []) {
    const v = String(d.vendor || "").trim();
    if (v && !/^(n\/a|unknown|-)$/i.test(v)) set.set(v.toLowerCase(), v);
  }
  if (!set.size) for (const c of cve.configurations || []) for (const n of c.nodes || []) for (const x of n.cpeMatch || []) {
    const p = String(x.criteria || "").split(":");
    if (p[3] && p[3] !== "*") set.set(p[3].replace(/_/g, " "), p[3].replace(/_/g, " "));
  }
  return [...set.entries()];
}

async function msrc() {
  const r = await fetch(MSRC + "/updates", { headers: { "User-Agent": UA, Accept: "application/json" } });
  const list = (await r.json()).value.filter((u) => /^\d{4}-[A-Z][a-z]{2}$/.test(u.ID)).sort((a, b) => (a.InitialReleaseDate < b.InitialReleaseDate ? -1 : 1)).slice(-12);
  const rows = [];
  for (const u of list) {
    const doc = await (await fetch(MSRC + "/cvrf/" + u.ID, { headers: { "User-Agent": UA, Accept: "application/json" } })).json();
    let total = 0, microsoft = 0, exploited = 0, disclosed = 0, critical = 0;
    for (const v of doc.Vulnerability || []) {
      total++;
      const cna = (v.Notes || []).find((n) => n.Type === 8);
      if (!cna || cna.Value !== "Microsoft") continue;
      microsoft++;
      const t = v.Threats || [];
      const ex = t.filter((x) => x.Type === 1).map((x) => (x.Description && x.Description.Value) || "").join(";");
      if (/Exploited:Yes/.test(ex)) exploited++;
      if (/Publicly Disclosed:Yes/.test(ex)) disclosed++;
      if (t.some((x) => x.Type === 3 && x.Description && x.Description.Value === "Critical")) critical++;
    }
    rows.push({ id: u.ID, title: u.DocumentTitle, date: u.InitialReleaseDate.slice(0, 10), total, microsoft, exploited, disclosed, critical });
    console.error("MSRC", u.ID, total, microsoft, exploited);
  }
  return rows;
}

(async () => {
  const now = new Date();
  const Y = now.getUTCFullYear(), M = now.getUTCMonth();
  const months = [];
  for (let i = 23; i >= 0; i--) { const d = new Date(Date.UTC(Y, M - i, 1)); months.push({ y: d.getUTCFullYear(), m: d.getUTCMonth() }); }

  const snap = { generated: now.toISOString(), method: { microsoft: "NVD sourceIdentifier=" + MS_SOURCE, severity: "first CVSS score per record (v3.1, v4.0, v3.0, v2), NVD primary preferred" } };

  snap.msrc = await msrc();

  snap.months = [];
  for (const { y, m } of months) {
    const win = monthWindow(y, m);
    const total = await count(win);
    const ms = await count(win, { sourceIdentifier: MS_SOURCE });
    snap.months.push({ m: monthKey(y, m), total, ms, partial: y === Y && m === M });
    console.error("month", monthKey(y, m), total, ms);
  }

  snap.years = [];
  for (let y = Y - 9; y <= Y; y++) {
    const inMonths = snap.months.filter((x) => x.m.startsWith(y + "-"));
    if (inMonths.length === 12 || y === Y) {
      snap.years.push({ y, total: inMonths.reduce((n, x) => n + x.total, 0), ms: inMonths.reduce((n, x) => n + x.ms, 0), partial: y === Y });
      continue;
    }
    let total = 0, ms = 0;
    for (let q = 0; q < 4; q++) {
      const s = monthWindow(y, q * 3), e = monthWindow(y, q * 3 + 2);
      const win = { pubStartDate: s.pubStartDate, pubEndDate: e.pubEndDate };
      total += await count(win);
      ms += await count(win, { sourceIdentifier: MS_SOURCE });
    }
    snap.years.push({ y, total, ms, partial: false });
    console.error("year", y, total, ms);
  }

  // Full records for the last 6 months: severity per month, and weakness types and vendors for the last 90 days.
  const since90 = new Date(now.getTime() - 90 * 86400000).toISOString();
  const cweCount = new Map(), vendorCount = new Map(), vendorName = new Map();
  let recent90 = 0;
  snap.severity = [];
  for (const { y, m } of months.slice(-6)) {
    const win = monthWindow(y, m);
    const row = { m: monthKey(y, m), critical: 0, high: 0, medium: 0, low: 0, none: 0, total: 0, partial: y === Y && m === M };
    for (let start = 0; ; start += 2000) {
      const body = await nvd({ ...win, noRejected: "", resultsPerPage: "2000", startIndex: String(start) }, { cacheable: !row.partial });
      for (const { cve } of body.vulnerabilities || []) {
        row.total++;
        row[severity(cve)] = (row[severity(cve)] || 0) + 1;
        if (cve.published >= since90.slice(0, 23)) {
          recent90++;
          for (const c of cwes(cve)) cweCount.set(c, (cweCount.get(c) || 0) + 1);
          for (const [k, v] of vendors(cve)) { vendorCount.set(k, (vendorCount.get(k) || 0) + 1); if (!vendorName.has(k)) vendorName.set(k, v); }
        }
      }
      if (start + 2000 >= body.totalResults) break;
    }
    snap.severity.push(row);
    console.error("severity", row);
  }
  const top = (map, n) => [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
  snap.recent90 = { from: since90.slice(0, 10), total: recent90, cwe: top(cweCount, 12).map(([id, n]) => ({ id, n })), vendors: top(vendorCount, 12).map(([k, n]) => ({ name: vendorName.get(k), n })) };

  // NVD publish date for every KEV entry (hasKev), for the "publish to KEV" timing.
  snap.kevPublished = {};
  for (let start = 0; ; start += 2000) {
    const body = await nvd({ hasKev: "", resultsPerPage: "2000", startIndex: String(start) }, { cacheable: false });
    for (const { cve } of body.vulnerabilities || []) snap.kevPublished[cve.id] = String(cve.published || "").slice(0, 10);
    if (start + 2000 >= body.totalResults) break;
  }
  console.error("kevPublished", Object.keys(snap.kevPublished).length);

  fs.writeFileSync(out, JSON.stringify(snap) + "\n");
  console.error("wrote", out);
})().catch((e) => { console.error(e); process.exit(1); });
