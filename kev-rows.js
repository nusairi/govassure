/* Shared CISA KEV rows and CISA alert rows, plus the EPSS explainer, used by the homepage (live.js) and the
   CVE analytics page (/cves/, cve-page.js). Data comes from /api/kev and /api/cisa-alerts. */
(function () {
  "use strict";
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
  function safe(url) { return typeof url === "string" && /^https?:\/\/[^\s"'<>]+$/i.test(url); }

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

  // One KEV list row, as on the homepage "Patch now: CISA KEV" list. opts.name adds the vulnerability name.
  function kevListRow(v, opts) {
    // The row holds a link and the EPSS explainer button, so the link wraps the text only (no button inside a link).
    var name = opts && opts.name && v.name ? '<div class="lv-r-meta">' + esc(v.name) + "</div>" : "";
    return kevRow(
      '<div class="lv-r-top"><span class="lv-r-title">' + linkText(v.url, esc(v.cveID) + " — " + esc(v.vendor) + " " + esc(v.product)) + "</span>" +
      '<span class="lv-r-badges">' + epssPill(v.epss) +
      (v.ransomware ? '<span class="lv-pill lv-pill-ransom">ransomware</span>' : '<span class="lv-pill lv-pill-crit">exploited</span>') + "</span></div>" +
      name +
      '<div class="lv-r-meta">Added ' + esc(fmtDate(v.dateAdded)) + (v.dueDate ? " · patch by " + esc(fmtDate(v.dueDate)) : "") + "</div>");
  }

  // Wrap a feed item in a link to its source when it has a safe http(s) URL; otherwise render it as plain text.
  function item(tag, cls, url, inner) {
    if (safe(url)) {
      return '<a class="' + cls + ' lv-link" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + inner + "</a>";
    }
    return "<" + tag + ' class="' + cls + '">' + inner + "</" + tag + ">";
  }
  // One CISA alert or advisory row, as on the homepage "CISA alerts and advisories" list.
  function cisaAlertRow(a) {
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
  }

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

  window.GAKevRows = { esc: esc, fmtDate: fmtDate, daysAgo: daysAgo, epssPill: epssPill, epssWord: epssWord, linkText: linkText, kevRow: kevRow, kevListRow: kevListRow, cisaAlertRow: cisaAlertRow, item: item };
})();
