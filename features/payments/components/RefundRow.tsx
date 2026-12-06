"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { decideRefundAction, sendRefundToRailAction, settleRefundOfflineAction } from "@/features/payments/server-actions/refunds";
import type { RefundLedgerRow } from "@/repositories/refunds";
import { REFUND_WORD, type RefundStatus } from "@/types/refund";
import { bizCard, dayWords, rupees } from "@/features/settings/components/settings-kit";
import { toast } from "@/components/ui/Toast";
import { ToolChip, toolBtn } from "@/components/ui/ToolCard";

const GREEN = "#16A34A";
const RED = "#DC2626";
const INK_TINT = "#64748B";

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

/* ⚠ THE TEAM DESK'S BUTTONS (money + routines re-cut M2, 6 Dec 2026): `toolBtn`,
   one shape for every action, not a local pill per colour */
const pill = (kind: "primary" | "secondary" | "danger", tint: string, flex = 1) => ({ ...toolBtn(kind, tint), flex, minWidth: 0 }) as const;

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
    <div data-testid="refund-row" data-status={r.status} style={{ ...bizCard, borderRadius: 18, padding: "12px 14px", marginBottom: 10 }}>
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
          <div style={{ fontSize: 10.5, color: "var(--sub)", marginTop: 2, overflowWrap: "anywhere" }}>
            {/* ⚠ "NOT YET WITH CASHFREE" IS A DIFFERENT FACT FROM "WITH CASHFREE" (30 Sep 2026) */}
            {dayWords(r.createdAt)} · {r.settledOffline ? "paid back in person" : r.hasRailReference ? "sent online" : r.status === "pending" ? "not sent yet" : "asked for"}
          </div>
        </div>
        <div style={{ textAlign: "right", flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4 }}>
          <div style={{ fontSize: 15, fontWeight: 900 }}>{rupees(r.amountInr)}</div>
          {/* the state as a word on a chip — not a coloured stripe (M2) */}
          <ToolChip word={WORD[r.status]} fg={TONE[r.status]} bg={`${TONE[r.status]}1f`} />
        </div>
      </div>
      {r.reason || r.decisionNote ? <div style={{ fontSize: 11, color: "var(--sub)", marginTop: 9, paddingTop: 9, borderTop: "1.5px solid var(--el)", overflowWrap: "anywhere" }}>“{r.reason ?? r.decisionNote}”</div> : null}
      {canSettle && r.status === "requested" ? (
        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
          <button type="button" disabled={pending} onClick={() => run(() => decideRefundAction({ refundId: r.id, decision: "decline" }), "Declined")} style={pill("secondary", RED)}>
            Decline
          </button>
          <button type="button" disabled={pending} onClick={() => run(() => decideRefundAction({ refundId: r.id, decision: "approve" }), "Approved — processing")} style={pill("primary", GREEN)}>
            Approve
          </button>
        </div>
      ) : null}
      {canSettle && r.status === "pending" && !r.hasRailReference ? (
        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
          <button type="button" disabled={pending} onClick={() => run(() => settleRefundOfflineAction({ refundId: r.id }), "Marked refunded")} style={pill("secondary", INK_TINT)}>
            Paid in person
          </button>
          {/* ⚠ SEND IT THROUGH THE RAIL FIRST (30 Sep 2026) — only when the payment went through Cashfree */}
          {r.provider === "cashfree" && r.providerOrderId ? (
            <button type="button" disabled={pending} onClick={() => run(() => sendRefundToRailAction({ refundId: r.id }), "Sent")} style={pill("primary", GREEN, 1.3)}>
              Send via Cashfree
            </button>
          ) : null}
        </div>
      ) : null}
      {canSettle && r.status === "declined" ? (
        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
          <button type="button" disabled={pending} onClick={() => run(() => decideRefundAction({ refundId: r.id, decision: "reopen" }), "Reopened")} style={pill("secondary", INK_TINT)}>
            Reopen
          </button>
        </div>
      ) : null}
    </div>
  );
}
