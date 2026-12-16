#!/bin/sh
# Response checks for the sentinel image: status, cache policy, gzip, security headers, 404 page,
# clean-URL redirect, downloads, indexing (no X-Robots-Tag) and the strict CSP. Same checks as the shared image.
# The guide is served at /sentinel/ (as on www.govassured.com/sentinel/); / and /sentinel redirect there (301).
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
s=sentinel
SITE=sentinel envsubst '${SITE}' < /etc/nginx/templates/default.conf.template > /etc/nginx/conf.d/default.conf
nginx; sleep 0.5
chk $s /sentinel/ "no-cache" yes 200
chk $s / "no-cache" any 301
chk $s /sentinel "no-cache" any 301
chk $s /sentinel/ga-logo.png "public, max-age=3600, stale-while-revalidate=86400" no 200
chk $s "/sentinel/ga-theme.css?v=d0331a7aa7" "public, max-age=31536000, immutable" yes 200
chk $s /healthz "no-cache" no 200
chk $s /sentinel/nope-xyz "no-cache" any 404
chk $s /nope-xyz "no-cache" any 404
chk $s /sen.js "no-cache" any 404
chk $s /sentinel/favicon.svg "public, max-age=3600, stale-while-revalidate=86400" any 200; chk $s /sentinel/ga-404.html "no-cache" any 404; chk $s /sentinel/staticwebapp.config.json "no-cache" any 404; chk $s /sentinel/report.html "no-cache" any 301; chk $s /sentinel/sen.js "public, max-age=3600, stale-while-revalidate=86400" yes 200; chk $s /sentinel/sen-data.js "public, max-age=3600, stale-while-revalidate=86400" yes 200
      chk $s /sentinel/downloads/connector-register.xlsx "no-cache" any 200; chk $s /sentinel/downloads/data-flow-and-runbook-template.docx "no-cache" any 200; chk $s /sentinel/downloads/connector-register.csv "no-cache" any 200; chk $s /sentinel/downloads/sentinel-ingestion-queries.kql "no-cache" any 200; chk $s /sentinel/robots.txt "no-cache" any 200; chk $s /sentinel/sitemap.xml "no-cache" any 200
      ih=$(curl -s -D - -o /dev/null http://127.0.0.1:8080/sentinel/ | tr -d '\r'); rl=$(curl -s -o /dev/null -w '%{redirect_url}' 'http://127.0.0.1:8080/sentinel/report.html?x=1'); if echo "$ih" | grep -qi "^content-security-policy: default-src 'none'; script-src 'self'; style-src 'self';" && ! echo "$ih" | grep -qi 'unsafe-inline' && ! echo "$ih" | grep -qi '^x-robots-tag' && echo "$rl" | grep -q '/sentinel/report?x=1$'; then echo "OK sentinel CSP+indexable+redirect"; else echo "BAD sentinel CSP/robots/redirect [$rl]"; echo "$ih"; fail=1; fi
nginx -s stop; sleep 0.5
rm -f /etc/nginx/conf.d/default.conf
[ $fail = 0 ] && echo ALL-TESTS-PASSED || { echo TESTS-FAILED; exit 1; }
