"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DeleteIconButton } from "@/components/ui/DeleteIconButton";
import { toast } from "@/components/ui/Toast";
import { setPayoutStatusAction, voidPayoutAction, voidRentPaymentAction } from "@/features/payouts/server-actions/payouts";
import { SUB } from "@/lib/design/tokens";

/** THE ACTIONS UNDER A PAYMENT YOU RECORDED (19 Oct 2026; under every Money row
 *  since the team re-cut T2, 6 Dec 2026): "Didn't go through" on a payout still
 *  in transit or on hold, and Delete on one recorded by mistake — a payout or a
 *  rent payment. The RPCs behind them decide who may (only the payer's owner).
 *
 *  ⚠ T2: `MemberToSettle` (the old To pay box with its own Pay) is gone — the one
 *  Pay is the Money column's (`MoneyPanel`). */

/** A PAYMENT THAT NEVER LANDED (3 Nov 2026). A UPI payment is recorded in transit
 *  before the owner's app opens; when the person never taps Received because the
 *  money did not arrive, the owner says so here. It stays on the record, marked
 *  failed — Delete is for a payment recorded by mistake. The owner cannot mark it
 *  done: only the person paid can say it arrived. */
export function MarkFailed({ payoutId }: { payoutId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      data-testid="team-payment-failed"
      onClick={async () => {
        if (busy) return;
        setBusy(true);
        const out = await setPayoutStatusAction({ payoutId, status: "failed" });
        setBusy(false);
        if (out.error) {
          toast.error(out.error);
          return;
        }
        toast("Marked as not received");
        router.refresh();
      }}
      style={{ fontSize: 11, fontWeight: 800, color: SUB, background: "none", border: "1.5px solid var(--el)", borderRadius: 999, padding: "5px 10px", cursor: busy ? "default" : "pointer", fontFamily: "inherit" }}
    >
      {busy ? "Saving…" : "Didn't go through"}
    </button>
  );
}

export function VoidPayment({ payoutId, amountWords }: { payoutId: string; amountWords: string }) {
  const router = useRouter();
  return (
    <DeleteIconButton
      label={`Delete the ${amountWords} payment`}
      word="Delete"
      title="Delete this payment?"
      body="It's removed from the records, and the sessions it covered go back to be paid."
      goWord="Delete"
      testId="team-payment-void"
      onConfirm={async () => {
        const out = await voidPayoutAction({ payoutId });
        if (out.error) return out.error;
        toast("Payment deleted");
        router.refresh();
      }}
    />
  );
}

export function VoidRent({ rentPaymentId, amountWords }: { rentPaymentId: string; amountWords: string }) {
  const router = useRouter();
  return (
    <DeleteIconButton
      label={`Delete the ${amountWords} rent payment`}
      word="Delete"
      title="Delete this payment?"
      body="It's removed from the records, and its classes go back on the rent list."
      goWord="Delete"
      testId="rent-payment-void"
      onConfirm={async () => {
        const out = await voidRentPaymentAction({ id: rentPaymentId });
        if (out.error) return out.error;
        toast("Payment deleted");
        router.refresh();
      }}
    />
  );
}
