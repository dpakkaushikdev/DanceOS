import type { SupabaseClient } from "@supabase/supabase-js";
import { dosClassLabel } from "@/lib/constants/styles";
import { enquiryTypeOf } from "@/types/enquiry";
import type { PayoutStatus } from "@/types/payout";
import { findRentForEarnings } from "./rent";

/** Invoices (prototype S_invoices 16691-16720): a row per payment — who paid,
 *  for what, how much, its state. A person's ledger is the payments THEY made
 *  (`user_id = auth.uid()` out loud); a business's is the payments it took.
 *  Both read Step 9's `payments` under the RLS it set: the payer their own, the
 *  business's members their studio's. Nothing is invented — a captured payment is
 *  PAID, a refunded one says so.
 *
 *  THREE KINDS OF ROW since 17 Sep 2026: a class seat, an event ticket or
 *  entry (an order names a class session OR an event now), and — on a
 *  person's own ledger — the subscription payments they made: the Artist
 *  plan, or a studio's ₹1,200 a month. A studio's ledger lists only what it
 *  TOOK; what it PAID DanceOS is the owner's own invoice, not the studio's
 *  income.
 *
 *  ⚠⚠ THE EVENT ROW STAYS THOUGH EVENTS ARE GONE (29 Sep 2026, Rule 9: money).
 *  A ledger is a record of what HAPPENED, and four paid event orders are on
 *  production: somebody's money moved, and a receipt that stops describing what
 *  it was for is a worse receipt. So the title is still read and the row still
 *  reads "Ticket · {name}" — what it lost is its DOOR, because `/e/{slug}` does
 *  not exist any more and a receipt that opens a 404 is the one thing worse.
 *  ⚠ This is also why the migration should NOT drop the four event tables: the
 *  FK cascade would take those four orders and their payments with them, and
 *  this embed would stop resolving. Soft-delete the rows, keep the tombstones. */

/** ⚠ `in_transit` and `on_hold` are a PAYOUT's or a rent payment's own states
 *  (29 Nov 2026): money recorded as sent and not yet landed, or held. Neither
 *  is refunded, so the Paid · Refunded filter reads them under neither. */
export type InvoiceStatus = "paid" | "refunded" | "in_transit" | "on_hold";
/** `membership` (a pass bought), `rent` (paid to or received from another
 *  business), `payout` (a payment record of what a business paid YOU) — all
 *  29 Nov 2026, "invoices both ways" */
export type InvoiceKind = "class" | "event" | "subscription" | "enquiry" | "membership" | "rent" | "payout";

export interface InvoiceRow {
  id: string;
  /** INV-{yyyy}-{last 4 of the id} — a printable number derived from the row, so
   *  it is stable. A payout reads PAY-, a rent payment RENT- and a hand-recorded
   *  enquiry taking ENQ-, so the four ledgers' numbers never collide. */
  number: string;
  who: string;
  what: string;
  amountInr: number;
  method: string | null;
  status: InvoiceStatus;
  /** ⚠ which way the money went, from the ledger's own side (29 Nov 2026): IN is
   *  money this person or business received, OUT is money they paid. A person's
   *  seats and plans are OUT; a payment record is IN; a business's seats are IN
   *  and rent it paid is OUT. */
  direction: "in" | "out";
  /** what a payout or a rent payment covered, in words — "3 sessions" — or null */
  covers?: string | null;
  /** ⚠ what has actually come back (processed refunds), 3 Oct 2026. Above 0 and
   *  below `amountInr` is a PART refund: the receipt stays PAID and says how much
   *  went back — an enquiry ending can refund ₹300 of a ₹500 advance. */
  refundedInr: number;
  paidAt: string;
  kind: InvoiceKind;
  /** where the row opens — the class page, or the plan; an EVENT row has none */
  href: string | null;
  /** a first-month refund Cashfree has accepted and not yet paid out (10 Oct
   *  2026) — the receipt stays PAID until Cashfree says the money moved */
  refundProcessing?: boolean;
  /** WHO THE MONEY WAS WITH (money re-cut part 4, 6 Dec 2026) — the person or the
   *  business on the other side, by id, so "You & {name}" can filter the list to
   *  one counterparty. Null for DanceOS (a subscription). */
  party?: LedgerParty | null;
}

