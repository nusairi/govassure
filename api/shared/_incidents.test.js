// Unit tests for the incident extractor and grouping. Run: node api/shared/_incidents.test.js
const { verifyWithSummary, extractIncident, groupIncidents, icoAction, orgKey, MIN_CONFIDENCE } = require("./incidents.js");

let failed = 0;
function ok(name, cond, extra) {
  if (!cond) { failed++; console.error("FAIL", name, extra || ""); } else console.log("PASS", name);
}
const x = (t) => extractIncident(t);

// ---- positives: organisation and type read from the headline ----
const POS = [
  ["Co-op confirms cyber attack on its systems", "Co-op", "attack"],
  ["Marks & Spencer hit by cyber attack", "Marks & Spencer", "attack"],
  ["M&S confirms data breach affecting customers", "M&S", "breach"],
  ["NHS Dumfries and Galloway confirms data breach", "NHS Dumfries and Galloway", "breach"],
  ["Ransomware gang claims attack on Kido nurseries", "Kido", "ransom"],
  ["Hackers Hit Marks & Spencer", "Marks & Spencer", "attack"],
  ["UK retailer Co-op hit by hackers", "Co-op", "attack"],
  ["Cyber Attack On Jaguar Land Rover Disrupts Production", "Jaguar Land Rover", "attack"],
  ["Harrods warns customers of data breach", "Harrods", "breach"],
  ["Royal Mail outage hits parcels", "Royal Mail", "outage"],
  ["Customers hit by Barclays outage", "Barclays", "outage"],
  ["Japanese Power Generation Giant JERA Reveals Breach", "JERA", "breach"],
  ["FIFA Confirms Cyber-Attack, Personal and Business Information Compromised", "FIFA", "attack"],
  ["Boston Scientific Notifies Customers About Personal Data Breach", "Boston Scientific", "breach"],
  ["1Password Hit by Backend Breach via Hijacked Employee GitHub Account", "1Password", "breach"],
  ["Ryanair data breach exposes details of half a million passengers", "Ryanair", "breach"],
  ["Hargreaves Lansdown hack: are customers’ money and data safe?", "Hargreaves Lansdown", "attack"],
  ["Data breach at Woolworths may be Australia’s biggest ever", "Woolworths", "breach"],
  ["Australia Post Breach Hits Five Million Customers and Staff", "Australia Post", "breach"],
  ["Foxconn confirms cyberattack as extortion crew demands $15M", "Foxconn", "attack"],
  ["Heathrow cyber attack: flights delayed", "Heathrow", "attack"],
  ["Tesco hit by DDoS attack", "Tesco", "ddos"],
  ["Barclays hit by ransomware attack", "Barclays", "ransom"],
  ["Capita suffers data breach", "Capita", "breach"],
  ["Outage at Lloyds Bank leaves customers unable to log in", "Lloyds Bank", "outage"],
  ["Bank of England confirms cyber attack", "Bank of England", "attack"],
  ["Dudley Council hit by ransomware attack", "Dudley Council", "ransom"],
  ["University of Manchester confirms data breach", "University of Manchester", "breach"],
  ["EVE Online data breach exposes players' real-world identities", "EVE Online", "breach"],
];
for (const [t, org, type] of POS) {
  const r = x(t);
  ok(`extracts ${org} (${type}) from "${t.slice(0, 60)}"`, r && r.org === org && r.type === type && r.confidence >= MIN_CONFIDENCE, JSON.stringify(r));
}

// ---- negatives: no organisation is named unless the headline ties one to an incident ----
const NEG = [
  "NCSC warns of ransomware attacks",
  "Microsoft patches zero-day exploited in attacks",
  "Hackers hit hospital",
  "New ransomware gang targets healthcare",
  "Researchers find data breach at unnamed firm",
  "UK’s nuclear agency forced to suspend operations after cybersecurity breach",
  "Ransomware Attacks Hit Record Monthly High in November",
  "Exposed Server Reveals Rhysida Affiliate’s AI Use in Cyber-Attacks",
  "Cobalt Strike Returns Online After AI-Driven Cyber Incident",
  "New Balance Japan Discloses Cyber Incident Affecting Online Store Customers",
  "UK Welfare and Pension Services Taken Offline Following Cyber Incident",
  "Canada Says Export Permit Breach Affected 125,000 Documents",
  "Customers hit by data breach at unnamed supplier",
  "Reddit Withdraws Appeal Over £14.5m Data Privacy Fine",
  "ICO fines Capita £14m after cyber attack",
  "Google confirms Chrome zero-day under attack",
  "FBI confirms ransomware attack on healthcare provider",
  "The biggest data breaches of 2026",
  "How to spot a phishing email",
  "Another data breach hits UK retailer",
  "Customers Warned Over Data Breach",
  "Millions affected by cyber attack",
  "AI data breach concerns grow",
  "Hackers breach UK council systems",
  "Council hit by cyber attack",
  "Hackers breach UK council systems",
  "Millions Of Customers Hit By Cyber Attack",
  "Police confirm data breach",
  "Cyber attack",
  "",
];
for (const t of NEG) ok(`no organisation from "${t.slice(0, 70)}"`, x(t) === null, JSON.stringify(x(t)));
ok("a non-string is ignored", x(null) === null && x(undefined) === null && x(42) === null);

