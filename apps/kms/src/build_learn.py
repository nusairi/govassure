#!/usr/bin/env python3
"""Build the Learn: Crypto Standards tab HTML and copy restyled diagrams into the site tree."""
import html as htmlmod
import json
import os
import re
import shutil

HERE = os.path.dirname(os.path.abspath(__file__))
LEARN = os.path.join(HERE, 'learn')

# Diagrams: insert after a named heading, optionally skipping lead blocks.
# skip: 'nutshell-analogy' = two lead paragraphs; 'lead-para' = first paragraph; 'none' = immediately after the heading.
DIAGRAMS = [
    {'file': 'three-jobs.svg', 'after': 'What cryptography is for', 'skip': 'nutshell-analogy'},
    {'file': 'same-key-and-two-key-padlocks.svg', 'after': 'Two kinds of keys', 'skip': 'nutshell-analogy'},
    {'file': 'hash-fingerprints.svg', 'after': 'Fingerprints of data', 'skip': 'nutshell-analogy'},
    {'file': 'standards-map.svg', 'after': 'How the pieces fit', 'skip': 'nutshell-analogy'},
    {'file': 'tls-13-handshake.svg', 'after': 'The handshake', 'skip': 'none'},
    {'file': 'chain-of-trust.svg', 'after': 'Certificate authorities and the chain of trust', 'skip': 'lead-para'},
    {'file': 'certificate-check-steps.svg', 'after': 'How a certificate is checked', 'skip': 'lead-para'},
    {'file': 'key-lifecycle.svg', 'after': 'Looking after keys', 'skip': 'nutshell-analogy'},
    {'file': 'ncsc-pqc-timeline.svg', 'after': 'The UK post-quantum dates', 'skip': 'lead-para'},
]


def esc(s):
    return htmlmod.escape(s, quote=True)


def slug(title, used):
    s = re.sub(r'[^a-z0-9]+', '-', title.lower()).strip('-')
    s = 'learn-' + (s or 'section')
    base, n = s, 2
    while s in used:
        s = f'{base}-{n}'
        n += 1
    used.add(s)
    return s


def load_glossary():
    items = json.load(open(os.path.join(LEARN, 'glossary.json'), encoding='utf-8'))
    by = {}
    for it in items:
        t, d = it['term'], it['definition']
        assert t not in by, t
        by[t] = d
    assert len(by) == 71, len(by)
    return items, by


def load_sources():
    text = open(os.path.join(LEARN, 'sources.md'), encoding='utf-8').read()
    sources = {}
    for m in re.finditer(r'(?m)^(\d+)\.\s+(.+?)\s+(https://\S+)(.*)$', text):
        n = int(m.group(1))
        title = m.group(2).strip().rstrip('.')
        url = m.group(3).rstrip('.,)')
        rest = m.group(4).strip()
        # title often ends with ". NIST." already consumed? Pattern: "Title. Org. URL (date)"
        # Our regex takes title as everything before the URL, including org.
        sources[n] = {'n': n, 'title': title, 'url': url, 'extra': rest}
    assert list(sources) == list(range(1, 27)), list(sources)
    return sources


def load_alts():
    alts = {}
    text = open(os.path.join(LEARN, 'diagrams', 'diagrams.md'), encoding='utf-8').read()
    for m in re.finditer(r'(?m)^\|\s*([a-z0-9-]+\.svg)\s*\|\s*([^|]+?)\s*\|', text):
        alts[m.group(1)] = m.group(2).strip()
    assert len(alts) == 9, alts
    return alts


def parse_blocks(md):
    """Split markdown into heading / para / list / table blocks."""
    lines = md.replace('\r\n', '\n').strip().split('\n')
    blocks, i = [], 0
    # drop a leading title later if wanted; keep all
    while i < len(lines):
        line = lines[i]
        if line.strip() == '':
            i += 1
            continue
        hm = re.match(r'^(#{1,3})\s+(.+)$', line)
        if hm:
            blocks.append({'type': 'h', 'level': len(hm.group(1)), 'text': hm.group(2).strip()})
            i += 1
            continue
        if re.match(r'^\|', line):
            rows = []
            while i < len(lines) and re.match(r'^\|', lines[i]):
                rows.append(lines[i])
                i += 1
            blocks.append({'type': 'table', 'rows': rows})
            continue
        if re.match(r'^[-*]\s+', line) or re.match(r'^\d+\.\s+', line):
            ordered = bool(re.match(r'^\d+\.\s+', line))
            items = []
            while i < len(lines) and (re.match(r'^[-*]\s+', lines[i]) or (ordered and re.match(r'^\d+\.\s+', lines[i]))):
                items.append(re.sub(r'^([-*]|\d+\.)\s+', '', lines[i]))
                i += 1
            blocks.append({'type': 'list', 'ordered': ordered, 'items': items})
            continue
        para = [line]
        i += 1
        while i < len(lines) and lines[i].strip() and not re.match(r'^(#{1,3})\s+', lines[i]) and not re.match(r'^\|', lines[i]) and not re.match(r'^[-*]\s+', lines[i]) and not re.match(r'^\d+\.\s+', lines[i]):
            para.append(lines[i])
            i += 1
        blocks.append({'type': 'p', 'text': ' '.join(x.strip() for x in para)})
    return blocks


