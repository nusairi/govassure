// Recent UK ransomware / leak-site victims via ransomware.live (free v2 API).
const safeUrl = require("./_url");
// Link each victim to its own ransomware.live entry. Use the permalink when the API gives one;
// otherwise build it the way ransomware.live does (/id/ + unpadded base64 of "victim@group").
function victimUrl(v) {
  const p = safeUrl(v.permalink || "");
  if (p && /^https:\/\/www\.ransomware\.live\/id\//.test(p)) return p;
  if (!v.post_title || !v.group_name) return null;
  const id = Buffer.from(v.post_title + "@" + v.group_name, "utf8").toString("base64").replace(/=+$/, "");
  return safeUrl("https://www.ransomware.live/id/" + id.replace(/\+/g, "%2B").replace(/\//g, "%2F"));
}

// Some group names arrive URL-encoded ("2027%20Dataleaks"). Decode for display; keep the original if it isn't valid encoding.
function groupName(g) {
  if (typeof g !== "string" || !g) return "Unknown";
  if (!/%[0-9a-f]{2}/i.test(g)) return g;
  try { return decodeURIComponent(g) || g; } catch (e) { return g; }
}

const URL = "https://api.ransomware.live/v2/countryvictims/GB";
const DAY = 86400000;
const WINDOW_DAYS = 30;

// Counts for the last 30 days, worked out from the same response as the list (no extra upstream call):
// how many UK-tagged claims, and which groups and sectors appear most.
function top(counts, n) {
  return Object.keys(counts)
    .map((name) => ({ name, count: counts[name] }))
    .sort((a, b) => b.count - a.count || (a.name < b.name ? -1 : 1))
    .slice(0, n);
}
function summarise(items, now = Date.now()) {
  const cutoff = now - WINDOW_DAYS * DAY;
  const groups = {}, sectors = {};
  let total = 0;
  for (const v of items) {
    const t = Date.parse(v.discovered || "");
    if (!Number.isFinite(t) || t < cutoff || t > now + DAY) continue;
    total++;
    if (v.group && v.group !== "Unknown") groups[v.group] = (groups[v.group] || 0) + 1;
    if (v.sector) sectors[v.sector] = (sectors[v.sector] || 0) + 1;
  }
  return { days: WINDOW_DAYS, total, groups: top(groups, 5), sectors: top(sectors, 5) };
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "s-maxage=3600, stale-while-revalidate=86400");
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 9000);
    const r = await fetch(URL, {
      signal: ctrl.signal,
      headers: { "User-Agent": "www.govassured.com-dashboard/1.0", Accept: "application/json" },
    });
    clearTimeout(t);
    if (!r.ok) throw new Error("ransomware.live upstream " + r.status);
    const data = await r.json();

    const all = (Array.isArray(data) ? data : [])
      .map((v) => ({
        victim: v.post_title || v.website || "Undisclosed",
        group: groupName(v.group_name),
        sector: v.activity && v.activity !== "Not Found" ? v.activity : null,
        discovered: v.discovered || v.published || null,
        published: v.published || null,
        url: victimUrl(v),
      }))
      .sort((a, b) => Date.parse(b.discovered || 0) - Date.parse(a.discovered || 0));
    const items = all.slice(0, 12);

    res.status(200).json({ updated: new Date().toISOString(), country: "GB", total: items.length, last30: summarise(all), items });
  } catch (e) {
    res.status(200).json({ error: "Ransomware feed temporarily unavailable", items: [] });
  }
};

Object.assign(module.exports, { summarise, WINDOW_DAYS, groupName });
