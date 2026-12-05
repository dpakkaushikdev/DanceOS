// Lets a node script import the app's own TypeScript modules — the REAL ones,
// never a copy (28 Aug 2026: a proof running a copy of the rules proves nothing
// about the rules). Node 24 strips the types; this resolves what Node will not:
// the "@/x" alias and extensionless relative imports.
//
//   node --import ./scripts/ts-loader.mjs scripts/<script>.mjs
import { registerHooks } from "node:module";
import { existsSync, statSync } from "node:fs";
import { dirname, resolve as resolvePath } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolvePath(dirname(fileURLToPath(import.meta.url)), "..");

function asTs(base) {
  for (const cand of [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`]) {
    if (existsSync(cand) && statSync(cand).isFile()) return cand;
  }
  return null;
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    let base = null;
    if (specifier.startsWith("@/")) base = resolvePath(ROOT, specifier.slice(2));
    else if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      context.parentURL?.startsWith("file:") &&
      !context.parentURL.includes("/node_modules/")
    ) {
      base = resolvePath(dirname(fileURLToPath(context.parentURL)), specifier);
    }
    if (base) {
      const hit = asTs(base);
      // only the app's own TypeScript; anything else (and all of node_modules) is Node's to resolve
      if (hit && /\.tsx?$/.test(hit)) return { url: pathToFileURL(hit).href, shortCircuit: true, format: "module-typescript" };
    }
    return nextResolve(specifier, context);
  },
});
