// Unit tests for the CVE analytics API (/api/cve-stats, /api/cve-lookup). Run: node api/shared/_cve.test.js
const nvd = require("./nvd.js");
const stats = require("./cve-stats.js");
const lookup = require("./cve-lookup.js");

let failed = 0;
function ok(name, cond) { if (!cond) { failed++; console.error("FAIL", name); } else console.log("PASS", name); }

(async () => {
  // Month windows and keys (UTC)
  ok("February 2028 window ends on the 29th", nvd.monthWindow("2028-02").pubEndDate === "2028-02-29T23:59:59.999Z");
  ok("month window starts on the 1st", nvd.monthWindow("2026-11").pubStartDate === "2026-11-01T00:00:00.000Z");
  const lm = nvd.lastMonths(24, Date.parse("2026-12-16T03:00:00Z"));
  ok("24 months end with the current month", lm.length === 24 && lm[0] === "2025-01" && lm[23] === "2026-12");
  ok("flags are sent without a value", nvd.query({ a: 1, noRejected: true, s: "x@y" }) === "a=1&noRejected&s=x%40y");

  // Rate limiter: at most 4 slots in 31 seconds, no waiting when asked not to wait
  nvd._reset();
  let got = 0;
  for (let i = 0; i < 6; i++) if (await nvd.takeSlot(0)) got++;
  ok("limiter hands out 4 slots, then refuses", got === 4);
  nvd._reset();
  got = 0;
  for (let i = 0; i < 6; i++) if (await nvd.takeSlot(0, Date.now, 1)) got++;
  ok("a caller that leaves one slot free gets 3", got === 3 && (await nvd.takeSlot(0)) === true);
  nvd._reset();

  // CVSS choice
  const cve = { metrics: {
    cvssMetricV40: [{ type: "Secondary", cvssData: { baseScore: 9.3, baseSeverity: "CRITICAL" } }],
    cvssMetricV31: [{ type: "Secondary", source: "cna@example.com", cvssData: { baseScore: 7.5, baseSeverity: "HIGH", vectorString: "CVSS:3.1/AV:N" } }, { type: "Primary", source: "nvd@nist.gov", cvssData: { baseScore: 9.8, baseSeverity: "CRITICAL" } }],
  } };
  const b = nvd.bestCvss(cve);
  ok("CVSS prefers v3.1 and an nvd@nist.gov score", b.version === "3.1" && b.score === 9.8 && b.severity === "critical" && b.by === "NVD");
  const cnaPrimary = nvd.bestCvss({ metrics: { cvssMetricV31: [
    { type: "Primary", source: "secure@microsoft.com", cvssData: { baseScore: 4.0, baseSeverity: "MEDIUM" } },
    { type: "Secondary", source: "nvd@nist.gov", cvssData: { baseScore: 8.1, baseSeverity: "HIGH" } },
  ] } });
  ok("a CNA Primary metric is not labelled NVD; nvd@nist.gov is preferred", cnaPrimary.by === "NVD" && cnaPrimary.score === 8.1);
  ok("a CNA-only Primary stays CNA", nvd.bestCvss({ metrics: { cvssMetricV31: [{ type: "Primary", source: "secure@microsoft.com", cvssData: { baseScore: 7.5, baseSeverity: "HIGH" } }] } }).by === "CNA");
  ok("CVSS falls back to v4.0", nvd.bestCvss({ metrics: { cvssMetricV40: [{ type: "Secondary", cvssData: { baseScore: 5, baseSeverity: "MEDIUM" } }] } }).version === "4.0");
  ok("no score gives null", nvd.bestCvss({ metrics: {} }) === null);
  ok("English description is trimmed", nvd.englishDescription({ descriptions: [{ lang: "es", value: "x" }, { lang: "en", value: " a  b " }] }) === "a b");
  ok("only real CWE ids are kept", nvd.cweIds({ weaknesses: [{ description: [{ value: "CWE-79" }, { value: "NVD-CWE-noinfo" }, { value: "CWE-79" }] }] }).join() === "CWE-79");

  // Lookup input validation
  ok("lookup accepts lower case and spaces", lookup.normalise("  cve-2024-3400 ") === "CVE-2024-3400");
  ok("lookup accepts a typographic dash", lookup.normalise("CVE\u20112024\u20113400") === "CVE-2024-3400");
  ok("lookup rejects junk", lookup.normalise("CVE-24-1") === null && lookup.normalise("<script>") === null && lookup.normalise("CVE-2024-1234567890") === null);
  let status = 0, body = null;
  const res = { setHeader() {}, status(s) { status = s; return res; }, json(o) { body = o; } };
  await lookup({ query: { id: "nope" } }, res);
  ok("invalid id answers 400 without calling anyone", status === 400 && /CVE ID/.test(body.error));

  // Merge of snapshot and live counts
  stats._reset();
  const NOW = Date.parse("2026-12-16T03:00:00Z");
  const snap = { months: [{ m: "2026-11", total: 100, ms: 10 }, { m: "2026-12", total: 50, ms: 5 }, { m: "2025-01", total: 1, ms: 1 }], years: [{ y: 2017, total: 7, ms: 3 }] };
  stats._live.set("total:2026-12", { at: NOW, value: 60 });
  const { months, years } = stats.mergeCounts(snap, NOW);
  ok("24 months, live value wins for the current month", months.length === 24 && months[23].total === 60 && months[23].live && months[23].partial && months[22].total === 100);
  ok("missing months are null, not zero", months[5].total === null);
  ok("10 years, older years from the snapshot", years.length === 10 && years[0].y === 2017 && years[0].total === 7);
  ok("a year with missing months falls back to the snapshot (null here)", years[8].total === null);

  // KEV analytics
  const k = stats.kevAnalytics([
    { cveID: "CVE-2026-1", vendor: "A", product: "X", dateAdded: "2026-12-10", ransomware: true, cwes: ["CWE-79"] },
    { cveID: "CVE-2026-2", vendor: "A", product: "Y", dateAdded: "2026-11-02", ransomware: false, cwes: ["CWE-79", "CWE-22"] },
    { cveID: "CVE-2020-3", vendor: "B", product: "Z", dateAdded: "2026-06-01", ransomware: false, cwes: [] },
    { cveID: "CVE-2019-4", vendor: "C", product: "Q", dateAdded: "2024-01-01", ransomware: true, cwes: [] },
  ], { "CVE-2026-1": "2026-12-10", "CVE-2026-2": "2026-10-20", "CVE-2020-3": "2020-01-01" }, nvd.lastMonths(24, NOW), NOW);
  ok("KEV totals and last-12-month counts", k.total === 4 && k.added12 === 3 && k.ransomware === 2 && k.ransomware12 === 1);
  ok("top vendor and CWE", k.vendors[0].name === "A" && k.vendors[0].n === 2 && k.cwes[0].name === "CWE-79");
  ok("publish-to-KEV bands", k.lag.bands[0].n === 1 && k.lag.bands[2].n === 1 && k.lag.bands[4].n === 1 && k.lag.n === 3 && k.lag.median === 13);
  ok("per month for 24 months", k.perMonth.length === 24 && k.perMonth[23].n === 1 && k.perMonth[22].n === 1);
  ok("KEV shaping drops bad ids and keeps the ransomware flag", stats.shapeKev({ vulnerabilities: [{ cveID: "x" }, { cveID: "CVE-2026-9999", knownRansomwareCampaignUse: "Known", dateAdded: "2026-01-01", cwes: ["CWE-1", "bad"] }] }).map((v) => v.cveID + v.ransomware + v.cwes.length).join() === "CVE-2026-9999true1");

  // Recent Microsoft list ordering
  const r = stats.msRecent({ totalResults: 3, vulnerabilities: [
    { cve: { id: "CVE-2026-1001", published: "2026-12-08T17:00:00", metrics: { cvssMetricV31: [{ cvssData: { baseScore: 5, baseSeverity: "MEDIUM" } }] } } },
    { cve: { id: "CVE-2026-1002", published: "2026-12-08T17:00:00", metrics: { cvssMetricV31: [{ cvssData: { baseScore: 9.8, baseSeverity: "CRITICAL" } }] } } },
    { cve: { id: "CVE-2026-1003", published: "2026-12-01T17:00:00", metrics: {} } },
  ] });
  ok("Microsoft list: newest day first, then highest score", r.items.map((x) => x.id).join() === "CVE-2026-1002,CVE-2026-1001,CVE-2026-1003" && r.count === 3);
  ok("the last NVD page starts at totalResults minus the page size", stats.tailStartIndex(2500, 2000, 2000) === 500 && stats.tailStartIndex(2000, 2000, 2000) === null);
  const tail = stats.msRecent(stats.appendTail(
    { totalResults: 2500, vulnerabilities: [{ cve: { id: "CVE-2026-0001", published: "2026-11-01T00:00:00" } }] },
    { vulnerabilities: [{ cve: { id: "CVE-2026-9000", published: "2026-12-17T12:00:00" } }, { cve: { id: "CVE-2026-0001", published: "2026-11-01T00:00:00" } }] }
  ));
  ok("msRecent keeps the newest CVE from the tail page and the full total", tail.items[0].id === "CVE-2026-9000" && tail.items[1].id === "CVE-2026-0001" && tail.count === 2500);

  if (failed) { console.error(failed + " failed"); process.exit(1); }
  console.log("all passed");
})();
