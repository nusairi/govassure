# pqc.govassured.com: nginx serving the static site. Build from apps/pqc:
#   docker build -f tools/Dockerfile -t govassured-pqc .
# Same base, template and site config as the shared static-sites image, with only this site in it.
FROM nginxinc/nginx-unprivileged:alpine AS final
USER root
RUN apk upgrade --no-cache && rm -f /etc/nginx/conf.d/default.conf
ENV SITE=pqc
COPY tools/nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY tools/nginx/pqc.conf /etc/nginx/site/pqc.conf
COPY app.css apple-touch-icon.png favicon.ico favicon.svg ga-404.css ga-404.html ga-app.css ga-brand.css ga-logo.png \
     ga-theme.css icon-192.png icon-512.png index.html intro-hndl.gif intro-hndl.png intro-journey.gif intro-journey.png \
     intro-lock.gif intro-lock.png pqc-bpmn.js pqc-data.js pqc-dep.js pqc-life.js pqc-src.js pqc.css pqc.js \
     report.css report.html report.js robots.txt site.webmanifest sitemap.xml /sites/pqc/
COPY downloads /sites/pqc/downloads
RUN chown -R nginx:nginx /etc/nginx/conf.d
USER 101
RUN SITE=pqc envsubst '${SITE}' < /etc/nginx/templates/default.conf.template > /etc/nginx/conf.d/default.conf && nginx -t -q && rm -f /etc/nginx/conf.d/default.conf /tmp/nginx.pid
EXPOSE 8080

# Optional: docker build -f tools/Dockerfile --target test . runs the response checks.
FROM final AS test
USER root
RUN apk add --no-cache curl
COPY tools/test.sh /test.sh
USER 101
RUN sh /test.sh