/** the other side of an entry: a person (a profile id) or a business (its id) */
export type LedgerParty = { kind: "person" | "business"; id: string };

interface OrderPaymentRow {
  id: string;
  user_id: string;
  amount_inr: number;
  method: string | null;
  status: "captured" | "failed" | "refunded";
  created_at: string;
  refunds?: Array<{ amount_inr: number; status: string; deleted_at: string | null }> | null;
  profiles: { full_name: string } | null;
  orders: {
    business_id?: string | null;
    classes: { style: string; level: string; share_slug: string } | null;
    events: { title: string; share_slug: string } | null;
    businesses: { name: string } | null;
    /** a pass bought (29 Nov 2026 — it used to read "Booking") */
    memberships?: { name: string } | null;
    /** an enquiry paid online (3 Oct 2026) */
    enquiry_part?: "advance" | "balance" | "full" | "addition" | null;
    enquiry_quote_id?: string | null;
    enquiry_quotes?: { enquiry_id: string; enquiries: { type_key: string } | null } | null;
  } | null;
}

interface SubscriptionPaymentRow {
  id: string;
  amount_inr: number;
  method: string | null;
  status: "captured" | "failed" | "refunded";
  created_at: string;
  kind: "subscription_auth" | "subscription_charge";
  subscriptions: { kind: "artist" | "studio"; businesses: { name: string } | null } | null;
  subscription_refunds?: Array<{ status: string; deleted_at: string | null }> | null;
}

const ORDER_SELECT =
  "id, user_id, amount_inr, method, status, created_at, refunds (amount_inr, status, deleted_at), profiles (full_name), orders!inner (business_id, enquiry_part, enquiry_quote_id, classes (style, level, share_slug), events (title, share_slug), businesses (name), memberships (name), enquiry_quotes (enquiry_id, enquiries (type_key)))";
const SUBSCRIPTION_SELECT =
  "id, amount_inr, method, status, created_at, kind, subscriptions (kind, businesses (name)), subscription_refunds (status, deleted_at)";

/** ⚠ THE LABEL FOLLOWS THE MONEY (3 Oct 2026). What came back is summed off the
 *  processed refund ROWS, and the receipt reads REFUNDED only once they cover the
 *  payment. The stored word is deliberately NOT read: it was wrong two ways — a
 *  part refund on the rail stamped the whole payment refunded, and a refund handed
 *  back at the desk never stamped the payment at all. Every refund row names its
 *  payment (NOT NULL), and the payer and the business both read their own by RLS. */
const refundStateOf = (r: OrderPaymentRow): { status: InvoiceStatus; refundedInr: number } => {
  const back = (r.refunds ?? []).filter((x) => x.status === "processed" && !x.deleted_at).reduce((s, x) => s + x.amount_inr, 0);
  return { status: r.amount_inr > 0 && back >= r.amount_inr ? "refunded" : "paid", refundedInr: Math.min(back, r.amount_inr) };
};

const numberOf = (id: string, iso: string) => `INV-${new Date(iso).getFullYear()}-${id.replace(/-/g, "").slice(-4).toUpperCase()}`;

