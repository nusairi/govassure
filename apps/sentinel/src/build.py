#!/usr/bin/env python3
"""Build the Sentinel Data Ingestion Engineering app into ../site (static, no server code).
Run: python3 src/build.py   (from apps/sentinel). Needs node, openpyxl and python-docx."""
import base64, glob, hashlib, html, json, os, re, shutil, subprocess, sys
from urllib.parse import urlparse
SRC = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(SRC, '..'); OUT = os.path.join(ROOT, 'site')
KMS = SRC  # brand assets live in src/ (same GOV Assured theme as the other apps)
shutil.rmtree(OUT, ignore_errors=True); os.makedirs(os.path.join(OUT, 'downloads'))
# 1. model data: concatenate the data files, then read everything back through node
with open(os.path.join(SRC, 'sen-data.js'), 'w') as f:
    for p in sorted(glob.glob(os.path.join(SRC, 'data', '*.js'))): f.write(open(p).read().rstrip() + '\n')
D = json.loads(subprocess.check_output(['node', os.path.join(ROOT, 'tools', 'export.js')]))
sys.path.insert(0, SRC); from sources import SOURCES
keys = [k for k, t, u in SOURCES]; assert len(keys) == len(set(keys)), 'duplicate source key'
NUM = {k: i + 1 for i, k in enumerate(keys)}
for k, t, u in SOURCES: assert u.startswith('https://') and urlparse(u).hostname, k
used = set()
def use(refs, where):
    for r in refs:
        assert r in NUM, f'unknown source key {r!r} in {where}'; used.add(r)
items = [(L, it) for L in D['X']['layers'] for it in L['items']]
PSID = {p['id'] for p in D['PS']}; assert len(PSID) == len(D['PS']), 'duplicate command id'
ids = [it['id'] for L, it in items]; assert len(ids) == len(set(ids)), 'duplicate item id'
for L, it in items:
    use(it['refs'], it['id']); assert it['refs'], it['id']
    assert it['ps'], 'item with no query or command: ' + it['id']
    for c in it['ps']: assert c in PSID, f'unknown command {c} in {it["id"]}'
    assert it['asis']['st'] in ('gap', 'partial', 'ok') and it['tobe'] and all(it[k] for k in ('chk', 'ev', 'gap', 'fix', 'r'))
    if 'gate' in it: assert 0 <= it['gate'] < len(D['X']['gates']), it['id']
for g in D['X']['gates'] + D['X']['phases'] + D['X']['flow']: use(g['refs'], g['t']); assert g['c'] and g['r'], g['t']
for t in D['TSB']:
    use(t['refs'], 'troubleshooting ' + t['id'])
    for c in t['ps']: assert c in PSID, f'unknown command {c} in troubleshooting {t["id"]}'
    assert all(t[k] for k in ('signs', 'steps', 'causes', 'fix', 'who', 'ps', 'refs')), t['id']
for k, n in D['DEP'].items():
    use(n.get('refs', []), 'dep ' + k)
    for c in n.get('ch', []): assert c in D['DEP'] and D['DEP'][c]['c'] == n['c'] + 1, f'dep edge {k}->{c}'
    if not n.get('ch'): assert 'p' in n and 'p2' in n, 'dep leaf without a score ' + k
# read-only guard for the query and command library
PSVERBS = ('Get', 'Select', 'Where', 'Sort', 'Measure', 'Format', 'Test')
BASH_OK = ('ss', 'grep', 'tcpdump', 'netstat', 'df', 'journalctl', 'systemctl')
for p in D['PS']:
    if p['ref']: use([p['ref']], 'ps ' + p['id'])
    lang, cmd = p['lang'], p['cmd']
    lines = [l.strip() for l in cmd.split('\n') if l.strip()]
    if lang == 'KQL':
        assert not any(l.startswith('.') for l in lines), 'KQL management command in ' + p['id']
    elif lang == 'PowerShell':
        for verb in re.findall(r'(?<![\w\\-])([A-Z][a-z]+)-[A-Z]\w*(?![\w\\])', cmd): assert verb in PSVERBS, f'non read-only verb {verb} in {p["id"]}'
    elif lang == 'Azure CLI':
        for l in lines: assert re.match(r'^az [a-z -]+ (list|show)\b', l), 'non read-only az command in ' + p['id']
    elif lang == 'azcmagent':
        for l in lines: assert re.match(r'^azcmagent (show|check)\b', l), 'non read-only azcmagent command in ' + p['id']
    elif lang == 'Bash':
        for l in lines:
            for seg in l.split('|'):
                w = seg.split(); w = w[1:] if w and w[0] == 'sudo' else w
                assert w and w[0] in BASH_OK, f'command {w[:1]} not on the read-only list in {p["id"]}'
                if w[0] == 'systemctl': assert w[1] == 'status', p['id']
    else: raise AssertionError('unknown lang ' + lang)
