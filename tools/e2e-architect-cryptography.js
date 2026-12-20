// Cryptography guide checks: B=<site> [SHOTS=dir] node e2e-architect-cryptography.js
// axe-core is required (see tools/axe.js): run `npm i --no-save axe-core` in tools/ first.
const {chromium} = require('playwright-core');
const fs = require('fs');
const path = require('path');
const B = (process.env.B || 'http://127.0.0.1:8000').replace(/\/$/, '');
const SHOTS = process.env.SHOTS || path.join(__dirname, 'shots', 'cryptography');
fs.mkdirSync(SHOTS, {recursive: true});
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
const LOCAL = /127\.0\.0\.1|localhost/.test(B);
const axe = require('./axe');
axe.load();
let fail = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };

const SECTIONS = ['lens', 'plaintext', 'lifecycle', 'primitives', 'reject', 'matrix', 'custody', 'pki', 'suppliers', 'pqc', 'review', 'references'];

async function common(p, tag, errs) {
  const sw = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(sw <= 0, `${tag}: no horizontal overflow (${sw})`);
  const links = await p.$$eval('a[href]', as => as.map(a => ({
    h: a.href,
    t: a.target,
    r: a.rel || '',
    hidden: !!(a.querySelector('.visually-hidden') && a.querySelector('.visually-hidden').textContent.includes('opens in a new tab')),
  })));
  const bad = links.filter(l => {
    const u = new URL(l.h);
    const internal = u.hostname.endsWith('govassured.com') || u.hostname === new URL(B).hostname;
    if (internal) return l.t === '_blank';
    const company = /linkedin\.com\/company\/102617034|github\.com\/nusairi\/govassure/.test(l.h);
    return l.t !== '_blank' || !l.r.includes('noopener') || (!company && !l.hidden);
  });
  ok(bad.length === 0, `${tag}: link targets and new-tab labels correct ${bad.map(x => x.h).join(', ')}`);
  const hs = await p.$$eval('h1,h2,h3,h4,h5,h6', x => x.map(e => +e.tagName[1]));
  let jump = false;
  for (let i = 1; i < hs.length; i++) if (hs[i] > hs[i - 1] + 1) jump = true;
  ok(hs.filter(h => h === 1).length === 1 && !jump, `${tag}: heading order ok`);
  ok(errs.length === 0, `${tag}: no console/CSP/page errors ${errs.join(' | ')}`);
  const inline = await p.evaluate(() => [...document.scripts].filter(s => !s.src).length);
  ok(inline === 0, `${tag}: no inline scripts`);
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
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    p.on('pageerror', e => errs.push(e.message));

    let r = await p.goto(B + '/architect/', {waitUntil: 'networkidle'});
    ok(r.status() === 200, `${size} hub: 200`);
    ok(await p.$('a[href="/architect/cryptography/"]') !== null, `${size} hub: cryptography link present`);
    ok(await p.$('a[href="/architect/cryptography/aws-analytics-example/"]') !== null, `${size} hub: worked example link`);
    await p.locator('#cryptography').screenshot({path: `${SHOTS}/${size}-hub-cryptography.png`});
    await common(p, `${size} hub`, errs);

    errs.length = 0;
    r = await p.goto(B + '/architect/cryptography/', {waitUntil: 'networkidle'});
    ok(r.status() === 200, `${size} guide: 200`);
    if (!LOCAL) {
      ok((r.headers()['content-security-policy'] || '').includes("script-src 'self'"), `${size} guide: CSP header present`);
      const slashless = await ctx.request.get(B + '/architect/cryptography');
      ok(slashless.status() === 200, `${size} guide: slashless URL 200`);
    }
    ok((await p.textContent('h1')).trim() === 'Cryptography for security architects', `${size} guide: title`);
    const crumbs = await p.$$eval('.arch-crumbs li', x => x.map(e => [e.textContent.trim(), e.querySelector('a') ? e.querySelector('a').getAttribute('href') : null]));
    ok(JSON.stringify(crumbs) === JSON.stringify([['Home', '/'], ['Security Architect Corner', '/architect/'], ['Cryptography', null]]), `${size} guide: breadcrumb`);
    ok(await p.evaluate(ids => ids.every(id => document.getElementById(id)), SECTIONS), `${size} guide: all sections present`);
    ok(await p.$('figure.crypto-diagram svg') !== null, `${size} guide: envelope diagram present`);
    ok(await p.$('a[href="https://pqc.govassured.com/"]') !== null, `${size} guide: PQC tool link`);
    ok(await p.$('a[href="/architect/patterns/secrets-and-key-management/"]') !== null, `${size} guide: secrets pattern link`);
    ok(await p.$('a[href="/architect/cryptography/aws-analytics-example/"]') !== null, `${size} guide: worked example link`);

    const allCount = await p.$$eval('[data-crypto-family]', x => x.length);
    ok(allCount >= 14, `${size} guide: primitive cards (${allCount})`);
    await p.click('[data-filter="symmetric"]');
    const symmetric = await p.$$eval('[data-crypto-family]', xs => xs.filter(x => !x.hidden).map(x => x.getAttribute('data-crypto-family')));
    ok(symmetric.length > 0 && symmetric.every(f => f === 'symmetric'), `${size} guide: symmetric filter (${symmetric.length})`);
    ok(await p.getAttribute('[data-filter="symmetric"]', 'aria-pressed') === 'true', `${size} guide: symmetric filter pressed`);
    await p.click('[data-filter="pqc"]');
    const pqc = await p.$$eval('[data-crypto-family]', xs => xs.filter(x => !x.hidden).map(x => x.getAttribute('data-crypto-family')));
    ok(pqc.length === 3 && pqc.every(f => f === 'pqc'), `${size} guide: post-quantum filter (${pqc.length})`);
    await p.click('[data-filter="all"]');
    ok(await p.$$eval('[data-crypto-family]', xs => xs.every(x => !x.hidden)), `${size} guide: all filter restores cards`);

    ok(await p.getAttribute('[data-pqc="nist"]', 'aria-pressed') === 'true', `${size} guide: NIST panel selected by default`);
    ok(await p.$eval('[data-pqc-panel="nist"]', el => !el.hidden), `${size} guide: NIST panel visible`);
    ok(await p.$eval('[data-pqc-panel="ncsc"]', el => el.hidden), `${size} guide: NCSC panel hidden`);
    await p.click('[data-pqc="ncsc"]');
    ok(await p.getAttribute('[data-pqc="ncsc"]', 'aria-pressed') === 'true', `${size} guide: NCSC toggle pressed`);
    ok(await p.$eval('[data-pqc-panel="ncsc"]', el => !el.hidden), `${size} guide: NCSC panel visible`);
    ok(await p.$eval('[data-pqc-panel="nist"]', el => el.hidden), `${size} guide: NIST panel hidden`);
    ok((await p.textContent('[data-pqc-panel="ncsc"]')).includes('2028'), `${size} guide: NCSC roadmap dates`);
    await p.click('[data-pqc="nist"]');

    await common(p, `${size} guide`, errs);
    await p.screenshot({path: `${SHOTS}/${size}-cryptography.png`, fullPage: true});
    await p.locator('figure.crypto-diagram').screenshot({path: `${SHOTS}/${size}-envelope.png`});

    if (axe.enabled()) {
      const actx = await b.newContext({viewport: vp, bypassCSP: true});
      const ap = await actx.newPage();
      await ap.goto(B + '/architect/cryptography/', {waitUntil: 'networkidle'});
      const ax = await axe.scan(ap);
      await actx.close();
      ok(ax.length === 0, `${size} guide: axe ${ax.length ? JSON.stringify(ax) : '0 violations'}`);
    }

    errs.length = 0;
    r = await p.goto(B + '/architect/cryptography/aws-analytics-example/', {waitUntil: 'networkidle'});
    ok(r.status() === 200, `${size} example: 200`);
    if (!LOCAL) {
      ok((r.headers()['content-security-policy'] || '').includes("script-src 'self'"), `${size} example: CSP header present`);
      const slashless = await ctx.request.get(B + '/architect/cryptography/aws-analytics-example');
      ok(slashless.status() === 200, `${size} example: slashless URL 200`);
    }
    ok((await p.textContent('h1')).includes('Worked example: AWS Data Analytics'), `${size} example: title`);
    ok((await p.textContent('.eyebrow')).includes('Example architecture'), `${size} example: labelled as example architecture`);
    const exampleCrumbs = await p.$$eval('.arch-crumbs li', x => x.map(e => [e.textContent.trim(), e.querySelector('a') ? e.querySelector('a').getAttribute('href') : null]));
    ok(JSON.stringify(exampleCrumbs) === JSON.stringify([['Home', '/'], ['Security Architect Corner', '/architect/'], ['Cryptography', '/architect/cryptography/'], ['AWS Analytics & ML worked example', null]]), `${size} example: breadcrumb`);
    ok(await p.$('figure.crypto-diagram svg') !== null, `${size} example: architecture diagram present`);
    const mapCount = await p.$$eval('[data-aws-layer]', x => x.length);
    ok(mapCount >= 10, `${size} example: service map cards (${mapCount})`);
    await p.click('[data-aws-filter="s3"]');
    const s3 = await p.$$eval('[data-aws-layer]', xs => xs.filter(x => !x.hidden).map(x => x.getAttribute('data-aws-layer')));
    ok(s3.length > 0 && s3.every(f => f === 's3'), `${size} example: S3 filter (${s3.length})`);
    await p.click('[data-aws-filter="sagemaker"]');
    const smk = await p.$$eval('[data-aws-layer]', xs => xs.filter(x => !x.hidden).map(x => x.getAttribute('data-aws-layer')));
    ok(smk.length > 0 && smk.every(f => f === 'sagemaker'), `${size} example: SageMaker filter (${smk.length})`);
    await p.click('[data-aws-filter="all"]');
    ok(await p.$$eval('[data-aws-layer]', xs => xs.every(x => !x.hidden)), `${size} example: all filter restores cards`);
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
    await p.click('button[data-copy="kms-policy"]');
    await p.waitForFunction(() => document.querySelector('button[data-copy="kms-policy"]').textContent === 'Copied');
    ok(await p.$eval('button[data-copy="kms-policy"]', el => el.textContent === 'Copied'), `${size} example: KMS policy copy button`);
    const copied = await p.evaluate(() => navigator.clipboard.readText());
    ok(copied.includes('KeyAdminsCannotDecrypt') && copied.includes('kms:ViaService'), `${size} example: clipboard holds KMS policy`);
    await p.click('button[data-copy="s3-policy"]');
    await p.waitForFunction(() => document.querySelector('button[data-copy="s3-policy"]').textContent === 'Copied');
    ok((await p.evaluate(() => navigator.clipboard.readText())).includes('aws:SecureTransport'), `${size} example: S3 policy copy button`);
    await common(p, `${size} example`, errs);
    await p.screenshot({path: `${SHOTS}/${size}-aws-example.png`, fullPage: true});
    if (axe.enabled()) {
      const actx = await b.newContext({viewport: vp, bypassCSP: true});
      const ap = await actx.newPage();
      await ap.goto(B + '/architect/cryptography/aws-analytics-example/', {waitUntil: 'networkidle'});
      const ax = await axe.scan(ap);
      await actx.close();
      ok(ax.length === 0, `${size} example: axe ${ax.length ? JSON.stringify(ax) : '0 violations'}`);
    }

    await ctx.close();
  }

  {
    const ctx = await b.newContext();
    const p = await ctx.newPage();
    await p.goto(B + '/architect/patterns/secrets-and-key-management/', {waitUntil: 'networkidle'});
    ok(await p.$('a[href="/architect/cryptography/"]') !== null, 'secrets pattern: cryptography guide link');
    if (!LOCAL) {
      const sm = await (await p.goto(B + '/sitemap.xml')).text();
      ok(sm.includes('/architect/cryptography/</loc>'), 'sitemap has cryptography guide');
    }
    await ctx.close();
  }

  await b.close();
  console.log(fail ? `${fail} FAILED` : 'ALL PASS');
  process.exit(fail ? 1 : 0);
})();
