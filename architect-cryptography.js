/* Cryptography guide: primitive filters and PQC roadmap toggle.
   Without JavaScript every primitive and both PQC panels stay visible. */
(function () {
  "use strict";

  var filters = document.querySelector("[data-crypto-filters]");
  var cards = Array.prototype.slice.call(document.querySelectorAll("[data-crypto-family]"));
  var live = document.getElementById("crypto-filter-status");

  function applyFilter(family) {
    var shown = 0;
    cards.forEach(function (card) {
      var match = family === "all" || card.getAttribute("data-crypto-family") === family;
      card.hidden = !match;
      if (match) shown += 1;
    });
    if (filters) {
      Array.prototype.forEach.call(filters.querySelectorAll("button"), function (btn) {
        btn.setAttribute("aria-pressed", btn.getAttribute("data-filter") === family ? "true" : "false");
      });
    }
    if (live) {
      live.textContent = shown + (shown === 1 ? " primitive" : " primitives") + " shown";
    }
  }

  if (filters && cards.length) {
    filters.addEventListener("click", function (event) {
      var el = event.target;
      if (el && el.nodeType !== 1) el = el.parentElement;
      var btn = el && el.closest ? el.closest("button[data-filter]") : null;
      if (!btn) return;
      applyFilter(btn.getAttribute("data-filter"));
    });
    applyFilter("all");
  }

  var toggle = document.querySelector("[data-crypto-pqc]");
  var panels = Array.prototype.slice.call(document.querySelectorAll("[data-pqc-panel]"));

  function showPanel(id) {
    panels.forEach(function (panel) {
      panel.hidden = panel.getAttribute("data-pqc-panel") !== id;
    });
    if (toggle) {
      Array.prototype.forEach.call(toggle.querySelectorAll("button"), function (btn) {
        btn.setAttribute("aria-pressed", btn.getAttribute("data-pqc") === id ? "true" : "false");
      });
    }
  }

  if (toggle && panels.length) {
    toggle.addEventListener("click", function (event) {
      var el = event.target;
      if (el && el.nodeType !== 1) el = el.parentElement;
      var btn = el && el.closest ? el.closest("button[data-pqc]") : null;
      if (!btn) return;
      showPanel(btn.getAttribute("data-pqc"));
    });
    showPanel("nist");
  }
})();
