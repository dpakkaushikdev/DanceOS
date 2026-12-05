import type { SupabaseClient } from "@supabase/supabase-js";
import type { RefundStatus } from "@/types/refund";
import { findBusinessLedger, findMyLedger, type InvoiceRow, type LedgerParty } from "./invoices";

export type { LedgerParty };
import { findMyRefunds, findRefundsByBusiness, type RefundLedgerRow } from "./refunds";

/** THE ONE MONEY LIST (4 Dec 2026, the money re-cut, part 1a — CLAUDE.md row 0d2).
 *
 *  Every rupee that moves is one ENTRY of one shape: when · who · what · how
 *  much · which way · what it was for · its state · a receipt number. Activity,
 *  To do, "You & {name}" and Earnings are all meant to become views of this list.
 *
 *  Part 1a is READ-ONLY and changes no screen: it folds the two ledgers that
 *  already exist — the invoice rows (`invoices.ts`) and the refunds
 *  (`refunds.ts`) — into one list, newest first. Nothing is read twice and no
 *  query is new: both halves are the same RLS-bounded reads the Invoices and
 *  Refunds screens already make, so this cannot see anything they cannot.
 *
 *  Part 1b adds the business's money OUT the invoice ledger leaves off: the
 *  payouts it made to its people, and its own subscription payments to DanceOS
 *  (`payments.business_id` is NULL for those — they are reached through
 *  `subscriptions!inner(business_id)`). Both are RLS-bounded reads the
 *  Earnings desk already makes. */

export type LedgerKind = InvoiceRow["kind"] | "refund";

/** A refund keeps its own life (requested → pending → processed / failed /
 *  declined); every other entry keeps the invoice's state. */
export type LedgerStatus = InvoiceRow["status"] | RefundStatus;

export interface LedgerEntry {
  id: string;
  /** printable and stable — INV-/PAY-/RENT-/ENQ- from the invoice ledger, RFD- for a refund */
  number: string;
  who: string;
  what: string;
  amountInr: number;
  method: string | null;
  status: LedgerStatus;
  direction: "in" | "out";
  covers: string | null;
  refundedInr: number;
  /** when the money moved — a refund's is when it was decided, else when it was asked */
  at: string;
  kind: LedgerKind;
  href: string | null;
  refundProcessing: boolean;
  /** a refund's reason, or the studio's note on its decision */
  note: string | null;
  /** who the money was with, by id (part 4) — null for DanceOS */
  party: LedgerParty | null;
}

function fromInvoice(r: InvoiceRow): LedgerEntry {
  return {
    id: r.id,
    number: r.number,
    who: r.who,
    what: r.what,
    amountInr: r.amountInr,
    method: r.method,
    status: r.status,
    direction: r.direction,
    covers: r.covers ?? null,
    refundedInr: r.refundedInr,
    at: r.paidAt,
    kind: r.kind,
    href: r.href,
    refundProcessing: r.refundProcessing ?? false,
    note: null,
    party: r.party ?? null,
  };
}

function refundNumber(id: string, iso: string): string {
  const year = new Date(iso).getUTCFullYear();
  return `RFD-${Number.isFinite(year) ? year : "0000"}-${id.replace(/-/g, "").slice(-4).toUpperCase()}`;
}

/** a refund seen from one side: the payer receives it (IN), the business sends it (OUT) */
function fromRefund(r: RefundLedgerRow, side: "payer" | "business"): LedgerEntry {
  const at = r.decidedAt ?? r.createdAt;
  return {
    id: `refund:${r.id}`,
    number: refundNumber(r.id, r.createdAt),
    who: side === "payer" ? r.businessName || "A studio" : r.learnerName,
    what: `Refund · ${r.classTitle}`,
    amountInr: r.amountInr,
    method: r.settledOffline ? "desk" : r.provider,
    status: r.status,
    direction: side === "payer" ? "in" : "out",
    covers: null,
    refundedInr: 0,
    at,
    kind: "refund",
    href: r.classShareSlug ? `/c/${r.classShareSlug}` : null,
    refundProcessing: r.status === "pending" && r.hasRailReference,
    note: r.decisionNote ?? r.reason,
    party: side === "payer" ? (r.businessId ? { kind: "business", id: r.businessId } : null) : { kind: "person", id: r.userId },
  };
}

