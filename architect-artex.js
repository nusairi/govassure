/* ARTEX page: infinity-loop phases, attack/defence view, 3-hour replay,
   48-hour checklist, control search and timeline expand. */
(function () {
  "use strict";

  var PHASES = ["recon", "probe", "identity", "persist", "exposure", "lock", "detect", "contain"];
  var TOTAL = 29;
  var STORE = "ga-arch-artex-harden-v1";
  var loop = document.querySelector("[data-artex-loop]");
  var split = document.querySelector("[data-artex-split]");
  var phaseTabs = document.querySelector("[data-artex-phase-tabs]");
  var viewBar = document.querySelector("[data-artex-view]");
  var panels = Array.prototype.slice.call(document.querySelectorAll("[data-phase-panel]"));
  var nodes = Array.prototype.slice.call(document.querySelectorAll("[data-loop-phase]"));
  var searchInput = document.getElementById("artex-search");
  var roleSelect = document.getElementById("artex-role");
  var phaseIndicator = document.getElementById("artex-phase-indicator");
  var browseBtn = document.getElementById("artex-browse");
  var drawer = document.getElementById("artex-drawer");
  var cards = Array.prototype.slice.call(document.querySelectorAll("[data-control]"));
  var countEl = document.getElementById("artex-count");
  var emptyEl = document.getElementById("artex-empty");
  var phaseState = { phase: "recon", view: "both" };
  var drawerPinned = false;
  var PHASE_LABELS = {
    recon: "Recon & Scope",
    probe: "Probe & Exploit",
    identity: "Identity & Cloud",
    persist: "Persist & Exfil",
    exposure: "Reduce Exposure",
    lock: "Lock Identity",
    detect: "Detect Bursts",
    contain: "Contain & Evict"
  };

  function setPhase(phase) {
    if (PHASES.indexOf(phase) === -1) phase = "recon";
    phaseState.phase = phase;
    panels.forEach(function (panel) {
      var on = panel.getAttribute("data-phase-panel") === phase;
      panel.hidden = !on;
      panel.classList.remove("is-swap");
      if (on) {
        void panel.offsetWidth;
        panel.classList.add("is-swap");
      }
    });
    if (phaseIndicator) {
      phaseIndicator.textContent = "Stage " + (PHASES.indexOf(phase) + 1) + " of 8 · " + PHASE_LABELS[phase];
    }
    nodes.forEach(function (node) {
      var on = node.getAttribute("data-loop-phase") === phase;
      node.classList.toggle("is-active", on);
      if (node.getAttribute("role") === "button") node.setAttribute("aria-pressed", on ? "true" : "false");
    });
    Array.prototype.forEach.call(document.querySelectorAll("button[data-loop-phase]"), function (btn) {
      btn.setAttribute("aria-pressed", btn.getAttribute("data-loop-phase") === phase ? "true" : "false");
    });
  }

  function setView(view) {
    phaseState.view = view;
    if (loop) loop.setAttribute("data-view", view);
    panels.forEach(function (panel) { panel.setAttribute("data-view", view); });
    if (split) split.setAttribute("data-view", view);
    if (viewBar) {
      Array.prototype.forEach.call(viewBar.querySelectorAll("button[data-view]"), function (btn) {
        btn.setAttribute("aria-pressed", btn.getAttribute("data-view") === view ? "true" : "false");
      });
    }
  }

  function stepPhase(dir) {
    var i = PHASES.indexOf(phaseState.phase);
    setPhase(PHASES[(i + dir + PHASES.length) % PHASES.length]);
  }

  if (loop) {
    loop.addEventListener("click", function (event) {
      var el = event.target;
      if (el && el.nodeType !== 1) el = el.parentElement;
      var node = el && el.closest ? el.closest("[data-loop-phase]") : null;
      if (!node) return;
      setPhase(node.getAttribute("data-loop-phase"));
    });
    loop.addEventListener("keydown", function (event) {
      var node = event.target && event.target.closest ? event.target.closest("[data-loop-phase]") : null;
      if (!node) return;
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        setPhase(node.getAttribute("data-loop-phase"));
      }
    });
  }
  if (phaseTabs) {
    phaseTabs.addEventListener("click", function (event) {
      var btn = event.target.closest ? event.target.closest("button[data-loop-phase]") : null;
      if (btn) setPhase(btn.getAttribute("data-loop-phase"));
      if (event.target.closest && event.target.closest("[data-phase-prev]")) stepPhase(-1);
      if (event.target.closest && event.target.closest("[data-phase-next]")) stepPhase(1);
    });
  }
  if (viewBar) {
    viewBar.addEventListener("click", function (event) {
      var btn = event.target.closest ? event.target.closest("button[data-view]") : null;
      if (btn) setView(btn.getAttribute("data-view"));
    });
  }
  if (panels.length) {
    setPhase("recon");
    setView("both");
  }

  function applySearch() {
    var query = ((searchInput && searchInput.value) || "").trim().toLowerCase();
    var role = (roleSelect && roleSelect.value) || "all";
    var shown = 0;
    cards.forEach(function (card) {
      var hay = (card.getAttribute("data-search") || card.textContent || "").toLowerCase();
      var roleOk = role === "all" || card.getAttribute("data-role") === role;
      var match = roleOk && (!query || hay.indexOf(query) !== -1);
      card.hidden = !match;
      if (match) shown += 1;
    });
    if (countEl) countEl.textContent = "Showing " + shown + " of " + TOTAL + " controls";
    if (emptyEl) emptyEl.hidden = shown !== 0;
    if (drawer) drawer.hidden = !(query || role !== "all" || drawerPinned);
    if (browseBtn) {
      browseBtn.setAttribute("aria-expanded", drawer && !drawer.hidden ? "true" : "false");
      browseBtn.textContent = drawer && !drawer.hidden && drawerPinned ? "Hide all 29" : "Browse all 29";
    }
  }

  if (searchInput) searchInput.addEventListener("input", applySearch);
  if (roleSelect) roleSelect.addEventListener("change", applySearch);
  if (browseBtn && drawer) {
    browseBtn.addEventListener("click", function () {
      drawerPinned = !drawerPinned;
      applySearch();
    });
  }
  if (cards.length) {
    if (drawer) drawer.hidden = true;
    applySearch();
  }

  var replayRoot = document.getElementById("replay");
  var replaySteps = Array.prototype.slice.call(document.querySelectorAll("[data-replay-step]"));
  var replayPanels = Array.prototype.slice.call(document.querySelectorAll("[data-replay-panel]"));
  var killItems = Array.prototype.slice.call(document.querySelectorAll("[data-kill-stage]"));
  var graphEl = document.getElementById("artex-graph-state");
  var threat = document.getElementById("artex-threat");
  var threatBar = document.getElementById("artex-threat-bar");
  var threatLabel = document.getElementById("artex-threat-label");
  var threatPct = {
    unhardened: [12, 28, 46, 64, 82, 100],
    hardened: [18, 0, 0, 0, 0, 0]
  };
  var threatText = {
    unhardened: [
      "00:00 → 02:50 · Threat rising · Recon",
      "00:15 · Threat rising · Edge exploit",
      "00:45 · Threat rising · Cloud keys",
      "01:30 · Threat rising · AD movement",
      "02:15 · Threat rising · Persistence",
      "100% — Privileged Access & Bulk Exfil"
    ],
    hardened: [
      "00:00 · Recon held by inventory and burst alerts",
      "Chain Broken at 00:15 — 0% Exfil",
      "Chain Broken at 00:15 — 0% Exfil",
      "Chain Broken at 00:15 — 0% Exfil",
      "Chain Broken at 00:15 — 0% Exfil",
      "Chain Broken at 00:15 — 0% Exfil"
    ]
  };
  var playBtn = document.getElementById("artex-play");
  var replay = { step: 0, mode: "unhardened", timer: null };
  var replayCopy = [
    { graph: "Planner seeds the graph with live hosts, titles and open ports.", live: 1 },
    { graph: "Workers write public-app routes, upload paths and error clues back to the graph.", live: 2 },
    { graph: "Stolen keys, Kudu credentials and app roles are mapped with dry-run checks.", live: 3 },
    { graph: "Directory tickets, LAPS reads and sensor gaps are added as new intents.", live: 4 },
    { graph: "Web shells, extra cloud credentials and bulk-read jobs are queued in parallel.", live: 5 },
    { graph: "The graph marks privileged access and export complete. Unhardened response is still in triage.", live: 5 }
  ];
  var hardenedCopy = [
    "Exposure inventory and architecture review keep unused public apps offline.",
    "Edge patching, generic errors and upload tests stop the first exploit retry.",
    "Kudu lock-down, short-lived OIDC and consent review block the stolen-app path.",
    "LAPS, tiering and identity sensors contain directory movement.",
    "Egress allow-lists and bulk-read alerts stop the export.",
    "Automatic disruption and a re-hunt keep the chain broken after eviction."
  ];

  function renderReplay() {
    replaySteps.forEach(function (btn) {
      btn.setAttribute("aria-pressed", Number(btn.getAttribute("data-replay-step")) === replay.step ? "true" : "false");
    });
    replayPanels.forEach(function (panel) {
      var match = Number(panel.getAttribute("data-replay-panel")) === replay.step && panel.getAttribute("data-replay-mode") === replay.mode;
      panel.hidden = !match;
    });
    var live = replayCopy[replay.step].live;
    killItems.forEach(function (item) {
      var n = Number(item.getAttribute("data-kill-stage"));
      var stepForStage = Number(item.getAttribute("data-replay-step"));
      item.classList.remove("is-live", "is-blocked");
      item.setAttribute("aria-pressed", stepForStage === replay.step || (n === 5 && replay.step >= 4) ? "true" : "false");
      if (replay.mode === "hardened" && n > 2) item.classList.add("is-blocked");
      else if (n <= live) item.classList.add("is-live");
    });
    if (threat) threat.setAttribute("data-mode", replay.mode);
    if (threatBar) threatBar.value = threatPct[replay.mode][replay.step];
    if (threatLabel) threatLabel.textContent = threatText[replay.mode][replay.step];
    if (graphEl) {
      graphEl.textContent = replay.mode === "hardened"
        ? "Knowledge graph state: " + hardenedCopy[replay.step]
        : "Knowledge graph state: " + replayCopy[replay.step].graph;
    }
    if (replayRoot) replayRoot.setAttribute("data-mode", replay.mode);
  }

  function stopPlay() {
    if (replay.timer) {
      window.clearInterval(replay.timer);
      replay.timer = null;
    }
    if (playBtn) playBtn.textContent = "Play";
  }

  if (replayRoot) {
    replayRoot.addEventListener("click", function (event) {
      var stepBtn = event.target.closest ? event.target.closest("button[data-replay-step]") : null;
      if (stepBtn) {
        replay.step = Number(stepBtn.getAttribute("data-replay-step"));
        renderReplay();
      }
      var modeBtn = event.target.closest ? event.target.closest("button[data-replay-mode]") : null;
      if (modeBtn) {
        replay.mode = modeBtn.getAttribute("data-replay-mode");
        Array.prototype.forEach.call(replayRoot.querySelectorAll("button[data-replay-mode]"), function (btn) {
          btn.setAttribute("aria-pressed", btn.getAttribute("data-replay-mode") === replay.mode ? "true" : "false");
        });
        renderReplay();
      }
    });
    if (playBtn) {
      playBtn.addEventListener("click", function () {
        if (replay.timer) {
          stopPlay();
          return;
        }
        playBtn.textContent = "Pause";
        replay.timer = window.setInterval(function () {
          replay.step = (replay.step + 1) % 6;
          renderReplay();
          if (replay.step === 0) stopPlay();
        }, 1800);
      });
    }
    renderReplay();
  }

  var checks = Array.prototype.slice.call(document.querySelectorAll("[data-harden]"));
  var readyEl = document.getElementById("artex-ready");
  var barEl = document.getElementById("artex-progress-bar");
  var cover = Array.prototype.slice.call(document.querySelectorAll("[data-cover-phase]"));
  var resetBtn = document.getElementById("artex-reset");
  var copyBtn = document.getElementById("artex-copy-plan");

  function loadDone() {
    try { return JSON.parse(window.localStorage.getItem(STORE) || "{}"); } catch (err) { return {}; }
  }
  function saveDone(done) {
    try { window.localStorage.setItem(STORE, JSON.stringify(done)); } catch (err) {}
  }
  function updateReady() {
    var done = 0;
    var covered = {};
    checks.forEach(function (box) {
      var row = box.closest(".artex-check");
      if (box.checked) {
        done += 1;
        (box.getAttribute("data-covers") || "").split(",").forEach(function (p) {
          if (p) covered[p] = true;
        });
      }
      if (row) row.classList.toggle("is-done", box.checked);
    });
    var pct = Math.round((done / 9) * 100);
    if (readyEl) readyEl.textContent = done + " / 9 complete · " + pct + "%";
    if (barEl) barEl.value = done;
    cover.forEach(function (pill) {
      pill.classList.toggle("is-on", !!covered[pill.getAttribute("data-cover-phase")]);
    });
  }

  if (checks.length) {
    var stored = loadDone();
    checks.forEach(function (box) {
      box.checked = !!stored[box.getAttribute("data-harden")];
      box.addEventListener("change", function () {
        stored[box.getAttribute("data-harden")] = box.checked;
        if (!box.checked) delete stored[box.getAttribute("data-harden")];
        saveDone(stored);
        updateReady();
      });
    });
    updateReady();
  }
  if (resetBtn) {
    resetBtn.addEventListener("click", function () {
      checks.forEach(function (box) { box.checked = false; });
      saveDone({});
      updateReady();
    });
  }
  if (copyBtn) {
    copyBtn.addEventListener("click", function () {
      var lines = ["# ARTEX 48-hour action plan", ""];
      checks.forEach(function (box) {
        if (box.checked) return;
        var label = document.querySelector("label[for='" + box.id + "']");
        lines.push("- [ ] " + (label ? label.textContent.trim() : box.id));
      });
      if (lines.length === 2) lines.push("- All 9 steps are marked complete in this browser.");
      var text = lines.join("\n");
      var original = copyBtn.textContent;
      function done() {
        copyBtn.textContent = "Copied";
        window.setTimeout(function () { copyBtn.textContent = original; }, 1600);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(function () {});
      }
    });
  }

  var moreBtn = document.getElementById("artex-timeline-more");
  var extraEvents = Array.prototype.slice.call(document.querySelectorAll("[data-timeline-extra]"));
  if (moreBtn) {
    extraEvents.forEach(function (item) { item.hidden = true; });
    moreBtn.addEventListener("click", function () {
      var open = moreBtn.getAttribute("aria-expanded") === "true";
      extraEvents.forEach(function (item) { item.hidden = open; });
      moreBtn.setAttribute("aria-expanded", open ? "false" : "true");
      moreBtn.textContent = open ? "Show all 15 verified 2026 events" : "Show headline milestones only";
    });
  }
})();
