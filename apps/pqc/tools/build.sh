#!/bin/bash
# Build pqc.govassured.com: copy the published site files to <out> (the folder nginx serves as /sites/pqc).
# The committed files at apps/pqc are the live bytes. To regenerate them from src/, run
#   python3 src/build.py   (writes site/ and tools/nginx/pqc.conf; then copy site/* here, except staticwebapp.config.json)
# The container image is built with tools/Dockerfile; the headers and routes are in tools/nginx/.
set -euo pipefail
SRC=${1:?src}; OUT=${2:?out}
rm -rf "$OUT"; mkdir -p "$OUT"
while IFS= read -r -d "" f; do
  rel=${f#"$SRC"/}
  case "$rel" in
    tools/*|src/*|site/*|shots/*|README.md|research.md|deploy/*|.gitignore|.dockerignore|staticwebapp.config.json) continue ;;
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
for d in ["findings-register.xlsx","findings-register.csv","assessment-report-template.docx","pqc-discovery-readonly.ps1","crypto-inventory.csv","crypto-bill-of-materials.template.json"]:
    assert (root/"downloads"/d).is_file(), d
print("downloads OK")
END_PY
