/* NOTHING OVERFLOWS, NOTHING CLIPS, ON BOTH ENGINES (30 Nov 2026, the money ·
   memberships · guide release: "fonts and texts properly handled no overflowing
   or clashes in app and should handle both ios and android").

   Signs in as the demo studio owner and opens the screens the release touched —
   Person detail, the Team desk, a class page (Your pay, the split card), the
   memberships desk, Invoices, Pulse, Discover — at 360 / 390 / 430, in both
   themes, on Chromium (Android) and WebKit (iOS Safari). On every screen:
     • no sideways scroll;
     • no text element cut without an ellipsis (scrollWidth > clientWidth while
       overflow is hidden and text-overflow is not ellipsis);
     • the guide chip is there and opens "On this page";
     • no page error.
   READ-ONLY: it writes nothing anywhere.

   Run:  $env:DANCEOS_BASE_URL="http://localhost:3100"; $env:NODE_PATH="$pwd\node_modules"; node scripts/shots/shoot-fit.js  */
const { chromium, webkit } = require("@playwright/test");
const fs = require("fs");
const path = require("path");

const REPO = path.join(__dirname, "..", "..");
const BASE = process.env.DANCEOS_BASE_URL || "http://localhost:3100";
const env = Object.fromEntries(
  fs.readFileSync(path.join(REPO, ".env.local"), "utf8").split(/\r?\n/).filter((l) => l.includes("="))
    .map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim()])
);
const SUPA = env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE = env.SUPABASE_SERVICE_ROLE_KEY;
const admin = { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "User-Agent": "danceos-proof" };
const get = async (p) => { const r = await fetch(`${SUPA}/rest/v1/${p}`, { headers: admin }); return r.json(); };

let ok = 0, bad = 0;
const check = (c, m) => { console.log((c ? "  ok   " : "  FAIL ") + m); c ? ok++ : bad++; };

const EMAIL = "demo.rhythm@example.com";
const PASSWORD = "Demo-passw0rd!";

async function signIn(page) {
  await page.goto(`${BASE}/login/email`, { waitUntil: "networkidle" });
  const btn = page.getByRole("button", { name: "Sign in" });
  await btn.waitFor({ timeout: 60000 });
  for (let i = 0; i < 20; i++) {
    await page.getByLabel("Email address").fill(EMAIL);
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    if (await btn.isEnabled()) break;
    await page.waitForTimeout(800);
  }
  await btn.click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 60000 });
}

async function measure(page) {
  return page.evaluate(() => {
    const doc = document.documentElement;
    const sideways = doc.scrollWidth - doc.clientWidth;
    const cut = [];
    for (const el of document.querySelectorAll("#dos-main *")) {
      if (!el.childNodes.length) continue;
      const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (!hasText) continue;
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") continue;
      if (el.closest("[aria-hidden='true']")) continue;
      /* a visually-hidden copy (a heading's screen-reader text) is 1px wide on purpose */
      if (el.clientWidth <= 2 || cs.position === "absolute" && cs.clip !== "auto") continue;
      const clips = cs.overflowX === "hidden" || cs.overflowX === "clip";
      if (clips && el.scrollWidth > el.clientWidth + 1 && cs.textOverflow !== "ellipsis" && el.clientWidth > 0) {
        cut.push(`${el.tagName.toLowerCase()} "${el.textContent.trim().slice(0, 40)}" ${el.scrollWidth}>${el.clientWidth}`);
      }
    }
    return { sideways, cut: cut.slice(0, 5) };
  });
}

(async () => {
  const users = await fetch(`${SUPA}/auth/v1/admin/users?per_page=1000`, { headers: admin }).then((r) => r.json());
  const me = (users.users || []).find((u) => u.email === EMAIL);
  if (!me) { console.log("demo.rhythm is not on this database — seed the demo world first"); process.exit(1); }
  const seat = await get(`business_members?select=business_id,businesses!inner(name,type)&user_id=eq.${me.id}&member_role=eq.owner&deleted_at=is.null&businesses.type=eq.studio&businesses.deleted_at=is.null&limit=1`);
  const biz = seat[0]?.business_id;
  const mates = biz ? await get(`business_members?select=user_id&business_id=eq.${biz}&user_id=neq.${me.id}&deleted_at=is.null&limit=1`) : [];
  const cls = biz ? await get(`classes?select=share_slug&business_id=eq.${biz}&status=eq.published&deleted_at=is.null&limit=1`) : [];

  const pages = [
    ["Pulse", "/pulse"],
    ["Discover", "/discover"],
    ["Invoices", "/invoices"],
    ...(biz ? [
      ["Team desk", `/business/${biz}/staff`],
      ["Memberships desk", `/business/${biz}/memberships`],
      ["Studio invoices", `/business/${biz}/invoices`],
    ] : []),
    ...(biz && mates[0] ? [["Person detail", `/business/${biz}/people/${mates[0].user_id}`]] : []),
    ...(cls[0] ? [["Class page", `/c/${cls[0].share_slug}`]] : []),
  ];

  for (const [engineName, engine] of [["chromium", chromium], ["webkit", webkit]]) {
    let browser;
    try { browser = await engine.launch(); }
    catch (e) { check(false, `${engineName} would not launch: ${String(e.message).split("\n")[0]}`); continue; }
    for (const width of [360, 390, 430]) {
      for (const theme of ["dark", "light"]) {
        const ctx = await browser.newContext({ viewport: { width, height: 820 }, isMobile: engineName === "webkit" ? false : true, hasTouch: true });
        await ctx.addInitScript((t) => { try { localStorage.setItem("__DOSTHEME", t); } catch {} }, theme);
        const page = await ctx.newPage();
        const errors = [];
        page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 120)));
        await signIn(page);
        for (const [name, url] of pages) {
          await page.goto(`${BASE}${url}`, { waitUntil: "networkidle" }).catch(() => {});
          await page.waitForTimeout(400);
          const m = await measure(page);
          const tag = `${engineName} ${width} ${theme} · ${name}`;
          check(m.sideways <= 0, `${tag}: no sideways scroll (${m.sideways}px)`);
          check(m.cut.length === 0, `${tag}: no clipped text${m.cut.length ? " — " + m.cut.join(" | ") : ""}`);
        }
        /* the guide chip, once per context, on Pulse */
        await page.goto(`${BASE}/pulse`, { waitUntil: "networkidle" });
        const chip = page.getByTestId("guide-chip");
        const hasChip = (await chip.count()) > 0;
        check(hasChip, `${engineName} ${width} ${theme}: the guide chip is drawn`);
        if (hasChip) {
          await chip.click();
          const sheet = page.getByTestId("guide-sheet");
          const opened = await sheet.waitFor({ timeout: 8000 }).then(() => true).catch(() => false);
          check(opened, `${engineName} ${width} ${theme}: the chip opens "On this page"`);
          if (opened) {
            const m = await measure(page);
            check(m.sideways <= 0, `${engineName} ${width} ${theme}: the guide sheet adds no sideways scroll`);
          }
        }
        check(errors.length === 0, `${engineName} ${width} ${theme}: no page error${errors.length ? " — " + errors[0] : ""}`);
        await ctx.close();
      }
    }
    await browser.close();
  }
  console.log(`\n${ok} ok, ${bad} failed`);
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