TERM_RE = re.compile(r'\[\[([^\]]+)\]\]([A-Za-z]*)')
CODE_RE = re.compile(r'`([^`]+)`')
LINK_RE = re.compile(r'\[([^\]]+)\]\(([^)]+)\)')
SRC_RE = re.compile(r'\(Source\s+(\d+(?:\s*,\s*Source\s+\d+)*)\)')
SRC_RANGE_RE = re.compile(r'(?i)(?<!\[)sources?\s+(\d+)\s+to\s+(\d+)')


class Inline:
    def __init__(self, glossary, sources):
        self.glossary = glossary
        self.sources = sources
        self.term_count = 0
        self.missing = []

    def render(self, text, allow_terms=True):
        # Protect code, links, terms, sources by tokenizing left-to-right
        out = []
        i = 0
        n = len(text)
        while i < n:
            # code
            if text[i] == '`':
                m = CODE_RE.match(text, i)
                if m:
                    out.append('<code>' + esc(m.group(1)) + '</code>')
                    i = m.end()
                    continue
            # [[term]]
            if allow_terms and text.startswith('[[', i):
                m = TERM_RE.match(text, i)
                if m:
                    term, suffix = m.group(1), m.group(2)
                    if term not in self.glossary:
                        self.missing.append(term)
                    else:
                        self.term_count += 1
                        tid = f'learn-def-{self.term_count}'
                        label = esc(term + suffix)
                        definition = esc(self.glossary[term])
                        out.append(
                            f'<button type="button" class="learn-term" aria-expanded="false" '
                            f'aria-controls="learn-tip" aria-describedby="{tid}" data-term="{esc(term)}">'
                            f'{label}</button><span id="{tid}" class="learn-sr">{definition}</span>'
                        )
                    i = m.end()
                    continue
            # markdown link (package-internal sources.md -> in-tab sources)
            if text[i] == '[':
                m = LINK_RE.match(text, i)
                if m:
                    label, href = m.group(1), m.group(2)
                    if href.endswith('sources.md') or href.endswith('sources.md)'):
                        out.append(f'<a href="#learn-sources">{esc(label) if label != "sources.md" else "the Sources list"}</a>')
                    elif href.startswith('#'):
                        out.append(f'<a href="{esc(href)}">{esc(label)}</a>')
                    elif re.match(r'https://([a-z0-9-]+\.)*govassured\.com(/|$)', href):
                        out.append(f'<a href="{esc(href)}">{esc(label)}</a>')
                    else:
                        # should not appear in this package
                        raise SystemExit(f'unexpected markdown link: {href}')
                    i = m.end()
                    continue
            # (Source N) or (Source N, Source M)
            if text.startswith('(Source', i):
                m = SRC_RE.match(text, i)
                if m:
                    nums = [int(x) for x in re.findall(r'\d+', m.group(1))]
                    bits = []
                    for k, num in enumerate(nums):
                        if num not in self.sources:
                            raise SystemExit(f'missing source {num}')
                        bits.append(f'<a class="learn-src" href="#learn-src-{num}">Source {num}</a>')
                    out.append('(' + ', '.join(bits) + ')')
                    i = m.end()
                    continue
            # "sources 13 to 15" / "See sources 13 to 15"
            m = SRC_RANGE_RE.match(text, i)
            if m:
                a, b = int(m.group(1)), int(m.group(2))
                word = 'sources' if text[i:i+7].lower().startswith('source') else 'Sources'
                # preserve original capitalisation of the word
                raw = re.match(r'sources?', text[i:], re.I).group(0)
                links = []
                for num in range(a, b + 1):
                    if num not in self.sources:
                        raise SystemExit(f'missing source {num}')
                    links.append(f'<a class="learn-src" href="#learn-src-{num}">Source {num}</a>')
                out.append(raw + ' ' + ', '.join(links[:-1]) + ' to ' + links[-1] if len(links) > 1 else raw + ' ' + links[0])
                # The phrase is "sources 13 to 15" — show "sources Source 13 to Source 15" is ugly.
                # Better: "sources 13 to 15" with the whole phrase linking, or "sources 13, 14 and 15".
                out.pop()
                inner = []
                for j, num in enumerate(range(a, b + 1)):
                    inner.append(f'<a class="learn-src" href="#learn-src-{num}">{num}</a>')
                if len(inner) == 2:
                    joined = inner[0] + ' to ' + inner[1]
                else:
                    joined = ', '.join(inner[:-1]) + ' to ' + inner[-1]
                out.append(raw + ' ' + joined)
                i = m.end()
                continue
            # plain char
            ch = text[i]
            out.append('&amp;' if ch == '&' else '&lt;' if ch == '<' else '&gt;' if ch == '>' else ch)
            i += 1
        return ''.join(out)


