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

function parseFeed(xml) {
  const items = [];
  // RSS <item> ... </item>
  const rss = xml.match(/<item[\s\S]*?<\/item>/gi) || [];
  for (const block of rss) {
    items.push({
      title: decode(tag(block, "title")),
      link: decode(tag(block, "link")),
      date: tag(block, "pubDate") || tag(block, "dc:date") || "",
      summary: decode(tag(block, "description")).slice(0, 220),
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
      summary: decode(tag(block, "summary") || tag(block, "content")).slice(0, 220),
    });
  }
  return items;
}

async function fetchFeed(url, source, timeoutMs = 6000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, {
      signal: ctrl.signal,
      headers: { "User-Agent": "www.govassured.com-dashboard/1.0", Accept: "application/rss+xml, application/xml, text/xml" },
    });
    if (!r.ok) return [];
    const xml = await r.text();
    return parseFeed(xml).map((i) => ({ ...i, source }));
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
async function fetchFeedKeep(url, source, timeoutMs) {
  const items = await fetchFeed(url, source, timeoutMs);
  if (items.length) { lastFeed.set(url, { at: Date.now(), items }); return items; }
  const prev = lastFeed.get(url);
  return prev && Date.now() - prev.at < KEEP_MS ? prev.items : items;
}

module.exports = { parseFeed, fetchFeed, fetchFeedKeep, decode };
