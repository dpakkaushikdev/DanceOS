import type { SupabaseClient } from "@supabase/supabase-js";
import type { RefundStatus } from "@/types/refund";
import { findBusinessLedger, findMyLedger, type InvoiceRow } from "./invoices";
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
 *  ⚠ Not yet in the list (part 1b): payouts a BUSINESS made (OUT), and a
 *  business's own subscription payments (`payments.business_id` is NULL for
 *  those — they are reached through `subscriptions!inner(business_id)`). */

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

/** a business's whole money list: what it took, the rent both ways, hand-recorded enquiry money, and every refund it owes or sent */
export async function findBusinessMoneyLedger(supabase: SupabaseClient, businessId: string): Promise<LedgerEntry[]> {
  const [rows, refunds] = await Promise.all([
    findBusinessLedger(supabase, businessId),
    findRefundsByBusiness(supabase, businessId),
  ]);
  return [...rows.map(fromInvoice), ...refunds.map((r) => fromRefund(r, "business"))].sort(newestFirst);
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
