// Unit tests for the PQC news filter. Run: node api/shared/_pqc-news.test.js
const {
  plain, relevant, allowedLink, selectItems, SOURCES, MAX_PER_VENDOR, MAX_ITEMS, MAX_VENDOR_ITEMS, MAX_PER_OFFICIAL,
  normUrl, cccsFilterText, parseCccs, headlineLang,
} = require("./pqc-news.js");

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
ok("Canada links may omit www", allowedLink("https://cyber.gc.ca/en/guidance/example", ["cyber.gc.ca", "www.cyber.gc.ca"]) === "https://cyber.gc.ca/en/guidance/example");
ok("other hosts are dropped", allowedLink("https://evil.example/pqc", ["www.ncsc.gov.uk"]) === null);
ok("http links are dropped", allowedLink("http://www.ncsc.gov.uk/blogs/example", ["www.ncsc.gov.uk"]) === null);
ok("dedupe ignores a leading www", normUrl("https://www.cyber.gc.ca/en/guidance/example/") === normUrl("https://cyber.gc.ca/en/guidance/example"));

const early = "x".repeat(640) + " post-quantum cryptography";
ok("Canada empty summary uses the first 1000 content characters", /post-quantum/.test(cccsFilterText("Prepare for future cryptographic threats", "", early)));
ok("Canada ignores a strong term after the first 1000 characters", cccsFilterText("Prepare for future cryptographic threats", "", "x".repeat(1000) + " post-quantum") === "x".repeat(1000));
ok("Canada does not read content when the title is unrelated", cccsFilterText("Online banking safety", "", "post-quantum cryptography") === "");
ok("Canada keeps a non-empty summary", cccsFilterText("Cryptographic threats", "Short summary", "post-quantum") === "Short summary");

const atom = `<feed><entry><title>Advances in artificial intelligence reinforce the need to prepare for future cryptographic threats</title>
<link href="https://cyber.gc.ca/en/guidance/advances-artificial-intelligence-reinforce-need-prepare-future-cryptographic-threats"/>
<updated>2026-12-05T17:43:26Z</updated><summary><![CDATA[]]></summary>
<content><![CDATA[${"Intro text. ".repeat(50)} organizations are already preparing to move to post-quantum cryptography.]]></content></entry></feed>`;
const parsed = parseCccs(atom);
ok("Canada parser recovers the empty-summary item", parsed.length === 1 && /post-quantum/.test(parsed[0].summary) && parsed[0].link.startsWith("https://cyber.gc.ca/"));

ok("German headline is labelled", headlineLang("BSI rät zu zügigem Umstieg auf quantensichere Kryptografie", "de") === "de");
ok("French headline is labelled", headlineLang("Avis de l'ANSSI sur les courbes elliptiques", "fr") === "fr");
ok("English headline from a German source is not labelled", headlineLang("BSI says organisations should move to post-quantum cryptography", "de") === "");
ok("English headline from a French source is not labelled", headlineLang("ANSSI guidance for the post-quantum transition", "fr") === "");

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
ok("vendor items are marked not official", selected.every((i) => i.official === false));

const ranked = selectItems([
  { title: "Vendor PQC note", summary: "", link: "https://blog.cloudflare.com/new/", date: "2026-12-20", source: "Cloudflare", hosts, vendor: true },
  { title: "Official PQC note", summary: "", link: "https://www.ncsc.gov.uk/blogs/official/", date: "2026-12-10", source: "NCSC", hosts: ["www.ncsc.gov.uk"], vendor: false },
  { title: "Same Canada note", summary: "post-quantum", link: "https://www.cyber.gc.ca/en/guidance/same/", date: "2026-12-05", source: "CCCS", hosts: ["www.cyber.gc.ca", "cyber.gc.ca"], vendor: false },
  { title: "Same Canada note", summary: "post-quantum", link: "https://cyber.gc.ca/en/guidance/same/", date: "2026-12-05", source: "CCCS", hosts: ["www.cyber.gc.ca", "cyber.gc.ca"], vendor: false },
], now);
ok("official items rank ahead of a newer vendor item", ranked[0].source === "NCSC" && ranked[0].official === true && ranked[ranked.length - 1].source === "Cloudflare");
ok("www and non-www Canada links collapse to one item", ranked.filter((i) => i.source === "CCCS").length === 1);

const manyOfficial = [];
for (let i = 0; i < 8; i++) {
  manyOfficial.push({ title: "NCSC PQC note " + i, summary: "", link: "https://www.ncsc.gov.uk/blogs/n" + i, date: "2026-12-" + String(10 + i).padStart(2, "0"), source: "NCSC", hosts: ["www.ncsc.gov.uk"], vendor: false });
}
ok("official cap stays generous", selectItems(manyOfficial, now).length === MAX_PER_OFFICIAL && MAX_PER_OFFICIAL >= 6);

const manyVendor = [];
for (const source of ["Cloudflare", "Google", "Microsoft", "AWS", "Cloudflare"]) {
  for (let i = 0; i < 4; i++) {
    const host = source === "Cloudflare" ? "blog.cloudflare.com" : source === "Google" ? "blog.google" : source === "Microsoft" ? "www.microsoft.com" : "aws.amazon.com";
    manyVendor.push({ title: source + " PQC " + i, summary: "", link: "https://" + host + "/" + source + i, date: "2026-12-1" + i, source, hosts: [host], vendor: true });
  }
}
const vendorSelected = selectItems(manyVendor, now);
ok("vendors stay within half the cap and three per vendor", vendorSelected.length <= MAX_VENDOR_ITEMS && vendorSelected.length <= MAX_ITEMS && ["Cloudflare", "Google", "Microsoft", "AWS"].every((s) => vendorSelected.filter((i) => i.source === s).length <= MAX_PER_VENDOR));
ok("allowlist covers the planned feeds including Canada", SOURCES.length === 12 && SOURCES.some((s) => s.source === "CCCS") && !SOURCES.some((s) => /cyber\.gov\.au/.test(s.url)) && SOURCES.every((s) => s.url.startsWith("https://") && s.hosts.length));
ok("API cap is 24", MAX_ITEMS === 24 && MAX_VENDOR_ITEMS === 12);

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}
console.log("ALL-TESTS-PASSED");
