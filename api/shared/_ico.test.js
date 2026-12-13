// Unit tests for the ICO source: parsing the search API's JSON and the news/enforcement filters.
// Run: node api/shared/_ico.test.js
const { parseResults, keepNews, keepEnforcement, toItems, looksWelsh, ENDPOINT, NEWS_ROOT, ENFORCEMENT_ROOT } = require("./ico.js");

let failed = 0;
function ok(name, cond, extra) {
  if (!cond) { failed++; console.error("FAIL", name, extra || ""); } else console.log("PASS", name);
}
const r = (o) => Object.assign({ filterItemMetaData: "1 December 2026, News", title: "T", createdDateTime: "2026-12-01T10:00:00Z", id: 1, url: "/about-the-ico/x/", description: "" }, o);

ok("endpoint and roots", ENDPOINT === "https://ico.org.uk/api/search" && NEWS_ROOT === 2816 && ENFORCEMENT_ROOT === 17222);

// parsing
const parsed = parseResults({ results: [
  r({ id: 7, title: "Home Office reprimanded after personal information failings", url: "/about-the-ico/media-centre/news-and-blogs/2026/11/home-office-reprimanded/", description: "We have\u00A0reprimanded the Home Office.", createdDateTime: "2026-11-24T18:00:33.883Z" }),
  r({ title: "No url", url: "" }),
  r({ title: "Bad url", url: "https://evil.example/x" }),
  r({ title: "Protocol relative", url: "//evil.example/x" }),
  r({ title: "No date", createdDateTime: "nope" }),
  { id: 9 },
  null,
] }, "news");
ok("parse: keeps only well-formed rows", parsed.length === 1);
ok("parse: url is prefixed with the ICO origin", parsed[0].url === "https://ico.org.uk/about-the-ico/media-centre/news-and-blogs/2026/11/home-office-reprimanded/");
ok("parse: createdDateTime is the date, as ISO", parsed[0].date === "2026-11-24T18:00:33.883Z");
ok("parse: non-breaking spaces are tidied", parsed[0].description === "We have reprimanded the Home Office.");
ok("parse: tags are removed, including a tag nested inside another",
  parseResults({ results: [r({ title: "<p>Home Office <strong>reprimanded</strong></p>", description: "We have <b>reprimanded</b> the Home Office. <scr<script>ipt>alert(1)</scr<script>ipt>" })] }, "news")[0].description.indexOf("<script") === -1 &&
  parseResults({ results: [r({ title: "x", description: "<p>We have <b>reprimanded</b> the Home Office.</p>" })] }, "news")[0].description === "We have reprimanded the Home Office.");
ok("parse: bad input gives no rows", parseResults(null, "news").length === 0 && parseResults({}, "news").length === 0 && parseResults({ results: "x" }, "news").length === 0);

// news filter
const news = (title, description = "", meta = "1 December 2026, News", url = "/about-the-ico/media-centre/news-and-blogs/2026/12/x/") => parseResults({ results: [r({ title, description, filterItemMetaData: meta, url })] }, "news")[0];
ok("news keeps a cyber-attack reprimand story", keepNews(news("“'Password1' is not an appropriate password”: Two Welsh organisations reprimanded after cyber-attack", "We have issued reprimands to Ogi Networks Limited")));
ok("news keeps a breach story", keepNews(news("ICO takes action after data breach at council", "A personal data breach")));
ok("news keeps a fine story", keepNews(news("Reddit withdraws appeal and accepts £14.47m fine for children's privacy failures")));
ok("news keeps a phishing/scam warning", keepNews(news("GTA 6 release could create opportunities for scammers")));
ok("news drops site maintenance", !keepNews(news("ico.org.uk unavailable this weekend due to essential scheduled maintenance", "", "10 December 2026, Announcement")));
ok("news drops admin and speeches", !keepNews(news("Paul's opening speech at conference", "security of data", "13 October 2026, Speech")));
ok("news drops stories with no security or enforcement angle", !keepNews(news("ICO review finds age checks can be privacy friendly")));
ok("news drops nuisance-call fines", !keepNews(news("Solar firm made almost 500 nuisance calls every day for a year", "We have fined a solar panel company £105,000 after it made nuisance calls")));
const welsh = news("Dyw 'Password1' ddim yn gyfrinair priodol: Ceryddu dau sefydliad Cymreig ar ôl ymosodiad seiber", "Mae Swyddfa'r Comisiwn Gwybodaeth (ICO) wedi rhoi cerydd i ddau sefydliad");
ok("news drops the Welsh duplicate", !keepNews(welsh) && looksWelsh(welsh.title + " " + welsh.description, welsh.url));
ok("a /cy/ url is Welsh", looksWelsh("x", "/cy/about-the-ico/x/"));
ok("English text is not Welsh", !looksWelsh("We have issued reprimands to two Welsh organisations after a cyber-attack", "/about-the-ico/x/"));

