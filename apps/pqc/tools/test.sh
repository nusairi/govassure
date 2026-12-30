#!/bin/sh
# Response checks for the pqc image: status, cache policy, gzip, security headers, 404 page,
# clean-URL redirect, downloads, indexing (no X-Robots-Tag) and the strict CSP. Same checks as the shared image.
fail=0
chk(){ # site path expect_cc_regex expect_gzip(yes/no/any) expect_status
  h=$(curl -s -D - -o /dev/null -H 'Accept-Encoding: gzip' "http://127.0.0.1:8080$2")
  st=$(echo "$h" | head -1 | awk '{print $2}')
  cc=$(echo "$h" | grep -i '^cache-control:' | tr -d '\r' | cut -d' ' -f2- | paste -sd';' -)
  ce=$(echo "$h" | grep -i '^content-encoding:' | tr -d '\r' | awk '{print $2}')
  et=$(echo "$h" | grep -ic '^etag:')
  csp=$(echo "$h" | grep -ic '^content-security-policy:')
  ok=OK
  echo "$cc" | grep -Eq "^$3\$" || ok=BAD
  [ "$4" = yes ] && [ "$ce" != gzip ] && ok=BAD
  [ "$4" = no ] && [ -n "$ce" ] && ok=BAD
  [ "$st" != "$5" ] && ok=BAD
  [ $ok = BAD ] && fail=1
  echo "$ok $1 $2 st=$st cc=[$cc] ce=[$ce] etag=$et csp=$csp"
}
s=pqc
# Start through the image entrypoint. A missing startup config must fail here:
# the build deletes default.conf, so nothing listens on 8080 unless startup writes it again.
rm -f /etc/nginx/conf.d/default.conf /tmp/pqc-site.conf
/docker-entrypoint.sh nginx -g 'daemon off;' &
npid=$!
i=0
while [ $i -lt 20 ]; do
  curl -sf -o /dev/null http://127.0.0.1:8080/healthz && break
  i=$((i+1)); sleep 0.2
done
if [ ! -s /etc/nginx/conf.d/default.conf ] || ! grep -q 'listen 8080' /etc/nginx/conf.d/default.conf || [ ! -s /tmp/pqc-site.conf ]; then
  echo "BAD pqc startup config missing"
  fail=1
fi
if ! curl -sf -o /dev/null http://127.0.0.1:8080/healthz; then
  echo "BAD pqc did not listen on 8080"
  fail=1
fi
chk $s / "no-cache" yes 200
chk $s /ga-logo.png "public, max-age=3600, stale-while-revalidate=86400" no 200
chk $s "/ga-theme.css?v=d0331a7aa7" "public, max-age=31536000, immutable" yes 200
chk $s /healthz "no-cache" no 200
chk $s /nope-xyz "no-cache" any 404
chk $s /favicon.svg "public, max-age=3600, stale-while-revalidate=86400" any 200
chk $s /ga-404.html "no-cache" any 404
chk $s /staticwebapp.config.json "no-cache" any 404
chk $s /report "no-cache" yes 200
chk $s /report.html "no-cache" any 301
chk $s /pqc.js "public, max-age=3600, stale-while-revalidate=86400" yes 200
chk $s /pqc-data.js "public, max-age=3600, stale-while-revalidate=86400" yes 200
chk $s /downloads/findings-register.xlsx "no-cache" any 200
chk $s /downloads/assessment-report-template.docx "no-cache" any 200
chk $s /downloads/findings-register.csv "no-cache" any 200
chk $s /downloads/pqc-discovery-readonly.ps1 "no-cache" any 200
chk $s /downloads/crypto-inventory.csv "no-cache" any 200
mt=$(curl -s -D - -o /dev/null http://127.0.0.1:8080/site.webmanifest | tr -d '\r' | awk 'BEGIN{IGNORECASE=1} /^content-type:/{print tolower($0)}')
ct=$(curl -s -D - -o /dev/null http://127.0.0.1:8080/downloads/crypto-inventory.csv | tr -d '\r' | awk 'BEGIN{IGNORECASE=1} /^content-type:/{print tolower($0)}')
if echo "$mt" | grep -q 'application/manifest+json' && echo "$ct" | grep -q 'text/csv'; then echo "OK pqc mime webmanifest+csv"; else echo "BAD pqc mime webmanifest=[$mt] csv=[$ct]"; fail=1; fi
chk $s /downloads/crypto-bill-of-materials.template.json "no-cache" any 200
chk $s /robots.txt "no-cache" any 200
chk $s /sitemap.xml "no-cache" any 200
ih=$(curl -s -D - -o /dev/null http://127.0.0.1:8080/ | tr -d '\r')
rl=$(curl -s -o /dev/null -w '%{redirect_url}' 'http://127.0.0.1:8080/report.html?x=1')
if echo "$ih" | grep -qi "^content-security-policy: default-src 'none'; script-src 'self'; style-src 'self';" && ! echo "$ih" | grep -qi 'unsafe-inline' && ! echo "$ih" | grep -qi '^x-robots-tag' && echo "$rl" | grep -q '/report?x=1$'; then
  echo "OK pqc CSP+indexable+redirect"
else
  echo "BAD pqc CSP/robots/redirect [$rl]"
  echo "$ih"
  fail=1
fi
kill "$npid" 2>/dev/null || true
sleep 0.5
rm -f /etc/nginx/conf.d/default.conf /tmp/pqc-site.conf
[ $fail = 0 ] && echo ALL-TESTS-PASSED || { echo TESTS-FAILED; exit 1; }
