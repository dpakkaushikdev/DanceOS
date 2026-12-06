"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { decideRefundAction } from "@/features/payments/server-actions/refunds";
import { RefundRow } from "@/features/payments/components/RefundRow";
import type { RefundLedgerRow } from "@/repositories/refunds";
import type { RefundStatus } from "@/types/refund";
import { columnTab, columnTrack } from "@/components/ui/ColumnTabs";
import { BizPage, bizCard, ghostBtn, rupees } from "./settings-kit";
import { toast } from "@/components/ui/Toast";

/** S_refunds (16621-16690): the refunds ledger — the hero's "₹X refunded · ₹Y
 *  pending", the four counted tiles (Paid · Processing · Requested · Declined),
 *  the state chips, and a card per refund: who, what, the id · date · rail, the
 *  amount in its state's colour, the learner's reason, Approve / Decline on a
 *  request, Download receipt on a paid one. A business's ledger settles
 *  (Step 13b's RPCs decide who may); a person's ledger reads their own.
 *  Each card is `RefundRow`, the same row the class page's Refunds tab draws
 *  (money re-cut part 3b, 6 Dec 2026). */

export function RefundsLedger({ rows, side, canSettle = false, focusClassId = null }: { rows: RefundLedgerRow[]; side: "mine" | "business"; canSettle?: boolean; focusClassId?: string | null }) {
  const router = useRouter();
  const [tab, setTab] = useState<"all" | RefundStatus>(focusClassId ? "requested" : "all");
  const [scope, setScope] = useState<"focus" | "all">(focusClassId ? "focus" : "all");
  const [pending, start] = useTransition();
  const fire = (m: string) => toast(m);
  const inScope = (r: RefundLedgerRow) => scope === "all" || !focusClassId || r.classId === focusClassId;
  const list = rows.filter((r) => (tab === "all" || r.status === tab) && inScope(r));
  const sum = (st: RefundStatus[]) => rows.filter((r) => st.includes(r.status)).reduce((a, r) => a + r.amountInr, 0);
  const count = (st: RefundStatus) => rows.filter((r) => r.status === st).length;
  const focusTitle = focusClassId ? rows.find((r) => r.classId === focusClassId)?.classTitle ?? "this class" : null;
  const openInFocus = rows.filter((r) => r.status === "requested" && inScope(r));

  const approveAll = () =>
    start(async () => {
      let n = 0;
      for (const r of openInFocus) {
        const out = await decideRefundAction({ refundId: r.id, decision: "approve" });
        if (!out.error) n += 1;
      }
      fire(`${n} refund${n === 1 ? "" : "s"} approved · ${rupees(openInFocus.reduce((a, r) => a + r.amountInr, 0))} processing`);
      router.refresh();
    });

  return (
    <BizPage
      bare
      title="Refunds"
      sub={focusTitle && scope === "focus" ? `Settling ${focusTitle}` : `${rupees(sum(["processed"]))} refunded · ${rupees(sum(["requested", "pending"]))} pending`}
      grad="linear-gradient(135deg,#F59E0B,#EF4444)"
      top={
        /* ⚠ THE TOP SECTION (3 Oct 2026, C116): which refunds are shown — the class
           focus and the state chips; the counted tiles are the middle section */
        <>
          {focusTitle ? (
            /* ⚠ ONE COLUMN STYLE UNDER HOME (11 Oct 2026, `ColumnTabs`) */
            <div style={{ ...columnTrack(), marginBottom: 10 }}>
              {(
                [
                  ["focus", focusTitle.length > 22 ? focusTitle.slice(0, 22) + "…" : focusTitle],
                  ["all", "All refunds"],
                ] as Array<["focus" | "all", string]>
              ).map(([k, l]) => (
                <button type="button" key={k} aria-pressed={scope === k} onClick={() => setScope(k)} style={{ ...columnTab(scope === k), flex: k === "focus" ? "1.4 1 0" : "1 1 0" }}>
                  {l}
                </button>
              ))}
            </div>
          ) : null}
          {/* five columns wrap 3 + 2, the kit's own rule */}
          <div style={columnTrack(true)}>
            {(
              [
                ["all", "All"],
                ["requested", "Requested"],
                ["pending", "Processing"],
                ["processed", "Paid"],
                ["declined", "Declined"],
              ] as Array<["all" | RefundStatus, string]>
            ).map(([k, l]) => (
              <button type="button" key={k} aria-pressed={tab === k} onClick={() => setTab(k)} style={columnTab(tab === k, true)}>
                {l}
              </button>
            ))}
          </div>
        </>
      }
      middle={
        <div style={{ display: "flex", gap: 8 }}>
          {(
            [
              [count("processed"), "Paid", "#22C55E"],
              [count("pending"), "Processing", "#F59E0B"],
              [count("requested"), "Requested", "#3B82F6"],
              [count("declined") + count("failed"), "Declined", "#F87171"],
            ] as Array<[number, string, string]>
          ).map(([v, l, c]) => (
            <div key={l} style={{ flex: 1, textAlign: "center", background: "var(--el)", borderRadius: 12, padding: "9px 3px", borderTop: `3px solid ${c}` }}>
              <div style={{ fontSize: 14, fontWeight: 900 }}>{v}</div>
              <div style={{ fontSize: 8.5, fontWeight: 800, letterSpacing: 0.3, textTransform: "uppercase", color: "var(--sub)", marginTop: 2 }}>{l}</div>
            </div>
          ))}
        </div>
      }
    >
      {canSettle && focusTitle && scope === "focus" && openInFocus.length > 0 ? (
        <button type="button" disabled={pending} onClick={approveAll} style={{ ...ghostBtn, background: "var(--text)", color: "var(--solid)", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, marginBottom: 10 }}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <path d="m5 12.5 4.5 4.5L19 7.5" />
          </svg>
          Refund all {openInFocus.length} · {rupees(openInFocus.reduce((a, r) => a + r.amountInr, 0))}
        </button>
      ) : null}
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {list.map((r) => (
          <RefundRow key={r.id} refund={r} canSettle={canSettle} side={side} />
        ))}
      </div>
      {list.length === 0 ? (
        <div style={{ ...bizCard, textAlign: "center", border: "1.5px dashed var(--el)", padding: "22px 16px" }}>
          <div style={{ fontSize: 13, fontWeight: 900, marginBottom: 5 }}>{rows.length === 0 ? "No refunds yet" : "Nothing in that state"}</div>
          <div style={{ fontSize: 11.5, color: "var(--sub)", lineHeight: 1.5 }}>{side === "mine" ? "Cancel a paid booking from its class page and the request lands here." : "Late cancellations land here for you to decide. Earlier ones are refunded automatically."}</div>
        </div>
      ) : null}
    </BizPage>
  );
}
