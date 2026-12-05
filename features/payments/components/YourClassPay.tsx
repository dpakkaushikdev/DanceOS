import Link from "next/link";
import { DOS_MONO, money } from "@/features/payouts/components/earnings-kit";
import { GREEN } from "@/lib/design/tokens";
import type { MyClassPay } from "@/repositories/payeeRates";

/** YOUR PAY — the class page's card for its confirmed teacher or assistant
 *  (30 Nov 2026, NEXT TO DO #0c8). What THEY were paid for this class and what
 *  is still to settle, never the studio's takings. A payment is a RECORD the
 *  studio made; DanceOS moved none of it (Step 13's limit). A disagreement goes
 *  through the dispute on their Earnings, which is the door at the foot. */
export function YourClassPay({ pay, kind }: { pay: MyClassPay; kind: "artist" | "assistant" }) {
  const unsettled = Math.max(0, pay.sessionsHeld - pay.sessionsPaid);
  const row = (label: string, value: string, tint = "var(--text)") => (
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 0", borderBottom: "1.5px solid var(--el)" }}>
      <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere", fontSize: 12.5, fontWeight: 800 }}>{label}</span>
      <b style={{ fontSize: 13, fontFamily: DOS_MONO, color: tint, flexShrink: 0, whiteSpace: "nowrap" }}>{value}</b>
    </div>
  );
  return (
    <div data-testid="your-class-pay" style={{ padding: "12px var(--dos-gutter) 0" }}>
      <div style={{ background: "var(--card)", border: "1.5px solid var(--el)", borderRadius: 18, padding: "14px 15px" }}>
        <div style={{ fontSize: 9.5, fontWeight: 900, letterSpacing: 0.9, color: "var(--muted)" }}>
          YOUR PAY · {kind === "artist" ? "TEACHING" : "ASSISTING"}
        </div>
        <div style={{ marginTop: 6 }}>
          {row("Sessions taken", `${pay.sessionsHeld}`)}
          {row("Settled", money(pay.settledInr), GREEN)}
          {pay.pendingInr ? row("Recorded, not landed", money(pay.pendingInr), "var(--sub)") : null}
          {row("Not paid yet", `${unsettled} ${unsettled === 1 ? "session" : "sessions"}`, unsettled ? "#F59E0B" : "var(--sub)")}
          {row("Your rate", pay.rateInr !== null ? `${money(pay.rateInr)} / session` : "Set when paying", "var(--sub)")}
        </div>
        <Link
          href="/money?show=earnings"
          data-testid="your-class-pay-dispute"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            minHeight: 44,
            marginTop: 12,
            borderRadius: 999,
            background: "var(--el)",
            fontWeight: 800,
            fontSize: 12,
            color: "var(--text)",
            textDecoration: "none",
            textAlign: "center",
          }}
        >
          Something wrong? Dispute it from Earnings &rsaquo;
        </Link>
      </div>
    </div>
  );
}
