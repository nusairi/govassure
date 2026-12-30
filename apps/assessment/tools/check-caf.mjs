// Checks data/caf.js against NCSC's CAF v4.0, how older saved assessments are upgraded, and that the Word export is safe.
//   node tools/check-caf.mjs      (no dependencies; tools/build.sh runs it before the build)
import { ALL_IGPS, ALL_PRINCIPLES, CAF, DATA_VERSION, TOTAL_IGPS, getScoreOptions } from "../data/caf.js";
import { CORRECTIONS } from "../data/corrections.js";
import { countResponded, createEmptyAssessment, mergeAssessment, outcomesToReview, upgradeAssessment } from "../lib/storage.js";
import { wordHtml } from "../lib/wordExport.js";

// Code, levels (2 = Not achieved and Achieved, 3 = Partially achieved as well) and title of every contributing outcome,
// read from NCSC's 14 principle pages on 29 December 2026 (CAF v4.0, reviewed by NCSC on 30 October 2026).
// Change this list only from https://www.ncsc.gov.uk/collection/cyber-assessment-framework, never to match data/caf.js.
const NCSC = `
A1.a 2 Board Direction
A1.b 2 Roles and Responsibilities
A1.c 2 Decision-making
A2.a 3 Risk Management Process
A2.b 3 Understanding Threat
A2.c 2 Assurance
A3.a 2 Asset Management
A4.a 3 Supply Chain
A4.b 3 Secure Software Development and Support
B1.a 3 Policy, Process and Procedure Development
B1.b 3 Policy, Process and Procedure Implementation
B2.a 3 Identity Verification, Authentication and Authorisation
B2.b 3 Device Management
B2.c 3 Privileged User Management
B2.d 3 Identity and Access Management (IdAM)
B3.a 3 Understanding Data
B3.b 3 Data in Transit
B3.c 3 Stored Data
B3.d 3 Mobile Data
B3.e 3 Media/Equipment Sanitisation
B4.a 3 Secure by Design
B4.b 3 Secure Configuration
B4.c 3 Secure Management
B4.d 3 Vulnerability Management
B5.a 3 Resilience Preparation
B5.b 3 Design for Resilience
B5.c 3 Backups
B6.a 3 Cyber Security Culture
B6.b 3 Cyber Security Training
C1.a 3 Sources and Tools for Logging and Monitoring
C1.b 3 Securing Logs
C1.c 3 Generating Alerts
C1.d 3 Triage of Security Alerts
C1.e 3 Personnel Skills for Monitoring Tools and Detection
C1.f 3 Understanding User's and System's Behaviour, and Threat Intelligence (within Security Monitoring)
C2.a 3 Threat Hunting
D1.a 3 Response Plan
D1.b 2 Response and Recovery Capability
D1.c 2 Testing and Exercising
D2.a 2 Post Incident Analysis
D2.b 2 Using Incidents to Drive Improvements
`.trim().split("\n").map((line) => { const [code, levels, ...title] = line.split(" "); return { code, levels: Number(levels), title: title.join(" ") }; });

