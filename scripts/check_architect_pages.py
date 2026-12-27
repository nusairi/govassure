#!/usr/bin/env python3
"""Check the generated Security Architect Corner pages are complete and wired up.

For every template in build_architect_templates.TEMPLATES, every pattern page and
the document trail, check that the page exists, is in the sitemap, has a slashless
rewrite in staticwebapp.config.json and is scanned by check_links.py; that every
template key has a form definition in architect-templates.js; that each lifecycle
phase on /architect/ has its "Documents for this phase" box; and that every
template linked from the document trail exists. Exits 1 on any problem.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from build_architect_templates import TEMPLATES  # noqa: E402
from build_architect_doc_trail import DOCS, PHASES  # noqa: E402

problems = []
sitemap = (ROOT / "sitemap.xml").read_text(encoding="utf-8")
routes = {r["route"]: r for r in json.loads((ROOT / "staticwebapp.config.json").read_text(encoding="utf-8"))["routes"]}
served = (ROOT / "scripts" / "check_links.py").read_text(encoding="utf-8")
js = (ROOT / "architect-templates.js").read_text(encoding="utf-8")
arch = (ROOT / "architect" / "index.html").read_text(encoding="utf-8")

pages = ["architect/templates", "architect/patterns", "architect/document-trail", "architect/beginners"]
pages += [f"architect/beginners/{d.name}" for d in sorted((ROOT / "architect" / "beginners").iterdir()) if d.is_dir()]
pages += [f"architect/templates/{t[1]}" for t in TEMPLATES]
pages += [f"architect/patterns/{d.name}" for d in sorted((ROOT / "architect" / "patterns").iterdir()) if d.is_dir()]
pages += ["architect/cryptography", "architect/cryptography/aws-analytics-example", "architect/checklist", "architect/artex", "architect/glossary"]
for p in pages:
    if not (ROOT / p / "index.html").is_file():
        problems.append(f"missing page {p}/index.html")
    if f"https://www.govassured.com/{p}/</loc>" not in sitemap:
        problems.append(f"sitemap is missing /{p}/")
    r = routes.get("/" + p)
    if not r or r.get("rewrite") != f"/{p}/index.html":
        problems.append(f"staticwebapp.config.json has no slashless rewrite for /{p}")
    if f'"{p}/index.html"' not in served:
        problems.append(f"check_links.py does not scan {p}/index.html")

for key, slug, title, *_ in TEMPLATES:
    if not re.search(r"(?m)^\s*(?:T\.)?" + re.escape(key) + r"\s*[:=]\s*\{", js):
        problems.append(f"architect-templates.js has no form for {key}")
    if f'data-template="{key}"' not in (ROOT / "architect" / "templates" / slug / "index.html").read_text(encoding="utf-8"):
        problems.append(f"{slug} page is not wired to data-template {key}")
    if f'href="/architect/templates/{slug}/"' not in arch:
        problems.append(f"/architect/ does not link {slug}")

for key, *_ in PHASES:
    if f"<!-- doc-trail:{key} -->" not in arch or f'id="docs-{key}"' not in arch:
        problems.append(f"/architect/ phase {key} has no Documents for this phase box")

if 'href="/architect/beginners/"' not in arch or "Where are you starting from?" not in arch:
    problems.append("/architect/ has no starting-point chooser or beginner path link")
if "I'm new to security architecture" not in arch or "I'm a developer moving into security" not in arch or "I'm on a live project right now" not in arch:
    problems.append("/architect/ chooser is missing one of the three starting points")
if 'href="/architect/glossary/"' not in arch:
    problems.append("/architect/ has no Words explained link")
OVERLAP = "Document trail = which document, when. Checklist = what to check, by area. Templates = the fill-in forms."
for rel in ("architect/index.html", "architect/document-trail/index.html", "architect/checklist/index.html", "architect/templates/index.html"):
    if OVERLAP not in (ROOT / rel).read_text(encoding="utf-8"):
        problems.append(f"{rel} is missing the document trail / checklist / templates overlap guide")
trail = (ROOT / "architect" / "document-trail" / "index.html").read_text(encoding="utf-8")
if 'href="/architect/checklist/"' not in trail:
    problems.append("document trail does not link the project checklist")
if 'href="/architect/document-trail/"' not in (ROOT / "architect" / "checklist" / "index.html").read_text(encoding="utf-8"):
    problems.append("project checklist does not link the document trail")
beta = (ROOT / "architect" / "templates" / "ready-for-beta" / "index.html").read_text(encoding="utf-8")
if "public or live beta" not in beta or "public or live beta" not in trail:
    problems.append("ready-for-beta wording is not aligned on the template and document trail")
for rel in (
    "architect/checklist/index.html",
    "architect/artex/index.html",
    "architect/cryptography/index.html",
    "architect/cryptography/aws-analytics-example/index.html",
    "architect/document-trail/index.html",
    "architect/patterns/index.html",
    "architect/templates/index.html",
    "architect/beginners/index.html",
):
    if 'href="/architect/glossary/"' not in (ROOT / rel).read_text(encoding="utf-8"):
        problems.append(f"{rel} does not link Words explained")
for rel in (
    "architect/checklist/index.html",
    "architect/artex/index.html",
    "architect/cryptography/index.html",
    "architect/cryptography/aws-analytics-example/index.html",
):
    if "In plain English" not in (ROOT / rel).read_text(encoding="utf-8"):
        problems.append(f"{rel} has no In plain English summary")
step7 = (ROOT / "architect" / "beginners" / "7-first-exercise" / "index.html").read_text(encoding="utf-8")
if "What next?" not in step7 or 'href="/architect/checklist/"' not in step7:
    problems.append("beginner step 7 has no What next path")

if 'href="/architect/cryptography/"' not in arch:
    problems.append("/architect/ has no cryptography guide link")

if 'href="/architect/checklist/"' not in arch:
    problems.append("/architect/ has no project checklist link")

if 'href="/architect/artex/"' not in arch:
    problems.append("/architect/ has no ARTEX guide link")

apps = (ROOT / "data" / "apps.json").read_text(encoding="utf-8")
if '"/architect/checklist/"' not in apps:
    problems.append("data/apps.json has no Security Architect Project Checklist card")
if '"/architect/artex/"' not in apps:
    problems.append("data/apps.json has no ARTEX guide card")

secrets = (ROOT / "architect" / "patterns" / "secrets-and-key-management" / "index.html").read_text(encoding="utf-8")
if 'href="/architect/cryptography/"' not in secrets:
    problems.append("secrets-and-key-management does not link the cryptography guide")

crypto = (ROOT / "architect" / "cryptography" / "index.html").read_text(encoding="utf-8")
if 'href="/architect/cryptography/aws-analytics-example/"' not in crypto:
    problems.append("cryptography guide does not link the AWS analytics worked example")

slugs = {t[1] for t in TEMPLATES}
for name, href, kind, _cells in DOCS:
    if kind == "template" and href.split("/")[3] not in slugs:
        problems.append(f"document trail links a missing template: {name} {href}")

# Every /architect link on the beginner path must resolve to a built page or a
# slashless rewrite in staticwebapp.config.json.
def architect_target_exists(href):
    path = href.split("#", 1)[0].split("?", 1)[0]
    if path == "/architect":
        path = "/architect/"
    if not path.startswith("/architect"):
        return True
    rel = path.lstrip("/")
    if (ROOT / rel).is_file():
        return True
    if path.endswith("/"):
        if (ROOT / rel / "index.html").is_file():
            return True
    elif (ROOT / rel / "index.html").is_file() or (ROOT / (rel + ".html")).is_file():
        return True
    route = routes.get(path) or routes.get(path.rstrip("/"))
    if route and route.get("rewrite") and (ROOT / route["rewrite"].lstrip("/")).is_file():
        return True
    return False

beg_pages = [ROOT / "architect" / "beginners" / "index.html"]
beg_pages += sorted((ROOT / "architect" / "beginners").glob("*/index.html"))
for page in beg_pages:
    for href in re.findall(r'href="([^"]+)"', page.read_text(encoding="utf-8")):
        if not href.startswith("/architect"):
            continue
        if not architect_target_exists(href):
            problems.append(f"{page.relative_to(ROOT)} links to missing {href}")

if problems:
    print("\n".join("FAIL " + p for p in problems))
    sys.exit(1)
print(f"Architect pages check passed ({len(pages)} pages, {len(TEMPLATES)} templates, {len(DOCS)} trail documents).")
