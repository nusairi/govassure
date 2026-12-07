# Post-Quantum Cryptography Discovery & Assessment

The live site at https://pqc.govassured.com/ currently serves the merged `main` tree (PR #51). This branch is a **local-only** improvement (Intro, Why/What/When, Migration lifecycle) and has not been pushed or deployed.

- Build:  `/usr/bin/python3 src/build.py`  → `site/` (static files; downloads in `site/downloads/`)
- Serve:  `/usr/bin/python3 tools/serve.py 8132`  → http://127.0.0.1:8132/  (same headers/CSP as the static host, extensionless /report)
- Test:   `node tools/test.js`  (Playwright + axe-core; default base http://127.0.0.1:8132; screenshots → `shots/`, output → `tools/test-output.txt`)

Source files: `src/data/*.js` (model data, concatenated to `src/pqc-data.js`), `src/sources.py` (S-codes; NCSC, NIST, Microsoft and CIS only),
`src/pqc*.js`, `src/pqc.css`, `src/index.tpl.html`, `src/build_downloads.py` (XLSX/CSV/DOCX/PS1, crypto inventory CSV, CBOM-style JSON, /report page).
`research.md` records the 4 December 2026 evidence review (not published on the public site).
`deploy/nginx-pqc.conf.draft` is a draft nginx conf for the shared static-sites image. It has not been added to that image.

The primary framing is act now / accelerate. Published official years (2028, 1 January 2031, 2035) are shown as outer limits that predate the 2 December 2026 advisory and are under review; the site does not invent earlier official deadlines. A weeks/months community planning horizon is clearly labelled as GOV Assured suggested guidance, not an official deadline.


Tabs in this branch, in order: **Intro** (default landing: Why, What, When, first actions, three self-hosted animated SVGs with a reduced-motion final state, and a Latest PQC news sidebar), **Crypto estate**, **Latest guidance** (last reviewed 7 December 2026), **Migration lifecycle** (nine stages plus the existing process diagram; `#process` still opens this tab), **Risks and dependencies**, **Current vs target**, and **Toolkit**. The diagrams live in `src/intro-*.svg` and are inlined at build time. News items are in `src/pqc-news.json`.

Proposed public host, only after an explicit yes: `pqc.govassured.com`, same shared static-sites container pattern, `SITE=pqc`.
