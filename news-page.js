/* GOV Assured news page: the full /api/news list (view=all), grouped by period in London time, with source
   and type filters and a search box. Items link out to the original article in a new tab; nothing is
   republished. Opened from the homepage as /news/#<id>, it scrolls to that story, opens its group, marks it
   and moves focus to it. Loaded with a plain src (strict CSP: no inline script or style). */
(function () {
  "use strict";

  var TYPES = [
    { id: "press", label: "Security press", sources: ["Infosecurity Magazine", "The Register", "BleepingComputer", "The Hacker News", "Graham Cluley", "Computer Weekly", "SC Media"] },
    { id: "official", label: "Official", sources: ["NCSC", "GOV.UK"] },
    { id: "uk", label: "UK news", sources: ["BBC", "The Guardian"] }
  ];
  var SOURCE_ORDER = [];
  TYPES.forEach(function (t) { t.sources.forEach(function (s) { SOURCE_ORDER.push(s); }); });

  var $ = function (id) { return document.getElementById(id); };
  var listEl = $("np-list"), countEl = $("np-count"), searchEl = $("np-search"), clearEl = $("np-clear");
  var typesEl = $("np-types"), sourcesEl = $("np-sources");
  if (!listEl) return;

  var items = [];            // newest first
  var selected = {};         // source name -> true
  var query = "";
  var openState = {};        // period key -> true/false once the reader has opened or closed that group
  var hitId = "";            // story the reader arrived on
  var lastSig = "";

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  }
  function safeUrl(u) { return typeof u === "string" && /^https?:\/\/[^\s"'<>]+$/i.test(u) ? u : ""; }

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
  function ago(d, now) {
    var t = new Date(d); if (isNaN(t)) return "";
    var n = dayIndex(parts(now)) - dayIndex(parts(t));
    return n <= 0 ? "today" : n === 1 ? "1 day ago" : n + " days ago";
  }

  // ---- filtering ----
  function present() {
    var c = {};
    items.forEach(function (i) { c[i.source] = (c[i.source] || 0) + 1; });
    return c;
  }
  function anySelected() { return Object.keys(selected).length > 0; }
  function matches(i) {
    if (anySelected() && !selected[i.source]) return false;
    if (!query) return true;
    var hay = (i.title + " " + (i.summary || "") + " " + i.source).toLowerCase();
    return query.split(/\s+/).every(function (w) { return hay.indexOf(w) !== -1; });
  }
  function filtering() { return anySelected() || !!query; }

  // ---- rendering ----
  function itemHtml(i, now) {
    var url = safeUrl(i.url);
    var t = new Date(i.date);
    var title = esc(i.title);
    var link = url
      ? '<a class="np-title" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + title + '<span class="visually-hidden"> (opens in a new tab)</span></a>'
      : '<span class="np-title">' + title + "</span>";
    var hit = i.id && i.id === hitId;
    return '<li class="np-item' + (hit ? " np-hit" : "") + '"' + (i.id ? ' id="n-' + esc(i.id) + '" data-id="' + esc(i.id) + '"' : "") + (hit ? ' aria-current="true"' : "") + ">" +
      (hit ? '<span class="np-flag">Story you opened</span>' : "") +
      '<div class="lv-r-top">' + link + '<span class="lv-pill lv-pill-news">' + esc(i.source) + "</span></div>" +
      '<div class="lv-r-meta"><time' + (isNaN(t) ? "" : ' datetime="' + esc(t.toISOString()) + '"') + ">" + esc(fmtDate(i.date)) + "</time> · " + esc(ago(i.date, now)) + "</div>" +
      (i.summary ? '<p class="np-snip">' + esc(i.summary) + "</p>" : "") + "</li>";
  }

  function render() {
    var now = new Date();
    var shown = items.filter(matches);
    var groups = [], byKey = {};
    shown.forEach(function (i) {
      var per = periodOf(i.date, now);
      var g = byKey[per.key];
      if (!g) { g = byKey[per.key] = { key: per.key, label: per.label, items: [] }; groups.push(g); }
      g.items.push(i);
    });
    if (!shown.length) {
      listEl.innerHTML = '<div class="lv-note">' + (items.length ? "No stories match. Try fewer words, or clear the filters." : "No recent UK cyber news found.") + "</div>";
    } else {
      var recent = groups.some(function (g) { return g.key === "today" || g.key === "week"; });
      listEl.innerHTML = groups.map(function (g, n) {
        // Today and This week start open (or the newest group when there are neither); every group is open
        // while filtering so no match is hidden; a group the reader opened or closed stays that way.
        var dflt = g.key === "today" || g.key === "week" || (n === 0 && !recent);
        var open = filtering() || (openState.hasOwnProperty(g.key) ? openState[g.key] : dflt);
        return '<details class="lv-more lv-period np-period" data-g="' + esc(g.key) + '"' + (open ? " open" : "") + "><summary>" + esc(g.label) +
          ' <span class="lv-count">(' + g.items.length + ')</span></summary><ul class="np-list">' + g.items.map(function (i) { return itemHtml(i, now); }).join("") + "</ul></details>";
      }).join("");
    }
    countEl.textContent = !items.length ? "" : filtering()
      ? "Showing " + shown.length + " of " + items.length + " stories"
      : items.length + " stories from the last 30 days";
    clearEl.hidden = !filtering();
    syncChips();
  }

  // Remember which groups the reader opens or closes, so a refresh does not undo it.
  listEl.addEventListener("toggle", function (e) {
    var d = e.target;
    if (filtering() || !d || !d.getAttribute || !d.getAttribute("data-g")) return;
    openState[d.getAttribute("data-g")] = d.open;
  }, true);

  // ---- chips ----
  function chip(label, count, pressed, data) {
    return '<button type="button" class="filter np-chip" aria-pressed="' + (pressed ? "true" : "false") + '" ' + data + ">" + esc(label) +
      ' <span class="count">(' + count + ")</span></button>";
  }
  function buildChips() {
    var c = present();
    typesEl.innerHTML = TYPES.map(function (t) {
      var n = t.sources.reduce(function (a, s) { return a + (c[s] || 0); }, 0);
      return n ? chip(t.label, n, false, 'data-type="' + t.id + '"') : "";
    }).join("");
    var known = {}; SOURCE_ORDER.forEach(function (s) { known[s] = true; });
    var extra = Object.keys(c).filter(function (s) { return !known[s]; }).sort();
    sourcesEl.innerHTML = SOURCE_ORDER.concat(extra).map(function (s) {
      return c[s] ? chip(s, c[s], false, 'data-source="' + esc(s) + '"') : "";
    }).join("");
    syncChips();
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
  }
  sourcesEl.addEventListener("click", function (e) {
    var b = e.target.closest ? e.target.closest("[data-source]") : null;
    if (!b) return;
    var s = b.getAttribute("data-source");
    if (selected[s]) delete selected[s]; else selected[s] = true;
    render();
  });
  typesEl.addEventListener("click", function (e) {
    var b = e.target.closest ? e.target.closest("[data-type]") : null;
    if (!b) return;
    var ss = typeSources(b.getAttribute("data-type"));
    var all = ss.every(function (s) { return selected[s]; });
    ss.forEach(function (s) { if (all) delete selected[s]; else selected[s] = true; });
    render();
  });
  searchEl.addEventListener("input", function () { query = searchEl.value.trim().toLowerCase(); render(); });
  $("np-form").addEventListener("submit", function (e) { e.preventDefault(); });
  clearEl.addEventListener("click", function () {
    selected = {}; query = ""; searchEl.value = ""; render(); searchEl.focus();
  });

  // ---- arriving on a story: /news/#<id> ----
  function goToHash() {
    var m = /^#([a-f0-9]{6,20})$/.exec(location.hash || "");
    var id = m ? m[1] : "";
    var story = id ? items.filter(function (i) { return i.id === id; })[0] : null;
    if (!story) {                             // no story in the link, or it aged out of the feed: show the page as normal
      if (hitId) { hitId = ""; render(); }
      return;
    }
    hitId = id;
    if (filtering()) { selected = {}; query = ""; searchEl.value = ""; }
    openState[periodOf(story.date, new Date()).key] = true;
    render();
    var li = $("n-" + id);
    if (!li) return;
    var d = li.closest("details");
    if (d && !d.open) d.open = true;
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    li.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
    var a = li.querySelector("a.np-title");
    var target = a || li;
    if (!a) li.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
    countEl.textContent = "Showing the story you opened: " + story.title;
  }
  window.addEventListener("hashchange", goToHash);

  // ---- loading ----
  function load(first) {
    return fetch("/api/news?view=all", { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error("news " + r.status);
      return r.json();
    }).then(function (data) {
      var list = (data.items || []).filter(function (i) { return i && i.title; });
      var sig = list.map(function (i) { return i.id || i.url; }).join("|");
      if (!first && sig === lastSig) return;
      // Leave the list alone while the reader is using it (focus inside the list); the next refresh will update it.
      if (!first && listEl.contains(document.activeElement)) return;
      items = list; lastSig = sig;
      buildChips();
      render();
      if (first) goToHash();
    }).catch(function () {
      if (first) { listEl.innerHTML = '<div class="lv-note">News is unavailable right now. Please try again shortly.</div>'; countEl.textContent = ""; }
    });
  }
  load(true);
  setInterval(function () { load(false); }, 5 * 60 * 1000);
})();
