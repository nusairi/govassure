// Live attack map feed (/api/attackmap). A reduced copy of Deutsche Telekom Security's public
// Sicherheitstacho honeypot API, so that browsers never call it directly.
//
// What leaves this function is deliberately small: two country codes, Telekom's category name and a port
// number for each sampled alert, plus aggregate counts. An alert's requestString can hold the usernames,
// passwords and raw exploit strings that were typed at the honeypots. It is read only to find a port
// ("Attack on 1433/tcp") and is never forwarded, stored or logged. Coordinates are dropped. Alert ids are
// used only to drop repeats while several upstream answers are joined, and are not forwarded, stored or logged.
// Nothing here writes to the console, so nothing from upstream can reach the function logs.
//
// The feed can also carry "radar": Cloudflare Radar's 7-day figures for attacks that Cloudflare blocked on its
// customers' real websites, reduced to country codes, percentages and two dates. That part is off unless the
// app setting ATTACKMAP_RADAR_TOKEN holds a Cloudflare API token. The token goes to Cloudflare in the
// Authorization header and nowhere else: it is never put in a URL, a response, an error or a log.
const DEFAULT_UPSTREAM = "https://api.sicherheitstacho.eu/alert/";
const USER_AGENT = "GOV Assured attack map (+https://www.govassured.com)";
const SOURCE = "Deutsche Telekom Security, Sicherheitstacho";
const TIMEOUT_MS = 5000;
const LAG_SECONDS = 60;   // Telekom publishes alerts about a minute after they happen
const POLL_SECONDS = 20;  // how often the page should ask again; matches the alerts and counters cache below
const SAMPLE = 35;        // Telekom returns at most this many alerts in one answer, even if more are asked for
const ALERT_ROUNDS = 5;   // answers joined into one batch, so a 20-second update still carries about 175 real alerts
const BATCH = SAMPLE * ALERT_ROUNDS;
const ALERT_GAP_MS = 1000; // pause between those answers, so the next one can hold newer alerts
const SHOWN_PORTS = 15;   // ports sent for the 7-day panel; up to 30 are read, so that more can be compared
const SEC = 1000, MIN = 60 * SEC, HOUR = 60 * MIN, DAY = 24 * HOUR;
const TREND_VALUES = ["VoIP", "Remote Administration", "Database", "Web", "File Sharing"];
const URL_OK = /^\/[A-Za-z0-9._\-\/]{1,48}$/;
const URL_IGNORE = new Set(["/", "/favicon.ico", "/robots.txt", "/sitemap.xml", "/login", "/contact", "/.well-known/security.txt"]);
const RADAR_UPSTREAM = "https://api.cloudflare.com/client/v4/radar/";
const RADAR_SOURCE = "Cloudflare Radar";
const RADAR_DAYS = 7;     // every Radar figure is a total over this many days
const RADAR_TOKEN_OK = /^[A-Za-z0-9_-]{20,200}$/;
const RADAR_LOCAL = new Set(["localhost", "127.0.0.1", "[::1]"]);
const ORIGIN = "originCountryAlpha2", TARGET = "targetCountryAlpha2";

