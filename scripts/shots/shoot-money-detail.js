/**
 * MONEY ON THE DETAIL PAGES (19 Oct 2026) — the four things no test drove.
 *
 *   (Re-cut for the team re-cut, 6 Dec 2026: every page here is the relationship
 *   page `/with/…` — Money holds every payment and its Dispute.)
 *   1. A team card's Pay goes INSIDE first: it opens the relationship page with
 *      the pay sheet already up (`pay=1`), never a sheet on the card.
 *   2. The relationship page opens for somebody who is BOTH on a studio's team and
 *      rents its rooms from their own artist page — Money and Rent columns.
 *   3. Rent payments FOLD there: the list is closed, and each payment opens onto
 *      what it covered.
 *   4. A dispute, end to end: the person paid raises one on a lump sum, the owner
 *      answers it on Member Detail and accepts with "record the difference" — the
 *      dispute reads accepted and a payment for exactly the difference exists.
 *
 *   npm run build && npx next start -p 3100
 *   NODE_PATH=$(pwd)/node_modules DANCEOS_BASE_URL=http://localhost:3100 \
 *     node scripts/shots/shoot-money-detail.js
 */
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("@playwright/test");

const ROOT = path.resolve(__dirname, "..", "..");
const BASE = process.env.DANCEOS_BASE_URL || "http://localhost:3000";

const env = {};
for (const line of fs.readFileSync(path.join(ROOT, ".env.local"), "utf8").split(/\r?\n/)) {
  const m = /^\s*([A-Z_]+)=(.*)$/.exec(line);
  if (m) env[m[1]] = m[2].trim();
}
const SUPABASE = env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE = env.SUPABASE_SERVICE_ROLE_KEY;
const ANON = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const PASSWORD = "Shoot-passw0rd!";

