/* GOV Assured home: live feeds. Each feed item links to its source (new tab); only http(s) URLs are linked. */
(function () {
  "use strict";
  Array.prototype.forEach.call(document.querySelectorAll('a[href^="#"]'), function (link) {
    link.addEventListener("click", function (e) {
      var id = link.getAttribute("href").slice(1);
      var target = id && document.getElementById(id);
      if (!target) return;
      e.preventDefault();
      target.scrollIntoView({ behavior: "smooth", block: "start" });
      history.pushState(null, "", "#" + id);
    });
  });

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function fmtDate(d) {
    if (!d) return "";
    var t = new Date(d);
    if (isNaN(t)) return "";
    return t.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  }
  function daysAgo(d) {
    var t = new Date(d);
    if (isNaN(t)) return "";
    var n = Math.round((Date.now() - t) / 86400000);
    return n <= 0 ? "today" : n === 1 ? "1 day ago" : n + " days ago";
  }
  function get(url) {
    return fetch(url, { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error(url + " " + r.status);
      return r.json();
    });
  }
  // Wrap a feed item in a link to its source when it has a safe http(s) URL; otherwise render it as plain text.
  function item(tag, cls, url, inner) {
    if (typeof url === "string" && /^https?:\/\/[^\s"'<>]+$/i.test(url)) {
      return '<a class="' + cls + ' lv-link" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + inner + "</a>";
    }
    return "<" + tag + ' class="' + cls + '">' + inner + "</" + tag + ">";
  }
  // A news story on the homepage opens the /news/ page in the same tab, at that story (#<id>), not the outside
  // article: the page shows it in context and links out from there.
  function newsLink(tag, cls, id, inner) {
    var href = "/news/" + (typeof id === "string" && /^[a-f0-9]{6,20}$/.test(id) ? "#" + id : "");
    return '<a class="' + cls + ' lv-link" href="' + href + '">' + inner + "</a>";
  }
  function empty(el, msg) { el.innerHTML = '<div class="lv-note">' + esc(msg) + "</div>"; }
  function byId(id) { return document.getElementById(id); }

  // Show the first 3 rows, the rest behind a native "View all" disclosure (no JS toggle needed).
  function list(rows, label) {
    var head = rows.slice(0, 3).join("");
    if (rows.length <= 3) return head;
    return head + '<details class="lv-more"><summary>View all ' + esc(label) + " (" + rows.length + ")</summary>" + rows.slice(3).join("") + "</details>";
  }
  // Longer feeds (news, publications): newest 3 stay visible, older rows sit in collapsible groups by period.
  // Native details/summary, so it works with the keyboard and screen readers and needs no inline script or style.
  var LONDON = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", year: "numeric", month: "numeric", day: "numeric" });
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  function dayParts(t) {
    var o = {};
    LONDON.formatToParts(t).forEach(function (p) { if (p.type !== "literal") o[p.type] = Number(p.value); });
    return o;
  }
  function dayIndex(p) { return Math.floor(Date.UTC(p.year, p.month - 1, p.day) / 86400000); }
  function periodOf(d, now) {
    var t = new Date(d);
    if (isNaN(t)) return { key: "older", label: "Earlier" };
    var n = dayParts(now), p = dayParts(t), i = dayIndex(p), today = dayIndex(n);
    var weekStart = today - ((new Date(Date.UTC(n.year, n.month - 1, n.day)).getUTCDay() + 6) % 7);
    var monthStart = Math.floor(Date.UTC(n.year, n.month - 1, 1) / 86400000);
    var lastMonthStart = Math.floor(Date.UTC(n.year, n.month - 2, 1) / 86400000);
    if (i >= weekStart) return { key: "week", label: "This week" };
    if (i >= weekStart - 7) return { key: "lastweek", label: "Last week" };
    if (i >= monthStart) return { key: "month", label: "Earlier this month" };
    if (i >= lastMonthStart) return { key: "lastmonth", label: "Last month" };
    return { key: p.year + "-" + p.month, label: MONTHS[p.month - 1] + " " + p.year };
  }
  function groupedList(items, rowFn, label, now, dateKey) {
    dateKey = dateKey || "date";
    var rows = items.map(rowFn);
    var head = rows.slice(0, 3).join("");
    if (rows.length <= 3) return head;
    var groups = [], byKey = {};
    for (var k = 3; k < items.length; k++) {
      var per = periodOf(items[k][dateKey], now || new Date());
      var g = byKey[per.key];
      if (!g) { g = byKey[per.key] = { key: per.key, label: per.label, rows: [] }; groups.push(g); }
      g.rows.push(rows[k]);
    }
    return head + groups.map(function (g) {
      return '<details class="lv-more lv-period" data-g="' + esc(label + ":" + g.key) + '"><summary>' + esc(g.label) +
        ' <span class="lv-count">(' + g.rows.length + ")</span></summary>" + g.rows.join("") + "</details>";
    }).join("");
  }
  // Re-render a grouped list without closing the groups the reader has opened.
  function renderGrouped(el, items, rowFn, label, prefix, dateKey) {
    prefix = prefix || "";
    var open = {};
    Array.prototype.forEach.call(el.querySelectorAll("details[open][data-g]"), function (d) { open[d.getAttribute("data-g")] = true; });
    var fresh = prefix + groupedList(items, rowFn, label, null, dateKey);
    el.innerHTML = fresh;
    Array.prototype.forEach.call(el.querySelectorAll("details[data-g]"), function (d) { if (open[d.getAttribute("data-g")]) d.open = true; });
  }
  function safe(url) { return typeof url === "string" && /^https?:\/\/[^\s"'<>]+$/i.test(url); }

  // EPSS (FIRST.org): estimated chance of exploitation in the next 30 days, shown on the featured KEV entry.
  function epssLine(e) {
    if (!e || typeof e.score !== "number" || !(e.score >= 0 && e.score <= 1)) return "";
    var pct = e.score * 100;
    var shown = pct < 1 ? "under 1%" : Math.round(pct) + "%";
    var rank = typeof e.percentile === "number" ? " Higher than " + Math.floor(e.percentile * 100) + "% of all scored CVEs." : "";
    return '<div class="lv-epss"><div class="lv-epss-top"><span>Chance of exploitation in the next 30 days (' + epssWord(e) + ')</span><b>' + esc(shown) + "</b></div>" +
      // Drawn as SVG because the site's CSP (style-src 'self') blocks inline style attributes.
      '<svg class="lv-epss-bar" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true"><rect class="lv-epss-track" width="100" height="8"></rect>' +
      '<rect class="lv-epss-fill" width="' + Math.max(2, Math.min(100, Math.round(pct))) + '" height="8"></rect></svg>' +
      '<div class="lv-r-meta">Score from FIRST.org.' + esc(rank) + " It is already being exploited, so patch whatever the score.</div></div>";
  }


  // EPSS explainer: a small button on each EPSS score. A mouse hovering, keyboard focus or a tap opens a short
  // explanation in our own words; Esc, a second tap, or tapping elsewhere closes it. Where the browser has the
  // Popover API it uses a manual popover (top layer), so the panel's clipped edges never cut it off. Otherwise
  // open state is the data-open attribute, which the stylesheet shows; :popover-open is never queried there,
  // because that selector throws in browsers that do not support it.
  var hasPopover = typeof HTMLElement !== "undefined" && typeof HTMLElement.prototype.showPopover === "function";
  var EPSS_TIP_ID = "lv-epss-tip";
  var EPSS_TEXT = "EPSS (Exploit Prediction Scoring System) estimates the chance this vulnerability will be exploited in the wild in the next 30 days, based on data from FIRST.org. The percentile shows how it ranks against all scored CVEs. A low score doesn't mean safe: everything in this list is already known to be exploited.";
  function tipButton(cls, label, e) {
    var rank = e && typeof e.percentile === "number" ? ' data-pct="' + Math.floor(e.percentile * 100) + '"' : "";
    return '<button type="button" class="' + cls + '" aria-describedby="' + EPSS_TIP_ID + '" aria-expanded="false"' + rank + ">" + label + "</button>";
  }
  function epssShown(e) {
    if (!e || typeof e.score !== "number" || !(e.score >= 0 && e.score <= 1)) return "";
    var pct = e.score * 100;
    return pct < 1 ? "under 1%" : Math.round(pct) + "%";
  }
  // Compact "EPSS 4%" button beside the exploited/ransomware badge on a KEV list row (nothing when there is no score).
  function epssPill(e) {
    var shown = epssShown(e);
    return shown ? tipButton("lv-pill lv-epss-pill", "EPSS " + esc(shown), e) : "";
  }
  // The word EPSS in the featured card, as the same kind of explainer button.
  function epssWord(e) { return tipButton("lv-epss-word", "EPSS", e); }
  function linkText(url, inner) {
    if (safe(url)) return '<a class="lv-link lv-r-link" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + inner + "</a>";
    return inner;
  }
  function kevRow(inner) { return '<div class="lv-row">' + inner + "</div>"; }
  (function epssTips() {
    var tip = null, owner = null, pinned = false;
    function ensureTip() {
      if (tip) return tip;
      tip = document.createElement("div");
      tip.id = EPSS_TIP_ID;
      tip.className = "lv-tip";
      tip.setAttribute("role", "tooltip");
      if (hasPopover) tip.setAttribute("popover", "manual");
      (document.querySelector("main") || document.body).appendChild(tip); // inside the main landmark
      return tip;
    }
    function isOpen() {
      if (!tip) return false;
      if (hasPopover) return tip.matches(":popover-open");
      return tip.hasAttribute("data-open");
    }
    function show(btn, pin) {
      var t = ensureTip();
      if (owner && owner !== btn) owner.setAttribute("aria-expanded", "false");
      owner = btn;
      pinned = !!pin;
      var pct = btn.getAttribute("data-pct");
      t.textContent = EPSS_TEXT + (pct !== null ? " This score is higher than " + pct + "% of all scored CVEs." : "");
      if (!isOpen()) {
        if (hasPopover) t.showPopover();
        else t.setAttribute("data-open", "");
      }
      btn.setAttribute("aria-expanded", "true");
    }
    function hide() {
      if (tip && isOpen()) {
        if (hasPopover) tip.hidePopover();
        else tip.removeAttribute("data-open");
      }
      if (owner) owner.setAttribute("aria-expanded", "false");
      owner = null;
      pinned = false;
    }
    function btnOf(target) { return target && target.closest ? target.closest(".lv-epss-pill, .lv-epss-word") : null; }
    document.addEventListener("pointerover", function (ev) {
      if (ev.pointerType && ev.pointerType !== "mouse") return;
      var b = btnOf(ev.target);
      if (b && !pinned && b !== owner) show(b, false);
    });
    document.addEventListener("pointerout", function (ev) {
      if (ev.pointerType && ev.pointerType !== "mouse") return;
      var b = btnOf(ev.target);
      if (!b || pinned || b !== owner) return;
      if (ev.relatedTarget && b.contains(ev.relatedTarget)) return;
      if (document.activeElement !== b) hide();
    });
    document.addEventListener("click", function (ev) {
      var b = btnOf(ev.target);
      if (b) {
        ev.preventDefault();
        if (owner === b && pinned) hide(); else show(b, true);
        return;
      }
      if (owner && !(tip && tip.contains(ev.target))) hide();
    });
    document.addEventListener("focusin", function (ev) {
      var b = btnOf(ev.target);
      if (b) { if (!(owner === b && pinned)) show(b, false); }
      else if (owner && !(tip && tip.contains(ev.target))) hide();
    });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && owner) hide();
    });
  })();

  // CISA KEV
  get("/api/kev").then(function (data) {
    var fw = byId("featured-wrap");
    if (data.featured) {
      var f = data.featured;
      fw.innerHTML = '<article class="lv-featured" aria-labelledby="lv-fcve">' +
        '<div class="lv-flabel"><a class="lv-flabel-link" href="/cves/">Latest exploited vulnerability</a></div>' +
        '<h2 class="lv-fcve" id="lv-fcve">' + esc(f.cveID) + (f.name ? " · " + esc(f.name) : " · " + esc(f.vendor) + " " + esc(f.product)) + "</h2>" +
        '<div class="lv-r-meta">' + esc(f.vendor) + " " + esc(f.product) + " · added to KEV " + esc(fmtDate(f.dateAdded)) +
        (f.ransomware ? ' · <span class="lv-pill lv-pill-ransom">known ransomware use</span>' : "") + "</div>" +
        '<p class="lv-fdesc">' + esc(f.description) + "</p>" +
        epssLine(f.epss) +
        (f.action ? '<div class="lv-faction"><div class="lv-faction-h">Required action (from CISA KEV)</div>' + esc(f.action) +
          (f.dueDate ? '<div class="lv-r-meta">US federal due date: ' + esc(fmtDate(f.dueDate)) + "</div>" : "") + "</div>" : "") +
        (safe(f.url) ? '<a class="btn btn-primary lv-fbtn" href="' + esc(f.url) + '" target="_blank" rel="noopener noreferrer">View advisory (NVD) →</a>' : "") +
        '<a class="btn btn-quiet lv-fbtn" href="/cves/?cve=' + encodeURIComponent(f.cveID) + '#cv-lookup">CVSS, EPSS and more →</a>' +
        "</article>";
    } else {
      fw.innerHTML = '<div class="lv-featured"><div class="lv-flabel"><a class="lv-flabel-link" href="/cves/">Latest exploited vulnerability</a></div><div class="lv-note">' + esc(data.error || "Not available.") + "</div></div>";
    }
    var el = byId("kev-body");
    var top = "";
    if (typeof data.added30 === "number" && data.trend && data.trend.length) {
      var max = Math.max.apply(null, data.trend.map(function (d) { return d.count; }).concat([1]));
      var w = 300 / data.trend.length;
      var bars = data.trend.map(function (d, i) {
        var h = Math.round((d.count / max) * 56);
        return '<rect x="' + (i * w + 1).toFixed(1) + '" y="' + (60 - h) + '" width="' + (w - 2).toFixed(1) + '" height="' + h + '"><title>' + esc(fmtDate(d.date)) + ": " + d.count + "</title></rect>";
      }).join("");
      top = '<div class="lv-kpi"><div class="lv-kpi-n">' + esc(data.added30) + '</div><div class="lv-kpi-l">added in the last 30 days' +
        (data.total ? '<span class="lv-r-meta">' + esc(Number(data.total).toLocaleString("en-GB")) + " in the catalogue in total</span>" : "") + "</div></div>" +
        '<svg class="lv-trend" viewBox="0 0 300 62" preserveAspectRatio="none" role="img" aria-label="New KEV entries per day, last 30 days">' + bars +
        '<line x1="0" y1="60.5" x2="300" y2="60.5"></line></svg><div class="lv-trend-l"><span>30 days ago</span><span>today</span></div>';
    }
    if (!data.items || !data.items.length) { el.innerHTML = top || ""; if (!top) empty(el, data.error || "No KEV entries available."); return; }
    // Newest 3 stay visible; the rest (up to 90 days) sit in collapsible groups by the date CISA added them.
    renderGrouped(el, data.items, function (v) {
      // The row holds a link and the EPSS explainer button, so the link wraps the text only (no button inside a link).
      return kevRow(
        '<div class="lv-r-top"><span class="lv-r-title">' + linkText(v.url, esc(v.cveID) + " — " + esc(v.vendor) + " " + esc(v.product)) + "</span>" +
        '<span class="lv-r-badges">' + epssPill(v.epss) +
        (v.ransomware ? '<span class="lv-pill lv-pill-ransom">ransomware</span>' : '<span class="lv-pill lv-pill-crit">exploited</span>') + "</span></div>" +
        '<div class="lv-r-meta">Added ' + esc(fmtDate(v.dateAdded)) + (v.dueDate ? " · patch by " + esc(fmtDate(v.dueDate)) : "") + "</div>");
    }, "KEV entries", top, "dateAdded");
  }).catch(function () { empty(byId("kev-body"), "KEV feed unavailable."); empty(byId("featured-wrap"), "KEV feed unavailable."); });

  // UK cyber news: panel and ticker
  function buildTicker(items) {
    var track = byId("tickerTrack");
    if (!track) return;
    if (!items || !items.length) { track.innerHTML = '<span class="lv-ticker-item">No recent UK cyber news.</span>'; return; }
    var sep = '<span class="lv-ticker-sep" aria-hidden="true">•</span>';
    var html = items.map(function (a) {
      return newsLink("span", "lv-ticker-item", a.id, '<span class="lv-ticker-src">' + esc(a.source || "News") + "</span>" + esc(a.title));
    }).join(sep);
    track.innerHTML = html + sep + html;
    var oneCopy = track.scrollWidth / 2;
    track.style.animationDuration = Math.max(25, Math.round(oneCopy / 70)) + "s";
  }
  var lastSig = "";
  function loadNews() {
    get("/api/news").then(function (data) {
      var items = data.items || [];
      var el = byId("news-body");
      var sig = items.map(function (a) { return a.title + " " + (a.url || ""); }).join("|");
      if (sig === lastSig && items.length) return; // nothing new: leave the card as the reader has it
      if (!items.length) {
        empty(el, data.error || "No recent UK cyber news found.");
      } else {
        renderGrouped(el, items, function (a) {
          return newsLink("div", "lv-row", a.id,
            '<div class="lv-r-top"><span class="lv-r-title">' + esc(a.title) + "</span>" +
            '<span class="lv-pill lv-pill-news">' + esc(a.source || "News") + "</span></div>" +
            (a.date ? '<div class="lv-r-meta">' + esc(fmtDate(a.date)) + " · " + esc(daysAgo(a.date)) + "</div>" : ""));
        }, "news");
      }
      if (sig !== lastSig) { buildTicker(items.slice(0, 12)); lastSig = sig; }
    }).catch(function () {
      // A failed refresh keeps the list the reader already has (it is only a little stale). When there is
      // none yet, say so, and reset the signature so the next good response always repaints the card.
      if (lastSig) return;
      empty(byId("news-body"), "News feed unavailable.");
      buildTicker(null);
      lastSig = "";
    });
  }
  loadNews();
  setInterval(loadNews, 2 * 60 * 1000);

  // What's down in the UK (our own /api/outages, data from StatusPages + outage headlines): three panels in the advisories style.
  var OUT_RANK = { outage: 0, spike: 1, degraded: 2, unclear: 3, maintenance: 4, ok: 5 };
  var OUT_PILL = {
    outage: ["Outage", "lv-pill-crit"],
    spike: ["Spike", "lv-pill-ransom"],
    degraded: ["Degraded", "lv-pill-ransom"],
    unclear: ["Unclear", "lv-pill-ransom"],
    maintenance: ["Maintenance", "lv-pill-news"],
    ok: ["Operational", "lv-pill-ok"]
  };
  function outState(p) {
    if (p.status === "major_outage" || p.status === "partial_outage") return "outage";
    if (p.reportLevel === "spike" || p.reportLevel === "elevated") return "spike";
    if (p.status === "degraded") return "degraded";
    if (p.status === "unknown") return "unclear";
    if (p.status === "maintenance") return "maintenance";
    return "";
  }
  function govState(s) {
    if (s.status === "major_outage" || s.status === "partial_outage") return "outage";
    if (s.reportLevel === "spike" || s.reportLevel === "elevated") return "spike";
    if (s.status === "degraded") return "degraded";
    if (s.status === "unknown") return "unclear";
    if (s.status === "maintenance") return "maintenance";
    return "ok";
  }
  function hhmm(d) {
    var t = new Date(d);
    return isNaN(t) ? "" : t.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  }
  function ago(d) {
    var t = new Date(d);
    if (isNaN(t)) return "";
    var m = Math.round((Date.now() - t) / 60000);
    if (m < 60) return m <= 1 ? "just now" : m + " min ago";
    var h = Math.round(m / 60);
    return h < 48 ? h + (h === 1 ? " hour ago" : " hours ago") : daysAgo(d);
  }
  function loadOutages() {
    get("/api/outages").then(function (data) {
      var ok = data && data.available;
      var cats = (data && data.categories) || [];
      var when = hhmm(data && data.updated);

      // 1. Problems right now
      var probs = [];
      cats.forEach(function (c) {
        (c.problems || []).forEach(function (p) {
          var st = outState(p);
          if (st) probs.push({ p: p, c: c, st: st });
        });
      });
      probs.sort(function (a, b) { return OUT_RANK[a.st] - OUT_RANK[b.st]; });
      var pel = byId("out-problems");
      if (!ok) empty(pel, "Status unavailable.");
      else if (!probs.length) empty(pel, "No major problems reported right now.");
      else pel.innerHTML = list(probs.map(function (x) {
        var pill = OUT_PILL[x.st];
        var rep = x.p.reportLevel === "spike" ? "spike in user reports" : x.p.reportLevel === "elevated" ? "more user reports than usual" : (x.p.source ? "from " + x.p.source : "");
        return item("div", "lv-row", x.p.official || x.p.link,
          '<div class="lv-r-top"><span class="lv-r-title">' + esc(x.p.name) + "</span>" +
          '<span class="lv-pill ' + pill[1] + '">' + esc(pill[0]) + "</span></div>" +
          '<div class="lv-r-meta">' + esc(x.c.label) + (rep ? " · " + esc(rep) : "") + (when ? " · checked " + esc(when) : "") + "</div>" +
          (x.p.summary ? '<div class="lv-r-desc">' + esc(x.p.summary) + "</div>" : ""));
      }), "problems");

      // 2. Official GOV.UK service status (current state plus incidents in the last 48 hours)
      var gov = (data && data.govServices) || [];
      var gel = byId("out-gov");
      if (gel) {
        if (!gov.length) empty(gel, "Official GOV.UK status unavailable.");
        else gel.innerHTML = list(gov.map(function (s) {
          var st = govState(s);
          var pill = OUT_PILL[st];
          var bits = [];
          if (s.source) bits.push(s.source);
          if (when) bits.push("checked " + when);
          var inc = (s.incidents || []).map(function (n) {
            var label = n.resolved ? "Resolved " + ago(n.resolved) : (n.started ? "Started " + ago(n.started) : "");
            return esc(n.name) + (label ? " · " + esc(label) : "");
          }).join("; ");
          return item("div", "lv-row", s.url,
            '<div class="lv-r-top"><span class="lv-r-title">' + esc(s.name) + "</span>" +
            (pill ? '<span class="lv-pill ' + pill[1] + '">' + esc(pill[0]) + "</span>" : "") + "</div>" +
            (bits.length ? '<div class="lv-r-meta">' + esc(bits.join(" · ")) + "</div>" : "") +
            (s.description ? '<div class="lv-r-desc">' + esc(s.description) + "</div>" : "") +
            (inc ? '<div class="lv-r-desc">' + inc + "</div>" : ""));
        }), "GOV.UK services");
      }

      // 3. Outage news
      var news = (data && data.news) || [];
      var nel = byId("out-news");
      if (!news.length) empty(nel, data && (ok || data.news) ? "No outage news in the last 48 hours." : "Status unavailable.");
      else nel.innerHTML = list(news.map(function (n) {
        return item("div", "lv-row", n.url,
          '<div class="lv-r-top"><span class="lv-r-title">' + esc(n.title) + "</span>" +
          '<span class="lv-pill lv-pill-news">' + esc(n.source || "News") + "</span></div>" +
          (n.date ? '<div class="lv-r-meta">' + esc(fmtDate(n.date)) + " " + esc(hhmm(n.date)) + " · " + esc(ago(n.date)) + "</div>" : ""));
      }), "outage news");

      if (ok && when) byId("out-updated").textContent = "StatusPages · " + when;
      var src = (data && data.source) || {};
      if (safe(src.url)) byId("out-credit").innerHTML = '<a class="lv-out-credit" href="' + esc(src.url) + '" target="_blank" rel="noopener noreferrer">Data: official GOV.UK status pages and StatusPages (user reports are unverified)</a>';
    }).catch(function () {
      empty(byId("out-problems"), "Status unavailable.");
      empty(byId("out-news"), "Status unavailable.");
      if (byId("out-gov")) empty(byId("out-gov"), "Status unavailable.");
    });
  }
  if (byId("out-problems")) {
    loadOutages();
    setInterval(loadOutages, 5 * 60 * 1000);
  }

  // NCSC and UK advisories
  get("/api/advisories").then(function (data) {
    var el = byId("adv-body");
    if (!data.items || !data.items.length) return empty(el, data.error || "No advisories available.");
    // Severity badges only if the source supplies a rating (NCSC/Action Fraud RSS currently give none).
    // Newest 3 stay visible; the rest (up to 90 days) sit in collapsible groups by period.
    renderGrouped(el, data.items, function (a) {
      return item("div", "lv-row", a.url,
        '<div class="lv-r-top"><span class="lv-r-title">' + esc(a.title) + "</span>" +
        (a.severity ? '<span class="lv-pill lv-pill-crit">' + esc(a.severity) + "</span>" : "") +
        '<span class="lv-pill lv-pill-date">' + esc(a.source || "NCSC") + "</span></div>" +
        (a.date ? '<div class="lv-r-meta">' + esc(fmtDate(a.date)) + "</div>" : ""));
    }, "advisories");
  }).catch(function () { empty(byId("adv-body"), "Advisory feed unavailable."); });

  // Government and Parliament publications (our own /api/govpubs: GOV.UK Search API, Commons/Lords Library, POST, Committees API)
  get("/api/govpubs").then(function (data) {
    var el = byId("pubs-body");
    if (!data || !data.available) return empty(el, "Publications unavailable.");
    if (!data.items || !data.items.length) return empty(el, "No IT-related publications in the last 90 days.");
    renderGrouped(el, data.items, function (p) {
      var parl = /^https:\/\/([a-z0-9-]+\.)*parliament\.uk\//i.test(p.url || "");
      return item("div", "lv-row", p.url,
        '<div class="lv-r-top"><span class="lv-r-title">' + esc(p.title) + "</span>" +
        '<span class="lv-pill ' + (parl ? "lv-pill-grp" : "lv-pill-news") + '">' + esc(p.source || (parl ? "Parliament" : "GOV.UK")) + "</span></div>" +
        '<div class="lv-r-meta">' + (p.kind ? esc(p.kind) + " · " : "") + esc(fmtDate(p.date)) + "</div>");
    }, "publications");
    (data.licences || []).forEach(function (l, k) {
      var span = byId(k === 0 ? "pubs-ogl" : "pubs-opl");
      if (span && /^https:\/\/www\.(nationalarchives\.gov\.uk|parliament\.uk)\/[^\s"'<>]*$/.test(l.url || "")) {
        span.innerHTML = '<a class="lv-out-credit" href="' + esc(l.url) + '" target="_blank" rel="noopener noreferrer">' + esc(l.name) + "</a>";
      }
    });
  }).catch(function () { empty(byId("pubs-body"), "Publications unavailable."); });

  // CISA alerts and advisories (including items not yet on the KEV list)
  get("/api/cisa-alerts").then(function (data) {
    var el = byId("cisa-body");
    if (!el) return;
    if (!data.items || !data.items.length) return empty(el, data.error || "No CISA alerts available.");
    el.innerHTML = list(data.items.map(function (a) {
      var pills = (a.cves || []).slice(0, 4).map(function (c) {
        var id = c && c.id ? c.id : c;
        var onKev = c && c.inKev;
        return '<span class="lv-pill ' + (onKev ? "lv-pill-kev" : "lv-pill-cve") + '">' + esc(id) + (onKev ? " · on KEV list" : "") + "</span>";
      }).join("");
      var extra = (a.cves && a.cves.length > 4) ? '<span class="lv-r-meta">and ' + esc(String(a.cves.length - 4)) + " more</span>" : "";
      var typeClass = a.type === "Alert" ? "lv-pill-crit" : a.type === "ICS" || a.type === "Medical" ? "lv-pill-news" : "lv-pill-date";
      return item("div", "lv-row", a.url,
        '<div class="lv-r-top"><span class="lv-r-title">' + esc(a.title) + "</span>" +
        (a.type ? '<span class="lv-pill ' + typeClass + '">' + esc(a.type) + "</span>" : "") + "</div>" +
        (a.date ? '<div class="lv-r-meta">' + esc(fmtDate(a.date)) + " · " + esc(daysAgo(a.date)) + "</div>" : "") +
        (pills ? '<div class="lv-cves">' + pills + extra + "</div>" : ""));
    }), "CISA alerts");
  }).catch(function () { var el = byId("cisa-body"); if (el) empty(el, "CISA alerts unavailable."); });

  byId("threats-foot").textContent =
    "Sources: CISA KEV (linked to NVD; required action text is quoted from CISA), EPSS scores from FIRST.org, CISA alerts and advisories, UK security press (including Computer Weekly and SC Media), BBC, The Guardian, NCSC, the ICO, Action Fraud, GOV.UK and UK Parliament. Items open the source in a new tab. Feeds are cached and refreshed automatically. Not exhaustive; for guidance only. Contains public sector information from the Information Commissioner's Office licensed under the Open Government Licence v3.0.";

  // Ransomware tracker: 30-day summary above the list (counts come from the same feed).
  function last30(s) {
    if (!s || typeof s.total !== "number" || !s.total) return "";
    function pills(list, cls) {
      return (list || []).map(function (x) { return '<span class="lv-pill ' + cls + '">' + esc(x.name) + " " + esc(x.count) + "</span>"; }).join("");
    }
    var g = pills(s.groups, "lv-pill-grp"), sec = pills(s.sectors, "lv-pill-date");
    return '<div class="lv-kpi"><div class="lv-kpi-n">' + esc(s.total) + '</div><div class="lv-kpi-l">UK-tagged claims in the last ' + esc(s.days) + " days" +
      '<span class="lv-r-meta">A leak-site claim is not a confirmed attack.</span></div></div>' +
      '<div class="lv-sum">' +
      (g ? '<div class="lv-sum-row"><span class="lv-sum-l">Most active groups</span><span class="lv-sum-p">' + g + "</span></div>" : "") +
      (sec ? '<div class="lv-sum-row"><span class="lv-sum-l">Sectors named most</span><span class="lv-sum-p">' + sec + "</span></div>" : "") +
      "</div>";
  }

  get("/api/ransomware").then(function (data) {
    var el = byId("ransom-body");
    if (!data.items || !data.items.length) return empty(el, data.error || "No recent UK victims listed.");
    el.innerHTML = last30(data.last30) + data.items.map(function (v) {
      return item("div", "lv-row", v.url,
        '<div class="lv-r-top"><span class="lv-r-title">' + esc(v.victim) + "</span>" +
        '<span class="lv-pill lv-pill-grp">' + esc(v.group) + "</span></div>" +
        '<div class="lv-r-meta">' + (v.sector ? esc(v.sector) + " · " : "") +
        (v.discovered ? esc(fmtDate(v.discovered)) + " (" + esc(daysAgo(v.discovered)) + ")" : "date unknown") + "</div>");
    }).join("");
  }).catch(function () { empty(byId("ransom-body"), "Ransomware feed unavailable."); });
})();