const toOrderRow = (r: OrderPaymentRow, side: "mine" | "business"): InvoiceRow => {
  const cls = r.orders?.classes ?? null;
  const ev = r.orders?.events ?? null;
  const enq = r.orders?.enquiry_quotes ?? null;
  const bid = r.orders?.business_id ?? null;
  const party: LedgerParty | null = side === "mine" ? (bid ? { kind: "business", id: bid } : null) : { kind: "person", id: r.user_id };
  if (enq) {
    const part = r.orders?.enquiry_part;
    return {
      id: r.id,
      number: numberOf(r.id, r.created_at),
      who: side === "mine" ? (r.orders?.businesses?.name ?? "A business") : (r.profiles?.full_name ?? "Someone"),
      what: `${enquiryTypeOf(enq.enquiries?.type_key ?? "")?.label ?? "Enquiry"} · ${part === "advance" ? "advance" : part === "balance" ? "balance" : part === "addition" ? "addition" : "paid in full"}`,
      amountInr: r.amount_inr,
      method: r.method,
      ...refundStateOf(r),
      direction: side === "mine" ? "out" : "in",
      paidAt: r.created_at,
      kind: "enquiry",
      href: `/inbox/enquiries/${enq.enquiry_id}`,
      party,
    };
  }
  const pass = r.orders?.memberships ?? null;
  return {
    id: r.id,
    number: numberOf(r.id, r.created_at),
    who: side === "mine" ? (r.orders?.businesses?.name ?? "A business") : (r.profiles?.full_name ?? "Someone"),
    /* a class row reads "{style} · {level}" — the label, once; it used to print the
       style AND a typed title, which since the form lost its name field would have
       read "Bollywood · Bollywood · All levels" */
    what: cls ? dosClassLabel(cls.style, cls.level) : ev ? `Ticket · ${ev.title}` : pass ? `Membership · ${pass.name}` : "Booking",
    amountInr: r.amount_inr,
    method: r.method,
    ...refundStateOf(r),
    direction: side === "mine" ? "out" : "in",
    paidAt: r.created_at,
    kind: ev ? "event" : pass && !cls ? "membership" : "class",
    /* ⚠ an event row has no door since 29 Sep 2026 — see the note at the top;
       a pass opens the holder's own Memberships desk */
    href: cls ? `/c/${cls.share_slug}` : pass && side === "mine" ? "/memberships" : null,
    party,
  };
};

const toSubscriptionRow = (r: SubscriptionPaymentRow): InvoiceRow => {
  const artist = r.subscriptions?.kind === "artist";
  const period = r.kind === "subscription_auth" ? "first period" : "renewal";
  return {
    id: r.id,
    number: numberOf(r.id, r.created_at),
    who: "DanceOS",
    what: artist ? `Artist plan · ${period}` : `Studio subscription · ${r.subscriptions?.businesses?.name ?? "a studio"} · ${period}`,
    amountInr: r.amount_inr,
    method: r.method,
    status: r.status === "refunded" ? "refunded" : "paid",
    refundedInr: r.status === "refunded" ? r.amount_inr : 0,
    direction: "out",
    paidAt: r.created_at,
    kind: "subscription",
    href: artist ? "/subscription" : "/business",
    refundProcessing:
      r.status === "captured" && (r.subscription_refunds ?? []).some((x) => x.status === "pending" && !x.deleted_at),
  };
};

/* by the instant, not the string — a payout's date-only `paid_on` is stamped as
   IST midnight below, and an ISO with an offset does not sort as text */
const newestFirst = (a: InvoiceRow, b: InvoiceRow) => Date.parse(b.paidAt) - Date.parse(a.paidAt);

/** the payments I made — my invoices: seats, tickets, and my subscriptions */
export async function findMyInvoices(supabase: SupabaseClient): Promise<InvoiceRow[]> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];
  const [orders, subs] = await Promise.all([
    supabase
      .from("payments")
      .select(ORDER_SELECT)
      .eq("user_id", user.id)
      .eq("kind", "order")
      .in("status", ["captured", "refunded"])
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("payments")
      .select(SUBSCRIPTION_SELECT)
      .eq("user_id", user.id)
      .in("kind", ["subscription_auth", "subscription_charge"])
      .in("status", ["captured", "refunded"])
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(200),
  ]);
  if (orders.error) {
    throw new Error(`invoices.mine failed: ${orders.error.message}`);
  }
  if (subs.error) {
    throw new Error(`invoices.mine(subscriptions) failed: ${subs.error.message}`);
  }
  return [
    ...((orders.data ?? []) as unknown as OrderPaymentRow[]).map((r) => toOrderRow(r, "mine")),
    ...((subs.data ?? []) as unknown as SubscriptionPaymentRow[]).map(toSubscriptionRow),
  ].sort(newestFirst);
}

