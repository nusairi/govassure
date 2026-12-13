// Incident tracker: pick out "who" and "what kind" from a news HEADLINE, and only from the headline.
//
// Precision matters more than coverage. An organisation is named only when a headline pattern ties it to an
// incident ("X hit by ransomware", "X confirms data breach", "cyber attack on X", "X data breach", "hackers
// hit X"), the name is a clean run of capitalised words, and it is not a generic word, a source, an agency
// that comments on incidents, or a country. When in doubt the item is left out of the tracker (it stays in
// the main feed). Nothing here infers that an organisation was attacked beyond what the headline states.
//
// ICO enforcement entries are different: the ICO names the organisation as the entry title, so that is used
// as is, with the type "ICO action" (reprimand, penalty or notice).

const TYPES = {
  ransom: "Ransomware",
  breach: "Data breach",
  outage: "Outage",
  attack: "Cyber attack",
  ddos: "DDoS attack",
  scam: "Scam or fraud",
  ico: "ICO action",
};
const PRECEDENCE = ["ransom", "ddos", "breach", "outage", "attack", "scam"];
const MIN_CONFIDENCE = 0.75;

// ---- what kind of incident does the headline say? ----
const TYPE_RES = {
  ransom: /ransomware|ransom (?:attack|gang|demand)|extortion (?:attack|gang)/i,
  ddos: /\bddos\b|denial[- ]of[- ]service/i,
  breach: /\bdata breach|\bbreach(?:ed|es)?\b|\bdata leak|\bleaks? (?:customer |user |patient |member )?(?:data|records)|\b(?:customer |user |patient )?data (?:stolen|exposed|theft)/i,
  outage: /\boutages?\b|\b(?:goes|went|is|are|remains) down\b|\bIT (?:failure|issues?|problems?)\b/i,
  attack: /cyber[- ]?attack|cyber[- ]?incident|security incident|\bhack(?:ed|ers?|ing)?\b|\bcompromised\b|\bcyber ?security incident/i,
  scam: /\bscams?\b|\bfraud\b|\bphishing\b/i,
};
function typesIn(text) {
  return PRECEDENCE.filter((k) => TYPE_RES[k].test(text));
}
function pickType(text, allowed) {
  const found = typesIn(text).filter((k) => !allowed || allowed.includes(k));
  return found[0] || "";
}

