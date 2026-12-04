/* Post-Quantum Cryptography Discovery & Assessment: reference model data.
   refs are source keys (see sources.py); the build numbers them S1..Sn.
   sev = risk if not implemented: C critical, H high, M medium.
   asis.st = state in the illustrative example estate: gap | partial | ok. All "as found" text is a made-up example.
   Primary framing: act now / accelerate. Published official years (UK 2028 / 1 January 2031 / 2035, and CNSA 2.0 / IR 8547 years) are outer limits that predate the 2 December 2026 advisory and are under review. A shorter weeks/months horizon in the app is GOV Assured suggested planning guidance, not an official deadline. Last reviewed 4 December 2026 (updated later the same day). */
"use strict";
var ATTRS = ["DISCOVERED","EVIDENCED","OWNED","PRIORITISED","AGILE","SUPPORTED","CONFIGURED","PROTECTED","TESTED","DOCUMENTED","REPEATABLE","HANDED OVER"];
var PHASES = ["1 Scope","2 Discover now","3 Prioritise","4 Plan now","5 Act now","6 Accelerate priority work","7 Complete remaining"];
var X = { layers: [] };
