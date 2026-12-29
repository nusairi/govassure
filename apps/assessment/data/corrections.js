/**
 * What version 2 of data/caf.js corrected, for assessments saved or exported before it (they covered 38 outcomes).
 *
 *   "reanswer"  The tool asked a different question under this code. The old answer is taken out, the notes stay.
 *   "recheck"   The tool asked the same question without a "Partially achieved" option. The answer and the notes stay,
 *               and the tool asks for the answer to be checked.
 *
 * was:     the title the tool showed.
 * closest: the outcome that is now nearest to the old question, where that is a different one.
 *
 * Not listed, because the question stayed the same and the answers stand: B2.b (wrong name), and A2.b, B2.c, B3.b and B3.c
 * (descriptions brought closer to NCSC's). C1.d, C1.e and C1.f were missing, so they start empty.
 */
export const CORRECTIONS = {
  B2a: { action: "reanswer", was: "User Access Control", closest: "B2.d" },
  B2d: { action: "reanswer", was: "Identity Verification", closest: "B2.a" },
  B3a: { action: "recheck", was: "Understanding Data" },
  B3d: { action: "recheck", was: "Mobile Data" },
  B3e: { action: "recheck", was: "Media Sanitisation" },
  C1a: { action: "reanswer", was: "Monitoring Coverage" },
  C1b: { action: "reanswer", was: "Identifying Security Events", closest: "C1.d" },
  C1c: { action: "recheck", was: "Security Incident Alerting" },
};
