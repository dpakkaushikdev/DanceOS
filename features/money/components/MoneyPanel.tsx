"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/ui/Toast";
import { ToolFacts, toolBtn } from "@/components/ui/ToolCard";
import { DisputeControl } from "@/features/payouts/components/DisputeControl";
import { ReceivedButton } from "@/features/payouts/components/ReceivedButton";
import { MarkFailed, VoidPayment, VoidRent } from "@/features/staff/components/MemberMoney";
import { PayeeRateEditor } from "@/features/staff/components/PayeeRateEditor";
import { rupees } from "@/lib/format/money";
import { MUTED, SUB } from "@/lib/design/tokens";
import type { LedgerEntry } from "@/repositories/ledger";
import type { DisputeKind, PaymentDispute } from "@/repositories/disputes";
import { PaySheet, type PayTo } from "./PaySheet";
import { LedgerRow } from "@/features/settings/components/LedgerRow";
import { ReceiptSheet } from "@/features/settings/components/ReceiptSheet";

/** THE MONEY COLUMN of the relationship page (`PartyPage`) — the ONE place money
 *  is between you and somebody (team re-cut T2, 6 Dec 2026):
 *   1. what is between you (In · Out · refunds still open) and what is still owed,
 *      in words, as the desks count it;
 *   2. the ONE Pay (`PaySheet` — team, guest or rent, whichever this side pays);
 *   3. the person's rate (the owner's, `PayeeRateEditor`);
 *   4. every entry (`LedgerRow` → the one `ReceiptSheet`) with its actions under
 *      it: Dispute; on a payment you recorded, "Didn't go through" (a payout still
 *      in transit or on hold) and Delete (recorded by mistake);
 *   5. `children` (rent their artist page paid you), then `foot` (the CSV).
 *  The statement's breakup and its period chips are figures — Stats has them. */

export interface MoneyPanelProps {
  entries: LedgerEntry[];
  totals: { inInr: number; outInr: number; refundsOpenInr: number };
  /** what is still owed, in words — "3 classes to settle" */
  owed: string[];
  emptyWords: string;
  /** who Pay pays — a person (team or guest) or rent; absent, no Pay */
  pay?: PayTo | null;
  /** the Dispute control under every payment and rent line, by entry id */
  disputes?: Record<string, { kind: DisputeKind; targetId: string; side: "paid" | "payer"; dispute: PaymentDispute | null }>;
  /** arrived from a card's Pay (`pay=1`) — open the sheet at once */
  openPayOnLoad?: boolean;
  /** the owner's rate for this person, per session */
  rate?: { businessId: string; userId: string; name: string; rateInr: number } | null;
  /** what a payment covered, session by session, by entry id — drawn as a fold
   *  under its row (the old payment records' list, with its line disputes) */
  covered?: Record<string, ReactNode>;
  /** the statement — earned for the team, paid to them, what the studio keeps —
   *  under the figures (6 Dec 2026: it is money, so it is Money's) */
  summary?: ReactNode;
  tint: string;
  children?: ReactNode;
  foot?: ReactNode;
}

const panel: CSSProperties = { background: "var(--card)", border: "1.5px solid var(--el)", borderRadius: 18, padding: "13px 14px", marginBottom: 12 };
const line: CSSProperties = { fontSize: 11.5, fontWeight: 800, color: SUB, marginTop: 8, lineHeight: 1.45 };

/** a payment you recorded: the payout's or the rent payment's own id */
function recordedId(e: LedgerEntry): { kind: "payout" | "rent"; id: string } | null {
  if (e.direction !== "out") return null;
  if (e.kind === "payout") return { kind: "payout", id: e.id.startsWith("payout:") ? e.id.slice(7) : e.id };
  if (e.kind === "rent") return { kind: "rent", id: e.id.split(":")[0] };
  return null;
}

/** INSIDE ONE PAYMENT'S RECEIPT: what it covered, then what can be done with it —
 *  Dispute (the whole payment; one kind of dispute), Received (paid to you, not
 *  landed yet — only the person paid can say it arrived), "Didn't go through" and
 *  Delete (a payment you recorded). Null when there is nothing to add. */
