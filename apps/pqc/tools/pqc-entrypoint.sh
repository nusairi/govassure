#!/bin/sh
# Write the site config with a validated news upstream host and the container DNS resolver, then start nginx.
set -eu
host="${PQC_NEWS_UPSTREAM:-www.govassured.com}"
case "$host" in
  ""|*[!A-Za-z0-9.-]*|.*|*..*|*.) host="www.govassured.com" ;;
esac
resolver=$(awk '/^nameserver/ { print $2; exit }' /etc/resolv.conf)
case "$resolver" in
  *:*) resolver="[$resolver]" ;;
  ""|*[!0-9A-Fa-f:.]*) resolver="127.0.0.11" ;;
esac
sed -e "s/__PQC_NEWS_UPSTREAM__/${host}/g" -e "s/__PQC_NEWS_RESOLVER__/${resolver}/g" /etc/nginx/site/pqc.conf > /tmp/pqc-site.conf
exec nginx -g "daemon off;"