def figure(name, alts):
    alt = alts[name]
    return (
        f'<figure class="learn-fig">'
        f'<img src="/learn-diagrams/{esc(name)}" alt="{esc(alt)}">'
        f'<figcaption>{esc(alt)}</figcaption>'
        f'</figure>'
    )


def render_blocks(blocks, inline, ids, alts, diagram_for=None):
    html = []
    i = 0
    pending = {d['after']: d for d in (diagram_for or [])}
    used_diag = set()

    def emit_diagram(title):
        d = pending.get(title)
        if not d:
            return ''
        used_diag.add(d['file'])
        return figure(d['file'], alts)

    def is_lead_para(b, kind):
        if b.get('type') != 'p':
            return False
        t = b['text']
        if kind == 'nutshell' and t.startswith('In a nutshell'):
            return True
        if kind == 'analogy' and t.startswith('Analogy:'):
            return True
        if kind == 'any':
            return True
        return False

    while i < len(blocks):
        b = blocks[i]
        if b['type'] == 'h':
            title_plain = TERM_RE.sub(lambda m: m.group(1) + m.group(2), b['text'])
            hid = slug(title_plain, ids)
            tag = f'h{b["level"]}' if b['level'] > 1 else 'h2'
            # Top-level section titles in files are "# Heading" — in the tab they are h2 (page already has h1)
            if b['level'] == 1:
                tag = 'h2'
            elif b['level'] == 2:
                tag = 'h3'
            else:
                tag = 'h4'
            cls = ' class="learn-h"'
            html.append(f'<{tag} id="{hid}"{cls}>{inline.render(b["text"])}</{tag}>')
            i += 1
            d = pending.get(title_plain)
            if d:
                skip = d['skip']
                # emit following lead blocks first when requested, then the figure
                if skip == 'none':
                    html.append(emit_diagram(title_plain))
                elif skip == 'nutshell-analogy':
                    # next two paragraphs if they match
                    taken = 0
                    while i < len(blocks) and taken < 2:
                        nxt = blocks[i]
                        if taken == 0 and is_lead_para(nxt, 'nutshell'):
                            html.append(para_html(nxt, inline))
                            i += 1
                            taken += 1
                        elif taken == 1 and is_lead_para(nxt, 'analogy'):
                            html.append(para_html(nxt, inline))
                            i += 1
                            taken += 1
                        else:
                            break
                    html.append(emit_diagram(title_plain))
                elif skip == 'lead-para':
                    if i < len(blocks) and blocks[i]['type'] == 'p':
                        html.append(para_html(blocks[i], inline))
                        i += 1
                    html.append(emit_diagram(title_plain))
            continue
        if b['type'] == 'p':
            html.append(para_html(b, inline))
        elif b['type'] == 'list':
            tag = 'ol' if b['ordered'] else 'ul'
            html.append(f'<{tag} class="learn-list">')
            for it in b['items']:
                html.append(f'<li>{inline.render(it)}</li>')
            html.append(f'</{tag}>')
        elif b['type'] == 'table':
            html.append(render_table(b['rows'], inline))
        i += 1
    return '\n'.join(html), used_diag


def para_html(b, inline):
    t = b['text']
    cls = 'learn-p'
    if t.startswith('In a nutshell'):
        cls += ' learn-nutshell'
    elif t.startswith('Analogy:'):
        cls += ' learn-analogy'
    return f'<p class="{cls}">{inline.render(t)}</p>'