function newestFirst(a: LedgerEntry, b: LedgerEntry): number {
  return (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0);
}

/** a person's whole money list: what they paid, what they were paid, and every refund coming back to them */
export async function findPersonLedger(supabase: SupabaseClient): Promise<LedgerEntry[]> {
  const [rows, refunds] = await Promise.all([findMyLedger(supabase), findMyRefunds(supabase)]);
  return [...rows.map(fromInvoice), ...refunds.map((r) => fromRefund(r, "payer"))].sort(newestFirst);
}

function shortNumber(prefix: string, id: string, iso: string): string {
  const year = new Date(iso).getUTCFullYear();
  return `${prefix}-${Number.isFinite(year) ? year : "0000"}-${id.replace(/-/g, "").slice(-4).toUpperCase()}`;
}

/** a date-only `paid_on` read as the start of that day in IST */
function atOfDay(d: string): string {
  return d.length === 10 ? `${d}T00:00:00+05:30` : d;
}

const PAID_STATUS: Record<string, InvoiceRow["status"]> = { done: "paid", in_transit: "in_transit", on_hold: "on_hold" };

type PayoutMadeRow = {
  id: string;
  user_id: string;
  amount_inr: number;
  status: string;
  method: string | null;
  paid_on: string;
  profiles: { full_name: string | null } | null;
  payout_lines: Array<{ deleted_at: string | null }> | null;
  payout_enquiry_lines: Array<{ deleted_at: string | null }> | null;
};

/** part 1b: what a business PAID its people — OUT, one entry per payout */
async function findPayoutsMade(supabase: SupabaseClient, businessId: string): Promise<LedgerEntry[]> {
  const { data, error } = await supabase
    .from("payouts")
    .select(
      "id, user_id, amount_inr, status, method, paid_on, profiles (full_name), payout_lines (deleted_at), payout_enquiry_lines (deleted_at)",
    )
    .eq("business_id", businessId)
    .in("status", ["done", "in_transit", "on_hold"])
    .is("deleted_at", null)
    .order("paid_on", { ascending: false })
    .limit(4000);
  if (error) throw new Error(`ledger.findPayoutsMade failed: ${error.message}`);
  return ((data ?? []) as unknown as PayoutMadeRow[]).map((p) => {
    const sessions = (p.payout_lines ?? []).filter((l) => !l.deleted_at).length;
    const enquiries = (p.payout_enquiry_lines ?? []).filter((l) => !l.deleted_at).length;
    const covers =
      sessions + enquiries === 0
        ? "Not against sessions"
        : [sessions ? `${sessions} session${sessions === 1 ? "" : "s"}` : "", enquiries ? `${enquiries} enquir${enquiries === 1 ? "y" : "ies"}` : ""]
            .filter(Boolean)
            .join(" · ");
    const at = atOfDay(p.paid_on);
    return {
      id: `payout:${p.id}`,
      number: shortNumber("PAY", p.id, at),
      who: p.profiles?.full_name || "Somebody",
      what: "Payment made",
      amountInr: p.amount_inr,
      method: p.method,
      status: PAID_STATUS[p.status] ?? "paid",
      direction: "out",
      covers,
      refundedInr: 0,
      at,
      kind: "payout" as LedgerKind,
      href: null,
      refundProcessing: false,
      note: null,
      party: { kind: "person", id: p.user_id } as LedgerParty,
    };
  });
}