function receiptActions(
  r: LedgerEntry,
  d: { kind: DisputeKind; targetId: string; side: "paid" | "payer"; dispute: PaymentDispute | null } | undefined,
  covered: ReactNode | undefined
): ReactNode {
  const mine = recordedId(r);
  const inTransit = r.status === "in_transit" || r.status === "on_hold";
  const failable = mine?.kind === "payout" && inTransit;
  const receivable = r.kind === "payout" && r.direction === "in" && inTransit ? (r.id.startsWith("payout:") ? r.id.slice(7) : r.id) : null;
  if (!d && !mine && !receivable && !covered) return null;
  return (
    <>
      {covered ? (
        <div data-testid="party-entry-covered">
          <div style={{ fontSize: 10, fontWeight: 900, letterSpacing: 1, color: SUB, marginBottom: 4 }}>WHAT IT COVERED</div>
          {covered}
        </div>
      ) : null}
      <div data-testid="party-entry-actions" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
        {d ? (
          <span data-testid="youand-dispute" style={{ flex: "1 1 auto", minWidth: 0 }}>
            <DisputeControl kind={d.kind} targetId={d.targetId} label={`${r.what} · ${r.number}`} paidInr={r.amountInr} dispute={d.dispute} side={d.side} />
          </span>
        ) : null}
        {receivable ? <ReceivedButton payoutId={receivable} /> : null}
        {failable && mine ? <MarkFailed payoutId={mine.id} /> : null}
        {mine?.kind === "payout" ? <VoidPayment payoutId={mine.id} amountWords={rupees(r.amountInr)} /> : null}
        {mine?.kind === "rent" ? <VoidRent rentPaymentId={mine.id} amountWords={rupees(r.amountInr)} /> : null}
      </div>
    </>
  );
}

export function MoneyPanel({ entries, totals, owed, emptyWords, pay = null, disputes = {}, openPayOnLoad = false, rate = null, covered = {}, summary, tint, children, foot }: MoneyPanelProps) {
  const router = useRouter();
  const [open, setOpen] = useState<LedgerEntry | null>(null);
  /* a card's Pay lands here with pay=1 and the sheet is already up */
  const [paying, setPayingState] = useState(openPayOnLoad && pay !== null);
  const setPaying = (on: boolean) => {
    setPayingState(on);
    if (on) return;
    /* take pay=1 back off the address, so a reload does not re-open it — a plain
       replaceState, never a router hop (C178's rule) */
    setTimeout(() => {
      const u = new URL(window.location.href);
      if (!u.searchParams.has("pay")) return;
      u.searchParams.delete("pay");
      window.history.replaceState(window.history.state, "", `${u.pathname}${u.search}`);
    }, 0);
  };
  return (
    <div id="party-money" data-testid="party-money">
      <div style={panel}>
        <ToolFacts
          tint={tint}
          items={[
            { label: "Money in", value: rupees(totals.inInr), testId: "youand-in" },
            { label: "Money out", value: rupees(totals.outInr), testId: "youand-out" },
          ]}
        />
        {totals.refundsOpenInr > 0 ? (
          <div data-testid="youand-refunds-open" style={line}>
            {rupees(totals.refundsOpenInr)} in refunds still open
          </div>
        ) : null}
        {owed.map((w) => (
          <div key={w} data-testid="youand-owed" style={line}>
            {w}
          </div>
        ))}
        {pay ? (
          <button type="button" data-testid="youand-pay" onClick={() => setPaying(true)} style={{ ...toolBtn("primary", tint), width: "100%", minHeight: 44, marginTop: 10 }}>
            {pay.kind === "rent" ? "Pay rent" : "Pay"}
          </button>
        ) : null}
      </div>
      {summary}
      {rate ? <PayeeRateEditor businessId={rate.businessId} userId={rate.userId} name={rate.name} rateInr={rate.rateInr} tint={tint} /> : null}
      {/* ⚠ A CLEAN LIST (6 Dec 2026, "simpler person page"): each row is the amount,
          the date and the state — tap it for the receipt, which holds what it
          covered and everything that can be done with it */}
      {entries.map((r) => (
        <div key={r.id} data-testid="party-entry">
          <LedgerRow entry={r} onOpen={setOpen} />
        </div>
      ))}
      {entries.length === 0 ? (
        <div data-testid="youand-empty" style={{ ...panel, textAlign: "center", border: "1.5px dashed var(--el)", padding: "22px 16px" }}>
          <div style={{ fontSize: 13, fontWeight: 900, marginBottom: 5 }}>No money between you yet</div>
          <div style={{ fontSize: 11.5, color: MUTED, lineHeight: 1.5 }}>{emptyWords}</div>
        </div>
      ) : null}
      {children}
      {foot}
      {open ? (
        <ReceiptSheet entry={open} onClose={() => setOpen(null)}>
          {receiptActions(open, disputes[open.id], covered[open.id])}
        </ReceiptSheet>
      ) : null}
      {paying && pay ? (
        <PaySheet
          to={pay}
          tint={tint}
          onClose={() => setPaying(false)}
          onDone={(words) => {
            setPaying(false);
            toast(words);
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}
