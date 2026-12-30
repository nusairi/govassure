// Unit tests for the attack map feed. Run: node api/shared/_attackmap.test.js
//
// The upstream answers below are made up for these tests; only their shapes are copied from Telekom's API and
// from Cloudflare's API reference. They include a fake login attempt and a script tag so the tests can prove
// that neither leaves the function. No test calls a real server: global.fetch is replaced below.
const test = require("node:test");
const assert = require("node:assert/strict");
const feed = require("./attackmap.js");
const adapt = require("./adapter.js");

const FAKE_LOGIN = "Username: root | Password: hunter2";
const XSS = "<script>alert(document.cookie)</script>";

const trendRaw = {};
for (let h = 0; h < 25; h++) {
  const day = h < 8 ? "2026-12-28" : "2026-12-29";
  const hour = String((16 + h) % 24).padStart(2, "0");
  trendRaw[day + " " + hour + ":00:00"] = {
    UTCtimeFrom: day + " " + hour + ":00:00",
    comm_ratio_VoIP: 900 + h + 0.4,
    comm_ratio_Web: 100 + h,
    "comm_ratio_Remote Administration": 500 + h,
    comm_ratio_Database: 140 + h,
    "comm_ratio_File Sharing": 40 + h,
    comm_totalRatio: 1900,
  };
}
trendRaw["not a time"] = { comm_ratio_VoIP: 1 };

const RAW = {
  retrieveAlertStats: { AlertsLast24Hours: 75068623, AlertsLastHour: 4554398, AlertsLast5Minutes: "340552", AlertsLastMinute: 61131 },
  retrieveAlertsCountWithType: { AlertCountPerType: { Unclassified: 26091, VoIP: 25196, "Remote Administration": "4500", [XSS]: 7, Web: -3 }, AlertCountTotal: 61131 },
  topCountriesAttacks: [{
    attacksPerCountry: [
      { code: "NL", count: "888216755", country: "Netherlands" },
      { code: XSS, count: 541532702, country: XSS },
      { code: "GB", count: 157308417, country: "United Kingdom" },
      { code: "DE", count: "lots", country: "Germany" },
    ],
    attacksToTargetCountry: [{ code: "DE", count: 675734953, country: "Germany" }, { code: "GB", count: 67159431, country: "United Kingdom" }],
    date: "2026-12",
    id: 0,
  }],
  retrieveAlertsJson: { alerts: [
    { analyzerType: "Remote Administration", country: "BR", countryName: "Brazil", dateCreated: "2026-12-29T15:53:03.000", destLat: 12.97, destLng: 77.59, id: "abc==", requestString: FAKE_LOGIN, sourceLat: -21.8, sourceLng: -45.4, targetCountry: "IN" },
    { analyzerType: "Database", country: "CN", countryName: "China", dateCreated: "2026-12-29T15:53:05.000", destLat: 51.5, destLng: -0.12, id: "def==", requestString: "Attack on 1433/tcp", sourceLat: 39.9, sourceLng: 116.4, targetCountry: "GB" },
    { analyzerType: "Web", country: "US", countryName: "United States", dateCreated: "2026-12-29T15:53:04.000", destLat: 52.52, destLng: 13.4, id: "ghi==", requestString: "GET /?q=" + XSS + " HTTP/1.1", sourceLat: 38.1, sourceLng: -97.2, targetCountry: "DE" },
    { analyzerType: "<img src=x onerror=alert(1)>", country: "Un", countryName: "<b>Nowhere</b>", dateCreated: "2026-12-29T15:53:01.000", requestString: "Attack on 99999/tcp", targetCountry: "gb" },
    { analyzerType: "VoIP", country: "VN", countryName: "Vietnam", dateCreated: "2026-12-29T15:53:02.000", requestString: "Attack on 5060/udp", targetCountry: 44 },
    { analyzerType: "VoIP", country: null, dateCreated: "garbage", requestString: null, targetCountry: "FR" },
    "not an alert",
  ] },
  destports: { 22: { "2026-12-22 12:00:00": 11843, total: 32920951 }, 5060: { total: 213865603 }, 445: { total: "9434974" }, 70000: { total: 5 }, 0: { total: 5 }, abc: { total: 9 }, 80: { total: "many" } },
  destportsDay: { 5060: { "2026-12-29 12:00:00": 272527, total: 18507363 }, 445: { total: "1590351" }, 1433: { total: 6216908 }, 70000: { total: 5 }, 22: { total: "many" } },
  urls: {
    "/.env": { "2026-12-29 10:00:00": 800, total: 18798 },
    "/wp-login.php": { total: 18407 },
    "/boaform/adminformLogout//boaform/admin/login.asp": { total: 10388 },
    "/": { total: 999999 },
    "/favicon.ico": { total: 90000 },
    "/robots.txt": { total: 80000 },
    "/sitemap.xml": { total: 70000 },
    "/login": { total: 60000 },
    "/contact": { total: 50000 },
    "/.well-known/security.txt": { total: 40000 },
    ["/" + XSS]: { total: 77777 },
    "/a b": { total: 66666 },
    "/search?q=1": { total: 55555 },
    "/%2e%2e/etc/passwd": { total: 44444 },
    "/quote\"onmouseover=x": { total: 33333 },
    ["/" + "a".repeat(49)]: { total: 22222 },
    "no-leading-slash": { total: 11111 },
  },
  getStats: trendRaw,
};

// Cloudflare Radar. TOKEN is made up; only its shape matters (20 to 200 letters, digits, _ or -).
const TOKEN = "unit-test-token-" + "0123456789abcdef".repeat(2);
const CLOUDFLARE = "https://api.cloudflare.com/client/v4/radar/";
const RADAR_KEYS = ["radarPairs", "radarOrigins", "radarDdos", "radarUk"];
const MIN = 60 * 1000, HOUR = 60 * MIN;
const CODES = [];      // 100 well-formed codes, AA to JJ, for the tests of list limits
for (const a of "ABCDEFGHIJ") for (const b of "ABCDEFGHIJ") CODES.push(a + b);
const radarAnswer = (rows, meta) => ({ success: true, errors: [], result: {
  meta: meta === undefined ? { dateRange: [{ startTime: "2026-12-22T17:15:00Z", endTime: "2026-12-29T17:15:00Z" }], lastUpdated: "2026-12-29T17:20:00Z", normalization: "PERCENTAGE" } : meta,
  top_0: rows } });
