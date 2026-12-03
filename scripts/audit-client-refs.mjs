// A VALUE FROM A "use client" MODULE IS NOT A VALUE ON THE SERVER (3 Dec 2026).
//
// Next turns every export of a "use client" module into a CLIENT REFERENCE when
// a server component imports it. A component is fine — the server renders it as
// a placeholder for the browser. A FUNCTION or a CONSTANT is not: calling it on
// the server throws, the page answers 500, and the only message is React #441.
// Typecheck, lint and `next build` are all green through it. This repo has
// shipped it at least four times (orgStandingWords, isClassAsk, the desks list,
// splitPractices — the last a live 500 for every crew member).
//
// The rule this checks: a file WITHOUT "use client" may import from a file WITH
// it only names that look like components (PascalCase) or types. Anything else
// is reported, and the run exits 1.
//
// An honest exception (a hook called only inside a client component that the
// server file merely re-exports, say) carries `// client-ref-ok: <reason>` on
// the import line.

import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const SKIP = new Set(["node_modules", ".next", ".git", "prototype", "e2e", "scripts", "supabase", "public", "android"]);
const files = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(tsx?|jsx?|mjs)$/.test(e.name)) files.push(p);
  }
})(root);

const text = new Map();
const read = (f) => {
  if (!text.has(f)) text.set(f, fs.readFileSync(f, "utf8"));
  return text.get(f);
};
// "use client" must be the first statement; comments may come before it
const isClient = (f) => /^\s*(?:(?:\/\/[^\n]*\n|\/\*[\s\S]*?\*\/)\s*)*["']use client["']/.test(read(f));

const resolve = (from, spec) => {
  const base = spec.startsWith("@/") ? path.join(root, spec.slice(2)) : spec.startsWith(".") ? path.resolve(path.dirname(from), spec) : null;
  if (!base) return null;
  for (const ext of ["", ".tsx", ".ts", ".jsx", ".js", "/index.tsx", "/index.ts"]) {
    const p = base + ext;
    if (fs.existsSync(p) && fs.statSync(p).isFile()) return p;
  }
  return null;
};

const looksLikeComponent = (n) => /^[A-Z][A-Za-z0-9]*$/.test(n) && /[a-z]/.test(n);
const findings = [];

for (const f of files) {
  if (isClient(f)) continue;
  const src = read(f);
  for (const m of src.matchAll(/^.*import\s+(type\s+)?\{([^}]*)\}\s+from\s+["']([^"']+)["'].*$/gm)) {
    if (m[1]) continue; // import type { … }
    if (/client-ref-ok:/.test(m[0])) continue;
    const target = resolve(f, m[3]);
    if (!target || !isClient(target)) continue;
    const names = m[2]
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .filter((s) => !s.startsWith("type "))
      .map((s) => s.split(/\s+as\s+/)[0].trim());
    // a hook (useX) is only ever called inside a client component — a module
    // that defines components without "use client" is imported by client files
    const bad = names.filter((n) => !looksLikeComponent(n) && !/^use[A-Z]/.test(n));
    if (bad.length) findings.push(`${path.relative(root, f)}  ←  ${m[3]}  :  ${bad.join(", ")}`);
  }
}

if (findings.length) {
  console.log(`audit:client-refs — ${findings.length} server file(s) import a VALUE from a "use client" module.`);
  console.log("On the server each of these is a client reference: calling it throws and the page answers 500 (React #441).");
  console.log("Move the value into a plain module (no \"use client\") and import it from there.\n");
  for (const l of findings) console.log("  " + l);
  process.exit(1);
}
console.log(`audit:client-refs — 0 findings across ${files.length} files`);