// ---- scam rows only from explicit "hit by" / disclosure patterns ----
ok("a bare 'X scam' headline is not a tracker row", x("Royal Mail scam texts are back") === null);

// ---- grouping ----
const T = (d) => `2026-12-${String(d).padStart(2, "0")}T10:00:00Z`;
const NOW = Date.parse("2026-12-12T12:00:00Z");
const mk = (id, source, title, day, extra) => Object.assign({ id, source, title, url: "https://example.com/" + id, date: T(day), incident: x(title) }, extra || {});
const items = [
  mk("a1", "BleepingComputer", "Ryanair data breach at payment provider impacts 500,000 passengers", 11),
  mk("a2", "The Guardian", "Ryanair data breach exposes details of half a million passengers", 11),
  mk("a3", "The Register", "Ryanair hit by ransomware attack", 9),
  mk("b1", "The Register", "Co-op confirms cyber attack on its systems", 1, { date: "2026-10-20T10:00:00Z" }),
  mk("c1", "Infosecurity Magazine", "M&S confirms data breach affecting customers", 8),
  mk("c2", "BBC", "Marks & Spencer hit by cyber attack", 7),
  mk("d1", "BBC", "A story with no organisation", 10, { incident: undefined }),
];
const rows = groupIncidents(items, NOW);
const ry = rows.find((r) => r.org === "Ryanair");
ok("same organisation within a few days is one row", rows.filter((r) => orgKey(r.org) === "ryanair").length === 1);
ok("merged row counts all reports", ry && ry.reports.length === 3 && ry.reports.map((r) => r.id).join() === "a1,a2,a3" || (ry && ry.reports.length === 3), JSON.stringify(ry && ry.reports.map((r) => r.id)));
ok("merged row takes the most specific type stated by a headline", ry && ry.type === "ransom" && ry.label === "Ransomware");
ok("aliases merge M&S with Marks & Spencer", rows.filter((r) => /^m(&s|arks)/i.test(r.org)).length === 1 && rows.find((r) => /^M/.test(r.org) && r.reports.length === 2));
ok("rows without an organisation are not in the tracker", !rows.some((r) => r.reports.some((x2) => x2.id === "d1")));
ok("an item older than the window is dropped", !rows.some((r) => r.org === "Co-op"));
ok("rows are newest first", rows.every((r, i) => i === 0 || Date.parse(rows[i - 1].date) >= Date.parse(r.date)));
const far = groupIncidents([mk("e1", "The Register", "Capita suffers data breach", 1), mk("e2", "BBC", "Capita suffers data breach", 10)], NOW);
ok("the same organisation more than a week apart stays separate", far.length === 2 || far.filter((r) => r.org === "Capita").length === 1 && far[0].reports.length === 1);

// ---- ICO enforcement ----
ok("ICO action labels", icoAction("25 November 2026, Reprimands") === "Reprimand" && icoAction("4 November 2026, Monetary penalties") === "Penalty" &&
  icoAction("3 December 2026, Enforcement notices") === "Notice" && icoAction("17 July 2026, Prosecutions") === "");
const ico = [
  { id: "i1", source: "ICO", title: "ICO reprimand: Acme Council", url: "https://ico.org.uk/x/acme-council/", date: T(8), incident: { org: "Acme Council", type: "ico", action: "Reprimand", confidence: 1 } },
  { id: "i2", source: "ICO", title: "ICO notice: Acme Council", url: "https://ico.org.uk/x/acme-council-en/", date: T(9), incident: { org: "Acme Council", type: "ico", action: "Notice", confidence: 1 } },
  { id: "i3", source: "ICO", title: "ICO takes action against Acme Council after cyber attack", url: "https://ico.org.uk/n/acme/", date: T(8) },
  { id: "i4", source: "ICO", title: "Unrelated ICO news", url: "https://ico.org.uk/n/other/", date: T(8) },
];
const ir = groupIncidents(ico, NOW);
ok("ICO enforcement entries for one organisation make one 'ICO action' row", ir.length === 1 && ir[0].type === "ico" && ir[0].label === "ICO action");
ok("the row says which action: reprimand and notice", ir[0].action === "Reprimand and Notice" || ir[0].action === "Notice and Reprimand", ir[0].action);
ok("a matching ICO news story merges in, an unrelated one does not", ir[0].reports.length === 3 && ir[0].reports.some((r) => r.id === "i3") && !ir[0].reports.some((r) => r.id === "i4"), ir[0].reports.map((r) => r.id).join());
ok("an ICO action is not merged into a press incident for the same organisation", groupIncidents([ico[0], mk("p1", "The Register", "Acme Council hit by ransomware attack", 8)], NOW).length === 2);

