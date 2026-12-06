"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type CSSProperties } from "react";
import { toast } from "@/components/ui/Toast";
import { setRefundWindowAction, updateBusinessProfileAction } from "@/features/settings/server-actions/plans";
import type { MethodUse } from "@/repositories/invoices";
import type { UpiForPaying } from "@/repositories/profiles";
import type { AcceptedMethods, Business } from "@/types/business";
import { BizPage, bizBtn } from "./settings-kit";
import { UpiPayoutCard } from "./UpiPayoutCard";

/** S_payments (16531-16620): "Payments" for a person and a business (the
 *  Verification tab left on 28 Oct 2026 — one door, in Settings), YOUR METHODS as a card
 *  per method with its colour on the edge, the ADD A METHOD tiles (UPI · Card ·
 *  Cash · Netbanking), ACCEPTED FROM STUDENTS as four switches, and the
 *  Verification tab's green card over its checklist.
 *
 *  What is real here, said out loud: the prototype's methods are a store the
 *  booking sheets read from (its own comment at 16534). Ours are the methods
 *  that ACTUALLY PAID — counted off Step 9's `payments.method` — because
 *  Cashfree takes a card or a UPI id at checkout and DanceOS stores neither, so
 *  a saved-methods list would be a copy nobody could pay with; the ADD tiles say
 *  so when pressed. The ACCEPTED switches are the business's real answer
 *  (`businesses.accepts_*`, saved through one owner-only door) and the public page
 *  reads them back. The verification checklist names the documents Cashfree's
 *  KYC collects; DanceOS holds none of them, and the tick (`verified_at`) is set
 *  when that KYC clears — never by the business itself. */

/* the Team desk's card and section head (M4, 6 Dec 2026) */
const card: CSSProperties = { background: "var(--card)", border: "1.5px solid var(--el)", borderRadius: 18, padding: "13px 14px", marginBottom: 12 };
const head: CSSProperties = { fontSize: 10.5, fontWeight: 900, letterSpacing: 1, color: "var(--sub)", marginBottom: 8 };

const ACCEPT_ROWS: Array<[keyof AcceptedMethods, string]> = [
  ["upi", "UPI / QR at the studio"],
  ["cards", "Cards (Cashfree)"],
  ["cash", "Cash"],
  ["bank", "Bank transfer"],
];