/** the payments a business took — its ledger (members, by RLS). Seats, and the
 *  historical tickets an organization's hosting row took (29 Sep 2026); never
 *  its own subscription, which is money it paid, not money it took. */
export async function findBusinessInvoices(supabase: SupabaseClient, businessId: string): Promise<InvoiceRow[]> {
  return (await readBusinessOrders(supabase, businessId)).map((r) => toOrderRow(r, "business"));
}

async function readBusinessOrders(supabase: SupabaseClient, businessId: string): Promise<OrderPaymentRow[]> {
  const { data, error } = await supabase
    .from("payments")
    .select(ORDER_SELECT)
    .eq("business_id", businessId)
    .eq("kind", "order")
    .in("status", ["captured", "refunded"])
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) {
    throw new Error(`invoices.business failed: ${error.message}`);
  }
  return (data ?? []) as unknown as OrderPaymentRow[];
}

/* ─────────────────────────────────────────────────────────────────────────────
   INVOICES BOTH WAYS (29 Nov 2026). The ledger above is the PAYMENTS rail —
   what moved through Cashfree. Three more kinds of money are RECORDED rather
   than paid online, and each was invisible on every invoice screen:
     · a PAYMENT RECORD — what a business paid a person (`payouts`, Step 13);
       the person's own ledger, never called a payslip, because DanceOS runs no
       payroll and the row is the business's word that it paid;
     · RENT — what an artist page paid a venue studio (`rent_payments`), on BOTH
       businesses' ledgers: OUT on the payer's, IN on the venue's;
     · an ENQUIRY TAKING recorded by hand — an advance or a balance the business
       marked received (`record_enquiry_payment`). ⚠ An ONLINE enquiry payment
       ALSO stamps the quote's paid-at, and it is already a row above through its
       order — so a hand taking is added only where no online order paid that
       quote's same part, or the money would be on the ledger twice.
   Every read says whose rows it wants (RLS is a ceiling, not a scope). */

const DAY_ONLY = /^\d{4}-\d{2}-\d{2}$/;
/** a date-only `paid_on` as IST midnight, so it sorts and reads as that day */
const atOfDay = (d: string) => (DAY_ONLY.test(d) ? `${d}T00:00:00+05:30` : d);
const prefixedNumber = (prefix: string, id: string, iso: string) =>
  `${prefix}-${new Date(iso).getFullYear()}-${id.replace(/-/g, "").slice(-4).toUpperCase()}`;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const single = <T,>(x: T | T[] | null | undefined): T | null => (Array.isArray(x) ? (x[0] ?? null) : (x ?? null));

/** a payout's or a rent payment's state as a ledger state; `failed` is not shown */
const recordedStatus = (s: PayoutStatus): InvoiceStatus | null =>
  s === "done" ? "paid" : s === "in_transit" ? "in_transit" : s === "on_hold" ? "on_hold" : null;

interface PayoutRecordRow {
  id: string;
  amount_inr: number;
  status: PayoutStatus;
  method: string | null;
  paid_on: string;
  business_id: string;
  businesses: unknown;
  payout_lines: Array<{ id: string; deleted_at: string | null }> | null;
  payout_enquiry_lines: Array<{ id: string; deleted_at: string | null }> | null;
}

