#!/usr/bin/env python3
"""Local stand-in for the static host: serves ../site with the staticwebapp.config.json headers, the mimeTypes,
extensionless pages (/report -> report.html, like nginx try_files $uri.html) and the 404 rewrite. Usage: python3 tools/serve.py [port]"""
import http.server, io, json, os, sys, urllib.parse
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site')
CFG = json.load(open(os.path.join(ROOT, 'staticwebapp.config.json')))
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, **CFG.get('mimeTypes', {})}
    def __init__(s, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def end_headers(s):
        for k, v in CFG['globalHeaders'].items(): s.send_header(k, v)
        super().end_headers()
    def send_head(s):
        u = urllib.parse.urlparse(s.path); path = u.path
        if path.endswith('.html') and path not in ('/index.html', '/ga-404.html'):
            s.send_response(301); s.send_header('Location', path[:-5] + (('?' + u.query) if u.query else '')); s.send_header('Content-Length', '0'); s.end_headers(); return None
        fp = os.path.join(ROOT, path.lstrip('/'))
        if path.endswith('/'): fp = os.path.join(fp, 'index.html')
        if not os.path.isfile(fp) and os.path.isfile(fp + '.html'): s.path = path + '.html' + (('?' + u.query) if u.query else ''); fp += '.html'
        if path == '/staticwebapp.config.json' or not os.path.isfile(fp):
            o = CFG['responseOverrides']['404']; body = open(os.path.join(ROOT, o['rewrite'].lstrip('/')), 'rb').read()
            s.send_response(o.get('statusCode', 404)); s.send_header('Content-Type', 'text/html; charset=utf-8'); s.send_header('Content-Length', str(len(body))); s.end_headers()
            return io.BytesIO(body)
        return super().send_head()
    def log_message(s, *a): pass
http.server.ThreadingHTTPServer(('127.0.0.1', int(sys.argv[1]) if len(sys.argv) > 1 else 8131), H).serve_forever()