const route = (origin, target, value, rank) => ({ originCountryAlpha2: origin, originCountryName: "Origin " + origin, targetCountryAlpha2: target, targetCountryName: "Target " + target, value, rank });
const origin = (code, value, rank) => ({ originCountryAlpha2: code, originCountryName: "Origin " + code, value, rank });
const target = (code, value, rank) => ({ targetCountryAlpha2: code, targetCountryName: "Target " + code, value, rank });
Object.assign(RAW, {
  radarPairs: radarAnswer([
    route("NG", "GB", "11.023411", 1), route("US", "US", "7.9", 2), route("CN", "US", "6.004", 3), route("DE", "US", 3.8, 4),
    route("US", "GB", "0.4249", 5), route("BR", "CA", "0.2351", 6),
    route(XSS, "GB", "5", 7), route("FR", "gb", "5", 8), route("T1", "US", "5", 9), route("NL", "USA", "5", 10), route(null, "US", "5", 11),
    route("NL", "US", "lots", 12), route("NL", "CA", "0.004", 13), route("NL", "CY", "-2", 14), route("NL", "HK", "100.5", 15), route("NL", "IL", null, 16),
    "not a row", null,
  ]),
  radarOrigins: radarAnswer([origin("US", "23.2001", 1), origin("CN", "6.3", 2), origin("SG", "5.349", 3), origin("xx", "9", 4), origin("BR", "NaN", 5)]),
  radarDdos: radarAnswer([target("US", "49.0", 1), target("GB", "15.6", 2), target("CY", "8.2", 3), target(XSS, "50", 4)]),
  radarUk: radarAnswer([route("NG", "GB", "75.0", 1), route("GH", "GB", "8.3", 2), route("GB", "GB", "2", 3), route("CN", "GB", "2.9", 4)]),
});
const RADAR_FEED = {
  source: "Cloudflare Radar", days: 7, from: "2026-12-22", to: "2026-12-29",
  pairs: [["NG", "GB", 11.02], ["US", "US", 7.9], ["CN", "US", 6], ["DE", "US", 3.8], ["US", "GB", 0.42], ["BR", "CA", 0.24]],
  origins: [["US", 23.2], ["CN", 6.3], ["SG", 5.35]],
  ddosTargets: [["US", 49], ["GB", 15.6], ["CY", 8.2]],
  ukSources: [["NG", 75], ["GH", 8.3], ["CN", 2.9], ["GB", 2]],
};

let mode = "ok";   // ok | fail | bad-status | no-urls | no-alerts | no-radar | radar-bad-status | no-<one Radar key>
let calls = [];
let answers = {};  // a test's own answer for a key, used instead of RAW
function keyFor(url) {
  if (url.includes("attacks/layer7/top/attacks?")) return url.includes("location=GB") ? "radarUk" : "radarPairs";
  if (url.includes("attacks/layer7/top/locations/origin?")) return "radarOrigins";
  if (url.includes("attacks/layer7/top/locations/target?")) return "radarDdos";
  if (url.includes("tops?type=destports")) return url.endsWith("&days=1") ? "destportsDay" : "destports";
  if (url.includes("tops?type=urls")) return "urls";
  return ["retrieveAlertStats", "retrieveAlertsCountWithType", "topCountriesAttacks", "retrieveAlertsJson", "getStats"].find((k) => url.includes(k));
}
const realFetch = global.fetch;
global.fetch = async (url, opt) => {
  const key = keyFor(String(url)), radar = RADAR_KEYS.includes(key), headers = (opt && opt.headers) || {};
  calls.push({ url: String(url), key, radar, headers, redirect: opt && opt.redirect });
  if (mode === "fail" || (mode === "no-urls" && key === "urls") || (mode === "no-alerts" && key === "retrieveAlertsJson")) throw new Error("down");
  // A failing Radar call complains about its own headers, as a careless runtime might: the token must still go nowhere.
  if ((mode === "no-radar" && radar) || mode === "no-" + key) throw new Error("down: " + JSON.stringify(headers));
  if (mode === "bad-status" || (mode === "radar-bad-status" && radar)) return { status: 503, ok: false, json: async () => ({}) };
  return { status: 200, ok: true, headers: { get: () => null }, json: async () => JSON.parse(JSON.stringify(key in answers ? answers[key] : RAW[key])) };
};
const realNow = Date.now;
let clock = 0;     // milliseconds added to Date.now(), so a test can let an hour pass
Date.now = () => realNow() + clock;
test.after(() => { global.fetch = realFetch; Date.now = realNow; });
test.beforeEach(() => {
  feed._reset(); mode = "ok"; calls = []; answers = {}; clock = 0;
  delete process.env.ATTACKMAP_UPSTREAM; delete process.env.ATTACKMAP_RADAR_TOKEN; delete process.env.ATTACKMAP_RADAR_UPSTREAM;
  process.env.ATTACKMAP_ALERT_GAP_MS = "0";
});
const radarCalls = () => calls.filter((c) => c.radar);

async function call() {
  let status = 0, body;
  const headers = {};
  const res = { setHeader: (k, v) => { headers[k] = v; }, status: (s) => { status = s; return res; }, json: (o) => { body = o; } };
  await feed({ query: {}, headers: {} }, res);
  return { status, headers, body };
}

