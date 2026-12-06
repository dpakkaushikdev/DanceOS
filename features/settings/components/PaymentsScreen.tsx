"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "@/components/ui/Toast";
import { methodWord } from "@/lib/format/money";
import { setRefundWindowAction, updateBusinessProfileAction } from "@/features/settings/server-actions/plans";
import type { MethodUse } from "@/repositories/invoices";
import type { UpiForPaying } from "@/repositories/profiles";
import type { AcceptedMethods, Business } from "@/types/business";
import { BizPage, bizBtn, bizCard, dayWords, eyebrow, rupees } from "./settings-kit";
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

type Kind = "UPI" | "Card" | "Cash" | "Netbanking";
const COL: Record<Kind, string> = { UPI: "#22C55E", Card: "#3B82F6", Cash: "#F59E0B", Netbanking: "#8B5CF6" };
const kindOf = (m: string): Kind => {
  const s = m.toLowerCase();
  if (s.includes("upi") || s.includes("qr")) return "UPI";
  if (s.includes("card")) return "Card";
  if (s.includes("cash")) return "Cash";
  return "Netbanking";
};
function Icon({ k, color }: { k: Kind; color: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {k === "UPI" ? <path d="M5 12h14M12 5v14" /> : null}
      {k === "Card" ? (
        <>
          <rect x="3" y="6" width="18" height="12" rx="2.5" />
          <path d="M3 10.5h18" />
        </>
      ) : null}
      {k === "Cash" ? (
        <>
          <rect x="3" y="7" width="18" height="10" rx="2" />
          <circle cx="12" cy="12" r="2.4" />
        </>
      ) : null}
      {k === "Netbanking" ? <path d="M4 20h16M5 20V10l7-5 7 5v10" /> : null}
    </svg>
  );
}

const ACCEPT_ROWS: Array<[keyof AcceptedMethods, string]> = [
  ["upi", "UPI / QR at the studio"],
  ["cards", "Cards (Cashfree)"],
  ["cash", "Cash"],
  ["bank", "Bank transfer"],
];

export function PaymentsScreen({
  side,
  methods,
  upi = null,
  business = null,
  canEdit = false,
  refundWindowHours = 12,
}: {
  side: "mine" | "business";
  methods: MethodUse[];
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
          <div style={eyebrow}>{isBiz ? "HOW STUDENTS PAID" : "YOUR METHODS"} · {methods.length}</div>
          {methods.map((m) => {
            const k = kindOf(m.method);
            return (
              <div key={m.method} style={{ ...bizCard, borderLeft: `4px solid ${COL[k]}`, display: "flex", alignItems: "center", gap: 11, padding: "12px 13px" }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: `${COL[k]}1c`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <Icon k={k} color={COL[k]} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 800 }}>
                    {methodWord(m.method)}
                    {methods[0] === m ? <span style={{ marginLeft: 6, fontSize: 8.5, fontWeight: 900, padding: "2px 7px", borderRadius: 999, background: "rgba(34,197,94,.16)", color: "#22C55E" }}>MOST USED</span> : null}
                  </div>
                  <div style={{ fontSize: 10.5, color: "var(--sub)", marginTop: 1 }}>
                    {k} · {m.count} payment{m.count === 1 ? "" : "s"} · {rupees(m.totalInr)} · last {dayWords(m.lastAt)}
                  </div>
                </div>
              </div>
            );
          })}
          {methods.length === 0 ? <div style={{ ...bizCard, fontSize: 12, color: "var(--sub)", lineHeight: 1.5 }}>{isBiz ? "Nothing taken yet. The first paid booking shows how it was paid here." : "Nothing paid yet. Your first paid booking shows how you paid here."}</div> : null}
          {/* ⚠ NO "ADD A METHOD" (19 Oct 2026): it added nothing — a card or UPI id
              is typed at checkout and DanceOS stores neither */}

          {isBiz ? (
            <div style={{ ...bizCard, marginTop: 10 }}>
              <div style={{ fontSize: 9.5, fontWeight: 900, letterSpacing: 0.8, color: "var(--muted)", marginBottom: 8 }}>ACCEPTED FROM STUDENTS</div>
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
              <div style={{ fontSize: 10, color: "var(--muted)", marginTop: 8, lineHeight: 1.5 }}>What is switched on is shown on your public page.</div>
            </div>
          ) : null}

          {/* ── THE STUDIO'S OWN REFUND WINDOW (11 Oct 2026, `set_refund_window`) —
              the owner's; anybody else running the desk reads the number ── */}
          {isBiz ? (
            <div style={{ ...bizCard, marginTop: 10 }} data-testid="refund-window">
              <div style={{ fontSize: 9.5, fontWeight: 900, letterSpacing: 0.8, color: "var(--muted)", marginBottom: 8 }}>REFUND WINDOW</div>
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
              <div style={{ fontSize: 10.5, color: "var(--sub)", marginTop: 8, lineHeight: 1.5 }}>
                A student who cancels at least this many hours before a class is refunded automatically; later, you decide.
              </div>
            </div>
          ) : null}
      </>
    </BizPage>
  );
}
