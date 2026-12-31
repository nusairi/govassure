// Headless checks of the site. Usage: node tools/test.js [base]  (default http://127.0.0.1:8132 = tools/serve.py)
// Needs playwright-core (or PLAYWRIGHT_CORE=/path), Chrome (CHROME=/path) and axe-core (tools/node_modules or AXE_CORE=/path/axe.min.js).
// Pages and status, brand link, every clickable item opens its detail, process nodes and scenarios, dependency nodes,
// as-is/to-be sync, tabs by keyboard, focus visible, axe (0 violations) at desktop and mobile, CSP violations, console errors,
// allowed outbound links, downloads. Writes screenshots to shots/.
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const fs = require('fs'), path = require('path');
const axe = require('./axe'); axe.load();
const BASE = process.argv[2] || 'http://127.0.0.1:8132';
const SHOTS = path.join(__dirname, '..', 'shots'); fs.mkdirSync(SHOTS, { recursive: true });
const ALLOWED_OUT = [/^https:\/\/www\.nist\.gov\/news-events\/news\/2026\/12\/usg-follow-joint-statement-post-quantum-cryptography$/, /^https:\/\/www\.ncsc\.gov\.uk\/news\/statement-on-algorithms-requiring-post-quantum-cryptography-migration$/, /^https:\/\/github\.com\/nusairi\/govassure\/?$/, /^https:\/\/www\.linkedin\.com\/company\/102617034\/?$/, /^https:\/\/www\.youtube\.com\/watch\?v=rTM95-gZtOs$/, /^https:\/\/questions-statements\.parliament\.uk\/written-questions\/detail\/2026-12-03\/49242\/?$/];
const R = { pages: {}, cells: 0, modalsChecked: 0, gates: 0, phases: 0, bpmnNodes: 0, scenarios: 0, depNodes: 0, tabs: {}, axe: {}, links: {}, downloads: {}, fails: [] };
const fail = m => R.fails.push(m);
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  async function page(w, h, bypass) {
    const ctx = await b.newContext({ viewport: { width: w || 1440, height: h || 900 }, bypassCSP: !!bypass, permissions: ['clipboard-read', 'clipboard-write'] });
    const p = await ctx.newPage(); p.errs = []; p.csp = [];
    await p.addInitScript(() => document.addEventListener('securitypolicyviolation', e => { (window.__csp = window.__csp || []).push(e.violatedDirective + ' ' + e.blockedURI); }));
    p.on('console', m => { if (m.type() === 'error' && !/no-such-page/.test(p.url())) p.errs.push(m.text()); if (/Content Security Policy/i.test(m.text())) p.csp.push(m.text()); });
    p.on('pageerror', e => p.errs.push(String(e)));
    p.on('requestfailed', r => p.errs.push('requestfailed ' + r.url()));
    return p;
  }
  async function go(p, name, url, status) {
    const resp = await p.goto(BASE + url, { waitUntil: 'networkidle' }); await p.waitForTimeout(300);
    const i = await p.evaluate(() => ({ title: document.title, brand: (document.querySelector('.ga-brandbar a') || {}).href, img: (document.querySelector('.ga-brandbar img') || {}).naturalWidth > 0,
      disc: (document.body.innerText.match(/This is not a government website/g) || []).length, csp: window.__csp || [],
      csph: null }));
    const hdr = resp.headers()['content-security-policy'] || '';
    R.pages[name] = { status: resp.status(), title: i.title, disclaimerCount: i.disc, cspHeader: /script-src 'self';/.test(hdr) && /style-src 'self';/.test(hdr) && /connect-src 'self'/.test(hdr) };
    if (resp.status() !== status) fail(name + ' status ' + resp.status());
    if (i.brand !== 'https://www.govassured.com/') fail(name + ' brand link ' + i.brand);
    if (!i.img) fail(name + ' logo');
    if (i.disc !== 1) fail(name + ' disclaimer count ' + i.disc);
    if (!R.pages[name].cspHeader) fail(name + ' CSP header not strict: ' + hdr);
  }
  async function linkCheck(p, name) {
    const ls = await p.$$eval('a[href]', as => as.map(a => ({ h: a.href, t: a.getAttribute('target'), r: a.getAttribute('rel') || '', src: !!a.closest('.srclist'), news: !!a.closest('.intro-news') })));
    const out = { internal: 0, govassured: 0, allowed: [], sources: 0, news: 0 };
    for (const l of ls) {
      const u = new URL(l.h);
      if (u.origin === new URL(BASE).origin) { out.internal++; continue; }
      if (/(^|\.)govassured\.com$/.test(u.hostname)) { out.govassured++; if (l.t) fail(name + ' govassured link opens new tab ' + l.h); continue; }
      const okAttrs = l.t === '_blank' && /\bnoopener\b/.test(l.r) && /\bnoreferrer\b/.test(l.r);
      if (!okAttrs) fail(name + ' outside link attrs ' + l.h);
      if (l.src) { out.sources++; continue; }
      if (l.news) { out.news = (out.news || 0) + 1; continue; }
      if (!ALLOWED_OUT.some(r => r.test(l.h))) fail(name + ' outside link not allowed ' + l.h); else out.allowed.push(l.h);
    }
    R.links[name] = out;
  }
  const p = await page();
  await go(p, 'index', '/', 200); await linkCheck(p, 'index');
  const intro = await p.evaluate(() => ({
    tab: document.getElementById('tab-intro') && document.getElementById('tab-intro').getAttribute('aria-selected'),
    vis: document.getElementById('view-intro') && !document.getElementById('view-intro').hidden,
    why: !!document.getElementById('why-h'),
    what: !!document.getElementById('what-h'),
    when: !!document.getElementById('when-h'),
    first: !!document.getElementById('first-steps'),
    svgs: [...document.querySelectorAll('#view-intro svg.intro-svg')].map(s => (s.querySelector('title') || {}).textContent || ''),
    gifs: document.querySelectorAll('#view-intro img[src*=".gif"], #view-intro img[src*="intro-"]').length,
    beats: document.querySelectorAll('#view-intro ol.beats').length,
    news: !!document.getElementById('pqc-news'),
    newsRows: document.querySelectorAll('#pqc-news a.pn-row').length,
    newsVisible: document.querySelectorAll('#pqc-news .pn-body > a.pn-row').length,
    newsMore: (document.querySelector('#pqc-news details.pn-more summary') || {}).textContent || '',
    reviewed: (document.querySelector('#pqc-news .pn-reviewed') || {}).textContent || '',
    stale: /\b(today|yesterday|\d+\s+days?\s+ago)\b/i.test((document.querySelector('#pqc-news') || {}).innerText || ''),
    estateHidden: !!document.getElementById('view-model').hidden,
    toolkitCta: !!document.querySelector('#view-intro a.intro-cta[href="#toolkit"]'),
    lifeCta: !!document.querySelector('#view-intro a.intro-cta[href="#lifecycle"]'),
    og: !!document.querySelector('meta[property="og:image"][content="https://pqc.govassured.com/og.png"]'),
    tw: (document.querySelector('meta[name="twitter:card"]') || {}).content || ''
  }));
  function documentHasQuickStart(i){ return i.toolkitCta && i.lifeCta; }
  R.intro = { tab: intro.tab, vis: intro.vis, svgs: intro.svgs.length, news: intro.newsRows, visible: intro.newsVisible };
  if (intro.tab !== 'true' || !intro.vis || !intro.estateHidden) fail('default tab is not Intro');
  if (!intro.why || !intro.what || !intro.when) fail('intro missing Why/What/When headings');
  if (!intro.first) fail('intro missing What should I do first');
  if (intro.svgs.length !== 3) fail('intro svg count ' + intro.svgs.length);
  if (intro.svgs.some(t => !t)) fail('intro svg missing title');
  if (intro.gifs) fail('intro still has raster images');
  if (intro.beats !== 3) fail('intro beat captions ' + intro.beats);
  if (!intro.news || intro.newsRows < 8 || intro.newsVisible < 3 || intro.newsVisible > 5) fail('intro news panel ' + JSON.stringify({rows: intro.newsRows, vis: intro.newsVisible}));
  const order = await p.evaluate(() => {
    const rows = [...document.querySelectorAll('#pqc-news a.pn-row')];
    const kinds = rows.map(a => a.getAttribute('data-kind') || '');
    const firstVendor = kinds.indexOf('vendor');
    const officialAfter = firstVendor >= 0 && kinds.slice(firstVendor).includes('official');
    return { kinds: kinds.slice(0, 4), officialAfter, rows: rows.length, six: ['bankofcanada.ca', 'cyber.gc.ca', 'ncsc.govt.nz', 'cyber.gov.au/blog/acting-now', 'cyber.gov.au/blog/ai-and-the-future', 'post-quantum-questions-ask-your-vendors'].every(part => rows.some(a => a.href.includes(part))) };
  });
  R.newsOrder = order;
  if (order.officialAfter || order.kinds.some(k => k !== 'official') || !order.six) fail('intro news order ' + JSON.stringify(order));
  const industry = await p.evaluate(() => {
    const heads = [...document.querySelectorAll('#pqc-news .pn-industry')];
    const firstVendor = document.querySelector('#pqc-news a.pn-row[data-kind="vendor"]');
    const before = firstVendor && firstVendor.previousElementSibling;
    const more = (document.querySelector('#pqc-news details.pn-more summary') || {}).textContent || '';
    const rows = document.querySelectorAll('#pqc-news a.pn-row').length;
    return {
      count: heads.length,
      text: heads[0] ? heads[0].textContent : '',
      tag: heads[0] ? heads[0].tagName : '',
      beforeVendor: !!(before && before.classList.contains('pn-industry')),
      inMore: !!(heads[0] && heads[0].closest('details.pn-more')),
      rows,
      more,
      counted: heads.some(h => h.matches('a.pn-row'))
    };
  });
  R.industryHeading = industry;
  if (industry.count !== 1 || industry.text !== 'Industry news' || industry.tag !== 'H3' || !industry.beforeVendor || industry.counted || !industry.more.includes('(' + industry.rows + ')')) fail('industry heading ' + JSON.stringify(industry));
  if (!/▸ View all news \(\d+\)/.test(intro.newsMore)) fail('intro news expander ' + intro.newsMore);
  if (!/Last reviewed 30 December 2026/.test(intro.reviewed)) fail('intro news last reviewed ' + intro.reviewed);
  if (!documentHasQuickStart(intro)) fail('intro missing quick-start links');
  if (intro.stale) fail('intro news has stale relative dates');
  if (!intro.og || intro.tw !== 'summary_large_image') fail('index missing Open Graph or Twitter card metadata');
  await p.screenshot({ path: path.join(SHOTS, '00-intro.png'), fullPage: true });
  // estate map
  await p.goto(BASE + '/#estate', { waitUntil: 'networkidle' }); await p.waitForTimeout(200);
  if (!(await p.evaluate(() => !document.getElementById('view-model').hidden))) fail('estate tab not visible');
  await p.screenshot({ path: path.join(SHOTS, '01-estate-map.png'), fullPage: true });
  // every clickable cell in the estate map opens the detail panel with content
  const cells = await p.$$eval('#view-model .cell[data-i]', e => e.length); R.cells = cells;
  if (cells !== 24 + 7 + 7) fail('cell count ' + cells);
  for (let i = 0; i < cells; i++) {
    await p.click(`#view-model .cell[data-i] >> nth=${i}`); await p.waitForTimeout(60);
    const m = await p.evaluate(() => ({ on: document.getElementById('back').classList.contains('on'), t: document.getElementById('mtitle').textContent, kind: document.getElementById('mkind').textContent,
      chk: document.querySelectorAll('#mchk li').length, ev: document.querySelectorAll('#mev li').length, gap: document.querySelectorAll('#mgap li').length, fix: document.querySelectorAll('#mfix li').length,
      risk: document.getElementById('mrisk').textContent.length, refs: [...document.querySelectorAll('#mrefs a')].map(a => a.getAttribute('href')), ps: document.querySelectorAll('#mps .cmd').length,
      th: document.querySelectorAll('#mth tr').length, focus: document.activeElement && document.activeElement.id }));
    const isItem = /^Estate map/.test(m.kind), isGate = /^Readiness gate/.test(m.kind);
    if (!m.on || !m.t || !m.chk || !m.risk || !m.refs.length) fail('modal ' + i + ' ' + m.t);
    if (isItem && (!m.ev || !m.gap || !m.fix || !m.ps)) fail('item modal incomplete ' + m.t);
    if (isGate) { R.gates++; if (!m.th) fail('gate thresholds ' + m.t); } else if (!isItem) R.phases++;
    if (m.refs.some(h => !/^#src-\d+$/.test(h))) fail('ref href ' + m.t);
    if (m.focus !== 'close') fail('focus not on close in ' + m.t);
    if (i === 0) { await p.screenshot({ path: path.join(SHOTS, '02-item-detail-panel.png') });
      await p.evaluate(() => { const m = document.getElementById('modal'); m.scrollTop = m.scrollHeight; }); await p.waitForTimeout(80);
      await p.screenshot({ path: path.join(SHOTS, '02b-item-detail-risk-and-commands.png') }); }
    await p.keyboard.press('Escape'); await p.waitForTimeout(40);
    R.modalsChecked++;
  }
  // focus returns to the original cell after following the gate link inside an item dialog
  { const idx = await p.$$eval('#view-model .cell.item', cs => cs.findIndex(c => c.dataset.i && true)); await p.goto(BASE + '/#estate', { waitUntil: 'networkidle' });
    const cell = p.locator('#view-model .cell.item').nth(0); await cell.focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(50);
    if (await p.isVisible('#mgate')) { await p.click('#mgate'); await p.waitForTimeout(50); }
    await p.keyboard.press('Escape'); await p.waitForTimeout(50);
    R.itemFocusReturn = await p.evaluate(() => document.activeElement === document.querySelectorAll('#view-model .cell.item')[0]);
    if (!R.itemFocusReturn) fail('item dialog gate link loses focus'); }
  // a reference link inside the modal goes to the Sources list
  await p.click('#view-model .cell[data-i] >> nth=0'); await p.click('#mrefs a >> nth=0'); await p.waitForTimeout(200);
  const tgt = await p.evaluate(() => ({ open: document.getElementById('sources').open, hash: location.hash, modal: document.getElementById('back').classList.contains('on') }));
  if (tgt.modal || !/^#src-\d+$/.test(tgt.hash)) fail('ref link navigation ' + JSON.stringify(tgt));
  R.refNav = tgt;
  await p.goto(BASE + '/#estate', { waitUntil: 'networkidle' });
  // colour toggles
  await p.click('#v-risk'); if (!(await p.evaluate(() => document.body.classList.contains('risk')))) fail('risk toggle');
  await p.screenshot({ path: path.join(SHOTS, '03-risk-if-not-implemented.png'), fullPage: false, clip: { x: 0, y: 0, width: 1440, height: 1500 } }).catch(async () => p.screenshot({ path: path.join(SHOTS, '03-risk-if-not-implemented.png') }));
  await p.click('#v-state'); await p.click('#m-asis');
  const asis = await p.evaluate(() => [document.getElementById('mode-sum').textContent, document.querySelectorAll('.cell.item[data-st="gap"]').length]);
  await p.locator('#planes').scrollIntoViewIfNeeded(); await p.waitForTimeout(100);
  await p.screenshot({ path: path.join(SHOTS, '04-estate-as-is.png') });
  await p.click('#m-tobe');
  const tobe = await p.evaluate(() => [document.getElementById('mode-sum').textContent, document.querySelectorAll('.cell.item[data-st="ok"]').length, document.getElementById('dmodeB').getAttribute('aria-pressed')]);
  await p.screenshot({ path: path.join(SHOTS, '05-estate-to-be.png') });
  R.asisTobe = { asis, tobe }; if (!asis[1] || tobe[1] !== 24 || tobe[2] !== 'true') fail('as-is/to-be sync ' + JSON.stringify(R.asisTobe));
  await p.click('#m-asis'); await p.click('#v-tool');
  // tabs with the keyboard
  await p.focus('#tab-intro');
  for (const [id, view] of [['tab-model', 'view-model'], ['tab-news', 'view-news'], ['tab-life', 'view-life'], ['tab-dep', 'view-dep'], ['tab-state', 'view-state'], ['tab-kit', 'view-kit']]) {
    await p.keyboard.press('ArrowRight'); await p.waitForTimeout(100);
    const s = await p.evaluate(([id, view]) => ({ focus: document.activeElement.id, sel: document.getElementById(id).getAttribute('aria-selected'), vis: !document.getElementById(view).hidden, hash: location.hash }), [id, view]);
    R.tabs[id] = s; if (s.focus !== id || s.sel !== 'true' || !s.vis) fail('keyboard tab ' + id);
  }
  // visible focus ring on a cell
  await p.goto(BASE + '/#estate', { waitUntil: 'networkidle' });
  await p.focus('#view-model .cell.item'); await p.keyboard.press('Tab'); await p.keyboard.press('Shift+Tab');
  const ring = await p.evaluate(() => { const s = getComputedStyle(document.activeElement); return s.outlineStyle + ' ' + s.outlineWidth; });
  R.focusRing = ring; if (/none|0px/.test(ring)) fail('focus ring ' + ring);
  await p.keyboard.press('Enter'); await p.waitForTimeout(80);
  if (!(await p.evaluate(() => document.getElementById('back').classList.contains('on')))) fail('Enter does not open modal');
  await p.keyboard.press('Escape');
  // lifecycle + process view (#process remains an alias)
  await p.goto(BASE + '/#lifecycle', { waitUntil: 'networkidle' }); await p.waitForTimeout(200);
  const life = await p.evaluate(() => ({
    vis: !document.getElementById('view-life').hidden,
    steps: document.querySelectorAll('#life-app .life-step').length,
    detail: (document.getElementById('life-detail') || {}).innerText || '',
    aliasHashNeeded: true
  }));
  R.lifecycle = { steps: life.steps, vis: life.vis };
  if (!life.vis) fail('lifecycle tab not visible');
  if (life.steps !== 9) fail('lifecycle stages ' + life.steps);
  if (!/outer limits/i.test(life.detail) || !/suggested planning horizon/i.test(life.detail)) fail('lifecycle missing outer-limits / community horizon');
  await p.screenshot({ path: path.join(SHOTS, '18-lifecycle.png'), fullPage: true });
  await p.goto(BASE + '/#process', { waitUntil: 'networkidle' }); await p.waitForTimeout(200);
  if (!(await p.evaluate(() => !document.getElementById('view-life').hidden))) fail('#process alias did not open lifecycle');
  await p.locator('#life-process').scrollIntoViewIfNeeded();
  await p.screenshot({ path: path.join(SHOTS, '06-process-bpmn.png'), fullPage: true });
  const bn = await p.$$eval('#bpmn .bnode', e => e.length); R.bpmnNodes = bn;
  for (let i = 0; i < bn; i++) {
    await p.click(`#bpmn .bnode >> nth=${i}`, { force: true }); await p.waitForTimeout(30);
    const t = await p.$eval('#d-title', e => e.textContent); if (!t) fail('bpmn node ' + i);
  }
  const g2 = await p.$$eval('#bpmn .bnode', ns => ns.findIndex(n => n.getAttribute('data-id') === 'G2'));
  if (g2 < 0) fail('no start-now TLS gateway');
  else { await p.click(`#bpmn .bnode >> nth=${g2}`, { force: true }); await p.waitForTimeout(80);
    R.actNowGate = await p.$eval('#d-title', e => e.textContent);
    await p.screenshot({ path: path.join(SHOTS, '07-process-start-now-tls.png'), fullPage: true });
    if (await p.isVisible('#d-link')) { await p.click('#d-link'); await p.waitForTimeout(80); const t = await p.$eval('#mtitle', e => e.textContent); R.actNowGateModal = t; if (!/Act-now TLS|Start-now TLS/.test(t)) fail('gate link from process ' + t); await p.keyboard.press('Escape'); } else fail('no gate link for start-now TLS gateway'); }
  const sc = await p.$$eval('#scen button', e => e.length); R.scenarios = sc;
  for (let i = 0; i < sc; i++) { await p.click(`#scen button >> nth=${i}`); await p.waitForTimeout(120); }
  await p.screenshot({ path: path.join(SHOTS, '08-process-scenario.png'), fullPage: true });
  // dependency model
  await p.setViewportSize({ width: 1440, height: 1450 });
  await p.goto(BASE + '/#dependency', { waitUntil: 'networkidle' }); await p.waitForTimeout(300);
  const depShot = async f => { await p.evaluate(() => window.scrollTo(0, document.getElementById('view-dep').getBoundingClientRect().top + window.scrollY - 8)); await p.waitForTimeout(100); await p.screenshot({ path: path.join(SHOTS, f) }); };
  await depShot('09-dependency-as-is.png');
  const dn = await p.$$eval('#dsvg .dnode', e => e.length); R.depNodes = dn;
  for (let i = 0; i < dn; i++) {
    await p.locator('#dsvg .dnode').nth(i).focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(30);
    const m = await p.evaluate(() => ({ on: document.getElementById('dback').classList.contains('on'), t: document.getElementById('dm-title').textContent }));
    if (!m.on || !m.t) fail('dep node ' + i);
    if (/living cryptographic inventory|TLS 1\.3 on internet-facing|Cryptographic agility/i.test(m.t)) { if (!R.depDetailShot) { await p.screenshot({ path: path.join(SHOTS, '10-dependency-detail.png') }); R.depDetailShot = m.t; } }
    await p.keyboard.press('Escape'); await p.waitForTimeout(20);
  }
  // focus returns to the original diagram box after drilling down through Depends on / Needed by
  await p.locator('#dsvg .dnode').nth(7).focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(50);
  await p.click('#dm-deps .deplink >> nth=0'); await p.waitForTimeout(50); await p.click('#dm-users .deplink >> nth=0'); await p.waitForTimeout(50);
  await p.keyboard.press('Escape'); await p.waitForTimeout(50);
  R.depFocusReturn = await p.evaluate(() => { const a = document.activeElement; return !!(a && a.classList && a.classList.contains('dnode') && a.isConnected) && a === document.querySelectorAll('#dsvg .dnode')[7]; });
  if (!R.depFocusReturn) fail('dependency drill-down loses focus');
  const before = await p.$eval('#dtop', e => e.textContent);
  await p.click('#dmodeB'); await p.waitForTimeout(150);
  const after = await p.$eval('#dtop', e => e.textContent);
  R.depTop = { asis: before, tobe: after }; if (before === after) fail('dependency to-be did not change');
  const syncd = await p.evaluate(() => document.getElementById('m-tobe').getAttribute('aria-pressed')); if (syncd !== 'true') fail('dep toggle not synced to estate');
  await depShot('11-dependency-to-be.png'); await p.setViewportSize({ width: 1440, height: 900 });
  // current vs target
  await p.goto(BASE + '/#current-vs-target', { waitUntil: 'networkidle' }); await p.waitForTimeout(200);
  const rows = await p.$$eval('#statebody tbody tr', e => e.length); R.stateRows = rows; if (rows !== 24) fail('state rows ' + rows);
  await p.screenshot({ path: path.join(SHOTS, '12-current-vs-target.png'), fullPage: true });
  await p.click('#statebody .detbtn >> nth=0'); await p.waitForTimeout(80);
  if (!(await p.evaluate(() => document.getElementById('back').classList.contains('on')))) fail('detail button in table'); await p.keyboard.press('Escape');
  // toolkit + downloads + copy
  await p.goto(BASE + '/#toolkit', { waitUntil: 'networkidle' }); await p.waitForTimeout(200);
  await p.click('#kitcmds .copy >> nth=0'); await p.waitForTimeout(100);
  R.copy = await p.$eval('#kitcmds .copy', e => e.textContent);
  const clip = await p.evaluate(() => navigator.clipboard.readText().catch(() => ''));
  if (!/Get-TlsCipherSuite/.test(clip)) fail('copy to clipboard: ' + clip.slice(0, 80));
  R.commandsShown = await p.$$eval('#kitcmds .cmd', e => e.length); if (R.commandsShown !== 12) fail('commands shown ' + R.commandsShown);
  // self-assessment in this browser (localStorage only)
  await p.evaluate(() => localStorage.removeItem('ga-pqc-assess-v1'));
  await p.goto(BASE + '/#toolkit', { waitUntil: 'networkidle' }); await p.waitForTimeout(150);
  const assessBtn = p.locator('#assess-list .abtn').first();
  await assessBtn.focus();
  await assessBtn.click(); await p.waitForTimeout(80);
  const assessAfter = await p.evaluate(() => ({
    stored: Object.keys(JSON.parse(localStorage.getItem('ga-pqc-assess-v1')||'{}')).length,
    sum: (document.getElementById('assess-sum') || {}).textContent || '',
    focusId: document.activeElement && document.activeElement.dataset && document.activeElement.dataset.id,
    example: document.querySelectorAll('#assess-list .aexlab:not([hidden])').length,
    recorded: document.querySelectorAll('#assess-list li.arec').length
  }));
  R.assessStored = assessAfter.stored;
  if (assessAfter.stored !== 1) fail('assessment did not store one item');
  if (!/^Recorded: 1 of 24 items/.test(assessAfter.sum) || /Your recorded assessment/.test(assessAfter.sum)) fail('assessment summary mixed illustrative defaults: ' + assessAfter.sum);
  if (!assessAfter.focusId) fail('assessment click lost keyboard focus');
  if (assessAfter.recorded !== 1 || assessAfter.example !== 23) fail('unrecorded items not distinct ' + JSON.stringify(assessAfter));
  await assessBtn.click(); await p.waitForTimeout(80);
  const assessCleared = await p.evaluate(() => ({
    stored: Object.keys(JSON.parse(localStorage.getItem('ga-pqc-assess-v1')||'{}')).length,
    sum: (document.getElementById('assess-sum') || {}).textContent || '',
    focus: document.activeElement && document.activeElement.classList.contains('abtn')
  }));
  if (assessCleared.stored !== 0) fail('second click did not clear the rating');
  if (!/Illustrative example/.test(assessCleared.sum)) fail('cleared summary ' + assessCleared.sum);
  if (!assessCleared.focus) fail('clearing a rating lost keyboard focus');
  await assessBtn.click(); await p.waitForTimeout(50);
  await p.screenshot({ path: path.join(SHOTS, '13-toolkit.png'), fullPage: true });
  await p.goto(BASE + '/#guidance', { waitUntil: 'networkidle' }); await p.waitForTimeout(200);
  const news = await p.evaluate(() => ({ vis: !document.getElementById('view-news').hidden, text: document.getElementById('view-news').innerText }));
  R.guidance = { visible: news.vis, hasDate: /30 December 2026/.test(news.text), hasYears: /2028/.test(news.text) && /2031/.test(news.text) && /2035/.test(news.text), hasOuterLimits: /outer limits/i.test(news.text) && /reaffirmed/i.test(news.text), hasCommunityHorizon: /suggested planning horizon/i.test(news.text) && /not an official deadline/i.test(news.text), hasActNow: /act now/i.test(news.text) && /accelerate/i.test(news.text), hasDiscoveriesInUse: /impact the security of some cryptographic systems currently in use/i.test(news.text), mentionsUnpublished: /not yet published|has not published|had not been published/i.test(news.text) };
  if (!news.vis) fail('guidance tab not visible');
  if (!R.guidance.hasDate) fail('guidance missing last-reviewed date');
  if (!R.guidance.hasYears) fail('guidance missing official UK years');
  if (!R.guidance.hasOuterLimits) fail('guidance missing outer-limits / reaffirmed framing');
  if (!R.guidance.hasCommunityHorizon) fail('guidance missing community planning horizon label');
  if (!R.guidance.hasActNow) fail('guidance missing act-now framing');
  if (!R.guidance.hasDiscoveriesInUse) fail('guidance missing currently-in-use discoveries wording');
  if (!R.guidance.mentionsUnpublished) fail('guidance missing unpublished NIST timeline');
  if (/have not named the algorithms|algorithm names that official sources have not published/i.test(news.text)) fail('guidance still says algorithms were not named');
  if (!/DSA \(Digital Signature Algorithm\)/.test(news.text) || !/\(IKE\) groups 22, 23 and 24/.test(news.text) || !/does not change the calculus on PQC migration/.test(news.text) || !/1 January 2031/.test(news.text)) fail('guidance missing 30 December algorithm statement');
  await p.screenshot({ path: path.join(SHOTS, '17-latest-guidance.png'), fullPage: true });
  for (const href of await p.$$eval('.dlcard', as => as.map(a => a.getAttribute('href')))) {
    const r = await p.request.get(BASE + href); const body = await r.body();
    R.downloads[href] = { status: r.status(), type: r.headers()['content-type'], bytes: body.length };
    if (r.status() !== 200 || body.length < 200) fail('download ' + href + ' ' + body.length);
  }
  // console + CSP on the main page after all that use
  const csp = await p.evaluate(() => window.__csp || []);
  R.pages.index.consoleErrors = p.errs.slice(); R.pages.index.cspViolations = csp.concat(p.csp);
  if (p.errs.length) fail('console errors: ' + p.errs.join(' | '));
  if (csp.length || p.csp.length) fail('CSP violations');
  // production indexing: no noindex anywhere except the 404 page; robots.txt allows; sitemap served
  { const idx = { }; for (const u of ['/', '/report']) { const r = await p.request.get(BASE + u); const body = await r.text();
      idx[u] = { xRobots: r.headers()['x-robots-tag'] || null, metaRobots: /<meta name="robots"/i.test(body), canonical: (body.match(/rel="canonical" href="([^"]+)"/) || [])[1] || null };
      if (idx[u].xRobots || idx[u].metaRobots) fail('noindex still set on ' + u); }
    const rb = await (await p.request.get(BASE + '/robots.txt')).text(); idx.robots = rb.trim().split('\n');
    if (!/Allow: \//.test(rb) || /Disallow/.test(rb)) fail('robots.txt ' + rb);
    const sm = await p.request.get(BASE + '/sitemap.xml'); idx.sitemap = sm.status(); if (sm.status() !== 200) fail('sitemap ' + sm.status());
    R.indexing = idx; }
  // other pages
  const q = await page();
  await go(q, 'report', '/report', 200); await linkCheck(q, 'report');
  const reportMeta = await q.evaluate(() => ({
    liveInMain: !!(document.querySelector('main #live-assess')),
    og: !!document.querySelector('meta[property="og:image"][content="https://pqc.govassured.com/og.png"]'),
    caf: true
  }));
  if (!reportMeta.liveInMain) fail('report live assessment is outside main');
  if (!reportMeta.og) fail('report missing Open Graph image');
  await q.screenshot({ path: path.join(SHOTS, '14-report-template.png'), fullPage: false });
  await go(q, '404', '/no-such-page', 404);
  const red = await q.request.get(BASE + '/report.html', { maxRedirects: 0 }); R.htmlRedirect = red.status() + ' ' + (red.headers()['location'] || '');
  if (q.errs.length) fail('report/404 errors ' + q.errs.join(' | '));
  // mobile
  const mob = await page(390, 844);
  await go(mob, 'mobile', '/', 200);
  await mob.screenshot({ path: path.join(SHOTS, '15-mobile-intro.png'), fullPage: true });
  await mob.goto(BASE + '/#estate', { waitUntil: 'networkidle' }); await mob.waitForTimeout(200);
  await mob.screenshot({ path: path.join(SHOTS, '15b-mobile-estate-map.png'), fullPage: false });
  await mob.click('#view-model .cell.item >> nth=0'); await mob.waitForTimeout(100);
  await mob.screenshot({ path: path.join(SHOTS, '16-mobile-item-detail.png') });
  const ov = await mob.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); R.mobileOverflowPx = ov; if (ov > 2) fail('mobile horizontal overflow ' + ov);
  await mob.goto(BASE + '/#lifecycle', { waitUntil: 'networkidle' }); await mob.waitForTimeout(250);
  const lifeOv = await mob.evaluate(() => ({
    inner: window.innerWidth,
    scroll: document.documentElement.scrollWidth,
    bpmn: (document.querySelector('.bscroll') || {}).scrollWidth || 0
  }));
  R.mobileLifecycle = lifeOv;
  if (lifeOv.scroll - lifeOv.inner > 2) fail('mobile lifecycle overflow ' + JSON.stringify(lifeOv));
  await mob.screenshot({ path: path.join(SHOTS, '15c-mobile-lifecycle.png'), fullPage: false });
  await mob.goto(BASE + '/#toolkit', { waitUntil: 'networkidle' }); await mob.waitForTimeout(150);
  await mob.screenshot({ path: path.join(SHOTS, '15d-mobile-toolkit.png'), fullPage: false });
  // axe at desktop and mobile, each view and open dialogs
  for (const [label, w, h] of [['desktop', 1440, 900], ['mobile', 390, 844]]) {
    const a = await page(w, h, true); const res = {};
    for (const [v, hash] of [['intro', ''], ['estate', '#estate'], ['guidance', '#guidance'], ['lifecycle', '#lifecycle'], ['dependency', '#dependency'], ['current-vs-target', '#current-vs-target'], ['toolkit', '#toolkit']]) {
      await a.goto(BASE + '/' + hash, { waitUntil: 'networkidle' }); await a.waitForTimeout(200);
      await a.evaluate(() => { const d = document.getElementById('sources'); if (d) d.open = true; document.querySelectorAll('details').forEach(x => x.open = true); });
      res[v] = await axe.scan(a);
    }
    await a.goto(BASE + '/#estate', { waitUntil: 'networkidle' }); await a.waitForTimeout(200); await a.click('#view-model .cell.item >> nth=0'); await a.waitForTimeout(100); res['item-dialog'] = await axe.scan(a, '#back');
    await a.goto(BASE + '/#dependency', { waitUntil: 'networkidle' }); await a.locator('#dsvg .dnode').nth(10).focus(); await a.keyboard.press('Enter'); await a.waitForTimeout(100); res['dep-dialog'] = await axe.scan(a, '#dback');
    await a.goto(BASE + '/report', { waitUntil: 'networkidle' }); res['report'] = await axe.scan(a);
    await a.goto(BASE + '/no-such-page', { waitUntil: 'networkidle' }); res['404'] = await axe.scan(a);
    R.axe[label] = Object.fromEntries(Object.entries(res).map(([k, v]) => [k, v.length]));
    for (const [k, v] of Object.entries(res)) if (v.length) fail(`axe ${label} ${k}: ` + v.join(' ; '));
  }
  // Live feed: a new allowed headline is added and marked unreviewed; a failed feed leaves the curated panel unchanged.
  const live = await page(1440, 900);
  await live.route('**/api/pqc-news', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items: [
    { date: '2026-12-29', source: 'NCSC', title: 'New post-quantum migration note', url: 'https://www.ncsc.gov.uk/blogs/new-post-quantum-migration-note', official: true },
    { date: '2026-12-30', source: 'Cloudflare', title: 'Newer vendor post-quantum note', url: 'https://blog.cloudflare.com/newer-vendor-note/', official: false },
    { date: '2026-12-18', source: 'ANSSI', title: "Avis de l'ANSSI sur les courbes elliptiques", url: 'https://cyber.gouv.fr/actualites/courbes-elliptiques-et-transition-post-quantique/', official: true, lang: 'fr' },
    { date: '2026-12-18', source: 'Microsoft', title: 'Accelerating the transition to stronger cryptography', url: 'https://www.microsoft.com/en-us/security/blog/2026/12/18/accelerating-the-transition-to-stronger-cryptography/' },
    { date: '2026-12-05', source: 'CCCS', title: 'Canada duplicate', url: 'https://cyber.gc.ca/en/guidance/advances-artificial-intelligence-reinforce-need-prepare-future-cryptographic-threats', official: true },
    { date: '2026-12-29', source: 'Bad', title: 'Should not appear', url: 'https://evil.example/pqc' }
  ] }) }));
  await live.goto(BASE + '/', { waitUntil: 'networkidle' }); await live.waitForTimeout(200);
  const liveState = await live.evaluate(() => ({
    auto: document.querySelectorAll('#pqc-news a.pn-auto').length,
    title: (document.querySelector('#pqc-news a.pn-row .pn-r-title') || {}).textContent || '',
    mark: (document.querySelector('#pqc-news a.pn-auto .pn-r-meta') || {}).textContent || '',
    bad: [...document.querySelectorAll('#pqc-news a.pn-row')].some(a => /evil\.example/.test(a.href)),
    dup: [...document.querySelectorAll('#pqc-news a.pn-row')].filter(a => /accelerating-the-transition-to-stronger-cryptography/.test(a.href)).length,
    canadaDup: [...document.querySelectorAll('#pqc-news a.pn-row')].filter(a => /advances-artificial-intelligence-reinforce/.test(a.href)).length,
    french: (document.querySelector('#pqc-news .pn-lang') || {}).textContent || '',
    frenchLang: (document.querySelector('#pqc-news .pn-r-title[lang="fr"]') || {}).textContent || '',
    vendorBeforeOfficial: (() => { const kinds = [...document.querySelectorAll('#pqc-news a.pn-row')].map(a => a.getAttribute('data-kind')); const i = kinds.indexOf('vendor'); return i >= 0 && kinds.slice(i).includes('official'); })(),
    industry: document.querySelectorAll('#pqc-news .pn-industry').length,
    industryBeforeVendor: (() => { const v = document.querySelector('#pqc-news a.pn-row[data-kind="vendor"]'); return !!(v && v.previousElementSibling && v.previousElementSibling.classList.contains('pn-industry')); })(),
    note: !!document.querySelector('#pqc-news .pn-auto-note')
  }));
  R.liveNews = liveState;
  if (liveState.auto !== 3 || liveState.title !== 'New post-quantum migration note' || !/Unreviewed headline/.test(liveState.mark) || liveState.bad || liveState.dup !== 1 || liveState.canadaDup !== 1 || liveState.french !== 'French' || !/ANSSI/.test(liveState.frenchLang) || liveState.vendorBeforeOfficial || liveState.industry !== 1 || !liveState.industryBeforeVendor || !liveState.note) fail('live news merge ' + JSON.stringify(liveState));
  if (live.errs.length) fail('live news console ' + live.errs.join(' | '));
  const fallback = await page(1440, 900);
  await fallback.route('**/api/pqc-news', route => route.fulfill({ status: 200, contentType: 'application/json', body: '{"updated":null,"items":[]}' }));
  await fallback.goto(BASE + '/', { waitUntil: 'networkidle' }); await fallback.waitForTimeout(200);
  const fallbackState = await fallback.evaluate(() => {
    const kinds = [...document.querySelectorAll('#pqc-news a.pn-row')].map(a => a.getAttribute('data-kind'));
    const i = kinds.indexOf('vendor');
    const vendor = document.querySelector('#pqc-news a.pn-row[data-kind="vendor"]');
    return { rows: kinds.length, auto: document.querySelectorAll('#pqc-news a.pn-auto').length, officialAfter: i >= 0 && kinds.slice(i).includes('official'), industry: document.querySelectorAll('#pqc-news .pn-industry').length, industryBeforeVendor: !!(vendor && vendor.previousElementSibling && vendor.previousElementSibling.classList.contains('pn-industry')) };
  });
  R.liveNewsFallback = fallbackState;
  if (fallbackState.auto || fallbackState.rows < 8 || fallbackState.officialAfter || fallbackState.industry !== 1 || !fallbackState.industryBeforeVendor) fail('live news fallback ' + JSON.stringify(fallbackState));
  const narrow = await page(320, 720);
  await narrow.route('**/api/pqc-news', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items: [
    { date: '2026-12-18', source: 'ANSSI', title: "Avis de l'ANSSI sur les courbes elliptiques et la transition post-quantique", url: 'https://cyber.gouv.fr/actualites/courbes-elliptiques-et-transition-post-quantique/', official: true, lang: 'fr' },
    { date: '2026-12-03', source: 'BSI', title: 'BSI rät zu zügigem und konsequentem Umstieg auf quantensichere Kryptografie', url: 'https://www.bsi.bund.de/DE/Service-Navi/Presse/Pressemitteilungen/Presse2026/261203_Umstieg_quantensichere_Kryptografie.html', official: true, lang: 'de' }
  ] }) }));
  await narrow.goto(BASE + '/', { waitUntil: 'networkidle' }); await narrow.waitForTimeout(200);
  const narrowState = await narrow.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    labels: [...document.querySelectorAll('#pqc-news .pn-lang')].map(n => n.textContent),
    panel: (document.querySelector('#pqc-news') || {}).scrollWidth || 0,
    width: window.innerWidth
  }));
  R.newsNarrow = narrowState;
  if (narrowState.overflow > 2 || narrowState.panel - narrowState.width > 2 || !narrowState.labels.includes('French') || !narrowState.labels.includes('German')) fail('320px news labels ' + JSON.stringify(narrowState));
  await narrow.screenshot({ path: path.join(SHOTS, '00b-news-320.png'), fullPage: false });
  if (fallback.errs.length) fail('live news fallback console ' + fallback.errs.join(' | '));
  axe.report((c, m) => { if (!c) fail(m); });
  await b.close();
  console.log(JSON.stringify(R, null, 1));
  console.log(R.fails.length ? 'FAIL ' + R.fails.length : 'PASS');
  process.exit(R.fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