let failed = 0;
const check = (name, ok, detail = "") => { if (!ok) failed++; console.log(`${ok ? "OK " : "BAD"} ${name}${!ok && detail ? `: ${detail}` : ""}`); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ── The framework ──
const byCode = Object.fromEntries(ALL_IGPS.map((o) => [o.code, o]));
const wrong = NCSC.filter((n) => { const o = byCode[n.code]; return !o || o.title !== n.title || getScoreOptions(o).length !== n.levels; });
check("4 objectives, 14 principles, 41 outcomes", CAF.length === 4 && ALL_PRINCIPLES.length === 14 && TOTAL_IGPS === 41 && NCSC.length === 41, `${CAF.length}, ${ALL_PRINCIPLES.length}, ${TOTAL_IGPS}`);
check("every outcome has NCSC's title and levels", wrong.length === 0, wrong.map((n) => n.code).join(", "));
check("there are no other outcomes, and they are in NCSC's order", same(ALL_IGPS.map((o) => o.code), NCSC.map((n) => n.code)));
check("every id is its code without the dot, under its own principle", ALL_IGPS.every((o) => o.id === o.code.replace(".", "") && o.code.startsWith(o.principleId + ".")));
check("every outcome has a description", ALL_IGPS.every((o) => o.description.length > 40));
check("every principle links to its own NCSC page", ALL_PRINCIPLES.every((p) => p.url?.startsWith("https://www.ncsc.gov.uk/collection/cyber-assessment-framework/caf-objective-" + p.objectiveId.toLowerCase()) && p.url.includes(`/principle-${p.id.toLowerCase()}-`)) && new Set(ALL_PRINCIPLES.map((p) => p.url)).size === 14);

// ── Assessments saved before version 2: 38 outcomes, no dataVersion ──
const added = ["C1d", "C1e", "C1f"];
const before = { meta: { organisationName: "Example", assessmentDate: "2026-11-02" }, responses: {} };
for (const o of ALL_IGPS) if (!added.includes(o.id)) before.responses[o.id] = { score: "achieved", notes: `notes for ${o.code}` };
const untouched = JSON.stringify(before);
const after = upgradeAssessment(before);
const reanswer = ["B2a", "B2d", "C1a", "C1b"], recheck = ["B3a", "B3d", "B3e", "C1c"];
check("the old tool had 38 outcomes and all were answered", countResponded(before.responses) === 38);
check("answers to a wrong question are taken out, and what was answered is kept beside them", reanswer.every((id) => after.responses[id].score === null && same(after.responses[id].review, { action: "reanswer", was: CORRECTIONS[id].was, answer: "achieved", hadNotes: true })));
check("answers that lacked a level stay, with a request to check them", recheck.every((id) => after.responses[id].score === "achieved" && after.responses[id].review.action === "recheck" && after.responses[id].review.answer === "achieved"));
check("those eight are all that is listed for another look", same(outcomesToReview(after.responses).map((o) => o.id).sort(), [...reanswer, ...recheck].sort()) && same(Object.keys(CORRECTIONS).sort(), [...reanswer, ...recheck].sort()));
check("every note is still there", Object.keys(before.responses).every((id) => after.responses[id].notes === before.responses[id].notes));
check("every other answer is unchanged", Object.keys(before.responses).filter((id) => !CORRECTIONS[id]).every((id) => same(after.responses[id], before.responses[id])));
check("the three added outcomes start empty, so 34 of 41 are answered", added.every((id) => !after.responses[id]) && countResponded(after.responses) === 34);
check("the saved copy is not changed in place", JSON.stringify(before) === untouched);
check("an upgraded assessment is left alone the next time", after.dataVersion === DATA_VERSION && upgradeAssessment(after) === after);
const noteOnly = upgradeAssessment({ meta: {}, responses: { B2a: { notes: "x" }, B3a: { notes: "x" }, C1b: { score: null, notes: "" } } });
check("a note without an answer is flagged only where the question was wrong", same(outcomesToReview(noteOnly.responses).map((o) => o.id), ["B2a"]) && noteOnly.responses.B2a.review.answer === null && noteOnly.responses.B3a.notes === "x");
check("nothing saved stays nothing, and an empty old one upgrades cleanly", upgradeAssessment(null) === null && same(upgradeAssessment({ meta: {} }).responses, {}));
const imported = mergeAssessment(JSON.parse(untouched));
check("an imported file is upgraded in the same way", imported.dataVersion === DATA_VERSION && same(imported.responses, after.responses) && imported.meta.organisationName === "Example");
check("an imported file that is up to date keeps its answers", same(mergeAssessment(JSON.parse(JSON.stringify(after))).responses, after.responses));
check("a new assessment starts at the current version", createEmptyAssessment().dataVersion === DATA_VERSION);

// ── The Word export ──
const typed = `<img src=x onerror=alert(1)> & "Sons"`, safe = "&lt;img src=x onerror=alert(1)&gt; &amp; &quot;Sons&quot;";
const word = wordHtml({ meta: { organisationName: typed, assessorName: typed, assessmentDate: typed }, responses: { A1a: { score: "achieved", notes: typed } } });
check("Word export: names, date and notes go in as text, not as markup", word.split(safe).length === 5 && !word.includes("<img"));
const blank = wordHtml({ meta: { organisationName: "", assessorName: "" }, responses: {} });
check("Word export: 41 outcomes, and a dash where nothing was typed", (blank.match(/font-weight:bold;">[A-D]\d\.[a-f]<\/td>/g) || []).length === 41 && blank.includes("Organisation</td><td>—</td>") && !blank.includes("Assessor</td>"));

console.log(failed ? `${failed} CHECK(S) FAILED` : "ALL-CAF-CHECKS-PASSED");
process.exit(failed ? 1 : 0);
