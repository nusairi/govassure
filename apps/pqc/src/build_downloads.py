"""Downloads for the Post-Quantum Cryptography Discovery & Assessment app: findings register (XLSX + CSV),
assessment report template (DOCX + printable page) and the read-only PowerShell discovery script."""
import csv, html, io, os, re
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.utils import get_column_letter
SEVN = {'C': 'Critical', 'H': 'High', 'M': 'Medium'}
STATES = ['Not assessed', 'Gap', 'Partial', 'Meets target', 'Not applicable']
STATUS = ['Open', 'In progress', 'Closed', 'Risk accepted']
TITLE = 'Post-Quantum Cryptography Discovery & Assessment'
NOTE = ('Template from the GOV Assured Post-Quantum Cryptography Discovery & Assessment reference model. Thresholds and severities are illustrative '
        'opening positions. Mark the completed file under your organisation\'s handling policy and keep sensitive estate detail out of shared copies.')
DISC = 'This is not a government website and is not affiliated with or endorsed by NCSC, the Cabinet Office or any UK government department.'
def codes(refs, NUM): return ' '.join('S%d' % NUM[r] for r in refs)
def ref_id(L, i): return '%s-%02d' % (L['id'][:3].upper(), i + 1)
def rows_findings(D, NUM):
    out = []
    for L in D['X']['layers']:
        for i, it in enumerate(L['items']):
            g = it.get('gate'); out.append({
                'Ref': ref_id(L, i), 'Layer': L['label'].title(), 'Item': it['t'], 'Risk if absent': SEVN[it['sev']],
                'Readiness gate': ('R%d %s' % (g + 1, D['X']['gates'][g]['t'])) if isinstance(g, int) else '',
                'Assessed state': 'Not assessed', 'Finding (as found)': '', 'Evidence reference': '', 'Risk if not addressed': it['r'],
                'Suggested remediation': ' | '.join(it['fix']), 'Target state': it['tobe'], 'Owner (role)': '', 'Target date': '',
                'Status': 'Open', 'Sources': codes(it['refs'], NUM)})
    return out
