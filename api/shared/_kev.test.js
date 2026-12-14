// Unit tests for the CISA KEV feed. Run: node api/shared/_kev.test.js
const kev = require("./kev.js");
const { MAX_AGE_DAYS, recentItems } = kev;

let failed = 0;
function ok(name, cond) { if (!cond) { failed++; console.error("FAIL", name); } else console.log("PASS", name); }

const NOW = Date.parse("2026-12-09T12:00:00Z");
const d = (n) => new Date(NOW - n * 86400000).toISOString().slice(0, 10);
ok("window is 90 days", MAX_AGE_DAYS === 90);

const vulns = [
  { cveID: "CVE-2026-1", dateAdded: d(0) },
  { cveID: "CVE-2026-2", dateAdded: d(30) },
  { cveID: "CVE-2026-3", dateAdded: d(89) },
  { cveID: "CVE-2026-4", dateAdded: d(90) },
  { cveID: "CVE-2026-5", dateAdded: d(120) },
  { cveID: "CVE-2026-6", dateAdded: "bad" },
];
const r = recentItems(vulns, "CVE-2026-1", NOW);
ok("keeps everything within 90 days, including the edge day, and drops older or undated entries",
  r.map((v) => v.cveID).join() === "CVE-2026-2,CVE-2026-3,CVE-2026-4");
ok("the featured entry is left out of the list (it is shown above the card)", !recentItems(vulns, "CVE-2026-1", NOW).some((v) => v.cveID === "CVE-2026-1"));
const big = Array.from({ length: 300 }, (_, i) => ({ cveID: "CVE-2026-" + i, dateAdded: d(i % 80) }));
ok("no 12-item cap: 300 recent entries are all kept", recentItems(big, "none", NOW).length === 300);

// Handler: conditional fetch (304 reuses the stored copy) and last-good fallback when CISA fails.
const realFetch = global.fetch;
const cat = (ids) => ({ dateReleased: "x", count: ids.length, vulnerabilities: ids.map((id, i) => ({ cveID: id, vendorProject: "V", product: "P", dateAdded: new Date(Date.now() - i * 86400000).toISOString().slice(0, 10) })) });
let mode = "ok", seenHeaders = [], epssMode = "ok";
const epssUrls = [];
global.fetch = async (url, opt) => {
  let firstHost = false;
  try { firstHost = new URL(String(url)).hostname === "api.first.org"; } catch { firstHost = false; }
  if (firstHost) {
    epssUrls.push(String(url));
    if (epssMode === "fail") throw new Error("first down");
    const list = new URL(String(url)).searchParams.get("cve").split(",");
    return { status: 200, ok: true, headers: { get: () => null }, json: async () => ({ data: list.map((c) => ({ cve: c, epss: "0.25", percentile: "0.8", date: "2026-12-13" })) }) };
  }
  seenHeaders.push(opt.headers);
  if (mode === "fail") throw new Error("down");
  if (mode === "304") return { status: 304, ok: false, headers: { get: () => '"e1"' } };
  return { status: 200, ok: true, headers: { get: () => '"e1"' }, json: async () => cat(["CVE-2026-1001", "CVE-2026-1002", "CVE-2026-1003"]) };
};
const call = async () => {
  let body, headers = {};
  await kev({}, { setHeader: (k, v) => { headers[k] = v; }, status: () => ({ json: (o) => { body = o; } }) });
  return body;
};
(async () => {
  kev._reset();
  const a = await call();
  mode = "304";
  const b = await call();
  ok("first load is unconditional, the next sends If-None-Match", !seenHeaders[0]["If-None-Match"] && seenHeaders[1]["If-None-Match"] === '"e1"');
  ok("a 304 reuses the stored catalogue", a.items.length === 2 && b.items.length === 2 && b.featured.cveID === a.featured.cveID);
  mode = "fail";
  const c = await call();
  ok("a failed fetch serves the last good copy instead of an empty card", c.items.length === 2 && !c.error);
  kev._reset();
  const e = await call();
  ok("with no stored copy a failure still returns the error shape", e.items.length === 0 && !!e.error);
  // EPSS for the featured entry and every listed entry, from one batch call.
  require("./epss.js")._reset();
  kev._reset(); mode = "ok"; epssUrls.length = 0;
  const k = await call();
  ok("the featured entry and every listed entry carry an EPSS score", k.featured.epss && k.featured.epss.score === 0.25 && k.items.every((v) => v.epss && v.epss.score === 0.25));
  ok("one batch call to FIRST covers the featured entry and the list", epssUrls.length === 1 && epssUrls[0].includes(k.featured.cveID) && k.items.every((v) => epssUrls[0].includes(v.cveID)));
  epssMode = "fail";
  require("./epss.js")._reset();
  const n = await call();
  ok("when FIRST is down the KEV card still loads, with no scores", !n.error && n.items.length === 2 && n.featured.epss === null && n.items.every((v) => v.epss === null));
  global.fetch = realFetch;

  const adapt = require("./adapter.js");
  let calls = 0;
  const fn = adapt("kev", async (q, res) => { calls++; res.setHeader("Cache-Control", "s-maxage=300"); res.status(200).json({ n: calls }); });
  const c1 = {}, c2 = {};
  await fn(c1, {}); await fn(c2, {});
  ok("adapter does not serve kev from the per-instance cache",
    calls === 2 && c2.res.headers["X-Cache"] === "BYPASS" && c2.res.headers["Cache-Control"] === "no-store");
  if (failed) { console.error(failed + " failed"); process.exit(1); }
})();
