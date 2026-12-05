"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { decideRefundAction, sendRefundToRailAction, settleRefundOfflineAction } from "@/features/payments/server-actions/refunds";
import type { RefundLedgerRow } from "@/repositories/refunds";
import { REFUND_WORD, type RefundStatus } from "@/types/refund";
import { bizCard, dayWords, rupees } from "@/features/settings/components/settings-kit";
import { toast } from "@/components/ui/Toast";

/** ONE REFUND ROW (money re-cut part 3, 5 Dec 2026). The refunds ledger's card
 *  and the class page's Refunds tab drew the same refund two ways with two
 *  different sets of buttons — the class tab had Reopen and no Cashfree send,
 *  the ledger had the send and no Reopen. This is both: Approve · Decline on a
 *  request, Send through Cashfree · Mark refunded at the desk on one not yet
 *  sent, the With-Cashfree line on one that is, Reopen on a decline. Who may
 *  press is still the database's (`can_settle_refunds_for_class`); `canSettle`
 *  only decides whether the buttons are drawn. */

const TONE: Record<RefundStatus, string> = { processed: "#22C55E", pending: "#F59E0B", requested: "#3B82F6", declined: "#F87171", failed: "#F87171" };
const WORD: Record<RefundStatus, string> = { ...REFUND_WORD, failed: "FAILED" };

const pill = (bg: string, colour: string, flex = 1) =>
  ({ flex, textAlign: "center", fontSize: 11, fontWeight: 800, padding: 9, borderRadius: 999, cursor: "pointer", background: bg, color: colour, border: "none", fontFamily: "inherit" }) as const;

export function RefundRow({ refund: r, canSettle, side = "business", showClass = true }: { refund: RefundLedgerRow; canSettle: boolean; side?: "mine" | "business"; showClass?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (op: () => Promise<{ message: string | null; error: string | null }>, said: string) =>
    start(async () => {
      const out = await op();
      if (out.error) return void toast.error(out.error);
      toast(out.message ?? said);
      router.refresh();
    });

  return (
    <div data-testid="refund-row" data-status={r.status} style={{ ...bizCard, borderLeft: `4px solid ${TONE[r.status]}`, padding: "12px 13px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 13, fontWeight: 900, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{side === "mine" ? r.businessName : r.learnerName}</div>
          {showClass ? (
            <div style={{ fontSize: 10.5, color: "var(--sub)", marginTop: 1, overflowWrap: "anywhere" }}>
              {r.classShareSlug ? (
                <Link href={`/c/${r.classShareSlug}`} style={{ color: "var(--sub)", textDecoration: "none" }}>
                  {r.classStyle} · {r.classTitle}
                </Link>
              ) : (
                `${r.classStyle} · ${r.classTitle}`
              )}
            </div>
          ) : null}
          <div style={{ fontSize: 10, color: "var(--muted)", marginTop: 1, overflowWrap: "anywhere" }}>
            {/* ⚠ "NOT YET WITH CASHFREE" IS A DIFFERENT FACT FROM "WITH CASHFREE" (30 Sep 2026) */}
            RF-{r.id.slice(0, 4).toUpperCase()} · {dayWords(r.createdAt)} · {r.settledOffline ? "paid back in person" : r.hasRailReference ? "sent online" : r.status === "pending" ? "not sent yet" : "waiting for a decision"}
          </div>
        </div>
        <div style={{ textAlign: "right", flexShrink: 0 }}>
          <div style={{ fontSize: 14.5, fontWeight: 900, color: TONE[r.status] }}>{rupees(r.amountInr)}</div>
          <div style={{ fontSize: 8.5, fontWeight: 900, letterSpacing: 0.4, color: TONE[r.status] }}>{WORD[r.status]}</div>
        </div>
      </div>
      {r.reason || r.decisionNote ? <div style={{ fontSize: 10.5, color: "var(--sub)", marginTop: 8, paddingTop: 8, borderTop: "1.5px solid var(--el)", overflowWrap: "anywhere" }}>{r.reason ?? r.decisionNote}</div> : null}
      {canSettle && r.status === "requested" ? (
        <div style={{ display: "flex", gap: 7, marginTop: 9 }}>
          <button type="button" disabled={pending} onClick={() => run(() => decideRefundAction({ refundId: r.id, decision: "approve" }), "Approved — processing")} style={pill("#22C55E22", "#22C55E")}>
            Approve
          </button>
          <button type="button" disabled={pending} onClick={() => run(() => decideRefundAction({ refundId: r.id, decision: "decline" }), "Declined")} style={pill("#F8717122", "#F87171")}>
            Decline
          </button>
        </div>
      ) : null}
      {canSettle && r.status === "pending" && !r.hasRailReference ? (
        <div style={{ display: "flex", gap: 7, marginTop: 9 }}>
          {/* ⚠ SEND IT THROUGH THE RAIL FIRST (30 Sep 2026) — only when the payment went through Cashfree */}
          {r.provider === "cashfree" && r.providerOrderId ? (
            <button type="button" disabled={pending} onClick={() => run(() => sendRefundToRailAction({ refundId: r.id }), "Sent")} style={pill("var(--text)", "var(--solid)", 1.3)}>
              Send through Cashfree
            </button>
          ) : null}
          <button type="button" disabled={pending} onClick={() => run(() => settleRefundOfflineAction({ refundId: r.id }), "Marked refunded")} style={pill("var(--el)", "var(--text)")}>
            Mark refunded at the desk
          </button>
        </div>
      ) : null}
      {r.status === "pending" && r.hasRailReference ? <div style={{ fontSize: 10.5, color: "var(--sub)", marginTop: 8 }}>With Cashfree — its refund event closes this one.</div> : null}
      {canSettle && r.status === "declined" ? (
        <div style={{ display: "flex", gap: 7, marginTop: 9 }}>
          <button type="button" disabled={pending} onClick={() => run(() => decideRefundAction({ refundId: r.id, decision: "reopen" }), "Reopened")} style={pill("var(--el)", "var(--text)")}>
            Reopen
          </button>
        </div>
      ) : null}
      {showClass && r.status === "processed" && r.classShareSlug ? (
        <Link href={`/c/${r.classShareSlug}`} style={{ display: "block", marginTop: 9, textAlign: "center", fontSize: 11, fontWeight: 800, padding: 9, borderRadius: 999, background: "var(--el)", color: "var(--text)", textDecoration: "none" }}>
          Receipt on the class page ›
        </Link>
      ) : null}
    </div>
  );
}