const H_SERVICE = { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json", Prefer: "return=representation" };
const asUser = (t) => ({ apikey: ANON, Authorization: `Bearer ${t}`, "Content-Type": "application/json", Prefer: "return=representation" });

const call = async (method, url, headers, body, what) => {
  const res = await fetch(url.startsWith("http") ? url : `${SUPABASE}${url}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  if (!res.ok) throw new Error(`${what}: ${res.status} ${text}`);
  return text ? JSON.parse(text) : null;
};
const rpc = (h, fn, args) => call("POST", `/rest/v1/rpc/${fn}`, h, args, `rpc ${fn}`);
const rows = (h, q) => call("GET", `/rest/v1/${q}`, h, undefined, `get ${q}`);

let pass = 0;
let fail = 0;
const check = (ok, what) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}`);
  if (ok) pass += 1;
  else fail += 1;
};

const account = async (email, fullName) => {
  const created = await call("POST", `${SUPABASE}/auth/v1/admin/users`, H_SERVICE, { email, password: PASSWORD, email_confirm: true }, `create ${email}`);
  const token = await call("POST", `${SUPABASE}/auth/v1/token?grant_type=password`, { apikey: ANON, "Content-Type": "application/json" }, { email, password: PASSWORD }, `sign in ${email}`);
  const h = asUser(token.access_token);
  await call("POST", "/rest/v1/profiles", { ...h, Prefer: "return=minimal" }, { id: created.id, full_name: fullName, role: "user", city: "Pune", styles: ["Hip-Hop"] }, `profile ${email}`);
  return { id: created.id, email, name: fullName, h };
};

const signIn = async (ctx, email) => {
  const page = await ctx.newPage();
  await page.goto(`${BASE}/login/email`, { waitUntil: "networkidle" });
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((u) => !/\/login/.test(u.pathname), { timeout: 30000 });
  return page;
};

const grant = (kind, userId, businessId, plan) =>
  call("POST", "/rest/v1/subscriptions", H_SERVICE, {
    kind, user_id: userId, business_id: businessId, plan_key: plan,
    price_inr: 0, period: "monthly", status: "active",
    current_period_start: new Date().toISOString().slice(0, 10),
    current_period_end: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
    granted: true, note: "Granted by a shoot script — nothing charged",
    created_by: userId, updated_by: userId,
  }, `grant ${plan}`);

const iso = (minutes) => new Date(Date.now() + minutes * 60000).toISOString();

(async () => {
  const stamp = Date.now().toString(36);
  const tag = stamp.slice(-6);
  const made = { users: [], businesses: [] };
  const browser = await chromium.launch();
  const errs = [];

  try {
    /* ── THE WORLD ── */
    const owner = await account(`shot.money.owner.${stamp}@example.com`, `Mon Own ${tag}`);
    const artist = await account(`shot.money.art.${stamp}@example.com`, `Mon Art ${tag}`);
    made.users.push(owner.id, artist.id);

    const studio = await rpc(owner.h, "create_business_with_owner", { p_type: "studio", p_name: `Mon Hall ${tag}`, p_area: "Kothrud", p_city: "Pune", p_styles: ["Hip-Hop"] });
    made.businesses.push(studio.id);
    await grant("studio", owner.id, studio.id, "studio_monthly");
    await call("PATCH", `/rest/v1/businesses?id=eq.${studio.id}`, H_SERVICE, { verified_at: new Date().toISOString(), visibility: "listed" }, "list the studio");
    const room = await call("POST", "/rest/v1/rooms", owner.h, { business_id: studio.id, name: "Room A", capacity: 30 }, "room");

    /* the artist on the studio's team, through the real invite door */
    const inv = await rpc(owner.h, "invite_person_to_business", { p_business_id: studio.id, p_user_id: artist.id, p_role: "trainer" });
    await rpc(artist.h, "accept_business_invite", { p_code: inv.code });

    /* …and renting its room from their own artist page */
    await grant("artist", artist.id, null, "artist_monthly");
    const page = await rpc(artist.h, "create_business_with_owner", { p_type: "artist_page", p_name: `Mon Page ${tag}`, p_area: "Kothrud", p_city: "Pune", p_styles: ["Hip-Hop"] });
    made.businesses.push(page.id);
    const cls = await rpc(artist.h, "create_class_with_session", {
      p_business_id: page.id, p_title: "Hip-Hop · All levels", p_style: "Hip-Hop", p_level: "all",
      p_room: null, p_price_inr: 0, p_capacity: 8, p_status: "draft",
      p_starts_at: iso(60 * 24 * 12), p_ends_at: iso(60 * 24 * 12 + 60),
      p_room_id: room[0].id, p_poster: null, p_venue_business_id: studio.id,
      p_lat: null, p_lng: null, p_maps_url: null,
    });
    await rpc(owner.h, "respond_to_venue_request", { p_class_id: cls.id, p_accept: true });

    /* the money: a team payment and a rent payment, each through its own door */
    const payout = await rpc(owner.h, "record_team_payment", { p_business_id: studio.id, p_user_id: artist.id, p_amount_inr: 1000, p_method: "upi", p_status: "done", p_paid_on: null, p_note: null });
    const rent = await rpc(artist.h, "record_rent_amount", { p_payer_business_id: page.id, p_venue_business_id: studio.id, p_amount_inr: 800, p_method: "upi", p_status: "done", p_provider_ref: null, p_paid_on: null, p_note: null });
    check(Boolean(payout && payout.id) && Boolean(rent && rent.id), "the world: a ₹1,000 team payment and a ₹800 rent payment are on record");

    /* ══ 1 · THE TEAM CARD'S PAY GOES INSIDE FIRST ══ */
    const oCtx = await browser.newContext({ viewport: { width: 430, height: 932 } });
    const op = await signIn(oCtx, owner.email);
    op.on("pageerror", (e) => errs.push(`${op.url()} ${e}`));
    /* team re-cut (6 Dec 2026): the whole card opens the relationship page; Pay is
       on the card only when something is owed, and goes in with `pay=1` */
    await op.goto(`${BASE}/business/${studio.id}/staff`, { waitUntil: "networkidle" });
    const cardLink = op.getByRole("link", { name: `You & ${artist.name}`, exact: true });
    check((await cardLink.getAttribute("href")) === `/with/person/${artist.id}?as=${studio.id}`, "the team card is a door to the relationship page");
    check((await op.getByTestId("team-card-pay").count()) === 0, "…with no Pay on it while nothing is owed");
    check(!/₹\s?1,000/.test(await op.locator("body").innerText()), "…and the desk prints no rupees — the ₹1,000 paid is not on it");
    await op.goto(`${BASE}/with/person/${artist.id}?as=${studio.id}&pay=1`, { waitUntil: "networkidle" });
    await op.getByRole("dialog").first().waitFor({ timeout: 15000 }).catch(() => {});
    check((await op.getByRole("dialog").count()) >= 1, "`pay=1` lands on Money with the one pay sheet already open");

    /* ══ 2 + 3 · OTHER TEAMS DETAIL, AND RENT THAT FOLDS ══ */
    const aCtx = await browser.newContext({ viewport: { width: 430, height: 932 } });
    const ap = await signIn(aCtx, artist.email);
    ap.on("pageerror", (e) => errs.push(`${ap.url()} ${e}`));
    await ap.goto(`${BASE}/with/business/${studio.id}?show=rent`, { waitUntil: "networkidle" });
    check((await ap.getByTestId("party-page").count()) === 1, "the relationship page opens for a teammate who also rents the rooms");
    check((await ap.getByRole("button", { name: "Pay rent" }).count()) === 0, "…and its Rent column has no Pay rent of its own (the one Pay is Money's)");
    /* rent re-cut follow-up: the Rent column is the ONE rent view both sides read
       (`RentLedger`), from the payer's side here */
    const ledger = ap.locator('[data-testid="rent-ledger"][data-side="payer"]');
    check((await ledger.count()) === 1, "the Rent column is the shared rent view, from the payer's side");
    check(/RENT TO/.test(await ledger.innerText()), "…headed RENT TO the studio");
    check((await ledger.getByTestId("rent-from-payment").count()) === 1, "…listing the one rent payment");
    check((await ledger.getByTestId("renter-class").count()) === 1, "…and the one class held in its room");
    check((await ledger.getByTestId("venue-rent").count()) === 0, "…with no price editor on the payer's side (the studio sets it)");
    /* and the studio reads the SAME view from its side, with the price editor */
    await op.goto(`${BASE}/with/business/${page.id}?as=${studio.id}&show=classes`, { waitUntil: "networkidle" });
    const venueLedger = op.locator('[data-testid="rent-ledger"][data-side="venue"]');
    check((await venueLedger.count()) === 1 && /RENT FROM/.test(await venueLedger.innerText()), "the studio reads the same view, RENT FROM the artist page");
    check((await venueLedger.getByTestId("venue-rent").count()) === 1, "…where it sets the class's price");

    /* ══ 4 · A DISPUTE, RAISED BY THE PERSON PAID ══ */
    /* `?show=paid` lands on Money (Rule 14): the payout is a row, Dispute under it */
    await ap.goto(`${BASE}/with/business/${studio.id}?show=paid`, { waitUntil: "networkidle" });
    check((await ap.getByTestId("party-money").getByTestId("party-entry").count()) >= 1, "the Money column lists what this studio paid");
    /* the row is plain since 6 Dec 2026 — Dispute is inside the payment's receipt */
    await ap.getByTestId("party-money").getByTestId("party-entry").filter({ hasText: "1,000" }).first().getByRole("button").first().click();
    const raise = ap.getByTestId("receipt-sheet").getByRole("button", { name: /^Dispute Payment record/ });
    check((await raise.count()) >= 1, "the payee is offered Dispute in the payment's receipt");
    await raise.first().click();
    await ap.getByLabel("What it should have been").fill("1500");
    check(/₹500/.test(await ap.getByTestId("dispute-total-figure").innerText()), "the sheet totals what is disputed — ₹500");
    await ap.getByLabel("What is wrong").fill("Half of the month is missing");
    await ap.getByRole("button", { name: "Raise dispute", exact: true }).click();
    await ap.getByTestId("dispute-pill").first().waitFor({ timeout: 20000 }).catch(() => {});
    const [d1] = await rows(H_SERVICE, `payment_disputes?payout_id=eq.${payout.id}&select=id,status,amount_inr,claimed_inr`);
    check(d1 && d1.status === "open" && d1.amount_inr === 1000 && d1.claimed_inr === 1500, `the dispute is open in the database at ₹1,000 → ₹1,500 (${d1 ? d1.status : "none"})`);

    /* ══ 4b · THE OWNER ACCEPTS ON MEMBER DETAIL AND RECORDS THE DIFFERENCE ══ */
    await op.goto(`${BASE}/with/person/${artist.id}?as=${studio.id}`, { waitUntil: "networkidle" });
    await op.getByTestId("party-money").getByTestId("party-entry").filter({ hasText: "1,000" }).first().getByRole("button").first().click();
    const answer = op.getByTestId("receipt-sheet").getByRole("button", { name: /^Answer the dispute on Payment made/ });
    check((await answer.count()) >= 1, "the owner is offered Answer on the same payment, in its receipt");
    await answer.first().click();
    await op.getByRole("radio", { name: "Accept" }).click();
    check((await op.getByTestId("dispute-settle").count()) === 1, "accepting an underpayment offers to record the ₹500 difference");
    check((await op.getByLabel("Record the ₹500 difference as paid").isChecked()), "…ticked by default");
    await op.getByRole("button", { name: "Accept · record ₹500" }).click();
    await op.waitForTimeout(3000);
    const [d2] = await rows(H_SERVICE, `payment_disputes?id=eq.${d1.id}&select=status`);
    check(d2 && d2.status === "accepted", `the dispute reads accepted (${d2 ? d2.status : "none"})`);
    const settles = await rows(H_SERVICE, `payouts?business_id=eq.${studio.id}&user_id=eq.${artist.id}&deleted_at=is.null&select=amount_inr,note`);
    const diff = settles.filter((p) => /Settles an accepted dispute/.test(p.note || ""));
    check(diff.length === 1 && diff[0].amount_inr === 500, `exactly one payment for the ₹500 difference is recorded (${diff.map((p) => p.amount_inr).join(",") || "none"})`);

    check(errs.length === 0, `no page error (${errs.slice(0, 2).join(" | ") || "none"})`);
  } catch (e) {
    check(false, `run died: ${e.message}`);
  } finally {
    await browser.close();
    for (const id of made.businesses.reverse()) {
      await call("DELETE", `/rest/v1/businesses?id=eq.${id}`, H_SERVICE, undefined, "clean business").catch((e) => console.log(`LEFT business ${id}: ${e.message}`));
    }
    for (const id of made.users) {
      await call("DELETE", `${SUPABASE}/auth/v1/admin/users/${id}`, H_SERVICE, undefined, "clean user").catch((e) => console.log(`LEFT user ${id}: ${e.message}`));
    }
    console.log(`\n${pass} passed, ${fail} failed`);
    process.exit(fail ? 1 : 0);
  }
})();
