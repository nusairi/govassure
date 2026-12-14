// Optional picture for a story whose feed has none (or only a tiny thumbnail): the og:image the publisher
// puts in the head of its own article page. Cheap by design:
//  - only publisher hosts we already read feeds from (so a feed cannot point us at an arbitrary server)
//  - the newest stories only, a few at a time, each fetch with a tight timeout, reading just the page head
//  - a hard overall deadline: whatever has not answered by then is simply left for the next request, because
//    results (and misses) are cached on the instance
//  - nothing is downloaded or rehosted: we only keep the URL; the browser loads the picture from the publisher.
const { cleanImage } = require("./_rss");

const HOSTS = /(^|\.)(infosecurity-magazine\.com|bleepingcomputer\.com|bitdefender\.com|computerweekly\.com|theregister\.com|ncsc\.gov\.uk|gov\.uk|bbc\.co\.uk|bbc\.com|theguardian\.com|thehackernews\.com|scworld\.com)$/i;
const OK_MS = 12 * 3600 * 1000, MISS_MS = 60 * 60 * 1000, MAX_CACHE = 800;
const CANDIDATES = 80, CONCURRENCY = 12, FETCH_MS = 1500, DEADLINE_MS = 800, HEAD_BYTES = 160 * 1024;
const GOV_GENERIC = /govuk-opengraph|opengraph-image|ncsc-?logo|default-og/i;
function httpsUrl(raw) {
  const t = String(raw || "").replace(/&amp;/g, "&").trim().replace(/ /g, "%20");
  if (t.length > 600) return "";
  try { const p = new URL(t); return p.protocol === "https:" ? p.href : ""; } catch { return ""; }
}
const cache = new Map();   // article url -> { at, image }

function metaImages(html) {
  const out = [];
  for (const m of html.match(/<meta\b[^>]*>/gi) || []) {
    if (!/(?:property|name)\s*=\s*["'](?:og:image|og:image:url|og:image:secure_url|twitter:image|twitter:image:src)["']/i.test(m)) continue;
    const c = m.match(/\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    if (c) out.push((c[1] !== undefined ? c[1] : c[2]).trim());
  }
  return out;
}
function pick(html, pageUrl) {
  for (const raw of metaImages(html)) {
    let abs = raw;
    try { abs = new URL(raw.replace(/&amp;/g, "&"), pageUrl).href; } catch { continue; }
    // NCSC's own alert artwork is named "alert-no-logo-...": the generic "logo" filter would drop it, so on
    // ncsc.gov.uk only real logo files are treated as generic. The URL is kept as is and hotlinked.
    const ncscArt = /^https:\/\/www\.ncsc\.gov\.uk\//i.test(abs) && /no-logo/i.test(abs);
    const u = ncscArt ? httpsUrl(abs) : cleanImage(abs);
    if (u && !GOV_GENERIC.test(u)) return u;
  }
  return "";
}

async function readHead(url) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), FETCH_MS);
  try {
    const r = await fetch(url, { signal: ctrl.signal, redirect: "follow", headers: { "User-Agent": "www.govassured.com-dashboard/1.0", Accept: "text/html" } });
    if (!r.ok || !r.body) return "";
    const reader = r.body.getReader(), dec = new TextDecoder("utf-8", { fatal: false });
    let html = "", n = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      n += value.length; html += dec.decode(value, { stream: true });
      if (/<\/head>/i.test(html) || n > HEAD_BYTES) break;
    }
    try { await reader.cancel(); } catch {}
    return pick(html, r.url || url);
  } catch { return ""; } finally { clearTimeout(t); }
}

function hostOf(u) { try { return new URL(u).hostname; } catch { return ""; } }
function eligible(u) {
  try { const p = new URL(u); return p.protocol === "https:" && HOSTS.test(p.hostname); } catch { return false; }
}

// items: the payload list ({ url, image?, imageW? }); mutated in place. Resolves by the deadline at the latest.
async function enrichImages(items) {
  const now = Date.now();
  // official sources first (they have their own block on the page), then newest first
  const offFirst = (i) => (/ncsc\.gov\.uk|(^|\.)gov\.uk$/i.test(hostOf(i.url)) ? 0 : 1);
  const want = items.filter((i) => (!i.image || (i.imageW && i.imageW < 400)) && eligible(i.url))
    .map((i, k) => [i, k]).sort((a, b) => offFirst(a[0]) - offFirst(b[0]) || a[1] - b[1]).map((x) => x[0]);
  const fresh = [];
  // NCSC stories are always looked up, wherever they sit in the list
  const ncsc = want.filter((i) => /(^|\.)ncsc\.gov\.uk$/i.test(hostOf(i.url)));
  const cands = ncsc.concat(want.filter((i) => ncsc.indexOf(i) === -1).slice(0, CANDIDATES));
  for (const i of cands) {
    const c = cache.get(i.url);
    if (c && now - c.at < (c.image ? OK_MS : MISS_MS)) { if (c.image) { i.image = c.image; delete i.imageW; } continue; }
    fresh.push(i);
  }
  if (!fresh.length) return;
  let next = 0;
  const worker = async () => {
    while (next < fresh.length) {
      const i = fresh[next++];
      const image = await readHead(i.url);
      if (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value);
      cache.set(i.url, { at: Date.now(), image });
      if (image) { i.image = image; delete i.imageW; }
    }
  };
  const all = Promise.all(Array.from({ length: Math.min(CONCURRENCY, fresh.length) }, worker));
  await Promise.race([all, new Promise((r) => setTimeout(r, DEADLINE_MS))]);
}

module.exports = { enrichImages, pick, metaImages, eligible, _cache: cache };
