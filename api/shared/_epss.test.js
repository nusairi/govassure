// Unit tests for the EPSS lookup. Run: node api/shared/_epss.test.js
const { epssFor, parse, _reset } = require("./epss.js");

let failed = 0;
function ok(name, cond) { if (!cond) { failed++; console.error("FAIL", name); } else console.log("PASS", name); }

const body = (cve, epss, percentile) => ({ status: "OK", data: [{ cve, epss, percentile, date: "2026-12-13" }] });
ok("parses FIRST's string numbers", parse(body("CVE-2026-1234", "0.94321", "0.99870"), "CVE-2026-1234").score === 0.94321);
ok("keeps the percentile and date", (() => { const r = parse(body("CVE-2026-1234", "0.5", "0.9"), "CVE-2026-1234"); return r.percentile === 0.9 && r.date === "2026-12-13"; })());
ok("no row for the CVE gives null", parse({ data: [] }, "CVE-2026-1234") === null);
ok("a row for a different CVE is ignored", parse(body("CVE-2026-9999", "0.5", "0.5"), "CVE-2026-1234") === null);
ok("an out-of-range score gives null", parse(body("CVE-2026-1234", "7", "0.5"), "CVE-2026-1234") === null);
ok("a non-numeric score gives null", parse(body("CVE-2026-1234", "n/a", "0.5"), "CVE-2026-1234") === null);
ok("a bad percentile is dropped, the score kept", parse(body("CVE-2026-1234", "0.2", "x"), "CVE-2026-1234").percentile === null);
ok("a malformed body gives null", parse(null, "CVE-2026-1234") === null && parse({ data: "x" }, "CVE-2026-1234") === null);

const realFetch = global.fetch;
let calls = 0, mode = "ok", lastUrl = "";
global.fetch = async (url) => {
  calls++; lastUrl = url;
  if (mode === "fail") throw new Error("down");
  if (mode === "500") return { ok: false, status: 500 };
  return { ok: true, status: 200, json: async () => body("CVE-2026-1234", "0.25", "0.8") };
};

(async () => {
  _reset();
  ok("a value that is not a CVE id is never sent upstream", (await epssFor("CVE-1; rm")) === null && calls === 0);
  const a = await epssFor("CVE-2026-1234");
  ok("returns the score", a && a.score === 0.25 && calls === 1);
  ok("asks FIRST for that CVE only", lastUrl === "https://api.first.org/data/v1/epss?cve=CVE-2026-1234");
  await epssFor("CVE-2026-1234");
  ok("a second lookup inside 6 hours uses the stored score", calls === 1);
  mode = "fail";
  const later = await epssFor("CVE-2026-1234", 3000, Date.now() + 7 * 3600 * 1000);
  ok("when FIRST fails after the score has aged, the last score is still returned", later && later.score === 0.25);
  _reset();
  ok("a failure with nothing stored returns null and does not throw", (await epssFor("CVE-2026-1234")) === null);
  mode = "500";
  ok("an error status returns null", (await epssFor("CVE-2026-1234")) === null);
  global.fetch = realFetch;
  if (failed) { console.error(failed + " failed"); process.exit(1); }
  console.log("all passed");
})();
