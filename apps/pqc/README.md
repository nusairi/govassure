# Post-Quantum Cryptography Discovery & Assessment

The live site is https://pqc.govassured.com/. Published files at this level are the bytes the static host serves. Source lives in `src/`; regenerate with the build below, then copy `site/*` here except `staticwebapp.config.json`.

- Build:  `/usr/bin/python3 src/build.py`  → `site/` (static files; downloads in `site/downloads/`)
- Serve:  `/usr/bin/python3 tools/serve.py 8132`  → http://127.0.0.1:8132/  (same headers/CSP as the static host, extensionless /report)
- Test:   `node tools/test.js`  (Playwright + axe-core; default base http://127.0.0.1:8132; screenshots → `shots/`, output → `tools/test-output.txt`)

Source files: `src/data/*.js` (model data, concatenated to `src/pqc-data.js`), `src/sources.py` (S-codes; NCSC, NIST, Microsoft and CIS only),
`src/pqc*.js`, `src/pqc.css`, `src/index.tpl.html`, `src/build_downloads.py` (XLSX/CSV/DOCX/PS1, crypto inventory CSV, CBOM-style JSON, /report page).
`research.md` records the 4 December 2026 evidence review (not published on the public site).
`deploy/nginx-pqc.conf.draft` is a draft nginx conf for the shared static-sites image. The generated host config is `tools/nginx/pqc.conf`.

The primary framing is act now / accelerate. UK NCSC years (2028, 1 January 2031, 2035) are shown as outer limits that the NCSC has reaffirmed; the site does not invent earlier official deadlines. NIST’s promised tighter deprecation timeline had not been published when the guidance was last reviewed on 30 December 2026. A weeks/months community planning horizon is clearly labelled as GOV Assured suggested guidance, not an official deadline.

Tabs, in order: **Intro** (default landing: Why, What, When, first actions, quick-start links to the toolkit and lifecycle, three self-hosted animated SVGs with a reduced-motion final state, and a Latest PQC news sidebar), **Crypto estate**, **Latest guidance** (last reviewed 30 December 2026), **Migration lifecycle** (nine stages plus the existing process diagram; `#process` still opens this tab), **Risks and dependencies**, **Current vs target**, and **Toolkit**. The diagrams live in `src/intro-*.svg` and are inlined at build time. News items are in `src/pqc-news.json` (last reviewed 30 December 2026). The page also asks same-origin `/api/pqc-news` for newer unreviewed headlines; if that request fails, the curated list stays as published. Official items are listed newest first, then vendor items newest first, including when the feed is unavailable. French and German headlines stay as published and carry a language label. Canadian Centre for Cyber Security items are headline and link only. The container proxies that path to `PQC_NEWS_UPSTREAM` (default `www.govassured.com`). Australia's feed is not used. The toolkit self-assessment counts only ratings recorded in the browser; unrecorded items stay marked as the illustrative example.

Public host: `pqc.govassured.com`, same shared static-sites container pattern, `SITE=pqc`.