unused = [k for k in keys if k not in used]
# 2. assets (brand shared with kms and devsecops)
for f in ['ga-brand.css', 'ga-theme.css', 'ga-app.css', 'ga-logo.png', 'favicon.ico', 'favicon.svg', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'ga-404.css']:
    shutil.copy(os.path.join(KMS, f), OUT)
man = json.load(open(os.path.join(KMS, 'site.webmanifest')))
for ic in man.get('icons', []):
    if ic['src'].startswith('/') and not ic['src'].startswith('/sentinel/'): ic['src'] = '/sentinel' + ic['src']
man.update(name='Sentinel Data Ingestion Engineering | GOV Assured', short_name='Sentinel ingestion', start_url='/sentinel/', scope='/sentinel/')
json.dump(man, open(os.path.join(OUT, 'site.webmanifest'), 'w'), indent=2)
open(os.path.join(OUT, 'app.css'), 'w').write(open(os.path.join(KMS, 'ds-app.css')).read().rstrip() + '\n')
for f in ['sen.css', 'sen-data.js', 'sen.js', 'sen-bpmn.js', 'sen-dep.js']: shutil.copy(os.path.join(SRC, f), OUT)
src_js = '/* Sources: key -> [number, title, url]. Generated by build.py from sources.py. */\nvar SRC=' + json.dumps({k: [NUM[k], t, u] for k, t, u in SOURCES}, ensure_ascii=False, separators=(',', ':')) + ';\n'
open(os.path.join(OUT, 'sen-src.js'), 'w').write(src_js)
# 3. downloads
import build_downloads; build_downloads.build(D, SOURCES, NUM, os.path.join(OUT, 'downloads'))
def v(name): return hashlib.sha256(open(os.path.join(OUT, name), 'rb').read()).hexdigest()[:10]
def fill(t): return re.sub(r'%%V:([^%]+)%%', lambda m: v(m.group(1)), t)
# 4. pages
esc = lambda s: html.escape(s, quote=True)
src_html = ''.join(f'<li id="src-{NUM[k]}"><a href="{esc(u)}" target="_blank" rel="noopener noreferrer">{esc(t)}</a> <span class="host">{esc(urlparse(u).hostname)}</span></li>' for k, t, u in SOURCES)
li = open(os.path.join(KMS, 'linkedin.svg')).read()
page = open(os.path.join(SRC, 'index.tpl.html')).read().replace('%%LI%%', li).replace('%%SOURCES%%', src_html).replace('%%NSRC%%', str(len(SOURCES)))
open(os.path.join(OUT, 'index.html'), 'w').write(fill(page))
g404 = open(os.path.join(SRC, 'ga-404.tpl.html')).read()
open(os.path.join(OUT, 'ga-404.html'), 'w').write(fill(g404))
open(os.path.join(OUT, 'robots.txt'), 'w').write('User-agent: *\nAllow: /\nSitemap: https://www.govassured.com/sentinel/sitemap.xml\n')
open(os.path.join(OUT, 'sitemap.xml'), 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>https://www.govassured.com/sentinel/</loc><lastmod>2026-12-16</lastmod></url>\n</urlset>\n')
# 5. checks: no inline handlers or style attributes; external links only to the allowed set or the Sources list
ALLOWED = (re.compile(r'^https://github\.com/nusairi/govassure/?$'), re.compile(r'^https://www\.linkedin\.com/company/102617034/?$'))
sh, st = set(), set(); link_report = {}
for p in ('index.html', 'ga-404.html'):
    t = open(os.path.join(OUT, p)).read()
    assert not re.search(r'\son[a-z]+=', t, re.I), p + ': inline handler'
    assert ' style="' not in t, p + ': inline style attribute'
    assert t.count('This is not a government website') == 1, p + ': disclaimer must appear exactly once'
    assert not re.search(r'<(script|img)[^>]+src="(https?:)?//', t) and not re.search(r'<link(?![^>]*rel="canonical")[^>]+href="(https?:)?//', t), p + ': external asset'
    for m in re.finditer(r'<script(?![^>]*\bsrc=)[^>]*>(.*?)</script[^>]*>', t, re.S | re.I): sh.add(base64.b64encode(hashlib.sha256(m.group(1).encode()).digest()).decode())
    for m in re.finditer(r'<style[^>]*>(.*?)</style[^>]*>', t, re.S | re.I): st.add(base64.b64encode(hashlib.sha256(m.group(1).encode()).digest()).decode())
    body_wo_sources = re.sub(r'<ol class="srclist">.*?</ol>', '', t, flags=re.S)
    ext = []
    for m in re.finditer(r'<a\s([^>]*)>', body_wo_sources):
        a = m.group(1); href = re.search(r'href="([^"]*)"', a).group(1)
        if re.match(r'https?://', href):
            hn = urlparse(href).hostname or ''
            if hn == 'govassured.com' or hn.endswith('.govassured.com'):
                assert 'target=' not in a, p + ': govassured link must open in the same tab ' + href
            else:
                assert any(r.match(href) for r in ALLOWED), p + ': external link not allowed ' + href
                assert 'target="_blank"' in a and 'rel="noopener noreferrer"' in a, p + ': external link attrs ' + href
                ext.append(href)
    for m in re.finditer(r'<ol class="srclist">(.*?)</ol>', t, re.S):
        for a in re.findall(r'<a\s([^>]*)>', m.group(1)): assert 'target="_blank"' in a and 'rel="noopener noreferrer"' in a
    link_report[p] = sorted(set(ext))
hs = lambda s: ''.join(f" 'sha256-{x}'" for x in sorted(s))
csp = ("default-src 'none'; script-src 'self'" + hs(sh) + "; style-src 'self'" + hs(st) + "; img-src 'self' data:; font-src 'self'; "
       "manifest-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; upgrade-insecure-requests")
cfg = {"globalHeaders": {"Content-Security-Policy": csp, "Strict-Transport-Security": "max-age=63072000; includeSubDomains", "X-Content-Type-Options": "nosniff",
       "X-Frame-Options": "DENY", "Referrer-Policy": "strict-origin-when-cross-origin",
       "Permissions-Policy": "accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=(), browsing-topics=()",
       "Cross-Origin-Opener-Policy": "same-origin"},
       "routes": [], "mimeTypes": {".webmanifest": "application/manifest+json", ".kql": "text/plain; charset=utf-8", ".csv": "text/csv; charset=utf-8",
       ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document"},
       "responseOverrides": {"404": {"rewrite": "/ga-404.html", "statusCode": 404}}}
json.dump(cfg, open(os.path.join(OUT, 'staticwebapp.config.json'), 'w'), indent=2)
# 6. nginx site conf (tools/nginx/sentinel.conf; same format as the kms conf in the shared static-sites image)
H = cfg['globalHeaders']
order = ['Content-Security-Policy', 'Strict-Transport-Security', 'X-Content-Type-Options', 'Referrer-Policy', 'Cross-Origin-Opener-Policy']
hdr = ''.join(f'add_header {k} "{H[k]}" always;\n' for k in order) + 'add_header Cross-Origin-Resource-Policy "same-site" always;\n' + \
      f'add_header Permissions-Policy "{H["Permissions-Policy"]}" always;\nadd_header X-Frame-Options "DENY" always;\n'
conf = ('absolute_redirect off;\nindex index.html;\n' + hdr +
        'location = /healthz { access_log off; return 200 "ok"; }\n'
        '# The guide is published at /sentinel/ (www.govassured.com/sentinel/). The files sit in /sites/sentinel/sentinel,\n'
        '# so root /sites/sentinel maps /sentinel/... onto them. / and /sentinel redirect to the one canonical path /sentinel/.\n'
        'location = / { return 301 /sentinel/; }\nlocation = /sentinel { return 301 /sentinel/; }\n'
        'location = /sentinel/staticwebapp.config.json { return 404; }\n'
        'location ~ ^/sentinel/(?!index\\.html$|ga-404\\.html$)(.+)\\.html$ { return 301 /sentinel/$1$is_args$args; }\n'
        'location /sentinel/ { try_files $uri $uri.html $uri/ =404; }\n'
        'location / { return 404; }\n'
        'error_page 404 /sentinel/ga-404.html;\nlocation = /sentinel/ga-404.html { internal; }\n')
os.makedirs(os.path.join(ROOT, 'tools', 'nginx'), exist_ok=True); open(os.path.join(ROOT, 'tools', 'nginx', 'sentinel.conf'), 'w').write(conf)
print(json.dumps({'built': sorted(os.listdir(OUT)), 'downloads': sorted(os.listdir(os.path.join(OUT, 'downloads'))), 'items': len(items), 'gates': len(D['X']['gates']),
      'commands': len(D['PS']), 'troubleshooting': len(D['TSB']), 'flow': len(D['X']['flow']), 'dep_nodes': len(D['DEP']), 'sources': len(SOURCES), 'sources_unused': unused, 'inline_scripts': len(sh), 'inline_styles': len(st),
      'external_links_outside_sources': link_report}, indent=1))
