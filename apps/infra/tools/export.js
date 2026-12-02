// Print the model data as JSON for build.py (runs the browser files in a sandbox, no DOM).
const vm = require('vm'), fs = require('fs'), path = require('path');
const S = path.join(__dirname, '..', 'src');
const ctx = { window: {}, document: { getElementById: () => null } }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(S, 'infra-data.js'), 'utf8') + '\n;this.__out={ATTRS,PHASES,X,PS};', ctx);
vm.runInContext(fs.readFileSync(path.join(S, 'infra-dep.js'), 'utf8'), ctx);
const o = ctx.__out; o.DEP = ctx.window.__DEP;
process.stdout.write(JSON.stringify(o));
