import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";

import { ToolChip, ToolFacts } from "@/components/ui/ToolCard";
import { columnTab, columnTrack } from "@/components/ui/ColumnTabs";
import { PayHistoryExport } from "./PayHistoryExport";
import { MarkFailed, VoidPayment } from "./MemberMoney";
import { PaidCovers } from "@/features/payouts/components/PaidCovers";
import type { PaymentDispute } from "@/repositories/disputes";
import { GREEN, INK, MUTED, SUB } from "@/lib/design/tokens";
import { methodWord } from "@/lib/format/money";
import { PERIODS, bucketKeyOf, bucketLabelOf, bucketStartIso, type Period } from "@/lib/format/month";
import { PAYOUT_METHOD_LABEL, payoutTone, type PersonPayHistory } from "@/types/payout";
import type { TeamMemberWork } from "@/repositories/teamMemberWork";

/** WHAT ONE PERSON IS PAID ON ONE TEAM — the old person page's money column
 *  (3 Oct 2026 → 28 Oct 2026), its statement and every payment with the sessions
 *  it covered.
 *
 *  ⚠ TEAM RE-CUT T1 (6 Dec 2026): the page itself (`TeamMemberPage`) is gone —
 *  the relationship page (`features/money/components/PartyPage.tsx`, drawn by
 *  `/with/person/{id}?as={business}`) is the person's page, and its Stats column
 *  is `PersonStatsPanel`. What is left here is `EarningsPanel`, drawn under the
 *  Money column until T2 makes Money one list and moves the breakup to Stats.
 *
 *  ⚠ THIS BUSINESS'S ONLY — what they teach elsewhere is their own record's.
 *  ⚠ The OWNER's alone, re-checked by the route: what somebody is paid is not a
 *  manager's to read (29 Sep 2026). */

const panel: CSSProperties = { background: "var(--card)", border: "1.5px solid var(--el)", borderRadius: 18, padding: "13px 14px", marginBottom: 12 };
const head: CSSProperties = { fontSize: 10, fontWeight: 900, letterSpacing: 1, color: MUTED };

const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;
/** a tab's address under a base that may already carry a query (`/with/…?as=…`) */
export const withShow = (base: string, show: string) => `${base}${base.includes("?") ? "&" : "?"}show=${show}`;

/* a payout's `paid_on` is a DATE — the ledger's own grammar */
const dayWords = (iso: string): string => {
  if (!iso) return "—";
  const d = new Date(`${iso.slice(0, 10)}T00:00:00+05:30`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
};

const TONE: Record<"done" | "transit" | "held", { word: string; ink: string; ground: string }> = {
  done: { word: "PAID", ink: GREEN, ground: "rgba(34,197,94,.16)" },
  transit: { word: "IN TRANSIT", ink: "#F59E0B", ground: "rgba(245,158,11,.16)" },
  held: { word: "ON HOLD", ink: "#F87171", ground: "rgba(248,113,113,.16)" },
};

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

const rule: CSSProperties = { borderTop: "1.5px solid var(--el)", margin: "8px 0 2px" };

/** ⚠ ONE SECTION OF THE STATEMENT, FOLDED (4 Oct 2026, the user: "Earnings all
 *  section I mentioned should be collapsible with entries for it"). Closed by
 *  default, like every class group on this page; the head carries the section's
 *  figure and how many entries are behind it, so the statement still reads at a
 *  glance with every section shut. A native `<details>`, so it needs no state. */
/* ⚠ AND EVERY OTHER SECTION OF THE EARNINGS COLUMN FOLDS TOO (4 Oct 2026, the
   user: "all sections in earnings should be collapsible … for team member
   detail") — the key stats and the total included. `sub` replaces the count
   line where a section has no entries to count; `open` is for the key stats
   alone, which are the summary the column opens on. */
function Fold({
  title,
  figure,
  count,
  noun,
  sub,
  open,
  figureTint,
  figureTestId,
  testId,
  children,
}: {
  title: string;
  figure?: string;
  count?: number;
  noun?: [string, string];
  sub?: string;
  open?: boolean;
  figureTint?: string;
  figureTestId?: string;
  testId: string;
  children: ReactNode;
}) {
  const line = sub ?? (count != null && noun ? `${count} ${count === 1 ? noun[0] : noun[1]}` : null);
  return (
    <details data-testid={testId} className="dos-fold" open={open}>
      <summary aria-label={[title, figure, line].filter(Boolean).join(" — ")} style={{ listStyle: "none", cursor: "pointer", display: "flex", alignItems: "center", gap: 8, padding: "8px 0" }}>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ ...head, display: "block" }}>{title}</span>
          {line ? <span style={{ display: "block", fontSize: 10.5, color: SUB, marginTop: 2 }}>{line}</span> : null}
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

/* the short date the folds print — "2 Oct", IST, no year, no hour */
const sessionWords = (iso: string | null) => (iso ? new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }).format(new Date(iso)) : "");

