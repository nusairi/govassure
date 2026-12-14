// Unit tests for the ransomware tracker's 30-day summary. Run: node api/shared/_ransomware.test.js
const ransomware = require("./ransomware.js");
const { summarise, WINDOW_DAYS, groupName } = ransomware;

let failed = 0;
function ok(name, cond) { if (!cond) { failed++; console.error("FAIL", name); } else console.log("PASS", name); }

const NOW = Date.parse("2026-12-13T12:00:00Z");
const at = (days) => new Date(NOW - days * 86400000).toISOString();
ok("window is 30 days", WINDOW_DAYS === 30);

const items = [
  { group: "qilin", sector: "Healthcare", discovered: at(1) },
  { group: "qilin", sector: "Education", discovered: at(5) },
  { group: "akira", sector: "Healthcare", discovered: at(29) },
  { group: "Unknown", sector: null, discovered: at(2) },
  { group: "play", sector: "Legal", discovered: at(31) },
  { group: "play", sector: "Legal", discovered: null },
  { group: "play", sector: "Legal", discovered: "not a date" },
  { group: "play", sector: "Legal", discovered: at(-5) },
];
const s = summarise(items, NOW);
ok("counts only claims dated inside the window", s.total === 4 && s.days === 30);
ok("groups are ranked by count", s.groups[0].name === "qilin" && s.groups[0].count === 2 && s.groups[1].name === "akira");
ok("an unknown group is counted in the total but not ranked", !s.groups.some((g) => g.name === "Unknown"));
ok("claims with no sector are left out of the sector ranking", s.sectors.length === 2 && s.sectors[0].name === "Healthcare" && s.sectors[0].count === 2);
ok("older, undated, unparseable and future-dated claims are ignored", !s.groups.some((g) => g.name === "play"));
ok("ties are ordered by name so the output is stable", summarise([{ group: "b", discovered: at(1) }, { group: "a", discovered: at(1) }], NOW).groups.map((g) => g.name).join() === "a,b");
const many = Array.from({ length: 9 }, (_, i) => ({ group: "g" + i, sector: "s" + i, discovered: at(1) }));
ok("at most five groups and five sectors", summarise(many, NOW).groups.length === 5 && summarise(many, NOW).sectors.length === 5);
ok("no claims gives zero and empty lists", (() => { const e = summarise([], NOW); return e.total === 0 && !e.groups.length && !e.sectors.length; })());

// URL-encoded group names are decoded for display.
ok("decodes an encoded space in a group name", groupName("2027%20Dataleaks") === "2027 Dataleaks");
ok("leaves a plain group name alone", groupName("qilin") === "qilin" && groupName("Play%News") === "Play%News");
ok("a broken encoding is kept as it came", groupName("bad%E0%A4%A") === "bad%E0%A4%A");
ok("a missing group name is Unknown", groupName(undefined) === "Unknown" && groupName("") === "Unknown");

// Handler: the summary covers the whole response, the list stays at 12, and a failure still answers.
const realFetch = global.fetch;
let mode = "ok";
global.fetch = async () => {
  if (mode === "fail") throw new Error("down");
  return { ok: true, status: 200, json: async () => Array.from({ length: 20 }, (_, i) => ({ post_title: "Org " + i, group_name: i < 8 ? "2027%20Dataleaks" : "qilin", activity: i % 2 ? "Healthcare" : "Not Found", discovered: new Date(Date.now() - i * 86400000).toISOString() })) };
};
const call = async () => { let body; await ransomware({}, { setHeader: () => {}, status: () => ({ json: (o) => { body = o; } }) }); return body; };
(async () => {
  const b = await call();
  ok("the list is still the newest 12", b.items.length === 12 && b.items[0].victim === "Org 0");
  ok("the summary counts all 20 claims, not just the 12 listed", b.last30.total === 20 && b.last30.groups.some((g) => g.name === "qilin" && g.count === 12));
  ok("encoded group names are decoded in the list and the summary", b.last30.groups.some((g) => g.name === "2027 Dataleaks") && !b.items.some((v) => v.group && v.group.includes("%20")));
  ok("'Not Found' sectors are not ranked", b.last30.sectors.length === 1 && b.last30.sectors[0].count === 10);
  mode = "fail";
  const f = await call();
  ok("an upstream failure returns an error and an empty list", f.error && f.items.length === 0);
  global.fetch = realFetch;
  if (failed) { console.error(failed + " failed"); process.exit(1); }
  console.log("all passed");
})();
