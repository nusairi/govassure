# GOV Assured CAF v4.0 Self-Assessment

A free tool for working through the [NCSC Cyber Assessment Framework (CAF) v4.0](https://www.ncsc.gov.uk/collection/caf). It covers the 4 objectives, 14 principles and 41 contributing outcomes: for each outcome you pick Not achieved, Partially achieved (where the CAF has that level) or Achieved, and the results page summarises the scores by objective and principle. The tool does not repeat NCSC's indicators of good practice (IGPs, the statements that say what each level means); every principle page links to the NCSC page that has them. Answers are saved in the browser (`localStorage`) and can be exported as JSON (and imported again) or as a Word document; nothing is sent to a server. It is a Next.js app (Pages Router) exported as static files and served on [assessment.govassured.com](https://assessment.govassured.com) by an nginx container on Azure Container Apps.

The tool is part of [GOV Assured](https://www.govassured.com). The company repository is [github.com/nusairi/govassure](https://github.com/nusairi/govassure). The company page is on [LinkedIn](https://www.linkedin.com/company/102617034/).

This is a self-assessment only. It is not an official NCSC assessment, and GOV Assured is not affiliated with, endorsed by, or produced by NCSC, Cabinet Office, or any UK government department.

## Files

- `pages/`: `_document.js` (`<html lang="en-GB">`, the GOV.UK Frontend stylesheet link and the GOV Assured brand bar), `_app.js`, `index.js` (start, continue or import an assessment), `assessment/index.js` (the objectives and principles), `assessment/[principleId].js` (one page per principle, `/assessment/a1/` to `/assessment/d2/`, generated at build time), `results.js` (the summary and the JSON and Word exports).
- `components/Layout.js`: page title, header (with the GOV Assured LinkedIn link), phase banner and footer. `components/CorrectionNotice.js`: the notice for people whose saved answers need another look after a correction.
- `data/caf.js`: the CAF v4.0 objectives, principles and contributing outcomes, and `DATA_VERSION`. `data/corrections.js`: what version 2 corrected and what that does to older answers.
- `lib/storage.js` (browser-only state, upgrading older assessments, merging an imported file, progress counts), `lib/wordExport.js` (the Word export).
- `styles/globals.css`: the app styles.
- `public/`: `govuk-frontend.min.css` and `assets/fonts/` (unchanged copies of GOV.UK Frontend 5.4.1), the crown `favicon.svg`, `favicon.ico` and `apple-touch-icon.png`, `ga-logo.png` and the shared GOV Assured `ga-theme.css`, `ga-app.css` and `ga-sources.js`.
- `next.config.mjs`: static export (`output: 'export'`, trailing slashes, unoptimised images); `NEXT_BUILD_ID` pins the build ID.
- `package.json`, `package-lock.json`: Next.js 16.2.7 (Turbopack), React 18.
- `tools/postbuild.mjs`: edits to the exported HTML after `next build`: the brand bar styles from `tools/ga-brand.css` inlined as `<style id="ga-brand">`, and links to the ga-* files at the end of `<head>` with `?v=` set to the first 10 hex digits of each file's SHA-256.
- `tools/check-caf.mjs`: compares `data/caf.js` with the codes, titles and levels on NCSC's pages, and checks how older assessments are upgraded and that what people type goes into the Word export as text. No dependencies.
- `tools/build.sh`: runs `tools/check-caf.mjs`, copies the source to a clean build folder, runs `npm ci`, `next build` and `tools/postbuild.mjs`, copies `out/` to the output folder and checks that the brand bar is on every page.
- `tools/nginx/default.conf.template`: the nginx server block (gzip, cache policy by path, `root /sites/${SITE}`).
- `tools/nginx/assessment.conf`: this site's headers (HSTS, nosniff, X-Frame-Options, Referrer-Policy; no CSP, as on the live site), `/healthz`, clean URLs and the 404 page.
- `tools/Dockerfile`: a Node build stage, then the image (nginx-unprivileged on Alpine, port 8080, `SITE=assessment`).
- `tools/test.sh`: response checks run by the Dockerfile's `test` stage.

## Develop

```bash
npm ci
npm run dev        # http://localhost:3000
```

## Build

From this directory (needs Node.js 24 and npm):

```bash
tools/build.sh . /tmp/assessment-build                          # the site files nginx serves
docker build -f tools/Dockerfile -t govassured-assessment .     # the image
docker build -f tools/Dockerfile --target test .                # the image plus the response checks
docker run --rm -p 8080:8080 govassured-assessment              # then open http://localhost:8080/
```

### Comparing with the live files

Next.js picks a random build ID for each build. The files on assessment.govassured.com use the build ID `ARpQSJIIQF3h35iT9oHsg`. The chunk names do not depend on the build folder (builds in different folders give the same files), so only the build ID needs pinning:

```bash
docker build -f tools/Dockerfile --build-arg NEXT_BUILD_ID=ARpQSJIIQF3h35iT9oHsg -t govassured-assessment .
```

This comparison was made before the framework data was corrected (version 2, see below), with the source as it was at commit `f9d1aa9`. Until the corrected version is deployed, the live files are the older ones.

On the live site the "GOV Assured" wording was changed in the built files after the build, so the live chunk names are those of the earlier wording. Built from this source with that build ID, the output has the same 72 files; after renaming the chunks, the pages, data files, styles and app chunks are byte-identical to the live ones, and the five Turbopack runtime chunks differ only in minified variable names. The home page's assessment date field is pre-filled with the build date (it is replaced by the visitor's date in the browser).

## Changing the framework content

Edit `data/caf.js`. Each objective has principles, and each principle has the `url` of its NCSC page and its contributing outcomes (the `igps` array) with an `id`, a `code` (such as `A1.a`), a `title`, a `description` and `hasPa` (whether the CAF defines a "Partially achieved" level). A new principle id gets its own page at the next build.

Then update the list in `tools/check-caf.mjs` from NCSC's pages, not from `data/caf.js`, and run it:

```bash
node tools/check-caf.mjs
```

If an outcome now asks a different question or has different levels, raise `DATA_VERSION` and say in `data/corrections.js` what happens to answers already given. People's assessments live in their own browsers and in the files they exported, so the tool upgrades them when they are opened or imported.

### Version 2: corrected to match CAF v4.0

Before version 2 the tool said it covered the full CAF v4.0 but had 38 of its 41 contributing outcomes.

| Outcome | What was wrong | Older answers |
| --- | --- | --- |
| C1.d, C1.e, C1.f | Missing | Start empty |
| B2.a, B2.d, C1.a, C1.b | Wrong name, and a different question from the CAF's | Taken out, to be answered again; notes kept |
| C1.c | Wrong name, and no "Partially achieved" | Kept, to be checked |
| B3.a, B3.d, B3.e | No "Partially achieved" (B3.e also had an incomplete name) | Kept, to be checked |
| B2.b | Wrong name | Kept |
| A2.b, B2.c, B3.b, B3.c | Description left something out or added something | Kept |

The descriptions of B2.a to B2.d, B3.b to B3.e, C1.a to C1.f and the last sentence of A2.b are in our own words. NCSC's pages have the exact text. CAF text is Crown copyright, used under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).

## Deploy

The image is pushed to the container registry and deployed to Azure Container Apps. The nginx image's entrypoint renders the template with `SITE=assessment` when the container starts.