/* ── THE PERIOD (4 Oct 2026, the user: "there should be a time period filter
   above the stats boxes in earnings and a part of that section") ─────────
   The main Earnings desk's own words (Day · Week · Month · Year = the CURRENT
   one, IST) plus All, in the URL as `?period=`. A payment and a refund fall in
   the period they MOVED, a payout on its `paid_on` day, an owed session on the
   day it ran. ⚠ The clock is read in a module-level helper (react-hooks/purity). */
export type EarnPeriod = "all" | Period;
const EARN_PERIODS: ReadonlyArray<readonly [EarnPeriod, string]> = [["all", "All"], ...PERIODS];
export const parseEarnPeriod = (v: string | undefined): EarnPeriod => (v === "day" || v === "week" || v === "month" || v === "year" ? v : "all");
function periodWindow(period: EarnPeriod): { startMs: number | null; startDay: string | null; label: string } {
  if (period === "all") return { startMs: null, startDay: null, label: "All time" };
  const key = bucketKeyOf(new Date().toISOString(), period);
  const startIso = bucketStartIso(key, period);
  return { startMs: new Date(startIso).getTime(), startDay: startIso.slice(0, 10), label: bucketLabelOf(key, period) };
}

/* ── EARNINGS ─────────────────────────────────────────────────────────── */
/** ⚠ WHAT THIS PERSON EARNS THE TEAM (4 Oct 2026, the user: "Team member detail
 *  payment section should be renamed as Earnings — should show key stats on top
 *  and give break up first revenue for the team then break up of what was paid
 *  to them and what is still owed by them — whatever left is the Total
 *  earnings"). One statement, in that order:
 *    REVENUE  — what came in on the sessions they took here, less refunds
 *    − PAID TO THEM  — every payment recorded to them, settled and in transit
 *    − STILL OWED  — sessions taken and not paid yet, at each class's rate
 *    = TOTAL EARNINGS  — what is left for the team.
 *  ⚠ "Paid" is every payment to them on this team, including an amount recorded
 *  against no session (R35) — that is money out for them, so it comes off. */
