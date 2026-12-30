// Unit tests for the PQC news filter. Run: node api/shared/_pqc-news.test.js
const { plain, relevant, allowedLink, selectItems, SOURCES, MAX_PER_VENDOR } = require("./pqc-news.js");

let failed = 0;
function ok(name, cond, extra) {
  if (!cond) { failed++; console.error("FAIL", name, extra || ""); }
  else console.log("PASS", name);
}

ok("numeric entities become plain text", plain("quantensichere Kryptografie &#228;") === "quantensichere Kryptografie ä");
ok("markup is stripped", plain("A <b>PQC</b> note") === "A PQC note");
ok("strong term matches", relevant("Migration to post-quantum cryptography", ""));
ok("summary term matches", relevant("Accelerating the transition", "Move critical products to post-quantum cryptography"));
ok("bare quantum does not match", !relevant("Quantum physics prize", "A laboratory result"));
ok("quantum plus cryptography in the title matches", relevant("Quantum cryptography workshop", ""));
ok("https link on the source host is kept", allowedLink("https://www.ncsc.gov.uk/blogs/example", ["www.ncsc.gov.uk"]) === "https://www.ncsc.gov.uk/blogs/example");
ok("other hosts are dropped", allowedLink("https://evil.example/pqc", ["www.ncsc.gov.uk"]) === null);
ok("http links are dropped", allowedLink("http://www.ncsc.gov.uk/blogs/example", ["www.ncsc.gov.uk"]) === null);

const hosts = ["blog.cloudflare.com"];
const now = Date.parse("2026-12-30T12:00:00Z");
const selected = selectItems([
  { title: "Post-quantum certificates", summary: "", link: "https://blog.cloudflare.com/a/", date: "2026-12-11", source: "Cloudflare", hosts, vendor: true },
  { title: "Post-quantum certificates", summary: "", link: "https://blog.cloudflare.com/a/", date: "2026-12-11", source: "Cloudflare", hosts, vendor: true },
  { title: "Another PQC post", summary: "", link: "https://blog.cloudflare.com/b/", date: "2026-12-10", source: "Cloudflare", hosts, vendor: true },
  { title: "Third PQC post", summary: "", link: "https://blog.cloudflare.com/c/", date: "2026-12-09", source: "Cloudflare", hosts, vendor: true },
  { title: "Fourth PQC post", summary: "", link: "https://blog.cloudflare.com/d/", date: "2026-12-08", source: "Cloudflare", hosts, vendor: true },
  { title: "Old PQC post", summary: "", link: "https://blog.cloudflare.com/old/", date: "2026-01-01", source: "Cloudflare", hosts, vendor: true },
  { title: "SASE marketing", summary: "No special terms here", link: "https://blog.cloudflare.com/sase/", date: "2026-12-12", source: "Cloudflare", hosts, vendor: true },
  { title: "Off-host PQC", summary: "", link: "https://example.com/pqc", date: "2026-12-12", source: "Cloudflare", hosts, vendor: true },
], now);

ok("duplicates and off-topic items are dropped", selected.length === 3 && selected.every((i) => /PQC|Post-quantum/.test(i.title)));
ok("vendor cap keeps the newest items only", selected.length <= MAX_PER_VENDOR && selected[0].date === "2026-12-11");
ok("old items are dropped", !selected.some((i) => i.url.includes("/old/")));
ok("allowlist covers the planned feeds", SOURCES.length === 11 && SOURCES.every((s) => s.url.startsWith("https://") && s.hosts.length));

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}
console.log("ALL-TESTS-PASSED");
