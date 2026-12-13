// Unit tests for the EPSS lookup. Run: node api/shared/_epss.test.js
const { epssFor, epssMany, parse, chunk, _reset } = require("./epss.js");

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

const ids = (n, base = 10000) => Array.from({ length: n }, (_, i) => "CVE-2026-" + (base + i));
const c300 = chunk(ids(300));
ok("batches keep the cve parameter within FIRST's 2000 characters", c300.length > 1 && c300.every((c) => c.join(",").length <= 2000));
ok("batching loses no ids and keeps their order", c300.flat().join() === ids(300).join());
ok("a short list is one batch", chunk(ids(5)).length === 1);

const realFetch = global.fetch;
let calls = 0, mode = "ok", urls = [];
global.fetch = async (url) => {
  calls++; urls.push(String(url));
  if (mode === "fail") throw new Error("down");
  if (mode === "500") return { ok: false, status: 500 };
  const q = new URL(String(url)).searchParams;
  const list = q.get("cve").split(",");
  const limit = Number(q.get("limit") || 100);
  return { ok: true, status: 200, json: async () => ({ data: list.filter((c) => c !== "CVE-2026-99999").slice(0, limit).map((c) => ({ cve: c, epss: "0.25", percentile: "0.8", date: "2026-12-13" })) }) };
};

(async () => {
  _reset();
  ok("a value that is not a CVE id is never sent upstream", (await epssFor("CVE-1; rm")) === null && calls === 0);
  const a = await epssFor("CVE-2026-1234");
  ok("returns the score", a && a.score === 0.25 && calls === 1);
  ok("asks FIRST for that CVE, with a limit", urls[0] === "https://api.first.org/data/v1/epss?cve=CVE-2026-1234&limit=1");
  await epssFor("CVE-2026-1234");
  ok("a second lookup inside 6 hours uses the stored score", calls === 1);

  _reset(); calls = 0; urls = [];
  const many = ids(250);
  const m = await epssMany([...many, many[0], "not-a-cve"]);
  ok("250 CVEs take a few batch calls, not one per CVE", calls === chunk(many).length && calls <= 3);
  ok("every batch asks for as many rows as ids (FIRST defaults to 100)", urls.every((u) => { const q = new URL(u).searchParams; return Number(q.get("limit")) === q.get("cve").split(",").length; }));
  ok("every CVE gets its score", many.every((c) => m.get(c) && m.get(c).score === 0.25) && !m.has("not-a-cve"));
  calls = 0;
  await epssMany(many);
  ok("a repeat lookup inside 6 hours makes no upstream call", calls === 0);
  calls = 0;
  const more = await epssMany([...many, "CVE-2026-55555"]);
  ok("only new CVEs are fetched", calls === 1 && new URL(urls[urls.length - 1]).searchParams.get("cve") === "CVE-2026-55555" && more.get("CVE-2026-55555").score === 0.25);

  _reset(); calls = 0;
  const un = await epssMany(["CVE-2026-1234", "CVE-2026-99999"]);
  ok("a CVE FIRST does not score gets null, the others their score", un.get("CVE-2026-1234").score === 0.25 && un.get("CVE-2026-99999") === null);
  calls = 0;
  await epssMany(["CVE-2026-99999"]);
  ok("an unscored CVE is remembered, not asked for again", calls === 0);

  mode = "fail";
  const later = await epssFor("CVE-2026-1234", 3000, Date.now() + 7 * 3600 * 1000);
  ok("when FIRST fails after the score has aged, the last score is still returned", later && later.score === 0.25);
  calls = 0;
  const again = await epssFor("CVE-2026-1234", 3000, Date.now() + 7 * 3600 * 1000 + 1000);
  ok("after a failure, requests in the next few minutes do not call FIRST again", calls === 0 && again && again.score === 0.25);
  mode = "ok";
  calls = 0;
  const back = await epssFor("CVE-2026-1234", 3000, Date.now() + 7 * 3600 * 1000 + 6 * 60 * 1000);
  ok("after the pause FIRST is tried again", calls === 1 && back.score === 0.25);

  _reset(); mode = "fail"; calls = 0;
  ok("a failure with nothing stored returns null and does not throw", (await epssFor("CVE-2026-1234")) === null);
  calls = 0;
  const none = await epssMany(ids(120));
  ok("during the pause a batch lookup with nothing stored returns nulls without calling FIRST", calls === 0 && ids(120).every((c) => none.get(c) === null));
  _reset(); mode = "500";
  ok("an error status returns null", (await epssFor("CVE-2026-1234")) === null);

  _reset(); mode = "ok"; calls = 0;
  const both = await Promise.all([epssMany(ids(50)), epssMany(ids(50))]);
  ok("two lookups at the same time share one refresh", calls === 1 && both[1].get(ids(50)[0]).score === 0.25);
  global.fetch = realFetch;
  if (failed) { console.error(failed + " failed"); process.exit(1); }
  console.log("all passed");
})();
