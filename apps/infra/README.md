# GOV Assured Infrastructure Discovery & Assessment

A vendor-neutral reference model for discovering and assessing an infrastructure estate, with Microsoft examples. It covers six layers: identity (AD DS, Entra ID, Group Policy, hybrid sync), servers, networking, virtualisation, Microsoft 365, and monitoring and security (Sentinel, Azure Monitor, Log Analytics, Defender). It is a static site that runs entirely in the browser. It is served on [infra.govassured.com](https://infra.govassured.com) by an nginx container on Azure Container Apps.

The page is part of [GOV Assured](https://www.govassured.com). The company repository is [github.com/nusairi/govassure](https://github.com/nusairi/govassure). The company page is on [LinkedIn](https://www.linkedin.com/company/102617034/).

## What is in it

- **Estate map**: the six layers, 32 assessment items and seven readiness gates (R1 to R7, including "Ready for Sentinel?"). Each item gives what to check, the evidence to collect, common gaps, remediation, the risk if it is not in place, read-only discovery commands and references. Colour by layer, by risk if not implemented, or by assessed state.
- **Assessment process**: a BPMN-style process from scope to handover, with the readiness gateways and the loop back through remediation and retest.
- **Dependency model**: what depends on what (DNS, replication and time under AD DS; AD DS under Group Policy, patching, sync and audit policy; Azure Arc and the network path under the Sentinel connectors), with as-is and to-be scores.
- **Current vs target**: an illustrative as-found estate against the target state, layer by layer.
- **Assessment toolkit**: a findings register (XLSX and CSV), an assessment report template (DOCX and a printable page at `/report`) and read-only PowerShell discovery commands (also as `downloads/infra-discovery-readonly.ps1`, which only defines functions when loaded).

Example findings, scores and gate thresholds are illustrative. References are numbered S1 to S112 and listed at the foot of the page (NCSC, Microsoft Learn, CIS).

## Files

- `index.html`, `report.html`, `infra*.js`, `infra.css`, `report.*`, `app.css`, `downloads/`: the application and the downloads (the published bytes).
- `ga-theme.css`, `ga-app.css`, `ga-brand.css`, `ga-logo.png`, `ga-404.html`, `ga-404.css`, icons: the shared GOV Assured brand bar, theme and 404 page.
- `src/`: the templates, model data (`src/data/*.js`), sources (`src/sources.py`) and the build (`src/build.py`, `src/build_downloads.py`).
- `tools/nginx/infra.conf`: this site's headers (strict CSP with no inline script or style, HSTS, X-Frame-Options, Referrer-Policy, Permissions-Policy, COOP, CORP, nosniff), `/healthz`, a 404 for `/staticwebapp.config.json`, clean-URL 301s and the 404 page. `tools/nginx/default.conf.template`: the nginx server block (gzip, cache policy, `root /sites/${SITE}`).
- `tools/Dockerfile`, `tools/test.sh`: the container image (`SITE=infra`) and its response checks.
- `tools/serve.py`, `tools/test.js`, `tools/axe.js`, `tools/export.js`: a local server with the same headers, and the browser tests (every item, gate and dependency box, tabs by keyboard, axe-core, CSP, console errors, allowed links, downloads, indexing).

## Build and test

From this directory:

```bash
python3 src/build.py                 # regenerates site/ and tools/nginx/infra.conf (needs node, openpyxl, python-docx)
cp -a site/. . && rm -f staticwebapp.config.json && rm -rf site
python3 tools/serve.py 8131 &         # serves the published files from site/ -- run before removing site/
node tools/test.js http://127.0.0.1:8131
tools/build.sh . /tmp/infra-build    # the files nginx serves
docker build -f tools/Dockerfile --target test .
```

## Deploy

The site is added to the shared `static-sites` image as `/sites/infra` with `conf/infra.conf`, and runs on its own container app with `SITE=infra`.
