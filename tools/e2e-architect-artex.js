// ARTEX guide checks: B=<site> [SHOTS=dir] node e2e-architect-artex.js
const {chromium} = require('playwright-core');
const fs = require('fs');
const path = require('path');
const B = (process.env.B || 'http://127.0.0.1:8000').replace(/\/$/, '');
const SHOTS = process.env.SHOTS || path.join(__dirname, 'shots', 'artex');
fs.mkdirSync(SHOTS, {recursive: true});
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
const LOCAL = /127\.0\.0\.1|localhost/.test(B);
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
    const p = await ctx.newPage();
    const errs = [];
    watchErrors(p, errs);
    const csp = [];
    p.on('console', m => {
      const t = m.text();
      if (/content security policy|csp/i.test(t)) csp.push(t);
    });

    let r = await p.goto(B + '/architect/', {waitUntil: 'networkidle'});
    ok(r.status() === 200, `${size} hub: 200`);
    ok(await p.$('a[href="/architect/artex/"]') !== null, `${size} hub: ARTEX link present`);

    errs.length = 0;
    csp.length = 0;
    r = await p.goto(B + '/architect/artex/', {waitUntil: 'networkidle'});
    ok(r.status() === 200, `${size} artex: 200`);
    if (!LOCAL) {
      ok((r.headers()['content-security-policy'] || '').includes("script-src 'self'"), `${size} artex: CSP header present`);
      const slashless = await ctx.request.get(B + '/architect/artex');
      ok(slashless.status() === 200, `${size} artex: slashless URL 200`);
    }
    ok((await p.textContent('h1')).trim() === 'ARTEX Autonomous AI Attacks: Attack Lifecycle & DevSecOps Remediation', `${size} artex: title`);
    const crumbs = await p.$$eval('.arch-crumbs li', x => x.map(e => [e.textContent.trim(), e.querySelector('a') ? e.querySelector('a').getAttribute('href') : null]));
    ok(JSON.stringify(crumbs) === JSON.stringify([['Home', '/'], ['Security Architect Corner', '/architect/'], ['ARTEX attacks & DevSecOps remediation', null]]), `${size} artex: breadcrumb`);
    ok(await p.$('.arch-plain') !== null, `${size} artex: plain English box`);
    ok(await p.$('a[href="/architect/glossary/"]') !== null, `${size} artex: glossary link`);
    ok(await p.$('figure.artex-diagram svg') !== null, `${size} artex: kill-chain SVG`);
    ok(await p.$$eval('[data-control]', x => x.length) === 29, `${size} artex: 29 controls`);
    ok((await p.textContent('#artex-count')).trim() === 'Showing 29 of 29 controls', `${size} artex: initial count`);

    ok(await p.getAttribute('[data-stage="1"]', 'aria-pressed') === 'true', `${size} artex: stage 1 selected`);
    ok(await p.$eval('[data-stage-panel="1"]', el => !el.hidden), `${size} artex: stage 1 panel visible`);
    ok(await p.$eval('[data-stage-panel="3"]', el => el.hidden), `${size} artex: stage 3 panel hidden`);
    await p.click('[data-stage="3"]');
    ok(await p.getAttribute('[data-stage="3"]', 'aria-pressed') === 'true', `${size} artex: stage 3 pressed`);
    ok(await p.$eval('[data-stage-panel="3"]', el => !el.hidden), `${size} artex: stage 3 panel visible`);
    ok((await p.textContent('[data-stage-panel="3"]')).includes('Kudu'), `${size} artex: stage 3 mentions Kudu`);
    ok(await p.$eval('[data-svg-stage="3"] .artex-svg-box', el => el.classList.contains('is-active')), `${size} artex: SVG stage 3 highlighted`);
    await p.click('[data-stage="5"]');
    ok((await p.textContent('[data-stage-panel="5"]')).includes('T1505.003'), `${size} artex: stage 5 techniques`);
    await p.click('[data-stage="1"]');

    await p.click('[data-artex-phases] [data-phase="deploy"]');
    ok(await p.getAttribute('[data-artex-phases] [data-phase="deploy"]', 'aria-pressed') === 'true', `${size} artex: deploy pill pressed`);
    ok(await p.inputValue('#artex-phase') === 'deploy', `${size} artex: phase select synced`);
    const deployCount = await p.$$eval('[data-control]', xs => xs.filter(x => !x.hidden).length);
    ok(deployCount === 4, `${size} artex: deploy shows 4 (${deployCount})`);
    ok((await p.textContent('#artex-count')).trim() === 'Showing 4 of 29 controls', `${size} artex: deploy live count`);
    await p.selectOption('#artex-phase', 'plan');
    const planCount = await p.$$eval('[data-control]', xs => xs.filter(x => !x.hidden).length);
    ok(planCount === 3, `${size} artex: plan shows 3 (${planCount})`);
    await p.click('[data-artex-phases] [data-phase="all"]');

    await p.fill('#artex-search', 'Kudu');
    const kudu = await p.$$eval('[data-control]', xs => xs.filter(x => !x.hidden).map(x => x.getAttribute('data-control')));
    ok(kudu.includes('17'), `${size} artex: search Kudu (${kudu.join(',')})`);
    ok((await p.textContent('#artex-count')).includes(' of 29 controls'), `${size} artex: search updates count`);
    await p.fill('#artex-search', '');
    ok((await p.textContent('#artex-count')).trim() === 'Showing 29 of 29 controls', `${size} artex: search cleared`);

    const sw = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(sw <= 0, `${size} artex: no horizontal overflow (${sw})`);
    const inline = await p.evaluate(() => [...document.scripts].filter(s => !s.src).length);
    ok(inline === 0, `${size} artex: no inline scripts`);
    const handlers = await p.evaluate(() => [...document.querySelectorAll('*')].some(el => [...el.attributes].some(a => /^on/i.test(a.name))));
    ok(!handlers, `${size} artex: no inline event handlers`);
    ok(errs.length === 0, `${size} artex: no console/page errors ${errs.join(' | ')}`);
    ok(csp.length === 0, `${size} artex: no CSP violations ${csp.join(' | ')}`);
    const hs = await p.$$eval('h1,h2,h3,h4,h5,h6', x => x.map(e => +e.tagName[1]));
    let jump = false;
    for (let i = 1; i < hs.length; i++) if (hs[i] > hs[i - 1] + 1) jump = true;
    ok(hs.filter(h => h === 1).length === 1 && !jump, `${size} artex: heading order ok`);
    await p.screenshot({path: `${SHOTS}/${size}-artex.png`, fullPage: true});
    await p.locator('#kill-chain').screenshot({path: `${SHOTS}/${size}-artex-kill-chain.png`});
    await p.locator('#devsecops').screenshot({path: `${SHOTS}/${size}-artex-devsecops.png`});

    errs.length = 0;
    r = await p.goto(B + (LOCAL ? '/apps/' : '/apps'), {waitUntil: 'networkidle'});
    ok(r.status() === 200, `${size} apps: 200`);
    await p.waitForSelector('#catalog .card');
    await p.fill('#search', 'ARTEX');
    await p.waitForFunction(() => [...document.querySelectorAll('#catalog h4')].some(h => h.textContent.includes('ARTEX')));
    const card = await p.$$eval('#catalog .card', cards => {
      const hit = cards.find(c => (c.querySelector('h4') || {}).textContent === 'ARTEX attacks and DevSecOps remediation');
      if (!hit) return null;
      const a = hit.querySelector('a');
      return {href: a && a.getAttribute('href'), target: a && a.target};
    });
    ok(card && /\/architect\/artex\/?$/.test(card.href) && !card.target, `${size} apps: ARTEX card ${card && card.href}`);
    ok(errs.length === 0, `${size} apps: no console/page errors ${errs.join(' | ')}`);

    await ctx.close();
  }

  {
    const ctx = await b.newContext();
    const p = await ctx.newPage();
    const sm = await (await p.goto(B + '/sitemap.xml')).text();
    ok(sm.includes('/architect/artex/</loc>'), 'sitemap has ARTEX guide');
    const apps = await (await p.goto(B + '/data/apps.json')).json();
    ok(apps.apps.some(a => a.id === 'architect-artex' && a.url === '/architect/artex/'), 'apps.json lists the ARTEX guide');
    await ctx.close();
  }

  await b.close();
  console.log(fail ? `${fail} FAILED` : 'ALL PASS');
  process.exit(fail ? 1 : 0);
})();