def build(D, SOURCES, NUM, out):
    F = rows_findings(D, NUM); cols = list(F[0].keys())
    with open(os.path.join(out, 'findings-register.csv'), 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.DictWriter(f, fieldnames=cols); w.writeheader(); w.writerows(F)
    wb = Workbook(); hdr = PatternFill('solid', fgColor='0B2318'); hf = Font(bold=True, color='F0C987'); thin = Side(style='thin', color='BFBFBF')
    def sheet(ws, headers, rows, widths):
        ws.append(headers)
        for c in ws[1]: c.fill = hdr; c.font = hf; c.alignment = Alignment(wrap_text=True, vertical='top')
        for r in rows: ws.append(r)
        for i, wdt in enumerate(widths, 1): ws.column_dimensions[get_column_letter(i)].width = wdt
        for row in ws.iter_rows(min_row=2):
            for c in row: c.alignment = Alignment(wrap_text=True, vertical='top'); c.border = Border(bottom=thin)
        ws.freeze_panes = 'A2'; ws.auto_filter.ref = ws.dimensions
    def dv(ws, col, opts, n):
        d = DataValidation(type='list', formula1='"%s"' % ','.join(opts), allow_blank=True); ws.add_data_validation(d); d.add('%s2:%s%d' % (col, col, n + 1))
    ws = wb.active; ws.title = 'Read me'
    for line in [TITLE + ': findings register', '', NOTE, '', 'Sheets:', 'Findings register: one row per assessed item. Set the state, write the finding as found, add the evidence reference, owner and date.',
                 'Checklist: every check behind each item, to tick off during discovery.', 'Evidence: what to collect for each item and where you stored it.',
                 'Readiness gates: R1 to R7 with the conditions that block or warn.', 'Commands: the read-only PowerShell used to gather evidence.', 'Sources: the references behind the S-codes.',
                 '', 'Severity is the risk if the item is not in place: Critical, High or Medium.', '', DISC]:
        ws.append([line])
    ws.column_dimensions['A'].width = 140; ws['A1'].font = Font(bold=True, size=14)
    ws = wb.create_sheet('Findings register')
    sheet(ws, cols, [[r[c] for c in cols] for r in F], [9, 16, 30, 11, 26, 14, 40, 18, 50, 60, 50, 18, 12, 13, 14])
    dv(ws, 'F', STATES, len(F)); dv(ws, 'N', STATUS, len(F)); dv(ws, 'D', list(SEVN.values()), len(F))
    ws = wb.create_sheet('Checklist'); rows = []
    for L in D['X']['layers']:
        for i, it in enumerate(L['items']):
            for c in it['chk']: rows.append([ref_id(L, i), L['label'].title(), it['t'], c, 'Not assessed', '', ''])
    sheet(ws, ['Ref', 'Layer', 'Item', 'Check', 'State', 'Evidence reference', 'Notes'], rows, [9, 16, 30, 70, 14, 20, 40]); dv(ws, 'E', STATES, len(rows))
    ws = wb.create_sheet('Evidence'); rows = []
    for L in D['X']['layers']:
        for i, it in enumerate(L['items']):
            for e in it['ev']: rows.append([ref_id(L, i), it['t'], e, 'No', '', '', ''])
    sheet(ws, ['Ref', 'Item', 'Evidence to collect', 'Collected', 'Date collected', 'Stored at (reference)', 'Collected by (role)'], rows, [9, 30, 70, 11, 14, 28, 20]); dv(ws, 'D', ['Yes', 'No', 'Not applicable'], len(rows))
    ws = wb.create_sheet('Readiness gates'); rows = []
    for gi, g in enumerate(D['X']['gates']):
        for cond, res in g['th']: rows.append(['R%d' % (gi + 1), g['t'], cond, res, 'Not assessed', ''])
    sheet(ws, ['Gate', 'Gate name', 'Condition', 'Illustrative outcome', 'Result', 'Notes'], rows, [7, 26, 60, 40, 14, 40]); dv(ws, 'E', ['Not assessed', 'Pass', 'Warn', 'Block'], len(rows))
    ws = wb.create_sheet('Commands')
    sheet(ws, ['Group', 'Command', 'Module', 'PowerShell (read-only)', 'Note', 'Source'], [[p['g'], p['t'], p['mod'], p['cmd'], p.get('note', ''), ('S%d' % NUM[p['ref']]) if p['ref'] else ''] for p in D['PS']], [16, 32, 24, 90, 40, 8])
    ws = wb.create_sheet('Sources')
    sheet(ws, ['Code', 'Title', 'URL'], [['S%d' % NUM[k], t, u] for k, t, u in SOURCES], [7, 70, 100])
    wb.properties.creator = 'GOV Assured'; wb.properties.title = TITLE + ' findings register'
    wb.save(os.path.join(out, 'findings-register.xlsx'))
    docx_report(D, SOURCES, NUM, os.path.join(out, 'assessment-report-template.docx'))
    open(os.path.join(out, 'pqc-discovery-readonly.ps1'), 'w', encoding='utf-8', newline='\r\n').write(ps1(D, SOURCES, NUM))
    # cryptographic inventory CSV and a CBOM-style JSON template (browser-friendly, no secrets)
    inv_cols=['Asset ID','Asset name','Location (system or service)','Owner (role)','Crypto use (TLS, VPN, SSH, PKI, signing, keys, data, device, supplier)','Protocol or product','Algorithm (key establishment)','Algorithm (signature or authentication)','Certificate or key identifier (no secret material)','Data longevity (years the information must stay confidential)','Priority (act now / accelerated / later)','PQC support (none / planned / hybrid / PQC)','Vendor or product version','Notes','Sources']
    with open(os.path.join(out, 'crypto-inventory.csv'), 'w', newline='', encoding='utf-8-sig') as f:
        w=csv.writer(f); w.writerow(inv_cols)
        # one blank worked example row (illustrative, not a real estate) plus empty rows
        w.writerow(['INV-001','Example internet-facing web service','Edge load balancer','Service owner','TLS','TLS 1.2','ECDHE P-256','ECDSA P-256','ex-edge-2026','10','start now','none','Vendor and version not yet recorded','Illustrative starter row — replace with your own inventory.','NCSC TLS guidance'])
        for i in range(2,26):
            w.writerow(['INV-%03d'%i]+['']*14)
    import json
    cbom={
      '$schema_comment':'GOV Assured PQC discovery template, last reviewed 30 December 2026. Inspired by cryptographic bill of materials practice; not an official CycloneDX schema copy. Put no private keys, passwords or classified detail in a shared copy.',
      'bomFormat':'crypto-inventory-template','specVersion':'ga-pqc-1','lastReviewed':'2026-12-30',
      'disclaimer': DISC,
      'planningFrame':{'authority':'UK NCSC published timelines, presented here as outer limits after the 2 December 2026 advisory','discoveryAndInitialPlanBy':'2028','highestPriorityMigrationsBy':'2031-01-01','completeBy':'2035','primaryFraming':'act now / accelerate','note':'These published official years predate the 2 December 2026 advisory and should be treated as outer limits, not comfortable targets. Act now on inventory, TLS 1.3 with recommended post-quantum key exchange, agility, firmware and roots of trust. A weeks/months horizon is GOV Assured suggested planning guidance, not an official deadline. NIST has promised a tighter deprecation timeline that had not been published when this template was reviewed (30 December 2026).'},
      'components':[{
        'id':'INV-001','name':'Example internet-facing web service','type':'service','ownerRole':'Service owner',
        'cryptoAssets':[{'use':'TLS','protocol':'TLS 1.2','keyEstablishment':'ECDHE P-256','authentication':'ECDSA P-256','pqcSupport':'none'}],
        'dataLongevityYears':10,'priority':'start now','notes':'Illustrative starter component. Replace with your own inventory.'
      }]
    }
    open(os.path.join(out,'crypto-bill-of-materials.template.json'),'w',encoding='utf-8').write(json.dumps(cbom,indent=2)+'\n')

# ---------------- report structure (shared by DOCX and printable page) ----------------
def sections(D):
    L6 = [L['label'].title() for L in D['X']['layers']]
    return [
     ('Executive summary', 'Two or three paragraphs for a senior reader: why the assessment was done, the overall readiness position, the gates that are not yet passed, the three to five risks that matter most and what you recommend happens next. Write it last.', [
        ('table', ['Overall position', 'Gates passed', 'Critical findings', 'High findings', 'Recommended next step'], 1)]),
     ('Scope and approach', 'What was in and out of scope, the sites, domains, tenants and subscriptions covered, the dates, the access you were given (read-only), the sources of evidence and any limits on what could be checked.', [
        ('table', ['In scope', 'Out of scope', 'Access used', 'Dates'], 1), ('para', 'Method: scope, discover now, prioritise (firmware and roots of trust first, then data longevity and exposure), plan now, act-now TLS and procurement work, accelerate priority migrations, and complete remaining work. NCSC years (2028 / 1 January 2031 / 2035) are outer limits that the NCSC has reaffirmed. NIST’s tighter deprecation timeline had not been published when this template was reviewed. Those years are not comfortable targets. Last reviewed 30 December 2026.')]),
     ('Cryptographic overview', 'A summary of what was found: services, certificates, keys, devices and suppliers. Give counts, not names, in shared copies. Record that published official years are treated as outer limits, and record act-now work already done.', [
        ('table', ['Component', 'Count found', 'PQC support', 'Unknown or unowned'], ['Internet-facing TLS services', 'TLS 1.3 with recommended key exchange', 'Certificates and issuing CAs', 'VPN / IPsec gateways', 'SSH and management interfaces', 'Signing keys and firmware verifiers', 'HSM / KMS instances', 'Long-lived devices', 'Cloud services and other suppliers'])]),
     ('Readiness by layer', 'For each layer, the overall state and the findings that drive it. Use the same states as the findings register: Gap, Partial, Meets target.', [
        ('table', ['Layer', 'State', 'Key findings', 'Findings register refs'], L6)]),
     ('Readiness gates', 'Record each gate result and the evidence behind it. A gate that is not passed needs a remediation action or a time-bound exception agreed by the Design Authority.', [
        ('table', ['Gate', 'Result (pass / warn / block)', 'Evidence', 'Action or exception'], ['R%d %s' % (i + 1, g['t']) for i, g in enumerate(D['X']['gates'])])]),
     ('Key findings', 'The most important findings, highest risk first. Each one: what was found, the evidence, why it matters and the recommended fix. Detail stays in the findings register.', [
        ('table', ['Ref', 'Finding', 'Risk if not addressed', 'Severity', 'Recommendation'], 5)]),
     ('Risks and dependencies', 'Risks to the programme, including harvest-now decrypt-later exposure of long-lived data, hard-to-change roots of trust, and suppliers without a date. Use the dependency model: a living inventory, product support and procurement hold up the rest.', [
        ('table', ['Risk', 'Likelihood', 'Impact', 'Owner (role)', 'Mitigation'], 4)]),
     ('Remediation plan', 'Actions grouped into what must happen before migration or onboarding, what can happen alongside it, and what can follow. Each action has an owner role, effort and a date.', [
        ('table', ['Action', 'Fixes refs', 'Owner (role)', 'Effort', 'Priority', 'Target date', 'Depends on'], 6)]),
     ('Handover and next steps', 'What is handed to the service and operations teams, and how.', [
        ('list', ['Findings register reviewed with each owner', 'Evidence pack indexed and stored under the agreed handling', 'Discovery scripts and the date and account used for each run recorded',
                  'Gate results and exceptions accepted by the Design Authority', 'Remediation actions in the delivery backlog with owners', 'Knowledge transfer session held and recorded', 'Date set to re-run discovery and re-check the gates'])]),
     ('Appendix A: evidence index', 'Every piece of evidence referenced in the report, where it is stored and when it was collected.', [('table', ['Evidence ref', 'Description', 'Collected (date)', 'Stored at'], 3)]),
     ('Appendix B: discovery commands run', 'The read-only commands run, when, where and with which account, so the work can be repeated.', [('table', ['Command', 'Run against', 'Date', 'Account (role)', 'Output ref'], 3)]),
    ]
def docx_report(D, SOURCES, NUM, path):
    from docx import Document
    from docx.shared import Pt, RGBColor
    doc = Document(); st = doc.styles['Normal']; st.font.name = 'Arial'; st.font.size = Pt(10.5)
    doc.core_properties.author = 'GOV Assured'; doc.core_properties.title = 'Post-quantum cryptography discovery and assessment report (template)'
    doc.add_heading('Post-quantum cryptography discovery and assessment report', 0)
    p = doc.add_paragraph(); r = p.add_run('Template. Replace the guidance in italics. ' + NOTE); r.italic = True; r.font.size = Pt(9)
    t = doc.add_table(rows=0, cols=2); t.style = 'Table Grid'
    for k in ['Organisation / service', 'Version', 'Date', 'Status (draft / final)', 'Handling marking', 'Prepared by (role)', 'Reviewed by (role)', 'Approved by (role)']:
        c = t.add_row().cells; c[0].text = k
    for n, (h, guide, parts) in enumerate(sections(D), 1):
        doc.add_heading(h if h.startswith('Appendix') else '%d. %s' % (n, h), 1)
        g = doc.add_paragraph(); gr = g.add_run(guide); gr.italic = True; gr.font.color.rgb = RGBColor(0x55, 0x55, 0x55)
        for kind, a, b in [(x[0], x[1], x[2] if len(x) > 2 else None) for x in parts]:
            if kind == 'para': doc.add_paragraph(a)
            elif kind == 'list':
                for x in a: doc.add_paragraph('\u2610 ' + x)
            else:
                rows = b if isinstance(b, list) else [''] * b
                tb = doc.add_table(rows=1, cols=len(a)); tb.style = 'Table Grid'
                for i, x in enumerate(a): tb.rows[0].cells[i].text = x; tb.rows[0].cells[i].paragraphs[0].runs[0].bold = True
                for x in rows: c = tb.add_row().cells; c[0].text = x
    doc.add_heading('Appendix C: sources', 1)
    for k, t_, u in SOURCES: doc.add_paragraph('S%d %s. %s' % (NUM[k], t_, u))
    doc.add_paragraph().add_run(DISC).font.size = Pt(8)
    doc.save(path)
def report_page(D, SOURCES, NUM, li):
    e = lambda s: html.escape(s, quote=True); body = []
    for n, (h, guide, parts) in enumerate(sections(D), 1):
        body.append('<section><h2>%s</h2><p class="guide">%s</p>' % (e(h if h.startswith('Appendix') else '%d. %s' % (n, h)), e(guide)))
        for x in parts:
            if x[0] == 'para': body.append('<p>%s</p>' % e(x[1]))
            elif x[0] == 'list': body.append('<ul class="tick">' + ''.join('<li>%s</li>' % e(i) for i in x[1]) + '</ul>')
            else:
                rows = x[2] if isinstance(x[2], list) else [''] * x[2]
                body.append('<table><thead><tr>' + ''.join('<th scope="col">%s</th>' % e(c) for c in x[1]) + '</tr></thead><tbody>' +
                            ''.join('<tr>' + ('<th scope="row">%s</th>' % e(r) if r else '<td></td>') + '<td></td>' * (len(x[1]) - 1) + '</tr>' for r in rows) + '</tbody></table>')
        body.append('</section>')
    dc = ''.join('<tr><th scope="row">%s</th><td></td></tr>' % e(k) for k in ['Organisation / service', 'Version', 'Date', 'Status (draft / final)', 'Handling marking', 'Prepared by (role)', 'Reviewed by (role)', 'Approved by (role)'])
    return f'''<!DOCTYPE html>
<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Assessment report template — Post-Quantum Cryptography Discovery &amp; Assessment | GOV Assured</title>
<meta name="description" content="Printable post-quantum cryptography assessment report template from the GOV Assured reference model, including any assessment recorded in this browser.">
<link rel="canonical" href="https://pqc.govassured.com/report"><meta name="theme-color" content="#021c17">
<meta property="og:type" content="website">
<meta property="og:site_name" content="GOV Assured">
<meta property="og:url" content="https://pqc.govassured.com/report">
<meta property="og:title" content="Assessment report template — Post-Quantum Cryptography Discovery &amp; Assessment | GOV Assured">
<meta property="og:description" content="Printable post-quantum cryptography assessment report template from the GOV Assured reference model.">
<meta property="og:image" content="https://pqc.govassured.com/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="GOV Assured post-quantum cryptography discovery and assessment, on a dark green field with the gold GOV Assured mark.">
<meta property="og:locale" content="en_GB">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="Assessment report template | GOV Assured PQC">
<meta name="twitter:description" content="Printable post-quantum cryptography assessment report template from the GOV Assured reference model.">
<meta name="twitter:image" content="https://pqc.govassured.com/og.png">
<link rel="icon" href="/favicon.ico?v=%%V:favicon.ico%%" sizes="48x48">
<link rel="icon" href="/favicon.svg?v=%%V:favicon.svg%%" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png?v=%%V:apple-touch-icon.png%%">
<link rel="stylesheet" href="/report.css?v=%%V:report.css%%">
</head><body>
<header><div class="ga-brandbar"><a class="ga-brandbar__home" href="https://www.govassured.com/"><img src="/ga-logo.png" width="95" height="30" alt="GOV Assured home"></a></div></header>
<main class="rep">
<div class="bar"><a href="/#toolkit">Back to the toolkit</a> <button type="button" id="printbtn">Print or save as PDF</button></div>
<h1>Post-quantum cryptography discovery and assessment report</h1>
<p class="guide">Template. Replace the guidance in italics with your own text. {e(NOTE)}</p>
<table class="dc"><caption>Document control</caption><tbody>{dc}</tbody></table>
{''.join(body)}
<div id="live-assess" hidden>
<h2>Assessment recorded in this browser</h2>
<p class="guide" id="live-intro"></p>
<table id="live-tbl"><thead><tr><th scope="col">Layer</th><th scope="col">Item</th><th scope="col">Recorded state</th></tr></thead><tbody></tbody></table>
<p id="live-sum"></p>
</div>
<footer><p>From the GOV Assured <a href="/">Post-Quantum Cryptography Discovery &amp; Assessment</a> reference model. Last reviewed 30 December 2026. Sources for the model are listed on the main page.</p>
<p class="disc">{e(DISC)}</p></footer>
</main>
<script src="/pqc-data.js?v=%%V:pqc-data.js%%"></script>
<script src="/report.js?v=%%V:report.js%%"></script>
</body></html>
'''
# ---------------- PowerShell ----------------
PARAMS = {'resource-group': 'ResourceGroupName', 'app-name': 'AppName', 'dns-server': 'DnsServer', 'dhcp-server': 'DhcpServer', 'rg': 'ResourceGroupName', 'workspace': 'WorkspaceName', 'connection': 'ConnectionName', 'vcenter': 'VCenter', 'domain': 'Domain', 'vault': 'VaultName', 'admin-url': 'AdminUrl'}
def fname(p): return 'Get-Pqc' + ''.join(w[:1].upper() + w[1:] for w in re.split(r'[^A-Za-z0-9]+', p['id']) if w)
def ps1(D, SOURCES, NUM):
    URL = {k: u for k, t, u in SOURCES}
    out = ['<#', '.SYNOPSIS', '  Read-only discovery commands from the GOV Assured Post-Quantum Cryptography Discovery & Assessment reference model.', '.DESCRIPTION',
           '  Dot-source this file to define the functions:   . .\\pqc-discovery-readonly.ps1', '  Nothing runs when the file is loaded. Each function only reads configuration',
           '  Run with a read-only account, agree it with the system owner first,',
           '  and keep the output as evidence with the date and the account used.', '  List the functions with:   Get-Command Get-Pqc*', '.NOTES',
           '  Needs the module named in each function (RSAT, Az, Microsoft Graph, PowerCLI). Microsoft Graph functions assume',
           '  Connect-MgGraph has been run with read-only scopes, for example Directory.Read.All and Policy.Read.All.',
           '  Az functions assume Connect-AzAccount with Reader access. Review every command before running it.', '#>', '']
    seen = set()
    for p in D['PS']:
        n = fname(p); assert n not in seen, n; seen.add(n)
        ph = []
        for m in re.findall(r'<([a-z-]+)>', p['cmd']):
            assert m in PARAMS, 'unknown placeholder ' + m
            if PARAMS[m] not in ph: ph.append(PARAMS[m])
        cmd = re.sub(r'(?<=\s)([\w.-]*)<([a-z-]+)>', lambda m: ('"%s$%s"' % (m.group(1), PARAMS[m.group(2)])) if m.group(1) else '$' + PARAMS[m.group(2)], p['cmd'])
        assert '<' not in re.sub(r'<#|#>', '', cmd) or '-lt' in cmd, n
        out += ['function %s {' % n, '  <#', '  .SYNOPSIS', '    %s (%s)' % (p['t'], p['g']), '  .NOTES', '    Module: %s' % p['mod']]
        if p.get('note'): out.append('    ' + p['note'])
        if p['ref']: out.append('    Reference: ' + URL[p['ref']])
        out += ['  #>', '  [CmdletBinding()]']
        if ph: out.append('  param(' + ', '.join('[Parameter(Mandatory)][string]$' + x for x in ph) + ')')
        else: out.append('  param()')
        out += ['  ' + l for l in cmd.split('\n')] + ['}', '']
    out.append('# ' + DISC)
    return '\n'.join(out) + '\n'
