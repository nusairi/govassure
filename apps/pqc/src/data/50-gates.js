X.gates = [
 {t:"Inventory started and owned", s:"A cryptographic inventory exists and has an owner", sev:"C",
  p:"Before readiness can be judged, the organisation needs a living inventory of where cryptography is used: services, certificates, keys, devices and suppliers. This is the start of the 2028 discovery milestone, not a document to begin in 2027.",
  c:["A named owner for the cryptographic inventory","In-scope services, certificates, keys, devices and suppliers listed, even if some rows are still incomplete","A place the inventory is kept and updated"],
  th:[["No named owner for the inventory","BLOCK"],["Internet-facing TLS services missing from the inventory","BLOCK"],["Devices, mail or VPN left entirely off the list","WARN"]],
  r:"Plans and scores that are not based on an inventory overstate how ready the estate is.", refs:["timelines","agility","cisctrl"]},
 {t:"Discovery and initial plan", s:"The 2028 NCSC milestone is on a real path", sev:"H",
  p:"By 2028 the NCSC expects organisations to have defined migration goals, carried out a full discovery exercise and built an initial migration plan, including supplier dependencies and any long-lived roots of trust. That is a latest date, not a start date.",
  c:["Discovery scope agreed and in progress","An initial plan that names highest-priority work, suppliers and investment","Roots of trust and long-lived devices included"],
  th:[["No plan and no funded discovery work","BLOCK"],["Plan with no supplier or device section","WARN"]],
  r:"A missing plan in 2028 leaves the 2031 priority work without a sequence or a budget.", refs:["timelines","nextsteps"]},
 {t:"Start-now TLS path", s:"TLS 1.3 and recommended key exchange on internet-facing services", sev:"C",
  p:"The NCSC says recommended post-quantum TLS profiles can be used now, and that only TLS 1.3 will receive PQC features. For many organisations, protecting data in transit is high-priority work under the 2031 frame. This gate asks whether that start-now path is actually under way.",
  c:["SSL, TLS 1.0 and 1.1 disabled","TLS 1.3 offered on internet-facing services, with an owned exception list","NCSC-recommended hybrid (or acceptable ML-KEM) groups enabled where the product supports them, and tested"],
  th:[["Internet-facing service still offering TLS 1.0 or 1.1","BLOCK"],["No plan to enable recommended key-exchange groups on products that already support them","BLOCK"],["Origin or mail hops not yet considered","WARN"]],
  r:"Leaving classical key exchange on exposed services extends the harvest-now, decrypt-later window even where products already offer a better option.", refs:["tlsdata","tlsblog","urgent","fips203","researchstmt"]},
 {t:"High-priority work for 2031", s:"Long-lived data and critical systems are named and scheduled", sev:"C",
  p:"The NCSC has kept 1 January 2031 as the date by which highest-priority migration activities should be complete, and restated that date in December 2026. This gate asks whether those systems and data sets have been identified and have a real schedule, not whether every system in the estate is already migrated.",
  c:["Long-lived and high-value information sets identified","Critical systems and hard-to-change devices listed","A schedule that completes the highest-priority crypto changes by 1 January 2031"],
  th:[["No prioritised list of systems or data","BLOCK"],["Schedule that starts after 2031 for already-known priority systems","BLOCK"],["Backups and archives omitted","WARN"]],
  r:"Without a named priority set, the 2031 date is a slogan and the longest-lived data stays on classical protection.", refs:["timelines","urgent","ir8547","cisdata"]},
 {t:"Agility and suppliers", s:"You can change algorithms, and suppliers have been asked", sev:"H",
  p:"Cryptographic agility, and a clear view of supplier plans, are part of a safe migration. The NCSC made agility a public theme on 3 December 2026, and also asked organisations to understand their cloud provider's PQC plans.",
  c:["Agility considered in procurement and in the plan","In-scope suppliers and cloud platforms asked, with answers on file","Known products that cannot be updated are recorded"],
  th:[["No supplier questions asked","BLOCK"],["New contracts still silent on algorithm change","WARN"]],
  r:"A supplier or a frozen library can make an official year impossible, however well the internal plan is written.", refs:["agility","urgent","timelines"]},
 {t:"Roots of trust and signing", s:"Firmware, signing keys and hardware anchors have a path", sev:"C",
  p:"Firmware signatures, software-update trust and hardware roots of trust are difficult to change later. They belong in discovery, in procurement, and in the early part of the plan.",
  c:["Signing keys and firmware verifiers inventoried","New purchases require an update path where reasonably available","Devices that cannot change algorithm have an isolation, tunnelling or replacement plan"],
  th:[["New long-lived devices still bought with no update path and no exception","BLOCK"],["No firmware or root-of-trust inventory","BLOCK"]],
  r:"Missing this gate usually means a hardware programme later, on a timetable you do not control.", refs:["sp208","timelines","agility","ir8547"]},
 {t:"Path to 2035 completion", s:"The later work is visible, not just the first wave", sev:"M",
  p:"The NCSC's published completion date for all systems, services and products is 2035, with a small tail of rarely used technologies that may take longer. After the first wave, the plan should be refined so the remaining work is visible. Official UK years have not been brought forward as of 4 December 2026; if NIST later publishes a tighter deprecation schedule, this gate should be reviewed.",
  c:["A refined plan for work after the 2031 priority wave","Known exceptions and difficult technologies listed","A way to update the plan if official deprecation dates change"],
  th:[["No view of work after 2031","WARN"],["Difficult technologies not listed at all","WARN"]],
  r:"A programme that only plans the first wave tends to stop after it, leaving residual classical cryptography in the rest of the estate.", refs:["timelines","niststmt","ir8547"]}
];

