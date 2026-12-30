/* Add unreviewed feed headlines above the curated list. Any failure leaves the curated panel unchanged. */
(function () {
  "use strict";
  var panel = document.getElementById("pqc-news");
  if (!panel || !window.fetch) return;
  var HOSTS = {
    "www.ncsc.gov.uk": 1, "ncsc.gov.uk": 1, "www.nist.gov": 1, "nist.gov": 1, "pages.nist.gov": 1,
    "www.cisa.gov": 1, "cisa.gov": 1, "www.bsi.bund.de": 1, "bsi.bund.de": 1,
    "cyber.gouv.fr": 1, "www.cyber.gouv.fr": 1, "blog.cloudflare.com": 1, "blog.google": 1,
    "www.microsoft.com": 1, "microsoft.com": 1, "aws.amazon.com": 1, "www.ietf.org": 1, "ietf.org": 1
  };
  function norm(url) {
    try {
      var u = new URL(url, location.href);
      u.hash = "";
      if (u.pathname.length > 1) u.pathname = u.pathname.replace(/\/+$/, "");
      return u.href;
    } catch (e) { return ""; }
  }
  function fmt(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    if (!m) return "";
    var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return String(+m[3]) + " " + months[+m[2] - 1] + " " + m[1];
  }
  function allowed(url) {
    try {
      var u = new URL(url);
      return u.protocol === "https:" && HOSTS[u.hostname.toLowerCase()];
    } catch (e) { return false; }
  }
  function row(item) {
    var a = document.createElement("a");
    a.className = "pn-row pn-auto";
    a.href = item.url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    var top = document.createElement("div");
    top.className = "pn-r-top";
    var title = document.createElement("span");
    title.className = "pn-r-title";
    title.textContent = item.title;
    var pill = document.createElement("span");
    pill.className = "pn-pill";
    pill.textContent = item.source;
    top.appendChild(title);
    top.appendChild(pill);
    var meta = document.createElement("div");
    meta.className = "pn-r-meta";
    meta.textContent = fmt(item.date) + " · Unreviewed headline";
    a.appendChild(top);
    a.appendChild(meta);
    return a;
  }
  function curatedUrls() {
    var seen = {};
    Array.prototype.forEach.call(panel.querySelectorAll("a.pn-row"), function (a) {
      var key = norm(a.href);
      if (key) seen[key] = 1;
    });
    return seen;
  }
  function merge(items) {
    var body = panel.querySelector(".pn-body");
    if (!body || !items.length) return;
    var seen = curatedUrls();
    var fresh = [];
    items.forEach(function (item) {
      if (!item || typeof item.title !== "string" || typeof item.source !== "string" || typeof item.date !== "string") return;
      if (!allowed(item.url)) return;
      var key = norm(item.url);
      if (!key || seen[key]) return;
      seen[key] = 1;
      fresh.push({ date: item.date, source: item.source.slice(0, 40), title: item.title.slice(0, 240), url: item.url });
    });
    if (!fresh.length) return;
    var curated = Array.prototype.map.call(panel.querySelectorAll("a.pn-row"), function (a) {
      var meta = a.querySelector(".pn-r-meta");
      return { node: a, date: meta ? meta.getAttribute("data-date") || "" : "", curated: true };
    });
    // Curated dates are rendered as "23 Dec 2026"; keep DOM order stable by reading the ISO date stored at build time.
    var all = fresh.map(function (item) { return { date: item.date, node: row(item) }; }).concat(curated);
    all.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
    var more = body.querySelector("details.pn-more");
    Array.prototype.forEach.call(body.querySelectorAll("a.pn-row"), function (a) { a.remove(); });
    if (more) more.remove();
    var visible = 4;
    all.slice(0, visible).forEach(function (item) { body.appendChild(item.node); });
    if (all.length > visible) {
      var det = document.createElement("details");
      det.className = "pn-more";
      var sum = document.createElement("summary");
      sum.textContent = "▸ View all news (" + all.length + ")";
      det.appendChild(sum);
      all.slice(visible).forEach(function (item) { det.appendChild(item.node); });
      body.appendChild(det);
    }
    var note = panel.querySelector(".pn-reviewed");
    if (note && !panel.querySelector(".pn-auto-note")) {
      var extra = document.createElement("p");
      extra.className = "pn-auto-note";
      extra.textContent = "Automatic headlines are unreviewed and shown as published. NCSC material is reused under the Open Government Licence v3.0.";
      note.parentNode.insertBefore(extra, note);
    }
  }
  var ctrl = typeof AbortController === "function" ? new AbortController() : null;
  var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 4000);
  fetch("/api/pqc-news", { credentials: "omit", signal: ctrl ? ctrl.signal : undefined })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (data) {
      if (!data || !Array.isArray(data.items)) return;
      merge(data.items);
    })
    .catch(function () {})
    .then(function () { clearTimeout(timer); });
})();