// ---- words that are never (the start of) an organisation ----
const words = (s) => new Set(s.split(/\s+/).filter(Boolean));
// common headline words, verbs and nouns that can be capitalised at the start of a headline or in Title Case
const NOT_NAME = words(`
hackers hacker attackers attacker criminals cybercriminals gang gangs group groups researchers experts police
cyber data ransomware malware attack attacks breach breaches outage outages ddos scam scams fraud phishing hack hacks
new major massive huge another latest recent critical urgent global large small big top biggest first second third
millions million thousands hundreds billions customers users patients members employees students staff people victims
hit hits struck confirms confirmed confirm discloses disclosed admits admitted reveals revealed suffers suffered says said
warns warned claims claimed after before over under amid as at by on in of for from with without into about against
how why what when where who which is are was were be been has have had will would can could may might should must do does did
the a an and or but not no yes this that these those its their our your his her it they we you
uk us eu british american european chinese russian iranian korean north south east west
retailer retailers firm firms company companies giant giants supplier suppliers provider providers chain maker manufacturer
hospital hospitals school schools university universities college colleges council councils charity charities bank banks
airline airlines airport airports government ministry department agency authority trust nhs? healthcare financial
education retail energy telecoms telecom insurer insurers insurance sector industry nation nations state states
exclusive update breaking watch analysis opinion report reports video podcast week today yesterday tonight
zero-day zero day vulnerability vulnerabilities flaw flaws bug bugs patch patches exploit exploits exploited
security cybersecurity infosec threat threats risk risks warning alert alerts advisory guidance
monday tuesday wednesday thursday friday saturday sunday january february march april may june july august september october november december
inside behind lessons lesson why time year years day days
one two three four five six seven eight nine ten twelve twenty thirty forty fifty hundred half
customer personal payment internal external third-party third alleged suspected reported possible potential serious sophisticated
significant widespread cloud medical patient student employee user member consumer sensitive stolen exposed leaked hacked breached
cyber-attack cyberattack cyber-attacks cyberattacks record monthly annual quarterly yearly daily weekly
offline digital mobile social public private national local regional international worldwide
ai-driven ai-powered ai-enabled
following during via through amid despite taken offline back backend frontend front
after before while until since because than then also just still only even more most less least much many some any all each every
export import permit permits
`.replace(/\?/g, ""));
NOT_NAME.delete("nhs"); // "NHS ..." is a legitimate start of an organisation name
// sources and agencies that comment on incidents rather than suffer them
const ACTORS = words(`ncsc cisa fbi nca europol interpol gchq ico ofcom bbc guardian register bleepingcomputer
infosecurity sc media microsoft-threat-intelligence mandiant crowdstrike google-threat-intelligence`);
// generic nouns: when a whole entity is just one of these (or a country plus one of these) it names nobody
const GENERIC_LEAD = words(`retailer retailers firm firms company companies giant giants supplier suppliers provider providers
chain maker manufacturer brand brands operator operators`);
// plural common nouns at the start of a headline look like names ("Customers", "Researchers")
const KNOWN_S = words(`harrods barclays lloyds boots argos asos morrisons iceland sainsbury's tesco's cineworld wilko`);
// If a capitalised token like these sits just left of what we took for a name, the name may be longer
// ("New Balance Japan", "European Commission", "UK Biobank"), so the item is left out rather than half-named.
const BLOCK_TRUNC = words(`new north south east west great royal united national general grand first old
european british american japanese chinese russian korean indian german french uk us global international`);
const BLOCK_PREP = words(`in of on for from with to by at against over during after`);
// Generic words that are fine INSIDE a name ("Lloyds Bank", "Dudley Council", "University of Leeds") but never
// make one on their own; a run must still contain at least one real name token.
const GENERIC_NAME = words(`bank council hospital hospitals university college school trust airport airways airlines police constabulary
services systems holdings technologies software health group authority agency department ministry office commission borough county city
nhs hotel hotels stores shop shops supermarkets railway rail`);
function genericTok(tok) { const t = stripEdge(tok); return /^[A-Z]/.test(t) && GENERIC_NAME.has(t.toLowerCase()); }
const CONNECT = new Set(["of", "and", "&", "&amp;", "for", "the", "de", "van", "von"]);
const SUFFIX = new Set(["plc", "ltd", "limited", "inc", "llc", "gmbh", "sa", "ag", "nv", "co", "corp", "group"]);
const VERBISH = words(`hits struck forces halts suspends shuts disrupts cripples leaves exposes affects costs takes causes
targets targeted targeting strikes claims says confirms warns reveals admits fined fines faces warned urged urges
blames sues sued reports reported investigating investigates probes steals stole stolen leaks leaked sells sold
knocks brings closes closed cancels cancelled delays delayed pauses paused restores restored recovers recovered
attacks attacked hacked breached compromised crippled paralysed disrupted rocked resumes resumed returns returned
sees suffers suffered struggles slows blocks blocked bans banned to is are was were has have had will`);

