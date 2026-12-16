"""Downloads for the Sentinel Data Ingestion Engineering app: connector and source register (XLSX + CSV),
data flow and runbook template (DOCX) and the KQL health and validation queries (.kql)."""
import csv, os
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.utils import get_column_letter
SEVN = {'C': 'Critical', 'H': 'High', 'M': 'Medium'}
TITLE = 'Sentinel Data Ingestion Engineering'
NOTE = ('Template from the GOV Assured Sentinel Data Ingestion Engineering reference model. Gate thresholds and severities are illustrative '
        'opening positions. Mark the completed file under your organisation\'s handling policy and keep sensitive environment detail out of shared copies.')
DISC = 'This is not a government website and is not affiliated with or endorsed by NCSC, the Cabinet Office or any UK government department.'
METHODS = ['Service-to-service connector', 'AMA (Azure VM)', 'AMA via Azure Arc', 'Log forwarder (CEF)', 'Log forwarder (syslog)', 'CCF connector', 'Azure Functions connector', 'Logs Ingestion API', 'Other']
PLANS = ['Analytics', 'Basic', 'Auxiliary / Lake']
STATUS = ['Requested', 'Approved', 'Building', 'Validating', 'Live', 'Degraded', 'Retired']
YN = ['Yes', 'No', 'Not applicable']
EXAMPLES = ['Microsoft Entra ID', 'Azure Activity', 'Microsoft 365 (Office 365)', 'Microsoft Defender XDR', 'Windows Security Events (domain controllers)',
            'Windows Security Events (member servers)', 'Linux syslog', 'Perimeter firewalls (CEF)', 'Internal firewalls (CEF)', 'DNS appliances', 'Web proxy', 'Third-party SaaS (CCF)']
def codes(refs, NUM): return ' '.join('S%d' % NUM[r] for r in refs)
REG_COLS = ['Source', 'Use case / detections supported', 'Source owner (role)', 'Connector owner (role)', 'Collection method', 'Connector or solution', 'Forwarder / path',
            'DCR name', 'Transformation (purpose)', 'Destination table', 'Table plan', 'Analytics retention (days)', 'Total retention (days)', 'Est. GB/day', 'Actual GB/day',
            'Credential / expiry date', 'Health check in place', 'Validated (date)', 'Runbook link', 'Status', 'Notes']