export function EarningsPanel({
  history: allHistory,
  work: allWork,
  personName,
  businessName,
  tint,
  period,
  base,
  disputes,
}: {
  disputes: Record<string, PaymentDispute>;
  history: PersonPayHistory;
  work: TeamMemberWork;
  personName: string;
  businessName: string;
  tint: string;
  period: EarnPeriod;
  base: string;
}) {
  /* the statement, narrowed to the period — every figure is summed off the same
     entries the sections list, so a figure and its list cannot disagree */
  const win = periodWindow(period);
  const inWin = (iso: string) => win.startMs == null || new Date(iso).getTime() >= win.startMs;
  const payoutsIn = win.startDay == null ? allHistory.payouts : allHistory.payouts.filter((p) => p.paidOn.slice(0, 10) >= win.startDay!);
  const history: PersonPayHistory =
    period === "all"
      ? allHistory
      : {
          ...allHistory,
          payouts: payoutsIn,
          paidInr: payoutsIn.filter((p) => p.status === "done").reduce((a, p) => a + p.amountInr, 0),
          pendingInr: payoutsIn.filter((p) => p.status !== "done").reduce((a, p) => a + p.amountInr, 0),
        };
  const revIn = allWork.revenueEntries.filter((e) => inWin(e.at));
  const owedIn = allWork.owedEntries.filter((e) => inWin(e.startsAt));
  const work: TeamMemberWork =
    period === "all"
      ? allWork
      : {
          ...allWork,
          revenueEntries: revIn,
          owedEntries: owedIn,
          revenueGrossInr: revIn.filter((e) => e.kind === "payment").reduce((a, e) => a + e.amountInr, 0),
          revenueRefundedInr: revIn.filter((e) => e.kind === "refund").reduce((a, e) => a + e.amountInr, 0),
          owedInr: 0,
          owedSessions: owedIn.length,
        };
  const last = history.payouts[0]?.paidOn ?? null;
  const revenue = work.revenueGrossInr - work.revenueRefundedInr;
  const paid = history.paidInr + history.pendingInr;
  /* no "owed" term (18 Oct 2026): pay is set when paying, so nothing is owed in rupees until it is */
  const total = revenue - paid;
  const minus = (v: number) => (v > 0 ? `− ${rupees(v)}` : rupees(0));
  const totalWords = total < 0 ? `− ${rupees(-total)}` : rupees(total);
  const totalTint = total > 0 ? GREEN : total < 0 ? "#F87171" : undefined;
  const settledCount = history.payouts.filter((p) => payoutTone(p.status) === "done").length;
  return (
    <>
      {/* KEY STATS — the four figures of the statement, then the ledger's own;
          folded like the rest, and the one section that starts OPEN */}
      <div style={{ ...panel, padding: "5px 14px" }}>
        <Fold title="KEY STATS" sub={win.label} open testId="team-fold-stats">
        {/* ALL · DAY · WEEK · MONTH · YEAR — a link, so it is in the URL */}
        {/* the app's one column look (`ColumnTabs`, 11 Oct 2026) — five short
            words fit one line, so this one does not wrap */}
        <div role="group" aria-label="Period" data-testid="team-period" style={{ ...columnTrack(), marginBottom: 10 }}>
          {EARN_PERIODS.map(([p, label]) => {
            const on = period === p;
            return (
              <Link
                key={p}
                /* `show=payments` — the money COLUMN; `show=money` is "You & {name}" since part 6 */
                href={p === "all" ? withShow(base, "payments") : `${withShow(base, "payments")}&period=${p}`}
                replace
                scroll={false}
                aria-current={on ? "true" : undefined}
                style={columnTab(on)}
              >
                {label}
              </Link>
            );
          })}
        </div>
        {/* ⚠ TWO TILES, NOT SIX (28 Oct 2026, the design pass: eight number tiles
            on one screen cut to the four that matter — the card's Classes and
            Students, and these two). Earned and Studio keeps are the folds'
            own figures below; the payment count and the last date are on the
            Paid fold's lines. */}
        <ToolFacts
          tint={tint}
          items={[
            { label: "Paid them", value: rupees(paid), testId: "team-paid" },
            { label: "To pay", value: work.owedEntries.length, tint: work.owedEntries.length > 0 ? "#F59E0B" : undefined, testId: "team-to-settle" },
          ]}
        />
        {last ? <div style={{ fontSize: 10.5, color: SUB, marginTop: 6 }}>Last paid {dayWords(last).replace(/ \d{4}$/, "")}</div> : null}
        {/* ⚠ A CAPPED READ SAYS SO (21 Sep 2026) */}
        {!history.complete || !work.complete ? <div style={{ fontSize: 10.5, color: "#F59E0B", marginTop: 8, lineHeight: 1.45 }}>Showing recent payments only — older ones aren&apos;t counted.</div> : null}
        </Fold>
      </div>

      {/* THE BREAKUP, in the user's own order — each section folded onto its
          entries (4 Oct 2026), the total folded onto its own sum */}
      <div style={panel} data-testid="team-earnings-breakup">
        <Fold title="EARNED FOR THE TEAM" figure={rupees(revenue)} count={work.revenueEntries.length} noun={["entry", "entries"]} testId="team-fold-revenue">
          {work.revenueEntries.length === 0 ? (
            <div style={{ fontSize: 11.5, color: SUB }}>Nothing yet.</div>
          ) : (
            work.revenueEntries.map((e) => (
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
          {work.revenueRefundedInr > 0 ? (
            <div style={{ ...rule, marginTop: 6 }}>
              <Line label="Earned" value={rupees(work.revenueGrossInr)} />
              <Line label="Refunded" value={minus(work.revenueRefundedInr)} />
            </div>
          ) : null}
          <div style={{ fontSize: 10.5, color: MUTED, marginTop: 6, lineHeight: 1.45 }}>Memberships not included.</div>
        </Fold>

        <div style={rule} />
        <Fold title="PAID TO THEM" figure={minus(paid)} count={history.payouts.length} noun={["payment", "payments"]} testId="team-fold-paid">
          {history.payouts.length === 0 ? (
            <div style={{ fontSize: 11.5, color: SUB, lineHeight: 1.5 }}>
              Nothing paid yet.
            </div>
          ) : (
            <>
              <Line label="Paid" sub={`${settledCount} of ${history.payouts.length} ${history.payouts.length === 1 ? "payment" : "payments"}`} value={rupees(history.paidInr)} testId="team-settled" />
              {history.pendingInr > 0 ? <Line label="In transit" value={rupees(history.pendingInr)} /> : null}
              {history.payouts.map((p) => {
                const tone = TONE[payoutTone(p.status)];
                return (
                  <div key={p.id} data-testid="team-payment" style={{ borderTop: "1.5px solid var(--el)", marginTop: 6, paddingTop: 8 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <b style={{ display: "block", fontSize: 14, fontWeight: 900, color: INK, fontVariantNumeric: "tabular-nums" }}>{rupees(p.amountInr)}</b>
                        <span style={{ display: "block", fontSize: 10.5, color: SUB, marginTop: 1 }}>
                          {dayWords(p.paidOn).replace(/ \d{4}$/, "")} · {PAYOUT_METHOD_LABEL[p.method]}
                        </span>
                      </span>
                      <ToolChip word={tone.word} fg={tone.ink} bg={tone.ground} />
                      <VoidPayment payoutId={p.id} amountWords={rupees(p.amountInr)} />
                    </div>
                    {p.status === "in_transit" || p.status === "on_hold" ? <MarkFailed payoutId={p.id} /> : null}
                    {p.providerRef ? <div style={{ fontSize: 10.5, color: SUB, marginTop: 3 }}>Reference {p.providerRef}</div> : null}
                    {p.note ? <div style={{ fontSize: 12, marginTop: 5 }}>{p.note}</div> : null}
                    {/* WHAT IT COVERED — the half the desk's card only counts */}
                    {p.sessions.length > 0 || p.enquiries.length > 0 ? (
                      <div style={{ marginTop: 6 }}>
                        <PaidCovers
                          sessions={p.sessions}
                          enquiries={p.enquiries}
                          dispute={{ side: "payer", of: "payout", paymentId: p.id, amountInr: p.amountInr, byTarget: disputes }}
                        />
                      </div>
                    ) : (
                      /* ⚠ NOT AN EMPTY LIST — `record_team_payment` writes a payout with
                         no session lines ON PURPOSE (19 Sep 2026, R35) */
                      <>
                        <div style={{ fontSize: 10.5, color: SUB, marginTop: 5 }}>Not against sessions.</div>
                        <PaidCovers sessions={[]} dispute={{ side: "payer", of: "payout", paymentId: p.id, amountInr: p.amountInr, byTarget: disputes }} />
                      </>
                    )}
                  </div>
                );
              })}
            </>
          )}
        </Fold>

        <div style={rule} />
        {/* NOT SETTLED YET — sessions no payment covers, with no amount: what
            they are worth is decided when the studio pays (Pay on the Team desk) */}
        {/* ⚠ LISTED ONCE (19 Oct 2026, the user: "make sure things aren't
            repeated") — the sessions themselves are the To settle column's, with
            the Pay button beside them; this fold only points there */}
        <Fold title="NOT PAID YET" sub="Pay lists them" testId="team-fold-to-settle">
          {work.owedEntries.length === 0 ? (
            <div style={{ fontSize: 11.5, color: SUB }}>Everything is paid.</div>
          ) : (
            /* the one Pay heads this same column (team re-cut T1) */
            <a href="#party-money" style={{ fontSize: 11.5, fontWeight: 800, color: tint }}>
              Up to Pay ›
            </a>
          )}
        </Fold>

        <div style={{ ...rule, borderTopWidth: 2 }} />
        {/* the total folds onto its own arithmetic */}
        <Fold title="STUDIO KEEPS" sub="Earned − paid" figure={totalWords} figureTint={totalTint} figureTestId="team-total-figure" testId="team-total-line">
          <Line label="Earned" value={rupees(revenue)} />
          <Line label="Paid to them" value={minus(paid)} />
          <Line label="Studio keeps" value={totalWords} strong tint={totalTint} />
        </Fold>
      </div>

      {/* one line per SESSION — the only screen that knows which (29 Sep 2026) */}
      <PayHistoryExport personName={personName} businessName={businessName} payouts={history.payouts} />
    </>
  );
}
