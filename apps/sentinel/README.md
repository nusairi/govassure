# GOV Assured Sentinel Data Ingestion Engineering

A reference model for the work of a Microsoft Sentinel data ingestion engineer: implementing, configuring and stabilising the pipelines that bring security logs and telemetry from Azure, Microsoft 365, on-premises servers, network devices and third-party tools into Microsoft Sentinel. It follows the layout of the DevSecOps operating model and the infrastructure discovery model, and is a static site that runs entirely in the browser. It is published at www.govassured.com/sentinel/.

The page is part of [GOV Assured](https://www.govassured.com), a community project. The repository is [github.com/nusairi/govassure](https://github.com/nusairi/govassure). The company page is on [LinkedIn](https://www.linkedin.com/company/102617034/).

## What is in it

- **Ingestion model**: the data flow from source to detection (six clickable stages), six layers of the engineer's work (sources, collection, DCRs and transformation, workspace and storage, health and validation, optimise and document) with 37 items, seven onboarding phases, an operating cadence and six ingestion gates (G1 to G6, including "Ready for ingestion?" and "Ingestion healthy?"). Each item gives what to configure and check, the evidence it works, common failure modes, how to fix and stabilise it, the risk if it is not in place, read-only queries and commands, and references. Colour by layer, by risk if not implemented, or by current state.
- **BPMN onboarding process**: from a source request to a monitored, documented source, with lanes for the security engineering lead, the ingestion engineer, infrastructure, network and source owners, security operations and the Design Authority, and four traceable scenarios.
- **Dependency model**: what the pipeline depends on (firewall and proxy rules and DNS under the network path and Azure Arc; those under agent coverage and forwarders; a rule-to-table map under table plans, health priorities and validation), with as-is and to-be scores and risk and control indicators.
- **Troubleshooting**: a symptom-led playbook for no data from a server, missing network device logs, stale connectors, late data, missing events or fields, duplicates, volume spikes, connectivity and proxy problems, and forwarder bottlenecks, each with checks in order, causes, fixes, the teams to involve and queries.
- **Current vs target**: an illustrative as-found environment against the target state, layer by layer.
- **Engineer toolkit**: a connector and source register (XLSX and CSV), a data flow and runbook template (DOCX), the KQL health and validation queries as a `.kql` file, and the full read-only query and command library (KQL, Azure CLI, Az PowerShell, Windows, azcmagent and Linux forwarder commands).

Example findings, scores and gate thresholds are illustrative. Microsoft product facts were checked against Microsoft Learn in December 2026. References are numbered S1 to Sn and listed at the foot of the page (Microsoft Learn, NCSC, CIS).

## Files

- `index.html`, `sen*.js`, `sen.css`, `app.css`, `downloads/`: the application and the downloads (the published bytes).
- `ga-theme.css`, `ga-app.css`, `ga-brand.css`, `ga-logo.png`, `ga-404.html`, `ga-404.css`, icons: the shared GOV Assured brand bar, theme and 404 page.
- `src/`: the template, model data (`src/data/*.js`), the query library and troubleshooting playbook, sources (`src/sources.py`) and the build (`src/build.py`, `src/build_downloads.py`). The build checks every source key, every query reference, the dependency tree and that every query and command is read-only.
- `tools/nginx/sentinel.conf`: this site's headers (strict CSP with no inline script or style, HSTS, X-Frame-Options, Referrer-Policy, Permissions-Policy, COOP, CORP, nosniff), `/healthz`, clean-URL 301s, the 404 page, and routing under `/sentinel/`: the published files are copied to `/sites/sentinel/sentinel/`, so `/sentinel/...` maps to them, and `/` and `/sentinel` redirect (301) to `/sentinel/`. `tools/nginx/default.conf.template`: the nginx server block.
- `tools/Dockerfile`, `tools/test.sh`: the container image (`SITE=sentinel`) and its response checks.
- `tools/serve.py`, `tools/test.js`, `tools/axe.js`, `tools/export.js`: a local server with the same headers, and the browser tests (every item, stage, phase and gate, BPMN nodes and scenarios, dependency boxes, troubleshooting entries, tabs by keyboard, axe-core at 1280 and 390, horizontal overflow on every view, CSP, console errors, allowed links, downloads).

## Build and test

From this directory:

```bash
python3 src/build.py                 # regenerates site/ and tools/nginx/sentinel.conf (needs node, openpyxl, python-docx)
cp -a site/. . && rm -f staticwebapp.config.json
python3 tools/serve.py 8141 &         # serves the published files from site/
node tools/test.js http://127.0.0.1:8141/sentinel
tools/build.sh . /tmp/sentinel-build # the files nginx serves
docker build -f tools/Dockerfile --target test .
```

## Deploy

Published at www.govassured.com/sentinel/ on the www hub Static Web App (swa-govassured-hub). The hub build (`scripts/build.sh <out>` at the repository root) copies the published files listed in that script to `<out>/app/sentinel/`. The hub `staticwebapp.config.json` redirects `/sentinel` to `/sentinel/`, serves `/sentinel/` from `index.html`, and gives `/sentinel/*` this app's strict headers and download MIME types. Missing paths under `/sentinel/` get the hub's 404 page, because Static Web Apps has one site-wide 404 page. Asset paths are root-absolute under `/sentinel/`, so the guide is not meant to be served from a domain root.
