/* Sentinel Data Ingestion Engineering: reference model data.
   refs are source keys (see sources.py); the build numbers them S1..Sn.
   sev = risk if not implemented: C critical, H high, M medium.
   asis.st = state in the illustrative example environment: gap | partial | ok. All "as found" text is a made-up example.
   gate = index into X.gates. ps = ids from the query and command library (PS, read-only). */
"use strict";
var ATTRS = ["APPROVED","OWNED","CONNECTED","COLLECTED","FILTERED","NORMALISED","VALIDATED","TIMELY","MONITORED","RETAINED","COST-CONTROLLED","DOCUMENTED"];
var PHASES = ["1 Plan & approve","2 Prepare the path","3 Deploy collection","4 DCRs & transforms","5 Validate data","6 Monitor & stabilise","7 Optimise & document"];
var X = { layers: [] };
