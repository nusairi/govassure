// Live attack map checks: B=<site> [SHOTS=dir] node e2e-attack-map.js
// /api/attackmap is replaced by a stand-in with round, made-up figures, so a run never depends on Telekom or Cloudflare.
// After publishing, run it with LIVE=1: it then also asks the site's own feed and waits for the page to go live.
// axe-core is required (see tools/axe.js): run `npm i --no-save axe-core` in tools/ first.
const {chromium} = require('playwright-core');
const fs = require('fs');
const path = require('path');
const axe = require('./axe');
const B = (process.env.B || 'http://127.0.0.1:8000').replace(/\/$/, '');
const SHOTS = process.env.SHOTS || path.join(__dirname, 'shots/attack-map');
const LOCAL = /127\.0\.0\.1|localhost/.test(B);
fs.mkdirSync(SHOTS, {recursive: true});
axe.load();
let fail = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };

const GUIDANCE = [
  'https://www.ncsc.gov.uk/guidance/private-branch-exchange-best-practice',
  'https://www.ncsc.gov.uk/collection/secure-system-administration/protect-your-administration-interfaces',
  'https://www.ncsc.gov.uk/section/active-cyber-defence/early-warning',
  'https://www.ncsc.gov.uk/collection/vulnerability-management',
  'https://www.ncsc.gov.uk/collection/denial-service-dos-guidance-collection',
  'https://www.ncsc.gov.uk/section/active-cyber-defence/check-your-cyber-security',
  'https://www.gov.uk/government/statistics/cyber-security-breaches-survey-20252026/cyber-security-breaches-survey-20252026',
];

// One answer of the feed (schema 1, see docs/ATTACK-MAP.md). Port 1433 is at 3 times its average day, 5060 at 0.4 of it.
const RISES = [[5060, 4000000, 10000000], [1433, 6000000, 2000000], [22, 5000000, 4800000]];
const RADAR = {
  source: 'Cloudflare Radar', days: 7, from: '2026-01-01', to: '2026-01-08',
  pairs: [['NG', 'GB', 11], ['US', 'US', 8], ['CN', 'US', 6]], origins: [['US', 23], ['NG', 12]],
  ddosTargets: [['CN', 20], ['GB', 10]], ukSources: [['NG', 70], ['US', 9]],
};
let tick = 0;
function feed(extra) {
  const hours = base => Array.from({length: 24}, (_, h) => base + h);
  return {
    schema: 1, recorded: false, capturedAt: '2026-01-08T12:00:00Z', source: 'Stand-in for this check', lagSeconds: 60, pollSeconds: 2,
    stats: {minute: 60000, fiveMinutes: 300000, hour: 3600000, day: 86400000},
    types: {VoIP: 30000, 'Remote Administration': 12000, Database: 9000, Web: 6000, 'File Sharing': 3000},
    month: {label: '2026-01', sources: [['NL', 900], ['US', 800], ['GB', 700]], targets: [['DE', 900], ['US', 800], ['FR', 700], ['GB', 600]]},
    ports: {days: 7, top: [[5060, 70000000], [22, 33600000], [1433, 14000000]]},
    urls: {days: 1, top: [['/.env', 900], ['/<img src=x>', 850], ['/wp-login.php', 800]]},
    trend: {from: '2026-01-07T12:00:00Z', stepHours: 1, series: {VoIP: hours(900), Web: hours(100)}},
    changes: {hours: 24, rows: RISES},
    batches: [{
      t: new Date(Date.UTC(2026, 0, 8, 12, 0, 2 * tick++)).toISOString().slice(11, 19),
      alerts: [['VN', 'US', 'VoIP', 5060], ['CN', 'GB', 'Database', 1433], ['GB', 'DE', 'Web', 0], ['??', 'US', 'Remote Administration', 22]],
    }],
    ...extra,
  };
}

async function open(b, vp, extra, options = {}) {
  const ctx = await b.newContext({viewport: vp, locale: 'en-GB', ...options});
  const p = await ctx.newPage();
  const errs = [], outside = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', e => errs.push(e.message));
  p.on('request', r => { if (!r.url().startsWith(B + '/') && !/^(data|blob):/.test(r.url())) outside.push(r.url()); });
  if (extra) await p.route('**/api/attackmap', r => r.fulfill(extra.status ? extra : {json: feed(extra), headers: {'cache-control': 'no-store'}}));
  return {ctx, p, errs, outside};
}
const status = (p, words) => p.waitForFunction(w => document.getElementById('am-status-text').textContent.startsWith(w), words, {timeout: 15000}).then(() => true, () => false);
const text = (p, sel) => p.$eval(sel, e => e.textContent.replace(/\s+/g, ' ').trim());
const shown = (p, sel) => p.$eval(sel, e => e.offsetParent !== null);
const pressed = (p, sel) => p.getAttribute(sel, 'aria-pressed');
const sideways = p => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