// enforcement filter
const enf = (title, description, meta) => parseResults({ results: [r({ title, description, filterItemMetaData: meta, url: "/action-weve-taken/enforcement/2026/10/x/" })] }, "enforcement")[0];
ok("enforcement keeps a security reprimand", keepEnforcement(enf("Ogi Networks Limited", "Welsh organisation reprimanded after cyber-attack exposed children's data", "14 October 2026, Reprimands")));
ok("enforcement keeps a breach enforcement notice", keepEnforcement(enf("Example Council", "Failure to report a personal data breach and to protect personal data", "1 October 2026, Enforcement notices")));
ok("enforcement keeps a monetary penalty for a breach", keepEnforcement(enf("Example Ltd", "Fined after a ransomware attack exposed customer data", "1 October 2026, Monetary penalties, General business")));
ok("enforcement drops nuisance-call and marketing penalties", !keepEnforcement(enf("Dynacell Limited", "made 93,198 unsolicited direct marketing calls to subscribers registered with the TPS", "21 June 2026, Monetary penalties")) &&
  !keepEnforcement(enf("Bluon Energy Ltd", "was fined £105,000 for instigating 194,379 nuisance calls", "4 November 2026, Monetary penalties")));
ok("enforcement drops prosecutions (they name individuals)", !keepEnforcement(enf("Geoffrey Smith", "A council worker who unlawfully accessed hundreds of personal records", "17 July 2026, Prosecutions")));
ok("enforcement drops entries with no security or breach angle", !keepEnforcement(enf("Dudley Metropolitan Borough Council", "reprimand after audio recording was enabled across its CCTV system", "27 November 2026, Reprimands")) &&
  !keepEnforcement(enf("London Borough of Croydon", "", "3 December 2026, Enforcement notices")));
ok("enforcement drops unknown entry types", !keepEnforcement(enf("Example", "cyber attack breach", "1 October 2026, Decision notice")));

// feed items
const items = toItems(
  parseResults({ results: [r({ title: "Home Office reprimanded after personal information failings at UK border", description: "reprimanded", url: "/n/home-office/" })] }, "news"),
  parseResults({ results: [r({ title: "Ogi Networks Limited", description: "reprimanded after cyber-attack", filterItemMetaData: "14 October 2026, Reprimands", url: "/e/ogi/", createdDateTime: "2026-10-19T10:00:00Z" })] }, "enforcement"));
ok("items: source is ICO for both", items.length === 2 && items.every((i) => i.source === "ICO"));
ok("items: an enforcement entry is titled with its action and carries the organisation", items[1].title === "ICO reprimand: Ogi Networks Limited" && items[1].ico.org === "Ogi Networks Limited" && items[1].ico.action === "Reprimand");
ok("items: the ICO's own created date is used (not the decision date)", items[1].date === "2026-10-19T10:00:00.000Z");
ok("items: links are on ico.org.uk", items.every((i) => i.link.startsWith("https://ico.org.uk/")));

// the collector carries ICO items through and builds incident rows
(async () => {
  const { collectNews } = require("./news.js");
  const now = Date.parse("2026-12-10T12:00:00Z");
  const fresh = items.map((i) => Object.assign({}, i, { date: i.ico.kind === "enforcement" ? "2026-12-02T10:00:00Z" : "2026-12-04T10:00:00Z" }));
  const out = collectNews(fresh, 50, now, { limit: 50, maxAgeDays: 30, perDay: 100, head: 0, summary: true, incidents: true });
  const e = out.find((i) => i.title.startsWith("ICO reprimand"));
  ok("collector: enforcement entry has an ICO action incident with its organisation", e && e.incident && e.incident.type === "ico" && e.incident.org === "Ogi Networks Limited" && e.incident.action === "Reprimand" && e.incident.confidence === 1, JSON.stringify(e));
  ok("collector: the default (homepage) view carries no incident field", collectNews(fresh, 50, now).every((i) => !("incident" in i)));
  if (failed) { console.error(failed + " failed"); process.exit(1); }
  console.log("All tests passed");
})();
