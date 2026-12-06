"use client";

import { BTN_RESET_BLOCK } from "@/components/ui/buttonReset";
import { dateWords, methodWord, rupees, statusWord } from "@/lib/format/money";
import type { LedgerEntry } from "@/repositories/ledger";
import { bizCard } from "./settings-kit";

/** ONE LEDGER ROW (money re-cut part 4, 6 Dec 2026) — lifted out of
 *  `InvoicesScreen` unchanged so Invoices and "You & {name}" draw the same row:
 *  who · what · number · date on the left, the way the money went, the amount
 *  and its state on the right. Every row opens the one `ReceiptSheet`. */

export const LEDGER_TONE: Record<string, string> = {
  paid: "#22C55E",
  processed: "#22C55E",
  refunded: "#F59E0B",
  requested: "#F59E0B",
  in_transit: "#0EA5E9",
  pending: "#0EA5E9",
  on_hold: "#A855F7",
  failed: "#EF4444",
  declined: "#EF4444",
};
const toneOf = (s: string) => LEDGER_TONE[s] ?? "var(--muted)";
const partly = (r: LedgerEntry) => r.status === "paid" && r.refundedInr > 0;

export function LedgerRow({ entry: r, onOpen }: { entry: LedgerEntry; onOpen: (r: LedgerEntry) => void }) {
  return (
    <button
      type="button"
      data-testid="invoice-row"
      aria-label={`Open ${r.number}`}
      onClick={() => onOpen(r)}
      /* ⚠ THE TEAM DESK'S LOOK (money + routines re-cut M5, 6 Dec 2026): no coloured
         stripe, nothing under 10.5px — the way the money went is the SIGN on the
         amount (+ in, − out), and the state is one small word under it */
      style={{ ...BTN_RESET_BLOCK, ...bizCard, borderRadius: 18, marginBottom: 8, display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", color: "var(--text)", textAlign: "left" }}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13.5, fontWeight: 900, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.who}</div>
        <div style={{ fontSize: 11, color: "var(--sub)", marginTop: 2, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {r.what} · {dateWords(r.at)}
          {r.method ? ` · ${methodWord(r.method)}` : ""}
          {r.covers ? <span data-testid="invoice-covers">{` · ${r.covers}`}</span> : null}
        </div>
      </div>
      <div style={{ textAlign: "right", flexShrink: 0 }}>
        {/* the way the money went — IN to this ledger, or OUT of it — as the sign */}
        <div data-testid="invoice-direction" data-direction={r.direction} style={{ fontSize: 15, fontWeight: 900, fontVariantNumeric: "tabular-nums", color: r.direction === "in" ? "#22C55E" : "var(--text)" }}>
          <span aria-label={r.direction === "in" ? "Money in" : "Money out"}>{r.direction === "in" ? "+ " : "− "}</span>
          {rupees(r.amountInr)}
        </div>
        {/* ⚠ a PART refund stays a paid receipt and says what came back (3 Oct 2026) */}
        {partly(r) ? (
          <div data-testid="part-refunded" style={{ fontSize: 10.5, fontWeight: 900, color: LEDGER_TONE.refunded, marginTop: 2 }}>
            Part refunded · {rupees(r.refundedInr)}
          </div>
        ) : r.refundProcessing ? (
          /* ⚠ accepted by Cashfree, not yet paid out (10 Oct 2026) — still a paid receipt */
          <div data-testid="refund-processing" style={{ fontSize: 10.5, fontWeight: 900, color: "var(--sub)", marginTop: 2 }}>
            Refund processing
          </div>
        ) : (
          <div style={{ fontSize: 10.5, fontWeight: 900, color: toneOf(r.status), marginTop: 2 }}>{statusWord(r.status)}</div>
        )}
      </div>
    </button>
  );
}
