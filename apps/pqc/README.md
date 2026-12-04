# Post-Quantum Cryptography Discovery & Assessment — local preview

PREVIEW ONLY. Nothing here is deployed, pushed or attached to any Azure resource.

- Build:  `/usr/bin/python3 src/build.py`  → `site/` (static files; downloads in `site/downloads/`)
- Serve:  `/usr/bin/python3 tools/serve.py 8132`  → http://127.0.0.1:8132/  (same headers/CSP as the static host, extensionless /report)
- Test:   `node tools/test.js`  (Playwright + axe-core; default base http://127.0.0.1:8132; screenshots → `shots/`, output → `tools/test-output.txt`)

Source files: `src/data/*.js` (model data, concatenated to `src/pqc-data.js`), `src/sources.py` (S-codes; NCSC, NIST, Microsoft and CIS only),
`src/pqc*.js`, `src/pqc.css`, `src/index.tpl.html`, `src/build_downloads.py` (XLSX/CSV/DOCX/PS1, crypto inventory CSV, CBOM-style JSON, /report page).
`research.md` records the 4 December 2026 evidence review (not published on the public site).
`deploy/nginx-pqc.conf.draft` is a draft nginx conf for the shared static-sites image. It has not been added to that image.

Official UK years on this site remain 2028 (discovery and initial plan), 1 January 2031 (highest-priority migrations) and 2035 (complete). The site does not invent earlier official deadlines. Start-now work is first-class.

Proposed public host, only after an explicit yes: `pqc.govassured.com`, same shared static-sites container pattern, `SITE=pqc`.
