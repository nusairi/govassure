#!/usr/bin/env python3
"""Local-only stand-in for the static host (binds 127.0.0.1): serves ../site with the staticwebapp.config.json headers,
the mimeTypes, extensionless pages (/report -> report.html, like nginx try_files $uri $uri.html $uri/), the .html ->
clean-URL 301 and the 404 rewrite. Usage: python3 tools/serve.py [port]

Request paths are never turned into filesystem paths or headers: the files under ROOT are listed once at start-up and a
request is only ever a lookup key into that list, so traversal, symlinks out of ROOT and CR/LF injection all end in 404.
Rebuild the site, then restart this server to pick up new or removed files.
The guide is published at /sentinel/ on www.govassured.com, so the files are served under /sentinel/ and /sentinel
redirects to /sentinel/ (301), as the hub's staticwebapp.config.json does. Missing paths get the guide's own 404 page."""
import email.utils, http.server, io, json, os, sys, urllib.parse
ROOT = os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site'))
CFG = json.load(open(os.path.join(ROOT, 'staticwebapp.config.json')))
HIDDEN = {'/sentinel/staticwebapp.config.json'}
PREFIX = '/sentinel/'
FILES = {}       # URL path -> absolute file path, for every regular file that really sits inside ROOT
for d, _, names in os.walk(ROOT):
    for n in names:
        fp = os.path.realpath(os.path.join(d, n))
        if fp.startswith(ROOT + os.sep) and os.path.isfile(fp):
            url = '/sentinel/' + os.path.relpath(fp, ROOT).replace(os.sep, '/')
            if url not in HIDDEN: FILES[url] = fp
# /x.html -> /x, as nginx does (index.html and the 404 page are exempt); targets are built from the file list only
REDIRECTS = {u: u[:-5] for u in FILES if u.endswith('.html') and u not in (PREFIX + 'index.html', PREFIX + 'ga-404.html')}
REDIRECTS['/sentinel'] = PREFIX
REDIRECTS['/'] = PREFIX  # one canonical path, as in the container
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, **CFG.get('mimeTypes', {})}
    def end_headers(s):
        for k, v in CFG['globalHeaders'].items(): s.send_header(k, v)
        super().end_headers()
    def serve(s, fp, status=200):
        body = open(fp, 'rb').read()
        s.send_response(status)
        s.send_header('Content-Type', 'text/html; charset=utf-8' if status != 200 else s.guess_type(fp))
        s.send_header('Content-Length', str(len(body)))
        if status == 200: s.send_header('Last-Modified', email.utils.formatdate(os.path.getmtime(fp), usegmt=True))
        s.end_headers()
        return io.BytesIO(body)
    def not_found(s):
        o = CFG['responseOverrides']['404']
        return s.serve(FILES[PREFIX + o['rewrite'].lstrip('/')], o.get('statusCode', 404))
    def send_head(s):
        path = urllib.parse.unquote(urllib.parse.urlsplit(s.path).path)
        if path in REDIRECTS:
            # the query string is dropped here (nginx keeps it); nothing from the request is echoed into the header
            s.send_response(301); s.send_header('Location', REDIRECTS[path]); s.send_header('Content-Length', '0'); s.end_headers(); return None
        if path.endswith('.html') and path not in FILES: return s.not_found()
        fp = FILES.get(path) or FILES.get(path + '.html') or (FILES.get(PREFIX + 'index.html') if path == PREFIX else None)
        return s.serve(fp) if fp else s.not_found()
    def log_message(s, *a): pass
http.server.ThreadingHTTPServer(('127.0.0.1', int(sys.argv[1]) if len(sys.argv) > 1 else 8131), H).serve_forever()
