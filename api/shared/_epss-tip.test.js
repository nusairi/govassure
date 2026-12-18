// DOM stand-in for the EPSS explainer when the browser has no Popover API.
// live.js is a browser script, so this builds the few document methods it uses and
// checks that opening the tip never evaluates :popover-open. Run: node api/shared/_epss-tip.test.js
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const crypto = require("crypto");

let failed = 0;
function ok(name, cond) {
  if (!cond) { failed++; console.error("FAIL", name); } else console.log("PASS", name);
}

function element(tag) {
  return {
    tagName: tag,
    id: "",
    className: "",
    textContent: "",
    children: [],
    parent: null,
    attrs: {},
    popoverCalls: 0,
    setAttribute(k, v) {
      this.attrs[k] = String(v);
      if (k === "id") this.id = String(v);
      if (k === "class") this.className = String(v);
    },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
    hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k); },
    removeAttribute(k) { delete this.attrs[k]; },
    appendChild(child) { child.parent = this; this.children.push(child); return child; },
    contains(node) {
      let n = node;
      while (n) { if (n === this) return true; n = n.parent; }
      return false;
    },
    closest(sel) {
      const names = sel.split(",").map((s) => s.trim().replace(/^\./, ""));
      let n = this;
      while (n) {
        const cls = String(n.className || "").split(/\s+/);
        if (names.some((name) => cls.indexOf(name) !== -1)) return n;
        n = n.parent;
      }
      return null;
    },
    matches(sel) {
      if (sel === ":popover-open") throw new SyntaxError("unsupported pseudo-class :popover-open");
      return false;
    },
    showPopover() { this.popoverCalls++; },
    hidePopover() { this.popoverCalls++; },
  };
}

const listeners = {};
const body = element("body");
const main = element("main");
body.appendChild(main);
const document = {
  body,
  activeElement: null,
  querySelectorAll() { return []; },
  querySelector(sel) { return sel === "main" ? main : null; },
  getElementById(id) {
    function walk(n) {
      if (n.id === id) return n;
      for (const c of n.children) { const f = walk(c); if (f) return f; }
      return null;
    }
    return walk(body) || element("div");
  },
  createElement(tag) { return element(tag); },
  addEventListener(type, fn) { (listeners[type] || (listeners[type] = [])).push(fn); },
};
function fire(type, target, extra) {
  const ev = Object.assign({ type, target, pointerType: "mouse", preventDefault() {}, relatedTarget: null }, extra);
  for (const fn of listeners[type] || []) fn(ev);
}

const root = path.join(__dirname, "..", "..");
const liveJs = fs.readFileSync(path.join(root, "live.js"));
const liveCss = fs.readFileSync(path.join(root, "live.css"), "utf8");
const indexHtml = fs.readFileSync(path.join(root, "index.html"), "utf8");
const newsHtml = fs.readFileSync(path.join(root, "news/index.html"), "utf8");
const sha1 = (buf) => crypto.createHash("sha1").update(buf).digest("hex").slice(0, 10);
const sha256 = (buf) => crypto.createHash("sha256").update(buf).digest("hex").slice(0, 10);

// live.js uses the shared KEV row code, which kev-rows.js puts on window.GAKevRows (loaded before live.js on the homepage).
const sandbox = {
  document,
  fetch: () => new Promise(() => {}),
  history: { pushState() {} },
  setInterval() { return 0; },
  setTimeout() { return 0; },
  clearInterval() {},
  clearTimeout() {},
  console,
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(root, "kev-rows.js"), "utf8"), sandbox, { filename: "kev-rows.js" });
vm.runInContext(liveJs.toString("utf8"), sandbox, { filename: "live.js" });

const btn = document.createElement("button");
btn.className = "lv-pill lv-epss-pill";
btn.setAttribute("type", "button");
btn.setAttribute("data-pct", "80");
btn.setAttribute("aria-expanded", "false");
main.appendChild(btn);

let threw = false;
try { fire("click", btn); } catch (e) { threw = true; console.error(e); }
const tip = document.getElementById("lv-epss-tip");
ok("opening without the Popover API does not throw", !threw);
ok("the tip is tracked with data-open and is not a popover", !!tip && tip.hasAttribute("data-open") && !tip.hasAttribute("popover") && tip.popoverCalls === 0);
ok("the button is expanded and the tip names the percentile", btn.getAttribute("aria-expanded") === "true" && tip.textContent.indexOf("higher than 80%") !== -1);
fire("click", btn);
ok("a second tap closes it by removing data-open", !tip.hasAttribute("data-open") && btn.getAttribute("aria-expanded") === "false");
fire("pointerover", btn);
ok("a mouse hover opens the same fallback", tip.hasAttribute("data-open") && btn.getAttribute("aria-expanded") === "true");
fire("pointerout", btn, { relatedTarget: body });
ok("leaving the button closes an unpinned tip", !tip.hasAttribute("data-open"));
ok("fallback CSS hides a tip that has neither popover nor data-open", /\.lv-tip:not\(\[popover\]\):not\(\[data-open\]\)\{display:none\}/.test(liveCss));
ok("live.js stamp is the first 10 hex of its SHA-256", indexHtml.includes("/live.js?v=" + sha256(liveJs)));
ok("live.css stamps are the first 10 hex of their SHA-1",
  indexHtml.includes("/live.css?v=" + sha1(liveCss)) &&
  newsHtml.includes("/live.css?v=" + sha1(liveCss)));

if (failed) { console.error(failed + " failed"); process.exit(1); }
console.log("All tests passed");
