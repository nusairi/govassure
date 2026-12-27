/* Cryptography guide: primitive filters, PQC roadmap toggle, AWS map filters and copy buttons.
   Without JavaScript every card stays visible and the policy text remains selectable. */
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

  var awsFilters = document.querySelector("[data-aws-filters]");
  var awsCards = Array.prototype.slice.call(document.querySelectorAll("[data-aws-layer]"));
  var awsLive = document.getElementById("aws-filter-status");

  function applyAwsFilter(layer) {
    var shown = 0;
    awsCards.forEach(function (card) {
      var match = layer === "all" || card.getAttribute("data-aws-layer") === layer;
      card.hidden = !match;
      if (match) shown += 1;
    });
    if (awsFilters) {
      Array.prototype.forEach.call(awsFilters.querySelectorAll("button"), function (btn) {
        btn.setAttribute("aria-pressed", btn.getAttribute("data-aws-filter") === layer ? "true" : "false");
      });
    }
    if (awsLive) {
      awsLive.textContent = shown + (shown === 1 ? " control" : " controls") + " shown";
    }
  }

  if (awsFilters && awsCards.length) {
    awsFilters.addEventListener("click", function (event) {
      var el = event.target;
      if (el && el.nodeType !== 1) el = el.parentElement;
      var btn = el && el.closest ? el.closest("button[data-aws-filter]") : null;
      if (!btn) return;
      applyAwsFilter(btn.getAttribute("data-aws-filter"));
    });
    applyAwsFilter("all");
  }

  Array.prototype.forEach.call(document.querySelectorAll("button[data-copy]"), function (btn) {
    btn.addEventListener("click", function () {
      var node = document.getElementById(btn.getAttribute("data-copy"));
      if (!node) return;
      var text = node.textContent;
      var original = btn.getAttribute("data-copy-label") || btn.textContent;
      function done() {
        btn.textContent = "Copied";
        window.setTimeout(function () { btn.textContent = original; }, 1600);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(function () {});
      }
    });
  });
})();
