"use client";

import { bizCard } from "@/features/crews/components/crew-kit";
import { money as rupees } from "@/features/payouts/components/earnings-kit";
import { PaidCovers, coveredWords } from "@/features/payouts/components/PaidCovers";
import { DOS_TOOLS } from "@/features/businesses/components/biz-kit";
import { ToolChip, ToolFacts } from "@/components/ui/ToolCard";
import { INK, SUB } from "@/lib/design/tokens";
import { sessionDayLabel } from "@/lib/format/session";
import { PAYOUT_METHOD_LABEL, type RentPayment, type RentVenue } from "@/types/payout";
import type { PaymentDispute } from "@/repositories/disputes";

/** RENT — the studios an artist's page holds classes in (18 Oct 2026, the user:
 *  "when an artist making class and adding studio should get option to pay that
 *  studio rent in same way from other team"). The amount is typed when paying, in
 *  the same settle sheet a team member is paid from, with its total; rent may be
 *  paid ahead, so a class still to run is on the list too. */

const TINT = DOS_TOOLS.rooms.c;
const STATE_WORD: Record<RentPayment["status"], string> = { done: "Paid", in_transit: "In transit", on_hold: "On hold", failed: "Failed" };

const head: React.CSSProperties = { fontSize: 10.5, fontWeight: 900, letterSpacing: 1, color: SUB, margin: "4px 0 8px", textTransform: "uppercase" };
const dayWords = (iso: string) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(`${iso.slice(0, 10)}T00:00:00+05:30`));

/** ⚠ EVERY RENT PAYMENT IS A FOLD (19 Oct 2026, the user: "rent payments should
 *  be collapsible"): the head is what it was — the amount, the day, the method,
 *  what it covered, its state — and the classes it covered, the reference, the
 *  note, the dispute and Delete open underneath. */
function PaymentRow({ p, other, onVoid, dispute }: { p: RentPayment; other: string; onVoid?: () => void; dispute?: { side: "paid" | "payer"; byTarget: Record<string, PaymentDispute> } }) {
  return (
    <details data-testid="rent-payment" className="dos-fold" style={{ borderTop: "1.5px solid var(--el)", padding: "8px 0 2px" }}>
      <summary data-testid="rent-payment-head" aria-label={`${rupees(p.amountInr)} rent on ${dayWords(p.paidOn)} — show what it covered`} style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", listStyle: "none" }}>
        <span style={{ flex: 1, minWidth: 0 }}>
          <b style={{ display: "block", fontSize: 14, fontWeight: 900, color: INK, fontVariantNumeric: "tabular-nums" }}>{rupees(p.amountInr)}</b>
          <span style={{ display: "block", fontSize: 10.5, color: SUB, marginTop: 1 }}>
            {dayWords(p.paidOn)} · {PAYOUT_METHOD_LABEL[p.method]} · {coveredWords(p)}
          </span>
        </span>
        <ToolChip word={STATE_WORD[p.status].toUpperCase()} fg={p.status === "done" ? "#16A34A" : p.status === "failed" ? "#DC2626" : "#D97706"} bg={p.status === "done" ? "rgba(34,197,94,.16)" : p.status === "failed" ? "rgba(220,38,38,.14)" : "rgba(245,158,11,.16)"} />
        <span aria-hidden="true" className="dos-fold-chev" style={{ fontSize: 12, color: SUB, flexShrink: 0 }}>▾</span>
      </summary>
      <div style={{ height: 6 }} aria-hidden="true" />
      {p.providerRef ? <div style={{ fontSize: 10.5, color: SUB, marginTop: 3 }}>Reference {p.providerRef}</div> : null}
      {p.note ? <div style={{ fontSize: 12, marginTop: 4 }}>{p.note}</div> : null}
      <div style={{ height: 4 }} aria-hidden="true" />
      <PaidCovers
        sessions={p.sessions}
        dispute={dispute ? { side: dispute.side, of: "rent", paymentId: p.id, amountInr: p.amountInr, byTarget: dispute.byTarget } : undefined}
      />
      {onVoid ? (
        <button type="button" onClick={onVoid} aria-label={`Delete the ${rupees(p.amountInr)} rent to ${other}`} style={{ fontSize: 11, fontWeight: 800, color: "#DC2626", background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: "inherit" }}>
          Delete — recorded by mistake
        </button>
      ) : null}
    </details>
  );
}