/** what businesses paid ME — a "Payment record" per payout, IN */
export async function findMyPaymentRecords(supabase: SupabaseClient, userId: string): Promise<InvoiceRow[]> {
  const { data, error } = await supabase
    .from("payouts")
    .select("id, amount_inr, status, method, paid_on, business_id, businesses (name), payout_lines (id, deleted_at), payout_enquiry_lines (id, deleted_at)")
    .eq("user_id", userId)
    .in("status", ["done", "in_transit", "on_hold"])
    .is("deleted_at", null)
    .order("paid_on", { ascending: false })
    .limit(500);
  if (error) {
    throw new Error(`invoices.paymentRecords failed: ${error.message}`);
  }
  const out: InvoiceRow[] = [];
  for (const r of (data ?? []) as unknown as PayoutRecordRow[]) {
    const status = recordedStatus(r.status);
    if (!status) continue;
    const sessions = (r.payout_lines ?? []).filter((l) => !l.deleted_at).length;
    const enquiries = (r.payout_enquiry_lines ?? []).filter((l) => !l.deleted_at).length;
    const covered = [sessions ? plural(sessions, "session", "sessions") : "", enquiries ? plural(enquiries, "enquiry", "enquiries") : ""].filter(Boolean).join(" · ");
    const at = atOfDay(r.paid_on);
    out.push({
      id: r.id,
      number: prefixedNumber("PAY", r.id, at),
      who: single(r.businesses as { name: string } | Array<{ name: string }> | null)?.name ?? "A business",
      what: "Payment record",
      amountInr: r.amount_inr,
      method: r.method,
      status,
      refundedInr: 0,
      direction: "in",
      covers: covered || "Not against sessions",
      paidAt: at,
      kind: "payout",
      href: null,
      party: { kind: "business", id: r.business_id },
    });
  }
  return out;
}

/** rent this business PAID (OUT) and RECEIVED (IN) */
export async function findBusinessRentRecords(supabase: SupabaseClient, businessId: string): Promise<InvoiceRow[]> {
  const { paid, received } = await findRentForEarnings(supabase, [businessId]);
  const out: InvoiceRow[] = [];
  for (const [list, direction] of [
    [paid, "out"],
    [received, "in"],
  ] as const) {
    for (const p of list) {
      /* the two reads are by payer and by venue — a payment to yourself would be
         on both; it is never one, but the side is checked rather than assumed */
      if (direction === "out" ? p.payerBusinessId !== businessId : p.venueBusinessId !== businessId) continue;
      const status = recordedStatus(p.status);
      if (!status) continue;
      const at = atOfDay(p.paidOn);
      out.push({
        id: `${p.id}:${direction}`,
        number: prefixedNumber("RENT", p.id, at),
        who: direction === "out" ? p.venueName : p.payerName,
        what: direction === "out" ? "Rent paid" : "Rent received",
        amountInr: p.amountInr,
        method: p.method,
        status,
        refundedInr: 0,
        direction,
        /* an old lump sum (before 19 Oct 2026) names no class */
        covers: p.sessions.length ? plural(p.sessions.length, "class", "classes") : "Lump sum",
        paidAt: at,
        kind: "rent",
        href: null,
        party: { kind: "business", id: direction === "out" ? p.venueBusinessId : p.payerBusinessId },
      });
    }
  }
  return out;
}

interface QuoteTakingRow {
  id: string;
  enquiry_id: string;
  kind: string | null;
  n: number;
  cost_inr: number;
  advance_inr: number;
  advance_paid_at: string | null;
  full_paid_at: string | null;
  balance_paid_inr: number | null;
  enquiries: unknown;
}

/** an enquiry's takings this business RECORDED BY HAND, IN — the ones an online
 *  order did not already pay (`paidOnline` is `${quote id}:${advance|rest|addition}`) */