// One entry per upstream call.
//   ttl    how long a good answer is reused before asking again
//   keep   how long the last good answer may stand in (the piece is named in `stale`) while upstream is failing
//   retry  the pause before asking again after a failure, so a struggling upstream is not hammered
// Radar's figures are 7-day totals, so an hour between calls is plenty. `radar` marks the pieces that go to
// Cloudflare with the token; they are skipped altogether while Radar is switched off.
const RADAR = { radar: true, ttl: HOUR, keep: DAY, retry: 10 * MIN };
const RADAR_TOP = "attacks/layer7/top/";
const PIECES = {
  alerts: { ttl: 20 * SEC, keep: 10 * MIN, retry: 20 * SEC, path: () => "retrieveAlertsJson?ci=-1&topx=" + SAMPLE, parse: parseAlerts },
  stats: { ttl: 20 * SEC, keep: 10 * MIN, retry: 20 * SEC, path: () => "retrieveAlertStats?ci=-1", parse: parseStats },
  types: { ttl: 30 * SEC, keep: 10 * MIN, retry: 15 * SEC, path: () => "retrieveAlertsCountWithType?ci=-1&time=1", parse: parseTypes },
  month: { ttl: 15 * MIN, keep: 6 * HOUR, retry: MIN, path: () => "topCountriesAttacks?ci=-1", parse: parseMonth },
  ports: { ttl: 15 * MIN, keep: 6 * HOUR, retry: MIN, path: () => "tops?type=destports&topx=30&days=7", parse: parsePorts },
  // "The last 24 hours" is only true of a fresh copy, so an old one is dropped after an hour.
  portsDay: { ttl: 15 * MIN, keep: HOUR, retry: MIN, path: () => "tops?type=destports&topx=30&days=1", parse: parsePortsDay },
  urls: { ttl: 15 * MIN, keep: 6 * HOUR, retry: MIN, path: () => "tops?type=urls&topx=30&days=1", parse: parseUrls },
  trend: { ttl: 15 * MIN, keep: 6 * HOUR, retry: MIN, path: trendPath, parse: parseTrend },
  radarPairs: { ...RADAR, path: () => RADAR_TOP + "attacks?dateRange=" + RADAR_DAYS + "d&limit=50&limitDirection=TARGET&limitPerLocation=10&format=json", parse: parseRadarPairs },
  radarOrigins: { ...RADAR, path: () => RADAR_TOP + "locations/origin?dateRange=" + RADAR_DAYS + "d&limit=10&format=json", parse: parseRadarOrigins },
  radarDdosTargets: { ...RADAR, path: () => RADAR_TOP + "locations/target?dateRange=" + RADAR_DAYS + "d&limit=20&mitigationProduct=DDOS&format=json", parse: parseRadarDdosTargets },
  radarUk: { ...RADAR, path: () => RADAR_TOP + "attacks?dateRange=" + RADAR_DAYS + "d&location=GB&limit=10&limitDirection=TARGET&limitPerLocation=10&format=json", parse: parseRadarUk },
};
// The page cannot draw anything without these two. The other pieces only fill side panels, so a
// response still goes out (with an empty panel, and the piece named in "stale") when one of them has never loaded.
// The Radar pieces are never core: without them the feed simply has no "radar" key.
const CORE = ["alerts", "stats"];
const EMPTY = {
  types: {},
  month: { label: "", sources: [], targets: [] },
  ports: { days: 7, top: [] },
  urls: { days: 1, top: [] },
  trend: { from: "", stepHours: 1, series: {} },
};

function base() {
  const raw = String(process.env.ATTACKMAP_UPSTREAM || "").trim();
  const url = /^https?:\/\/[^\s]+$/i.test(raw) ? raw : DEFAULT_UPSTREAM;
  return url.endsWith("/") ? url : url + "/";
}
// Radar is off unless ATTACKMAP_RADAR_TOKEN looks like a Cloudflare API token. "" means off.
function radarToken() {
  const raw = String(process.env.ATTACKMAP_RADAR_TOKEN || "").trim();
  return RADAR_TOKEN_OK.test(raw) ? raw : "";
}
// ATTACKMAP_RADAR_UPSTREAM exists for tests. It is honoured only when it points at this machine, so the token
// can never be sent to any host but Cloudflare's. The base is rebuilt from the parsed address, not the raw text.
function radarBase() {
  let u;
  try { u = new URL(String(process.env.ATTACKMAP_RADAR_UPSTREAM || "").trim()); } catch { return RADAR_UPSTREAM; }
  if (!/^https?:$/.test(u.protocol) || !RADAR_LOCAL.has(u.hostname) || u.username || u.password) return RADAR_UPSTREAM;
  const url = u.origin + u.pathname;
  return url.endsWith("/") ? url : url + "/";
}