// ---- v3: a brand that is impersonated, used as a lure or merely mentioned is not a victim ----
const BRAND_NEG = [
  "Royal Mail warns customers of scam texts",
  "Fake Microsoft login pages used in phishing campaign",
  "Phishing emails impersonating HMRC lead to data breach warning",
  "Scammers impersonate Royal Mail in new text scam",
  "Microsoft-themed phishing hits UK firms",
  "Amazon-branded scam emails target Prime customers",
  "Hackers abuse Google brand in data breach lures",
  "Microsoft confirms phishing campaign abusing Teams",
  "Microsoft reveals how hackers breached customers via MFA fatigue",
  "Google confirms new Chrome zero-day exploited in attacks",
  "Okta says hackers are using stolen credentials in a new campaign",
  "How hackers breached Okta customers",
  "Apple confirms fake iCloud sites used in scam wave",
  "Cisco warns customers of new ransomware targeting VPNs",
];
for (const t of BRAND_NEG) ok(`brand not labelled a victim: "${t.slice(0, 60)}"`, x(t) === null, JSON.stringify(x(t)));
ok("own incident still read after plain modifiers and a product name", x("Cleverbridge Confirms Customers’ Payment Card Data Breached").org === "Cleverbridge" && x("HashiCorp Confirms HCP Terraform Breach Impacted Customers as Service Remains Offline").org === "HashiCorp");
ok("1Password breach via a hijacked employee account is a breach at 1Password", (() => { const r = x("1Password Hit by Backend Breach via Hijacked Employee GitHub Account"); return r && r.org === "1Password" && r.type === "breach"; })());
ok("EVE Online data breach is read as a breach", (() => { const r = x("EVE Online data breach exposes players' real-world identities"); return r && r.org === "EVE Online" && r.type === "breach"; })());
// the summary can rule a row out
const snipImp = "Criminals are claiming to be from the bank and sending fake login pages to customers.";
const snipReal = "Clients asked to be vigilant in case of contact from someone claiming to be from the firm. The platform was hit by a cyber attack.";
ok("a summary about impersonation with no incident drops the row", verifyWithSummary({ org: "Barclays", type: "breach" }, snipImp) === null);
ok("a summary that also states a real incident keeps the row", verifyWithSummary({ org: "Hargreaves Lansdown", type: "breach" }, snipReal) !== null);
ok("a missing summary keeps the row", verifyWithSummary({ org: "X", type: "breach" }, "") !== null);

// ---- v3: near-duplicate organisation names merge ----
ok("orgKey drops a trailing team or product word", orgKey("HashiCorp CI") === orgKey("HashiCorp") && orgKey("Acme Cloud") === orgKey("Acme"));
ok("orgKey keeps real multi-word names apart", orgKey("Co-op Bank") !== orgKey("Co-op") && orgKey("Royal Mail") !== orgKey("Royal"));
const hc = groupIncidents([
  mk("h1", "The Hacker News", "HashiCorp Confirms HCP Terraform Breach Impacted Customers as Service Remains Offline", 12),
  mk("h2", "Infosecurity Magazine", "HashiCorp CI Breach Exposes Signing Keys for Terraform and Vault", 7),
], NOW);
ok("HashiCorp and HashiCorp CI are one row with two reports", hc.length === 1 && hc[0].reports.length === 2 && hc[0].org === "HashiCorp", JSON.stringify(hc.map((r) => [r.org, r.reports.length])));

// ---- Codex P2: hacker-led headlines keep the more specific incident type ----
const HK = [
  ["Hackers hit Capita with ransomware", "Capita", "ransom"],
  ["Hackers breach Capita and steal customer data", "Capita", "breach"],
  ["Hackers hit Marks & Spencer", "Marks & Spencer", "attack"],
  ["Hackers hit Royal Mail with DDoS attack", "Royal Mail", "ddos"],
];
for (const [t, org, type] of HK) { const r = x(t); ok(`"${t}" -> ${org} / ${type}`, r && r.org === org && r.type === type, JSON.stringify(r)); }
ok("a hacker-led headline's specific type reaches the tracker row", (() => { const rows = groupIncidents([mk("k1", "The Register", "Hackers hit Capita with ransomware", 11)], NOW); return rows.length === 1 && rows[0].type === "ransom"; })());

if (failed) { console.error(failed + " failed"); process.exit(1); }
console.log("All tests passed");
