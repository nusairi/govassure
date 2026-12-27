/* Security Architect Project Checklist.
   DATA is the canonical list of 36 checks so this file can later move into a
   standalone app. The HTML table is the no-JavaScript view; this script filters,
   counts, stores ticks, and copies the Markdown template. */
(function (root) {
  "use strict";

  var DATA = {
    storageKey: "ga-arch-checklist-v1",
    domains: [
      { id: "data", label: "Data & Classification" },
      { id: "privacy", label: "Personal Info & Privacy" },
      { id: "application", label: "Application Security" },
      { id: "cryptography", label: "Cryptography & Keys" },
      { id: "identity", label: "Identity & Access" },
      { id: "cloud", label: "Cloud & Network" },
      { id: "logging", label: "Logging & Detection" },
      { id: "third-parties", label: "Third Parties" },
      { id: "governance", label: "Governance & Risk" }
    ],
    phases: [
      { id: "discovery", label: "Discovery" },
      { id: "alpha", label: "Alpha" },
      { id: "beta", label: "Beta" },
      { id: "live", label: "Live & Retirement" }
    ],
    checks: [
    { id: 1, domain: 'data', phase: 'discovery', check: 'Identify all data types, sources, owners, and highest sensitivity or classification level.', artefact: 'Data inventory and classification summary', links: [{ href: '/architect/templates/data-and-sensitivity-summary/', text: 'Data inventory and classification summary' }] },
    { id: 2, domain: 'data', phase: 'alpha', check: 'Map end-to-end data flows across trust boundaries, including caches, queues, exports, and backups.', artefact: 'Data flow diagram (DFD)', links: [] },
    { id: 3, domain: 'data', phase: 'beta', check: 'Enforce data loss prevention (DLP), egress controls, and safe handling for non-production test data (no live sensitive data in dev/test).', artefact: 'Environment data-handling policy', links: [] },
    { id: 4, domain: 'data', phase: 'live', check: 'Define retention schedules, automated purging, backup recovery targets (RPO/RTO), and cryptographic erasure at retirement.', artefact: 'Retention and disposal schedule', links: [{ href: '/architect/templates/decommission-and-disposal-plan/', text: 'Retention and disposal schedule' }] },
    { id: 5, domain: 'privacy', phase: 'discovery', check: 'Confirm whether personal data or special-category data is processed and identify the lawful basis under UK GDPR / Data Protection Act.', artefact: 'DPIA screening / lawful basis record', links: [] },
    { id: 6, domain: 'privacy', phase: 'alpha', check: 'Complete a Data Protection Impact Assessment (DPIA) with the DPO and apply data minimisation, pseudonymisation, or anonymisation.', artefact: 'Signed-off DPIA', links: [] },
    { id: 7, domain: 'privacy', phase: 'beta', check: 'Design technical support for data subject rights (access, rectification, erasure, portability) and prevent PII leaking into logs or telemetry.', artefact: 'Privacy-by-design checklist', links: [] },
    { id: 8, domain: 'privacy', phase: 'beta', check: 'Verify data residency, cross-border transfer mechanisms, and privacy notices before go-live.', artefact: 'Residency and transfer assessment', links: [] },
    { id: 9, domain: 'application', phase: 'alpha', check: 'Validate architecture against OWASP ASVS / API Security Top 10: input validation, output encoding, CSRF, SSRF, and object-level authorisation.', artefact: 'Application security architecture review', links: [] },
    { id: 10, domain: 'application', phase: 'beta', check: 'Enforce secure SDLC gates in CI/CD: SAST, SCA dependency scanning, secret scanning, container scanning, and signed builds.', artefact: 'CI/CD security gate configuration', links: [] },
    { id: 11, domain: 'application', phase: 'beta', check: 'Confirm APIs use strict schemas, rate limiting, mutual TLS or token validation, and deny-by-default CORS and CSP headers.', artefact: 'API and browser security baseline', links: [] },
    { id: 12, domain: 'application', phase: 'beta', check: 'Scope and complete an independent penetration test (or ITHC) and track remediation of critical and high findings before launch.', artefact: 'Pen test scope and remediation sign-off', links: [{ href: '/architect/templates/ready-for-beta/', text: 'Pen test scope and remediation sign-off' }] },
    { id: 13, domain: 'application', phase: 'live', check: 'Establish patching SLAs for frameworks, dependencies, and base images, plus a vulnerability disclosure route.', artefact: 'Vulnerability management SLA', links: [{ href: '/architect/templates/live-security-plan/', text: 'Vulnerability management SLA' }] },
    { id: 14, domain: 'cryptography', phase: 'alpha', check: 'Specify approved algorithms and protocols only (TLS 1.2+/1.3 in transit, AES-256-GCM at rest, Argon2id/scrypt for passwords, SHA-256/384).', artefact: 'Cryptography standard selection', links: [{ href: '/architect/cryptography/', text: 'Cryptography standard selection' }] },
    { id: 15, domain: 'cryptography', phase: 'alpha', check: 'Decide key ownership and custody (platform-managed vs customer-managed keys in KMS/HSM) and separation of duties for key admins.', artefact: 'Key management design', links: [{ href: '/architect/cryptography/', text: 'Key management design' }] },
    { id: 16, domain: 'cryptography', phase: 'beta', check: 'Keep all secrets, API keys, and certificates out of source code and images; store in a managed vault with short-lived credentials.', artefact: 'Secrets management verification', links: [{ href: '/architect/patterns/secrets-and-key-management/', text: 'Secrets management verification' }] },
    { id: 17, domain: 'cryptography', phase: 'live', check: 'Automate certificate renewal, key rotation, revocation procedures, and secure key destruction when data is retired.', artefact: 'Key lifecycle runbook', links: [{ href: '/architect/cryptography/', text: 'Key lifecycle runbook' }] },
    { id: 18, domain: 'identity', phase: 'alpha', check: 'Use federated SSO (OIDC/SAML) with phishing-resistant MFA for workforce users and appropriate identity assurance for end users.', artefact: 'Authentication architecture', links: [{ href: '/architect/patterns/zero-trust-access/', text: 'Authentication architecture' }] },
    { id: 19, domain: 'identity', phase: 'alpha', check: 'Design least-privilege RBAC/ABAC roles, tenant isolation, and break-glass / just-in-time (JIT) privileged access.', artefact: 'Access control matrix', links: [] },
    { id: 20, domain: 'identity', phase: 'beta', check: 'Replace static workload credentials with managed identities or short-lived OIDC tokens for service-to-service calls.', artefact: 'Workload identity review', links: [] },
    { id: 21, domain: 'identity', phase: 'live', check: 'Automate joiner-mover-leaver deprovisioning and schedule periodic access reviews for privileged roles.', artefact: 'Access review schedule', links: [{ href: '/architect/templates/live-security-plan/', text: 'Access review schedule' }] },
    { id: 22, domain: 'cloud', phase: 'alpha', check: 'Segment network tiers and environments (prod vs non-prod), isolate data stores on private endpoints, and restrict egress.', artefact: 'Network segmentation diagram', links: [{ href: '/architect/patterns/secure-cloud-landing-zone/', text: 'Network segmentation diagram' }] },
    { id: 23, domain: 'cloud', phase: 'beta', check: 'Deploy infrastructure as code (IaC) with automated policy-as-code checks, CIS/cloud hardening baselines, and immutable builds.', artefact: 'IaC security scan report', links: [] },
    { id: 24, domain: 'cloud', phase: 'beta', check: 'Protect public endpoints with WAF, DDoS mitigation, and DNSSEC/email authentication (SPF, DKIM, DMARC) where relevant.', artefact: 'Edge protection checklist', links: [] },
    { id: 25, domain: 'cloud', phase: 'live', check: 'Verify resilience, tested immutable backups, and clean decommissioning of DNS records, IPs, and storage to avoid dangling takeovers.', artefact: 'Decommissioning checklist', links: [{ href: '/architect/templates/decommission-and-disposal-plan/', text: 'Decommissioning checklist' }] },
    { id: 26, domain: 'logging', phase: 'alpha', check: 'Define security-relevant events to log (auth, privilege changes, data access, admin actions, key use) with synchronized UTC timestamps.', artefact: 'Security logging specification', links: [{ href: '/architect/patterns/logging-to-a-siem/', text: 'Security logging specification' }] },
    { id: 27, domain: 'logging', phase: 'beta', check: 'Ship logs to a central, tamper-evident SIEM with agreed retention, scrubbing sensitive tokens and unnecessary PII before ingestion.', artefact: 'SIEM onboarding confirmation', links: [{ href: '/architect/patterns/logging-to-a-siem/', text: 'SIEM onboarding confirmation' }] },
    { id: 28, domain: 'logging', phase: 'beta', check: 'Write and test high-signal detection rules and incident response playbooks with named on-call ownership.', artefact: 'Detection rules and IR playbook', links: [] },
    { id: 29, domain: 'logging', phase: 'live', check: 'Run a tabletop or game-day incident exercise and confirm SOC escalation paths work end to end.', artefact: 'Tabletop exercise notes', links: [] },
    { id: 30, domain: 'third-parties', phase: 'discovery', check: 'List all SaaS, cloud, API, and sub-processor dependencies and check what data each can access or store.', artefact: 'Third-party dependency register', links: [] },
    { id: 31, domain: 'third-parties', phase: 'alpha', check: 'Review supplier security posture (ISO 27001, SOC 2, Cyber Essentials Plus, recent pen test) and contractual breach-notification clauses.', artefact: 'Supplier assurance summary', links: [{ href: '/architect/templates/supplier-assurance/', text: 'Supplier assurance summary' }] },
    { id: 32, domain: 'third-parties', phase: 'beta', check: 'Scope third-party integrations to least privilege, pin versions/SBOMs, and verify data-return and exit provisions.', artefact: 'Integration and exit review', links: [{ href: '/architect/patterns/safe-third-party-integration/', text: 'Integration and exit review' }] },
    { id: 33, domain: 'governance', phase: 'discovery', check: 'Name the service owner and senior risk owner (SRO) and agree risk appetite, applicable standards (e.g. NCSC CAF, Secure by Design), and sign-off gates.', artefact: 'Governance and risk owner record', links: [{ href: '/architect/templates/risk-owners-and-sign-off/', text: 'Governance and risk owner record' }] },
    { id: 34, domain: 'governance', phase: 'alpha', check: 'Run a collaborative threat model (e.g. STRIDE) with developers and capture threats, mitigations, and residual risks in plain English.', artefact: 'Threat model and initial risk register', links: [{ href: '/architect/templates/threat-model/', text: 'Threat model' }, { href: '/architect/templates/risk-register/', text: 'risk register' }] },
    { id: 35, domain: 'governance', phase: 'alpha', check: 'Record major security trade-offs and exceptions as Architecture Decision Records (ADRs) with expiry dates on any temporary waivers.', artefact: 'Security ADRs and exception log', links: [{ href: '/architect/templates/decision-record/', text: 'Security ADRs and exception log' }] },
    { id: 36, domain: 'governance', phase: 'live', check: 'Secure formal residual-risk acceptance before go-live and review the threat model whenever scope, data, or architecture changes.', artefact: 'Signed residual risk acceptance', links: [{ href: '/architect/templates/risk-owners-and-sign-off/', text: 'Signed residual risk acceptance' }] }
    ]
  };

  root.GA_ARCHITECT_CHECKLIST = DATA;

  var domainSelect = document.getElementById("chk-domain");
  var searchInput = document.getElementById("chk-search");
  var phaseGroup = document.querySelector("[data-chk-phases]");
  var rows = Array.prototype.slice.call(document.querySelectorAll("#chk-table tbody tr"));
  var countEl = document.getElementById("chk-count");
  var progressEl = document.getElementById("chk-progress");
  var emptyEl = document.getElementById("chk-empty");
  var state = { domain: "all", phase: "all", query: "" };

  function haystack(row) {
    return (row.getAttribute("data-search") || row.textContent || "").toLowerCase();
  }

  function applyFilters() {
    var shown = 0;
    var query = state.query.trim().toLowerCase();
    rows.forEach(function (row) {
      var domainOk = state.domain === "all" || row.getAttribute("data-domain") === state.domain;
      var phaseOk = state.phase === "all" || row.getAttribute("data-phase") === state.phase;
      var searchOk = !query || haystack(row).indexOf(query) !== -1;
      var match = domainOk && phaseOk && searchOk;
      row.hidden = !match;
      if (match) shown += 1;
    });
    if (countEl) countEl.textContent = "Showing " + shown + " of " + DATA.checks.length + " checks";
    if (emptyEl) emptyEl.hidden = shown !== 0;
    if (phaseGroup) {
      Array.prototype.forEach.call(phaseGroup.querySelectorAll("button"), function (btn) {
        btn.setAttribute("aria-pressed", btn.getAttribute("data-phase") === state.phase ? "true" : "false");
      });
    }
  }

  function loadDone() {
    try {
      var raw = root.localStorage.getItem(DATA.storageKey);
      return raw ? JSON.parse(raw) : {};
    } catch (err) {
      return {};
    }
  }

  function saveDone(done) {
    try { root.localStorage.setItem(DATA.storageKey, JSON.stringify(done)); } catch (err) {}
  }

  function updateProgress() {
    var boxes = document.querySelectorAll("[data-check-done]");
    var done = 0;
    Array.prototype.forEach.call(boxes, function (box) {
      var row = box.closest("tr");
      if (box.checked) done += 1;
      if (row) row.classList.toggle("is-done", box.checked);
    });
    if (progressEl) progressEl.textContent = done + " of " + DATA.checks.length + " marked done in this browser";
  }

  if (domainSelect) {
    domainSelect.addEventListener("change", function () {
      state.domain = domainSelect.value || "all";
      applyFilters();
    });
  }
  if (searchInput) {
    searchInput.addEventListener("input", function () {
      state.query = searchInput.value || "";
      applyFilters();
    });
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

  var stored = loadDone();
  Array.prototype.forEach.call(document.querySelectorAll("[data-check-done]"), function (box) {
    var id = box.getAttribute("data-check-done");
    box.checked = !!stored[id];
    box.addEventListener("change", function () {
      stored[id] = box.checked;
      if (!box.checked) delete stored[id];
      saveDone(stored);
      updateProgress();
    });
  });

  Array.prototype.forEach.call(document.querySelectorAll("button[data-copy]"), function (btn) {
    btn.addEventListener("click", function () {
      var node = document.getElementById(btn.getAttribute("data-copy"));
      if (!node) return;
      var text = node.textContent;
      var original = btn.getAttribute("data-copy-label") || btn.textContent;
      function done() {
        btn.textContent = "Copied";
        root.setTimeout(function () { btn.textContent = original; }, 1600);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(function () {});
      }
    });
  });

  applyFilters();
  updateProgress();
})(window);