/** The payer's side: one card per studio — what it adds up to, the classes not
 *  paid for yet, and every payment with the classes it covered.
 *  ⚠ TEAM RE-CUT T2 (6 Dec 2026): no Pay rent and no Delete here any more — the
 *  one Pay rent and every payment's Delete are the Money column's (`MoneyPanel`);
 *  this is the Rent column, which says WHICH classes are paid for. */
export function RentToPay({ venues, disputes }: { venues: RentVenue[]; disputes?: Record<string, PaymentDispute> }) {
  if (venues.length === 0) return null;
  return (
    <section data-testid="rent-to-pay" style={{ marginBottom: 16 }}>
      {venues.map((v) => {
        const paid = v.payments.reduce((n, p) => n + (p.status === "done" ? p.amountInr : 0), 0);
        const pending = v.payments.reduce((n, p) => n + (p.status !== "done" && p.status !== "failed" ? p.amountInr : 0), 0);
        const linesPaid = v.payments.reduce((n, p) => n + p.sessions.length, 0);
        const nothingDue = v.unpaid.length === 0;
        return (
          <div key={v.venueBusinessId} data-testid="rent-venue" style={{ ...bizCard, marginBottom: 8 }}>
            <div style={{ ...head, margin: 0 }}>Rent to</div>
            <div style={{ fontSize: 15, fontWeight: 900, color: INK }}>{v.venueName}</div>
            <ToolFacts
              tint={TINT}
              style={{ marginTop: 10 }}
              items={[
                { label: "Paid", value: rupees(paid), testId: "rent-paid-total" },
                { label: linesPaid === 1 ? "Class paid for" : "Classes paid for", value: linesPaid },
                { label: "Not paid for", value: v.unpaid.length, testId: "rent-unpaid-count" },
              ]}
            />
            {pending > 0 ? <div style={{ fontSize: 11.5, fontWeight: 800, color: "#F59E0B", marginTop: 6 }}>{rupees(pending)} on its way</div> : null}
            {(() => {
              const dueInr = v.unpaid.reduce((n, s) => n + (s.ended && s.rentInr && s.rentInr > 0 ? s.rentInr : 0), 0);
              return dueInr > 0 ? (
                <div data-testid="rent-due" style={{ fontSize: 11.5, fontWeight: 800, color: "#DC2626", marginTop: 6 }}>
                  {rupees(dueInr)} due for classes already held
                </div>
              ) : null;
            })()}

            <div style={{ ...head, margin: "12px 0 2px" }}>Not paid for yet · {v.unpaid.length}</div>
            {nothingDue ? (
              <div style={{ fontSize: 11.5, color: SUB }}>Every class here is paid for.</div>
            ) : (
              v.unpaid.map((s) => (
                <div key={s.sessionId} data-testid="rent-unpaid" style={{ display: "flex", gap: 8, borderTop: "1.5px solid var(--el)", padding: "6px 0", alignItems: "baseline" }}>
                  <span style={{ flex: 1, minWidth: 0, fontSize: 12.5, fontWeight: 800, color: INK, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.classTitle}</span>
                  <span style={{ flexShrink: 0, fontSize: 11, color: SUB }}>
                    {sessionDayLabel(s.startsAt)}
                    {s.rentInr && s.rentInr > 0 ? ` · ${rupees(s.rentInr)}` : ""}
                  </span>
                </div>
              ))
            )}

            {v.payments.length === 0 ? (
              <>
                <div style={{ ...head, margin: "12px 0 2px" }}>Payments · 0</div>
                <div style={{ fontSize: 11.5, color: SUB }}>No rent paid yet.</div>
              </>
            ) : (
              <details data-testid="rent-payments" className="dos-fold" style={{ marginTop: 12 }}>
                <summary aria-label={`Rent payments to ${v.venueName} — ${v.payments.length}`} style={{ ...head, margin: "0 0 2px", cursor: "pointer", listStyle: "none", display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ flex: 1 }}>Payments · {v.payments.length}</span>
                  <span style={{ fontVariantNumeric: "tabular-nums" }}>{rupees(paid)}</span>
                  <span aria-hidden="true" className="dos-fold-chev">▾</span>
                </summary>
                {v.payments.map((p) => (
                  <PaymentRow
                    key={p.id}
                    p={p}
                    other={v.venueName}
                    dispute={disputes ? { side: "payer", byTarget: disputes } : undefined}
                  />
                ))}
              </details>
            )}
          </div>
        );
      })}
    </section>
  );
}
