/* Infrastructure Discovery & Assessment: reference model data.
   refs are source keys (see sources.py); the build numbers them S1..Sn.
   sev = risk if not implemented: C critical, H high, M medium.
   asis.st = state in the illustrative example estate: gap | partial | ok. All "as found" text is a made-up example. */
"use strict";
var ATTRS = ["DISCOVERED","EVIDENCED","OWNED","SUPPORTED","PATCHED","HARDENED","SEGMENTED","MONITORED","RECOVERABLE","DOCUMENTED","REPEATABLE","HANDED OVER"];
var PHASES = ["1 Scope","2 Discover","3 Map dependencies","4 Assess readiness","5 Gaps & risks","6 Remediation plan","7 Report & handover"];
var X = { layers: [] };
