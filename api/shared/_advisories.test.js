// Unit tests for the NCSC and UK advisories feed. Run: node api/shared/_advisories.test.js
const adv = require("./advisories.js");
const { SOURCES, MAX_AGE_DAYS, MAX_ITEMS, sourceOf, canonical, collectAdvisories } = adv;

let failed = 0;
function ok(name, cond) {
  if (!cond) { failed++; console.error("FAIL", name); } else console.log("PASS", name);
}

const NOW = Date.parse("2026-12-09T12:00:00Z");
const day = (n) => new Date(NOW - n * 86400000).toUTCString();
const L = (p) => "https://www.ncsc.gov.uk/" + p;

ok("reads all five official NCSC feeds plus Action Fraud",
  ["news", "report", "blog-post", "guidance", "all"].every((f) => SOURCES.some((s) => s.url === `https://www.ncsc.gov.uk/api/1/services/v1/${f}-rss-feed.xml`)) &&
  SOURCES.some((s) => /actionfraud/.test(s.url)) && SOURCES.length === 6);
ok("window is 90 days and the cap sits well above what NCSC publishes in that time", MAX_AGE_DAYS === 90 && MAX_ITEMS >= 100);

ok("source label comes from the NCSC page type",
  sourceOf(L("news/x"), "NCSC") === "NCSC News" && sourceOf(L("report/x"), "NCSC") === "NCSC Report" &&
  sourceOf(L("blogs/x"), "NCSC") === "NCSC Blog" && sourceOf(L("guidance/x"), "NCSC") === "NCSC Guidance" &&
  sourceOf(L("information/x"), "NCSC") === "NCSC" && sourceOf("https://www.actionfraud.police.uk/a", "Action Fraud") === "Action Fraud");
ok("canonical ignores scheme, www, query, fragment and trailing slash",
  canonical("http://ncsc.gov.uk/news/a/?x=1#y") === canonical("https://www.ncsc.gov.uk/news/a"));

const items = [
  { title: "Old", link: L("news/old"), date: day(91), source: "NCSC News" },
  { title: "Edge", link: L("news/edge"), date: day(89), source: "NCSC News" },
  { title: "Dup via all feed", link: L("news/edge") + "?utm=1", date: day(89), source: "NCSC" },
  { title: "Newest", link: L("blogs/new"), date: day(1), source: "NCSC" },
  { title: "No date", link: L("news/nodate"), date: "", source: "NCSC News" },
  { title: "", link: L("news/notitle"), date: day(2), source: "NCSC" },
  { title: "Report", link: L("report/r"), date: day(40), source: "NCSC Reports" },
  null,
];
const out = collectAdvisories(items, NOW);
ok("keeps only items inside 90 days, newest first, de-duplicated by page",
  out.map((i) => i.title).join("|") === "Newest|Report|Edge");
ok("labels by page type and returns ISO dates", out[0].source === "NCSC Blog" && out[1].source === "NCSC Report" && /^\d{4}-\d\d-\d\dT/.test(out[0].date));
ok("tolerates a non-array", collectAdvisories(undefined, NOW).length === 0);

const many = Array.from({ length: 400 }, (_, i) => ({ title: "t" + i, link: L("news/n" + i), date: new Date(NOW - i * 3600000).toUTCString() }));
ok("caps the list at MAX_ITEMS", collectAdvisories(many, NOW).length === MAX_ITEMS);
ok("unsafe links are blanked, not passed on", collectAdvisories([{ title: "x", link: "javascript:alert(1)", date: day(1) }], NOW)[0].url !== "javascript:alert(1)");

// Handler: a feed that fails serves its last good copy; the response never caches per instance (adapter) .
const rss = require("./_rss.js");
const realFetch = global.fetch;
const feed = (n, p, d) => `<rss><channel><item><title>${n}</title><link>${L(p)}</link><pubDate>${d}</pubDate><description>d</description></item></channel></rss>`;
let broken = false;
global.fetch = async (url) => {
  if (/news-rss/.test(url) && broken) return { ok: false, text: async () => "" };
  if (/news-rss/.test(url)) return { ok: true, text: async () => feed("Alert: news item", "news/a", new Date().toUTCString()) };
  if (/actionfraud/.test(url)) return { ok: false, text: async () => "" };
  return { ok: true, text: async () => feed("Report item", "report/b", new Date().toUTCString()) };
};
(async () => {
  const call = async () => {
    let body, headers = {};
    await adv({}, { setHeader: (k, v) => { headers[k] = v; }, status: () => ({ json: (o) => { body = o; } }) });
    return body;
  };
  const a = await call();
  broken = true;
  const b = await call();
  ok("a failed feed keeps its last good items, so the list does not shrink", a.items.length === 2 && b.items.length === 2);
  ok("one failing source (Action Fraud) does not hide the others", b.items.some((i) => i.title === "Report item"));
  global.fetch = realFetch;

  // Adapter: advisories is always rebuilt, never served from a per-instance cache.
  const adapt = require("./adapter.js");
  let calls = 0;
  const fn = adapt("advisories", async (q, res) => { calls++; res.setHeader("Cache-Control", "s-maxage=300"); res.status(200).json({ n: calls }); });
  const c1 = {}, c2 = {};
  await fn(c1, {}); await fn(c2, {});
  ok("adapter does not serve advisories from the per-instance cache",
    calls === 2 && c1.res.headers["X-Cache"] === "BYPASS" && c2.res.headers["X-Cache"] === "BYPASS" && c2.res.headers["Cache-Control"] === "no-store");
  if (failed) { console.error(failed + " failed"); process.exit(1); }
})();
