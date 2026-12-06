import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";

import { columnTab, columnTrack } from "@/components/ui/ColumnTabs";
import { GREEN, INK, MUTED, SUB } from "@/lib/design/tokens";
import { methodWord } from "@/lib/format/money";
import { PERIODS, bucketKeyOf, bucketLabelOf, bucketStartIso, type Period } from "@/lib/format/month";
import type { PersonPayHistory } from "@/types/payout";
import type { TeamMemberWork } from "@/repositories/teamMemberWork";

/** WHAT ONE PERSON EARNS THE TEAM — the statement, in the user's order (4 Oct
 *  2026: "show key stats on top and give break up first revenue for the team then
 *  break up of what was paid to them … whatever left is the Total earnings"):
 *    EARNED FOR THE TEAM — what came in on the sessions they took here, less refunds
 *    − PAID TO THEM      — every payment recorded to them, settled and in transit
 *    = STUDIO KEEPS.
 *  ⚠ TEAM RE-CUT T2 (6 Dec 2026): these are FIGURES, so they are the Stats
 *  column's now (they were the old money column's, `TeamMemberPage`'s
 *  `EarningsPanel`). The payments themselves are rows of the Money column, with
 *  their actions; nothing here lists or acts on a payment.
 *  ⚠ The OWNER's alone, re-checked by the route (29 Sep 2026). */

const panel: CSSProperties = { background: "var(--card)", border: "1.5px solid var(--el)", borderRadius: 18, padding: "13px 14px", marginBottom: 12 };
const head: CSSProperties = { fontSize: 10, fontWeight: 900, letterSpacing: 1, color: MUTED };
const rule: CSSProperties = { borderTop: "1.5px solid var(--el)", margin: "8px 0 2px" };
const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;

/* ── THE PERIOD (4 Oct 2026) — All · Day · Week · Month · Year (the CURRENT one,
   IST), in the URL as `?period=`. A payment and a refund fall in the period they
   MOVED, a payout on its `paid_on` day. ⚠ The clock is read in a module-level
   helper (react-hooks/purity). */
export type EarnPeriod = "all" | Period;
const EARN_PERIODS: ReadonlyArray<readonly [EarnPeriod, string]> = [["all", "All"], ...PERIODS];
export const parseEarnPeriod = (v: string | undefined): EarnPeriod => (v === "day" || v === "week" || v === "month" || v === "year" ? v : "all");
function periodWindow(period: EarnPeriod): { startMs: number | null; startDay: string | null; label: string } {
  if (period === "all") return { startMs: null, startDay: null, label: "All time" };
  const key = bucketKeyOf(new Date().toISOString(), period);
  const startIso = bucketStartIso(key, period);
  return { startMs: new Date(startIso).getTime(), startDay: startIso.slice(0, 10), label: bucketLabelOf(key, period) };
}

/* the short date the folds print — "2 Oct", IST, no year, no hour */
const sessionWords = (iso: string | null) => (iso ? new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }).format(new Date(iso)) : "");

/* one line of the breakup: a label, a sub-line, and the figure on the right */
function Line({ label, sub, value, strong, tint, testId }: { label: ReactNode; sub?: ReactNode; value: string; strong?: boolean; tint?: string; testId?: string }) {
  return (
    <div data-testid={testId} style={{ display: "flex", alignItems: "baseline", gap: 10, padding: strong ? "7px 0 3px" : "4px 0" }}>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: strong ? 12.5 : 11.5, fontWeight: strong ? 900 : 700, color: strong ? INK : SUB, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label}</span>
        {sub ? <span style={{ display: "block", fontSize: 10.5, color: MUTED, marginTop: 1 }}>{sub}</span> : null}
      </span>
      <b style={{ flexShrink: 0, fontSize: strong ? 14 : 12, fontWeight: strong ? 900 : 800, color: tint ?? INK, fontVariantNumeric: "tabular-nums" }}>{value}</b>
    </div>
  );
}

/** ⚠ EVERY SECTION FOLDS (4 Oct 2026) — a native `<details>`, so it needs no
 *  state; the head carries the section's figure and its count. */
