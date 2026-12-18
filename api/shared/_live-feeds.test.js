// Homepage feeds must render when the APIs return 200. Run: node api/shared/_live-feeds.test.js
// PR #62 moved item() into kev-rows.js. If it is not exported and bound in live.js, the
// outage, advisory, publication and ransomware panels catch ReferenceError and show "unavailable".
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const crypto = require("crypto");

let failed = 0;
function ok(name, cond) {
  if (!cond) { failed++; console.error("FAIL", name); } else console.log("PASS", name);
}

const root = path.join(__dirname, "..", "..");
const kevSrc = fs.readFileSync(path.join(root, "kev-rows.js"), "utf8");
const liveSrc = fs.readFileSync(path.join(root, "live.js"), "utf8");
const sha256 = (text) => crypto.createHash("sha256").update(text).digest("hex").slice(0, 10);

function htmlFiles(dir, acc) {
  for (const name of fs.readdirSync(dir)) {
    if (name === "node_modules" || name === ".git") continue;
    const p = path.join(dir, name);
    if (fs.statSync(p).isDirectory()) htmlFiles(p, acc);
    else if (name.endsWith(".html")) acc.push(p);
  }
  return acc;
}

const kevHash = sha256(kevSrc);
const liveHash = sha256(liveSrc);
let kevRefs = 0;
let liveRefs = 0;
for (const file of htmlFiles(root, [])) {
  const html = fs.readFileSync(file, "utf8");
  const rel = path.relative(root, file);
  for (const m of html.matchAll(/\/kev-rows\.js(\?v=([0-9a-f]*))?/g)) {
    kevRefs++;
    ok(rel + " stamps kev-rows.js with its sha256", m[2] === kevHash);
  }
  for (const m of html.matchAll(/\/live\.js(\?v=([0-9a-f]*))?/g)) {
    liveRefs++;
    ok(rel + " stamps live.js with its sha256", m[2] === liveHash);
  }
}
ok("kev-rows.js is referenced from the homepage and /cves/", kevRefs >= 2);
ok("live.js is referenced from the homepage", liveRefs >= 1);

function panel(id) {
  return {
    id,
    innerHTML: "",
    textContent: "",
    style: {},
    scrollWidth: 0,
    querySelectorAll() { return []; },
  };
}
const ids = ["featured-wrap", "kev-body", "news-body", "tickerTrack", "out-problems", "out-gov", "out-news", "out-updated", "out-credit", "adv-body", "pubs-body", "pubs-ogl", "pubs-opl", "cisa-body", "ransom-body", "threats-foot"];
const els = {};
ids.forEach((id) => { els[id] = panel(id); });

const document = {
  body: { appendChild() {} },
  querySelector() { return null; },
  querySelectorAll() { return []; },
  getElementById(id) { return els[id] || null; },
  createElement() {
    return { setAttribute() {}, appendChild() {}, style: {} };
  },
  addEventListener() {},
};

