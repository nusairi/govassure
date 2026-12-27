// ARTEX guide checks: B=<site> [SHOTS=dir] node e2e-architect-artex.js
const {chromium} = require('playwright-core');
const fs = require('fs');
const path = require('path');
const B = (process.env.B || 'http://127.0.0.1:8000').replace(/\/$/, '');
const SHOTS = process.env.SHOTS || path.join(__dirname, 'shots', 'artex');
const ARTIFACTS = process.env.ARTIFACTS || '/opt/cursor/artifacts';
fs.mkdirSync(SHOTS, {recursive: true});
fs.mkdirSync(ARTIFACTS, {recursive: true});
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
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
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
    ok((await p.textContent('h1')).trim() === 'ARTEX Autonomous AI Attacks: Attack Lifecycle & Remediation', `${size} artex: title`);
    const crumbs = await p.$$eval('.arch-crumbs li', x => x.map(e => [e.textContent.trim(), e.querySelector('a') ? e.querySelector('a').getAttribute('href') : null]));
    ok(JSON.stringify(crumbs) === JSON.stringify([['Home', '/'], ['Security Architect Corner', '/architect/'], ['ARTEX attacks & remediation', null]]), `${size} artex: breadcrumb`);
    ok(!(await p.content()).toLowerCase().includes('devsecops'), `${size} artex: no DevSecOps wording`);
    ok(await p.$('.arch-plain') !== null, `${size} artex: plain English box`);
    ok(await p.$('a[href="/architect/glossary/"]') !== null, `${size} artex: glossary link`);
    ok(await p.$$eval('.artex-kpi', x => x.length) === 4, `${size} artex: 4 KPI cards`);
    ok(await p.$('figure.artex-loop svg') !== null, `${size} artex: infinity loop SVG`);
    ok(await p.$$eval('[data-control]', x => x.length) === 29, `${size} artex: 29 controls`);
    ok(await p.$eval('#artex-drawer', el => el.hidden && getComputedStyle(el).display === 'none'), `${size} artex: drawer collapsed by default`);
    ok(await p.$eval('[data-phase-panel="recon"]', el => !el.hidden && getComputedStyle(el).display !== 'none'), `${size} artex: recon panel visible`);
    ok(await p.$eval('[data-phase-panel="lock"]', el => el.hidden && getComputedStyle(el).display === 'none'), `${size} artex: lock panel hidden`);
    ok(await p.$$eval('[data-phase-panel]', xs => xs.filter(x => getComputedStyle(x).display !== 'none').length) === 1, `${size} artex: only one stage panel shown`);
    ok((await p.textContent('figure.artex-loop')).includes('Attack cycle') && (await p.textContent('figure.artex-loop')).includes('Remediation cycle'), `${size} artex: loop labels`);

    await p.click('[data-artex-loop] [data-loop-phase="lock"]');
    ok(await p.$eval('[data-phase-panel="lock"]', el => !el.hidden), `${size} artex: SVG lock switches panel`);
    ok((await p.textContent('[data-phase-panel="lock"]')).includes('Phishing-resistant MFA'), `${size} artex: lock panel mentions MFA`);
    ok(await p.getAttribute('[data-artex-loop] [data-loop-phase="lock"]', 'aria-pressed') === 'true', `${size} artex: SVG lock aria-pressed`);
    ok(await p.getAttribute('[data-artex-phase-tabs] [data-loop-phase="lock"]', 'aria-pressed') === 'true', `${size} artex: lock tab pressed`);
    ok((await p.textContent('#artex-phase-indicator')).includes('Stage 6 of 8'), `${size} artex: stage indicator updates`);
    await p.click('[data-artex-loop] [data-loop-phase="probe"]');
    ok(await p.$eval('[data-phase-panel="probe"]', el => !el.hidden), `${size} artex: SVG probe switches panel`);
    ok(await p.getAttribute('[data-artex-loop] [data-loop-phase="probe"]', 'aria-pressed') === 'true', `${size} artex: SVG probe aria-pressed`);
    await p.click('[data-artex-phase-tabs] [data-loop-phase="probe"]');
    ok(await p.$eval('[data-phase-panel="probe"]', el => !el.hidden), `${size} artex: probe tab switches panel`);
    await p.click('[data-phase-next]');
    ok(await p.$eval('[data-phase-panel="identity"]', el => !el.hidden), `${size} artex: next stage is identity`);
    ok((await p.textContent('#artex-phase-indicator')).includes('Identity'), `${size} artex: indicator shows Identity`);
    ok((await p.textContent('[data-phase-panel="identity"]')).includes('Kudu'), `${size} artex: identity panel mentions Kudu`);

    await p.click('[data-artex-view] [data-view="attack"]');
    ok(await p.getAttribute('[data-artex-view] [data-view="attack"]', 'aria-pressed') === 'true', `${size} artex: attack-only pressed`);
    ok(await p.$eval('[data-phase-panel="identity"]', el => el.getAttribute('data-view') === 'attack'), `${size} artex: split view attack`);
    ok(await p.$eval('[data-phase-panel="identity"] .artex-def-card', el => getComputedStyle(el).display === 'none'), `${size} artex: defence card hidden in attack view`);
    await p.click('[data-artex-view] [data-view="defence"]');
    ok(await p.$eval('[data-phase-panel="identity"] .artex-atk-card', el => getComputedStyle(el).display === 'none'), `${size} artex: attack card hidden in defence view`);
    await p.click('[data-artex-view] [data-view="both"]');
    ok(await p.$eval('[data-phase-panel="identity"] .artex-atk-card', el => getComputedStyle(el).display !== 'none'), `${size} artex: both cards restored`);

    await p.screenshot({path: `${SHOTS}/${size}-hero-loop.png`, fullPage: false});
    await p.locator('#hero').screenshot({path: `${SHOTS}/${size}-hero.png`});
    await p.locator('#lifecycle').screenshot({path: `${SHOTS}/${size}-loop-split.png`});
    await p.locator('#hero').screenshot({path: `${ARTIFACTS}/artex-${size}-hero.png`});
    await p.locator('#lifecycle').screenshot({path: `${ARTIFACTS}/artex-${size}-loop-split.png`});

    await p.fill('#artex-search', 'Kudu');
    ok(await p.$eval('#artex-drawer', el => !el.hidden), `${size} artex: search expands drawer`);
    const kudu = await p.$$eval('[data-control]', xs => xs.filter(x => !x.hidden).map(x => x.getAttribute('data-control')));
    ok(kudu.includes('17'), `${size} artex: search Kudu (${kudu.join(',')})`);
    ok((await p.textContent('#artex-count')).includes(' of 29 controls'), `${size} artex: search updates count`);
    await p.fill('#artex-search', 'LAPS');
    ok((await p.$$eval('[data-control]', xs => xs.filter(x => !x.hidden).map(x => x.getAttribute('data-control')))).includes('19'), `${size} artex: search LAPS`);
    await p.fill('#artex-search', '');
    await p.selectOption('#artex-role', 'Cloud Eng');
    ok(await p.$eval('#artex-drawer', el => !el.hidden), `${size} artex: role filter opens drawer`);
    const cloud = await p.$$eval('[data-control]', xs => xs.filter(x => !x.hidden).map(x => x.getAttribute('data-role')));
    ok(cloud.length > 0 && cloud.every(r => r === 'Cloud Eng'), `${size} artex: role filter Cloud Eng (${cloud.length})`);
    await p.fill('#artex-search', 'Kudu');
    ok((await p.$$eval('[data-control]', xs => xs.filter(x => !x.hidden).map(x => x.getAttribute('data-control')))).includes('17'), `${size} artex: role plus search Kudu`);
    await p.fill('#artex-search', '');
    await p.selectOption('#artex-role', 'all');
    await p.click('#artex-browse');
    ok(await p.$eval('#artex-drawer', el => !el.hidden), `${size} artex: browse opens drawer`);

    await p.click('[data-replay-mode="hardened"]');
    ok(await p.getAttribute('[data-replay-mode="hardened"]', 'aria-pressed') === 'true', `${size} artex: hardened replay pressed`);
    ok(await p.$eval('[data-replay-panel="0"][data-replay-mode="hardened"]', el => !el.hidden), `${size} artex: hardened panel visible`);
    ok((await p.textContent('#artex-threat-label')).includes('Recon held') || (await p.textContent('#artex-threat-label')).includes('Chain Broken'), `${size} artex: hardened threat label`);
    await p.click('[data-kill-stage="2"]');
    ok(await p.getAttribute('.artex-replay-steps [data-replay-step="1"]', 'aria-pressed') === 'true', `${size} artex: kill stage 2 selects 00:15`);
    ok((await p.textContent('#artex-threat-label')).includes('Chain Broken at 00:15'), `${size} artex: hardened bar says chain broken`);
    ok(await p.$eval('#artex-threat-bar', el => Number(el.value) === 0), `${size} artex: hardened threat bar at 0`);
    ok((await p.textContent('[data-replay-panel="1"][data-replay-mode="hardened"]')).includes('Defence Control Triggered'), `${size} artex: hardened 2-col panel`);
    ok((await p.textContent('[data-replay-mode="hardened"]')).includes('Hardened Defence (Chain Broken)'), `${size} artex: hardened button label`);
    await p.click('[data-replay-step="5"]');
    ok((await p.textContent('[data-replay-panel="5"][data-replay-mode="hardened"]')).includes('Export never starts'), `${size} artex: hardened 02:50 panel`);
    ok(await p.$eval('[data-kill-stage="5"]', el => el.classList.contains('is-blocked')), `${size} artex: hardened marks later stages blocked`);
    await p.click('[data-replay-mode="unhardened"]');
    await p.click('[data-kill-stage="5"]');
    ok(await p.getAttribute('.artex-replay-steps [data-replay-step="5"]', 'aria-pressed') === 'true', `${size} artex: kill stage 5 selects 02:50`);
    ok((await p.textContent('#artex-threat-label')).includes('100%'), `${size} artex: unhardened bar reaches 100%`);
    ok(await p.$eval('#artex-threat-bar', el => Number(el.value) === 100), `${size} artex: unhardened threat bar value`);
    ok((await p.textContent('[data-replay-panel="5"][data-replay-mode="unhardened"]')).includes('Blind Spot / No Alert'), `${size} artex: unhardened 2-col panel`);
    await p.click('[data-replay-step="2"]');
    ok((await p.textContent('#artex-graph-state')).includes('Knowledge graph state'), `${size} artex: graph readout updates`);
    await p.click('#artex-play');
    ok((await p.textContent('#artex-play')) === 'Pause', `${size} artex: play starts`);
    await p.click('#artex-play');
    ok((await p.textContent('#artex-play')) === 'Play', `${size} artex: pause stops`);

    await p.locator('#replay').screenshot({path: `${SHOTS}/${size}-replay.png`});
    await p.locator('#hardening').screenshot({path: `${SHOTS}/${size}-checklist.png`});
    await p.locator('#replay').screenshot({path: `${ARTIFACTS}/artex-${size}-replay.png`});
    await p.locator('#hardening').screenshot({path: `${ARTIFACTS}/artex-${size}-checklist.png`});

    ok((await p.textContent('#artex-ready')).includes('0 / 9 complete'), `${size} artex: checklist starts empty`);
    await p.check('#harden-1');
    await p.check('#harden-3');
    ok((await p.textContent('#artex-ready')).includes('2 / 9 complete'), `${size} artex: checklist progress updates`);
    ok(await p.$eval('#artex-progress-bar', el => Number(el.value) === 2), `${size} artex: progress bar value`);
    ok(await p.$eval('[data-cover-phase="recon"]', el => el.classList.contains('is-on')), `${size} artex: recon pill covered`);
    await p.click('#artex-reset');
    ok((await p.textContent('#artex-ready')).includes('0 / 9 complete'), `${size} artex: reset clears checklist`);

    ok(await p.$$eval('[data-timeline-extra]', xs => xs.every(x => x.hidden)), `${size} artex: extra timeline hidden`);
    await p.click('#artex-timeline-more');
    ok(await p.$$eval('[data-timeline-extra]', xs => xs.every(x => !x.hidden)), `${size} artex: timeline expands`);
    ok(await p.$$eval('.artex-timeline li', x => x.length) === 15, `${size} artex: 15 timeline events`);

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

    errs.length = 0;
    r = await p.goto(B + (LOCAL ? '/apps/' : '/apps'), {waitUntil: 'networkidle'});
    ok(r.status() === 200, `${size} apps: 200`);
    await p.waitForSelector('#catalog .card');
    await p.fill('#search', 'ARTEX');
    await p.waitForFunction(() => [...document.querySelectorAll('#catalog h4')].some(h => h.textContent.includes('ARTEX')));
    const card = await p.$$eval('#catalog .card', cards => {
      const hit = cards.find(c => (c.querySelector('h4') || {}).textContent === 'ARTEX attacks and remediation');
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
