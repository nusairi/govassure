// Project checklist checks: B=<site> [SHOTS=dir] node e2e-architect-checklist.js
// axe-core is required (see tools/axe.js): run `npm i --no-save axe-core` in tools/ first.
const {chromium} = require('playwright-core');
const fs = require('fs');
const path = require('path');
const B = (process.env.B || 'http://127.0.0.1:8000').replace(/\/$/, '');
const SHOTS = process.env.SHOTS || path.join(__dirname, 'shots', 'checklist');
fs.mkdirSync(SHOTS, {recursive: true});
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
const LOCAL = /127\.0\.0\.1|localhost/.test(B);
const axe = require('./axe');
axe.load();
let fail = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };

function watchErrors(p, errs) {
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', e => errs.push(e.message));
}

(async () => {
  const b = await chromium.launch({executablePath: CHROME, args: ['--no-sandbox']});
  for (const [size, vp] of [['desktop', {width: 1280, height: 800}], ['mobile', {width: 390, height: 844}]]) {
    const ctx = await b.newContext({
      viewport: vp,
      deviceScaleFactor: size === 'mobile' ? 2 : 1,
      isMobile: size === 'mobile',
      hasTouch: size === 'mobile',
      reducedMotion: 'reduce',
    });
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
    const p = await ctx.newPage();
    const errs = [];
    watchErrors(p, errs);

    let r = await p.goto(B + '/architect/', {waitUntil: 'networkidle'});
    ok(r.status() === 200, `${size} hub: 200`);
    ok(await p.$('a[href="/architect/checklist/"]') !== null, `${size} hub: checklist link present`);
    await p.locator('#checklist').screenshot({path: `${SHOTS}/${size}-hub-checklist.png`});

    errs.length = 0;
    r = await p.goto(B + '/architect/checklist/', {waitUntil: 'networkidle'});
    ok(r.status() === 200, `${size} checklist: 200`);
    if (!LOCAL) {
      ok((r.headers()['content-security-policy'] || '').includes("script-src 'self'"), `${size} checklist: CSP header present`);
      const slashless = await ctx.request.get(B + '/architect/checklist');
      ok(slashless.status() === 200, `${size} checklist: slashless URL 200`);
    }
    ok((await p.textContent('h1')).trim() === 'Security Architect Project Checklist', `${size} checklist: title`);
    const crumbs = await p.$$eval('.arch-crumbs li', x => x.map(e => [e.textContent.trim(), e.querySelector('a') ? e.querySelector('a').getAttribute('href') : null]));
    ok(JSON.stringify(crumbs) === JSON.stringify([['Home', '/'], ['Security Architect Corner', '/architect/'], ['Project checklist', null]]), `${size} checklist: breadcrumb`);
    ok(await p.$$eval('#chk-table tbody tr', x => x.length) === 36, `${size} checklist: 36 rows`);
    ok((await p.textContent('#chk-count')).trim() === 'Showing 36 of 36 checks', `${size} checklist: initial count`);
    ok(await p.$eval('#chk-domain option[value="all"]', el => el.textContent.trim()) === 'All domains (9)', `${size} checklist: domain select default label`);
    ok((await p.getAttribute('#chk-search', 'placeholder')) === 'e.g. DPIA, encryption, SIEM, keys, OWASP', `${size} checklist: search placeholder`);

    await p.selectOption('#chk-domain', 'cryptography');
    ok((await p.textContent('#chk-count')).trim() === 'Showing 4 of 36 checks', `${size} checklist: domain filter count`);
    ok(await p.$$eval('#chk-table tbody tr', xs => xs.filter(x => !x.hidden).every(x => x.getAttribute('data-domain') === 'cryptography')), `${size} checklist: domain filter rows`);
    await p.selectOption('#chk-domain', 'all');

    await p.click('[data-phase="beta"]');
    ok(await p.getAttribute('[data-phase="beta"]', 'aria-pressed') === 'true', `${size} checklist: beta pressed`);
    const betaCount = await p.$$eval('#chk-table tbody tr', xs => xs.filter(x => !x.hidden).length);
    ok(betaCount === 13, `${size} checklist: beta shows 13 (${betaCount})`);
    ok((await p.textContent('#chk-count')).trim() === 'Showing 13 of 36 checks', `${size} checklist: beta live count`);
    await p.click('[data-phase="all"]');

    await p.fill('#chk-search', 'DPIA');
    const dpia = await p.$$eval('#chk-table tbody tr', xs => xs.filter(x => !x.hidden).map(x => x.getAttribute('data-check')));
    ok(dpia.length >= 2 && dpia.includes('5') && dpia.includes('6'), `${size} checklist: search DPIA (${dpia.join(',')})`);
    ok((await p.textContent('#chk-count')).includes('Showing ') && (await p.textContent('#chk-count')).includes(' of 36 checks'), `${size} checklist: search updates count`);
    await p.fill('#chk-search', '');
    ok((await p.textContent('#chk-count')).trim() === 'Showing 36 of 36 checks', `${size} checklist: search cleared`);

    await p.click('button[data-copy="checklist-markdown"]');
    await p.waitForFunction(() => document.querySelector('button[data-copy="checklist-markdown"]').textContent === 'Copied');
    ok(await p.$eval('button[data-copy="checklist-markdown"]', el => el.textContent === 'Copied'), `${size} checklist: Copy Markdown feedback`);
    const copied = await p.evaluate(() => navigator.clipboard.readText());
    ok(copied.includes('# Security Architect Project Checklist') && copied.includes('## Governance & Risk') && copied.includes('DPIA'), `${size} checklist: clipboard holds Markdown`);

    const sw = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(sw <= 0, `${size} checklist: no horizontal overflow (${sw})`);
    const inline = await p.evaluate(() => [...document.scripts].filter(s => !s.src).length);
    ok(inline === 0, `${size} checklist: no inline scripts`);
    const handlers = await p.evaluate(() => [...document.querySelectorAll('*')].some(el => [...el.attributes].some(a => /^on/i.test(a.name))));
    ok(!handlers, `${size} checklist: no inline event handlers`);
    ok(errs.length === 0, `${size} checklist: no console/CSP/page errors ${errs.join(' | ')}`);
    const hs = await p.$$eval('h1,h2,h3,h4,h5,h6', x => x.map(e => +e.tagName[1]));
    let jump = false;
    for (let i = 1; i < hs.length; i++) if (hs[i] > hs[i - 1] + 1) jump = true;
    ok(hs.filter(h => h === 1).length === 1 && !jump, `${size} checklist: heading order ok`);
    await p.screenshot({path: `${SHOTS}/${size}-checklist.png`, fullPage: true});
    await p.locator('#checklist').screenshot({path: `${SHOTS}/${size}-checklist-table.png`});
    await p.locator('#where-work-lands').screenshot({path: `${SHOTS}/${size}-checklist-bars.png`});

    if (axe.enabled()) {
      const actx = await b.newContext({viewport: vp, bypassCSP: true});
      const ap = await actx.newPage();
      await ap.goto(B + '/architect/checklist/', {waitUntil: 'networkidle'});
      const ax = await axe.scan(ap);
      await actx.close();
      ok(ax.length === 0, `${size} checklist: axe ${ax.length ? JSON.stringify(ax) : '0 violations'}`);
    }

    errs.length = 0;
    r = await p.goto(B + (LOCAL ? '/apps/' : '/apps'), {waitUntil: 'networkidle'});
    ok(r.status() === 200, `${size} apps: 200`);
    await p.waitForSelector('#catalog .card');
    await p.fill('#search', 'Project Checklist');
    await p.waitForFunction(() => [...document.querySelectorAll('#catalog h4')].some(h => h.textContent.includes('Security Architect Project Checklist')));
    const card = await p.$$eval('#catalog .card', cards => {
      const hit = cards.find(c => (c.querySelector('h4') || {}).textContent === 'Security Architect Project Checklist');
      if (!hit) return null;
      const a = hit.querySelector('a');
      return {href: a && a.getAttribute('href'), target: a && a.target, text: hit.textContent};
    });
    ok(card && /\/architect\/checklist\/?$/.test(card.href) && !card.target, `${size} apps: checklist card ${card && card.href}`);
    ok(errs.length === 0, `${size} apps: no console/CSP/page errors ${errs.join(' | ')}`);
    const swApps = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(swApps <= 0, `${size} apps: no horizontal overflow (${swApps})`);
    await p.screenshot({path: `${SHOTS}/${size}-apps-checklist.png`, fullPage: true});

    await ctx.close();
  }

  {
    const ctx = await b.newContext();
    const p = await ctx.newPage();
    const sm = await (await p.goto(B + '/sitemap.xml')).text();
    ok(sm.includes('/architect/checklist/</loc>'), 'sitemap has project checklist');
    const apps = await (await p.goto(B + '/data/apps.json')).json();
    ok(apps.apps.some(a => a.id === 'architect-checklist' && a.url === 'https://www.govassured.com/architect/checklist/'), 'apps.json lists the checklist');
    await ctx.close();
  }

  axe.report(ok);
  await b.close();
  console.log(fail ? `${fail} FAILED` : 'ALL PASS');
  process.exit(fail ? 1 : 0);
})();