const feeds = {
  "/api/outages": {
    updated: "2026-12-18T09:46:01.000Z",
    available: true,
    source: { name: "StatusPages", url: "https://status-pages.com", note: "User reports are unverified." },
    ticker: [],
    news: [{ title: "Northern broadband outage", url: "https://www.bbc.co.uk/news/technology-123", date: "2026-12-18T08:00:00.000Z", source: "BBC" }],
    govServices: [{
      name: "GOV.UK Pay",
      status: "partial_outage",
      url: "https://payments.statuspage.io",
      source: "official status page",
      description: "Card payments are delayed",
      incidents: [{ name: "Payments timing out", started: "2026-12-18T07:00:00.000Z" }],
    }],
    categories: [{
      id: "banks",
      label: "Banks",
      available: true,
      problems: [{
        name: "Co-op Bank",
        status: "major_outage",
        summary: "Online banking is down",
        reportLevel: "spike",
        source: "user reports",
        official: "https://www.co-operativebank.co.uk/",
        link: "https://status-pages.com/banks/coop",
      }],
    }],
  },
  "/api/advisories": {
    updated: "2026-12-18T09:00:00.000Z",
    items: [{ title: "Phishing kits targeting UK finance", url: "https://www.ncsc.gov.uk/news/phishing-kits", date: "2026-12-17T10:00:00.000Z", source: "NCSC", severity: "High" }],
  },
  "/api/govpubs": {
    updated: "2026-12-18T09:00:00.000Z",
    available: true,
    items: [{ title: "Cyber security strategy update", url: "https://www.gov.uk/government/publications/cyber-strategy", date: "2026-12-16T00:00:00.000Z", source: "DSIT", kind: "Policy paper" }],
    licences: [
      { name: "Open Government Licence v3.0", url: "https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/" },
      { name: "Open Parliament Licence v3.0", url: "https://www.parliament.uk/site-information/copyright-parliament/open-parliament-licence/" },
    ],
  },
  "/api/ransomware": {
    updated: "2026-12-18T09:00:00.000Z",
    country: "GB",
    total: 1,
    last30: { days: 30, total: 1, groups: [{ name: "LockBit", count: 1 }], sectors: [{ name: "Healthcare", count: 1 }] },
    items: [{ victim: "Northwind Health", group: "LockBit", sector: "Healthcare", discovered: "2026-12-15T00:00:00.000Z", url: "https://www.ransomware.live/id/northwind" }],
  },
  "/api/kev": {
    updated: "2026-12-18T00:00:00.000Z",
    added30: 2,
    total: 1400,
    trend: [{ date: "2026-11-19", count: 0 }, { date: "2026-12-18", count: 2 }],
    featured: {
      cveID: "CVE-2026-1001",
      name: "Example RCE",
      vendor: "ExampleSoft",
      product: "Gateway",
      dateAdded: "2026-12-18",
      dueDate: "2027-01-08",
      action: "Apply the vendor update.",
      description: "Remote code execution in the gateway.",
      ransomware: false,
      url: "https://nvd.nist.gov/vuln/detail/CVE-2026-1001",
      epss: { score: 0.42, percentile: 0.91 },
    },
    items: [{
      cveID: "CVE-2026-2002",
      vendor: "Contoso",
      product: "Portal",
      name: "Auth bypass",
      dateAdded: "2026-12-17",
      dueDate: "2027-01-07",
      ransomware: true,
      url: "https://nvd.nist.gov/vuln/detail/CVE-2026-2002",
      epss: { score: 0.04, percentile: 0.8 },
    }],
  },
  "/api/news": {
    updated: "2026-12-18T09:00:00.000Z",
    items: [{ id: "abc123def456", title: "Council confirms cyber incident", url: "https://www.bbc.co.uk/news/uk-council", date: "2026-12-18T09:00:00.000Z", source: "BBC" }],
  },
  "/api/cisa-alerts": {
    updated: "2026-12-18T09:00:00.000Z",
    source: "https://www.cisa.gov/cybersecurity-advisories/all.xml",
    items: [{
      title: "Example flaw added to the known exploited list",
      url: "https://www.cisa.gov/news-events/alerts/2026/12/18/example",
      date: "2026-12-18T00:00:00.000Z",
      type: "Alert",
      cves: [{ id: "CVE-2026-2002", inKev: true }],
    }],
  },
};

const fetched = [];
function fetch(url) {
  fetched.push(url);
  const body = feeds[url];
  if (!body) return Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve({}) });
  return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) });
}

const sandbox = {
  document,
  fetch,
  history: { pushState() {} },
  setInterval() { return 0; },
  setTimeout() { return 0; },
  clearInterval() {},
  clearTimeout() {},
  console,
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(kevSrc, sandbox, { filename: "kev-rows.js" });
ok("kev-rows.js exports item", typeof sandbox.GAKevRows.item === "function");
vm.runInContext(liveSrc, sandbox, { filename: "live.js" });

const panels = [
  ["out-problems", "Co-op Bank"],
  ["out-gov", "GOV.UK Pay"],
  ["out-news", "Northern broadband outage"],
  ["adv-body", "Phishing kits targeting UK finance"],
  ["pubs-body", "Cyber security strategy update"],
  ["ransom-body", "Northwind Health"],
  ["kev-body", "CVE-2026-2002"],
  ["news-body", "Council confirms cyber incident"],
  ["cisa-body", "Example flaw added to the known exploited list"],
];

async function main() {
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
  for (const url of Object.keys(feeds)) ok("fetched " + url, fetched.indexOf(url) !== -1);
  for (const [id, needle] of panels) {
    const html = els[id].innerHTML;
    ok(id + " renders " + needle, html.indexOf(needle) !== -1);
    ok(id + " does not say unavailable", html.indexOf("unavailable") === -1);
  }
  if (failed) { console.error(failed + " failed"); process.exit(1); }
  console.log("All tests passed");
}

main().catch((e) => { console.error(e); process.exit(1); });
