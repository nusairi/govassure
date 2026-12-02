#!/usr/bin/env python3
"""Local-only stand-in for the static host (binds 127.0.0.1): serves ../site with the staticwebapp.config.json headers,
the mimeTypes, extensionless pages (/report -> report.html, like nginx try_files $uri.html), the .html -> clean-URL 301
and the 404 rewrite. Usage: python3 tools/serve.py [port]"""
import http.server, io, json, os, re, sys, urllib.parse
ROOT = os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site'))
CFG = json.load(open(os.path.join(ROOT, 'staticwebapp.config.json')))
CTRL = re.compile(r'[\x00-\x1f\x7f]')
def inside_root(p):
    """Resolve p (symlinks and ..) and return it only if it stays inside ROOT, else None."""
    rp = os.path.realpath(p)
    return rp if rp == ROOT or rp.startswith(ROOT + os.sep) else None
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, **CFG.get('mimeTypes', {})}
    def __init__(s, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def end_headers(s):
        for k, v in CFG['globalHeaders'].items(): s.send_header(k, v)
        super().end_headers()
    def not_found(s):
        o = CFG['responseOverrides']['404']; body = open(os.path.join(ROOT, o['rewrite'].lstrip('/')), 'rb').read()
        s.send_response(o.get('statusCode', 404)); s.send_header('Content-Type', 'text/html; charset=utf-8'); s.send_header('Content-Length', str(len(body))); s.end_headers()
        return io.BytesIO(body)
    def send_head(s):
        u = urllib.parse.urlsplit(s.path)
        path = urllib.parse.unquote(u.path); query = u.query
        # CR/LF or any other control character (raw or percent-encoded) is never a valid page: 404, and never echoed into a header
        if CTRL.search(path) or CTRL.search(urllib.parse.unquote(query)): return s.not_found()
        if path.endswith('.html') and path not in ('/index.html', '/ga-404.html'):
            loc = urllib.parse.quote(path[:-5], safe='/-._~') + (('?' + urllib.parse.quote(urllib.parse.unquote(query), safe='=&-._~')) if query else '')
            s.send_response(301); s.send_header('Location', loc); s.send_header('Content-Length', '0'); s.end_headers(); return None
        fp = inside_root(os.path.join(ROOT, path.lstrip('/')))
        if fp is None: return s.not_found()
        if path.endswith('/'): fp = inside_root(os.path.join(fp, 'index.html'))
        if fp and not os.path.isfile(fp):
            alt = inside_root(fp + '.html')
            if alt and os.path.isfile(alt): s.path = urllib.parse.quote(path + '.html') + (('?' + query) if query else ''); fp = alt
        if fp is None or path == '/staticwebapp.config.json' or not os.path.isfile(fp): return s.not_found()
        return super().send_head()
    def log_message(s, *a): pass
http.server.ThreadingHTTPServer(('127.0.0.1', int(sys.argv[1]) if len(sys.argv) > 1 else 8131), H).serve_forever()
