// Adapts the Vercel-style (req, res) handlers to Azure Functions (v3 programming model, no dependencies).
// Responses are cached in memory per instance for the handler's s-maxage, like the original server.js.
//
// Static Web Apps runs the managed API on several instances and spreads requests across them, so each
// instance's cache can hold a snapshot taken at a different time. That makes a feed appear to change
// between refreshes (a new publication shows, then disappears). Functions listed here are therefore
// always rebuilt from their sources and never served from, or stored in, the per-instance cache.
// Requests that arrive while a rebuild is already running share its result, so a burst of visitors
// costs one set of upstream calls per instance, not one each. The upstream sources are CDN-cached
// (GOV.UK sends max-age=300), so this is light on them.
// cve-lookup is listed because its answer depends on the CVE asked for; it keeps its own per-CVE cache.
const NO_INSTANCE_CACHE = new Set(["govpubs", "news", "advisories", "kev", "cve-lookup"]);
const cache = new Map();
const inflight = new Map();

module.exports = function adapt(name, handler) {
  return async function (context, req) {
    const useCache = !NO_INSTANCE_CACHE.has(name);
    if (!useCache) {
      // Requests share a rebuild only with requests for the same view (the /news/ page asks for ?view=all,
      // a longer list built from the same feeds), so a page view never hands the homepage card the long list.
      // A CVE lookup shares only with lookups of the same CVE.
      const q = (req && req.query) || {};
      const key = name + (q.view === "all" ? ":all" : "") + (name === "cve-lookup" ? ":" + String(q.id || q.cve || "").trim().toUpperCase().slice(0, 32) : "");
      let p = inflight.get(key);
      if (!p) {
        p = build(name, handler, req, false).finally(() => inflight.delete(key));
        inflight.set(key, p);
      }
      context.res = await p;
      return;
    }
    const hit = cache.get(name);
    if (hit && hit.exp > Date.now()) {
      context.res = { status: hit.status, headers: { ...hit.headers, "X-Cache": "HIT" }, body: hit.body };
      return;
    }
    context.res = await build(name, handler, req, true);
  };
};

async function build(name, handler, req, useCache) {
  const headers = {};
  let status = 200;
  let body = "";
  const res = {
    setHeader: (k, v) => { headers[k] = v; },
    status: (s) => { status = s; return res; },
    json: (obj) => {
      body = JSON.stringify(obj);
      headers["Content-Type"] = "application/json; charset=utf-8";
    },
  };
  try {
    await handler({ query: (req && req.query) || {}, headers: (req && req.headers) || {} }, res);
  } catch (e) {
    status = 500;
    body = JSON.stringify({ error: "Feed error", items: [] });
    headers["Content-Type"] = "application/json; charset=utf-8";
  }
  const m = /s-maxage=(\d+)/.exec(headers["Cache-Control"] || "");
  if (useCache && m && status === 200) cache.set(name, { exp: Date.now() + Number(m[1]) * 1000, status, headers: { ...headers }, body });
  if (!useCache) headers["Cache-Control"] = "no-store";
  return { status, headers: { ...headers, "X-Cache": useCache ? "MISS" : "BYPASS" }, body };
}
