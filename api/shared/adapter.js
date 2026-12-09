// Adapts the Vercel-style (req, res) handlers to Azure Functions (v3 programming model, no dependencies).
// Responses are cached in memory per instance for the handler's s-maxage, like the original server.js.
//
// Static Web Apps runs the managed API on several instances and spreads requests across them, so each
// instance's cache can hold a snapshot taken at a different time. That makes a feed appear to change
// between refreshes (a new publication shows, then disappears). Functions listed here are therefore
// always rebuilt from their sources and never served from, or stored in, the per-instance cache.
const NO_INSTANCE_CACHE = new Set(["govpubs"]);
const cache = new Map();

module.exports = function adapt(name, handler) {
  return async function (context, req) {
    const useCache = !NO_INSTANCE_CACHE.has(name);
    const hit = useCache ? cache.get(name) : null;
    if (hit && hit.exp > Date.now()) {
      context.res = { status: hit.status, headers: { ...hit.headers, "X-Cache": "HIT" }, body: hit.body };
      return;
    }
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
      await handler({ query: req.query || {}, headers: req.headers || {} }, res);
    } catch (e) {
      status = 500;
      body = JSON.stringify({ error: "Feed error", items: [] });
      headers["Content-Type"] = "application/json; charset=utf-8";
    }
    const m = /s-maxage=(\d+)/.exec(headers["Cache-Control"] || "");
    if (useCache && m && status === 200) cache.set(name, { exp: Date.now() + Number(m[1]) * 1000, status, headers: { ...headers }, body });
    if (!useCache) headers["Cache-Control"] = "no-store";
    context.res = { status, headers: { ...headers, "X-Cache": useCache ? "MISS" : "BYPASS" }, body };
  };
};