async function findEnquiryHandTakings(supabase: SupabaseClient, businessId: string, paidOnline: ReadonlySet<string>): Promise<InvoiceRow[]> {
  const { data, error } = await supabase
    .from("enquiry_quotes")
    .select("id, enquiry_id, kind, n, cost_inr, advance_inr, advance_paid_at, full_paid_at, balance_paid_inr, enquiries (type_key, from_user_id, profiles (full_name))")
    .eq("business_id", businessId)
    .is("deleted_at", null)
    .limit(2000);
  if (error) {
    throw new Error(`invoices.enquiryTakings failed: ${error.message}`);
  }
  const out: InvoiceRow[] = [];
  for (const q of (data ?? []) as unknown as QuoteTakingRow[]) {
    const e = single(
      q.enquiries as { type_key: string; from_user_id: string | null; profiles: unknown } | Array<{ type_key: string; from_user_id: string | null; profiles: unknown }> | null
    );
    const label = enquiryTypeOf(e?.type_key ?? "")?.label ?? "Enquiry";
    const who = single(e?.profiles as { full_name: string | null } | Array<{ full_name: string | null }> | null)?.full_name ?? "Someone";
    const take = (part: "advance" | "rest" | "addition", at: string, amountInr: number, words: string) => {
      if (amountInr <= 0 || paidOnline.has(`${q.id}:${part}`)) return;
      out.push({
        id: `${q.id}:${part}`,
        number: prefixedNumber("ENQ", `${q.id}${part}`, at),
        who,
        what: `${label} · ${words} · recorded by hand`,
        amountInr,
        method: null,
        status: "paid",
        refundedInr: 0,
        direction: "in",
        paidAt: at,
        kind: "enquiry",
        href: `/inbox/enquiries/${q.enquiry_id}`,
        party: e?.from_user_id ? { kind: "person", id: e.from_user_id } : null,
      });
    };
    if (q.kind === "addition") {
      if (q.full_paid_at) take("addition", q.full_paid_at, q.cost_inr, `addition #${q.n}`);
      continue;
    }
    if (q.advance_paid_at) take("advance", q.advance_paid_at, q.advance_inr, "advance");
    if (q.full_paid_at) {
      const balance = q.balance_paid_inr ?? Math.max(0, q.cost_inr - q.advance_inr);
      take("rest", q.full_paid_at, balance, q.advance_inr > 0 ? "balance" : "paid in full");
    }
  }
  return out;
}

/** a PERSON's whole ledger: what they paid, and what businesses paid them */
export async function findMyLedger(supabase: SupabaseClient): Promise<InvoiceRow[]> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];
  const [paid, records] = await Promise.all([findMyInvoices(supabase), findMyPaymentRecords(supabase, user.id)]);
  return [...paid, ...records].sort(newestFirst);
}

/** a BUSINESS's whole ledger: what it took online, rent both ways, and the
 *  enquiry money it recorded by hand */
export async function findBusinessLedger(supabase: SupabaseClient, businessId: string): Promise<InvoiceRow[]> {
  const orders = await readBusinessOrders(supabase, businessId);
  const paidOnline = new Set<string>();
  for (const o of orders) {
    const qid = o.orders?.enquiry_quote_id;
    const part = o.orders?.enquiry_part;
    if (!qid || !part) continue;
    paidOnline.add(`${qid}:${part === "advance" ? "advance" : part === "addition" ? "addition" : "rest"}`);
  }
  const [rent, hand] = await Promise.all([findBusinessRentRecords(supabase, businessId), findEnquiryHandTakings(supabase, businessId, paidOnline)]);
  return [...orders.map((r) => toOrderRow(r, "business")), ...rent, ...hand].sort(newestFirst);
}

/** How the money moved, per method (S_payments' YOUR METHODS 16594): counted
 *  off the invoice rows, most used first. A refunded payment still PAID by that
 *  method, so it counts; the sum is what went through it. */
export interface MethodUse {
  method: string;
  count: number;
  totalInr: number;
  lastAt: string;
}

export function methodUsesOf(rows: InvoiceRow[]): MethodUse[] {
  const by = new Map<string, MethodUse>();
  for (const r of rows) {
    const method = r.method?.trim() || "Cashfree";
    const cur = by.get(method);
    if (cur) {
      cur.count += 1;
      cur.totalInr += r.amountInr;
      if (r.paidAt > cur.lastAt) cur.lastAt = r.paidAt;
    } else {
      by.set(method, { method, count: 1, totalInr: r.amountInr, lastAt: r.paidAt });
    }
  }
  return [...by.values()].sort((a, b) => b.count - a.count || b.totalInr - a.totalInr);
}
