"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { decideRefundAction } from "@/features/payments/server-actions/refunds";
import { RED, SUB } from "@/lib/design/tokens";
import type { RefundLedgerRow } from "@/repositories/refunds";
import { BTN_RESET_BLOCK } from "@/components/ui/buttonReset";
import { toast } from "@/components/ui/Toast";
import { RefundRow } from "@/features/payments/components/RefundRow";

/** The class's refund queue, lifted from the prototype's REQUESTS section
 *  (DanceOSApp.jsx:12219-12262): the three tiles, the bulk approve when more
 *  than one is waiting, and one row per request.
 *
 *  Money re-cut part 3 (5 Dec 2026): the row is `RefundRow`, the SAME row the
 *  refunds ledger draws — so the class tab gained Send through Cashfree and the
 *  ledger gained Reopen, and the two can no longer drift apart. */

const DOS_MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace';

const money = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export function RefundQueue({
  refunds,
  paidSeats,
}: {
  refunds: RefundLedgerRow[];
  /** The prototype's third tile — seats actually paid for on this class. */
  paidSeats: number;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const open = refunds.filter((r) => r.status === "requested");
  const owed = open.reduce((a, r) => a + r.amountInr, 0);

  return (
    <>
      <div style={{ fontSize: 11.5, color: SUB, marginBottom: 9 }}>
        Only this class. Settle each request here — nothing leaves this page.
      </div>
      <div style={{ display: "flex", gap: 7 }}>
        {(
          [
            [String(open.length), "TO SETTLE"],
            [money(owed), "OWED"],
            [String(paidSeats), "PAID SEATS"],
          ] as Array<[string, string]>
        ).map(([v, l]) => (
          <div key={l} style={{ flex: 1, background: "var(--el)", borderRadius: 12, padding: "9px 10px" }}>
            <div style={{ fontSize: 15, fontWeight: 900, fontFamily: DOS_MONO }}>{v}</div>
            <div style={{ fontSize: 8, fontWeight: 900, letterSpacing: 0.5, color: "var(--muted)", marginTop: 2 }}>{l}</div>
          </div>
        ))}
      </div>

      {open.length > 1 && (
        <button
          type="button"
          onClick={async () => {
            if (busy) return;
            setBusy(true);
            setError(null);
            let failed: string | null = null;
            for (const r of open) {
              const out = await decideRefundAction({ refundId: r.id, decision: "approve" });
              if (out.error) failed = out.error;
            }
            setBusy(false);
            if (failed) setError(failed);
            else toast(`↩️ ${open.length} refunds approved · ${money(owed)}`);
            router.refresh();
          }}
          style={{
            ...BTN_RESET_BLOCK,
            marginTop: 10,
            textAlign: "center",
            padding: "11px",
            borderRadius: 999,
            background: "#EF4444",
            color: "#fff",
            fontWeight: 900,
            fontSize: 12,
            cursor: busy ? "wait" : "pointer",
          }}
        >
          Refund all {open.length} · {money(owed)}
        </button>
      )}

      <div style={{ fontSize: 9.5, fontWeight: 900, letterSpacing: 0.9, color: "var(--muted)", margin: "16px 0 6px" }}>REQUESTS</div>

      {refunds.length === 0 ? (
        <div style={{ fontSize: 11.5, color: SUB }}>Nothing to refund for this class right now.</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {refunds.map((r) => (
            <RefundRow key={r.id} refund={r} canSettle showClass={false} />
          ))}
        </div>
      )}

      {error ? <div style={{ color: RED, fontSize: 12, marginTop: 10 }}>{error}</div> : null}
    </>
  );
}