(async () => {
  const b = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});

  for (const [size, vp] of [['desktop', {width: 1280, height: 800}], ['mobile', {width: 390, height: 844}]]) {
    const {ctx, p, errs, outside} = await open(b, vp, {radar: RADAR});
    const r = await p.goto(B + '/attack-map/', {waitUntil: 'load'});
    ok(r.status() === 200 && /^Live attack map/.test(await p.title()), `${size}: page loads`);
    ok(await status(p, 'Live'), `${size}: says it is live (${await text(p, '#am-status-text')})`);
    ok(await text(p, '#am-n-minute') === '60,000' && await text(p, '#am-n-day') === '86,400,000', `${size}: counters show the feed's figures`);
    ok(/real alerts at each update, played out over/.test(await text(p, '#am-sample-note')), `${size}: sample note says the alerts are real and played out`);
    ok(/World map/.test(await p.getAttribute('#am-canvas', 'aria-label')) && !/Waiting/.test(await p.getAttribute('#am-canvas', 'aria-label')), `${size}: map has a spoken summary`);
    ok((await p.$$('#am-feed li')).length > 0 && (await p.$$('#am-table-body tr')).length > 0, `${size}: latest alerts and the table are filled`);
    ok(await text(p, '#am-paths code >> nth=0') === '/.env' && !(await text(p, '#am-paths')).includes('<img'), `${size}: only plain web paths are listed`);

    const ups = await text(p, '#am-changed-list');
    ok(/Port 1433, 3 times its average day/.test(ups) && !/Port 22|Port 5060/.test(ups), `${size}: what changed names only the port that rose (${ups})`);
    ok((await p.$$eval('#am-changed-list a', as => as.map(a => a.getAttribute('href')))).join() === '#am-do-data', `${size}: the rise links to its advice`);
    ok(await shown(p, '#am-changed-down') && /Down by a third or more/.test(await text(p, '#am-changed-down')), `${size}: falls are listed too`);

    const links = await p.$$eval('#am-advice a[href^="http"]', as => as.map(a => ({h: a.getAttribute('href'), t: a.target, r: a.rel, l: /opens in a new tab/.test(a.textContent)})))
      .then(all => all.filter(l => !/govassured\.com/.test(l.h)));
    ok(links.length === GUIDANCE.length && GUIDANCE.every(g => links.some(l => l.h === g)), `${size}: advice links are the seven signed-off pages`);
    ok(links.every(l => l.t === '_blank' && /noopener/.test(l.r) && l.l), `${size}: they open in a new tab and say so`);
    ok((await p.$$('.am-std')).length === 5 && /own reading/.test(await text(p, '#am-advice')), `${size}: five cards name standards, and the page says whose reading it is`);

    await p.click('#am-view-uk');
    ok(await pressed(p, '#am-view-uk') === 'true' && await pressed(p, '#am-view-world') === 'false', `${size}: UK view switches on`);
    await p.click('#am-view-world');
    const chip = '#am-chips button >> nth=0';
    await p.click(chip);
    ok((await p.$$('#am-chips button')).length === 5 && await pressed(p, chip) === 'false', `${size}: a service can be switched off`);
    await p.click(chip);
    await p.click('#am-pause');
    ok(await status(p, 'Paused') && await text(p, '#am-pause') === 'Play', `${size}: Pause stops the page`);
    await p.click('#am-pause');
    ok(await status(p, 'Live'), `${size}: Play picks up the feed again`);

    ok(await shown(p, '#am-flow-controls') && await shown(p, '#am-uk-web') && await shown(p, '#am-credit-radar'), `${size}: real websites view and its credit show when the feed has them`);
    await p.click('#am-flow-radar');
    ok(await pressed(p, '#am-flow-radar') === 'true' && /real websites/.test(await p.getAttribute('#am-flow', 'aria-label')), `${size}: the chart switches to real websites`);
    ok(await text(p, '#am-uk-ddos-rank') === '2nd', `${size}: the UK's place comes from the feed`);

    const levels = await p.$$eval('h1,h2,h3,h4,h5,h6', x => x.map(e => +e.tagName[1]));
    ok(levels.filter(h => h === 1).length === 1 && levels.every((h, i) => !i || h <= levels[i - 1] + 1), `${size}: heading order ok`);
    ok(await p.evaluate(() => [...document.scripts].every(s => s.src) && !document.querySelector('style, [onclick], [onload]')), `${size}: no inline scripts or styles`);
    ok((await p.$$('.footer-note')).length === 1 && /Not a government website/.test(await text(p, '.footer-note')), `${size}: footer disclaimer`);
    ok(await sideways(p) <= 0, `${size}: no horizontal overflow (${await sideways(p)})`);
    await p.screenshot({path: `${SHOTS}/${size}.png`, fullPage: true});
    ok(errs.length === 0, `${size}: no console/CSP/page errors ${errs.join(' | ')}`);
    ok(outside.length === 0, `${size}: nothing is loaded from another site ${outside.join(' ')}`);
    await ctx.close();

    if (axe.enabled()) {
      const a = await open(b, vp, {radar: RADAR}, {bypassCSP: true, reducedMotion: 'reduce'});
      await a.p.goto(B + '/attack-map/', {waitUntil: 'load'});
      await status(a.p, 'Live');
      await a.p.click('#am-flow-radar');
      await a.p.$$eval('details', ds => ds.forEach(d => { d.open = true; }));
      const found = await axe.scan(a.p);
      ok(found.length === 0, `${size}: axe ${found.length ? JSON.stringify(found) : '0 violations'}`);
      await a.ctx.close();
    }

    // Ways in: the home page tile and the All Apps card.
    const w = await open(b, vp);
    await w.p.goto(B + '/', {waitUntil: 'load'});
    const tile = 'a.lv-map-tile[href="/attack-map/"]';
    ok(await w.p.$eval(tile, a => !a.target), `${size}: home tile opens in the same tab`);
    await w.p.locator(tile).screenshot({path: `${SHOTS}/${size}-home-tile.png`});
    ok(await sideways(w.p) <= 0, `${size}: home page has no horizontal overflow`);
    await w.p.goto(B + (LOCAL ? '/apps/' : '/apps'), {waitUntil: 'load'});
    await w.p.waitForSelector('#catalog .card');
    ok(await w.p.$$eval('#catalog .card a', as => as.some(a => /\/attack-map\/$/.test(a.getAttribute('href')))), `${size}: All Apps card`);
    await w.ctx.close();
  }

  // The same page when the feed has less to say, or nothing at all.
  const vp = {width: 1280, height: 800};
  const quiet = await open(b, vp, {changes: {hours: 24, rows: [[5060, 10000000, 10000000]]}});
  await quiet.p.goto(B + '/attack-map/', {waitUntil: 'load'});
  await status(quiet.p, 'Live');
  ok(await text(quiet.p, '#am-stale') === '', 'all parts answering: no warning about old figures');
  ok(await shown(quiet.p, '#am-changed-none') && !await shown(quiet.p, '#am-changed-list'), 'quiet day: says there are no big rises');
  ok(!await shown(quiet.p, '#am-flow-controls') && !await shown(quiet.p, '#am-uk-web') && !await shown(quiet.p, '#am-credit-radar'), 'no Radar token: the real websites view stays hidden');
  await quiet.ctx.close();
  const old = await open(b, vp, {stale: ['alerts', 'urls', 'trend', '<b>x</b>']});
  await old.p.goto(B + '/attack-map/', {waitUntil: 'load'});
  ok(await status(old.p, 'Live') && await text(old.p, '#am-stale') === 'Part of the feed is not answering. These figures may be out of date: the hourly trends and web paths.', `part of the feed is down: the page says which figures are old (${await text(old.p, '#am-stale')})`);
  await old.p.screenshot({path: `${SHOTS}/part-stale.png`});
  await old.ctx.close();
  const down = await open(b, vp, {status: 502, json: {error: 'unavailable'}});
  await down.p.goto(B + '/attack-map/', {waitUntil: 'load'});
  ok(await status(down.p, 'Feed unavailable'), 'feed down: the page says so');
  ok(await shown(down.p, '#am-advice') && await text(down.p, '#am-n-minute') === '–', 'feed down: advice still there, no invented figures');
  await down.ctx.close();

  // Counters roll between two real readings, and reduced motion jumps straight to the new reading.
  let minute = 60000;
  const roll = await open(b, vp);
  await roll.p.route('**/api/attackmap', r => r.fulfill({json: feed({stats: {minute, fiveMinutes: 300000, hour: 3600000, day: 86400000}}), headers: {'cache-control': 'no-store'}}));
  await roll.p.goto(B + '/attack-map/', {waitUntil: 'load'});
  await status(roll.p, 'Live');
  minute = 80000;
  await roll.p.waitForFunction(() => document.getElementById('am-n-minute').textContent === '80,000', null, {timeout: 8000});
  ok(await text(roll.p, '#am-n-minute') === '80,000', 'counters: the roll ends on the new real reading');
  await roll.ctx.close();
  const jump = await open(b, vp, null, {reducedMotion: 'reduce'});
  let jumpMinute = 60000;
  await jump.p.route('**/api/attackmap', r => r.fulfill({json: feed({stats: {minute: jumpMinute, fiveMinutes: 300000, hour: 3600000, day: 86400000}}), headers: {'cache-control': 'no-store'}}));
  await jump.p.goto(B + '/attack-map/', {waitUntil: 'load'});
  await status(jump.p, 'Live');
  jumpMinute = 80000;
  await jump.p.waitForFunction(() => document.getElementById('am-n-minute').textContent === '80,000', null, {timeout: 8000});
  ok(await text(jump.p, '#am-n-minute') === '80,000', 'counters: reduced motion shows the new real reading');
  await jump.ctx.close();

  // Idle pause: a short limit is set on the page for this check only. The live page uses five minutes.
  const idle = await open(b, vp, {});
  await idle.p.goto(B + '/attack-map/', {waitUntil: 'load'});
  await status(idle.p, 'Live');
  await idle.p.evaluate(() => document.documentElement.setAttribute('data-idle-ms', '1200'));
  await idle.p.evaluate(() => document.dispatchEvent(new Event('pointerdown')));
  await idle.p.waitForFunction(() => !document.getElementById('am-resume').hidden, null, {timeout: 5000});
  ok(await text(idle.p, '#am-resume') === 'Tap to resume' && await status(idle.p, 'Paused'), 'idle: the page pauses and offers Tap to resume');
  ok(await idle.p.$eval('#am-pause', e => e.hidden) && await idle.p.evaluate(() => document.activeElement && document.activeElement.id === 'am-resume'), 'idle: Pause is hidden and focus is on Tap to resume');
  await idle.p.screenshot({path: `${SHOTS}/idle-paused.png`});
  const beforeResume = await idle.p.evaluate(() => document.getElementById('am-status-text').textContent);
  await idle.p.keyboard.press('Enter');
  ok(await idle.p.$eval('#am-resume', e => e.hidden) && await idle.p.$eval('#am-pause', e => !e.hidden) && await status(idle.p, 'Live'), `idle: Enter on Tap to resume catches up with the live feed (${beforeResume})`);
  await idle.ctx.close();

  if (process.env.LIVE) {
    const live = await open(b, vp);
    const r = await live.p.goto(B + '/api/attackmap');
    const body = await r.json().catch(() => ({}));
    ok(r.status() === 200 && body.schema === 1 && body.recorded === false, `live feed: answers (${r.status()})`);
    ok(body.pollSeconds === 20, `live feed: asks again every 20 seconds (${body.pollSeconds})`);
    ok(body.batches?.[0]?.alerts?.length > 0 && body.batches[0].alerts.length <= 35, `live feed: batch holds real alerts, at most 35 (${body.batches?.[0]?.alerts?.length})`);
    for (const [name, good] of [['alerts', body.batches?.[0]?.alerts?.length > 0], ['counters', body.stats?.day > 0], ['services', Object.keys(body.types || {}).length > 0],
      ['month', body.month?.sources?.length > 0], ['ports', body.ports?.top?.length > 0], ['web paths', body.urls?.top?.length > 0],
      ['hourly trend', Object.keys(body.trend?.series || {}).length > 0], ['what changed', body.changes?.rows?.length > 0]]) ok(good, `live feed: ${name}`);
    console.log(`INFO live feed: ${body.radar ? 'Cloudflare Radar figures present' : 'no Cloudflare Radar figures (no token set, or Cloudflare did not answer)'}`);
    await live.p.goto(B + '/attack-map/', {waitUntil: 'load'});
    ok(await status(live.p, 'Live'), 'live feed: the page goes live');
    await live.p.waitForTimeout(25000);
    ok(await status(live.p, 'Live') && await live.p.$eval('#am-n-hour', e => e.textContent !== '–'), 'live feed: still live 25 seconds later');
    await live.p.screenshot({path: `${SHOTS}/live.png`, fullPage: true});
    ok(live.errs.length === 0, `live feed: no console/CSP/page errors ${live.errs.join(' | ')}`);
    await live.ctx.close();
  }

  axe.report(ok);
  await b.close();
  console.log(fail ? `\n${fail} FAILED` : '\nALL PASS');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('FAIL ' + (e && e.stack || e)); process.exit(1); });
