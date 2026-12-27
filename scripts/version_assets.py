#!/usr/bin/env python3
"""Cache-bust local CSS/JS in a built hub.

Rewrite href/src="/file.css|js" (with or without an existing ?v=) to
"/file.css?v=<sha256[:10] of file content>". Idempotent. Run from build.sh
against the deploy folder so browsers never keep a stale architect-artex.css
or architect-artex.js after a release.

Usage: python3 scripts/version_assets.py <site_root>
"""
import hashlib
import pathlib
import re
import sys

root = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else pathlib.Path(__file__).resolve().parent.parent)
REF = re.compile(r'((?:href|src)=")(/[^"?#]+\.(?:css|js))(?:\?v=[0-9A-Za-z._-]*)?(")')
cache, missing, changed = {}, [], 0


def digest(path):
    if path not in cache:
        target = root / path.lstrip("/")
        cache[path] = hashlib.sha256(target.read_bytes()).hexdigest()[:10] if target.is_file() else None
    return cache[path]


for html in sorted(root.rglob("*.html")):
    if any(part in ("api", "diag", "node_modules", ".git") for part in html.relative_to(root).parts):
        continue
    src = html.read_text(encoding="utf-8")

    def sub(match):
        version = digest(match.group(2))
        if version is None:
            missing.append(f"{html.relative_to(root)}: {match.group(2)}")
            return match.group(0)
        return f"{match.group(1)}{match.group(2)}?v={version}{match.group(3)}"

    out = REF.sub(sub, src)
    if out != src:
        html.write_text(out, encoding="utf-8")
        changed += 1

for path, version in sorted(cache.items()):
    if version:
        print(f"{path}?v={version}")
print(f"{changed} HTML file(s) updated")
if missing:
    print("MISSING:", *missing, sep="\n  ")
    sys.exit(1)
