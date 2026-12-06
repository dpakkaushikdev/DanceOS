"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Portal } from "@/components/ui/Portal";
import { useCloseOnBack } from "@/lib/hooks/useCloseOnBack";
import { dateWords, methodWord, rupees, statusWord } from "@/lib/format/money";
import type { LedgerEntry } from "@/repositories/ledger";

/** ONE RECEIPT SHEET for every money entry (money re-cut part 2a, 5 Dec 2026 —
 *  CLAUDE.md row 0d2). A class seat, a pass, a subscription, a payment made to a
 *  person, rent, enquiry money and a refund all open this one sheet: number, who,
 *  what, the amount and which way it went, the method, the state, what it
 *  covered, what came back, the note, the date, and a door to the thing it was for.
 *  Portalled (a sheet inside an animated panel is clipped — 16 Sep 2026) and closed
 *  by system back (`useCloseOnBack`). */

const TONE: Record<string, string> = {
  paid: "#22C55E",
  processed: "#22C55E",
  refunded: "#F59E0B",
  in_transit: "#0EA5E9",
  pending: "#0EA5E9",
  requested: "#F59E0B",
  on_hold: "#A855F7",
  failed: "#EF4444",
  declined: "#EF4444",
};

/* ⚠ `children` (6 Dec 2026, "simpler person page"): what a payment covered and
   what can be done with it (Dispute, Received, Didn't go through, Delete) sit HERE,
   inside the one receipt, not under the row — the list stays a list. */
export function ReceiptSheet({ entry, onClose, children }: { entry: LedgerEntry; onClose: () => void; children?: ReactNode }) {
  useCloseOnBack(onClose, true);
  const e = entry;
  const tone = TONE[e.status] ?? "var(--muted)";
  const rows: Array<[string, string, string?]> = [
    ["Number", e.number],
    ["Date", dateWords(e.at)],
    [e.direction === "in" ? "From" : "To", e.who],
    ["For", e.what],
  ];
  if (e.method) rows.push(["Method", methodWord(e.method)]);
  if (e.covers) rows.push(["Covers", e.covers, "receipt-covers"]);
  if (e.refundedInr > 0) rows.push(["Refunded", rupees(e.refundedInr), "receipt-refunded"]);
  if (e.refundProcessing) rows.push(["Refund", "Processing with Cashfree", "receipt-refund-processing"]);
  if (e.note) rows.push(["Note", e.note]);
  return (
    <Portal>
      {/* ⚠ 580/581, not 960 (6 Dec 2026): the receipt now holds Dispute and Delete,
          whose own sheets (600) and question (950) must open ABOVE it; still over
          the page's bars (310) */}
      <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.6)", zIndex: 580 }} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Receipt ${e.number}`}
        data-testid="receipt-sheet"
        style={{
          position: "fixed",
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 581,
          maxWidth: 520,
          margin: "0 auto",
          maxHeight: "88dvh",
          overflowY: "auto",
          background: "var(--solid)",
          color: "var(--text)",
          borderRadius: "24px 24px 0 0",
          border: "1.5px solid var(--el)",
          borderBottom: "none",
          padding: "10px 18px calc(18px + env(safe-area-inset-bottom))",
          animation: "dosSheetUp .22s ease-out",
        }}
      >
        <div style={{ width: 40, height: 4, borderRadius: 4, background: "var(--el)", margin: "0 auto 14px" }} />
        <div style={{ fontSize: 9.5, fontWeight: 900, letterSpacing: ".08em", color: "var(--muted)", textTransform: "uppercase" }}>
          {e.direction === "in" ? "Money in" : "Money out"}
        </div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginTop: 4, flexWrap: "wrap" }}>
          <div data-testid="receipt-amount" style={{ fontSize: 30, fontWeight: 900, minWidth: 0 }}>{rupees(e.amountInr)}</div>
          <div data-testid="receipt-status" style={{ fontSize: 11, fontWeight: 900, color: tone, textTransform: "uppercase" }}>
            {statusWord(e.status)}
          </div>
        </div>
        <div style={{ marginTop: 14, borderTop: "1.5px solid var(--el)" }}>
          {rows.map(([label, value, id]) => (
            <div key={label} data-testid={id} style={{ display: "flex", gap: 12, padding: "10px 0", borderBottom: "1.5px solid var(--el)" }}>
              <div style={{ width: 82, flexShrink: 0, fontSize: 11, fontWeight: 900, color: "var(--muted)", textTransform: "uppercase", letterSpacing: ".04em" }}>{label}</div>
              <div style={{ flex: 1, minWidth: 0, fontSize: 13, fontWeight: 700, overflowWrap: "anywhere" }}>{value}</div>
            </div>
          ))}
        </div>
        {children ? (
          <div data-testid="receipt-actions" style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 10 }}>
            {children}
          </div>
        ) : null}
        <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
          {e.href ? (
            <Link
              href={e.href}
              style={{ flex: 1, minHeight: 44, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 12, background: "var(--text)", color: "var(--solid)", fontWeight: 900, fontSize: 13, textDecoration: "none" }}
            >
              Open
            </Link>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            style={{ flex: 1, minHeight: 44, borderRadius: 12, border: "1.5px solid var(--el)", background: "var(--card)", color: "var(--text)", fontWeight: 900, fontSize: 13 }}
          >
            Done
          </button>
        </div>
      </div>
    </Portal>
  );
}
