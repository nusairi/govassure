/* ARTEX page: 5-stage kill-chain selector and DevSecOps control filter.
   Without JavaScript every stage panel and every control stays visible. */
(function () {
  "use strict";

  var TOTAL = 29;
  var stageGroup = document.querySelector("[data-artex-stages]");
  var stagePanels = Array.prototype.slice.call(document.querySelectorAll("[data-stage-panel]"));
  var svgStages = Array.prototype.slice.call(document.querySelectorAll("[data-svg-stage]"));
  var phaseGroup = document.querySelector("[data-artex-phases]");
  var phaseSelect = document.getElementById("artex-phase");
  var searchInput = document.getElementById("artex-search");
  var cards = Array.prototype.slice.call(document.querySelectorAll("[data-control]"));
  var countEl = document.getElementById("artex-count");
  var emptyEl = document.getElementById("artex-empty");
  var state = { phase: "all", query: "" };

  function setStage(id) {
    stagePanels.forEach(function (panel) {
      panel.hidden = panel.getAttribute("data-stage-panel") !== id;
    });
    svgStages.forEach(function (node) {
      var on = node.getAttribute("data-svg-stage") === id;
      node.classList.toggle("is-active", on);
      var box = node.querySelector(".artex-svg-box");
      if (box) box.classList.toggle("is-active", on);
    });
    if (stageGroup) {
      Array.prototype.forEach.call(stageGroup.querySelectorAll("button"), function (btn) {
        btn.setAttribute("aria-pressed", btn.getAttribute("data-stage") === id ? "true" : "false");
      });
    }
  }

  function setPhaseButtons(phase) {
    if (!phaseGroup) return;
    Array.prototype.forEach.call(phaseGroup.querySelectorAll("button"), function (btn) {
      btn.setAttribute("aria-pressed", btn.getAttribute("data-phase") === phase ? "true" : "false");
    });
  }

  function applyFilters() {
    var shown = 0;
    var query = state.query.trim().toLowerCase();
    cards.forEach(function (card) {
      var phaseOk = state.phase === "all" || card.getAttribute("data-phase") === state.phase;
      var hay = (card.getAttribute("data-search") || card.textContent || "").toLowerCase();
      var searchOk = !query || hay.indexOf(query) !== -1;
      var match = phaseOk && searchOk;
      card.hidden = !match;
      if (match) shown += 1;
    });
    if (countEl) countEl.textContent = "Showing " + shown + " of " + TOTAL + " controls";
    if (emptyEl) emptyEl.hidden = shown !== 0;
    if (phaseSelect && phaseSelect.value !== state.phase) phaseSelect.value = state.phase;
    setPhaseButtons(state.phase);
  }

  if (stageGroup && stagePanels.length) {
    stageGroup.addEventListener("click", function (event) {
      var el = event.target;
      if (el && el.nodeType !== 1) el = el.parentElement;
      var btn = el && el.closest ? el.closest("button[data-stage]") : null;
      if (!btn) return;
      setStage(btn.getAttribute("data-stage"));
    });
    setStage("1");
  }

  if (phaseGroup) {
    phaseGroup.addEventListener("click", function (event) {
      var el = event.target;
      if (el && el.nodeType !== 1) el = el.parentElement;
      var btn = el && el.closest ? el.closest("button[data-phase]") : null;
      if (!btn) return;
      state.phase = btn.getAttribute("data-phase") || "all";
      applyFilters();
    });
  }
  if (phaseSelect) {
    phaseSelect.addEventListener("change", function () {
      state.phase = phaseSelect.value || "all";
      applyFilters();
    });
  }
  if (searchInput) {
    searchInput.addEventListener("input", function () {
      state.query = searchInput.value || "";
      applyFilters();
    });
  }
  if (cards.length) applyFilters();
})();