function Fold({ title, figure, sub, figureTint, figureTestId, testId, children }: { title: string; figure?: string; sub?: string; figureTint?: string; figureTestId?: string; testId: string; children: ReactNode }) {
  return (
    <details data-testid={testId} className="dos-fold">
      <summary aria-label={[title, figure, sub].filter(Boolean).join(" — ")} style={{ listStyle: "none", cursor: "pointer", display: "flex", alignItems: "center", gap: 8, padding: "8px 0" }}>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ ...head, display: "block" }}>{title}</span>
          {sub ? <span style={{ display: "block", fontSize: 10.5, color: SUB, marginTop: 2 }}>{sub}</span> : null}
        </span>
        {figure ? (
          <b data-testid={figureTestId} style={{ fontSize: 13, fontWeight: 900, color: figureTint ?? INK, fontVariantNumeric: "tabular-nums" }}>
            {figure}
          </b>
        ) : null}
        <span aria-hidden="true" className="dos-fold-chev" style={{ fontSize: 12, color: MUTED, width: 14, textAlign: "center" }}>
          ▾
        </span>
      </summary>
      <div style={{ paddingBottom: 6 }}>{children}</div>
    </details>
  );
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function EarningsBreakup({ history: allHistory, work: allWork, period, base }: { history: PersonPayHistory; work: TeamMemberWork; period: EarnPeriod; base: string }) {
  /* every figure is summed off the same entries the folds list, so a figure and
     its list cannot disagree */
  const win = periodWindow(period);
  const inWin = (iso: string) => win.startMs == null || new Date(iso).getTime() >= win.startMs;
  const payouts = win.startDay == null ? allHistory.payouts : allHistory.payouts.filter((p) => p.paidOn.slice(0, 10) >= win.startDay!);
  const settledInr = payouts.filter((p) => p.status === "done").reduce((a, p) => a + p.amountInr, 0);
  const transitInr = payouts.filter((p) => p.status !== "done").reduce((a, p) => a + p.amountInr, 0);
  const revenueEntries = allWork.revenueEntries.filter((e) => inWin(e.at));
  const grossInr = revenueEntries.filter((e) => e.kind === "payment").reduce((a, e) => a + e.amountInr, 0);
  const refundedInr = revenueEntries.filter((e) => e.kind === "refund").reduce((a, e) => a + e.amountInr, 0);
  const revenue = grossInr - refundedInr;
  const paid = settledInr + transitInr;
  /* no "owed" term (18 Oct 2026): pay is set when paying */
  const total = revenue - paid;
  const minus = (v: number) => (v > 0 ? `− ${rupees(v)}` : rupees(0));
  const totalWords = total < 0 ? `− ${rupees(-total)}` : rupees(total);
  const totalTint = total > 0 ? GREEN : total < 0 ? "#F87171" : undefined;
  const sep = base.includes("?") ? "&" : "?";
  return (
    <div style={panel} data-testid="team-earnings-breakup">
      <div style={{ ...head, marginBottom: 8 }}>EARNINGS · {win.label.toUpperCase()}</div>
      {/* ALL · DAY · WEEK · MONTH · YEAR — a link, so it is in the URL */}
      <div role="group" aria-label="Period" data-testid="team-period" style={{ ...columnTrack(), marginBottom: 6 }}>
        {EARN_PERIODS.map(([p, label]) => (
          <Link key={p} href={p === "all" ? `${base}${sep}show=stats` : `${base}${sep}show=stats&period=${p}`} replace scroll={false} aria-current={period === p ? "true" : undefined} style={columnTab(period === p)}>
            {label}
          </Link>
        ))}
      </div>

      <Fold title="EARNED FOR THE TEAM" figure={rupees(revenue)} sub={plural(revenueEntries.length, "entry", "entries")} testId="team-fold-revenue">
        {revenueEntries.length === 0 ? (
          <div style={{ fontSize: 11.5, color: SUB }}>Nothing yet.</div>
        ) : (
          revenueEntries.map((e) => (
            <Line
              key={e.id}
              testId={e.kind === "refund" ? "team-revenue-refund" : "team-revenue-entry"}
              label={e.kind === "refund" ? `Refund · ${e.classTitle}` : e.classTitle}
              sub={[e.payerName, e.sessionAt ? sessionWords(e.sessionAt) : null, e.method ? methodWord(e.method) : null].filter(Boolean).join(" · ") || undefined}
              value={e.kind === "refund" ? minus(e.amountInr) : rupees(e.amountInr)}
              tint={e.kind === "refund" ? "#F87171" : undefined}
            />
          ))
        )}
        {refundedInr > 0 ? (
          <div style={{ ...rule, marginTop: 6 }}>
            <Line label="Earned" value={rupees(grossInr)} />
            <Line label="Refunded" value={minus(refundedInr)} />
          </div>
        ) : null}
        <div style={{ fontSize: 10.5, color: MUTED, marginTop: 6, lineHeight: 1.45 }}>Memberships not included.</div>
      </Fold>

      <div style={rule} />
      <Fold title="PAID TO THEM" figure={minus(paid)} sub={`${plural(payouts.length, "payment", "payments")} · listed under Money`} testId="team-fold-paid">
        <Line label="Paid" value={rupees(settledInr)} testId="team-settled" />
        {transitInr > 0 ? <Line label="In transit" value={rupees(transitInr)} /> : null}
      </Fold>

      <div style={{ ...rule, borderTopWidth: 2 }} />
      <Fold title="STUDIO KEEPS" sub="Earned − paid" figure={totalWords} figureTint={totalTint} figureTestId="team-total-figure" testId="team-total-line">
        <Line label="Earned" value={rupees(revenue)} />
        <Line label="Paid to them" value={minus(paid)} />
        <Line label="Studio keeps" value={totalWords} strong tint={totalTint} />
      </Fold>
      {/* ⚠ A CAPPED READ SAYS SO (21 Sep 2026) */}
      {!allHistory.complete || !allWork.complete ? <div style={{ fontSize: 10.5, color: "#F59E0B", marginTop: 8, lineHeight: 1.45 }}>Showing recent payments only — older ones aren&apos;t counted.</div> : null}
    </div>
  );
}