type SubscriptionPaidRow = {
  id: string;
  amount_inr: number;
  method: string | null;
  status: "captured" | "refunded" | "failed";
  created_at: string;
  kind: "subscription_auth" | "subscription_charge";
  subscriptions: { kind: string; business_id: string | null; businesses: { name: string } | null } | null;
  subscription_refunds: Array<{ status: string; deleted_at: string | null }> | null;
};

/** part 1b: what a business paid DanceOS for its own subscription — OUT.
 *  `payments.business_id` is NULL for these, so they are reached through the subscription. */
async function findSubscriptionPaymentsMade(supabase: SupabaseClient, businessId: string): Promise<LedgerEntry[]> {
  const { data, error } = await supabase
    .from("payments")
    .select(
      "id, amount_inr, method, status, created_at, kind, subscriptions!inner (kind, business_id, businesses (name)), subscription_refunds (status, deleted_at)",
    )
    .eq("subscriptions.business_id", businessId)
    .in("kind", ["subscription_auth", "subscription_charge"])
    .in("status", ["captured", "refunded"])
    .order("created_at", { ascending: false })
    .limit(4000);
  if (error) throw new Error(`ledger.findSubscriptionPaymentsMade failed: ${error.message}`);
  return ((data ?? []) as unknown as SubscriptionPaidRow[]).map((p) => {
    const name = p.subscriptions?.businesses?.name;
    const period = p.kind === "subscription_auth" ? "first period" : "renewal";
    const label = p.subscriptions?.kind === "org" ? "Organization subscription" : "Studio subscription";
    return {
      id: `subscription:${p.id}`,
      number: shortNumber("INV", p.id, p.created_at),
      who: "DanceOS",
      what: `${label}${name ? ` · ${name}` : ""} · ${period}`,
      amountInr: p.amount_inr,
      method: p.method,
      status: p.status === "refunded" ? "refunded" : "paid",
      direction: "out",
      covers: null,
      refundedInr: p.status === "refunded" ? p.amount_inr : 0,
      at: p.created_at,
      kind: "subscription" as LedgerKind,
      href: `/business/${businessId}/subscription`,
      refundProcessing:
        p.status === "captured" && (p.subscription_refunds ?? []).some((r) => !r.deleted_at && r.status === "pending"),
      note: null,
      party: null,
    };
  });
}

/** a business's whole money list: what it took, the rent both ways, hand-recorded enquiry money,
 *  every refund it owes or sent, what it paid its people, and what it paid DanceOS */
export async function findBusinessMoneyLedger(supabase: SupabaseClient, businessId: string): Promise<LedgerEntry[]> {
  const [rows, refunds, payouts, subscriptions] = await Promise.all([
    findBusinessLedger(supabase, businessId),
    findRefundsByBusiness(supabase, businessId),
    findPayoutsMade(supabase, businessId),
    findSubscriptionPaymentsMade(supabase, businessId),
  ]);
  return [
    ...rows.map(fromInvoice),
    ...refunds.map((r) => fromRefund(r, "business")),
    ...payouts,
    ...subscriptions,
  ].sort(newestFirst);
}

/** "YOU & {name}" (part 4): the list narrowed to one counterparty */
export function entriesWith(entries: LedgerEntry[], party: LedgerParty): LedgerEntry[] {
  return entries.filter((e) => e.party?.kind === party.kind && e.party.id === party.id);
}

/** totals off the list — what part 1c checks against today's screens */
export function ledgerTotals(entries: LedgerEntry[]): { inInr: number; outInr: number; refundsOpenInr: number } {
  let inInr = 0;
  let outInr = 0;
  let refundsOpenInr = 0;
  for (const e of entries) {
    if (e.kind === "refund") {
      if (e.status === "requested" || e.status === "pending") refundsOpenInr += e.amountInr;
      if (e.status !== "processed") continue;
    } else if (e.status === "refunded") {
      continue;
    }
    if (e.direction === "in") inInr += e.amountInr;
    else outInr += e.amountInr;
  }
  return { inInr, outInr, refundsOpenInr };
}
