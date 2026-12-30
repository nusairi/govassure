// Minimal dependency-free RSS/Atom parser.
// Returns [{ title, link, date, summary }] sorted newest-first.

function decode(s) {
  if (!s) return "";
  // Unwrap CDATA, decode entities once (&amp; last so &amp;lt; stays as &lt;),
  // then strip tags, so a feed cannot hide markup as &lt;script&gt;.
  s = String(s).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
  s = s
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
  s = s.replace(/<[^>]*>?/g, "");
  return s.replace(/\s+/g, " ").trim();
}

function tag(block, name) {
  const m = block.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)<\\/${name}>`, "i"));
  return m ? m[1] : "";
}

// ---- images: only what the publisher puts in its own feed item ----
// Order of preference: media:content / media:thumbnail (largest), an image enclosure, a feed <image> element,
// then the first real <img> in the description or content. https only; nothing is downloaded or rehosted.
const GENERIC_IMG = /logo|favicon|sprite|placeholder|fallback|default[-_.]|blank|spacer|1x1|pixel|avatar|gravatar|emoji|feedburner|doubleclick|\/ads?\//i;
function cleanImage(u) {
  if (typeof u !== "string") return "";
  let s = u.replace(/&amp;/g, "&").trim().replace(/ /g, "%20");
  if (!/^https:\/\/[^\s"'<>]+$/i.test(s) || s.length > 600) return "";
  try { const p = new URL(s); if (p.protocol !== "https:" || !p.hostname) return ""; s = p.href; } catch { return ""; }
  return GENERIC_IMG.test(s) ? "" : s;
}
function attr(tagText, name) {
  const m = tagText.match(new RegExp("\\b" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)')", "i"));
  return m ? (m[1] !== undefined ? m[1] : m[2]) : "";
}
function imageOf(block) {
  let best = null;
  const consider = (url, width) => {
    const u = cleanImage(url);
    if (u && (!best || (width || 0) > best.w)) best = { url: u, w: width || 0 };
  };
  for (const t of block.match(/<media:(?:content|thumbnail)\b[^>]*>/gi) || []) {
    const type = attr(t, "type").toLowerCase(), medium = attr(t, "medium").toLowerCase();
    if (/^<media:content/i.test(t) && (type && !type.startsWith("image/") || medium && medium !== "image")) continue;
    consider(attr(t, "url"), Number(attr(t, "width")) || 0);
  }
  if (!best) for (const t of block.match(/<enclosure\b[^>]*>/gi) || []) { if (/^image\//i.test(attr(t, "type"))) consider(attr(t, "url"), 0); }
  if (!best) for (const t of block.match(/<link\b[^>]*rel=["']enclosure["'][^>]*>/gi) || []) { if (/^image\//i.test(attr(t, "type"))) consider(attr(t, "href"), 0); }
  if (!best) { const im = block.match(/<image>\s*(?:<!\[CDATA\[)?\s*(https?:[^<\s\]]+)/i); if (im) consider(im[1], 0); }
  if (!best) {
    // an <img> inside the description / content (entity-encoded or CDATA)
    const html = ["description", "content:encoded", "content", "summary"].map((n) => tag(block, n)).join(" ")
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
    for (const t of html.match(/<img\b[^>]*>/gi) || []) {
      const w = Number(attr(t, "width")) || 0, h = Number(attr(t, "height")) || 0;
      if ((w && w < 80) || (h && h < 80)) continue;
      consider(attr(t, "src"), w);
      if (best) break;
    }
  }
  return best;
}

function imgFields(block) {
  const im = imageOf(block);
  return im ? (im.w ? { image: im.url, imageW: im.w } : { image: im.url }) : {};
}

function parseFeed(xml, summaryLimit = 220) {
  const items = [];
  const limit = Number.isFinite(summaryLimit) && summaryLimit > 0 ? summaryLimit : 220;
  // RSS <item> ... </item>
  const rss = xml.match(/<item[\s\S]*?<\/item>/gi) || [];
  for (const block of rss) {
    items.push({
      title: decode(tag(block, "title")),
      link: decode(tag(block, "link")),
      date: tag(block, "pubDate") || tag(block, "dc:date") || "",
      summary: decode(tag(block, "description")).slice(0, limit),
      ...imgFields(block),
    });
  }
  // Atom <entry> ... </entry>
  const atom = xml.match(/<entry[\s\S]*?<\/entry>/gi) || [];
  for (const block of atom) {
    const linkM = block.match(/<link[^>]*href="([^"]+)"/i);
    items.push({
      title: decode(tag(block, "title")),
      link: linkM ? linkM[1] : decode(tag(block, "id")),
      date: tag(block, "updated") || tag(block, "published") || "",
      summary: decode(tag(block, "summary") || tag(block, "content")).slice(0, limit),
      ...imgFields(block),
    });
  }
  return items;
}

async function fetchFeed(url, source, timeoutMs = 6000, summaryLimit = 220) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, {
      signal: ctrl.signal,
      headers: { "User-Agent": "www.govassured.com-dashboard/1.0", Accept: "application/rss+xml, application/xml, text/xml" },
    });
    if (!r.ok) return [];
    const xml = await r.text();
    return parseFeed(xml, summaryLimit).map((i) => ({ ...i, source }));
  } catch {
    return [];
  } finally {
    clearTimeout(t);
  }
}

// Like fetchFeed, but a feed that fails (fetchFeed returns []) falls back to the last non-empty result
// this instance saw for the same URL, for up to 6 hours. Without this a brief upstream failure silently
// drops that source's items, and the list differs from the one served a moment earlier by another instance.
const KEEP_MS = 6 * 3600 * 1000;
const lastFeed = new Map();
async function fetchFeedKeep(url, source, timeoutMs, summaryLimit) {
  const items = await fetchFeed(url, source, timeoutMs, summaryLimit);
  if (items.length) { lastFeed.set(url, { at: Date.now(), items }); return items; }
  const prev = lastFeed.get(url);
  return prev && Date.now() - prev.at < KEEP_MS ? prev.items : items;
}

module.exports = { cleanImage, imageOf, parseFeed, fetchFeed, fetchFeedKeep, decode };