/* ---------- Checks: everything from upstream is coerced to a known type and range ---------- */

// A finite, non-negative number (numeric strings accepted), rounded. Anything else is null.
function count(v) {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
}
// A percentage above 0 and at most 100 (numeric strings accepted: Cloudflare sends "11.023411"), rounded to
// 2 decimals. Anything else, and anything that rounds to 0, is null.
function share(v) {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
  if (typeof n !== "number" || !Number.isFinite(n) || n <= 0 || n > 100) return null;
  return Math.round(n * 100) / 100 || null;
}
// ISO 3166-1 alpha-2 in capitals, or "??" for anything else (Telekom sends "Un" for unknown).
function code(v) {
  return typeof v === "string" && /^[A-Z]{2}$/.test(v) ? v : "??";
}
// A Telekom category such as "Remote Administration" or "SSH/console"; null if it is not plain text.
function category(v) {
  const s = typeof v === "string" ? v.trim() : "";
  return /^[A-Za-z0-9][A-Za-z0-9 /&.+-]{0,39}$/.test(s) ? s : null;
}
// The only thing ever taken from a requestString: a port number such as "1433/tcp". 0 means none.
function portFrom(requestString) {
  const m = typeof requestString === "string" ? /(?:^|\D)(\d{1,5})\/(?:tcp|udp)\b/.exec(requestString.slice(0, 512)) : null;
  const n = m ? Number(m[1]) : 0;
  return n >= 1 && n <= 65535 ? n : 0;
}
function plainObject(v) {
  return v && typeof v === "object" && !Array.isArray(v) ? v : null;
}

/* ---------- Parsers: one per upstream answer. Each throws when the answer is unusable ---------- */