X.cadence = [
 ["Now", "Start discovery, ask suppliers, turn on TLS 1.3 and recommended key exchange where products already allow it, and stop buying devices with no update path."],
 ["This quarter", "Name an owner, produce the first inventory and a first cut of the 2031 priority list, including long-lived data and roots of trust."],
 ["Through 2028", "Finish discovery and the initial migration plan, including supplier dependencies and investment, in line with the NCSC milestone."],
 ["Through 1 January 2031", "Complete the highest-priority migrations and refine the plan for everything else."],
 ["Through 2035", "Complete remaining migrations. Review the plan if official deprecation dates change."]
];

X.phases = [
 {t:"Scope",s:"What is in, who owns it",sev:"M",p:"Agree what is in the first discovery cut: internet-facing services, private PKI, signing, keys, devices, cloud and important suppliers. Name an owner.",c:["Scope statement","Named inventory owner","Handling rules for the evidence"],r:"An unclear scope produces an inventory that looks complete and is not.",refs:["timelines","caf"]},
 {t:"Discover",s:"Where cryptography actually lives",sev:"H",p:"Build the cryptographic inventory: protocols, algorithms, certificates, keys, libraries, devices and suppliers. Use read-only discovery commands and supplier questions. This is the heart of the 2028 milestone, started now.",c:["Inventory of services, certificates, keys, devices and suppliers","Evidence dated and stored","Gaps in coverage listed honestly"],r:"You cannot migrate what you have not found.",refs:["timelines","agility","cisctrl"]},
 {t:"Prioritise",s:"Longevity, exposure and difficulty",sev:"H",p:"Order the work by the confidentiality life of the data, exposure to collection, difficulty of change (especially firmware and roots of trust) and official high-priority dates. This is a conservative Mosca-style view, not a prediction of Q-day.",c:["Priority list for 1 January 2031","Start-now list for work products already support","A holding list for later waves"],r:"Treating every system as equal leaves the longest-lived data until last.",refs:["ir8547","timelines","cisdata"]},
 {t:"Plan",s:"Initial migration plan",sev:"H",p:"Write the initial plan: goals, sequence, suppliers, investment, procurement changes and how agility will be improved. The NCSC wants this in place by 2028.",c:["Initial plan with owners and dates","Supplier dependencies","Procurement and agility actions"],r:"Without a plan, start-now fixes do not add up to a migration.",refs:["timelines","nextsteps","agility"]},
 {t:"Start now",s:"TLS, inventory, procurement",sev:"C",p:"Do the work that official guidance already says can happen now: recommended TLS profiles, disabling old protocol versions, supplier questions, and procurement for roots of trust.",c:["TLS 1.3 and recommended key exchange where supported","Supplier questions issued","Procurement wording updated"],r:"Waiting for 2028 to do work that products already support extends the collection window for no reason.",refs:["tlsdata","urgent","agility"]},
 {t:"Priority migrations",s:"The 2031 wave",sev:"C",p:"Carry out the highest-priority migrations so that, by 1 January 2031, the most critical assets and long-lived confidentiality paths are protected, and the plan for the rest is refined.",c:["Priority systems migrated or have a time-bound exception","Plan refined for the remaining estate"],r:"Missing the 2031 priority date, after official bodies restated it in December 2026, leaves the highest-value data on classical protection.",refs:["timelines","urgent"]},
 {t:"Complete & hand over",s:"Towards 2035, then run as usual",sev:"M",p:"Complete remaining migrations by 2035, hand a living inventory and plan to the teams who will operate it, and keep the ability to change algorithms again if official deprecation dates are tightened.",c:["Remaining systems on the plan","Handover of inventory, plan and residual risk","A way to revisit dates if guidance changes"],r:"A one-off project that is not handed over decays, and cannot absorb a later change in official dates.",refs:["timelines","niststmt","caf"]}
];
