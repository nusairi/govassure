/* Post-Quantum Cryptography Discovery & Assessment: reference model data.
   refs are source keys (see sources.py); the build numbers them S1..Sn.
   sev = risk if not implemented: C critical, H high, M medium.
   asis.st = state in the illustrative example estate: gap | partial | ok. All "as found" text is a made-up example.
   Official UK planning years remain 2028 (discovery and initial plan), 1 January 2031 (highest-priority migrations) and 2035 (complete). Start-now work is still expected. Last reviewed 4 December 2026. */
"use strict";
var ATTRS = ["DISCOVERED","EVIDENCED","OWNED","PRIORITISED","AGILE","SUPPORTED","CONFIGURED","PROTECTED","TESTED","DOCUMENTED","REPEATABLE","HANDED OVER"];
var PHASES = ["1 Scope","2 Discover","3 Prioritise","4 Plan","5 Start now","6 Priority migrations","7 Complete & hand over"];
var X = { layers: [] };
