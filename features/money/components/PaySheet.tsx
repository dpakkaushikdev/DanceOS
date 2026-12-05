"use client";

import { useRef } from "react";
import { SettleSheet } from "@/features/payouts/components/SettleSheet";
import { recordRentAmountAction, recordRentPaymentAction, recordSessionPaymentAction } from "@/features/payouts/server-actions/payouts";
import { payTeamMemberAction } from "@/features/staff/server-actions/staff";
import { money as rupees } from "@/features/payouts/components/earnings-kit";
import { sessionDayLabel } from "@/lib/format/session";
import type { PayableEnquiry, PayableSession } from "@/types/payout";
import type { UpiForPaying } from "@/repositories/profiles";

/** THE ONE PAY SHEET (money re-cut part 5, 6 Dec 2026). Team pay, guest pay and
 *  rent are one flow: the lines not paid for arrive ticked with the agreed rate
 *  prefilled (the person's rate, or the class's rent), OR a lump sum against no
 *  line; the total, the method, record. `SettleSheet` is the form; this is the
 *  only thing that opens it, and it decides which RPC records the money.
 *
 *  - a PERSON (a team member or a guest — the same sheet, R82): lines →
 *    `record_session_payment`, lump sum → `record_team_payment` (R35);
 *  - RENT: lines → `record_rent_payment`, lump sum → `record_rent_amount`.
 *    ⚠ The lump sum on rent is BACK (the user, 4 Dec 2026: "rent per session or
 *    lump sum, same Pay sheet as team pay") — it overrules 19 Oct's "remove lump
 *    sum for studio rent". The RPC never left the database.
 *
 *  ⚠ DanceOS records the payment; it does not move the money (Rule 9 — nothing
 *  here moves money that did not before). Paid by UPI: the sheet stays open to
 *  show the link, so the "done" words are HELD and said when it closes. */

export type PayTo =
  | {
      kind: "person";
      businessId: string;
      userId: string;
      name: string;
      avatarPath: string | null;
      /** their rate per session — prefills each session's amount; 0 is none */
      rateInr: number;
      unpaid: PayableSession[];
      unpaidEnquiries: PayableEnquiry[];
      upi: UpiForPaying | null;
    }
  | {
      kind: "rent";
      payerBusinessId: string;
      venueBusinessId: string;
      venueName: string;
      unpaid: PayableSession[];
    };

export function PaySheet({ to, tint, onClose, onDone }: { to: PayTo; tint: string; onClose: () => void; onDone: (words: string) => void }) {
  const held = useRef<string | null>(null);
  const landed = (words: string, viaUpi: boolean) => {
    if (viaUpi) held.current = words;
    else onDone(words);
  };
  const close = () => {
    const words = held.current;
    if (words) {
      held.current = null;
      onDone(words);
    } else {
      onClose();
    }
  };

  if (to.kind === "rent") {
    return (
      <SettleSheet
        title={`Pay rent to ${to.venueName}`}
        face={{ name: to.venueName, photoPath: null }}
        tint={tint}
        itemsHead="CLASSES IN THEIR ROOMS"
        emptyWords="Every class here is paid for."
        items={to.unpaid.map((s) => ({ id: s.sessionId, kind: "session" as const, title: s.classTitle, sub: sessionDayLabel(s.startsAt), prefillInr: s.rentInr && s.rentInr > 0 ? s.rentInr : undefined }))}
        onClose={close}
        onSettle={async (lines, meta) => {
          const out = await recordRentPaymentAction({
            payerBusinessId: to.payerBusinessId,
            venueBusinessId: to.venueBusinessId,
            lines: lines.flatMap((l) => ("sessionId" in l ? [{ sessionId: l.sessionId, rateInr: l.rateInr }] : [])),
            ...meta,
          });
          if (!out.error) landed(`${rupees(lines.reduce((n, l) => n + l.rateInr, 0))} rent recorded for ${to.venueName}`, false);
          return out;
        }}
        onAmountOnly={async (amountInr, meta) => {
          const out = await recordRentAmountAction({ payerBusinessId: to.payerBusinessId, venueBusinessId: to.venueBusinessId, amountInr, ...meta });
          if (!out.error) landed(`${rupees(amountInr)} rent recorded for ${to.venueName}`, false);
          return out;
        }}
      />
    );
  }

  return (
    <SettleSheet
      title={`Pay ${to.name}`}
      face={{ name: to.name, photoPath: to.avatarPath }}
      tint={tint}
      itemsHead="NOT SETTLED YET"
      emptyWords="Nothing they taught or worked on is waiting to be settled."
      items={[
        ...to.unpaid.map((s) => ({ id: s.sessionId, kind: "session" as const, title: s.classTitle, sub: sessionDayLabel(s.startsAt), prefillInr: to.rateInr > 0 ? to.rateInr : undefined })),
        ...to.unpaidEnquiries.map((e) => ({ id: e.enquiryId, kind: "enquiry" as const, title: e.label, sub: e.role ? `As ${e.role}` : "On the team" })),
      ]}
      upi={to.upi}
      upiOffered
      onClose={close}
      onSettle={async (lines, meta, { viaUpi }) => {
        const out = await recordSessionPaymentAction({ businessId: to.businessId, userId: to.userId, lines, ...meta });
        if (!out.error) landed(`${rupees(lines.reduce((n, l) => n + l.rateInr, 0))} recorded for ${to.name}`, viaUpi);
        return out;
      }}
      onAmountOnly={async (amountInr, meta, { viaUpi }) => {
        const note = [meta.note, meta.providerRef ? `Ref ${meta.providerRef}` : null].filter(Boolean).join(" · ") || null;
        const out = await payTeamMemberAction({ businessId: to.businessId, userId: to.userId, amountInr, method: meta.method, status: meta.status, paidOn: meta.paidOn, note });
        if (!out.error) landed(`${rupees(amountInr)} recorded for ${to.name}`, viaUpi);
        return out;
      }}
    />
  );
}