def build(D, SOURCES, NUM, out):
    with open(os.path.join(out, 'connector-register.csv'), 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.writer(f); w.writerow(REG_COLS)
        for e in EXAMPLES: w.writerow([e] + [''] * (len(REG_COLS) - 1))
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
    for line in [TITLE + ': connector and source register', '', NOTE, '', 'Sheets:',
                 'Register: one row per source, from request to live. Example source names are filled in; replace them with your own.',
                 'Checklist: every configuration check behind each item in the model, to tick off per source or per environment.',
                 'Gates: G1 to G6 with the conditions that block or warn.', 'Troubleshooting: the symptom-led playbook, as a starting point for runbooks.',
                 'Queries: the read-only KQL, Azure CLI, PowerShell and Linux commands.', 'Sources: the references behind the S-codes.', '', DISC]:
        ws.append([line])
    ws.column_dimensions['A'].width = 140; ws['A1'].font = Font(bold=True, size=14)
    ws = wb.create_sheet('Register'); n = 60
    sheet(ws, REG_COLS, [[e] for e in EXAMPLES], [28, 34, 18, 18, 22, 24, 22, 22, 24, 20, 14, 12, 12, 10, 10, 20, 12, 12, 20, 12, 30])
    dv(ws, 'E', METHODS, n); dv(ws, 'K', PLANS, n); dv(ws, 'Q', YN, n); dv(ws, 'T', STATUS, n)
    ws = wb.create_sheet('Checklist'); rows = []
    for L in D['X']['layers']:
        for i, it in enumerate(L['items']):
            for c in it['chk']: rows.append(['%s-%02d' % (L['id'][:3].upper(), i + 1), L['label'].title(), it['t'], SEVN[it['sev']], c, 'Not checked', '', codes(it['refs'], NUM)])
    sheet(ws, ['Ref', 'Layer', 'Item', 'Risk if absent', 'Check', 'Result', 'Evidence / notes', 'Sources'], rows, [9, 18, 30, 11, 70, 14, 40, 14])
    dv(ws, 'F', ['Not checked', 'Pass', 'Partial', 'Fail', 'Not applicable'], len(rows))
    ws = wb.create_sheet('Gates'); rows = []
    for gi, g in enumerate(D['X']['gates']):
        for cond, res in g['th']: rows.append(['G%d' % (gi + 1), g['t'], cond, res, 'Not assessed', ''])
    sheet(ws, ['Gate', 'Gate name', 'Condition', 'Illustrative outcome', 'Result', 'Notes'], rows, [7, 26, 60, 30, 14, 40]); dv(ws, 'E', ['Not assessed', 'Pass', 'Warn', 'Block'], len(rows))
    ws = wb.create_sheet('Troubleshooting')
    sheet(ws, ['Symptom', 'Signs', 'Check in this order', 'Likely causes', 'Fix', 'Who to involve', 'Queries', 'Sources'],
          [[t['t'], '\n'.join(t['signs']), '\n'.join('%d. %s' % (i + 1, x) for i, x in enumerate(t['steps'])), '\n'.join(t['causes']), '\n'.join(t['fix']), '\n'.join(t['who']), ', '.join(t['ps']), codes(t['refs'], NUM)] for t in D['TSB']],
          [26, 34, 60, 34, 40, 30, 22, 14])
    ws = wb.create_sheet('Queries')
    sheet(ws, ['Id', 'Group', 'Purpose', 'Language / tool', 'Query or command (read-only)', 'Note', 'Source'],
          [[p['id'], p['g'], p['t'], p['mod'], p['cmd'], p.get('note', ''), ('S%d' % NUM[p['ref']]) if p['ref'] else ''] for p in D['PS']], [12, 14, 34, 22, 90, 40, 8])
    ws = wb.create_sheet('Sources')
    sheet(ws, ['Code', 'Title', 'URL'], [['S%d' % NUM[k], t, u] for k, t, u in SOURCES], [7, 70, 100])
    wb.properties.creator = 'GOV Assured'; wb.properties.title = TITLE + ' connector and source register'
    wb.save(os.path.join(out, 'connector-register.xlsx'))
    runbook_docx(D, SOURCES, NUM, os.path.join(out, 'data-flow-and-runbook-template.docx'))
    open(os.path.join(out, 'sentinel-ingestion-queries.kql'), 'w', encoding='utf-8').write(kql(D, SOURCES, NUM))
SECTIONS = [
 ('Source summary', 'What the source is, why it is collected and who owns it. One document per source or per source type.',
  [('table', ['Field', 'Value'], ['Source name', 'Use case and detections supported', 'Source owner (role)', 'Connector owner (role)', 'Approval reference (gate G1)', 'Status'])]),
 ('Data flow', 'Draw the path from the source to the workspace and describe each hop. Show every device, forwarder, proxy and endpoint the data passes through.',
  [('table', ['Hop', 'Component', 'Address / endpoint (generic in shared copies)', 'Protocol and port', 'Owner (role)'], ['1 Source', '2 Collector (agent, forwarder, connector)', '3 Network path (proxy, firewall, private link)', '4 DCE / DCR', '5 Workspace table'])]),
 ('Connector and agent configuration', 'Record exactly what is configured, so it can be rebuilt from this page or from the linked template.',
  [('table', ['Setting', 'Value'], ['Content hub solution and version', 'Connector and log types selected', 'Agent / extension version', 'Arc resource group (non-Azure machines)', 'Identity used (managed identity or app registration)', 'Credential expiry date', 'Template / repository link'])]),
 ('Data collection rule and transformation', 'The DCR that applies, its filter and any transformation, and why.',
  [('table', ['Setting', 'Value'], ['DCR name', 'Associated machines or scope', 'Event set / XPath / facilities and levels', 'Transformation KQL and purpose', 'Destination table', 'Table plan', 'Analytics retention / total retention'])]),
 ('Validation record', 'Evidence that the data is right (gate G3). Generate the test event with the system owner\'s agreement.',
  [('table', ['Check', 'Query used', 'Result', 'Date', 'By (role)'], ['Test event found in table', 'Key fields populated', 'Latency (p95)', 'No duplicates', 'Parser / sample detection works'])]),
 ('Health monitoring', 'How a failure will be noticed (gate G4).',
  [('table', ['Monitor', 'Threshold', 'Alert rule name', 'Routed to'], ['Connector health (SentinelHealth)', 'Last record in table', 'Agent heartbeat', 'Volume drop / spike', 'Operation table errors'])]),
 ('Troubleshooting runbook', 'Steps for the failures most likely for this source. Start from the Troubleshooting tab of the model and add what is specific to this source.',
  [('table', ['Symptom', 'Checks in order', 'Likely causes', 'Fix', 'Escalate to (role)'], 4)]),
 ('Contacts and responsibilities', 'Who to contact for each part of the flow, by role. Avoid personal names in shared copies.',
  [('table', ['Part of the flow', 'Team / role', 'How to raise a request', 'Support hours'], ['Source system', 'Network and firewall', 'Server / forwarder platform', 'Supplier', 'Security operations'])]),
 ('Change log', 'Every change to this source\'s collection, with the change record.',
  [('table', ['Date', 'Change', 'Change record', 'Validated after change (yes / no)'], 4)]),
]
def runbook_docx(D, SOURCES, NUM, path):
    from docx import Document
    from docx.shared import Pt, RGBColor
    doc = Document(); st = doc.styles['Normal']; st.font.name = 'Arial'; st.font.size = Pt(10.5)
    doc.core_properties.author = 'GOV Assured'; doc.core_properties.title = 'Sentinel source data flow and runbook (template)'
    doc.add_heading('Sentinel source: data flow and runbook', 0)
    p = doc.add_paragraph(); r = p.add_run('Template. Replace the guidance in italics. ' + NOTE); r.italic = True; r.font.size = Pt(9)
    t = doc.add_table(rows=0, cols=2); t.style = 'Table Grid'
    for k in ['Source', 'Version', 'Date', 'Handling marking', 'Prepared by (role)', 'Reviewed by (role)']:
        c = t.add_row().cells; c[0].text = k
    for n, (h, guide, parts) in enumerate(SECTIONS, 1):
        doc.add_heading('%d. %s' % (n, h), 1)
        g = doc.add_paragraph(); gr = g.add_run(guide); gr.italic = True; gr.font.color.rgb = RGBColor(0x55, 0x55, 0x55)
        for kind, a, b in parts:
            rows = b if isinstance(b, list) else [''] * b
            tb = doc.add_table(rows=1, cols=len(a)); tb.style = 'Table Grid'
            for i, x in enumerate(a): tb.rows[0].cells[i].text = x; tb.rows[0].cells[i].paragraphs[0].runs[0].bold = True
            for x in rows: c = tb.add_row().cells; c[0].text = x
    doc.add_heading('Appendix: sources', 1)
    for k, t_, u in SOURCES: doc.add_paragraph('S%d %s. %s' % (NUM[k], t_, u))
    doc.add_paragraph().add_run(DISC).font.size = Pt(8)
    doc.save(path)
def kql(D, SOURCES, NUM):
    URL = {k: u for k, t, u in SOURCES}
    out = ['// Read-only KQL from the GOV Assured Sentinel Data Ingestion Engineering reference model.',
           '// Each query only reads data. Run them in Log Analytics or Advanced hunting, or use them as the basis for alert rules.', '']
    for p in D['PS']:
        if p['lang'] != 'KQL': continue
        out += ['// ---- %s (%s)' % (p['t'], p['g'])]
        if p.get('note'): out.append('// ' + p['note'])
        if p['ref']: out.append('// Reference: ' + URL[p['ref']])
        out += [p['cmd'], '']
    out.append('// ' + DISC)
    return '\n'.join(out) + '\n'
