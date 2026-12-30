/* GOV Assured — live attack map (/attack-map/).
   Feed: the URL in <html data-feed>. In production that is /api/attackmap; the preview build points it at a
   recorded snapshot. Both use one JSON shape (schema 1, described in NOTES.md). The feed's optional "radar"
   key adds Cloudflare Radar's 7-day figures for real websites; without it those parts of the page stay hidden.
   Every value from the feed is treated as untrusted: it is checked here, then written with textContent or
   DOM property setters, never innerHTML. Nothing is simulated: if the feed stops, the map stops. */
(function () {
  "use strict";

  /* ==========================================================================================
     Core: pure functions with no DOM access. The Node tests load them through module.exports.
     ========================================================================================== */

  // The five service groups. The map colours, the legend chips and the feed all use this list.
  var GROUPS = [
    { label: "Phone systems", color: "#ff8f6b" },
    { label: "Remote login", color: "#6cc4f5" },
    { label: "Databases and file shares", color: "#e59ad0" },
    { label: "Websites", color: "#f6f0e4" },
    { label: "Other", color: "#8fa39b" }
  ];
  var OTHER = 4;
  // Telekom's category (analyzerType) -> group. Anything not listed is "Other".
  var TYPE_GROUP = { "VoIP": 0, "Remote Administration": 1, "RDP": 1, "SSH/console": 1, "Passwords": 1,
    "Database": 2, "File Sharing": 2, "File Transfer": 2, "Web": 3, "Webpage": 3 };
  var TYPE_NAME = { "VoIP": "Phone systems", "Remote Administration": "Remote login", "Web": "Websites",
    "Database": "Databases", "File Sharing": "File shares", "Unclassified": "Unclassified probes" };
  // Port -> [plain name, group].
  var PORTS = {
    5060: ["Phone systems (SIP)", 0], 5900: ["Remote desktop (VNC)", 1], 22: ["Remote login (SSH)", 1],
    1433: ["Microsoft SQL Server", 2], 80: ["Websites (HTTP)", 3], 445: ["Windows file sharing (SMB)", 2],
    23: ["Remote login (Telnet)", 1], 443: ["Websites (HTTPS)", 3], 3389: ["Remote Desktop (RDP)", 1],
    3000: ["Web apps on port 3000", 3], 5038: ["Phone system admin (Asterisk)", 0], 1723: ["VPN (PPTP)", 4],
    5432: ["PostgreSQL database", 2], 3306: ["MySQL database", 2], 21: ["File transfer (FTP)", 2],
    6379: ["Redis database", 2], 11211: ["Memcached", 2], 135: ["Windows RPC", 4], 8080: ["Web apps on port 8080", 3]
  };
  var ENV_FILE = "App settings file that often holds passwords and keys";
  var GIT_REPO = "Source code repository left on the web server";
  var PATH_WHY = {
    "/.env": ENV_FILE, "/.env.local": ENV_FILE, "/.env.production": ENV_FILE,
    "/.git/config": GIT_REPO, "/.git/HEAD": GIT_REPO,
    "/wp-login.php": "WordPress login page",
    "/remote/logincheck": "Fortinet SSL VPN login",
    "/nginx_status": "Web server status page",
    "/config.json": "App configuration file",
    "/openapi.json": "API description file",
    "/language/en-GB/langmetadata.xml": "Joomla file that reveals the site\u2019s version"
  };
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  // "What changed today": a port counts as up at 1.5 times its average day and as down at two thirds of it.
  // Ports under a quarter of a million alerts a day are left out, because small numbers swing too easily.
  var CHANGE_UP = 1.5, CHANGE_DOWN = 2 / 3, CHANGE_FLOOR = 250000, CHANGE_SHOWN = 3;
  var RADAR_DAYS = 7;      // the window the "Real websites" captions state; a feed that covers any other is ignored
  var RADAR_HOLD_MS = 15 * 60000;      // how long Radar figures stay on show before a different answer may replace them (see holdRadar)

  function has(obj, key) { return Object.prototype.hasOwnProperty.call(obj, key); }
  function sum(a, b) { return a + b; }
  function groupOf(type) { return has(TYPE_GROUP, type) ? TYPE_GROUP[type] : OTHER; }
  function typeName(type) { return has(TYPE_NAME, type) ? TYPE_NAME[type] : type; }
  function portInfo(port) {
    var known = has(PORTS, port);
    return { known: known, name: known ? PORTS[port][0] : "Port " + port, group: known ? PORTS[port][1] : OTHER };
  }
  function pathWhy(path) {
    return has(PATH_WHY, path) ? PATH_WHY[path] : path.indexOf("/boaform/") === 0 ? "Router admin login" : "";
  }

  /* ---------- Numbers and dates as text ---------- */

  function fmtInt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  // 157308417 -> "157.3 million"
  function fmtBig(n) {
    var units = [[1e9, " billion"], [1e6, " million"]];
    for (var i = 0; i < units.length; i++) {
      if (n >= units[i][0] * 0.99995) return (n / units[i][0]).toFixed(1) + units[i][1];
    }
    return fmtInt(n);
  }
  // Rounded to 2 significant figures: 1006.6 -> "1,000", 75470 -> "75,000"
  function sig2(n) { return fmtInt(Number(n.toPrecision(2))); }
  // Rounded to the nearest thousand once it is big enough for that to mean something.
  function roughly(n) { return fmtInt(n >= 1000 ? Math.round(n / 1000) * 1000 : n); }
  function percent(n, total) {
    var p = total > 0 ? n / total * 100 : 0;
    return n > 0 && p < 0.05 ? "under 0.1%" : p.toFixed(1) + "%";
  }
  // A figure that is already a percentage: 2 decimals below 1, otherwise 1, without trailing zeros.
  // 11 -> "11%", 15.6 -> "15.6%", 0.42 -> "0.42%"
  function fmtPct(n) { return Number(n.toFixed(n < 1 ? 2 : 1)) + "%"; }
  function ordinal(n) {
    var tens = n % 100, units = n % 10;
    return n + (tens >= 11 && tens <= 13 ? "th" : units === 1 ? "st" : units === 2 ? "nd" : units === 3 ? "rd" : "th");
  }
  function monthName(label) {
    var m = /^(\d{4})-(\d{2})$/.exec(label);
    return m && MONTHS[m[2] - 1] ? MONTHS[m[2] - 1] + " " + m[1] : "";
  }
  // A UTC date written "2026-12-22" as [year, month, day], or null when it is not a real date.
  function cleanDay(v) {
    var m = typeof v === "string" ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(v) : null, t = m ? Date.UTC(m[1], m[2] - 1, m[3]) : NaN;
    return !isNaN(t) && new Date(t).toISOString().slice(0, 10) === v ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
  }
  // "22 to 29 December 2026" from two such dates. The month and the year are said twice only when they differ.
  function periodText(from, to) {
    var a = cleanDay(from), b = cleanDay(to);
    if (!a || !b) return "";
    var end = b[2] + " " + MONTHS[b[1] - 1] + " " + b[0];
    if (a[0] !== b[0]) return a[2] + " " + MONTHS[a[1] - 1] + " " + a[0] + " to " + end;
    if (a[1] !== b[1]) return a[2] + " " + MONTHS[a[1] - 1] + " to " + end;
    return a[2] === b[2] ? end : a[2] + " to " + end;
  }
  function lagText(seconds) {
    if (seconds >= 45 && seconds <= 90) return "about a minute behind";
    return seconds < 45 ? "about " + Math.round(seconds) + " seconds behind" : "about " + Math.round(seconds / 60) + " minutes behind";
  }
  // "29 Dec 2026, 16:12 UTC" from milliseconds.
  function utcStamp(ms) {
    var d = new Date(ms), two = function (n) { return (n < 10 ? "0" : "") + n; };
    return d.getUTCDate() + " " + MONTHS[d.getUTCMonth()].slice(0, 3) + " " + d.getUTCFullYear() + ", " + two(d.getUTCHours()) + ":" + two(d.getUTCMinutes()) + " UTC";
  }
  // "29 Dec 2026, 16:12 UTC" for a recording: the day it was captured and the time of its first batch.
  function recordedStamp(feed) {
    var at = Date.parse(feed.capturedAt), first = feed.batches[0];
    if (isNaN(at)) return "date unknown";
    if (first) {
      var day = new Date(at), hm = first.t.split(":");
      var start = Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), Number(hm[0]), Number(hm[1]));
      at = start > at ? start - 86400000 : start;      // the recording began before midnight UTC
    }
    return utcStamp(at);
  }

  /* ---------- Equal Earth projection (Savric, Patterson and Jenny), central meridian 0 ---------- */

  var RAD = Math.PI / 180, EE_M = Math.sqrt(3) / 2, A1 = 1.340264, A2 = -0.081106, A3 = 0.000893, A4 = 0.003796;
  // Degrees in; x and y out in the projection's own units, with [0, 0] at the centre and y pointing north.
  function equalEarth(lon, lat) {
    var t = Math.asin(EE_M * Math.sin(lat * RAD)), t2 = t * t, t6 = t2 * t2 * t2;
    return [
      lon * RAD * Math.cos(t) / (EE_M * (A1 + 3 * A2 * t2 + t6 * (7 * A3 + 9 * A4 * t2))),
      t * (A1 + A2 * t2 + t6 * (A3 + A4 * t2))
    ];
  }
  var X_MAX = equalEarth(180, 0)[0], Y_TOP = equalEarth(0, 90)[1], Y_BOTTOM = equalEarth(0, -58)[1];
  // The world fitted to a canvas `width` px wide and cropped below 58 degrees south.
  // Returns a function (lon, lat) -> [x, y] in pixels; its `height` is the canvas height that goes with the width.
  function fitProjection(width) {
    var scale = width / (2 * X_MAX);
    var project = function (lon, lat) {
      var p = equalEarth(lon, lat);
      return [width / 2 + p[0] * scale, (Y_TOP - p[1]) * scale];
    };
    project.height = (Y_TOP - Y_BOTTOM) * scale;
    return project;
  }
  // Control point of an arc from a to b (screen pixels): offset from the middle of the chord by 18% of its
  // length, always to the left of the direction of travel, so A to B and B to A do not overlap.
  function controlPoint(a, b) {
    return [(a[0] + b[0]) / 2 + 0.18 * (b[1] - a[1]), (a[1] + b[1]) / 2 - 0.18 * (b[0] - a[0])];
  }
  function arcWidth(count) { return Math.min(4, 1.2 * Math.sqrt(count)); }

  /* ---------- Checking the feed ---------- */

  var CODE_RE = /^[A-Z]{2}$/, TIME_RE = /^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/;
  var NAME_RE = /^[A-Za-z0-9][A-Za-z0-9 \/&.+-]{0,39}$/, PATH_RE = /^\/[A-Za-z0-9._\-\/]{1,48}$/;

  function cleanCode(v) { return typeof v === "string" && CODE_RE.test(v) ? v : "??"; }
  function cleanCount(v) { return typeof v === "number" && isFinite(v) && v >= 0 ? v : null; }
  function cleanPort(v) { return typeof v === "number" && v % 1 === 0 && v >= 0 && v <= 65535 ? v : 0; }
  function cleanName(v) { return typeof v === "string" && NAME_RE.test(v) ? v : null; }
  function cleanPath(v) { return typeof v === "string" && PATH_RE.test(v) ? v : null; }
  // One alert row from the feed, [source, target, category, port], as a checked object.
  function cleanAlert(row) {
    if (!Array.isArray(row)) return null;
    var src = cleanCode(row[0]), dst = cleanCode(row[1]), type = cleanName(row[2]) || "Unclassified";
    return { src: src, dst: dst, type: type, group: groupOf(type), port: cleanPort(row[3]), uk: src === "GB" || dst === "GB" };
  }
  // [[key, count], ...] with checked keys and counts, largest first.
  function cleanPairs(list, cleanKey, limit) {
    var out = [];
    (Array.isArray(list) ? list : []).forEach(function (row) {
      var key = Array.isArray(row) ? cleanKey(row[0]) : null, n = Array.isArray(row) ? cleanCount(row[1]) : null;
      if (key !== null && n !== null) out.push([key, n]);
    });
    return out.sort(function (a, b) { return b[1] - a[1]; }).slice(0, limit);
  }
  function cleanShare(v) {
    var p = typeof v === "number" && isFinite(v) && v > 0 && v <= 100 ? Math.round(v * 100) / 100 : 0;
    return p > 0 ? p : null;
  }
  // Radar rows: `codes` country codes and then a percentage, such as ["NG", "GB", 11]. Unlike an alert, a row
  // with a bad code is dropped; so is a bad percentage or a second row for the same countries. Largest first.
  function cleanShares(list, codes, limit) {
    var out = [], seen = Object.create(null);
    (Array.isArray(list) ? list.slice(0, 200) : []).forEach(function (row) {
      var key = Array.isArray(row) ? row.slice(0, codes) : [], p = Array.isArray(row) ? cleanShare(row[codes]) : null;
      if (p !== null && key.length === codes && key.every(function (c) { return typeof c === "string" && CODE_RE.test(c); })) out.push(key.concat(p));
    });
    return out.sort(function (a, b) { return b[codes] - a[codes]; }).filter(function (row) {
      var id = row.slice(0, codes).join(">"), first = !seen[id];
      seen[id] = true;
      return first;
    }).slice(0, limit);
  }
  // The feed's optional "radar" key (Cloudflare Radar's figures for real websites), checked. null when it is
  // missing, has no usable route or period, or covers anything other than the 7 days the captions state.
  function cleanRadar(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw) || raw.days !== RADAR_DAYS) return null;
    var pairs = cleanShares(raw.pairs, 2, 60), ddos = cleanShares(raw.ddosTargets, 1, 20);
    if (!pairs.length || !cleanDay(raw.from) || !cleanDay(raw.to) || raw.from > raw.to) return null;
    return { from: raw.from, to: raw.to, pairs: pairs, origins: cleanShares(raw.origins, 1, 10),
      ddosTargets: ddos.length ? ddos : null, ukSources: cleanShares(raw.ukSources, 1, 10), stale: raw.stale === true };
  }
  // Which Radar figures to show after a new answer. Function instances cache Radar separately, for an hour at a
  // time, so two answers seconds apart can carry slightly different figures, or one can have none. To keep the
  // page steady, figures stay on show for RADAR_HOLD_MS before a different answer may replace them, and they
  // are taken away only once no answer has carried any for that long.
  // held is { radar, since, seen } (what is on show, since when, and when figures last arrived) or null at first.
  function holdRadar(held, incoming, now) {
    var seen = incoming ? now : held ? held.seen : 0;
    if (held && held.radar && now - (incoming ? held.since : held.seen) < RADAR_HOLD_MS) return { radar: held.radar, since: held.since, seen: seen };
    return { radar: incoming, since: now, seen: seen };
  }
  // The feed's optional "changes" key, checked: [port, last 24 hours, average day this week]. null without a usable row.
  // `at` is only set on a recording, whose day ended at that moment and not now.
  function cleanChanges(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw) || raw.hours !== 24) return null;
    var rows = (Array.isArray(raw.rows) ? raw.rows.slice(0, 30) : []).map(function (r) {
      var port = Array.isArray(r) ? cleanPort(r[0]) : 0, day = Array.isArray(r) ? cleanCount(r[1]) : null, average = Array.isArray(r) ? cleanCount(r[2]) : null;
      return port && day !== null && average > 0 ? { port: port, day: day, average: average } : null;
    }).filter(Boolean);
    return rows.length ? { at: typeof raw.at === "string" && !isNaN(Date.parse(raw.at)) ? raw.at : "", rows: rows } : null;
  }
  // The whole feed, checked. Returns null when it is not a schema 1 feed with usable totals.
  // The feed's optional "stale" list names the parts of the source that did not answer. An older copy, up to 6 hours
  // old, may be standing in for them, so the page says which figures that touches. A part with nothing to show says
  // so in its own panel. The alerts are not listed here: "Feed delayed" covers them.
  var STALE_PARTS = { stats: "the counters", portsDay: "what changed today", types: "what they are after", trend: "the hourly trends",
    ports: "doors being tried", urls: "web paths", month: "the UK\u2019s place" };
  function staleText(names, feed) {
    var has = { stats: true, portsDay: !!feed.changes, types: feed.types.length, trend: feed.trend.length, ports: feed.ports.length,
      urls: feed.urls.length, month: feed.month.sources.length };
    var parts = Object.keys(STALE_PARTS).filter(function (k) { return names.indexOf(k) >= 0 && has[k]; }).map(function (k) { return STALE_PARTS[k]; });
    return parts.length ? "Part of the feed is not answering. These figures may be out of date: " + listText(parts) + "." : "";
  }
  function normaliseFeed(raw) {
    var obj = function (v) { return v && typeof v === "object" && !Array.isArray(v) ? v : {}; };
    var numbers = function (list, limit) {
      return (Array.isArray(list) ? list : []).filter(function (n) { return cleanCount(n) !== null; }).slice(0, limit);
    };
    if (!raw || typeof raw !== "object" || raw.schema !== 1) return null;
    var rawStats = obj(raw.stats), month = obj(raw.month), series = obj(obj(raw.trend).series), types = obj(raw.types);
    var stats = { minute: cleanCount(rawStats.minute), hour: cleanCount(rawStats.hour), day: cleanCount(rawStats.day) };
    if (stats.minute === null || stats.hour === null || stats.day === null) return null;
    var poll = cleanCount(raw.pollSeconds), lag = cleanCount(raw.lagSeconds);
    return {
      recorded: raw.recorded === true,
      capturedAt: typeof raw.capturedAt === "string" && !isNaN(Date.parse(raw.capturedAt)) ? raw.capturedAt : "",
      pollSeconds: poll === null ? 20 : Math.min(60, Math.max(2, poll)),
      lagSeconds: lag === null ? 60 : Math.min(3600, lag),
      stats: stats,
      minuteSeries: numbers(raw.minuteSeries, 120),
      types: cleanPairs(Object.keys(types).map(function (k) { return [k, types[k]]; }), cleanName, 30),
      month: {
        label: typeof month.label === "string" && monthName(month.label) ? month.label : "",
        sources: cleanPairs(month.sources, cleanCode, 20),
        targets: cleanPairs(month.targets, cleanCode, 20)
      },
      ports: cleanPairs(obj(raw.ports).top, function (v) { return cleanPort(v) || null; }, 30),
      changes: cleanChanges(raw.changes),
      urls: cleanPairs(obj(raw.urls).top, cleanPath, 12),
      trend: Object.keys(series).slice(0, 8).map(function (k) { return [cleanName(k), numbers(series[k], 72)]; })
        .filter(function (s) { return s[0] !== null && s[1].length > 1; }),
      batches: (Array.isArray(raw.batches) ? raw.batches : []).slice(0, 200).map(function (b) {
        var alerts = b && Array.isArray(b.alerts) ? b.alerts.slice(0, 35).map(cleanAlert).filter(Boolean) : [];
        return alerts.length && typeof b.t === "string" && TIME_RE.test(b.t) ? { t: b.t, alerts: alerts } : null;
      }).filter(Boolean),
      stale: Object.keys(STALE_PARTS).filter(function (k) { return Array.isArray(raw.stale) && raw.stale.indexOf(k) >= 0; }),
      radar: cleanRadar(raw.radar)
    };
  }

  /* ---------- Counting the sample ---------- */

  function newTally() { return { total: 0, uk: 0, pairs: Object.create(null) }; }
  function addToTally(tally, alerts) {
    alerts.forEach(function (a) {
      var key = a.src + ">" + a.dst;
      var pair = tally.pairs[key] || (tally.pairs[key] = { src: a.src, dst: a.dst, byGroup: GROUPS.map(function () { return 0; }) });
      pair.byGroup[a.group]++;
      tally.total++;
      if (a.uk) tally.uk++;
    });
    return tally;
  }
  function bySize(a, b) { return b.count - a.count || (a.key < b.key ? -1 : 1); }
  // The busiest source-to-target pairs, for the static picture and the table. opts.groups says which service
  // groups are switched on; opts.ukOnly keeps only pairs with the UK at either end.
  function topPairs(tally, opts, limit) {
    var rows = [];
    Object.keys(tally.pairs).forEach(function (key) {
      var pair = tally.pairs[key], count = 0, lead = 0, best = 0;
      if (opts.ukOnly && pair.src !== "GB" && pair.dst !== "GB") return;
      pair.byGroup.forEach(function (n, g) {
        if (!opts.groups[g]) return;
        count += n;
        if (n > best) { best = n; lead = g; }
      });
      if (count) rows.push({ key: key, src: pair.src, dst: pair.dst, count: count, group: lead });
    });
    return rows.sort(bySize).slice(0, limit);
  }
  // Alerts in one batch with the same source, target and service group become one arc with a count.
  function mergeBatch(alerts) {
    var seen = Object.create(null), arcs = [];
    alerts.forEach(function (a) {
      var key = a.src + a.dst + a.group, arc = seen[key];
      if (!arc) { arc = seen[key] = { src: a.src, dst: a.dst, group: a.group, uk: a.uk, count: 0 }; arcs.push(arc); }
      arc.count++;
    });
    return arcs;
  }
  // Keep at most `max` arcs: drop the smallest counts first (oldest first among equals), never one that involves the UK.
  function capArcs(arcs, max) {
    if (arcs.length <= max) return arcs;
    var spare = arcs.filter(function (a) { return !a.uk; }).sort(function (a, b) { return a.count - b.count || a.born - b.born; });
    var drop = spare.slice(0, arcs.length - max);
    return arcs.filter(function (a) { return drop.indexOf(a) < 0; });
  }
  // Data for the two-column flow chart, from rows of { src, dst, count }: the top sources, the top targets and
  // the flows between them. "??" is never a node.
  function flowOf(rows, limit) {
    var from = Object.create(null), to = Object.create(null), size = Object.create(null), links = [];
    var top = function (map) {
      return Object.keys(map).map(function (code) { return { key: code, code: code, count: map[code] }; }).sort(bySize).slice(0, limit);
    };
    rows.forEach(function (r) {
      size[r.src + ">" + r.dst] = (size[r.src + ">" + r.dst] || 0) + r.count;
      if (r.src !== "??") from[r.src] = (from[r.src] || 0) + r.count;
      if (r.dst !== "??") to[r.dst] = (to[r.dst] || 0) + r.count;
    });
    var sources = top(from), targets = top(to);
    sources.forEach(function (s, i) {
      targets.forEach(function (t, j) {
        var n = size[s.code + ">" + t.code];
        if (n) links.push({ s: i, t: j, count: n, uk: s.code === "GB" || t.code === "GB" });
      });
    });
    return { sources: sources, targets: targets, links: links };
  }
  // The chart data for the sample played so far: counts are alerts.
  function flowData(tally, limit) {
    return flowOf(Object.keys(tally.pairs).map(function (key) {
      var pair = tally.pairs[key];
      return { src: pair.src, dst: pair.dst, count: pair.byGroup.reduce(sum, 0) };
    }), limit);
  }
  // The same for Radar's routes, [[source, target, percent], ...]: counts are percentages of all blocked web
  // attack traffic, and a country's count adds up its routes in the list.
  function radarFlow(pairs, limit) {
    var data = flowOf(pairs.map(function (p) { return { src: p[0], dst: p[1], count: p[2] }; }), limit);
    data.sources.concat(data.targets).forEach(function (n) { n.count = Math.round(n.count * 100) / 100; });
    return data;
  }
  // The largest pixels-per-unit scale at which a column of nodes fits `height` when each keeps `minSlot` px.
  function fitScale(counts, height, gap, minSlot) {
    var room = height - gap * (counts.length - 1), lo = 0, hi = room / (Math.max.apply(null, counts.concat(0)) || 1);
    for (var i = 0; i < 40; i++) {
      var k = (lo + hi) / 2, used = 0;
      for (var j = 0; j < counts.length; j++) used += Math.max(minSlot, counts[j] * k);
      if (used > room) hi = k; else lo = k;
    }
    return lo;
  }
  function stackNodes(counts, k, top, gap, minSlot) {
    var y = top;
    return counts.map(function (c) {
      var at = { y: y, h: Math.max(2, c * k) };
      y += Math.max(minSlot, at.h) + gap;
      return at;
    });
  }
  // Squarified treemap (Bruls, Huizing and van Wijk). values: positive, largest first. Returns [x, y, w, h] for each.
  function treemap(values, width, height) {
    var total = values.reduce(sum, 0), rects = [], x = 0, y = 0, w = width, h = height, i = 0;
    if (!(total > 0) || !(width > 0) || !(height > 0)) return rects;
    var scale = width * height / total;
    while (i < values.length) {
      var side = Math.min(w, h), row = [], rowSum = 0, worst = Infinity;
      while (i + row.length < values.length) {        // add tiles to this row while its worst shape keeps improving
        var area = values[i + row.length] * scale, s = rowSum + area, all = row.concat(area);
        var shape = Math.max(side * side * Math.max.apply(null, all) / (s * s), s * s / (side * side * Math.min.apply(null, all)));
        if (row.length && shape > worst) break;
        row.push(area); rowSum = s; worst = shape;
      }
      var thick = rowSum / side, offset = 0, wide = w >= h;
      for (var j = 0; j < row.length; j++) {
        var len = row[j] / thick;
        rects.push(wide ? [x, y + offset, thick, len] : [x + offset, y, len, thick]);
        offset += len;
      }
      if (wide) { x += thick; w -= thick; } else { y += thick; h -= thick; }
      i += row.length;
    }
    return rects;
  }
  // The UK's place in this month's top lists, as sentences. A list is [[code, count], ...], largest first.
  function ukLensText(month) {
    var place = function (list) {
      for (var i = 0; i < list.length; i++) if (list[i][0] === "GB") return { rank: i + 1, count: list[i][1] };
      return null;
    };
    var s = place(month.sources), t = place(month.targets), out = { source: "", sourceRank: "", target: "", targetRank: "" };
    if (s) {
      out.sourceRank = ordinal(s.rank);
      out.source = "UK addresses were the " + (s.rank === 1 ? "" : out.sourceRank + "-") + "biggest source of alerts this month (" + fmtBig(s.count) + ")";
    } else if (month.sources.length) {
      out.source = "UK addresses were outside the top " + month.sources.length + " sources of alerts this month";
    }
    if (t) {
      out.targetRank = ordinal(t.rank);
      out.target = "Decoys in the UK were the " + (t.rank === 1 ? "" : out.targetRank + " ") + "most hit (" + fmtBig(t.count) + ")";
    } else if (month.targets.length) {
      out.target = "Decoys in the UK were outside the top " + month.targets.length + " most hit";
    }
    return out;
  }
  // The UK's place among the countries most targeted by web floods. The list is [[code, percent], ...], largest first.
  function ukWebText(targets) {
    for (var i = 0; i < targets.length; i++) {
      if (targets[i][0] !== "GB") continue;
      return { rank: ordinal(i + 1), text: "The UK was the " + (i ? ordinal(i + 1) + " " : "") + "most targeted country for web floods (DDoS), with " +
        fmtPct(targets[i][1]) + " of the blocked traffic." };
    }
    return { rank: "", text: "The UK was outside the top " + targets.length + " targets for web floods (DDoS)." };
  }

  // What is worth saying about the day: the biggest rises, largest first, and the names of the biggest falls.
  function changeSummary(rows) {
    var busy = rows.filter(function (r) { return Math.max(r.day, r.average) >= CHANGE_FLOOR; }).map(function (r) {
      var info = portInfo(r.port);
      return { port: r.port, name: info.name, group: info.group, ratio: r.day / r.average };
    });
    var up = busy.filter(function (r) { return r.ratio >= CHANGE_UP; }).sort(function (a, b) { return b.ratio - a.ratio; });
    var down = busy.filter(function (r) { return r.ratio <= CHANGE_DOWN; }).sort(function (a, b) { return a.ratio - b.ratio; });
    return {
      up: up.slice(0, CHANGE_SHOWN).map(function (r) { return { port: r.port, name: r.name, group: r.group, times: times(r.ratio) }; }),
      down: down.slice(0, CHANGE_SHOWN).map(function (r) { return r.name; })
    };
  }
  // 2.53 -> "2.5", 2.04 -> "2", 12.3 -> "12"
  function times(ratio) { return String(Number(ratio.toFixed(ratio < 10 ? 1 : 0))); }
  // "A", "A and B", "A, B and C"
  function listText(names) { return names.length < 2 ? names.join("") : names.slice(0, -1).join(", ") + " and " + names[names.length - 1]; }

  var AttackMapCore = {
    GROUPS: GROUPS, groupOf: groupOf, typeName: typeName, portInfo: portInfo, pathWhy: pathWhy,
    fmtInt: fmtInt, fmtBig: fmtBig, sig2: sig2, roughly: roughly, percent: percent, fmtPct: fmtPct, ordinal: ordinal, monthName: monthName,
    periodText: periodText, lagText: lagText, recordedStamp: recordedStamp, equalEarth: equalEarth, fitProjection: fitProjection,
    controlPoint: controlPoint, arcWidth: arcWidth, cleanAlert: cleanAlert, normaliseFeed: normaliseFeed,
    newTally: newTally, addToTally: addToTally, topPairs: topPairs, mergeBatch: mergeBatch, capArcs: capArcs,
    flowData: flowData, radarFlow: radarFlow, fitScale: fitScale, stackNodes: stackNodes, treemap: treemap, ukLensText: ukLensText,
    changeSummary: changeSummary, times: times, listText: listText, staleText: staleText, utcStamp: utcStamp, ukWebText: ukWebText, holdRadar: holdRadar, RADAR_HOLD_MS: RADAR_HOLD_MS
  };
  if (typeof module === "object" && module && module.exports) module.exports = AttackMapCore;
  if (typeof document === "undefined") return;

  /* ==========================================================================================
     The page
     ========================================================================================== */

  var Core = AttackMapCore, doc = document, root = doc.documentElement;
  var FEED_URL = root.getAttribute("data-feed") || "", WORLD_URL = root.getAttribute("data-world") || "";
  var FIELD = "#021c17", RAISED = "#102e26", GOLD = "#f0c987", BORDER = "rgba(240, 201, 135, 0.22)";
  var TRAVEL = 5.2, FADE = 8.4, PULSE = 2.6;            // seconds: slower flight, longer trail, longer impact glow
  var MAX_ARCS = 48, FEED_ROWS = 8, TOP_PAIRS = 15, DELAY_MS = 50000, RETRY_MS = 15000, STALE_MS = 60000;
  var IDLE_MS = 5 * 60 * 1000, ROLL_MS = 900, SPARK_POINTS = 12, HISTORY = 240, HISTORY_UK = 40;
  var NOT_YET = "Not available right now.";
  // Service group -> the advice for it under "Does this affect you?". Anything else goes to the top of that section.
  var ADVICE = ["am-do-phone", "am-do-remote", "am-do-data", "am-do-web"];
  // Short forms for the "Real websites" chart on a narrow screen, where "United…" could be any of the three.
  var SHORT_NAME = { GB: "UK", US: "US", AE: "UAE" };
  var $ = function (id) { return doc.getElementById(id); };
  var el = {
    lede: $("am-lede"), status: $("am-status"), statusText: $("am-status-text"), statusAge: $("am-status-age"), stale: $("am-stale"),
    nMinute: $("am-n-minute"), nHour: $("am-n-hour"), nDay: $("am-n-day"), spark: $("am-spark"), sparkNote: $("am-spark-note"),
    hourNote: $("am-hour-note"), dayNote: $("am-day-note"), sampleNote: $("am-sample-note"),
    viewWorld: $("am-view-world"), viewUk: $("am-view-uk"), pause: $("am-pause"), resume: $("am-resume"), chips: $("am-chips"),
    canvas: $("am-canvas"), mapMsg: $("am-map-msg"), mapNote: $("am-map-note"), ukLine: $("am-uk-line"), tableBody: $("am-table-body"),
    feed: $("am-feed"), types: $("am-types"), trends: $("am-trends"), ports: $("am-ports"), portList: $("am-portlist"), paths: $("am-paths"),
    flow: $("am-flow"), flowNote: $("am-flow-note"), ukSource: $("am-uk-source"), ukSourceRank: $("am-uk-source-rank"),
    ukTarget: $("am-uk-target"), ukTargetRank: $("am-uk-target-rank"), ukMonth: $("am-uk-month"), ukCount: $("am-uk-count"),
    aboutSample: $("am-about-sample"),
    changed: $("am-changed"), changedList: $("am-changed-list"), changedNone: $("am-changed-none"), changedDown: $("am-changed-down"), changedNote: $("am-changed-note"),
    flowControls: $("am-flow-controls"), flowDecoy: $("am-flow-decoy"), flowRadar: $("am-flow-radar"), flowWeb: $("am-flow-web"),
    flowOrigins: $("am-flow-origins"), flowTableCap: $("am-flow-table-cap"), flowTableBody: $("am-flow-table-body"),
    ukWeb: $("am-uk-web"), ukDdos: $("am-uk-ddos"), ukDdosRank: $("am-uk-ddos-rank"), ukDdosText: $("am-uk-ddos-text"),
    ukWebLead: $("am-uk-web-lead"), ukWebSources: $("am-uk-web-sources"), ukWebNote: $("am-uk-web-note"),
    aboutRadar: $("am-about-radar"), aboutRadarTarget: $("am-about-radar-target"), creditRadar: $("am-credit-radar")
  };
  if (!el.canvas || !el.flow || !el.canvas.getContext) return;
  // The "Real websites" parts arrived after the rest of the page. If this script meets an older copy of the
  // HTML without them, it leaves Radar data alone rather than fail.
  var RADAR_PARTS = ["flowControls", "flowDecoy", "flowRadar", "flowWeb", "flowOrigins", "flowTableCap", "flowTableBody", "ukWeb", "ukDdos", "ukDdosRank",
    "ukDdosText", "ukWebLead", "ukWebSources", "ukWebNote", "aboutRadar", "aboutRadarTarget", "creditRadar"].every(function (k) { return !!el[k]; });
  // The SVG namespace is read from the chart already on the page, which keeps web addresses out of this file.
  var SVGNS = el.flow.namespaceURI;
  var motion = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var ruler = doc.createElement("canvas").getContext("2d");

  var state = {
    feed: null, world: null, failed: false, busy: false,
    view: "world", flow: "decoy", groups: GROUPS.map(function () { return true; }), paused: false, idle: false, hidden: doc.hidden, reduce: motion.matches,
    shownStats: null, roll: 0, idleTimer: 0, play: null,
    tally: Core.newTally(), history: [], historyUk: [], cursor: 0, looped: false, seen: [], lastFresh: 0, delayed: false,
    minutes: [], batchSize: 0, shown: Object.create(null), held: null, staleAt: Object.create(null),
    proj: null, base: null, w: 0, dpr: 1, points: Object.create(null), portsW: 0, portsH: 0, flowW: 0,
    arcs: [], pulses: [], queue: [], raf: 0, timer: 0, resizeTimer: 0, labelAt: 0
  };

  /* ---------- DOM helpers ---------- */

  function node(tag, cls, text) {
    var n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function svg(tag, attrs) {
    var n = doc.createElementNS(SVGNS, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    return n;
  }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function decorative(n) { n.setAttribute("aria-hidden", "true"); return n; }
  // The group colour reaches the stylesheet as a custom property, set through the CSSOM (no style attributes).
  function tint(n, group) { n.style.setProperty("--g", GROUPS[group].color); return n; }
  function countryName(code) {
    if (code === "??") return "Unknown";
    return state.world && has(state.world.names, code) ? String(state.world.names[code]) : code;
  }
  function r1(n) { return Math.round(n * 10) / 10; }
  function xy(x, y) { return r1(x) + " " + r1(y); }
  function fitText(text, maxPx) {
    if (ruler.measureText(text).width <= maxPx) return text;
    while (text.length > 1 && ruler.measureText(text + "\u2026").width > maxPx) text = text.slice(0, -1);
    return text.replace(/\s+$/, "") + "\u2026";
  }
  // A small line chart scaled to its own lowest and highest value.
  function sparkline(values) {
    var lo = Math.min.apply(null, values), hi = Math.max.apply(null, values), span = hi - lo || 1;
    var s = svg("svg", { viewBox: "0 0 100 30", preserveAspectRatio: "none", "aria-hidden": "true", focusable: "false" });
    s.appendChild(svg("polyline", { points: values.map(function (v, i) {
      return r1(i * 100 / (values.length - 1)) + "," + r1(27 - (v - lo) * 24 / span);
    }).join(" ") }));
    return s;
  }
  function range(values) {
    return "low " + Core.fmtInt(Math.min.apply(null, values)) + " \u00b7 high " + Core.fmtInt(Math.max.apply(null, values));
  }

  /* ---------- Status pill, lede and counters ---------- */

  function setStatus(name, text, age) {
    if (el.status.getAttribute("data-state") !== name) el.status.setAttribute("data-state", name);
    if (el.statusText.textContent !== text) el.statusText.textContent = text;       // role="status": spoken only when it changes
    if (el.statusAge.textContent !== age) el.statusAge.textContent = age;
  }
  function updateStatus() {
    var feed = state.feed;
    if (!feed) return setStatus(state.failed ? "down" : "loading", state.failed ? "Feed unavailable" : "Loading the feed\u2026", "");
    if (feed.recorded) return setStatus("recorded", "Recorded sample \u00b7 " + Core.recordedStamp(feed) + " \u00b7 not live", state.paused ? " \u00b7 paused" : "");
    if (state.idle) return setStatus("paused", "Paused", " \u00b7 tap to resume");
    if (state.paused) return setStatus("paused", "Paused", " \u00b7 press Play to catch up with the live feed");
    var seconds = Math.max(0, Math.round((Date.now() - state.lastFresh) / 1000));
    if (state.delayed) return setStatus("delayed", "Feed delayed", " \u00b7 last update " + seconds + "s ago");
    setStatus("live", "Live \u00b7 " + Core.lagText(feed.lagSeconds), " \u00b7 updated " + seconds + "s ago");
  }
  // Copies of the function cache separately, so answers seconds apart can differ. A part stays named for a minute
  // after it was last reported, or the line would blink.
  function renderStale(feed) {
    var now = Date.now(), text;
    if (!el.stale) return;
    feed.stale.forEach(function (k) { state.staleAt[k] = now; });
    text = Core.staleText(Object.keys(state.staleAt).filter(function (k) { return now - state.staleAt[k] < STALE_MS; }), feed);
    if (el.stale.textContent !== text) el.stale.textContent = text;       // role="status": spoken only when it changes
  }
  function showStats(stats) {
    el.nMinute.textContent = Core.fmtInt(stats.minute);
    el.nHour.textContent = Core.fmtInt(stats.hour);
    el.nDay.textContent = Core.fmtInt(stats.day);
  }
  // Roll from the previous real counters to the new real counters. The figures in between are only the
  // path between those two readings: nothing is extrapolated, and the roll always ends on the new reading.
  function renderStats(stats) {
    el.lede.textContent = "Decoy servers around the world are being probed about " + Core.sig2(stats.minute / 60) +
      " times a second. This page shows where those probes come from, what they are after and what to do about it.";
    el.hourNote.textContent = "About " + Core.sig2(stats.hour / 60) + " a minute";
    el.dayNote.textContent = "About " + Core.sig2(stats.day / 86400) + " a second";
    el.aboutSample.textContent = "The map shows a small sample of roughly " + Core.roughly(stats.minute) + " alerts a minute.";
    var from = state.shownStats;
    state.shownStats = { minute: stats.minute, hour: stats.hour, day: stats.day };
    cancelAnimationFrame(state.roll);
    state.roll = 0;
    if (!from || state.reduce || (from.minute === stats.minute && from.hour === stats.hour && from.day === stats.day)) return showStats(stats);
    var started = performance.now();
    function frame(now) {
      var k = Math.min(1, (now - started) / ROLL_MS), ease = 1 - (1 - k) * (1 - k);
      showStats({
        minute: Math.round(from.minute + (stats.minute - from.minute) * ease),
        hour: Math.round(from.hour + (stats.hour - from.hour) * ease),
        day: Math.round(from.day + (stats.day - from.day) * ease)
      });
      if (k < 1) state.roll = requestAnimationFrame(frame);
      else { state.roll = 0; showStats(stats); }
    }
    state.roll = requestAnimationFrame(frame);
  }
  // The last-minute count over time: from the recording, or built up from each live update while the page is open.
  function renderSpark() {
    var feed = state.feed, values = feed.recorded || feed.minuteSeries.length ? feed.minuteSeries : state.minutes;
    clear(el.spark);
    el.sparkNote.textContent = "";
    if (values.length < 2) return;
    el.spark.appendChild(sparkline(values));
    el.sparkNote.textContent = range(values) + (feed.recorded ? " while recording" : " since you opened this page");
  }
  function renderSampleNote() {
    var seconds = state.feed ? state.feed.pollSeconds : 20;
    el.sampleNote.textContent = "The map shows a sample: " + state.batchSize + " real alerts at each update, played out over " + seconds + " seconds.";
  }

  /* ---------- Panels that come straight from the feed ---------- */

  function nothing(tag) { return node(tag || "p", "am-none", NOT_YET); }
  // One row of a bar list: a label, its value as text (followed by `extra`, a node, when given) and a bar
  // `share` percent wide.
  function barRow(label, value, share, extra) {
    var li = node("li", "am-bar"), top = node("div", "am-bar-top"), val = node("span", "am-bar-val", value);
    var track = decorative(node("div", "am-bar-track")), fill = node("div", "am-bar-fill");
    if (extra) val.appendChild(extra);
    top.appendChild(node("span", "am-bar-label", label));
    top.appendChild(val);
    fill.style.width = Math.max(0.5, share).toFixed(2) + "%";
    track.appendChild(fill);
    li.appendChild(top);
    li.appendChild(track);
    return li;
  }
  function renderTypes(types) {
    var total = types.reduce(function (s, r) { return s + r[1]; }, 0);
    var rows = types.slice(0, 6).map(function (r) { return { label: Core.typeName(r[0]), n: r[1], group: Core.groupOf(r[0]) }; });
    var rest = types.slice(6).reduce(function (s, r) { return s + r[1]; }, 0);
    clear(el.types);
    if (!total) return void el.types.appendChild(nothing("li"));
    if (rest) rows.push({ label: "Everything else", n: rest, group: OTHER });
    rows.forEach(function (r) {
      el.types.appendChild(tint(barRow(r.label, Core.percent(r.n, total) + " ", r.n / total * 100, node("span", "am-bar-n", Core.fmtInt(r.n))), r.group));
    });
  }
  function renderTrend(trend) {
    clear(el.trends);
    if (!trend.length) return void el.trends.appendChild(nothing());
    trend.forEach(function (s) {
      var box = tint(node("div", "am-trend"), Core.groupOf(s[0]));
      box.appendChild(node("span", "am-trend-name", Core.typeName(s[0])));
      box.appendChild(sparkline(s[1]));
      box.appendChild(node("span", "am-trend-range", range(s[1])));
      el.trends.appendChild(box);
    });
  }
  function renderPorts() {
    var top = (state.feed ? state.feed.ports : []).filter(function (r) { return r[1] > 0; }).slice(0, 10);
    var w = el.ports.clientWidth, h = el.ports.clientHeight;
    state.portsW = w; state.portsH = h;
    clear(el.ports);
    clear(el.portList);
    if (!top.length) return void el.ports.appendChild(nothing());
    Core.treemap(top.map(function (r) { return r[1]; }), w, h).forEach(function (rect, i) {
      var port = top[i][0], info = Core.portInfo(port), tile = tint(node("div", "am-tile"), info.group), row = node("li");
      var full = (info.known ? "Port " + port + ", " + info.name : info.name) + ": " + Core.fmtInt(top[i][1]) + " alerts";
      tile.style.left = r1(rect[0]) + "px"; tile.style.top = r1(rect[1]) + "px";
      tile.style.width = r1(rect[2]) + "px"; tile.style.height = r1(rect[3]) + "px";
      if (rect[2] < 70 || rect[3] < 46) tile.className += " is-small";
      tile.setAttribute("role", "listitem");
      tile.title = full;
      tile.appendChild(node("span", "visually-hidden", full));
      if (rect[2] >= 42 && rect[3] >= 26) tile.appendChild(decorative(node("span", "am-tile-port", String(port))));
      if (info.known && rect[2] >= 104 && rect[3] >= 70) tile.appendChild(decorative(node("span", "am-tile-name", info.name)));
      if (rect[2] >= 104 && rect[3] >= 96) tile.appendChild(decorative(node("span", "am-tile-n", Core.fmtBig(top[i][1]))));
      el.ports.appendChild(tile);
      row.appendChild(tint(decorative(node("span", "am-dot")), info.group));
      row.appendChild(node("span", "am-portlist-name", info.known ? port + " \u00b7 " + info.name : info.name));
      row.appendChild(node("span", "am-portlist-n", Core.fmtBig(top[i][1])));
      el.portList.appendChild(row);
    });
  }
  // "What changed today": ports whose last 24 hours are far from an average day this week. Hidden when the feed
  // cannot say. When nothing stands out it says so, because a quiet day is news too.
  function renderChanged(changes) {
    el.changed.hidden = !changes;
    clear(el.changedList);
    if (!changes) return;
    var found = Core.changeSummary(changes.rows);
    found.up.forEach(function (c) {
      var li = node("li"), body = node("div"), link = node("a", "", "What to do"), meta = node("span", "am-feed-meta");
      var known = Core.portInfo(c.port).known;
      li.appendChild(decorative(node("span", "am-up-x", c.times + "\u00d7")));
      body.appendChild(node("span", "am-up-name", c.name));
      meta.appendChild(doc.createTextNode((known ? "Port " + c.port + ", " : "") + c.times + " times its average day. "));
      link.setAttribute("href", "#" + (ADVICE[c.group] || "am-advice"));
      link.appendChild(node("span", "visually-hidden", " about " + c.name));
      meta.appendChild(link);
      body.appendChild(meta);
      li.appendChild(body);
      el.changedList.appendChild(li);
    });
    el.changedList.hidden = !found.up.length;
    el.changedNone.hidden = found.up.length > 0;
    el.changedDown.hidden = !found.down.length;
    el.changedDown.textContent = "Down by a third or more: " + Core.listText(found.down) + ".";
    el.changedNote.textContent = (changes.at ? "Recorded " + Core.utcStamp(Date.parse(changes.at)) + ": the 24 hours before that" : "The last 24 hours") +
      ", against an average day this week. A rise is worth checking, not an alarm: one busy attacker can cause it.";
  }
  function renderPaths(urls) {
    clear(el.paths);
    if (!urls.length) return void el.paths.appendChild(nothing("li"));
    urls.slice(0, 8).forEach(function (r) {
      var li = node("li"), why = Core.pathWhy(r[0]);
      li.appendChild(node("code", "am-path", r[0]));
      li.appendChild(node("span", "am-path-n", Core.fmtInt(r[1])));
      if (why) li.appendChild(node("span", "am-path-why", why));
      el.paths.appendChild(li);
    });
  }
  function renderUk(month) {
    var text = Core.ukLensText(month), name = Core.monthName(month.label);
    el.ukSource.textContent = text.source ? text.source + "." : NOT_YET;
    el.ukSourceRank.textContent = text.sourceRank || "\u2013";
    el.ukTarget.textContent = text.target ? text.target + "." : "";
    el.ukTargetRank.textContent = text.targetRank || "\u2013";
    el.ukMonth.textContent = !name ? "" : "Figures for " + name + (state.feed.recorded ? ", up to when this sample was recorded." : " so far.");
  }
  function showUnavailable() {
    [[el.types, "li"], [el.trends, "p"], [el.ports, "p"], [el.paths, "li"]].forEach(function (panel) {
      clear(panel[0]);
      panel[0].appendChild(nothing(panel[1]));
    });
    el.ukSource.textContent = NOT_YET;
  }
  // Redraw a panel only when its part of the feed has changed since the last response.
  function show(key, value, render) {
    var sig = JSON.stringify(value);
    if (state.shown[key] === sig) return;
    state.shown[key] = sig;
    render(value);
  }
  function applyFeed(feed) {
    state.held = Core.holdRadar(state.held, RADAR_PARTS ? feed.radar : null, Date.now());
    feed.radar = state.held.radar;      // the Radar figures on show, which are not always this answer's
    state.feed = feed;
    feed.batches.forEach(function (b) { state.batchSize = Math.max(state.batchSize, b.alerts.length); });
    if (!feed.recorded && !feed.minuteSeries.length) state.minutes = state.minutes.concat(feed.stats.minute).slice(-SPARK_POINTS);
    show("stats", feed.stats, renderStats);
    show("spark", [feed.minuteSeries, state.minutes], renderSpark);
    show("sample", state.batchSize, renderSampleNote);
    show("types", feed.types, renderTypes);
    show("trend", feed.trend, renderTrend);
    show("ports", feed.ports, renderPorts);
    if (el.changed) show("changes", feed.changes, renderChanged);
    show("urls", feed.urls, renderPaths);
    show("month", feed.month, renderUk);
    if (RADAR_PARTS) show("radar", feed.radar, renderRadar);
    renderStale(feed);
  }

  /* ---------- Panels built from the sample played so far ---------- */

  function filters() { return { ukOnly: state.view === "uk", groups: state.groups }; }
  function visible(a) { return state.groups[a.group] && (state.view === "world" || a.uk); }
  function renderFeed() {
    var rows = (state.view === "uk" ? state.historyUk : state.history).filter(function (a) { return state.groups[a.group]; }).slice(0, FEED_ROWS);
    clear(el.feed);
    if (!rows.length) {
      el.feed.appendChild(node("li", "am-none", !state.tally.total ? "Waiting for the first update." :
        state.view === "uk" ? "No sampled alert has involved the UK yet." : "No sampled alert matches the services switched on."));
      return;
    }
    rows.forEach(function (a) {
      var li = node("li"), route = node("span", "am-feed-route", countryName(a.src));
      route.appendChild(decorative(node("span", "am-feed-arrow", " \u2192 ")));
      route.appendChild(node("span", "visually-hidden", " to "));
      route.appendChild(doc.createTextNode(countryName(a.dst)));
      li.appendChild(tint(decorative(node("span", "am-dot")), a.group));
      li.appendChild(route);
      li.appendChild(node("span", "am-feed-meta", a.t + " UTC \u00b7 " + GROUPS[a.group].label + (a.port ? " \u00b7 port " + a.port : "")));
      el.feed.appendChild(li);
    });
  }
  function renderTable() {
    var rows = Core.topPairs(state.tally, filters(), TOP_PAIRS);
    clear(el.tableBody);
    rows.forEach(function (r) {
      var tr = node("tr");
      tr.appendChild(node("td", "", countryName(r.src)));
      tr.appendChild(node("td", "", countryName(r.dst)));
      tr.appendChild(node("td", "am-num", Core.fmtInt(r.count)));
      tr.appendChild(node("td", "", GROUPS[r.group].label));
      el.tableBody.appendChild(tr);
    });
    if (!rows.length) {
      var cell = node("td", "am-none", "Nothing to list yet.");
      cell.colSpan = 4;
      el.tableBody.appendChild(node("tr")).appendChild(cell);
    }
  }
  function renderCounts() {
    var t = state.tally;
    el.ukLine.textContent = Core.fmtInt(t.uk) + " of " + Core.fmtInt(t.total) + " sampled alerts involved the UK";
    el.ukLine.hidden = state.view !== "uk";
    el.ukCount.textContent = !t.total ? "No alerts have been sampled on this page yet." :
      "Of the " + Core.fmtInt(t.total) + " sampled alerts on this page so far, " + Core.fmtInt(t.uk) + " involved the UK.";
    renderFlowNote();
  }
  // The Radar data while the flow chart is showing it ("Real websites"), otherwise null.
  function radarInFlow() { return state.flow === "radar" && state.feed ? state.feed.radar : null; }
  function staleNote(radar) { return radar.stale ? " These figures may be out of date." : ""; }
  function renderFlowNote() {
    var radar = radarInFlow();
    el.flowNote.textContent = radar ? "Attacks that Cloudflare blocked on its customers\u2019 websites, " + Core.periodText(radar.from, radar.to) +
      ". Band width is the share of all blocked web attack traffic. Not live: these are 7-day totals." + staleNote(radar)
      : "Sampled alerts on this page so far: " + Core.fmtInt(state.tally.total) + ". Targets are where the decoy servers sit.";
  }
  function labelMap(force) {
    var now = Date.now(), t = state.tally, lead = Core.flowData(t, 1);
    if (!force && now - state.labelAt < 10000) return;
    state.labelAt = now;
    el.canvas.setAttribute("aria-label", !t.total ? "World map of sampled alerts. Waiting for the first update." :
      "World map of sampled alerts. " + Core.fmtInt(t.total) + " shown so far." +
      (lead.sources[0] ? " Most come from " + countryName(lead.sources[0].code) + "." : "") +
      (lead.targets[0] ? " Most land in " + countryName(lead.targets[0].code) + "." : "") + " The table under the map lists the busiest routes.");
  }
  // Two-column flow chart, drawn at one SVG unit per pixel so its 13px labels stay 13px at any width.
  // It shows the sample played so far (counts of alerts, top 8 each side) or, when "Real websites" is chosen,
  // Radar's routes (percentages, top 10 each side).
  function renderFlow() {
    var radar = radarInFlow(), rows = radar ? 10 : 8, fmt = radar ? Core.fmtPct : Core.fmtInt;
    var data = radar ? Core.radarFlow(radar.pairs, rows) : Core.flowData(state.tally, rows), W = Math.max(240, Math.floor(el.flow.parentNode.clientWidth));
    var gutter = W < 460 ? 116 : 156, top = 24, H = top + rows * 30, bar = 8, x0 = gutter, x1 = W - gutter - bar, mid = (x0 + bar + x1) / 2;
    var counts = function (list) { return list.map(function (n) { return n.count; }); };
    var names = function (list) { return list.slice(0, 3).map(function (n) { return countryName(n.code) + " " + Core.fmtInt(n.count); }).join(", "); };
    state.flowW = W;
    clear(el.flow);
    el.flow.setAttribute("viewBox", "0 0 " + W + " " + H);
    el.flow.setAttribute("width", W);
    el.flow.setAttribute("height", H);
    if (!data.sources.length || !data.targets.length) {
      el.flow.setAttribute("aria-label", "Flow chart of the sample. Waiting for the first update.");
      return;
    }
    el.flow.setAttribute("aria-label", radar ? "Flow chart of blocked attacks on real websites, " + Core.periodText(radar.from, radar.to) + ". Biggest routes: " +
      radar.pairs.slice(0, 3).map(function (p) { return countryName(p[0]) + " to " + countryName(p[1]) + " " + fmt(p[2]); }).join(", ") + "."
      : "Flow chart of the sample so far. Biggest sources: " + names(data.sources) + ". Biggest targets: " + names(data.targets) + ".");
    ruler.font = "13px " + window.getComputedStyle(doc.body).fontFamily;
    var k = Math.min(Core.fitScale(counts(data.sources), H - top, 6, 20), Core.fitScale(counts(data.targets), H - top, 6, 20));
    var left = Core.stackNodes(counts(data.sources), k, top, 6, 20), right = Core.stackNodes(counts(data.targets), k, top, 6, 20);
    var outAt = left.map(function (n) { return n.y; }), inAt = right.map(function (n) { return n.y; }), bands = [];
    data.links.forEach(function (l) {
      var a = outAt[l.s], b = inAt[l.t], th = Math.max(1, l.count * k);
      var band = svg("path", { "class": "am-flow-band" + (l.uk ? " is-uk" : ""), d: "M" + xy(x0 + bar, a) + " C" + xy(mid, a) + " " + xy(mid, b) + " " + xy(x1, b) +
        " L" + xy(x1, b + th) + " C" + xy(mid, b + th) + " " + xy(mid, a + th) + " " + xy(x0 + bar, a + th) + " Z" });
      band.appendChild(svg("title")).textContent = countryName(data.sources[l.s].code) + " to " + countryName(data.targets[l.t].code) + ": " + fmt(l.count);
      outAt[l.s] += l.count * k;
      inAt[l.t] += l.count * k;
      bands.push({ uk: l.uk, el: band });
    });
    bands.sort(function (a, b) { return a.uk - b.uk; }).forEach(function (b) { el.flow.appendChild(b.el); });      // UK bands on top
    el.flow.appendChild(svg("text", { x: x0 + bar, y: 13, "text-anchor": "end", "class": "am-flow-head" })).textContent = "From";
    el.flow.appendChild(svg("text", { x: x1, y: 13, "text-anchor": "start", "class": "am-flow-head" })).textContent = "To";
    [[data.sources, left, x0, x0 - 8, "end"], [data.targets, right, x1, x1 + bar + 8, "start"]].forEach(function (col) {
      col[0].forEach(function (n, i) {
        var at = col[1][i], cls = n.code === "GB" ? " is-uk" : "", num = " " + fmt(n.count), name = countryName(n.code), room = gutter - 12 - ruler.measureText(num).width;
        var label = svg("text", { x: col[3], y: r1(at.y + at.h / 2), "text-anchor": col[4], "dominant-baseline": "central", "class": "am-flow-label" + cls });
        el.flow.appendChild(svg("rect", { x: col[2], y: r1(at.y), width: bar, height: r1(at.h), rx: 1.5, "class": "am-flow-node" + cls }));
        if (radar && has(SHORT_NAME, n.code) && ruler.measureText(name).width > room) name = SHORT_NAME[n.code];      // a percentage leaves less room than a count
        label.textContent = fitText(name, room);
        label.appendChild(svg("tspan", { "class": "am-flow-n" })).textContent = num;
        el.flow.appendChild(label);
      });
    });
  }
  // Which data the flow chart shows: "decoy" (the sample) or "radar" (real websites). Only that card changes.
  function setFlow(mode) {
    state.flow = mode === "radar" && state.feed && state.feed.radar ? "radar" : "decoy";
    el.flowDecoy.setAttribute("aria-pressed", String(state.flow === "decoy"));
    el.flowRadar.setAttribute("aria-pressed", String(state.flow === "radar"));
    el.flowWeb.hidden = state.flow !== "radar";
    renderFlowNote();
    renderFlow();
  }
  // Everything that hangs on the feed's "radar" key: the chart's switch, its table, the block in the UK lens and
  // the extra lines under "About this data". Without the key they all stay hidden.
  function renderRadar(radar) {
    var period = radar ? Core.periodText(radar.from, radar.to) : "", place = radar && radar.ddosTargets ? Core.ukWebText(radar.ddosTargets) : null;
    var pct = function (r) { return countryName(r[0]) + " " + Core.fmtPct(r[1]); };
    [el.flowControls, el.aboutRadar, el.aboutRadarTarget, el.creditRadar].forEach(function (n) { n.hidden = !radar; });
    el.ukWeb.hidden = !radar || (!place && !radar.ukSources.length);
    clear(el.flowTableBody);
    clear(el.ukWebSources);
    if (!radar) return void setFlow("decoy");
    el.ukDdos.hidden = !place;
    el.ukDdosRank.textContent = place && place.rank ? place.rank : "\u2013";
    el.ukDdosText.textContent = place ? place.text : "";
    el.ukWebLead.hidden = el.ukWebSources.hidden = !radar.ukSources.length;
    radar.ukSources.slice(0, 5).forEach(function (r) { el.ukWebSources.appendChild(barRow(countryName(r[0]), Core.fmtPct(r[1]), r[1])); });
    el.ukWebNote.textContent = "Cloudflare Radar, " + period + ". A UK website here is one whose owner is billed in the UK. One large attack can dominate a week." + staleNote(radar);
    el.flowOrigins.hidden = !radar.origins.length;
    el.flowOrigins.textContent = "Biggest sources overall: " + radar.origins.slice(0, 5).map(pct).join(", ") + ".";
    el.flowTableCap.textContent = "Blocked attacks on real websites by route, " + period;
    radar.pairs.forEach(function (p) {
      var tr = node("tr");
      tr.appendChild(node("td", "", countryName(p[0])));
      tr.appendChild(node("td", "", countryName(p[1])));
      tr.appendChild(node("td", "am-num", Core.fmtPct(p[2])));
      el.flowTableBody.appendChild(tr);
    });
    setFlow(state.flow);
  }
  function refreshSample() {      // after a new batch, or when the view or a chip changes
    renderFeed();
    renderTable();
    renderCounts();
    redraw();
  }

  /* ---------- The map ---------- */

  // A country's anchor in canvas pixels, or null when the country is unknown.
  function point(code) {
    var anchors = state.world && state.world.anchors;
    if (code === "??" || !anchors || !has(anchors, code) || !state.proj) return null;
    return state.points[code] || (state.points[code] = state.proj(Number(anchors[code][0]), Number(anchors[code][1])));
  }
  function trace(ctx, rings) {
    rings.forEach(function (ring) {
      ring.forEach(function (p, i) {
        var xy = state.proj(p[0], p[1]);
        if (i) ctx.lineTo(xy[0], xy[1]); else ctx.moveTo(xy[0], xy[1]);
      });
      ctx.closePath();
    });
  }
  // The base map is drawn once to an offscreen canvas and copied on every frame. It is redrawn only on resize.
  function layoutMap() {
    var w = el.canvas.clientWidth;
    if (!state.world || !w) return;
    var proj = Core.fitProjection(w), h = Math.round(proj.height), dpr = Math.min(2, window.devicePixelRatio || 1);
    var base = state.base || (state.base = doc.createElement("canvas")), ctx = base.getContext("2d"), uk = null;
    state.proj = proj; state.w = w; state.dpr = dpr; state.points = Object.create(null);
    el.canvas.style.height = h + "px";
    el.canvas.width = base.width = Math.round(w * dpr);
    el.canvas.height = base.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = FIELD;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = RAISED; ctx.strokeStyle = BORDER; ctx.lineWidth = 0.6; ctx.lineJoin = "round";
    state.world.countries.forEach(function (c) {
      ctx.beginPath();
      trace(ctx, c.rings);
      ctx.fill("evenodd");
      ctx.stroke();
      if (c.id === "GB") uk = c;
    });
    if (uk) {
      var at = proj(-11.5, 57.5);
      ctx.beginPath();
      trace(ctx, uk.rings);
      ctx.strokeStyle = GOLD; ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = GOLD; ctx.textAlign = "right"; ctx.textBaseline = "middle";
      ctx.font = "600 13px \"Segoe UI\", \"Helvetica Neue\", Helvetica, Arial, sans-serif";
      ctx.fillText("UK", at[0], at[1]);
    }
    state.arcs = []; state.pulses = [];      // their pixel positions are out of date; the next batch draws new ones
    redraw();
  }
  function ring(ctx, at, radius, color, alpha, width) {
    ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(at[0], at[1], radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  function arrowHead(ctx, x, y, angle, size, color) {      // tip at x, y
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.globalAlpha = 1; ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(-size, size * 0.45); ctx.lineTo(-size, -size * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  function startFrame() {
    var ctx = el.canvas.getContext("2d");
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.drawImage(state.base, 0, 0);
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    ctx.lineCap = "round";
    return ctx;
  }
  function curvePoint(a, c, b, t) {
    var u = 1 - t;
    return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
  }
  function drawArc(ctx, arc, age, now) {
    var color = GROUPS[arc.group].color, a = arc.a, b = arc.b, c = arc.c, t = Math.min(1, age / TRAVEL);
    var fade = age < TRAVEL ? 1 : 1 - (age - TRAVEL) / FADE;
    t = t < 0.5 ? 2 * t * t : 1 - Math.pow(2 - 2 * t, 2) / 2;      // ease in and out
    var head = curvePoint(a, c, b, t);
    ctx.lineCap = "round";
    ctx.globalAlpha = 0.2 * fade; ctx.strokeStyle = color; ctx.lineWidth = arc.width + 6;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.quadraticCurveTo(a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, head[0], head[1]);
    ctx.stroke();
    ctx.globalAlpha = 0.84 * fade; ctx.lineWidth = arc.width;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.quadraticCurveTo(a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, head[0], head[1]);
    ctx.stroke();
    if (age < TRAVEL) {
      var u = 1 - t;
      arrowHead(ctx, head[0], head[1], Math.atan2(u * (c[1] - a[1]) + t * (b[1] - c[1]), u * (c[0] - a[0]) + t * (b[0] - c[0])), 6 + arc.width, color);
    } else if (!arc.landed) {
      arc.landed = true;
      state.pulses.push({ at: b, group: arc.group, uk: arc.uk, gold: false, born: now });
    }
    if (arc.uk) ring(ctx, arc.ukAtSource ? a : b, 6, GOLD, fade, 1.5);
  }
  // One animated frame: the base map, every live arc and every ring pulse.
  function paint(now) {
    var ctx = startFrame();
    state.arcs = state.arcs.filter(function (arc) {
      var age = (now - arc.born) / 1000;
      if (age >= TRAVEL + FADE) return false;
      if (visible(arc)) drawArc(ctx, arc, age, now);
      return true;
    });
    state.pulses = state.pulses.filter(function (p) {
      var k = (now - p.born) / 1000 / PULSE;
      if (k >= 1) return false;
      if (visible(p)) {
        ring(ctx, p.at, 4 + 16 * k, GROUPS[p.group].color, 0.28 * (1 - k), 4);
        ring(ctx, p.at, 3 + 11 * k, GROUPS[p.group].color, 0.9 * (1 - k), 1.6);
        if (p.gold) ring(ctx, p.at, 7, GOLD, 1 - k, 1.5);
      }
      return true;
    });
    ctx.globalAlpha = 1;
  }
  // The still picture, for reduced motion and for Pause: the busiest routes of the sample so far.
  function drawStatic() {
    var ctx = startFrame(), rows = Core.topPairs(state.tally, filters(), TOP_PAIRS), max = rows.length ? rows[0].count : 1;
    rows.slice().reverse().forEach(function (r) {      // smallest first, so the busiest routes sit on top
      var a = point(r.src), b = point(r.dst), color = GROUPS[r.group].color, width = 1.2 + 2.8 * Math.sqrt(r.count / max);
      if (a && b && r.src !== r.dst) {
        var c = Core.controlPoint(a, b);
        ctx.globalAlpha = 0.8; ctx.strokeStyle = color; ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.quadraticCurveTo(c[0], c[1], b[0], b[1]);
        ctx.stroke();
        arrowHead(ctx, b[0], b[1], Math.atan2(b[1] - c[1], b[0] - c[0]), 6 + width, color);
      } else if (a || b) {
        ring(ctx, a || b, 4 + width, color, 0.9, 1.5);
      }
      if (r.src === "GB" && a) ring(ctx, a, 6, GOLD, 1, 1.5);
      if (r.dst === "GB" && b) ring(ctx, b, 6, GOLD, 1, 1.5);
    });
    ctx.globalAlpha = 1;
  }
  function still() { return state.paused || state.idle || state.reduce; }
  function canRun() { return !still() && !state.hidden && !!state.base; }
  function redraw() {
    if (!state.base) return;
    if (still()) drawStatic(); else if (!state.raf) paint(performance.now());
  }
  // Start arcs whose turn has come. Same-country alerts and alerts with an unknown end become a ring, not an arc.
  function launch(now) {
    while (state.queue.length && state.queue[0].at <= now) {
      var item = state.queue.shift(), arc = item.arc, a = point(arc.src), b = point(arc.dst);
      if (now - item.at > 2000) continue;      // too late to be worth showing (the tab was in the background)
      if (a && b && arc.src !== arc.dst) {
        state.arcs.push({ a: a, b: b, c: Core.controlPoint(a, b), group: arc.group, count: arc.count, uk: arc.uk, ukAtSource: arc.src === "GB",
          width: Core.arcWidth(arc.count), born: now, landed: false });
      } else if (a || b) {
        state.pulses.push({ at: a || b, group: arc.group, uk: arc.uk, gold: (a ? arc.src : arc.dst) === "GB", born: now });
      }
    }
    state.arcs = Core.capArcs(state.arcs, MAX_ARCS);
    if (state.pulses.length > 80) state.pulses = state.pulses.slice(-80);
  }
  // The one animation loop. It stops by itself when nothing is moving, and never runs while paused or hidden.
  function frame(now) {
    state.raf = 0;
    launch(now);
    paint(now);
    kick();
  }
  function kick() {
    if (!state.raf && canRun() && (state.arcs.length || state.pulses.length || state.queue.length)) state.raf = requestAnimationFrame(frame);
  }

  /* ---------- Feed: recorded playback or live polling ---------- */

  function get(url, fresh) {
    return fetch(url, fresh ? { cache: "no-store" } : {}).then(function (r) {
      if (!r.ok) throw new Error(url + " " + r.status);
      return r.json();
    });
  }
  function remember(alerts) {
    state.history = alerts.concat(state.history).slice(0, HISTORY);
    state.historyUk = alerts.filter(function (a) { return a.uk; }).concat(state.historyUk).slice(0, HISTORY_UK);
  }
  function launchBatch(batch) {
    if (!canRun() || state.delayed) return;
    var arcs = Core.mergeBatch(batch.alerts), now = performance.now(), gap = state.feed.pollSeconds * 1000 / Math.max(1, arcs.length);
    arcs.forEach(function (arc, i) { state.queue.push({ at: now + i * gap, arc: arc }); });      // spread across the poll interval
    kick();
  }
  function releasePlay() {
    var play = state.play;
    if (!play || play.i >= play.alerts.length) { state.play = null; return; }
    var alert = play.alerts[play.i++];
    alert.t = play.t;
    if (play.count) Core.addToTally(state.tally, [alert]);
    remember([alert]);
    if (play.count && state.flow === "decoy") renderFlow();
    refreshSample();
    labelMap(false);
    if (play.i >= play.alerts.length) { state.play = null; return; }
    play.timer = setTimeout(releasePlay, play.gap);
  }
  // Finish a batch that is still being played out, so a pause or the next update never drops real alerts.
  function flushPlay() {
    var play = state.play;
    if (!play) return;
    clearTimeout(play.timer);
    var rest = play.alerts.slice(play.i);
    rest.forEach(function (a) { a.t = play.t; });
    if (play.count) Core.addToTally(state.tally, rest);
    remember(rest);
    state.play = null;
    if (play.count && state.flow === "decoy") renderFlow();
    refreshSample();
    labelMap(false);
  }
  // Take one batch. `count` is false when a recording replays, so no alert is ever counted twice.
  // A live batch is played out across the poll interval, so the map stays busy between updates.
  function ingest(batch, count) {
    flushPlay();
    batch.alerts.forEach(function (a) { a.t = batch.t; });
    var live = count && state.feed && !state.feed.recorded && !state.reduce && !state.paused && !state.idle;
    if (!live) {
      if (count) Core.addToTally(state.tally, batch.alerts);
      remember(batch.alerts);
      if (count) {
        if (state.flow === "decoy") renderFlow();
        labelMap(false);
      }
      refreshSample();
      launchBatch(batch);
      return;
    }
    state.play = { alerts: batch.alerts, t: batch.t, count: count, i: 0, gap: Math.max(40, state.feed.pollSeconds * 1000 / Math.max(1, batch.alerts.length)), timer: 0 };
    launchBatch(batch);
    releasePlay();
  }
  function schedule(ms) {
    clearTimeout(state.timer);
    state.timer = state.paused || state.idle || state.hidden ? 0 : setTimeout(step, ms);
  }
  function step() {
    var feed = state.feed;
    state.timer = 0;
    if (feed && feed.recorded) {
      if (!feed.batches.length) return;
      ingest(feed.batches[state.cursor], !state.looped);
      if (++state.cursor >= feed.batches.length) { state.cursor = 0; state.looped = true; }
      return schedule(feed.pollSeconds * 1000);
    }
    if (state.busy) return;      // a request is already on its way; it schedules the next one
    state.busy = true;
    get(FEED_URL, true).then(Core.normaliseFeed).then(function (next) {
      if (!next) throw new Error("feed: unusable");
      return next;
    }).then(function (next) {
      var first = !state.feed, batch = next.batches[0];
      state.busy = false;
      state.failed = false;
      try {
        applyFeed(next);
        if (first) { state.lastFresh = Date.now(); setMapNote(); }
        if (!next.recorded && batch && state.seen.indexOf(batch.t) < 0) {      // new when its time has not been shown lately
          state.seen = [batch.t].concat(state.seen).slice(0, 8);
          state.lastFresh = Date.now();
          state.delayed = false;
          ingest(batch, true);
        }
        updateStatus();
      } finally {
        schedule(next.recorded ? 0 : next.pollSeconds * 1000);
      }
    }, function () {
      state.busy = false;
      if (!state.feed && !state.failed) { state.failed = true; showUnavailable(); setMapNote(); }      // nothing to show: say so, keep still, retry quietly
      updateStatus();
      schedule(state.feed ? state.feed.pollSeconds * 1000 : RETRY_MS);
    });
  }

  /* ---------- Controls, visibility and resize ---------- */

  function setMapNote() {
    var lines = " Thicker lines mean more alerts.", feed = state.feed;
    el.mapNote.textContent = !feed && state.failed ? "" : state.idle ? "Paused after no activity. The map shows the busiest routes in the sample so far." + lines
      : state.paused ? "Paused. The map shows the busiest routes in the sample so far." + lines
      : state.reduce ? "Animation is off because your device asks for reduced motion. The map shows the busiest routes in the sample so far." + lines
      : feed && feed.recorded ? "Replaying " + feed.batches.length + " recorded updates on a loop. Each line travels from where an alert came from to the decoy it hit." + lines
      : "Each line travels from where an alert came from to the decoy it hit." + lines;
  }
  // Pause, tab visibility or the reduced-motion setting changed.
  function runStateChanged() {
    cancelAnimationFrame(state.raf);
    clearTimeout(state.timer);
    state.raf = 0; state.timer = 0; state.queue = [];
    if (still() || state.hidden) { state.arcs = []; state.pulses = []; flushPlay(); }
    setMapNote();
    redraw();
    if (!state.paused && !state.idle && !state.hidden) {
      state.lastFresh = Date.now();
      state.delayed = false;
      step();
    }
    updateStatus();
  }
  function idleMs() {
    var n = Number(root.getAttribute("data-idle-ms"));
    return n >= 1000 && n <= IDLE_MS ? n : IDLE_MS;
  }
  function armIdle() {
    clearTimeout(state.idleTimer);
    state.idleTimer = state.hidden ? 0 : setTimeout(enterIdle, idleMs());
  }
  function enterIdle() {
    state.idleTimer = 0;
    if (state.idle || state.paused || state.hidden) return;
    if (!state.feed) return armIdle();
    state.idle = true;
    if (el.pause) el.pause.hidden = true;
    if (el.resume) { el.resume.hidden = false; el.resume.focus(); }
    runStateChanged();
  }
  function leaveIdle() {
    if (!state.idle) return;
    state.idle = false;
    if (el.resume) el.resume.hidden = true;
    if (el.pause) { el.pause.hidden = false; el.pause.focus(); }
    armIdle();
    runStateChanged();      // catches up with the live feed
  }
  function noteActivity() {
    if (state.idle) return;      // only the resume control starts the feed again
    armIdle();
  }
  function setView(view) {
    state.view = view;
    el.viewWorld.setAttribute("aria-pressed", String(view === "world"));
    el.viewUk.setAttribute("aria-pressed", String(view === "uk"));
    refreshSample();
  }
  Array.prototype.forEach.call(doc.querySelectorAll(".am-dot[data-group]"), function (dot) {      // the legend's colours, on the advice cards
    if (GROUPS[dot.getAttribute("data-group")]) tint(dot, dot.getAttribute("data-group"));
  });
  el.viewWorld.addEventListener("click", function () { setView("world"); });
  el.viewUk.addEventListener("click", function () { setView("uk"); });
  if (RADAR_PARTS) {
    el.flowDecoy.addEventListener("click", function () { setFlow("decoy"); });
    el.flowRadar.addEventListener("click", function () { setFlow("radar"); });
  }
  el.pause.addEventListener("click", function () {
    state.paused = !state.paused;
    el.pause.textContent = state.paused ? "Play" : "Pause";      // the label carries the state, so no aria-pressed here
    if (state.idle) { state.idle = false; if (el.resume) el.resume.hidden = true; el.pause.hidden = false; }
    runStateChanged();
    armIdle();
  });
  if (el.resume) el.resume.addEventListener("click", leaveIdle);
  ["pointerdown", "keydown", "wheel", "touchstart"].forEach(function (name) {
    doc.addEventListener(name, noteActivity, { passive: true });
  });
  GROUPS.forEach(function (g, i) {      // one toggle chip per service group; together they are the legend
    var chip = node("button", "filter am-chip");
    chip.type = "button";
    chip.setAttribute("aria-pressed", "true");
    chip.appendChild(tint(decorative(node("span", "am-dot")), i));
    chip.appendChild(node("span", "am-chip-label", g.label));
    chip.addEventListener("click", function () {
      state.groups[i] = !state.groups[i];
      chip.setAttribute("aria-pressed", String(state.groups[i]));
      refreshSample();
    });
    el.chips.appendChild(chip);
  });
  doc.addEventListener("visibilitychange", function () {
    state.hidden = doc.hidden;
    if (state.hidden) { clearTimeout(state.idleTimer); state.idleTimer = 0; }
    else armIdle();
    runStateChanged();
  });
  if (motion.addEventListener) motion.addEventListener("change", function () { state.reduce = motion.matches; runStateChanged(); });

  function onResize() {
    clearTimeout(state.resizeTimer);
    state.resizeTimer = setTimeout(function () {
      if (el.canvas.clientWidth !== state.w) layoutMap();
      if (!state.feed) return;
      if (el.ports.clientWidth !== state.portsW || el.ports.clientHeight !== state.portsH) renderPorts();
      if (Math.floor(el.flow.parentNode.clientWidth) !== state.flowW) renderFlow();
    }, 120);
  }
  if (window.ResizeObserver) {
    var watcher = new ResizeObserver(onResize);
    watcher.observe(el.canvas.parentNode);
    watcher.observe(el.ports);
  }
  window.addEventListener("resize", onResize);

  /* ---------- Start ---------- */

  setInterval(function () {      // once a second: the "updated Ns ago" text, and the delayed-feed rule
    var feed = state.feed;
    if (feed && !feed.recorded && !state.paused && !state.idle && !state.hidden && !state.delayed && Date.now() - state.lastFresh > DELAY_MS) {
      state.delayed = true;      // live, but no new batch for 50 seconds: say so and stop launching arcs
      state.queue = [];
    }
    if (!state.hidden) updateStatus();
  }, 1000);
  armIdle();
  setMapNote();
  updateStatus();
  renderFeed();
  renderTable();
  renderCounts();
  renderFlow();
  get(WORLD_URL, false).then(function (world) {
    if (!world || !Array.isArray(world.countries) || !world.anchors || !world.names) throw new Error("world: unusable");
    state.world = world;
    el.mapMsg.hidden = true;
    layoutMap();
  }).catch(function () {
    el.mapMsg.textContent = "The map outlines could not be loaded.";
  }).then(step);      // the feed starts once country names are in (or known to be missing)
})();