// {"alerts":[{analyzerType, country, targetCountry, dateCreated, requestString, id, ...}]}
//   -> {"t":"15:53:05","alerts":[["BR","IN","Remote Administration",0], ...]}
// t is the newest dateCreated in the batch (UTC), so two answers with the same alerts share a t.
// ids stay beside the rows only long enough to join several answers, and are not part of the returned batch.
function readAlerts(raw) {
  const list = raw && Array.isArray(raw.alerts) ? raw.alerts.slice(0, SAMPLE) : [];
  const rows = [];
  let newest = "";
  for (const a of list) {
    if (!plainObject(a)) continue;
    const when = typeof a.dateCreated === "string" ? /^(\d{4}-\d{2}-\d{2})[T ]((?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d)/.exec(a.dateCreated) : null;
    if (when && when[1] + when[2] > newest) newest = when[1] + when[2];
    const id = typeof a.id === "string" || typeof a.id === "number" ? String(a.id) : "";
    const alert = [code(a.country), code(a.targetCountry), category(a.analyzerType) || "Unclassified", portFrom(a.requestString)];
    rows.push({ key: id || ("row:" + (when ? when[1] + when[2] : "") + ":" + alert.join("|")), alert });
  }
  if (!rows.length || !newest) throw new Error("alerts: unusable");
  return { newest, rows };
}
function parseAlerts(raw) {
  const parsed = readAlerts(raw);
  return { t: parsed.newest.slice(10), alerts: parsed.rows.map((row) => row.alert) };
}
function alertGapMs() {
  const n = Number(process.env.ATTACKMAP_ALERT_GAP_MS);
  return Number.isFinite(n) && n >= 0 && n <= 5000 ? n : ALERT_GAP_MS;
}
function sleep(ms) {
  return ms ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve();
}
// Telekom caps one answer at SAMPLE alerts. Join several real answers, drop repeats by id, and never keep the id.
async function loadAlerts() {
  const seen = new Set();
  const alerts = [];
  let newest = "";
  for (let i = 0; i < ALERT_ROUNDS && alerts.length < BATCH; i++) {
    if (i) await sleep(alertGapMs());
    let parsed;
    try {
      parsed = readAlerts(await fetchJson(base() + PIECES.alerts.path()));
    } catch (err) {
      if (!alerts.length) throw err;
      break;      // keep the real alerts already collected
    }
    if (parsed.newest > newest) newest = parsed.newest;
    for (const row of parsed.rows) {
      if (alerts.length >= BATCH) break;
      if (seen.has(row.key)) continue;
      seen.add(row.key);
      alerts.push(row.alert);
    }
  }
  if (!alerts.length || !newest) throw new Error("alerts: unusable");
  return { t: newest.slice(10), alerts };
}

// {"AlertsLast24Hours":…,"AlertsLastHour":…,"AlertsLast5Minutes":…,"AlertsLastMinute":…}
function parseStats(raw) {
  const r = plainObject(raw) || {};
  const stats = { minute: count(r.AlertsLastMinute), fiveMinutes: count(r.AlertsLast5Minutes), hour: count(r.AlertsLastHour), day: count(r.AlertsLast24Hours) };
  if (Object.values(stats).some((n) => n === null)) throw new Error("stats: unusable");
  return stats;
}

// {"AlertCountPerType":{"Unclassified":26091,"VoIP":25196},"AlertCountTotal":61131} -> {"Unclassified":26091,"VoIP":25196}
function parseTypes(raw) {
  const per = plainObject(raw && raw.AlertCountPerType);
  const rows = [];
  for (const [k, v] of Object.entries(per || {})) {
    const name = category(k), n = count(v);
    if (name && n !== null) rows.push([name, n]);
  }
  if (!rows.length) throw new Error("types: unusable");
  rows.sort((a, b) => b[1] - a[1]);
  return Object.fromEntries(rows.slice(0, 24));
}

// [{"attacksPerCountry":[{"code":"NL","count":888216755}],"attacksToTargetCountry":[…],"date":"2026-12"}]
// A row with a bad code keeps its place as "??", so the ranks of the rows below it do not shift.
function countryRows(list) {
  const rows = [];
  for (const e of Array.isArray(list) ? list : []) {
    const n = count(e && e.count);
    if (n !== null) rows.push([code(e.code), n]);
  }
  rows.sort((a, b) => b[1] - a[1]);
  return rows.slice(0, 10);
}
function parseMonth(raw) {
  const months = (Array.isArray(raw) ? raw : []).filter((m) => plainObject(m) && typeof m.date === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(m.date));
  months.sort((a, b) => (a.date < b.date ? 1 : -1));
  const m = months[0];
  const sources = m ? countryRows(m.attacksPerCountry) : [], targets = m ? countryRows(m.attacksToTargetCountry) : [];
  if (!sources.length && !targets.length) throw new Error("month: unusable");
  return { label: m.date, sources, targets };
}

// {"22":{"2026-12-22 12:00:00":11843,"total":32920951}} -> [[22,32920951]], largest first
function totals(raw, cleanKey) {
  const rows = [];
  for (const [k, v] of Object.entries(plainObject(raw) || {})) {
    const key = cleanKey(k), n = count(v && v.total);
    if (key !== null && n !== null) rows.push([key, n]);
  }
  return rows.sort((a, b) => b[1] - a[1]);
}
function portTotals(raw) {
  const top = totals(raw, (k) => (/^\d{1,5}$/.test(k) && Number(k) >= 1 && Number(k) <= 65535 ? Number(k) : null)).slice(0, 30);
  if (!top.length) throw new Error("ports: unusable");
  return top;
}
function parsePorts(raw) { return { days: 7, top: portTotals(raw) }; }
function parsePortsDay(raw) { return { days: 1, top: portTotals(raw) }; }
// What changed: [port, alerts in the last 24 hours, alerts on an average day this week], for every port in both
// lists. The page decides what is worth showing. Without both lists there is nothing to compare: undefined.
function compareDays(week, day) {
  if (!week || !day) return undefined;
  const average = new Map(week.top.map(([port, n]) => [port, Math.round(n / week.days)]));
  const rows = day.top.filter(([port]) => average.get(port) > 0).map(([port, n]) => [port, n, average.get(port)]);
  return rows.length ? { hours: 24, rows } : undefined;
}
// Paths are typed by attackers, so only short paths made of plain URL characters are kept, and common
// harmless paths are ignored.
function parseUrls(raw) {
  if (!plainObject(raw)) throw new Error("urls: unusable");
  return { days: 1, top: totals(raw, (k) => (URL_OK.test(k) && !URL_IGNORE.has(k) ? k : null)).slice(0, 12) };
}

// {"2026-12-28 16:00:00":{"comm_ratio_VoIP":981.2,"comm_ratio_Web":173.4,…}} -> one rounded series per category.
// Field names are matched loosely ("comm_ratio_Remote Administration", "comm_ratio_Remote_Administration").
function parseTrend(raw) {
  const r = plainObject(raw) || {};
  const hours = Object.keys(r).filter((k) => /^\d{4}-\d{2}-\d{2} \d{2}:00:00$/.test(k) && plainObject(r[k])).sort().slice(0, 24);
  const squash = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");
  const series = {};
  for (const name of TREND_VALUES) {
    const want = "commratio" + squash(name);
    let seen = 0;
    const points = hours.map((hour) => {
      for (const [field, v] of Object.entries(r[hour])) {
        if (squash(field) !== want) continue;
        const n = count(v);
        if (n !== null) { seen++; return n; }
      }
      return 0;
    });
    if (seen) series[name] = points;
  }
  if (hours.length < 2 || !Object.keys(series).length) throw new Error("trend: unusable");
  return { from: hours[0].replace(" ", "T") + "Z", stepHours: 1, series };
}
// getStats wants the start of the window: the top of the hour 24 hours ago, in UTC.
function trendPath(now) {
  const d = new Date(Math.floor((now - 24 * HOUR) / HOUR) * HOUR);
  const two = (n) => String(n).padStart(2, "0");
  return "getStats?values=" + TREND_VALUES.map((v) => v.replace(/ /g, "+")).join(",") +
    "&gte=" + d.getUTCFullYear() + "-" + two(d.getUTCMonth() + 1) + "-" + two(d.getUTCDate()) + "+" + two(d.getUTCHours()) + ":00:00";
}

/* ---------- Cloudflare Radar: one parser per answer. Each throws when the answer is unusable ---------- */

// {"success":true,"result":{"meta":{"dateRange":[{"startTime":"2026-12-22T17:15:00Z","endTime":"2026-12-29T17:15:00Z"}]},
//   "top_0":[{"originCountryAlpha2":"NG","originCountryName":"Nigeria","targetCountryAlpha2":"GB","value":"11.023411","rank":1}]}}
//   -> [["NG","GB",11.02], ...] for fields [ORIGIN, TARGET], largest first
// A row with a bad country code or value is dropped, and so is a second row for the same countries. Only the
// codes and the value are read; Cloudflare's country names are not.
function radarRows(raw, what, fields) {
  const result = plainObject(raw) && raw.success === true ? plainObject(raw.result) : null;
  if (!result || !Array.isArray(result.top_0)) throw new Error(what + ": unusable");
  const rows = [], seen = new Set();
  for (const item of result.top_0.slice(0, 200)) {
    const codes = fields.map((f) => code(plainObject(item) ? item[f] : null)), p = share(plainObject(item) ? item.value : null);
    if (p !== null && !codes.includes("??")) rows.push([...codes, p]);
  }
  rows.sort((a, b) => b[fields.length] - a[fields.length]);
  const unique = rows.filter((r) => {
    const key = r.slice(0, -1).join(">");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (!unique.length) throw new Error(what + ": unusable");
  return unique;
}
// The UTC dates an answer covers, from meta.dateRange. If Cloudflare leaves that out or it cannot be read, the
// period is taken to be the RADAR_DAYS days up to today.
function radarPeriod(raw, now) {
  const meta = plainObject(raw.result.meta), range = meta && Array.isArray(meta.dateRange) ? plainObject(meta.dateRange[0]) : null;
  const day = (v) => {
    const ms = typeof v === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(v) ? Date.parse(v) : NaN;
    return Number.isNaN(ms) ? "" : new Date(ms).toISOString().slice(0, 10);
  };
  const from = range ? day(range.startTime) : "", to = range ? day(range.endTime) : "";
  if (from && to && from <= to) return { from, to };
  return { from: new Date(now - RADAR_DAYS * DAY).toISOString().slice(0, 10), to: new Date(now).toISOString().slice(0, 10) };
}
// Routes: [origin, target, percent of all blocked web (layer 7) attack requests]. This answer also dates the period.
function parseRadarPairs(raw, now = Date.now()) {
  const pairs = radarRows(raw, "radar pairs", [ORIGIN, TARGET]).slice(0, 60);
  return { ...radarPeriod(raw, now), pairs };
}
// [origin, percent of all blocked web attack requests]
function parseRadarOrigins(raw) {
  return radarRows(raw, "radar origins", [ORIGIN]).slice(0, 10);
}
// [target, percent of blocked web DDoS requests]
function parseRadarDdosTargets(raw) {
  return radarRows(raw, "radar ddos targets", [TARGET]).slice(0, 20);
}
// Asked for with location=GB. Cloudflare's reference does not say whether that filters this answer by origin
// or by target, so the rows are used only when every one of them has the UK as its target:
//   -> [[origin, percent of blocked attack requests aimed at UK-billed sites], ...]
// Any other mix of rows is a valid answer with nothing in it ([]), not a failure, and is cached like one.
function parseRadarUk(raw) {
  const rows = radarRows(raw, "radar uk", [ORIGIN, TARGET]);
  return rows.every((r) => r[1] === "GB") ? rows.slice(0, 10).map((r) => [r[0], r[2]]) : [];
}
// The feed's optional "radar" key, from the four pieces. Without routes there is nothing to show.
function radarBlock(piece, stale) {
  if (!piece.pairs) return undefined;
  const radar = { source: RADAR_SOURCE, days: RADAR_DAYS, from: piece.pairs.from, to: piece.pairs.to, pairs: piece.pairs.pairs };
  if (piece.origins) radar.origins = piece.origins;
  if (piece.ddosTargets) radar.ddosTargets = piece.ddosTargets;
  if (piece.uk && piece.uk.length) radar.ukSources = piece.uk;
  if (stale) radar.stale = true;
  return radar;
}

/* ---------- Upstream calls, cached per piece. Requests that arrive together share one call ---------- */

// A token, when one is given, travels in the Authorization header only. A call that carries one treats a
// redirect as a failure instead of following it, so the token cannot be carried on to another host.
async function fetchJson(url, token) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  const options = { signal: ctrl.signal, headers: { "User-Agent": USER_AGENT, Accept: "application/json" } };
  if (token) { options.headers.Authorization = "Bearer " + token; options.redirect = "error"; }
  try {
    const r = await fetch(url, options);
    if (!r.ok) throw new Error("upstream " + r.status);
    return await r.json();
  } finally {
    clearTimeout(timer);
  }
}

const slots = new Map();
function slot(name) {
  if (!slots.has(name)) slots.set(name, { value: undefined, at: 0, fresh: 0, retryAt: 0, inflight: null });
  return slots.get(name);
}

// Resolves to { value, stale }. value is undefined when upstream failed and there is no usable last good copy.
function getPiece(name) {
  const piece = PIECES[name], s = slot(name), now = Date.now(), token = piece.radar ? radarToken() : "";
  if (piece.radar && !token) return Promise.resolve({ value: undefined, stale: false });      // Radar is off: no call, and no copy is served
  if (s.value !== undefined && now < s.fresh) return Promise.resolve({ value: s.value, stale: false });
  const lastGood = () => ({ value: s.value !== undefined && Date.now() - s.at < piece.keep ? s.value : undefined, stale: true });
  if (now < s.retryAt) return Promise.resolve(lastGood());
  if (!s.inflight) {
    const load = name === "alerts"
      ? loadAlerts()
      : fetchJson((piece.radar ? radarBase() : base()) + piece.path(now), token).then((raw) => piece.parse(raw));
    s.inflight = load
      .then((value) => {
        s.value = value;
        s.at = Date.now();
        s.fresh = s.at + piece.ttl;
        return { value: s.value, stale: false };
      })
      .catch(() => {
        s.retryAt = Date.now() + piece.retry;
        return lastGood();
      })
      .finally(() => { s.inflight = null; });
  }
  return s.inflight;
}

module.exports = async (req, res) => {
  const names = Object.keys(PIECES);
  const got = await Promise.all(names.map(getPiece));
  const piece = {};
  const stale = [];      // Telekom pieces that could not be refreshed: an older copy, or nothing, is standing in
  let radarStale = false;
  names.forEach((name, i) => {
    piece[name] = got[i].value;
    if (!got[i].stale) return;
    // A failing Radar piece never marks the main feed. It marks "radar" only when an old copy is standing in.
    if (!PIECES[name].radar) stale.push(name);
    else if (got[i].value !== undefined) radarStale = true;
  });
  if (CORE.some((name) => piece[name] === undefined)) {
    res.setHeader("Cache-Control", "no-store");
    res.status(502).json({ error: "upstream unavailable" });
    return;
  }
  const body = {
    schema: 1,
    recorded: false,
    capturedAt: new Date().toISOString().slice(0, 19) + "Z",
    source: SOURCE,
    lagSeconds: LAG_SECONDS,
    pollSeconds: POLL_SECONDS,
    stats: piece.stats,
    types: piece.types || EMPTY.types,
    month: piece.month || EMPTY.month,
    ports: piece.ports ? { ...piece.ports, top: piece.ports.top.slice(0, SHOWN_PORTS) } : EMPTY.ports,
    urls: piece.urls || EMPTY.urls,
    trend: piece.trend || EMPTY.trend,
    batches: [piece.alerts],
  };
  const changes = compareDays(piece.ports, piece.portsDay);
  if (changes) body.changes = changes;
  const radar = radarBlock({ pairs: piece.radarPairs, origins: piece.radarOrigins, ddosTargets: piece.radarDdosTargets, uk: piece.radarUk }, radarStale);
  if (radar) body.radar = radar;
  if (stale.length) body.stale = stale;
  res.setHeader("Cache-Control", "public, max-age=20");
  res.status(200).json(body);
};

Object.assign(module.exports, {
  SOURCE, LAG_SECONDS, POLL_SECONDS, SAMPLE, BATCH, ALERT_ROUNDS, PIECES, RADAR_SOURCE, RADAR_DAYS,
  count, code, category, portFrom, share,
  parseAlerts, parseStats, parseTypes, parseMonth, parsePorts, parsePortsDay, compareDays, parseUrls, parseTrend, trendPath,
  parseRadarPairs, parseRadarOrigins, parseRadarDdosTargets, parseRadarUk, radarBlock,
  // Tests only. _reset forgets everything; _expire keeps the last good copies but makes every piece due again.
  _reset: () => { slots.clear(); },
  _expire: () => { for (const s of slots.values()) { s.fresh = 0; s.retryAt = 0; } },
  _age: (ms) => { for (const s of slots.values()) { s.at -= ms; s.fresh = 0; s.retryAt = 0; } },
});
