/* GOV Assured news page (image-led magazine front page): stories show the picture the publisher supplies in its own
   feed or article page (hotlinked from the publisher, never copied); stories without one get a placeholder drawn
   in the GOV Assured palette from the topic icon. Built from /api/news?view=all (the same public feeds as the
   homepage card). Top stories, a Latest rail, topic sections, official and UK blocks, a "Trending this week"
   strip, then the full grouped archive (London time) with type, topic and source filters and search.
   Stories link out to the original article in a new tab; nothing is republished and no outside images are
   loaded. Opened from the homepage as /news/#<id>, it goes to that story, opens its section, marks it and
   moves focus to it. Loaded with a plain src (strict CSP: no inline script or style). */
(function () {
  "use strict";

  // ---- vocabulary ----
  var TYPES = [
    { id: "press", label: "Security press", sources: ["Infosecurity Magazine", "The Register", "BleepingComputer", "The Hacker News", "Graham Cluley", "Computer Weekly", "SC Media"] },
    { id: "official", label: "Official", sources: ["NCSC", "ICO", "GOV.UK"] },
    { id: "uk", label: "UK news", sources: ["BBC", "The Guardian"] }
  ];
  var SOURCE_ORDER = [];
  TYPES.forEach(function (t) { t.sources.forEach(function (s) { SOURCE_ORDER.push(s); }); });
  var OFFICIAL = ["NCSC", "ICO", "GOV.UK"], UKNEWS = ["BBC", "The Guardian", "GOV.UK"];

  // Topics are tagged from headline and description keywords. Order is the order of the sections and the
  // priority for a card's main topic. `d` is the SVG path data for the icon (24x24, stroked).
  var TOPICS = [
    { id: "ransom", label: "Ransomware and extortion", short: "Ransomware", blurb: "Extortion gangs, encrypted systems and ransom demands.",
      re: /ransom|extortion|lockbit|akira|qilin|cl0p|\bclop\b|blackcat|alphv|black basta|scattered spider|encryptor/i,
      d: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3M12 14.5v2"/>' },
    { id: "breach", label: "Data breaches", short: "Data breaches", blurb: "Stolen, leaked and exposed data.",
      re: /breach|data leak|leaked|leaks\b|exposed? (?:data|records|customers|passwords)|data theft|stolen data|stole[n]? (?:data|records)|customer data|personal data|infostealer|credentials? (?:theft|dump)/i,
      d: '<ellipse cx="12" cy="5.5" rx="7" ry="2.8"/><path d="M5 5.5v6c0 1.6 3.1 2.8 7 2.8s7-1.2 7-2.8v-6M5 11.5v6c0 1.6 3.1 2.8 7 2.8s7-1.2 7-2.8v-6"/>' },
    { id: "vuln", label: "Security flaws and fixes", short: "Security flaws", blurb: "Software flaws, attacks that use them and the updates that fix them.",
      re: /vulnerabilit|\bCVE-\d|zero[- ]day|0-day|\bpatch|exploit|\bflaws?\b|\brce\b|remote code execution|security update|privilege escalation|bug bount|\bKEV\b/i,
      d: '<path d="M9 9a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0z"/><path d="M12 9v9M5 11h4M15 11h4M5 17h4M15 17h4M9 6 7 4M15 6l2-2"/>' },
    { id: "gov", label: "UK government and rules", short: "UK government", blurb: "Regulators, new laws and government cyber announcements.",
      re: /\bNCSC\b|\bGCHQ\b|home office|cabinet office|\bICO\b|information commissioner|\bofcom\b|cyber security (?:and resilience )?bill|\bUK (?:government|agency|authority|ministers?|regulator|parliament|police|ministry)\b|\bDWP\b|\bMPs?\b|parliament|legislation|\bminister|online safety|\bGDPR\b|regulator|national cyber/i,
      d: '<path d="m3 10 9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>' },
    { id: "state", label: "State-backed hacking and spying", short: "State-backed", blurb: "Hacking and spying by or for governments.",
      re: /nation[- ]state|state[- ](?:sponsored|backed)|espionage|\bAPTs?\d*\b|\bchin(?:a|ese)\b|\brussia|north korea|\biran|lazarus|salt typhoon|volt typhoon|\bGRU\b|cyber ?warfare|\bspy(?:ing|ware)?\b|sabotage|kremlin|beijing|moscow|pyongyang/i,
      d: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3.2 3 3.2 15 0 18M12 3c-3.2 3-3.2 15 0 18"/>' },
    { id: "ai", label: "AI and security", short: "AI", blurb: "Machine-learning attacks, defences and the risks of AI tools.",
      re: /\bAI\b|artificial intelligence|\bLLMs?\b|chatgpt|openai|anthropic|copilot|gemini|\bclaude\b|machine learning|deepfake|agentic|prompt injection|generative|\bchatbots?\b/i,
      d: '<rect x="7" y="7" width="10" height="10" rx="2"/><path d="M10 10h4v4h-4zM9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4"/>' },
    { id: "fraud", label: "Scams and fraud", short: "Scams and fraud", blurb: "Phishing, scams and the tricks used to fool people.",
      re: /\bscam|fraud|phish|smish|vish|social engineering|impersonat|money mule|\bBEC\b|romance scam|action fraud|fake (?:app|site|website|invoice|email|login)|con artist/i,
      d: '<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="m4 7 8 6 8-6"/>' }
  ];
  var GENERAL = { id: "general", label: "Cyber news", short: "Cyber news", d: '<path d="M5 4h14v16H5z"/><path d="M8 8h8M8 12h8M8 16h5"/>' };
  var ICON_SHIELD = '<path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6z"/><path d="m9 12 2 2 4-4"/>';
  var ICON_NEWS = GENERAL.d;
  // Incident tracker types (the API names them; the label text is always shown beside the icon).
  var INC = {
    ransom: { label: "Ransomware", d: TOPICS[0].d },
    breach: { label: "Data breach", d: TOPICS[1].d },
    outage: { label: "Outage", d: '<path d="M12 3v9"/><path d="M6.3 6.3a8 8 0 1 0 11.4 0"/>' },
    attack: { label: "Cyber attack", d: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="1.8"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>' },
    ddos: { label: "DDoS attack", d: '<path d="M3 12h4l3-8 4 16 3-8h4"/>' },
    scam: { label: "Scam or fraud", d: TOPICS[6].d },
    ico: { label: "ICO action", d: '<path d="M12 3v18M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0zM8 21h8"/>' }
  };
  var INC_ORDER = ["ransom", "breach", "attack", "ddos", "outage", "scam", "ico"];
  var TOPIC_BY_ID = {}; TOPICS.forEach(function (t) { TOPIC_BY_ID[t.id] = t; });

  // Trending keywords: counted over the last 7 days; the busiest few become filter chips.
  var TERMS = [
    ["Ransomware", /ransom/i], ["Phishing", /phish|smish|vish/i], ["Unpatched flaws", /zero[- ]day|0-day/i], ["Data breach", /breach|data leak|leaked/i],
    ["AI", /\bAI\b|artificial intelligence|\bLLMs?\b|openai|chatgpt|anthropic|copilot|gemini|agentic/i], ["Microsoft", /microsoft|windows|exchange server|azure|sharepoint|entra/i],
    ["Google", /google|chrome|android|gmail/i], ["Apple", /\bapple\b|\bios\b|iphone|macos/i], ["Cisco", /cisco/i], ["Fortinet", /fortinet|fortigate|fortios/i],
    ["Russia", /\brussia/i], ["China", /\bchin(?:a|ese)\b/i], ["North Korea", /north korea|lazarus/i], ["Iran", /\biran/i], ["NCSC", /\bNCSC\b/i], ["NHS", /\bNHS\b/i],
    ["Malware", /malware|trojan|infostealer|spyware|backdoor|loader|botnet/i], ["DDoS attacks", /\bddos\b/i], ["Supply chain", /supply[- ]chain|npm|pypi|github/i],
    ["Cloud", /\bcloud\b|aws|azure|kubernetes/i], ["Retail", /retail|shop|supermarket|marks|co-op|harrods/i], ["Crypto", /crypto|bitcoin|blockchain|wallet/i],
    ["Linux", /\blinux\b/i], ["Critical flaws", /critical (?:flaw|vulnerabilit|bug)|actively exploited|exploited in the wild/i], ["Law enforcement", /arrest|police|europol|\bFBI\b|\bNCA\b|sentenced|charged|extradit/i]
  ];

  var $ = function (id) { return document.getElementById(id); };
  var incEl = $("np-incidents"), heroEl = $("np-hero"), latestEl = $("np-latest"), topicsEl = $("np-topics"), officialEl = $("np-official"), ukEl = $("np-uk");
  var listEl = $("np-list"), countEl = $("np-count"), searchEl = $("np-search"), clearEl = $("np-clear"), activeEl = $("np-active"), barEl = $("np-bar");
  var typesEl = $("np-types"), sourcesEl = $("np-sources"), topicsFEl = $("np-topics-f"), magEl = $("np-mag"), archEl = $("np-archive");
  var trendEl = $("np-trending"), trendWrap = $("np-trend-wrap"), navEl = $("np-topicnav");
  if (!heroEl) return;

  var items = [];            // newest first
  var incidents = [];        // merged incident rows from the API (organisation read from headlines only)
  var incType = "", incMore = false;
  var heroIds = {};          // ids shown in Top stories
  var selected = {};         // source name -> true
  var query = "", topic = "", trend = "";
  var openState = {};        // archive period key -> open/closed once the reader has toggled it
  var expanded = {};         // topic id -> "Show more" is open
  var hitId = "", hitWhere = "";
  var lastSig = "";

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  }
  function safeUrl(u) { return typeof u === "string" && /^https?:\/\/[^\s"'<>]+$/i.test(u) ? u : ""; }
  function svg(d, cls) { return '<svg class="' + (cls || "np-ico") + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + d + "</svg>"; }

  // ---- dates (London time) ----
  var LONDON = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", year: "numeric", month: "numeric", day: "numeric" });
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  function parts(t) {
    var o = {};
    LONDON.formatToParts(t).forEach(function (p) { if (p.type !== "literal") o[p.type] = Number(p.value); });
    return o;
  }
  function dayIndex(p) { return Math.floor(Date.UTC(p.year, p.month - 1, p.day) / 86400000); }
  function periodOf(d, now) {
    var t = new Date(d);
    if (isNaN(t)) return { key: "older", label: "Earlier" };
    var n = parts(now), p = parts(t), i = dayIndex(p), today = dayIndex(n);
    var weekStart = today - ((new Date(Date.UTC(n.year, n.month - 1, n.day)).getUTCDay() + 6) % 7);
    var monthStart = Math.floor(Date.UTC(n.year, n.month - 1, 1) / 86400000);
    var lastMonthStart = Math.floor(Date.UTC(n.year, n.month - 2, 1) / 86400000);
    if (i >= today) return { key: "today", label: "Today" };
    if (i >= weekStart) return { key: "week", label: "This week" };
    if (i >= weekStart - 7) return { key: "lastweek", label: "Last week" };
    if (i >= monthStart) return { key: "month", label: "Earlier this month" };
    if (i >= lastMonthStart) return { key: "lastmonth", label: "Last month" };
    return { key: p.year + "-" + p.month, label: MONTHS[p.month - 1] + " " + p.year };
  }
  var DATE_FMT = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", year: "numeric" });
  function fmtDate(d) { var t = new Date(d); return isNaN(t) ? "" : DATE_FMT.format(t); }
  // "12 min ago", "3 h ago", "yesterday", "4 days ago"
  function agoText(d, now) {
    var t = Date.parse(d); if (isNaN(t)) return "";
    var ms = Math.max(0, now - t), m = Math.round(ms / 60000);
    if (m < 2) return "just now";
    if (m < 60) return m + " min ago";
    if (m < 60 * 6) return Math.floor(m / 60) + " h ago";
    var n = dayIndex(parts(new Date(now))) - dayIndex(parts(new Date(t)));
    return n <= 0 ? "today" : n === 1 ? "yesterday" : n + " days ago";
  }
  function isNew(i, now) { return i._t && now - i._t >= -300000 && now - i._t < 6 * 3600000; }
  function timeHtml(i, now) {
    return '<time data-t="' + esc(i.date) + '"' + (i._t ? ' datetime="' + esc(new Date(i._t).toISOString()) + '"' : "") + ">" + esc(agoText(i.date, now)) + "</time>";
  }

  // ---- tagging ----
  function tagsOf(i) {
    if (i._tags) return i._tags;
    var hay = i.title + " " + (i.summary || ""), out = [];
    TOPICS.forEach(function (t) { if (t.re.test(hay) || (t.id === "gov" && OFFICIAL.indexOf(i.source) !== -1)) out.push(t); });
    i._tags = out;
    return out;
  }
  function mainTopic(i) { return tagsOf(i)[0] || GENERAL; }

  // ---- filtering (one state for the whole page) ----
  function anySelected() { return Object.keys(selected).length > 0; }
  function filtering() { return anySelected() || !!query || !!topic || !!trend; }
  function trendRe() { for (var k = 0; k < TERMS.length; k++) if (TERMS[k][0] === trend) return TERMS[k][1]; return null; }
  function matches(i) {
    if (anySelected() && !selected[i.source]) return false;
    if (topic && !tagsOf(i).some(function (t) { return t.id === topic; })) return false;
    var hay = i.title + " " + (i.summary || "") + " " + i.source;
    if (trend) { var re = trendRe(); if (re && !re.test(hay)) return false; }
    if (!query) return true;
    hay = hay.toLowerCase();
    return query.split(/\s+/).every(function (w) { return hay.indexOf(w) !== -1; });
  }

  // ---- cards ----
  function flagHtml(i) { return i.id && i.id === hitId && hitWhere === "hero" ? '<span class="np-flag">Story you opened</span>' : ""; }
  // ---- pictures ----
  // The picture is the publisher's own (the API only passes on an https URL from the publisher's feed or article
  // page), loaded straight from them: lazy (except the lead), no referrer, a fixed 16:9 box so nothing shifts,
  // and empty alt text because the headline is written out beside it. A placeholder sits behind it and shows
  // when there is no picture or it fails to load.
  function imgUrl(i) { return typeof i.image === "string" && /^https:\/\/[^\s"'<>]+$/.test(i.image) ? i.image : ""; }
  function placeholder(tp, i) {
    var official = OFFICIAL.indexOf(i.source) !== -1;
    return '<span class="np-ph" aria-hidden="true">' + svg(official ? ICON_SHIELD : tp.d, "np-ph-ico") + (official ? '<span class="np-ph-src">' + esc(i.source) + "</span>" : "") + "</span>";
  }
  function media(i, tp, eager, tag) {
    var u = imgUrl(i);
    var im = u ? '<img class="np-img" src="' + esc(u) + '" alt="" width="640" height="360" referrerpolicy="no-referrer" decoding="async"' + (eager ? ' fetchpriority="high"' : ' loading="lazy"') + ">" : "";
    return '<div class="np-media' + (u ? "" : " np-noimg") + '">' + placeholder(tp, i) + im + (tag ? '<span class="np-topic">' + esc(tag) + "</span>" : "") + "</div>";
  }
  // size: "lead" | "md" | "sm"
  function card(i, now, size, forceTopic) {
    var url = safeUrl(i.url), tp = forceTopic || mainTopic(i), tags = tagsOf(i);
    var names = (size === "lead" ? (tags.length ? tags.slice(0, 2) : [GENERAL]) : [tp]).map(function (t) { return t.short; }).join(" · ");
    var hit = i.id && i.id === hitId && hitWhere === "hero";
    var title = esc(i.title);
    var link = url
      ? '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + title + '<span class="visually-hidden"> (opens in a new tab)</span></a>'
      : title;
    return '<article class="np-card np-card--' + size + " tp-" + tp.id + (hit ? " np-hit" : "") + '"' + (i.id ? ' data-id="' + esc(i.id) + '"' : "") + (hit ? ' aria-current="true"' : "") + ">" +
      media(i, tp, size === "lead", names) +
      '<div class="np-card-body">' + flagHtml(i) +
      '<p class="np-meta"><span class="np-src">' + esc(i.source) + "</span>" + (isNew(i, now) ? '<span class="np-new">New</span>' : "") + timeHtml(i, now) + "</p>" +
      '<h3 class="np-card-title">' + link + "</h3>" +
      (i.summary && size !== "sm" ? '<p class="np-snip">' + esc(i.summary) + "</p>" : "") + "</div></article>";
  }
  // a picture that fails (blocked, removed, wrong type) is dropped so the placeholder behind it shows
  function dropImg(img) {
    var m = img.parentNode; if (!m) return;
    m.classList.add("np-noimg"); img.parentNode.removeChild(img);
  }
  $("np-root").addEventListener("error", function (e) { if (e.target && e.target.classList && e.target.classList.contains("np-img")) dropImg(e.target); }, true);
  function checkImgs() {
    Array.prototype.forEach.call(document.querySelectorAll("#np-root img.np-img"), function (img) { if (img.complete && img.naturalWidth === 0) dropImg(img); });
  }

  // ---- the magazine ----
  var NCSC_LEAD_DAYS = 7;
  function pickHero(list, now) {
    var recent = list.filter(function (i) { return i._t && now - i._t < 48 * 3600000; });
    var pref = recent.filter(function (i) { return OFFICIAL.indexOf(i.source) !== -1 || UKNEWS.indexOf(i.source) !== -1; });
    var good = function (i) { return imgUrl(i) && (!i.imageW || i.imageW >= 480); };
    // Lead: the latest NCSC story, as long as it is no more than NCSC_LEAD_DAYS old. NCSC feeds carry no
    // picture, so the lead does not need one (the branded official placeholder shows instead). If the NCSC
    // feed failed or its newest story is older than that, fall back to the previous rule.
    var ncsc = list.filter(function (i) { return i.source === "NCSC" && i._t && now - i._t >= -300000 && now - i._t <= NCSC_LEAD_DAYS * 86400000; })
      .sort(function (a, b) { return b._t - a._t; })[0];
    var lead = ncsc || pref.filter(good)[0] || recent.filter(good)[0] || pref[0] || list[0];
    if (!lead) return [];
    var out = [lead], used = {}; used[lead.source] = 1;
    var pool = list.filter(function (i) { return i !== lead; }).slice(0, 60);
    pool.filter(imgUrl).forEach(function (i) { if (out.length < 4 && !used[i.source]) { out.push(i); used[i.source] = 1; } });
    pool.forEach(function (i) { if (out.length < 4 && !used[i.source]) { out.push(i); used[i.source] = 1; } });
    pool.forEach(function (i) { if (out.length < 4 && out.indexOf(i) === -1) out.push(i); });
    return out;
  }

  function sectionHead(icon, h, count, blurb, extra) {
    return '<header class="np-sec-head"><span class="np-sec-ico">' + svg(icon, "np-ico np-ico--lg") + '</span><div><h2 class="np-h2">' + esc(h) +
      (count != null ? ' <span class="np-n">' + count + "</span>" : "") + "</h2>" + (blurb ? '<p class="np-blurb">' + esc(blurb) + "</p>" : "") + "</div>" + (extra || "") + "</header>";
  }

  function renderMag(now) {
    var hero = pickHero(items, now);
    heroIds = {}; hero.forEach(function (i) { heroIds[i.id] = 1; });
    if (!hero.length) {
      heroEl.innerHTML = '<p class="lv-note">No recent UK cyber news found.</p>';
    } else {
      heroEl.innerHTML = card(hero[0], now, "lead") + '<div class="np-hero-side">' + hero.slice(1).map(function (i) { return card(i, now, "md"); }).join("") + "</div>";
    }
    // Latest rail: the newest stories as a compact timeline
    latestEl.innerHTML = items.slice(0, 12).map(function (i) {
      var tp = mainTopic(i), url = safeUrl(i.url), u = imgUrl(i);
      var thumb = '<div class="np-thumb' + (u ? "" : " np-noimg") + '">' + placeholder(tp, i) +
        (u ? '<img class="np-img" src="' + esc(u) + '" alt="" width="160" height="90" referrerpolicy="no-referrer" loading="lazy" decoding="async">' : "") + "</div>";
      return '<li class="np-rail-item tp-' + tp.id + '">' + thumb + '<div class="np-rail-body"><p class="np-meta">' + timeHtml(i, now) + '<span class="np-src">' + esc(i.source) + "</span>" +
        (isNew(i, now) ? '<span class="np-new">New</span>' : "") + "</p>" +
        (url ? '<a class="np-rail-link" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(i.title) + '<span class="visually-hidden"> (opens in a new tab)</span></a>' : esc(i.title)) + "</div></li>";
    }).join("");

    renderIncidents(now);
    var rest = items.filter(function (i) { return !heroIds[i.id]; });
    // From the NCSC and official sources
    var off = rest.filter(function (i) { return OFFICIAL.indexOf(i.source) !== -1; }).slice(0, 3);
    officialEl.innerHTML = off.length
      ? '<section class="np-sec np-official tp-gov" aria-labelledby="np-off-h">' + sectionHead(ICON_SHIELD, "From the NCSC, ICO and official sources", null, "Guidance, announcements and regulator action.").replace('<h2 class="np-h2">', '<h2 class="np-h2" id="np-off-h">') +
        '<div class="np-grid">' + off.map(function (i) { return card(i, now, "md", TOPIC_BY_ID.gov); }).join("") + "</div></section>"
      : "";
    // Topic sections
    topicsEl.innerHTML = TOPICS.map(function (t) {
      var list = rest.filter(function (i) { return tagsOf(i).some(function (x) { return x.id === t.id; }); });
      if (!list.length) return "";
      var shown = list.slice(0, 3), more = list.slice(3, 24), open = !!expanded[t.id];
      return '<section class="np-sec np-topic-sec tp-' + t.id + '" id="topic-' + t.id + '" tabindex="-1" aria-labelledby="th-' + t.id + '">' +
        sectionHead(t.d, t.label, list.length, t.blurb, '<button type="button" class="np-link np-seeall" data-topic="' + t.id + '">See all ' + list.length + " stories</button>").replace('<h2 class="np-h2">', '<h2 class="np-h2" id="th-' + t.id + '">') +
        '<div class="np-grid">' + shown.map(function (i) { return card(i, now, "md", t); }).join("") + "</div>" +
        (more.length
          ? '<div class="np-grid np-grid--more" id="more-' + t.id + '"' + (open ? "" : " hidden") + ">" + more.map(function (i) { return card(i, now, "md", t); }).join("") + "</div>" +
            '<button type="button" class="filter np-more" data-more="' + t.id + '" aria-expanded="' + (open ? "true" : "false") + '" aria-controls="more-' + t.id + '">' + (open ? "Show fewer stories" : "Show " + more.length + " more stories") + "</button>"
          : "") + "</section>";
    }).join("");
    // UK headlines
    var uk = rest.filter(function (i) { return UKNEWS.indexOf(i.source) !== -1; }).slice(0, 3);
    ukEl.innerHTML = uk.length
      ? '<section class="np-sec np-uk tp-general" aria-labelledby="np-uk-h">' + sectionHead(ICON_NEWS, "UK headlines", null, "BBC, The Guardian and GOV.UK stories on cyber and online security.").replace('<h2 class="np-h2">', '<h2 class="np-h2" id="np-uk-h">') +
        '<div class="np-grid">' + uk.map(function (i) { return card(i, now, "sm"); }).join("") + "</div></section>"
      : "";
    // Topic jump links
    var links = TOPICS.map(function (t) {
      var n = rest.filter(function (i) { return tagsOf(i).some(function (x) { return x.id === t.id; }); }).length;
      return n ? '<a class="np-topiclink tp-' + t.id + '" href="#topic-' + t.id + '" data-jump="' + t.id + '">' + svg(t.d) + esc(t.short) + ' <span class="np-n">' + n + "</span></a>" : "";
    }).join("");
    navEl.innerHTML = links ? '<p class="np-set-h" id="np-nav-h">Jump to a topic</p><div class="np-topiclinks">' + links + "</div>" : "";
    navEl.hidden = !links;
    navEl.setAttribute("aria-labelledby", "np-nav-h");
  }

  // ---- incident tracker ----
  function incRow(r, now) {
    var t = INC[r.type] || INC.attack, first = r.reports[0], others = r.reports.slice(1);
    var link = function (x) {
      var u = safeUrl(x.url);
      return u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + esc(x.source) + '<span class="visually-hidden">: ' + esc(x.title) + " (opens in a new tab)</span></a>" : esc(x.source);
    };
    return '<li class="np-inc"><div class="np-inc-org"><strong>' + esc(r.org) + "</strong></div>" +
      '<div class="np-inc-type"><span class="np-inc-chip it-' + esc(r.type) + '">' + svg(t.d) + esc(t.label) + (r.action ? " · " + esc(r.action) : "") + "</span></div>" +
      '<div class="np-inc-when">' + timeHtml({ date: first.date, _t: Date.parse(first.date) }, now) + "</div>" +
      '<div class="np-inc-src">as reported by ' + link(first) +
      (others.length ? '<details class="np-inc-more"><summary>+' + others.length + (others.length === 1 ? " report" : " reports") + "</summary><ul>" +
        others.map(function (x) { return "<li>" + link(x) + " · " + timeHtml({ date: x.date, _t: Date.parse(x.date) }, now) + "</li>"; }).join("") + "</ul></details>" : "") + "</div></li>";
  }
  function renderIncidents(now, focusSel) {
    var rows = incidents.filter(function (r) { return r && r.org && r.reports && r.reports.length; });
    if (!rows.length || filtering()) { incEl.innerHTML = ""; return; }
    var present = {}; rows.forEach(function (r) { present[r.type] = (present[r.type] || 0) + 1; });
    if (incType && !present[incType]) incType = "";
    var view = rows.filter(function (r) { return !incType || r.type === incType; });
    var recent = view.filter(function (r) { return now - Date.parse(r.date) < 14 * 86400000; });
    var older = view.filter(function (r) { return now - Date.parse(r.date) >= 14 * 86400000; });
    var first = recent.slice(0, 8), rest = recent.slice(8).concat(older);
    var chips = INC_ORDER.filter(function (k) { return present[k]; }).map(function (k) {
      return '<button type="button" class="filter np-chip np-incchip it-' + k + '" data-inc="' + k + '" aria-pressed="' + (incType === k ? "true" : "false") + '">' + svg(INC[k].d) + esc(INC[k].label) + ' <span class="count">(' + present[k] + ")</span></button>";
    }).join("");
    incEl.innerHTML = '<section class="np-sec np-incidents" aria-labelledby="np-inc-h">' +
      sectionHead(INC.attack.d, "Latest incidents", null, "Organisations named in recent headlines. Name and type come from the headline only, and anything unclear is left out, so this is a guide, not a full list.").replace('<h2 class="np-h2">', '<h2 class="np-h2" id="np-inc-h">') +
      '<div class="np-chips" role="group" aria-label="Filter incidents by type">' + chips + "</div>" +
      (view.length ? '<ul class="np-inc-list">' + first.map(function (r) { return incRow(r, now); }).join("") + "</ul>" +
        (rest.length ? '<ul class="np-inc-list np-inc-list--more" id="np-inc-more"' + (incMore ? "" : " hidden") + ">" + rest.map(function (r) { return incRow(r, now); }).join("") + "</ul>" +
          '<button type="button" class="filter np-more" data-incmore="1" aria-expanded="' + (incMore ? "true" : "false") + '" aria-controls="np-inc-more">' + (incMore ? "Show fewer" : "Show " + rest.length + " more") + "</button>" : "")
        : '<p class="lv-note">No incidents of this type in the last 30 days.</p>') + "</section>";
    if (focusSel) { var f = incEl.querySelector(focusSel); if (f) f.focus(); }
  }
  incEl.addEventListener("click", function (e) {
    var c = closest(e, "[data-inc]");
    if (c) { var k = c.getAttribute("data-inc"); incType = incType === k ? "" : k; incMore = false; renderIncidents(Date.now(), '[data-inc="' + k + '"]'); return; }
    var m = closest(e, "[data-incmore]");
    if (m) { incMore = !incMore; renderIncidents(Date.now(), "[data-incmore]"); }
  });

  // ---- trending ----
  function renderTrending(now) {
    var week = items.filter(function (i) { return i._t && now - i._t < 7 * 86400000; });
    var counts = TERMS.map(function (t) {
      return { label: t[0], n: week.filter(function (i) { return t[1].test(i.title + " " + (i.summary || "")); }).length };
    }).filter(function (c) { return c.n >= 3; }).sort(function (a, b) { return b.n - a.n || (a.label < b.label ? -1 : 1); }).slice(0, 8);
    if (trend && !counts.some(function (c) { return c.label === trend; })) counts.push({ label: trend, n: week.filter(function (i) { return trendRe() && trendRe().test(i.title + " " + (i.summary || "")); }).length });
    trendWrap.hidden = !counts.length;
    trendEl.innerHTML = counts.map(function (c) {
      return '<button type="button" class="filter np-chip np-trendchip" data-trend="' + esc(c.label) + '" aria-pressed="' + (c.label === trend ? "true" : "false") + '">' + esc(c.label) + ' <span class="count">(' + c.n + ")</span></button>";
    }).join("");
  }

  // ---- the archive ----
  function itemHtml(i, now) {
    var url = safeUrl(i.url);
    var t = new Date(i.date), tp = tagsOf(i)[0];
    var title = esc(i.title);
    var link = url
      ? '<a class="np-title" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + title + '<span class="visually-hidden"> (opens in a new tab)</span></a>'
      : '<span class="np-title">' + title + "</span>";
    var hit = i.id && i.id === hitId && hitWhere === "archive";
    return '<li class="np-item' + (hit ? " np-hit" : "") + '"' + (i.id ? ' id="n-' + esc(i.id) + '" data-id="' + esc(i.id) + '"' : "") + (hit ? ' aria-current="true"' : "") + ">" +
      (hit ? '<span class="np-flag">Story you opened</span>' : "") +
      '<div class="lv-r-top">' + link + '<span class="lv-pill lv-pill-news">' + esc(i.source) + "</span></div>" +
      '<div class="lv-r-meta"><time' + (isNaN(t) ? "" : ' datetime="' + esc(t.toISOString()) + '"') + ">" + esc(fmtDate(i.date)) + "</time> · " + esc(agoText(i.date, now)) +
      (tp ? ' · <span class="np-tagtxt tp-' + tp.id + '">' + esc(tp.short) + "</span>" : "") + "</div>" +
      (i.summary ? '<p class="np-snip">' + esc(i.summary) + "</p>" : "") + "</li>";
  }
  function renderArchive(now, shown) {
    var groups = [], byKey = {};
    shown.forEach(function (i) {
      var per = periodOf(i.date, now);
      var g = byKey[per.key];
      if (!g) { g = byKey[per.key] = { key: per.key, label: per.label, items: [] }; groups.push(g); }
      g.items.push(i);
    });
    if (!shown.length) {
      listEl.innerHTML = '<div class="lv-note">' + (items.length ? "No stories match. Try fewer words, or clear the filters." : "No recent UK cyber news found.") + "</div>";
      return;
    }
    listEl.innerHTML = groups.map(function (g) {
      // Only Today starts open here (the magazine above covers the newest); every group is open while
      // filtering so no match is hidden; a group the reader opened or closed stays that way.
      var open = filtering() || (openState.hasOwnProperty(g.key) ? openState[g.key] : g.key === "today");
      return '<details class="lv-more lv-period np-period" data-g="' + esc(g.key) + '"' + (open ? " open" : "") + "><summary>" + esc(g.label) +
        ' <span class="lv-count">(' + g.items.length + ')</span></summary><ul class="np-list">' + g.items.map(function (i) { return itemHtml(i, now); }).join("") + "</ul></details>";
    }).join("");
  }
  // Remember which archive groups the reader opens or closes, so a refresh does not undo it.
  listEl.addEventListener("toggle", function (e) {
    var d = e.target;
    if (filtering() || !d || !d.getAttribute || !d.getAttribute("data-g")) return;
    openState[d.getAttribute("data-g")] = d.open;
  }, true);

  function filterLabel() {
    var bits = [];
    if (query) bits.push("“" + query + "”");
    if (trend) bits.push(trend);
    if (topic) bits.push(TOPIC_BY_ID[topic].short);
    Object.keys(selected).forEach(function (s) { bits.push(s); });
    return bits.join(", ");
  }

  function render() {
    var now = Date.now();
    var filt = filtering();
    var shown = items.filter(matches);
    magEl.hidden = filt;
    // Latest incidents now sits after the magazine, so hide it too while the reader is filtering
    if (filt) incEl.innerHTML = ""; else if (!incEl.firstElementChild) renderIncidents(now);
    // chips are rebuilt: put keyboard focus back on the same trending chip
    var fa = document.activeElement, keep = fa && fa.getAttribute && fa.getAttribute("data-trend");
    if (!filt) renderMag(now);
    renderTrending(now);
    if (keep) { var again = trendEl.querySelector('[data-trend="' + keep.replace(/"/g, "") + '"]'); if (again) again.focus(); }
    renderArchive(now, shown);
    if (filt && !archEl.open) archEl.open = true;
    $("np-all-count").textContent = "(" + (filt ? shown.length + " of " + items.length : items.length) + ")";
    clearEl.hidden = !filt;
    activeEl.classList.toggle("is-idle", !filt);
    countEl.textContent = !items.length ? "" : filt ? "Showing " + shown.length + " of " + items.length + " stories: " + filterLabel() : "";
    $("np-search-btn").classList.toggle("is-active", !!query);
    $("np-browse-btn").classList.toggle("is-active", !!(topic || trend));
    syncChips();
    syncNav();
    checkImgs();
  }

  // ---- chips ----
  function chip(label, count, pressed, data) {
    return '<button type="button" class="filter np-chip" aria-pressed="' + (pressed ? "true" : "false") + '" ' + data + ">" + esc(label) +
      ' <span class="count">(' + count + ")</span></button>";
  }
  function present() { var c = {}; items.forEach(function (i) { c[i.source] = (c[i.source] || 0) + 1; }); return c; }
  function buildChips() {
    var c = present();
    typesEl.innerHTML = TYPES.map(function (t) {
      var n = t.sources.reduce(function (a, s) { return a + (c[s] || 0); }, 0);
      return n ? chip(t.label, n, false, 'data-type="' + t.id + '"') : "";
    }).join("");
    topicsFEl.innerHTML = TOPICS.map(function (t) {
      var n = items.filter(function (i) { return tagsOf(i).some(function (x) { return x.id === t.id; }); }).length;
      return n ? chip(t.short, n, false, 'data-topic="' + t.id + '"') : "";
    }).join("");
    var known = {}; SOURCE_ORDER.forEach(function (s) { known[s] = true; });
    var extra = Object.keys(c).filter(function (s) { return !known[s]; }).sort();
    sourcesEl.innerHTML = SOURCE_ORDER.concat(extra).map(function (s) {
      return c[s] ? chip(s, c[s], false, 'data-source="' + esc(s) + '"') : "";
    }).join("");
  }
  function typeSources(id) {
    var c = present();
    for (var k = 0; k < TYPES.length; k++) if (TYPES[k].id === id) return TYPES[k].sources.filter(function (s) { return c[s]; });
    return [];
  }
  function syncChips() {
    Array.prototype.forEach.call(sourcesEl.querySelectorAll("[data-source]"), function (b) {
      b.setAttribute("aria-pressed", selected[b.getAttribute("data-source")] ? "true" : "false");
    });
    Array.prototype.forEach.call(typesEl.querySelectorAll("[data-type]"), function (b) {
      var ss = typeSources(b.getAttribute("data-type"));
      b.setAttribute("aria-pressed", ss.length && ss.every(function (s) { return selected[s]; }) ? "true" : "false");
    });
    Array.prototype.forEach.call(topicsFEl.querySelectorAll("[data-topic]"), function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-topic") === topic ? "true" : "false");
    });
  }
  function closest(e, sel) { return e.target.closest ? e.target.closest(sel) : null; }
  sourcesEl.addEventListener("click", function (e) {
    var b = closest(e, "[data-source]"); if (!b) return;
    var s = b.getAttribute("data-source");
    if (selected[s]) delete selected[s]; else selected[s] = true;
    render();
  });
  typesEl.addEventListener("click", function (e) {
    var b = closest(e, "[data-type]"); if (!b) return;
    var ss = typeSources(b.getAttribute("data-type"));
    var all = ss.every(function (s) { return selected[s]; });
    ss.forEach(function (s) { if (all) delete selected[s]; else selected[s] = true; });
    render();
  });
  topicsFEl.addEventListener("click", function (e) {
    var b = closest(e, "[data-topic]"); if (!b) return;
    var t = b.getAttribute("data-topic");
    topic = topic === t ? "" : t;
    render();
  });
  trendEl.addEventListener("click", function (e) {
    var b = closest(e, "[data-trend]"); if (!b) return;
    var t = b.getAttribute("data-trend");
    trend = trend === t ? "" : t;
    setPop(POPS[1], false); POPS[1].btn.focus();
    render();
  });
  searchEl.addEventListener("input", function () { query = searchEl.value.trim().toLowerCase(); render(); });
  function clearAll() { selected = {}; query = ""; topic = ""; trend = ""; searchEl.value = ""; }
  clearEl.addEventListener("click", function () { clearAll(); render(); var b = $("np-search-btn"); b.focus(); });

  // ---- collapsed tools: search and "Browse by topic" open as small panels under the sticky bar ----
  var POPS = [{ btn: $("np-search-btn"), pop: $("np-search-pop") }, { btn: $("np-browse-btn"), pop: $("np-browse") }];
  function popOpen(p) { return !p.pop.hidden; }
  function setPop(p, open, giveFocus) {
    p.pop.hidden = !open; p.btn.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) { POPS.forEach(function (o) { if (o !== p && popOpen(o)) setPop(o, false); }); if (giveFocus) { var f = p.pop.querySelector("input,button,a"); if (f) f.focus(); } }
  }
  POPS.forEach(function (p) {
    p.btn.addEventListener("click", function () { var o = !popOpen(p); setPop(p, o, o); });
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape" && e.key !== "Esc") return;
    POPS.forEach(function (p) { if (popOpen(p)) { setPop(p, false); p.btn.focus(); e.preventDefault(); } });
  });
  document.addEventListener("click", function (e) {
    POPS.forEach(function (p) { if (popOpen(p) && !p.pop.contains(e.target) && !p.btn.contains(e.target)) setPop(p, false); });
  });
  barEl.addEventListener("focusout", function (e) {
    var to = e.relatedTarget; if (!to) return;
    POPS.forEach(function (p) { if (popOpen(p) && !p.pop.contains(to) && !p.btn.contains(to)) setPop(p, false); });
  });
  $("np-search-close").addEventListener("click", function () { setPop(POPS[0], false); POPS[0].btn.focus(); });
  // Enter: close the panel and take the reader to the results
  $("np-form").addEventListener("submit", function (e) {
    e.preventDefault();
    setPop(POPS[0], false);
    if (query) { archEl.open = true; var sm = archEl.querySelector("summary"); $("np-archive-sec").scrollIntoView({ block: "start" }); if (sm) sm.focus({ preventScroll: true }); }
    else POPS[0].btn.focus();
  });

  // Magazine controls: "Show more" in a topic, "See all in the archive", and the topic jump links.
  $("np-root").addEventListener("click", function (e) {
    var more = closest(e, "[data-more]");
    if (more) {
      var id = more.getAttribute("data-more"), box = $("more-" + id), open = box.hidden;
      box.hidden = !open; expanded[id] = open;
      more.setAttribute("aria-expanded", open ? "true" : "false");
      more.textContent = open ? "Show fewer stories" : "Show " + box.children.length + " more stories";
      return;
    }
    var all = closest(e, ".np-seeall");
    if (all) {
      clearAll(); topic = all.getAttribute("data-topic"); render();
      archEl.scrollIntoView({ block: "start" });
      var first = archEl.querySelector("summary"); if (first) first.focus();
    }
  });
  navEl.addEventListener("click", function (e) {
    var a = closest(e, "[data-jump]"); if (!a) return;
    e.preventDefault();
    setPop(POPS[1], false);
    if (filtering()) { clearAll(); render(); }
    var sec = $("topic-" + a.getAttribute("data-jump"));
    if (sec) { sec.scrollIntoView({ block: "start" }); sec.focus({ preventScroll: true }); }
  });

  // ---- sticky section bar: jump links, the current section, and Back to top ----
  var SECS = ["np-top", "np-topics", "np-official", "np-uk", "np-archive-sec", "np-incidents"];
  var navLinks = {}, secNav = $("np-secnav"), toTop = $("np-totop"), navTick = 0;
  Array.prototype.forEach.call(secNav.querySelectorAll("a[data-sec]"), function (a) { navLinks[a.getAttribute("data-sec")] = a; });
  function secPresent(id) { var el = $(id); return !!el && el.getBoundingClientRect().height > 0; }
  function syncNav() {
    var filt = filtering(), cur = "";
    SECS.forEach(function (id) {
      var li = navLinks[id].parentNode;
      // while filtering only the results (All stories) are on the page; empty sections have no link
      li.hidden = id === "np-archive-sec" ? false : (filt || !items.length || !$(id) || !$(id).firstElementChild);
    });
    var line = barEl.getBoundingClientRect().bottom + 48;
    SECS.forEach(function (id) {
      if (navLinks[id].parentNode.hidden || !secPresent(id)) return;
      if ($(id).getBoundingClientRect().top <= line) cur = id;
    });
    if (!cur && !navLinks["np-top"].parentNode.hidden && window.pageYOffset > 40) cur = "np-top";
    // at the very end of the page the last section is the one being read, even if it cannot reach the top
    if (window.innerHeight + window.pageYOffset >= document.documentElement.scrollHeight - 4 && !filt && $("np-archive-sec").getBoundingClientRect().top < window.innerHeight) cur = secPresent("np-incidents") ? "np-incidents" : "np-archive-sec";
    if (filt) cur = "np-archive-sec";
    SECS.forEach(function (id) {
      var a = navLinks[id];
      if (id === cur) { if (a.getAttribute("aria-current") !== "true") { a.setAttribute("aria-current", "true"); keepInView(a); } }
      else if (a.hasAttribute("aria-current")) a.removeAttribute("aria-current");
    });
    toTop.hidden = window.pageYOffset < 700;
  }
  // on a phone the bar scrolls sideways: bring the current link into view without moving the page
  function keepInView(a) {
    if (secNav.scrollWidth <= secNav.clientWidth) return;
    var l = a.offsetLeft - secNav.offsetLeft, r = l + a.offsetWidth;
    if (l < secNav.scrollLeft || r > secNav.scrollLeft + secNav.clientWidth) secNav.scrollLeft = Math.max(0, l - 24);
  }
  window.addEventListener("scroll", function () {
    if (navTick) return;
    navTick = window.requestAnimationFrame(function () { navTick = 0; syncNav(); });
  }, { passive: true });
  window.addEventListener("resize", syncNav);
  function reduced() { return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches; }
  secNav.addEventListener("click", function (e) {
    var a = closest(e, "a[data-sec]"); if (!a) return;
    e.preventDefault();
    var id = a.getAttribute("data-sec");
    if (filtering() && id !== "np-archive-sec") { clearAll(); render(); }
    if (id === "np-archive-sec") archEl.open = true;
    var el = $(id); if (!el) return;
    el.scrollIntoView({ block: "start", behavior: reduced() ? "auto" : "smooth" });
    el.focus({ preventScroll: true });
  });
  toTop.addEventListener("click", function () {
    window.scrollTo({ top: 0, behavior: reduced() ? "auto" : "smooth" });
    var h = $("news-title"); if (h) h.focus({ preventScroll: true });
  });

  // ---- arriving on a story: /news/#<id> ----
  function goToHash() {
    var m = /^#([a-f0-9]{6,20})$/.exec(location.hash || "");
    var id = m ? m[1] : "";
    var story = id ? items.filter(function (i) { return i.id === id; })[0] : null;
    if (!story) {                             // no story in the link, or it aged out of the feed: show the page as normal
      if (hitId) { hitId = ""; hitWhere = ""; render(); }
      return;
    }
    hitId = id;
    if (filtering()) clearAll();
    // In Top stories, mark it there; anywhere else, take the reader to it in the full archive.
    var now = Date.now();
    hitWhere = pickHero(items, now).some(function (i) { return i.id === id; }) ? "hero" : "archive";
    if (hitWhere === "archive") { archEl.open = true; openState[periodOf(story.date, new Date()).key] = true; }
    render();
    var el = hitWhere === "hero" ? heroEl.querySelector('[data-id="' + id + '"]') : $("n-" + id);
    if (!el) return;
    if (hitWhere === "archive") { var d = el.closest("details"); if (d && !d.open) d.open = true; }
    el.scrollIntoView({ block: "center", behavior: reduced() ? "auto" : "smooth" });
    var a = el.querySelector("a");
    if (!a) el.setAttribute("tabindex", "-1");
    (a || el).focus({ preventScroll: true });
    countEl.textContent = "Showing the story you opened: " + story.title;
  }
  window.addEventListener("hashchange", goToHash);

  // "3 h ago" labels stay current between refreshes.
  function tick() {
    var now = Date.now();
    Array.prototype.forEach.call(document.querySelectorAll("time[data-t]"), function (t) {
      var txt = agoText(t.getAttribute("data-t"), now); if (txt && t.textContent !== txt) t.textContent = txt;
    });
  }
  setInterval(tick, 60 * 1000);

  // ---- loading ----
  function usingPage() {
    var a = document.activeElement;
    return a && a !== document.body && ($("np-root").contains(a));
  }
  function load(first) {
    return fetch("/api/news?view=all", { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error("news " + r.status);
      return r.json();
    }).then(function (data) {
      var list = (data.items || []).filter(function (i) { return i && i.title; });
      list.forEach(function (i) { i._t = Date.parse(i.date) || 0; });
      // the signature covers the image URL and its width too, so a thumbnail upgraded to a full picture re-renders; an unchanged list gives the same signature and is left alone
      var sig = list.map(function (i) { return (i.id || i.url) + "#" + (i.image || "") + "#" + (i.imageW || ""); }).join("|");
      if (!first && sig === lastSig) return;
      // Leave the page alone while the reader is using it (focus inside); the next refresh will update it.
      if (!first && usingPage()) return;
      items = list; lastSig = sig; incidents = Array.isArray(data.incidents) ? data.incidents : [];
      buildChips();
      render();
      if (first) goToHash();
    }).catch(function () {
      if (first) { heroEl.innerHTML = '<p class="lv-note">News is unavailable right now. Please try again shortly.</p>'; listEl.innerHTML = ""; countEl.textContent = ""; }
    });
  }
  load(true);
  // the first answer may lack pictures the server was still fetching from the publishers; ask once more shortly after
  setTimeout(function () { load(false); }, 12 * 1000);
  setInterval(function () { load(false); }, 5 * 60 * 1000);
})();
