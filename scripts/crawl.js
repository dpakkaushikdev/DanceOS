// CRAWL THE APP AND REPORT EVERY BROKEN PAGE (3 Dec 2026).
//
// Signs in as one account (or none — a stranger), then walks every same-origin
// link it finds, breadth first, at most two pages per URL SHAPE (ids folded),
// and reports, per page: an uncaught page error, a console error, any 5xx, a
// status >= 400, the app's error boundary, a sideways scroll at 390px, and a
// page with no <h1>. It found a live 500 (every crew member's Other Teams
// detail) and 13 console errors on its first run, both invisible to typecheck,
// lint, the build and the e2e.
//
// Usage (from the repo root; needs .env.local with the Supabase URL and the
// service role key, which mints the sign-in link exactly as the e2e does):
//   npm run crawl                                  -> the live site, a stranger
//   npm run crawl -- demo.kabir@example.com        -> signed in as that account
//   npm run crawl -- demo.rhythm@example.com 120   -> up to 120 pages
//   npm run crawl -- stranger 40                   -> signed out, 40 pages
//   $env:SITE="http://localhost:3100"; npm run crawl -- demo.kabir@example.com
// ⚠ localhost, never 127.0.0.1 (a different cookie domain — see CLAUDE.md).
// It only READS: every page is a GET, and logout / auth / join links are skipped.

const { chromium } = require("@playwright/test");
const fs = require("fs");

const env = Object.fromEntries(
  fs
    .readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    }),
);
const SITE = process.env.SITE || "https://danceos-sigma.vercel.app";
// "stranger" (or nothing) means signed out — npm drops an empty argument
const email = process.argv[2] && process.argv[2] !== "stranger" ? process.argv[2] : undefined;
const MAX = Number(process.argv[3] || 70);
const SEEDS = ["/pulse", "/discover", "/discover?tab=studios", "/discover?tab=artists", "/discover?tab=styles", "/rankings", "/calendar", "/my-classes", "/team", "/business", "/crews", "/practice", "/routines", "/memberships", "/earnings", "/payments", "/invoices", "/refunds", "/subscription", "/storage", "/notifications", "/inbox", "/support", "/legal/terms"];
const SKIP = /\/(auth|api|login|onboarding)\b|logout|\.ics|\/join\//;

(async () => {
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  if (email) {
    const r = await fetch(`${url}/auth/v1/admin/generate_link`, {
      method: "POST",
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", "User-Agent": "danceos-proof" },
      body: JSON.stringify({ type: "magiclink", email }),
    });
    const j = await r.json();
    if (!j.hashed_token) throw new Error(`could not mint a sign-in link for ${email}: ${JSON.stringify(j).slice(0, 200)}`);
    await p.goto(`${SITE}/auth/confirm?token_hash=${j.hashed_token}&type=magiclink`);
    await p.waitForTimeout(2500);
  }
  let errs = [];
  p.on("pageerror", (e) => errs.push("PAGEERROR " + String(e.message).slice(0, 160)));
  p.on("console", (m) => {
    if (m.type() !== "error") return;
    const t = m.text();
    if (!/Maps|googleapis|favicon|Failed to load resource: the server responded with a status of 4/.test(t)) errs.push("CONSOLE " + t.slice(0, 160));
  });
  p.on("response", (r) => {
    if (r.status() >= 500 && r.url().startsWith(SITE)) errs.push(`HTTP ${r.status()} ${r.url().replace(SITE, "")}`);
  });
  const seen = new Set();
  const queue = [...SEEDS];
  const report = [];
  const norm = (h) => {
    try {
      const u = new URL(h, SITE);
      if (u.origin !== new URL(SITE).origin) return null;
      return u.pathname + u.search;
    } catch {
      return null;
    }
  };
  const shape = (s) => s.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, ":id").replace(/\?.*$/, "");
  const shapes = new Map();
  while (queue.length && seen.size < MAX) {
    const path = queue.shift();
    if (seen.has(path) || SKIP.test(path)) continue;
    const sh = shape(path);
    if ((shapes.get(sh) || 0) >= 2) continue;
    shapes.set(sh, (shapes.get(sh) || 0) + 1);
    seen.add(path);
    errs = [];
    let status = 0;
    try {
      const resp = await p.goto(SITE + path, { waitUntil: "domcontentloaded", timeout: 30000 });
      status = resp ? resp.status() : 0;
      await p.waitForTimeout(1800);
    } catch (e) {
      errs.push("NAV " + e.message.slice(0, 100));
    }
    const info = await p
      .evaluate(() => ({
        h1: [...document.querySelectorAll("h1")].filter((h) => !h.closest("[hidden]")).length,
        broken: /This page didn['’]t load|Application error|Something went wrong/.test(document.body.innerText),
        over: document.documentElement.scrollWidth - window.innerWidth,
        links: [...document.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")),
        final: location.pathname,
      }))
      .catch(() => ({ h1: -1, broken: false, over: 0, links: [], final: "?" }));
    const issues = [...errs];
    if (status >= 400) issues.push("STATUS " + status);
    if (info.broken) issues.push("ERROR BOUNDARY");
    if (info.over > 1) issues.push("SIDEWAYS " + info.over + "px");
    if (info.h1 === 0) issues.push("NO H1");
    if (issues.length) report.push(`${path} -> ${info.final}\n   ` + [...new Set(issues)].join("\n   "));
    for (const h of info.links) {
      const n = norm(h);
      if (n && !seen.has(n)) queue.push(n);
    }
  }
  console.log(`[${email || "stranger"}] ${SITE} — visited ${seen.size}, with issues ${report.length}`);
  if (report.length) console.log(report.join("\n"));
  await b.close();
  process.exit(report.length ? 1 : 0);
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