def render_table(rows, inline):
    parsed = []
    for row in rows:
        cells = [c.strip() for c in row.strip().strip('|').split('|')]
        parsed.append(cells)
    # drop separator
    body = parsed
    if len(parsed) > 1 and all(re.match(r'^:?-+:?$', c.replace(' ', '')) for c in parsed[1]):
        header, body = parsed[0], parsed[2:]
    else:
        header = None
    parts = ['<div class="learn-tablewrap" tabindex="0"><table class="learn-table">']
    if header:
        parts.append('<thead><tr>' + ''.join(f'<th scope="col">{inline.render(c)}</th>' for c in header) + '</tr></thead>')
    parts.append('<tbody>')
    for row in body:
        parts.append('<tr>' + ''.join(f'<td>{inline.render(c)}</td>' for c in row) + '</tr>')
    parts.append('</tbody></table></div>')
    return ''.join(parts)


def section_wrap(sec_id, title, body, extra_class=''):
    cls = 'learn-sec' + ((' ' + extra_class) if extra_class else '')
    return f'<section class="{cls}" id="{sec_id}" aria-labelledby="{sec_id}-h">\n{body}\n</section>'


def build(src_dir, out_dir):
    items, glossary = load_glossary()
    sources = load_sources()
    alts = load_alts()
    inline = Inline(glossary, sources)
    ids = set()

    # copy restyled SVGs
    dest = os.path.join(out_dir, 'learn-diagrams')
    shutil.rmtree(dest, ignore_errors=True)
    os.makedirs(dest)
    for d in DIAGRAMS:
        shutil.copy(os.path.join(LEARN, 'diagrams', d['file']), os.path.join(dest, d['file']))

    files = sorted(f for f in os.listdir(os.path.join(LEARN, 'content')) if f.endswith('.md'))
    assert len(files) == 13, files

    sections_html = []
    nav = []
    all_used = set()
    for fname in files:
        md = open(os.path.join(LEARN, 'content', fname), encoding='utf-8').read()
        # rewrite leftover package links in prose if any slipped through
        blocks = parse_blocks(md)
        # first heading is the section title
        assert blocks and blocks[0]['type'] == 'h'
        title_plain = TERM_RE.sub(lambda m: m.group(1) + m.group(2), blocks[0]['text'])
        sec_id = slug(title_plain, ids)
        # temporarily force the first heading to this id by pre-adding? slug just used it.
        # render will slug the heading again and get a -2 suffix. Avoid that: don't slug first heading twice.
        # Approach: render body with first heading skipped, we output the h2 ourselves.
        first = blocks[0]
        rest = blocks[1:]
        # If a diagram is placed after the top heading, handle it around rest
        d = next((x for x in DIAGRAMS if x['after'] == title_plain), None)
        prefix = []
        if d:
            skip = d['skip']
            if skip == 'none':
                prefix.append(figure(d['file'], alts))
                all_used.add(d['file'])
            elif skip == 'nutshell-analogy':
                taken = 0
                while rest and taken < 2:
                    if taken == 0 and rest[0]['type'] == 'p' and rest[0]['text'].startswith('In a nutshell'):
                        prefix.append(para_html(rest.pop(0), inline)); taken += 1
                    elif taken == 1 and rest[0]['type'] == 'p' and rest[0]['text'].startswith('Analogy:'):
                        prefix.append(para_html(rest.pop(0), inline)); taken += 1
                    else:
                        break
                prefix.append(figure(d['file'], alts))
                all_used.add(d['file'])
            elif skip == 'lead-para':
                if rest and rest[0]['type'] == 'p':
                    prefix.append(para_html(rest.pop(0), inline))
                prefix.append(figure(d['file'], alts))
                all_used.add(d['file'])
            # don't also emit in render_blocks
            diagram_for = [x for x in DIAGRAMS if x['after'] != title_plain]
        else:
            diagram_for = DIAGRAMS
        body, used = render_blocks(rest, inline, ids, alts, diagram_for)
        all_used.update(used)
        h = f'<h2 id="{sec_id}-h" class="learn-h">{inline.render(first["text"])}</h2>'
        # The section id is sec_id; heading id is sec_id-h for aria-labelledby. Deep links to #learn-... should be the section.
        sections_html.append(section_wrap(sec_id, title_plain, h + '\n' + '\n'.join(prefix) + '\n' + body, 'learn-step'))
        nav.append((sec_id, title_plain))

    missing_diag = {d['file'] for d in DIAGRAMS} - all_used
    if missing_diag:
        raise SystemExit('diagrams not placed: ' + str(missing_diag))
    if inline.missing:
        raise SystemExit('missing glossary terms: ' + str(inline.missing))

    # Cheat sheet
    sheet_md = open(os.path.join(LEARN, 'cheatsheet.md'), encoding='utf-8').read()
    sblocks = parse_blocks(sheet_md)
    assert sblocks[0]['type'] == 'h'
    sheet_title = TERM_RE.sub(lambda m: m.group(1) + m.group(2), sblocks[0]['text'])
    sheet_id = 'learn-cheatsheet'
    ids.add(sheet_id)
    sheet_body, _ = render_blocks(sblocks[1:], inline, ids, alts, [])
    sheet_h = f'<h2 id="{sheet_id}-h" class="learn-h">{inline.render(sblocks[0]["text"])}</h2>'
    print_btn = '<p class="learn-print"><button type="button" class="learn-print-btn" id="learn-print-btn">Print this cheat sheet</button></p>'
    sections_html.append(section_wrap(sheet_id, sheet_title, sheet_h + print_btn + sheet_body, 'learn-sheet'))
    nav.append((sheet_id, 'Cheat sheet'))

    # Glossary
    gloss_id = 'learn-glossary'
    ids.add(gloss_id)
    terms_sorted = sorted(items, key=lambda x: x['term'].lower())
    ghtml = [f'<h2 id="{gloss_id}-h" class="learn-h">Glossary</h2>',
             '<p class="learn-p">Every marked term in the guide and cheat sheet is listed here, in alphabetical order.</p>',
             '<div class="learn-gloss-search">',
             '<label class="learn-gloss-label" for="learn-glossary-q">Search or filter terms</label>',
             '<input type="search" id="learn-glossary-q" class="learn-gloss-q" name="learn-glossary-q" autocomplete="off" spellcheck="false" aria-controls="learn-glossary-list">',
             f'<p class="learn-gloss-count" id="learn-gloss-count" aria-live="polite">{len(terms_sorted)} terms</p>',
             '</div>',
             '<p class="learn-gloss-empty" id="learn-gloss-empty" hidden>No matching terms.</p>',
             f'<dl class="learn-gloss noabbr" id="learn-glossary-list" data-count="{len(terms_sorted)}">']
    for it in terms_sorted:
        tid = 'learn-g-' + re.sub(r'[^a-z0-9]+', '-', it['term'].lower()).strip('-')
        ghtml.append(f'<dt id="{tid}">{esc(it["term"])}</dt><dd>{esc(it["definition"])}</dd>')
    ghtml.append('</dl>')
    sections_html.append(section_wrap(gloss_id, 'Glossary', '\n'.join(ghtml)))
    nav.append((gloss_id, 'Glossary'))

    # Sources
    src_id = 'learn-sources'
    ids.add(src_id)
    sh = [f'<h2 id="{src_id}-h" class="learn-h">Sources</h2>',
          '<p class="learn-p">Official publications from NIST, the NCSC and the IETF. Markers such as Source 13 in the guide and cheat sheet refer to this list. Guidance is updated, so open the official page if you are writing a design. Facts in this tab were checked against these pages on 27 November 2026 (Europe/London).</p>',
          '<ol class="learn-sources">']
    for n in range(1, 27):
        s = sources[n]
        # title already includes org; extra is usually a date in parentheses
        extra = (' ' + esc(s['extra'])) if s['extra'] else ''
        sh.append(
            f'<li id="learn-src-{n}">'
            f'<a href="{esc(s["url"])}" target="_blank" rel="noopener noreferrer">{esc(s["title"])}</a>'
            f'{extra}</li>'
        )
    sh.append('</ol>')
    sections_html.append(section_wrap(src_id, 'Sources', '\n'.join(sh)))
    nav.append((src_id, 'Sources'))

    guide_nav = [(sid, title) for sid, title in nav if sid not in ('learn-cheatsheet', 'learn-glossary', 'learn-sources')]
    assert len(guide_nav) == 13, [s for s, _ in guide_nav]
    guide_secs = [s for s in sections_html if 'id="learn-cheatsheet"' not in s and 'id="learn-glossary"' not in s and 'id="learn-sources"' not in s]
    assert len(guide_secs) == 13
    sheet_html = next(s for s in sections_html if 'id="learn-cheatsheet"' in s)
    gloss_html = next(s for s in sections_html if 'id="learn-glossary"' in s)
    src_html = next(s for s in sections_html if 'id="learn-sources"' in s)

    path_items = []
    for i, (sid, title) in enumerate(guide_nav, 1):
        path_items.append(
            f'<li><a class="learn-path-step" href="#{sid}" data-step="{i}">'
            f'<span class="learn-path-num">{i}</span>'
            f'<span class="learn-path-title">{esc(title)}</span></a></li>'
        )
    path_html = (
        '<nav class="learn-path" aria-label="Learning path">'
        '<p class="learn-path-lead">Twelve short steps, in a suggested learning order. Open one at a time.</p>'
        '<ol class="learn-path-list">' + ''.join(path_items) + '</ol></nav>'
    )
    pager = (
        '<div class="learn-pager" id="learn-pager">'
        '<button type="button" class="learn-page-btn" id="learn-prev">Previous</button>'
        '<p class="learn-progress" id="learn-progress" aria-live="polite">Step 1 of 13</p>'
        '<button type="button" class="learn-page-btn" id="learn-next">Next</button>'
        '</div>'
    )
    pager_end = (
        '<div class="learn-pager learn-pager-end">'
        '<button type="button" class="learn-page-btn" id="learn-prev-end">Previous</button>'
        '<button type="button" class="learn-page-btn" id="learn-next-end">Next</button>'
        '</div>'
    )
    views = (
        '<div class="learn-views" role="tablist" aria-label="Parts of this tab">'
        '<button type="button" class="learn-view" role="tab" id="learn-view-guide" aria-controls="learn-panel-guide" aria-selected="true">Guide</button>'
        '<button type="button" class="learn-view" role="tab" id="learn-view-cheatsheet" aria-controls="learn-panel-cheatsheet" aria-selected="false">Cheat sheet</button>'
        '<button type="button" class="learn-view" role="tab" id="learn-view-glossary" aria-controls="learn-panel-glossary" aria-selected="false">Glossary</button>'
        '<button type="button" class="learn-view" role="tab" id="learn-view-sources" aria-controls="learn-panel-sources" aria-selected="false">Sources</button>'
        '</div>'
    )

    intro = (
        '<div class="cmphead learn-intro">'
        '<h2 id="learn-title">Learn: Crypto Standards</h2>'
        '<p>A plain community guide to the main NIST, NCSC and IETF cryptography standards. '
        'You do not need the maths. Follow the 13-step path, one short section at a time. '
        'Marked terms open a short meaning on hover, tap or keyboard focus. '
        'The cheat sheet, a full glossary and the official sources each have their own view in this tab.</p>'
        '<p class="checked">Facts checked against official sources on 27 November 2026 (Europe/London). '
        'The public key infrastructure section and sources 22 to 26 were added on 1 December 2026 (Europe/London). '
        'Always open the official source if you are writing a design.</p>'
        '</div>'
    )
    tip = '<div id="learn-tip" class="learn-tip" role="tooltip" hidden></div>'

    html = (
        '<div class="learn noabbr" id="learn" data-ga-keep="true" role="region" aria-labelledby="learn-title">\n'
        + intro + '\n' + views + '\n' + tip + '\n'
        + '<div class="learn-panel" id="learn-panel-guide" role="tabpanel" aria-labelledby="learn-view-guide">\n'
        + path_html + '\n' + pager + '\n'
        + '<div class="learn-steps">\n' + '\n'.join(guide_secs) + '\n</div>\n'
        + pager_end + '\n</div>\n'
        + '<div class="learn-panel" id="learn-panel-cheatsheet" role="tabpanel" aria-labelledby="learn-view-cheatsheet">\n'
        + sheet_html + '\n</div>\n'
        + '<div class="learn-panel" id="learn-panel-glossary" role="tabpanel" aria-labelledby="learn-view-glossary">\n'
        + gloss_html + '\n</div>\n'
        + '<div class="learn-panel" id="learn-panel-sources" role="tabpanel" aria-labelledby="learn-view-sources">\n'
        + src_html + '\n</div>\n'
        + '</div>'
    )

    # basic integrity checks
    assert html.count('<img ') == 9
    assert html.count('class="learn-term"') == inline.term_count
    assert 'official government' not in html
    for n in range(1, 27):
        assert f'id="learn-src-{n}"' in html
    return html


if __name__ == '__main__':
    # smoke: build to a temp dir
    import tempfile
    td = tempfile.mkdtemp()
    h = build(HERE, td)
    print('ok', 'terms', h.count('class="learn-term"'), 'imgs', h.count('<img '), 'len', len(h))
