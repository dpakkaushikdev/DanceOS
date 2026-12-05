// The money re-cut, part 1c (CLAUDE.md row 0d2): a READ-ONLY comparison of the
// one ledger list against today's screens, on production, as real users.
//
//   node --import ./scripts/ts-loader.mjs scripts/ledger-check.mjs [maxBusinesses] [maxPeople]
//
// For each business with money and its owner, and for each person who paid:
//   ledgerTotals(findBusinessMoneyLedger | findPersonLedger)
//   beside Earnings (the "year" period — five years, so all-time here) and
//   the Invoices ledger's own in/out sums.
// Writes nothing. Sessions are minted with the admin API's magic link and
// verified on a throwaway anon client that keeps no session on disk.
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { findBusinessMoneyLedger, findPersonLedger, ledgerTotals } from "@/repositories/ledger";
import { findBusinessEarnings, findPersonEarnings } from "@/repositories/earnings";
import { findBusinessLedger, findMyLedger } from "@/repositories/invoices";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z0-9_]+=/.test(l))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i), l.slice(i + 1).trim().replace(/^"|"$/g, "")];
    }),
);
const URL_ = env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SERVICE = env.SUPABASE_SERVICE_ROLE_KEY;
const opts = { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { "User-Agent": "danceos-proof" } } };
const admin = createClient(URL_, SERVICE, opts);

const MAX_B = Number(process.argv[2] ?? 8);
const MAX_P = Number(process.argv[3] ?? 6);
const NOW = new Date().toISOString();

async function signedInAs(userId) {
  const { data: u, error: ue } = await admin.auth.admin.getUserById(userId);
  if (ue || !u?.user?.email) throw new Error(`no email for ${userId}`);
  const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email: u.user.email });
  if (error) throw new Error(`generateLink: ${error.message}`);
  const sb = createClient(URL_, ANON, opts);
  const { error: ve } = await sb.auth.verifyOtp({ token_hash: data.properties.hashed_token, type: "magiclink" });
  if (ve) throw new Error(`verifyOtp: ${ve.message}`);
  return sb;
}

const sum = (xs, f) => xs.reduce((a, x) => a + f(x), 0);
function earningsSums(report) {
  return {
    revenue: sum(report.buckets, (b) => b.revenueInr),
    expenses: sum(report.buckets, (b) => b.expensesInr),
    complete: report.complete,
  };
}
function invoiceSums(rows) {
  const live = rows.filter((r) => r.status !== "refunded");
  return {
    in: sum(live.filter((r) => r.direction === "in"), (r) => r.amountInr),
    out: sum(live.filter((r) => r.direction === "out"), (r) => r.amountInr),
  };
}
const inr = (n) => `₹${Math.round(n).toLocaleString("en-IN")}`;
/* part 4 (6 Dec 2026): every entry but DanceOS's must name its counterparty,
   or "You & {name}" silently drops it */
function partyGaps(ledger) {
  const gaps = ledger.filter((e) => e.who !== "DanceOS" && !e.party?.id);
  return gaps.length ? `  ⚠ ${gaps.length} without a party (${[...new Set(gaps.map((g) => g.kind))].join(", ")})` : "";
}

// ---- who to check: businesses with any money in, and the people who paid ----
const { data: pays, error: pe } = await admin
  .from("payments")
  .select("business_id, orders!inner(user_id)")
  .eq("kind", "order")
  .in("status", ["captured", "refunded"])
  .limit(1000);
if (pe) throw new Error(pe.message);
const businessIds = [...new Set(pays.map((p) => p.business_id).filter(Boolean))].slice(0, MAX_B);
const payerIds = [...new Set(pays.map((p) => p.orders?.user_id).filter(Boolean))];

const { data: owners, error: oe } = await admin
  .from("business_members")
  .select("business_id, user_id, businesses!inner(name, deleted_at)")
  .in("business_id", businessIds)
  .eq("member_role", "owner")
  .is("deleted_at", null);
if (oe) throw new Error(oe.message);

let diffs = 0;
const sessions = new Map();
async function session(userId) {
  if (!sessions.has(userId)) sessions.set(userId, await signedInAs(userId));
  return sessions.get(userId);
}

console.log(`\nBUSINESSES (${businessIds.length}) — ledger vs Earnings (all-time) vs Invoices`);
for (const id of businessIds) {
  const o = owners.find((x) => x.business_id === id);
  if (!o) { console.log(`  ${id.slice(0, 8)}  no live owner — skipped`); continue; }
  if (o.businesses?.deleted_at) { console.log(`  ${o.businesses.name}  deleted — skipped`); continue; }
  try {
    const sb = await session(o.user_id);
    const [ledger, earn, inv] = await Promise.all([
      findBusinessMoneyLedger(sb, id),
      findBusinessEarnings(sb, [id], "year", NOW),
      findBusinessLedger(sb, id),
    ]);
    const t = ledgerTotals(ledger);
    const e = earningsSums(earn);
    const i = invoiceSums(inv);
    const flag = (t.inInr === i.in ? "" : "  ⚠ in≠invoices") + partyGaps(ledger);
    if (flag) diffs++;
    console.log(
      `  ${o.businesses.name.padEnd(20)} ledger in ${inr(t.inInr)} out ${inr(t.outInr)} open ${inr(t.refundsOpenInr)}` +
        ` | earnings rev ${inr(e.revenue)} exp ${inr(e.expenses)}${e.complete ? "" : " (capped)"}` +
        ` | invoices in ${inr(i.in)} out ${inr(i.out)} · ${ledger.length} entries${flag}`,
    );
  } catch (err) {
    console.log(`  ${o.businesses?.name ?? id}  ERROR ${err.message}`);
  }
}

console.log(`\nPEOPLE (${Math.min(MAX_P, payerIds.length)} of ${payerIds.length} payers)`);
for (const uid of payerIds.slice(0, MAX_P)) {
  try {
    const sb = await session(uid);
    const [ledger, earn, inv] = await Promise.all([
      findPersonLedger(sb),
      findPersonEarnings(sb, uid, "year", NOW),
      findMyLedger(sb),
    ]);
    const t = ledgerTotals(ledger);
    const e = earningsSums(earn);
    const i = invoiceSums(inv);
    const flag = (t.outInr >= i.out ? "" : "  ⚠ out<invoices") + partyGaps(ledger);
    if (flag) diffs++;
    console.log(
      `  ${uid.slice(0, 8)}  ledger in ${inr(t.inInr)} out ${inr(t.outInr)} open ${inr(t.refundsOpenInr)}` +
        ` | earnings rev ${inr(e.revenue)} | invoices in ${inr(i.in)} out ${inr(i.out)} · ${ledger.length} entries${flag}`,
    );
  } catch (err) {
    console.log(`  ${uid.slice(0, 8)}  ERROR ${err.message}`);
  }
}

for (const sb of sessions.values()) await sb.auth.signOut({ scope: "local" }).catch(() => {});
console.log(`\n${diffs === 0 ? "No unexplained differences." : `${diffs} row(s) to explain.`} Nothing was written.`);