export function PaymentsScreen({
  side,
  upi = null,
  business = null,
  canEdit = false,
  refundWindowHours = 12,
}: {
  side: "mine" | "business";
  /** ⚠ not drawn since M4 (6 Dec 2026) — Earnings' HOW THEY PAID says it */
  methods?: MethodUse[];
  /** A PERSON'S UPI ID, with what the bank said about it (6 Nov 2026) — the
   *  GET PAID BY UPI card, first on a person's Payments; a business has none */
  upi?: UpiForPaying | null;
  business?: Business | null;
  canEdit?: boolean;
  /** THE STUDIO'S OWN REFUND WINDOW (11 Oct 2026, `businesses.refund_window_hours`) */
  refundWindowHours?: number;
}) {
  const router = useRouter();
  /* ⚠ TEXT-BACKED (C82): an emptied box stays empty while the next digit is typed */
  const [windowText, setWindowText] = useState(String(refundWindowHours));
  const [savedWindow, setSavedWindow] = useState(refundWindowHours);
  const windowValue = Math.min(168, Math.max(0, Number(windowText) || 0));
  const [pending, start] = useTransition();
  const isBiz = side === "business" && business !== null;

  const saveWindow = () => {
    if (!business || !canEdit || windowValue === savedWindow) return;
    start(async () => {
      const out = await setRefundWindowAction({ businessId: business.id, hours: windowValue });
      if (out.error || out.hours == null) return toast.error(out.error ?? "Could not save the refund window");
      setSavedWindow(out.hours);
      setWindowText(String(out.hours));
      toast(`Refund window set to ${out.hours} ${out.hours === 1 ? "hour" : "hours"}`);
      router.refresh();
    });
  };

  const flip = (k: keyof AcceptedMethods) => {
    if (!business) return;
    if (!canEdit) return toast.error("Only the owner changes what the studio accepts");
    const accepts = { ...business.accepts, [k]: !business.accepts[k] };
    start(async () => {
      const out = await updateBusinessProfileAction({ businessId: business.id, foundedYear: business.foundedYear, phone: business.phone, socials: business.socials, enquiryTypes: business.enquiryTypes, accepts });
      toast.result(out.error, `${ACCEPT_ROWS.find(([kk]) => kk === k)?.[1]} ${accepts[k] ? "on" : "off"}`);
      if (!out.error) router.refresh();
    });
  };

  return (
    <BizPage
      bare
      /* "Methods" since the money re-cut part 8 — the Money page's tab name */
      title="Methods"
      sub="Cards · UPI · cash"
      grad="linear-gradient(135deg,#22C55E,#3B82F6)"
    >
      {/* ⚠ NO VERIFICATION TAB (28 Oct 2026, the user: one Verification door).
          A studio's verification is the Verification tile in its Settings
          (`/business/{id}/verification`); an old address asking for the tab is
          sent there by the route. This page is the payments content alone. */}
      <>
          {/* GET PAID BY UPI, FIRST (6 Nov 2026, the user: "keep it in settings
              payment") — a PERSON's: on their own Payments, and on their ARTIST
              PAGE's Payments when they own it, because for an artist that page
              is what Settings opens ("i cant see such option in payments"). A
              studio's or a crew's Payments draws none. */}
          {!isBiz || (business?.type === "artist_page" && canEdit) ? <UpiPayoutCard upi={upi} /> : null}
          {/* ⚠ NO "HOW STUDENTS PAID" LIST (M4, 6 Dec 2026): Earnings' HOW THEY PAID
              report says the same split of the period you picked — Settings is what
              you SET: how you are paid, what students may pay with, the refund window */}

          {isBiz ? (
            <div style={{ ...card }}>
              <div style={head}>ACCEPTED FROM STUDENTS</div>
              {ACCEPT_ROWS.map(([k, l]) => {
                const on = business.accepts[k];
                return (
                  <div key={k} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "7px 0", borderBottom: "1.5px solid var(--el)" }}>
                    <span style={{ fontSize: 12.5 }}>{l}</span>
                    <button type="button" role="switch" aria-checked={on} aria-label={l} disabled={pending} onClick={() => flip(k)} style={{ width: 38, height: 22, borderRadius: 11, background: on ? "#22C55E" : "var(--el)", position: "relative", cursor: "pointer", border: "none", padding: 0, flexShrink: 0 }}>
                      <span style={{ position: "absolute", top: 3, left: on ? 19 : 3, width: 16, height: 16, borderRadius: 8, background: "#fff", transition: "left .15s" }} />
                    </button>
                  </div>
                );
              })}
              <div style={{ fontSize: 11, color: "var(--sub)", marginTop: 8 }}>Shown on your public page.</div>
            </div>
          ) : null}

          {/* ── THE STUDIO'S OWN REFUND WINDOW (11 Oct 2026, `set_refund_window`) —
              the owner's; anybody else running the desk reads the number ── */}
          {isBiz ? (
            <div style={{ ...card }} data-testid="refund-window">
              <div style={head}>REFUND WINDOW</div>
              {canEdit ? (
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 6, border: "1.5px solid var(--el)", borderRadius: 12, padding: "0 12px", background: "var(--card)" }}>
                    <input
                      type="text"
                      inputMode="numeric"
                      aria-label="Refund window in hours"
                      data-testid="refund-window-hours"
                      value={windowText}
                      disabled={pending}
                      onChange={(e) => setWindowText(e.target.value.replace(/[^\d]/g, "").slice(0, 3))}
                      onBlur={() => setWindowText(String(windowValue))}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") saveWindow();
                      }}
                      style={{ flex: 1, minWidth: 0, border: "none", outline: "none", background: "transparent", color: "var(--text)", fontSize: 15, fontWeight: 800, padding: "10px 0", fontFamily: "inherit", textTransform: "none" }}
                    />
                    <span aria-hidden="true" style={{ fontSize: 12, fontWeight: 800, color: "var(--sub)" }}>
                      hours
                    </span>
                  </span>
                  <button type="button" data-testid="refund-window-save" aria-label="Save the refund window" disabled={pending || windowValue === savedWindow} onClick={saveWindow} style={{ ...bizBtn, flex: "none", width: "auto", padding: "10px 16px", opacity: windowValue === savedWindow ? 0.5 : 1 }}>
                    Save
                  </button>
                </div>
              ) : (
                <div style={{ fontSize: 15, fontWeight: 900 }}>
                  {savedWindow} {savedWindow === 1 ? "hour" : "hours"}
                </div>
              )}
              <div style={{ fontSize: 11, color: "var(--sub)", marginTop: 8, lineHeight: 1.45 }}>Cancelled earlier than this: refunded automatically. Later: you decide.</div>
            </div>
          ) : null}
      </>
    </BizPage>
  );
}