function stripEdge(tok) {
  return tok.replace(/^[("'“‘\[]+/, "").replace(/[)"'”’\],;:.!?]+$/, "").replace(/[’']s$/i, "");
}
function endsBoundary(tok) { return /[,;:|!?)\]]$|[–—]$/.test(tok) || /^(?:[-–—|:]+)$/.test(tok); }
function startsBoundary(tok) { return /^[(\[“"]/.test(tok) || /^(?:[-–—|:]+)$/.test(tok); }
function nameLike(tok) {
  const t = stripEdge(tok);
  if (!t || !/^[A-Z0-9][A-Za-z0-9&'’.\-\/]*$/.test(t)) return false;
  if (/^[\d.,]+(?:[kmb]|bn|m|%)?$/i.test(t)) return false; // numbers, "14m"
  if (/^AI-|-(?:driven|powered|enabled|based|related|style)$/i.test(t)) return false;
  const low = t.toLowerCase();
  if (NOT_NAME.has(low) || VERBISH.has(low) || ACTORS.has(low)) return false;
  return true;
}
function isConnector(tok) { return CONNECT.has(tok.toLowerCase()); }
function isSuffix(tok) { return SUFFIX.has(stripEdge(tok).toLowerCase()); }

// Walk left from token index `end` (inclusive) collecting a clean run of name tokens.
// Returns { run, stop }: `stop` is the token that ended the walk (to the left of the run), if any.
function walkLeft(toks, end) {
  const out = [];
  let i = end, stop = "";
  if (i >= 0 && endsBoundary(toks[i]) && !/[)\]]$/.test(toks[i])) return { run: out, stop };
  while (i >= 0 && out.length < 8) {
    const t = toks[i];
    if (i < end && endsBoundary(t)) { stop = ""; break; }
    if (nameLike(t) || genericTok(t) || (out.length && isSuffix(t))) { out.unshift(t); if (startsBoundary(t)) { i = -1; break; } i--; continue; }
    if (isConnector(t) && out.length && i > 0 && (nameLike(toks[i - 1]) || genericTok(toks[i - 1])) && !endsBoundary(toks[i - 1])) { out.unshift(t); i--; continue; }
    stop = t;
    break;
  }
  return { run: out, stop };
}
// Walk right from token index `start`.
function walkRight(toks, start) {
  const out = [];
  let i = start, stop = "";
  while (i < toks.length && out.length < 8) {
    const t = toks[i];
    if (nameLike(t) || genericTok(t) || (out.length && isSuffix(t))) {
      out.push(t);
      if (endsBoundary(t)) break;
      i++; continue;
    }
    if (isConnector(t) && out.length && i + 1 < toks.length && (nameLike(toks[i + 1]) || genericTok(toks[i + 1])) && !endsBoundary(t)) { out.push(t); i++; continue; }
    if (!out.length) stop = t;
    break;
  }
  return { run: out, stop };
}

function titleCased(toks) {
  const long = toks.map(stripEdge).filter((t) => t.length > 3 && /[A-Za-z]/.test(t));
  if (long.length < 4) return false;
  const cap = long.filter((t) => /^[A-Z0-9]/.test(t)).length;
  return cap / long.length >= 0.7;
}

// Validate and clean an entity run. Returns { org, conf } or null.
function finishEntity(run, atStart, title) {
  let toks = run.slice();
  while (toks.length && isConnector(toks[0])) toks.shift();
  while (toks.length && isConnector(toks[toks.length - 1])) toks.pop();
  // a leading run of descriptors ("UK Retailer", "Retailer") is dropped when it contains a generic noun
  let k = 0;
  while (k < toks.length && (GENERIC_LEAD.has(stripEdge(toks[k]).toLowerCase()) || /^(?:uk|us|british|american|major|leading|largest|giant)$/i.test(stripEdge(toks[k])))) k++;
  if (k > 0 && toks.slice(0, k).some((t) => GENERIC_LEAD.has(stripEdge(t).toLowerCase()))) toks = toks.slice(k);
  while (toks.length && isConnector(toks[0])) toks.shift();
  if (!toks.length) return null;
  const clean = toks.map((t, i) => (i === toks.length - 1 ? stripEdge(t) : t.replace(/^[("'“‘\[]+/, "").replace(/[,;:]$/, ""))).map((t, i) => (i === 0 ? t.replace(/^[("'“‘\[]+/, "") : t));
  const core = clean.filter((t) => !isConnector(t) && !isSuffix(t));
  if (!core.length || core.length > 5) return null;
  if (!core.some((t) => nameLike(t))) return null;   // only generic words ("Council", "Bank")
  const org = clean.join(" ").replace(/\s+/g, " ").trim();
  if (org.length < 2 || org.length > 60) return null;
  const lowFull = org.toLowerCase();
  if (core.every((t) => (NOT_NAME.has(t.toLowerCase()) && !GENERIC_NAME.has(t.toLowerCase())) || ACTORS.has(t.toLowerCase()))) return null;
  // single-word names
  let conf = 0.9;
  const realCore = core.filter((t) => nameLike(t));
  if (realCore.length === 1 && core.length === 1) {
    const w = core[0], low = w.toLowerCase();
    const distinctive = /[a-z][A-Z]|\d|[&\-]/.test(w) || (/^[A-Z]{2,6}$/.test(w) && !NOT_NAME.has(low)); // Co-op, M&S, TfL, O2, JLR
    if (/^(?:uk|us|eu|ai|it|pc|tv)$/i.test(w)) return null;
    if (atStart && !distinctive) {
      if (/s$/i.test(w) && !KNOWN_S.has(low)) return null; // "Customers", "Researchers"
      conf = 0.75;
    } else if (!distinctive) conf = 0.85;
  }
  if (titleCased(title.split(/\s+/)) && core.length > 3) conf -= 0.3;
  return { org, conf: Math.round(conf * 100) / 100 };
}

// ---- patterns ----
// Each pattern finds a trigger phrase; the organisation is the run of name tokens just left of it (L)
// or just right of it (R). `types` limits which incident types the rest of the headline may state.
const NEG_REST = /\b(?:on|at|against|targeting|hitting|of)\s+(?:the\s+)?[A-Z0-9]/; // the headline names someone else
const PATTERNS = [
  { name: "hit-by", dir: "L", re: /\b(?:hit|struck|targeted|crippled|paralysed|paralyzed|rocked|knocked offline|forced offline|brought down|disrupted|compromised|breached|hacked|attacked|hammered|plagued) by\b/i, rest: true },
  { name: "hit-with", dir: "L", re: /\b(?:hit with|falls? victim to|fell victim to|victim of|recovers? from|recovering from|suffers?|suffered|suffering)\b/i, rest: true },
  { name: "confirms", dir: "L", re: /\b(?:confirms?|confirmed|admits?|admitted|discloses?|disclosed|reveals?|revealed|says (?:it|that it)(?: was| has been| had| suffered)?|warns (?:customers|users|members|patients|clients)(?: of| about)?|tells (?:customers|users|members|patients)|notif(?:y|ies) (?:customers|users|members|patients))\b/i, rest: true, selfOnly: true },
  { name: "adjacent", dir: "L", re: /(?:^|\s)(?:[’']s\s+)?(?:data breach(?:es)?|breach|data leak|cyber[- ]?attack|cyber[- ]?incident|ransomware attack|ransomware incident|security incident|ddos attack|outage|hack)\b/i, adjacent: true },
  { name: "goes-down", dir: "L", re: /\b(?:goes|went) down\b/i, fixedType: "outage" },
  { name: "attack-on", dir: "R", re: /\b(?:cyber[- ]?attack|ransomware attack|ransomware|attack|hack|data breach|breach|outage|ddos attack|cyber incident|security incident|incident)\s+(?:on|at|against)\b/i, needsCyber: true },
  { name: "hackers-hit", dir: "R", re: /\b(?:hackers?|attackers?|cybercriminals?|ransomware gang|ransomware group|threat actors?)\s+(?:hit|hits|target|targets|targeted|breach|breached|hack|hacked|attack|attacked|claims? (?:attack on|breach of|responsibility for (?:the )?(?:attack|breach|hack) on)|steals? data from|stole data from|leaks? data from|leaked data from)\b/i, fallbackType: "attack" },
];

const BREACH_CUE = /customers?|users?|passwords?|credentials?|personal|exposes?|exposed|stolen|steal|leak|records|accounts?|hackers?|cyber|ransom|\bdata\b|\bkeys\b|details|investors?|patients?/i;
function tokensOf(s) { return s.split(/\s+/).filter(Boolean); }
function tokenIndexAt(s, charIdx) { return tokensOf(s.slice(0, charIdx)).length; }

// The incident type stated just after a trigger verb: within the first `n` tokens, and not inside a
// prepositional phrase ("Rhysida Affiliate's AI Use in Cyber-Attacks" is not a confirmed attack).
// A self-disclosure ("X confirms ...") only counts when what follows reads as X's own incident:
// nothing but plain modifiers (data, customer, personal ...) and at most two capitalised product words before the type.
const OWN_MOD = new Set("a an the its it was has been had suffered that cyber data security ransomware ddos major serious significant recent potential possible suspected personal customer customers payment card about of internal limited unauthorised unauthorized online third-party".split(" "));
function ownIncident(after, n) {
  const toks = tokensOf(after).slice(0, n);
  for (let j = 0; j < toks.length; j++) {
    const one = pickType(toks[j], null);
    const two = j + 1 < toks.length ? pickType(toks.slice(j, j + 2).join(" ").replace(/[,.:;]+/g, " "), null) : "";
    const here = one || (two && pickType(toks[j + 1], null) !== two ? two : "");
    if (here) {
      let caps = 0;
      for (const t of toks.slice(0, j)) {
        const w = stripEdge(t).toLowerCase();
        if (OWN_MOD.has(w)) continue;
        if (/^[A-Z0-9]/.test(stripEdge(t)) && ++caps <= 2) continue;
        return "";
      }
      return here;
    }
  }
  return "";
}
function statedAfter(after, n) {
  const toks = tokensOf(after).slice(0, n);
  for (let j = 0; j < toks.length; j++) {
    const tail = toks.slice(j, j + 3).join(" ");
    const type = pickType(tail.replace(/[,.:;]+/g, " "), null);
    if (type && pickType(toks[j], null) === type || (type && j + 1 < toks.length && pickType(toks.slice(j, j + 2).join(" "), null) === type)) {
      if (toks.slice(0, j).some((t) => BLOCK_PREP.has(stripEdge(t).toLowerCase()) && !/^(?:by)$/i.test(t))) return "";
      return type;
    }
  }
  return "";
}

const IMPERSONATION = /\b(?:impersonat\w*|spoof\w*|fake|fraudulent|counterfeit|posing as|pose as|poses as|pretend\w* to be|masquerad\w*|look-?alike|clone[sd]?|brand[- ]abuse|claiming to be|purporting to be)\b/i;
const BRAND_THEMED = /[A-Za-z0-9]-(?:themed|branded|lure[sd]?|related lures?)\b|\b(?:abus\w+|exploit\w+|leverag\w+|weaponi[sz]\w+)\s+(?:the\s+)?(?:\w+\s+){0,2}(?:brand|name|logo)\b/i;
// Reads the report's summary too: a summary about impersonation with no sign of an actual incident means the brand was a lure.
const SNIP_IMPERSONATION = /\b(?:impersonat\w*|spoof\w*|fake (?:web|site|login|email|text|message|page|app)s?|posing as|pretend\w* to be|claiming to be from|purporting to be|look-?alike)\b/i;
const SNIP_VICTIM = /\b(?:hit by|breach(?:ed|es)?|stole[n]?|accessed|exposed|compromis\w+|suffered|confirmed|cyber[- ]?attack|hack(?:ed|ers?)?|ransomware|leak(?:ed)?)\b/i;
function verifyWithSummary(incident, summary) {
  if (!incident) return null;
  const sn = String(summary || "");
  if (SNIP_IMPERSONATION.test(sn) && !SNIP_VICTIM.test(sn)) return null;
  return incident;
}
function extractIncident(titleIn) {
  const title = String(titleIn || "").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  if (!title || title.length > 220) return null;
  if (!typesIn(title).length) return null;
  if (/^(?:how|why|what|when|should|can|could|is|are|do|does)\b/i.test(title)) return null; // explainers and questions state no incident
  if (IMPERSONATION.test(title) || BRAND_THEMED.test(title)) return null; // a brand that is only impersonated or used as a lure is not the victim
  const hasCyber = /cyber|ransom|hack|ddos|breach|malware|attack/i.test(title);
  const toks = tokensOf(title);
  let best = null;
  for (const p of PATTERNS) {
    const m = p.re.exec(title);
    if (!m) continue;
    const start = m.index + (/^\s/.test(m[0]) ? 1 : 0);
    const end = m.index + m[0].length;
    const after = title.slice(end);
    let walk, type;
    if (p.dir === "L") {
      const idx = tokenIndexAt(title, start) - 1;
      if (idx < 0) continue;
      walk = walkLeft(toks, idx);
      if (p.adjacent) type = pickType(m[0], null);
      else if (p.fixedType) type = p.fixedType;
      else if (p.name === "confirms") type = ownIncident(after, /^(?:reveal|disclos|say)/i.test(m[0].trim()) ? 4 : 6);
             else type = statedAfter(after, 6);
      if (!type) continue;
      // a self-disclosure or "hit by" headline must not also name someone else's incident ("confirms attack on X")
      if (p.rest && NEG_REST.test(after)) continue;
    } else {
      if (p.needsCyber && !hasCyber && !/^outage/i.test(m[0])) continue;
      walk = walkRight(toks, tokenIndexAt(title, end));
      if (p.fallbackType) {
               // "hackers hit/breach X": a more specific type the headline states (ransomware, a breach, DDoS, an outage) wins over the generic "Cyber attack"
               type = typesIn(title).find((k) => k !== "attack" && k !== "scam") || p.fallbackType;
             } else type = p.fixedType || pickType(m[0], null) || pickType(title, null);
      if (!type) continue;
    }
    if (!walk.run.length) continue;
    // a bare "X breach" needs a data-theft cue, so policy or rule "breaches" do not count
    if (p.adjacent && /^breach$/i.test(m[0].trim().replace(/^[’\']s\s+/, "")) && !BREACH_CUE.test(title)) continue;
    // the run may be the tail of a longer name ("New Balance Japan"): leave it out rather than half-name it
    if (walk.stop && /^[A-Z]/.test(stripEdge(walk.stop)) && BLOCK_TRUNC.has(stripEdge(walk.stop).toLowerCase())) continue;
    const atStart = p.dir === "L" && tokenIndexAt(title, start) - walk.run.length <= 0;
    const fin = finishEntity(walk.run, atStart, title);
    if (!fin) continue;
    const cand = { org: fin.org, type, confidence: fin.conf, pattern: p.name };
    if (!best || cand.confidence > best.confidence) best = cand;
  }
  if (!best || best.confidence < MIN_CONFIDENCE) return null;
  if (best.type === "scam" && !["hit-by", "hit-with"].includes(best.pattern)) return null;
  return best;
}

// ---- ICO enforcement ----
function icoAction(meta) {
  const m = String(meta || "");
  if (/prosecution/i.test(m)) return "";
  if (/monetary penalt/i.test(m)) return "Penalty";
  if (/reprimand/i.test(m)) return "Reprimand";
  if (/enforcement notice/i.test(m)) return "Notice";
  return "";
}

// ---- grouping ----
const ALIASES = { "m&s": "marks and spencer", "jlr": "jaguar land rover", "the co-op": "co-op", "co-op group": "co-op" };
function orgKey(org) {
  let k = String(org || "").toLowerCase().replace(/&amp;/g, "&").replace(/[’']/g, "").trim();
  if (ALIASES[k]) return ALIASES[k];
  k = k.replace(/\s*&\s*/g, " and ").replace(/\b(?:plc|ltd|limited|inc|llc|group|the)\b/g, " ").replace(/[^a-z0-9\-& ]/g, " ").replace(/\s+/g, " ").trim();
  k = ALIASES[k] || k;
  // a trailing product or team word is the same organisation: "HashiCorp CI" -> "hashicorp"
  const w = k.split(" ");
  while (w.length > 1 && TEAM_WORDS.has(w[w.length - 1])) w.pop();
  return w.join(" ");
}
const TEAM_WORDS = new Set("ci cd ci/cd cloud platform security labs research team engineering support online mobile app apps api github gitlab pipeline pipelines uk europe global".split(" "));
function wordIn(hay, needle) {
  if (!needle || needle.length < 4) return false;
  const esc = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp("(?:^|[^a-z0-9])" + esc + "(?:[^a-z0-9]|$)", "i").test(hay);
}

// items: payload items (title,url,date,source,id, incident?, ico?). Returns merged tracker rows, newest first.
const DEDUPE_DAYS = 7, ICO_NEWS_DAYS = 45, TRACKER_DAYS = 30;
function groupIncidents(items, now = Date.now()) {
  const dated = (items || []).filter((i) => i && i.incident && Date.parse(i.date));
  const rep = (i) => ({ id: i.id, source: i.source, url: i.url, title: i.title, date: new Date(Date.parse(i.date)).toISOString() });
  const rows = [];
  // press/official-headline incidents: same organisation within DEDUPE_DAYS merge into one row
  const press = dated.filter((i) => i.incident.type !== "ico").sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  for (const i of press) {
    const key = orgKey(i.incident.org), t = Date.parse(i.date);
    const row = rows.find((r) => r.kind === "press" && r.key === key && Math.abs(r.t - t) <= DEDUPE_DAYS * 86400000);
    if (row) { row.reports.push(rep(i)); row.types.push(i.incident.type); row.conf = Math.max(row.conf, i.incident.confidence); if (i.incident.org.length < row.org.length) row.org = i.incident.org; continue; }
    rows.push({ kind: "press", key, org: i.incident.org, t, types: [i.incident.type], conf: i.incident.confidence, reports: [rep(i)] });
  }
  // ICO enforcement: one row per organisation and decision window; ICO news stories naming the organisation merge in
  const enf = dated.filter((i) => i.incident.type === "ico").sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  const icoNews = (items || []).filter((i) => i && i.source === "ICO" && !i.incident && Date.parse(i.date));
  for (const i of enf) {
    const key = orgKey(i.incident.org), t = Date.parse(i.date);
    const row = rows.find((r) => r.kind === "ico" && r.key === key && Math.abs(r.t - t) <= 14 * 86400000);
    if (row) { row.reports.push(rep(i)); if (i.incident.action && !row.actions.includes(i.incident.action)) row.actions.push(i.incident.action); continue; }
    const r = { kind: "ico", key, org: i.incident.org, t, types: ["ico"], conf: 1, actions: i.incident.action ? [i.incident.action] : [], reports: [rep(i)] };
    for (const n of icoNews) {
      if (Math.abs(Date.parse(n.date) - t) <= ICO_NEWS_DAYS * 86400000 && wordIn(String(n.title).toLowerCase(), String(i.incident.org).toLowerCase())) r.reports.push(rep(n));
    }
    rows.push(r);
  }
  const cutoff = now - TRACKER_DAYS * 86400000;
  return rows
    .map((r) => {
      r.reports.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
      const seen = new Set();
      r.reports = r.reports.filter((x) => { const k = x.url; if (seen.has(k)) return false; seen.add(k); return true; });
      const type = r.kind === "ico" ? "ico" : PRECEDENCE.find((k) => r.types.includes(k));
      return {
        org: r.org, type, action: r.kind === "ico" ? r.actions.join(" and ") : undefined, label: TYPES[type],
        date: r.reports[0].date, confidence: r.conf, reports: r.reports,
      };
    })
    .filter((r) => Date.parse(r.date) >= cutoff)
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
}

module.exports = { verifyWithSummary, TYPES, MIN_CONFIDENCE, extractIncident, icoAction, groupIncidents, orgKey, DEDUPE_DAYS };