test("happy path: exactly the contract the page reads", async () => {
  const { status, headers, body } = await call();
  assert.equal(status, 200);
  assert.equal(headers["Cache-Control"], "public, max-age=20");
  assert.deepEqual(Object.keys(body).sort(), ["batches", "capturedAt", "changes", "lagSeconds", "month", "pollSeconds", "ports", "recorded", "schema", "source", "stats", "trend", "types", "urls"]);
  assert.equal(body.schema, 1);
  assert.equal(body.recorded, false);
  assert.match(body.capturedAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
  assert.equal(body.source, "Deutsche Telekom Security, Sicherheitstacho");
  assert.equal(body.lagSeconds, 60);
  assert.equal(body.pollSeconds, 20);
  assert.deepEqual(body.stats, { minute: 61131, fiveMinutes: 340552, hour: 4554398, day: 75068623 });
  assert.deepEqual(body.types, { Unclassified: 26091, VoIP: 25196, "Remote Administration": 4500 });
  assert.deepEqual(body.month, { label: "2026-12", sources: [["NL", 888216755], ["??", 541532702], ["GB", 157308417]], targets: [["DE", 675734953], ["GB", 67159431]] });
  assert.deepEqual(body.ports, { days: 7, top: [[5060, 213865603], [22, 32920951], [445, 9434974]] });
  // Port 1433 has no weekly figure here and port 22 no usable daily one, so neither can be compared.
  assert.deepEqual(body.changes, { hours: 24, rows: [[5060, 18507363, 30552229], [445, 1590351, 1347853]] });
  assert.equal(body.urls.days, 1);
  assert.equal(body.trend.from, "2026-12-28T16:00:00Z");
  assert.equal(body.trend.stepHours, 1);
  assert.deepEqual(Object.keys(body.trend.series), ["VoIP", "Remote Administration", "Database", "Web", "File Sharing"]);
  for (const points of Object.values(body.trend.series)) assert.equal(points.length, 24);
  assert.deepEqual(body.trend.series.VoIP.slice(0, 2), [900, 901]);
  assert.deepEqual(body.trend.series["Remote Administration"].slice(0, 2), [500, 501]);
  assert.equal(body.batches.length, 1);
  assert.equal(body.batches[0].t, "15:53:05");
  for (const row of body.batches[0].alerts) {
    assert.equal(row.length, 4);
    assert.match(row[0], /^([A-Z]{2}|\?\?)$/);
    assert.match(row[1], /^([A-Z]{2}|\?\?)$/);
    assert.equal(typeof row[2], "string");
    assert.ok(Number.isInteger(row[3]) && row[3] >= 0 && row[3] <= 65535);
  }
});

test("requestString, coordinates, ids and country names never appear in the output", async () => {
  const { body } = await call();
  const text = JSON.stringify(body);
  for (const secret of ["hunter2", "Password", "Username", "root", "<script", "alert(", "onerror", "<img", "<b>", "Nowhere", "HTTP/1.1",
    "abc==", "def==", "12.97", "77.59", "-21.8", "-45.4", "Brazil", "requestString", "destLat", "sourceLng", "countryName"]) {
    assert.ok(!text.includes(secret), "output contains " + secret);
  }
  assert.deepEqual(body.batches[0].alerts[0], ["BR", "IN", "Remote Administration", 0]);
});

test("only a port number is taken from a requestString", () => {
  assert.equal(feed.portFrom("Attack on 1433/tcp"), 1433);
  assert.equal(feed.portFrom("Attack on 5060/udp"), 5060);
  assert.equal(feed.portFrom("Attack on 99999/tcp"), 0);
  assert.equal(feed.portFrom("Attack on 123456/tcp"), 0);
  assert.equal(feed.portFrom("Attack on 0/tcp"), 0);
  assert.equal(feed.portFrom(FAKE_LOGIN), 0);
  assert.equal(feed.portFrom(null), 0);
  assert.equal(feed.portFrom({ toString: () => "22/tcp" }), 0);
});

test("bad country codes become ?? and odd categories become Unclassified", async () => {
  const { body } = await call();
  const alerts = body.batches[0].alerts;
  assert.deepEqual(alerts[1], ["CN", "GB", "Database", 1433]);
  assert.deepEqual(alerts[3], ["??", "??", "Unclassified", 0]);   // "Un", lower-case "gb", a tag as the category, port 99999
  assert.deepEqual(alerts[4], ["VN", "??", "VoIP", 5060]);        // a number as the target country
  assert.deepEqual(alerts[5], ["??", "FR", "VoIP", 0]);           // null source, no requestString
  assert.equal(alerts.length, 6);                                 // the bare string in the list is skipped
  assert.equal(feed.code("GB"), "GB");
  for (const bad of ["gb", "GBR", "G", "", "Un", "<s", 44, null, undefined, ["GB"]]) assert.equal(feed.code(bad), "??");
});

test("the URL filter drops unsafe and ignored paths", async () => {
  const { body } = await call();
  assert.deepEqual(body.urls.top, [["/.env", 18798], ["/wp-login.php", 18407], ["/boaform/adminformLogout//boaform/admin/login.asp", 10388]]);
  const many = {};
  for (let i = 0; i < 30; i++) many["/path-" + i] = { total: 100 + i };
  assert.equal(feed.parseUrls(many).top.length, 12);
  assert.deepEqual(feed.parseUrls(many).top[0], ["/path-29", 129]);
});

test("alerts: five capped answers are joined, repeats dropped, and ids never leave the function", async () => {
  let n = 0;
  const previous = global.fetch;
  global.fetch = async (url, opt) => {
    const href = String(url);
    if (!href.includes("retrieveAlertsJson")) return previous(url, opt);
    calls.push({ url: href, key: "retrieveAlertsJson", radar: false, headers: (opt && opt.headers) || {}, redirect: opt && opt.redirect });
    const start = n;
    n += 1;
    return { status: 200, ok: true, headers: { get: () => null }, json: async () => ({ alerts: Array.from({ length: 35 }, (_, i) => ({
      id: "alert-" + (start * 35 + i),
      analyzerType: "Web", country: "GB", targetCountry: "DE",
      dateCreated: "2026-12-29T15:53:05.000",
      requestString: "Attack on 443/tcp",
      sourceLat: 1, sourceLng: 2,
    })) }) };
  };
  try {
    const { body } = await call();
    assert.equal(calls.filter((c) => c.url.includes("retrieveAlertsJson")).length, 5);
    assert.equal(body.batches[0].alerts.length, 175);
    const text = JSON.stringify(body);
    assert.equal(text.includes("alert-"), false);
    assert.equal(text.includes("requestString"), false);
    assert.equal(text.includes("sourceLat"), false);
  } finally {
    global.fetch = previous;
  }
});

test("upstream is asked politely: named client, default base, five alert answers, one call for each other piece", async () => {
  await call();
  assert.equal(calls.length, 12);
  for (const c of calls) {
    assert.ok(c.url.startsWith("https://api.sicherheitstacho.eu/alert/"), c.url);
    assert.equal(c.headers["User-Agent"], "GOV Assured attack map (+https://www.govassured.com)");
  }
  const urls = calls.map((c) => c.url.replace("https://api.sicherheitstacho.eu/alert/", ""));
  for (const want of ["retrieveAlertStats?ci=-1", "retrieveAlertsCountWithType?ci=-1&time=1", "topCountriesAttacks?ci=-1", "retrieveAlertsJson?ci=-1&topx=35",
    "tops?type=destports&topx=30&days=7", "tops?type=destports&topx=30&days=1", "tops?type=urls&topx=30&days=1"]) assert.ok(urls.includes(want), want);
  assert.equal(feed.trendPath(Date.parse("2026-12-29T16:13:47Z")), "getStats?values=VoIP,Remote+Administration,Database,Web,File+Sharing&gte=2026-12-28+16:00:00");
  assert.equal(feed.trendPath(Date.parse("2026-01-01T09:05:00Z")), "getStats?values=VoIP,Remote+Administration,Database,Web,File+Sharing&gte=2025-12-31+09:00:00");
});

test("ATTACKMAP_UPSTREAM overrides the base, with or without a trailing slash", async () => {
  process.env.ATTACKMAP_UPSTREAM = "https://mirror.example.test/alert";
  await call();
  assert.ok(calls.every((c) => c.url.startsWith("https://mirror.example.test/alert/")));
  feed._reset(); calls = [];
  process.env.ATTACKMAP_UPSTREAM = "not a url";
  await call();
  assert.ok(calls.every((c) => c.url.startsWith("https://api.sicherheitstacho.eu/alert/")));
});

test("answers are cached per piece, and requests that arrive together share one upstream call", async () => {
  const together = await Promise.all([call(), call(), call(), call(), call()]);
  assert.equal(calls.length, 12);
  assert.ok(together.every((r) => r.status === 200 && r.body.batches[0].t === "15:53:05"));
  await call();
  assert.equal(calls.length, 12, "a second request inside 20 seconds must not call upstream");
  feed._expire();
  await call();
  assert.equal(calls.length, 24);
});

const TELEKOM_PIECES = ["alerts", "stats", "types", "month", "ports", "portsDay", "urls", "trend"];
test("stale fallback: when upstream fails the last good pieces are served, and named in stale", async () => {
  const good = await call();
  assert.equal(good.body.stale, undefined);
  feed._expire();
  mode = "fail";
  const stale = await call();
  assert.equal(stale.status, 200);
  assert.deepEqual(stale.body.stale, TELEKOM_PIECES);
  assert.deepEqual(stale.body.batches, good.body.batches);
  assert.deepEqual(stale.body.stats, good.body.stats);
  assert.deepEqual(stale.body.urls, good.body.urls);
  const before = calls.length;
  await call();
  assert.equal(calls.length, before, "a failed piece is not asked for again until its retry pause is over");
  feed._expire();
  mode = "bad-status";
  assert.deepEqual((await call()).body.stale, TELEKOM_PIECES);
  feed._expire();
  mode = "ok";
  assert.equal((await call()).body.stale, undefined);
});

test("502 when upstream is down and nothing is cached", async () => {
  mode = "fail";
  const r = await call();
  assert.equal(r.status, 502);
  assert.deepEqual(r.body, { error: "upstream unavailable" });
  assert.equal(r.headers["Cache-Control"], "no-store");
  mode = "no-alerts";
  feed._reset();
  assert.equal((await call()).status, 502, "no alerts and no last good copy means nothing to draw");
});

test("502 once the last good alerts are too old to pass off as recent", async () => {
  await call();
  feed._age(11 * 60 * 1000);
  mode = "fail";
  assert.equal((await call()).status, 502);
});

test("a side panel that has never loaded comes back empty, and the map still works", async () => {
  mode = "no-urls";
  const { status, body } = await call();
  assert.equal(status, 200);
  assert.deepEqual(body.stale, ["urls"]);
  assert.deepEqual(body.urls, { days: 1, top: [] });
  assert.equal(body.batches[0].alerts.length, 6);
  assert.equal(body.ports.top.length, 3);
});

test("what changed: a port is compared only when both lists have it, and one side alone gives nothing", () => {
  const week = { days: 7, top: [[5060, 700], [22, 70], [80, 3]] }, day = { days: 1, top: [[22, 25], [5060, 60], [80, 9], [23, 50]] };
  assert.deepEqual(feed.compareDays(week, day), { hours: 24, rows: [[22, 25, 10], [5060, 60, 100]] });      // 80 averages under one a day, 23 has no week
  assert.equal(feed.compareDays(week, undefined), undefined);
  assert.equal(feed.compareDays(undefined, day), undefined);
  assert.equal(feed.compareDays({ days: 7, top: [[443, 70]] }, day), undefined);
});

test("what changed is left out, and the 7-day panel stays, when the last 24 hours cannot be read or are an hour old", async () => {
  mode = "no-destportsDay";
  const { status, body } = await call();
  assert.equal(status, 200);
  assert.equal("changes" in body, false);
  assert.equal(body.ports.top.length, 3);
  assert.deepEqual(body.stale, ["portsDay"]);

  feed._reset(); mode = "ok";
  assert.ok((await call()).body.changes);
  mode = "no-destportsDay"; feed._age(59 * 60000);
  assert.ok((await call()).body.changes, "a copy under an hour old may stand in");
  feed._age(2 * 60000);
  assert.equal("changes" in (await call()).body, false, "after an hour it is no longer the last 24 hours");
});

test("up to 30 ports are read so that more can be compared, but only 15 are sent for the 7-day panel", async () => {
  const many = (scale) => Object.fromEntries(Array.from({ length: 40 }, (_, i) => [String(1000 + i), { total: (40 - i) * scale }]));
  answers = { destports: many(7000), destportsDay: many(1000) };
  const { body } = await call();
  assert.equal(body.ports.top.length, 15);
  assert.equal(body.changes.rows.length, 30);
  assert.ok(body.changes.rows.every(([, day, average]) => day === average));
});

test("unusable upstream answers are rejected piece by piece", () => {
  assert.throws(() => feed.parseAlerts({ alerts: [] }));
  assert.throws(() => feed.parseAlerts({ alerts: [{ country: "GB", targetCountry: "DE", dateCreated: "yesterday" }] }));
  assert.throws(() => feed.parseAlerts(null));
  assert.throws(() => feed.parseStats({ AlertsLastMinute: 5 }));
  assert.throws(() => feed.parseStats({ AlertsLast24Hours: 1, AlertsLastHour: 1, AlertsLast5Minutes: 1, AlertsLastMinute: "NaN" }));
  assert.throws(() => feed.parseTypes({ AlertCountPerType: [] }));
  assert.throws(() => feed.parseMonth([]));
  assert.throws(() => feed.parseMonth([{ date: "December", attacksPerCountry: [{ code: "GB", count: 1 }] }]));
  assert.throws(() => feed.parsePorts({}));
  assert.throws(() => feed.parseUrls("nope"));
  assert.throws(() => feed.parseTrend({ "2026-12-28 16:00:00": { comm_ratio_VoIP: 1 } }));
  assert.equal(feed.parseAlerts({ alerts: Array.from({ length: 50 }, () => ({ country: "GB", targetCountry: "DE", analyzerType: "Web", dateCreated: "2026-12-29 23:59:59" })) }).alerts.length, 35);
  assert.equal(feed.SAMPLE, 35);
  assert.equal(feed.BATCH, 175);
  assert.equal(feed.ALERT_ROUNDS, 5);
  assert.equal(feed.POLL_SECONDS, 20);
  assert.equal(feed.count("12.6"), 13);
  for (const bad of [-1, NaN, Infinity, "", " ", "x", null, undefined, true, [5], {}]) assert.equal(feed.count(bad), null);
});

test("through the adapter: status, body and Cache-Control are passed on unchanged", async () => {
  const fn = adapt("attackmap", feed);
  const ok = {};
  await fn(ok, {});
  assert.equal(ok.res.status, 200);
  assert.equal(ok.res.headers["Cache-Control"], "public, max-age=20");
  assert.equal(ok.res.headers["Content-Type"], "application/json; charset=utf-8");
  assert.equal(JSON.parse(ok.res.body).recorded, false);
  feed._reset();
  mode = "fail";
  const down = {};
  await fn(down, {});
  assert.equal(down.res.status, 502);
  assert.deepEqual(JSON.parse(down.res.body), { error: "upstream unavailable" });
});

/* ---------- Cloudflare Radar: the optional "radar" key ---------- */

test("radar parsers: good rows become codes and percentages, largest first, with the period", () => {
  assert.deepEqual(feed.parseRadarPairs(RAW.radarPairs), { from: "2026-12-22", to: "2026-12-29", pairs: RADAR_FEED.pairs });
  assert.deepEqual(feed.parseRadarOrigins(RAW.radarOrigins), RADAR_FEED.origins);
  assert.deepEqual(feed.parseRadarDdosTargets(RAW.radarDdos), RADAR_FEED.ddosTargets);
  // Out of order, numbers as well as numeric strings, more than 2 decimals: sorted and rounded.
  assert.deepEqual(feed.parseRadarOrigins(radarAnswer([origin("ID", 4.5, 3), origin("US", "23.199", 1), origin("CN", "6.3049", 2)])), [["US", 23.2], ["CN", 6.3], ["ID", 4.5]]);
  // List limits: 60 routes, 10 origins, 20 DDoS targets, and the largest are the ones kept.
  const many = (make) => radarAnswer(CODES.slice(0, 70).map((c, i) => make(c, String(i + 1), 70 - i)));
  const routes = feed.parseRadarPairs(many((c, value, rank) => route(c, "GB", value, rank))).pairs;
  assert.equal(routes.length, 60);
  assert.deepEqual(routes[0], [CODES[69], "GB", 70]);
  assert.deepEqual(routes[59], [CODES[10], "GB", 11]);
  assert.equal(feed.parseRadarOrigins(many(origin)).length, 10);
  assert.equal(feed.parseRadarDdosTargets(many(target)).length, 20);
  // A second row for the same countries is dropped; the larger one stays.
  assert.deepEqual(feed.parseRadarPairs(radarAnswer([route("NG", "GB", "3", 1), route("NG", "GB", "11", 2), route("GB", "NG", "2", 3)])).pairs, [["NG", "GB", 11], ["GB", "NG", 2]]);
  assert.deepEqual(feed.parseRadarDdosTargets(radarAnswer([target("GB", "15.6", 1), target("US", "49", 2), target("GB", "1", 3)])), [["US", 49], ["GB", 15.6]]);
  assert.equal(feed.RADAR_SOURCE, "Cloudflare Radar");
  assert.equal(feed.RADAR_DAYS, 7);
});

test("radar parsers: rows with a bad code or a bad value are dropped", () => {
  // RAW.radarPairs carries, as codes: a script tag, lower case, "T1", three letters and null; as values: text,
  // one that rounds to 0, a negative, one over 100 and null; and two entries that are not rows at all.
  const { pairs } = feed.parseRadarPairs(RAW.radarPairs);
  assert.equal(pairs.length, 6);
  assert.ok(pairs.every((r) => r.length === 3 && /^[A-Z]{2}$/.test(r[0]) && /^[A-Z]{2}$/.test(r[1]) && typeof r[2] === "number" && r[2] > 0 && r[2] <= 100));
  for (const bad of ["gb", "GBR", "G", "", "T1", "<s", 44, null, undefined, ["GB"]]) {
    assert.throws(() => feed.parseRadarOrigins(radarAnswer([origin(bad, "5", 1)])), /unusable/);
    assert.deepEqual(feed.parseRadarOrigins(radarAnswer([origin(bad, "5", 1), origin("US", "4", 2)])), [["US", 4]]);
  }
  for (const bad of ["abc", "", " ", "-1", "0", 0, "0.004", "100.01", 101, null, undefined, true, [5], {}, NaN, Infinity, "Infinity"]) {
    assert.equal(feed.share(bad), null);
    assert.throws(() => feed.parseRadarDdosTargets(radarAnswer([target("GB", bad, 1)])), /unusable/);
  }
  assert.equal(feed.share("11.023411"), 11.02);
  assert.equal(feed.share(7.899), 7.9);
  assert.equal(feed.share("0.005"), 0.01);
  assert.equal(feed.share(100), 100);
});

test("radar parsers: success not true, no top_0 list or no usable row is unusable", () => {
  const good = [route("NG", "GB", "11", 1)];
  const unusable = [null, undefined, "text", 5, [], {}, { success: true }, { success: true, result: null }, { success: true, result: {} },
    { success: true, result: { top_0: "rows" } }, { success: true, result: { top_0: {} } }, radarAnswer([]), radarAnswer(["junk", null, 5, []]),
    { ...radarAnswer(good), success: false }, { ...radarAnswer(good), success: "true" }, { ...radarAnswer(good), success: 1 },
    { success: false, errors: [{ code: 10000, message: "Authentication error" }], messages: [], result: null }];
  for (const parse of [feed.parseRadarPairs, feed.parseRadarOrigins, feed.parseRadarDdosTargets, feed.parseRadarUk]) {
    for (const raw of unusable) assert.throws(() => parse(raw), /unusable/);
    assert.ok(parse(radarAnswer(good)));
  }
  // An answer of the wrong kind: origin rows have no target code.
  assert.throws(() => feed.parseRadarPairs(RAW.radarOrigins), /unusable/);
  assert.throws(() => feed.parseRadarDdosTargets(RAW.radarOrigins), /unusable/);
});

test("radar period: UTC dates from meta.dateRange, or the 7 days up to today when it cannot be read", () => {
  const now = Date.parse("2027-01-03T10:00:00Z");
  const period = (meta) => { const { from, to } = feed.parseRadarPairs(radarAnswer([route("NG", "GB", "11", 1)], meta), now); return from + " to " + to; };
  assert.equal(period(undefined), "2026-12-22 to 2026-12-29");      // the range radarAnswer states by default
  assert.equal(period({ dateRange: [{ startTime: "2026-12-28T00:00:00Z", endTime: "2027-01-04T00:00:00Z" }] }), "2026-12-28 to 2027-01-04");
  assert.equal(period({ dateRange: [{ startTime: "2026-12-22T23:30:00-02:00", endTime: "2026-12-29T23:30:00.000-02:00" }] }), "2026-12-23 to 2026-12-30");
  for (const meta of [null, {}, { dateRange: [] }, { dateRange: "7d" }, { dateRange: [null] }, { dateRange: [{ startTime: "yesterday", endTime: "today" }] },
    { dateRange: [{ startTime: "2026-12-22T17:15:00Z" }] }, { dateRange: [{ startTime: "2026-12-29T00:00:00Z", endTime: "2026-12-22T00:00:00Z" }] },
    { dateRange: [{ startTime: 1797959700000, endTime: 1798564500000 }] }, { dateRange: [{ startTime: "2026-13-45T00:00:00Z", endTime: "2026-12-29T00:00:00Z" }] },
    { dateRange: [{ startTime: "22 December 2026", endTime: "29 December 2026" }] }]) {
    assert.equal(period(meta), "2026-12-27 to 2027-01-03", JSON.stringify(meta));
  }
});

test("the UK piece is used only when every row has the UK as its target", () => {
  assert.deepEqual(feed.parseRadarUk(RAW.radarUk), RADAR_FEED.ukSources);
  // location=GB filtered by origin: no row is aimed at the UK. A valid answer with nothing in it, not a failure.
  assert.deepEqual(feed.parseRadarUk(radarAnswer([route("GB", "US", "40", 1), route("GB", "DE", "10", 2)])), []);
  // Filtered by origin, with UK to UK among the rows: 30% of the attacks from the UK is not a share of the attacks on it.
  assert.deepEqual(feed.parseRadarUk(radarAnswer([route("GB", "US", "40", 1), route("GB", "GB", "30", 2)])), []);
  // The filter was ignored: worldwide routes, two of them aimed at the UK.
  assert.deepEqual(feed.parseRadarUk(RAW.radarPairs), []);
  assert.equal(feed.parseRadarUk(radarAnswer(CODES.slice(0, 12).map((c, i) => route(c, "GB", String(20 - i), i + 1)))).length, 10);
  assert.throws(() => feed.parseRadarUk(radarAnswer([])), /unusable/);
  // An empty UK piece leaves ukSources out; no routes means no radar at all.
  const pairs = feed.parseRadarPairs(RAW.radarPairs);
  assert.deepEqual(feed.radarBlock({ pairs, uk: [] }, false), { source: "Cloudflare Radar", days: 7, from: "2026-12-22", to: "2026-12-29", pairs: RADAR_FEED.pairs });
  assert.deepEqual(feed.radarBlock({ pairs, origins: RADAR_FEED.origins, ddosTargets: RADAR_FEED.ddosTargets, uk: RADAR_FEED.ukSources }, true), { ...RADAR_FEED, stale: true });
  assert.equal(feed.radarBlock({ origins: RADAR_FEED.origins, uk: RADAR_FEED.ukSources }, true), undefined);
});

test("radar is off unless ATTACKMAP_RADAR_TOKEN is set and well formed: no calls, no radar key", async () => {
  const off = async (token) => {
    feed._reset(); calls = [];
    if (token === undefined) delete process.env.ATTACKMAP_RADAR_TOKEN; else process.env.ATTACKMAP_RADAR_TOKEN = token;
    const { status, body } = await call();
    assert.equal(status, 200);
    assert.equal("radar" in body, false, "radar key with token " + JSON.stringify(token));
    assert.equal(calls.length, 12);
    assert.equal(radarCalls().length, 0);
    assert.ok(calls.every((c) => !("Authorization" in c.headers)));
  };
  await off(undefined);
  for (const bad of ["", " ", "short", "x".repeat(19), "x".repeat(201), TOKEN + " " + TOKEN, TOKEN + "\r\nX-Injected: 1", TOKEN.slice(0, 24) + "\n" + TOKEN.slice(24),
    TOKEN + ".", TOKEN + "/", TOKEN + "=", "Bearer " + TOKEN, TOKEN + "\u00e9", "\"" + TOKEN + "\""]) await off(bad);
  // A well-formed token switches it on. Spaces or a line break around it (a careless paste) are ignored.
  for (const good of [TOKEN, "  " + TOKEN + "\n", "x".repeat(20), "x".repeat(200), "A_b-9".repeat(8)]) {
    feed._reset(); calls = [];
    process.env.ATTACKMAP_RADAR_TOKEN = good;
    const on = await call();
    assert.deepEqual(on.body.radar, RADAR_FEED);
    assert.equal(radarCalls().length, 4);
    assert.ok(radarCalls().every((c) => c.headers.Authorization === "Bearer " + good.trim()));
  }
  // Switched off again while good copies are held: they are not served, and nothing more is asked for.
  const before = radarCalls().length;
  delete process.env.ATTACKMAP_RADAR_TOKEN;
  clock = 2 * HOUR;
  const after = await call();
  assert.equal(after.status, 200);
  assert.equal("radar" in after.body, false);
  assert.equal(radarCalls().length, before);
});

test("with a token: four Radar calls to Cloudflare, the token in the Authorization header and nowhere else", async () => {
  process.env.ATTACKMAP_RADAR_TOKEN = TOKEN;
  const { status, headers, body } = await call();
  assert.equal(status, 200);
  assert.equal(headers["Cache-Control"], "public, max-age=20");
  assert.deepEqual(Object.keys(body).sort(), ["batches", "capturedAt", "changes", "lagSeconds", "month", "pollSeconds", "ports", "radar", "recorded", "schema", "source", "stats", "trend", "types", "urls"]);
  assert.deepEqual(body.radar, RADAR_FEED);
  assert.equal(body.schema, 1);
  assert.equal(calls.length, 16);
  assert.deepEqual(radarCalls().map((c) => c.url).sort(), [
    CLOUDFLARE + "attacks/layer7/top/attacks?dateRange=7d&limit=50&limitDirection=TARGET&limitPerLocation=10&format=json",
    CLOUDFLARE + "attacks/layer7/top/attacks?dateRange=7d&location=GB&limit=10&limitDirection=TARGET&limitPerLocation=10&format=json",
    CLOUDFLARE + "attacks/layer7/top/locations/origin?dateRange=7d&limit=10&format=json",
    CLOUDFLARE + "attacks/layer7/top/locations/target?dateRange=7d&limit=20&mitigationProduct=DDOS&format=json",
  ]);
  for (const c of calls) {
    assert.equal(c.headers["User-Agent"], "GOV Assured attack map (+https://www.govassured.com)");
    assert.equal(c.headers.Accept, "application/json");
    assert.equal(c.headers.Authorization, c.radar ? "Bearer " + TOKEN : undefined, c.url);
    assert.equal(c.redirect, c.radar ? "error" : undefined, "a call that carries the token must not follow a redirect");
    assert.ok(!c.url.includes(TOKEN), "the token must never be in a URL");
    assert.ok(c.radar || c.url.startsWith("https://api.sicherheitstacho.eu/alert/"));
  }
  assert.ok(!JSON.stringify([body, headers]).includes(TOKEN));
});

test("ATTACKMAP_RADAR_UPSTREAM is honoured only when it points at this machine", async () => {
  process.env.ATTACKMAP_RADAR_TOKEN = TOKEN;
  const baseFor = async (override) => {
    feed._reset(); calls = [];
    process.env.ATTACKMAP_RADAR_UPSTREAM = override;
    await call();
    assert.equal(radarCalls().length, 4, override);
    const bases = new Set(radarCalls().map((c) => c.url.slice(0, c.url.indexOf("attacks/layer7/"))));
    assert.equal(bases.size, 1, override);
    // Wherever Radar's calls went, Telekom's did not move, and they never carry the token.
    assert.ok(calls.filter((c) => !c.radar).every((c) => c.url.startsWith("https://api.sicherheitstacho.eu/alert/") && !("Authorization" in c.headers)));
    return [...bases][0];
  };
  assert.equal(await baseFor("http://127.0.0.1:8787/radar"), "http://127.0.0.1:8787/radar/");
  assert.equal(await baseFor("http://localhost:8787/radar/"), "http://localhost:8787/radar/");
  assert.equal(await baseFor("http://[::1]:8787"), "http://[::1]:8787/");
  assert.equal(await baseFor(" https://LOCALHOST/client/v4/radar?x=1#y "), "https://localhost/client/v4/radar/");
  for (const refused of ["https://radar.example.test/", "https://api.cloudflare.com.example.test/client/v4/radar/", "http://127.0.0.1.example.test/", "http://localhost.example.test/",
    "http://127.0.0.1:80@example.test/", "http://localhost@example.test/", "http://user:pw@localhost/", "http://example.test/#@localhost/", "http://example.test/?localhost",
    "http://example.test/localhost/", "http://192.168.1.10/", "http://10.0.0.1/", "http://0.0.0.0/", "http://[::ffff:127.0.0.1]/", "http://localhost./",
    "ftp://localhost/", "file:///localhost/", "//localhost/radar/", "localhost:8787/radar/", "127.0.0.1", "not a url", ""]) {
    assert.equal(await baseFor(refused), CLOUDFLARE, refused);
  }
});

test("a Radar failure never causes a 502 and never marks the main feed stale; radar is just left out", async () => {
  process.env.ATTACKMAP_RADAR_TOKEN = TOKEN;
  for (const failing of ["no-radar", "radar-bad-status", "no-radarPairs"]) {
    feed._reset(); calls = []; answers = {}; mode = failing;
    const { status, headers, body } = await call();
    assert.equal(radarCalls().length, 4, failing);
    assert.equal(status, 200, failing);
    assert.equal(headers["Cache-Control"], "public, max-age=20");
    assert.equal("radar" in body, false, failing);
    assert.equal(body.stale, undefined, failing);
    assert.equal(body.batches[0].alerts.length, 6);
    assert.equal(body.ports.top.length, 3);
  }
  // Answers that parse as JSON but are not usable count as failures too.
  feed._reset(); mode = "ok";
  answers = { radarPairs: { success: false, errors: [{ code: 10000, message: "Authentication error" }], result: null } };
  const refused = await call();
  assert.equal(refused.status, 200);
  assert.equal("radar" in refused.body, false);
  assert.equal(refused.body.stale, undefined);
  // An optional piece failing: the rest of radar still goes out. Nothing old is standing in, so nothing is stale.
  feed._reset(); answers = {}; mode = "no-radarDdos";
  const partial = await call();
  const { ddosTargets, ...withoutDdos } = RADAR_FEED;
  assert.equal(ddosTargets.length, 3);
  assert.deepEqual(partial.body.radar, withoutDdos);
  assert.equal(partial.body.stale, undefined);
  // The UK answer is not about attacks on the UK: valid, empty, and cached like any good answer.
  feed._reset(); calls = []; mode = "ok";
  answers = { radarUk: radarAnswer([route("GB", "US", "40", 1), route("GB", "GB", "30", 2)]) };
  const { ukSources, ...withoutUk } = RADAR_FEED;
  assert.equal(ukSources.length, 4);
  assert.deepEqual((await call()).body.radar, withoutUk);
  clock = 30 * MIN;
  assert.deepEqual((await call()).body.radar, withoutUk);
  assert.equal(radarCalls().filter((c) => c.key === "radarUk").length, 1, "an empty UK answer is kept for the hour, not retried as a failure");
  // Radar cannot rescue the map: with Telekom down there is still nothing to draw.
  feed._reset(); answers = {}; clock = 0; mode = "no-alerts";
  assert.equal((await call()).status, 502);
});

test("radar.stale: while Cloudflare is failing a copy up to 24 hours old stands in, and says so", async () => {
  process.env.ATTACKMAP_RADAR_TOKEN = TOKEN;
  const good = await call();
  assert.deepEqual(good.body.radar, RADAR_FEED);
  clock = 2 * HOUR;      // the hour is up and Cloudflare is down
  mode = "no-radar";
  const old = await call();
  assert.equal(old.status, 200);
  assert.deepEqual(old.body.radar, { ...RADAR_FEED, stale: true });
  assert.equal(old.body.stale, undefined, "Telekom's pieces are fresh, so the main feed is not stale");
  clock = 3 * HOUR;      // one failing piece is enough
  mode = "no-radarOrigins";
  assert.deepEqual((await call()).body.radar, { ...RADAR_FEED, stale: true });
  clock = 4 * HOUR;
  mode = "ok";
  assert.deepEqual((await call()).body.radar, RADAR_FEED);
  clock = 27 * HOUR;     // 23 hours after the last good answer
  mode = "radar-bad-status";
  assert.deepEqual((await call()).body.radar, { ...RADAR_FEED, stale: true });
  clock = 29 * HOUR;     // 25 hours after it: too old to show
  const gone = await call();
  assert.equal(gone.status, 200);
  assert.equal("radar" in gone.body, false);
  assert.equal(gone.body.stale, undefined);
});

test("each Radar piece is asked for once an hour, and after a failure not again for 10 minutes", async () => {
  process.env.ATTACKMAP_RADAR_TOKEN = TOKEN;
  const together = await Promise.all([call(), call(), call()]);
  assert.ok(together.every((r) => r.status === 200 && r.body.radar.pairs.length === 6));
  assert.equal(radarCalls().length, 4, "requests that arrive together share the calls");
  for (const minutes of [1, 15, 30, 45, 59]) {
    clock = minutes * MIN;
    assert.deepEqual((await call()).body.radar, RADAR_FEED);
  }
  assert.equal(radarCalls().length, 4, "nothing more inside the hour");
  assert.ok(calls.length >= 12 + 5 * 2, "while Telekom's pieces were refreshed as usual");
  clock = 61 * MIN;
  await call();
  assert.equal(radarCalls().length, 8);
  for (const key of RADAR_KEYS) assert.equal(radarCalls().filter((c) => c.key === key).length, 2, key);
  mode = "no-radar";
  clock = 122 * MIN;
  await call();
  assert.equal(radarCalls().length, 12);
  clock = 131 * MIN;
  await call();
  assert.equal(radarCalls().length, 12, "a failed piece is left alone for 10 minutes");
  clock = 133 * MIN;
  await call();
  assert.equal(radarCalls().length, 16);
});

test("from Radar only codes, percentages and dates leave the function, and nothing is ever logged", async () => {
  process.env.ATTACKMAP_RADAR_TOKEN = TOKEN;
  const logged = [], real = {};
  for (const m of ["log", "info", "warn", "error", "debug", "trace"]) { real[m] = console[m]; console[m] = (...args) => { logged.push(m + ": " + args.join(" ")); }; }
  try {
    const ok = await call();
    assert.deepEqual(ok.body.radar, RADAR_FEED);
    const text = JSON.stringify(ok);
    for (const secret of [TOKEN, "Bearer", "Authorization", "Origin ", "Target ", "CountryName", "Alpha2", "<script", "alert(", "lastUpdated", "PERCENTAGE", "rank", "11.023411"]) {
      assert.ok(!text.includes(secret), "output contains " + secret);
    }
    feed._reset();
    mode = "no-radar";      // the stand-in's error quotes the request headers, token included
    const down = await call();
    assert.equal(down.status, 200);
    assert.ok(!JSON.stringify(down).includes(TOKEN));
    feed._reset();
    mode = "fail";
    const dead = await call();
    assert.equal(dead.status, 502);
    assert.deepEqual(dead.body, { error: "upstream unavailable" });
    const fn = adapt("attackmap", feed), context = {};
    await fn(context, {});
    assert.ok(!JSON.stringify(context.res).includes(TOKEN));
  } finally {
    for (const m of Object.keys(real)) console[m] = real[m];
  }
  assert.deepEqual(logged, []);
});
