#!/bin/bash
# Build sentinel.govassured.com (proposed): copy the published site files to <out> (the folder nginx serves as /sites/sentinel).
# The committed files at apps/sentinel are the published bytes. To regenerate them from src/, run
#   python3 src/build.py   (writes site/ and tools/nginx/sentinel.conf; then copy site/* here, except staticwebapp.config.json)
# The container image is built with tools/Dockerfile; the headers and routes are in tools/nginx/.
set -euo pipefail
SRC=${1:?src}; OUT=${2:?out}
rm -rf "$OUT"; mkdir -p "$OUT"
while IFS= read -r -d "" f; do
  rel=${f#"$SRC"/}
  case "$rel" in
    tools/*|src/*|site/*|shots/*|README.md|.gitignore|.dockerignore|staticwebapp.config.json) continue ;;
    *) ;;
  esac
  mkdir -p "$OUT/$(dirname "$rel")"
  cp -a "$f" "$OUT/$rel"
done < <(find "$SRC" -type f -print0)
python3 - "$OUT" << 'END_PY'
import sys,pathlib
root=pathlib.Path(sys.argv[1])
pages=sorted(root.glob("*.html"))
assert pages, "no html"
for f in pages:
    t=f.read_text()
    assert 'class="ga-brandbar"' in t, f"{f.name}: brand bar missing"
    assert t.count('This is not a government website') == 1, f"{f.name}: disclaimer must appear once"
    print(f.name, "brand bar + disclaimer OK")
for d in ["connector-register.xlsx","connector-register.csv","data-flow-and-runbook-template.docx","sentinel-ingestion-queries.kql"]:
    assert (root/"downloads"/d).is_file(), d
print("downloads OK")
END_PY
