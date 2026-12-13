// Unit tests for story images: feed extraction (publisher-supplied only, https only) and the og:image reader.
// Run: node api/shared/_images.test.js
const { parseFeed, cleanImage } = require("./_rss.js");
const { pick, eligible, enrichImages, _cache } = require("./ogimage.js");
const { collectNews } = require("./news.js");

let failed = 0;
function ok(name, cond, extra) { if (!cond) { failed++; console.error("FAIL", name, extra || ""); } else console.log("PASS", name); }
const rss = (inner) => `<rss xmlns:media="http://search.yahoo.com/mrss/" xmlns:content="http://purl.org/rss/1.0/modules/content/"><channel><item><title>T</title><link>https://example.com/a</link><pubDate>Fri, 11 Dec 2026 10:00:00 GMT</pubDate><description>D</description>${inner}</item></channel></rss>`;
const img = (inner) => parseFeed(rss(inner))[0].image;

ok("media:content (image) is read", img('<media:content url="https://cdn.example.com/a.jpg" medium="image" width="800"/>') === "https://cdn.example.com/a.jpg");
ok("the widest media:content wins", img('<media:content width="140" url="https://c.example.com/s.jpg"/><media:content width="960" url="https://c.example.com/l.jpg"/><media:content width="460" url="https://c.example.com/m.jpg"/>') === "https://c.example.com/l.jpg");
ok("media:thumbnail is read, with its width", (() => { const i = parseFeed(rss('<media:thumbnail width="240" height="135" url="https://i.example.com/t.png"/>'))[0]; return i.image === "https://i.example.com/t.png" && i.imageW === 240; })());
ok("an image enclosure is read", img('<enclosure url="https://e.example.com/x.jpg" type="image/jpeg" length="1"/>') === "https://e.example.com/x.jpg");
ok("an audio/video enclosure is not an image", img('<enclosure url="https://e.example.com/x.mp3" type="audio/mpeg" length="1"/>') === undefined && img('<media:content url="https://e.example.com/v.mp4" type="video/mp4"/>') === undefined);
ok("a feed <image> element is read", img("<image>https://cdn.example.com/hero%20a.jpeg</image>") === "https://cdn.example.com/hero%20a.jpeg");
const rssD = (d) => parseFeed(`<rss><channel><item><title>T</title><link>https://example.com/a</link><description>${d}</description></item></channel></rss>`)[0].image;
ok("an <img> in an entity-encoded description is read", rssD('&lt;p&gt;&lt;img src="https://p.example.com/pic.jpg" width="600"&gt; text&lt;/p&gt;') === "https://p.example.com/pic.jpg");
ok("an <img> in content:encoded (CDATA) is read", img('<content:encoded><![CDATA[<img src="https://p.example.com/c.jpg" alt="">]]></content:encoded>') === "https://p.example.com/c.jpg");
ok("tracking pixels and tiny images are ignored", rssD('&lt;img src="https://p.example.com/p.gif" width="1" height="1"&gt;') === undefined && rssD('&lt;img src="https://feeds.feedburner.com/~r/x/pixel.gif"&gt;') === undefined);
ok("http, data: and javascript: images are dropped (https only)", img('<media:content url="http://insecure.example.com/a.jpg" medium="image"/>') === undefined && img('<media:content url="data:image/png;base64,AAAA" medium="image"/>') === undefined && img('<media:thumbnail url="javascript:alert(1)"/>') === undefined);
ok("logos and generic fallbacks are not used as a story picture", img('<media:content url="https://www.example.com/images/fallback-image.png" medium="image"/>') === undefined && img('<media:content url="https://www.example.com/logo.png" medium="image"/>') === undefined);
ok("&amp; in a feed URL is decoded; spaces are encoded", cleanImage("https://a.example.com/i.jpg?w=1&amp;q=2") === "https://a.example.com/i.jpg?w=1&q=2" && cleanImage("https://a.example.com/Hero Images/x.jpg") === "https://a.example.com/Hero%20Images/x.jpg");
ok("quotes, angle brackets and over-long URLs are refused", cleanImage('https://a.example.com/x"onerror=1') === "" && cleanImage("https://a.example.com/" + "a".repeat(700)) === "");
ok("an Atom entry with an image enclosure link is read", parseFeed('<feed><entry><title>T</title><link href="https://example.com/b"/><updated>2026-12-11T10:00:00Z</updated><link rel="enclosure" type="image/jpeg" href="https://a.example.com/e.jpg"/></entry></feed>')[0].image === "https://a.example.com/e.jpg");
ok("an item with no picture has no image field at all", !("image" in parseFeed(rss(""))[0]));

