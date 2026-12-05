"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { DeleteIconButton } from "@/components/ui/DeleteIconButton";
import { toolBtn } from "@/components/ui/ToolCard";
import { toast } from "@/components/ui/Toast";
import { setPayoutStatusAction, voidPayoutAction } from "@/features/payouts/server-actions/payouts";
import { PaySheet } from "@/features/money/components/PaySheet";
import { money } from "@/features/payouts/components/earnings-kit";
import { sessionDayLabel } from "@/lib/format/session";
import { INK, MUTED, SUB } from "@/lib/design/tokens";
import type { PersonPayLedger } from "@/types/payout";
import type { UpiForPaying } from "@/repositories/profiles";

/** THE MEMBER DETAIL PAGE'S TWO MONEY CONTROLS (19 Oct 2026, the user: "handle
 *  team detail pages better with everything inside that … everything will be
 *  managed from there under right columns").
 *
 *  `MemberToSettle` is the To settle column: what this person taught or worked on
 *  that no payment covers yet, listed ONCE (the Paid column's NOT SETTLED YET fold
 *  points here rather than listing it again), and the Team desk card's own Pay
 *  sheet behind one button. `VoidPayment` sits on a payment in the Paid column. */

const panel: React.CSSProperties = { background: "var(--card)", border: "1.5px solid var(--el)", borderRadius: 18, padding: "13px 14px", marginBottom: 12 };
const head: React.CSSProperties = { fontSize: 10, fontWeight: 900, letterSpacing: 1, color: MUTED };

export function MemberToSettle({
  businessId,
  person,
  ledger,
  upi,
  tint,
  rateInr = 0,
}: {
  /** their rate per session here (30 Nov 2026) — 0 means none is set */
  rateInr?: number;
  businessId: string;
  person: { userId: string; name: string; avatarPath: string | null };
  ledger: Pick<PersonPayLedger, "unpaid" | "unpaidEnquiries"> | null;
  /** their UPI id for paying, when the owner may read it (2 Nov 2026), with
   *  the name at the bank and the verification (6 Nov 2026) */
  upi: UpiForPaying | null;
  tint: string;
}) {
  const router = useRouter();
  /* ⚠ THE TEAM CARD'S PAY LANDS HERE (19 Oct 2026, the user: "cards on team should
     have pay button but first should take you inside detail page"): the card links
     to this column with `pay=1`, and the sheet opens over the person's own page —
     so the money is still only ever shown inside Member Detail. */
  const params = useSearchParams();
  const [open, setOpen] = useState(() => params.get("pay") === "1");
  /* take `pay=1` back off the address once the sheet closes, so a reload does not
     re-open it — a plain replaceState, never a router hop (19 Sep: a back() racing
     the router) */
  const dropPayParam = () => {
    const u = new URL(window.location.href);
    if (!u.searchParams.has("pay")) return;
    u.searchParams.delete("pay");
    window.history.replaceState(window.history.state, "", `${u.pathname}${u.search}`);
  };
  const sessions = ledger?.unpaid ?? [];
  const enquiries = ledger?.unpaidEnquiries ?? [];
  const n = sessions.length + enquiries.length;
  return (
    <div data-testid="member-to-settle">
      <div style={panel}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: n ? 8 : 0 }}>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ ...head, display: "block" }}>NOT PAID YET · {n}</span>
            {rateInr > 0 && sessions.length > 0 ? (
              <span data-testid="member-owed" style={{ display: "block", fontSize: 15, fontWeight: 900, color: INK, marginTop: 2, overflowWrap: "anywhere" }}>
                {money(sessions.length * rateInr)} owed
              </span>
            ) : null}
            <span style={{ display: "block", fontSize: 10.5, color: SUB, marginTop: 2, overflowWrap: "anywhere" }}>
              {rateInr > 0 ? `${money(rateInr)} a session · you can change it when you pay.` : "Set a rate above, or decide each amount when you pay."}
            </span>
          </span>
          <button type="button" onClick={() => setOpen(true)} aria-label={`Pay ${person.name} from their page`} data-testid="member-pay" style={toolBtn("primary", tint)}>
            Pay
          </button>
        </div>
        {n === 0 ? (
          <div style={{ fontSize: 11.5, color: SUB }}>Everything is paid.</div>
        ) : (
          <>
            {sessions.map((s) => (
              <div key={s.sessionId} data-testid="team-to-settle-entry" style={{ display: "flex", gap: 10, padding: "5px 0", borderTop: "1.5px solid var(--el)" }}>
                <span style={{ flex: 1, minWidth: 0, fontSize: 12, fontWeight: 800, color: INK, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.classTitle}</span>
                <span style={{ flexShrink: 0, fontSize: 11, color: SUB }}>{sessionDayLabel(s.startsAt)}</span>
              </div>
            ))}
            {enquiries.map((e) => (
              <div key={e.enquiryId} data-testid="team-to-settle-entry" style={{ display: "flex", gap: 10, padding: "5px 0", borderTop: "1.5px solid var(--el)" }}>
                <span style={{ flex: 1, minWidth: 0, fontSize: 12, fontWeight: 800, color: INK, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{e.label}</span>
                <span style={{ flexShrink: 0, fontSize: 11, color: SUB }}>{e.role ? `As ${e.role}` : "On the team"}</span>
              </div>
            ))}
          </>
        )}
      </div>
      {open ? (
        <PaySheet
          to={{ kind: "person", businessId, userId: person.userId, name: person.name, avatarPath: person.avatarPath, rateInr, unpaid: sessions, unpaidEnquiries: enquiries, upi }}
          tint={tint}
          onClose={() => {
            setOpen(false);
            setTimeout(dropPayParam, 0);
          }}
          onDone={(words) => {
            setOpen(false);
            setTimeout(dropPayParam, 0);
            toast(words);
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}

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
      style={{ fontSize: 11, fontWeight: 800, color: SUB, background: "none", border: "1.5px solid var(--el)", borderRadius: 999, padding: "5px 10px", cursor: busy ? "default" : "pointer", fontFamily: "inherit", marginTop: 6 }}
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
      body="It's removed from the records, and the sessions it covered go back under To pay."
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
