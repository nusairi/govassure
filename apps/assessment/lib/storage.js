import { ALL_IGPS, DATA_VERSION } from "../data/caf.js";
import { CORRECTIONS } from "../data/corrections.js";

/**
 * Govassure – localStorage persistence helpers
 *
 * Assessment state shape:
 * {
 *   dataVersion: 2,     // the DATA_VERSION the answers were given against; missing before version 2
 *   meta: { organisationName, assessorName, assessmentDate, createdAt, updatedAt },
 *   responses: {
 *     "A1a": { score: "achieved" | "partially_achieved" | "not_achieved" | null, notes: "" },
 *     "B2a": { score: null, notes: "", review: { action, was, answer, hadNotes } },   // see upgradeAssessment
 *     ...
 *   }
 * }
 */

const STORAGE_KEY = "govassure_caf_assessment";

export function loadAssessment() {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const saved = raw ? JSON.parse(raw) : null;
    const current = upgradeAssessment(saved);
    if (current !== saved) saveAssessment(current);
    return current;
  } catch {
    return null;
  }
}

export function saveAssessment(state) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // storage quota exceeded or private browsing
  }
}

export function clearAssessment() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(STORAGE_KEY);
}

export function createEmptyAssessment(meta = {}) {
  return {
    dataVersion: DATA_VERSION,
    meta: {
      organisationName: "",
      assessorName: "",
      assessmentDate: new Date().toISOString().slice(0, 10),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      ...meta,
    },
    responses: {},
  };
}

/** Merge an imported assessment with a fresh empty one to fill gaps */
export function mergeAssessment(imported) {
  const base = createEmptyAssessment(imported.meta || {});
  const { dataVersion, responses } = upgradeAssessment(imported);
  return {
    ...base,
    dataVersion,
    meta: { ...base.meta, ...(imported.meta || {}), updatedAt: new Date().toISOString() },
    responses: responses || {},
  };
}

/**
 * Bring an assessment that was saved or exported before the framework data was corrected up to DATA_VERSION.
 * data/corrections.js says what happens to each outcome. A response that needs another look gets a `review`, which holds
 * the title the tool used to show, the answer given to it and whether it had notes. It goes when the person answers again
 * or keeps the answer.
 * An assessment that is already up to date comes back as it is.
 */
export function upgradeAssessment(state) {
  if (!state || state.dataVersion >= DATA_VERSION) return state;
  const responses = { ...state.responses };
  for (const [id, { action, was }] of Object.entries(CORRECTIONS)) {
    const old = responses[id];
    const hadNotes = Boolean(old?.notes);
    if (!old?.score && !(action === "reanswer" && hadNotes)) continue; // nothing was said about this one
    const review = { action, was, answer: old.score || null, hadNotes };
    responses[id] = { ...old, score: action === "reanswer" ? null : old.score, review };
  }
  return { ...state, dataVersion: DATA_VERSION, responses };
}

/** The outcomes whose answer or notes were given before a correction and have not been looked at since */
export function outcomesToReview(responses) {
  return ALL_IGPS.filter((igp) => responses[igp.id]?.review);
}

/** Count how many outcomes have a non-null score */
export function countResponded(responses) {
  return Object.values(responses).filter((r) => r && r.score).length;
}

/** Compute principle-level stats */
export function principleStats(principle, responses) {
  let achieved = 0,
    partial = 0,
    notAchieved = 0,
    notStarted = 0;

  for (const igp of principle.igps) {
    const r = responses[igp.id];
    if (!r || !r.score) notStarted++;
    else if (r.score === "achieved") achieved++;
    else if (r.score === "partially_achieved") partial++;
    else notAchieved++;
  }

  return {
    total: principle.igps.length,
    achieved,
    partial,
    notAchieved,
    notStarted,
    complete: notStarted === 0,
  };
}