// og:image reader
const page = (m) => `<html><head>${m}</head><body></body></html>`;
ok("og:image is read (either attribute order)", pick(page('<meta property="og:image" content="https://x.example.com/o.jpg"/>'), "https://x.example.com/p") === "https://x.example.com/o.jpg" && pick(page('<meta content="https://x.example.com/r.jpg" property="og:image">'), "https://x.example.com/p") === "https://x.example.com/r.jpg");
ok("twitter:image is the fallback", pick(page('<meta name="twitter:image" content="https://x.example.com/t.jpg">'), "https://x.example.com/p") === "https://x.example.com/t.jpg");
ok("a relative og:image is resolved against the article, a generic GOV.UK image is skipped for the real one", pick(page('<meta property="og:image" content="https://www.gov.uk/assets/frontend/govuk-opengraph-image-abc.png"><meta property="og:image" content="https://assets.publishing.service.gov.uk/media/1/pic.png">'), "https://www.gov.uk/x") === "https://assets.publishing.service.gov.uk/media/1/pic.png" && pick(page('<meta property="og:image" content="/img/a.jpg">'), "https://x.example.com/p") === "https://x.example.com/img/a.jpg");
ok("an http og:image or none gives nothing", pick(page('<meta property="og:image" content="http://x.example.com/o.jpg">'), "https://x.example.com/p") === "" && pick(page(""), "https://x.example.com/p") === "");
ok("only publisher hosts are fetched (no arbitrary feed link)", eligible("https://www.bleepingcomputer.com/news/x/") && eligible("https://www.bbc.co.uk/news/articles/x") && !eligible("https://evil.example.com/x") && !eligible("http://www.bleepingcomputer.com/x") && !eligible("https://bleepingcomputer.com.evil.com/x") && !eligible("https://ico.org.uk/x"));

(async () => {
  // enrichment: cached results fill in, a failed fetch is a miss that does not throw, pictures from the feed are kept
  const realFetch = global.fetch; let calls = 0;
  global.fetch = async (u) => {
    calls++;
    if (/boom/.test(u)) throw new Error("net");
    const html = page('<meta property="og:image" content="https://img.example.com/' + encodeURIComponent(u.split("/").pop()) + '.jpg">');
    return { ok: true, url: u, body: new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(html)); c.close(); } }) };
  };
  const items = [
    { url: "https://www.bleepingcomputer.com/news/one" },
    { url: "https://www.bleepingcomputer.com/news/boom" },
    { url: "https://www.theguardian.com/x/has-image", image: "https://i.guim.co.uk/a.jpg", imageW: 700 },
    { url: "https://ico.org.uk/n/x" },
    { url: "https://feeds.bbci.co.uk/x" },
    { url: "https://www.bbc.co.uk/news/articles/thumb", image: "https://ichef.bbci.co.uk/t.jpg", imageW: 240 },
  ];
  await enrichImages(items);
  ok("a story without a picture gets the publisher's og:image", items[0].image === "https://img.example.com/one.jpg");
  ok("a failed page fetch leaves the story without a picture", !items[1].image);
  ok("a feed picture of normal size is kept untouched and not refetched", items[2].image === "https://i.guim.co.uk/a.jpg" && items[2].imageW === 700);
  ok("a tiny feed thumbnail is upgraded to the article's og:image", items[5].image === "https://img.example.com/thumb.jpg" && items[5].imageW === undefined);
  ok("ICO and unknown hosts are never fetched", !items[3].image && !items[4].image && calls === 3, calls);
  const before = calls; await enrichImages(items);
  ok("results and misses are cached (no second fetch)", calls === before);
  _cache.clear(); global.fetch = () => new Promise(() => {});
  const t0 = Date.now(); await enrichImages([{ url: "https://www.bleepingcomputer.com/news/slow" }]);
  ok("a hung publisher cannot hold the response past the deadline", Date.now() - t0 < 2200, Date.now() - t0);
  global.fetch = realFetch;

  // the payload carries the field
  const list = collectNews([
    { title: "A story", link: "https://example.com/s1", date: new Date().toUTCString(), source: "X", image: "https://cdn.example.com/s.jpg", imageW: 900 },
    { title: "B story", link: "https://example.com/s2", date: new Date().toUTCString(), source: "X", image: "http://insecure.example.com/s.jpg" },
    { title: "C story", link: "https://example.com/s3", date: new Date().toUTCString(), source: "X" },
  ]);
  const by = (t) => list.find((i) => i.title === t);
  ok("collectNews passes a https image through as `image`", by("A story").image === "https://cdn.example.com/s.jpg" && by("A story").imageW === 900);
  ok("an http image or none is left out", !("image" in by("B story")) && !("image" in by("C story")));
  if (failed) { console.error(failed + " failed"); process.exit(1); }
  console.log("All tests passed");
})();
