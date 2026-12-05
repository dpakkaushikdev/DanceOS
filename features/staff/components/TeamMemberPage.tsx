import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";

import { DOS_TOOLS, HueHead } from "@/features/businesses/components/biz-kit";
import { SegmentedPanels } from "@/features/shell/components/SegmentedNav";
import { ToolBody, ToolCard, ToolChip, ToolFacts, ToolHead } from "@/components/ui/ToolCard";
import { columnTab, columnTrack } from "@/components/ui/ColumnTabs";
import { FigureHead } from "@/components/ui/FigureHead";
import { PayHistoryExport } from "./PayHistoryExport";
import { MemberManage } from "./MemberManage";
import { TeamClassesPanel } from "./TeamClassesPanel";
import { MarkFailed, MemberToSettle, VoidPayment } from "./MemberMoney";
import { PayeeRateEditor } from "./PayeeRateEditor";
import { RentReceivedList, type HeldClass } from "./RentReceivedList";
import { PaidCovers } from "@/features/payouts/components/PaidCovers";
import type { PaymentDispute } from "@/repositories/disputes";
import type { BusinessType } from "@/types/business";
import { DOS_UI, GREEN, INK, LILAC, MUTED, SUB } from "@/lib/design/tokens";
import { methodWord } from "@/lib/format/money";
import { KIND_WORD, kindOf } from "@/types/profile";
import { PERIODS, bucketKeyOf, bucketLabelOf, bucketStartIso, type Period } from "@/lib/format/month";
import { MEMBER_LABEL, MEMBER_ROLE_WORD } from "@/types/staff";
import { PAYOUT_METHOD_LABEL, payoutTone, type PersonPayHistory, type PersonPayLedger, type RentPayment } from "@/types/payout";
import type { TeamMember } from "@/repositories/businesses";
import type { TeamMemberWork } from "@/repositories/teamMemberWork";
import type { UpiForPaying } from "@/repositories/profiles";

/** ONE PERSON ON ONE TEAM (3 Oct 2026, the user: *"better designed team history
 *  page according to team member card — should have payment details, artist
 *  stats and performance for that team"*). It was a ledger of payments under a
 *  44px face; it is the team member's own card, opened.
 *
 *  THE SAME THREE BANDS THE CARD ON THE TEAM DESK HAS, then three segments:
 *   · PAYMENTS — every payment with the sessions it covered (29 Sep 2026, the
 *     page's first job, kept whole), now beside what is still OWED, counted by
 *     the pay ledger's own rule;
 *   · STATS — what they have taken and assisted here, in sessions and hours, by
 *     month, by style and class by class;
 *   · PERFORMANCE — how full their rooms were and how many of the people who
 *     booked actually came. All of it attendance, never bookings (Step 25).
 *
 *  ⚠ THIS BUSINESS'S ONLY — what they teach elsewhere is their own record's.
 *  ⚠ The OWNER's alone, re-checked by the route: what somebody is paid is not a
 *  manager's to read (29 Sep 2026). */

const panel: CSSProperties = { background: "var(--card)", border: "1.5px solid var(--el)", borderRadius: 18, padding: "13px 14px", marginBottom: 12 };
const head: CSSProperties = { fontSize: 10, fontWeight: 900, letterSpacing: 1, color: MUTED };

const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;
/** a tab's address under a base that may already carry a query (`/with/…?as=…`) */
export const withShow = (base: string, show: string) => `${base}${base.includes("?") ? "&" : "?"}show=${show}`;
const pct = (a: number, b: number): number | null => (b > 0 ? Math.round((a / b) * 100) : null);
const pctTint = (p: number | null, good = 75, ok = 50) => (p == null ? undefined : p >= good ? "#22C55E" : p >= ok ? "#F59E0B" : "#F87171");
const hoursWords = (min: number) => {
  const h = min / 60;
  return h === 0 ? "0" : h < 10 ? (Math.round(h * 10) / 10).toString() : String(Math.round(h));
};

/* a payout's `paid_on` is a DATE — the ledger's own grammar */
const dayWords = (iso: string): string => {
  if (!iso) return "—";
  const d = new Date(`${iso.slice(0, 10)}T00:00:00+05:30`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
};
const dateWords = (iso: string) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(iso));

const TONE: Record<"done" | "transit" | "held", { word: string; ink: string; ground: string }> = {
  done: { word: "PAID", ink: GREEN, ground: "rgba(34,197,94,.16)" },
  transit: { word: "IN TRANSIT", ink: "#F59E0B", ground: "rgba(245,158,11,.16)" },
  held: { word: "ON HOLD", ink: "#F87171", ground: "rgba(248,113,113,.16)" },
};

function Section({ title, figure, children }: { title: string; figure?: ReactNode; children: ReactNode }) {
  return (
    <div style={panel}>
      <FigureHead margin="0 0 10px" title={<span style={head}>{title}</span>} figure={figure == null ? undefined : <span style={{ ...head, fontVariantNumeric: "tabular-nums" }}>{figure}</span>} />
      {children}
    </div>
  );
}

/** a thin bar, rounded at the data end — the one bar this page draws */
function Bar({ value, max, tint }: { value: number; max: number; tint: string }) {
  const w = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <span aria-hidden="true" style={{ flex: 1, height: 8, borderRadius: 999, background: "var(--el)", overflow: "hidden" }}>
      <span style={{ display: "block", width: `${w}%`, height: "100%", borderRadius: 999, background: tint }} />
    </span>
  );
}

function MonthsChart({ months, tint }: { months: TeamMemberWork["months"]; tint: string }) {
  const max = Math.max(1, ...months.map((m) => m.n));
  return (
    <div role="list" aria-label="Sessions taken in each of the last six months" style={{ display: "flex", alignItems: "flex-end", gap: 8, height: 120, padding: "0 2px" }}>
      {months.map((m) => {
        const h = Math.round((m.n / max) * 84);
        const words = `${m.label}: ${m.n} ${m.n === 1 ? "session" : "sessions"}`;
        return (
          <div key={m.key} role="listitem" title={words} aria-label={words} style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", height: "100%" }}>
            <span style={{ fontSize: 10.5, fontWeight: 900, color: m.n ? INK : MUTED, fontVariantNumeric: "tabular-nums", marginBottom: 4 }}>{m.n}</span>
            <span style={{ width: "100%", maxWidth: 26, height: Math.max(m.n ? 6 : 2, h), borderRadius: "4px 4px 0 0", background: m.n ? tint : "var(--el)" }} />
            <span style={{ fontSize: 9.5, fontWeight: 800, color: SUB, marginTop: 5, borderTop: "1.5px solid var(--el)", width: "100%", textAlign: "center", paddingTop: 4 }}>{m.label}</span>
          </div>
        );
      })}
    </div>
  );
}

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
function EarningsPanel({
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
        <Fold title="NOT PAID YET" sub="Listed under To pay" testId="team-fold-to-settle">
          {work.owedEntries.length === 0 ? (
            <div style={{ fontSize: 11.5, color: SUB }}>Everything is paid.</div>
          ) : (
            /* To pay is the first section of this same column now (28 Oct 2026) */
            <a href="#member-money-to-pay" style={{ fontSize: 11.5, fontWeight: 800, color: tint }}>
              Up to To pay ›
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

/* ── STATS ───────────────────────────────────────────────────────────── */
function StatsPanel({ work, tint }: { work: TeamMemberWork; tint: string }) {
  const styleMax = Math.max(1, ...work.styles.map((s) => s.n));
  const turnUp = pct(work.dancers, work.booked);
  /* ⚠ ROOM FULL IS BOOKED OVER CAPACITY (4 Oct 2026) — the Classes section's
     bar measures the same thing, so one word means one figure on this page */
  const fill = pct(work.booked, work.seats);
  /* ⚠ THE TOP SECTION SAYS EACH FIGURE ONCE (4 Oct 2026, the user: "stats- top
     section should not have repeated figures, first class and last class
     mentioned in top part of stats"). Gone: Dancers in (the card above says
     it), the class and style counts (the Classes section and the style list
     below are those), Per session and Visits each (the same dancers, divided).
     First class and Last class LEAD, as boxes. */
  return (
    <>
      <div style={panel}>
        <ToolFacts
          tint={tint}
          items={[
            { label: "First class", value: work.firstAt ? dateWords(work.firstAt) : "—", testId: "team-first-class" },
            { label: "Last class", value: work.lastAt ? dateWords(work.lastAt) : "—", testId: "team-last-class" },
          ]}
        />
        <ToolFacts
          tint={tint}
          style={{ marginTop: 6 }}
          items={[
            { label: "Took", value: work.taught, testId: "team-taught" },
            { label: "Assisted", value: work.assisted, testId: "team-assisted" },
            { label: "Hours", value: hoursWords(work.minutes) },
          ]}
        />
        <ToolFacts
          tint={tint}
          style={{ marginTop: 6 }}
          items={[
            { label: "People", value: work.distinctDancers },
            { label: "Turn-up", value: turnUp == null ? "—" : `${turnUp}%`, tint: pctTint(turnUp) },
            { label: "Room full", value: fill == null ? "—" : `${fill}%`, tint: pctTint(fill, 70, 40) },
          ]}
        />
      </div>

      <Section title="LAST 6 MONTHS" figure={work.months.reduce((s, m) => s + m.n, 0)}>
        <MonthsChart months={work.months} tint={tint} />
      </Section>

      <Section title="WHAT THEY TEACH HERE" figure={work.styles.length}>
        {work.styles.length === 0 ? (
          <div style={{ fontSize: 11.5, color: SUB }}>Nothing yet.</div>
        ) : (
          work.styles.map((s) => (
            <div key={s.style} style={{ display: "flex", alignItems: "center", gap: 10, padding: "5px 0" }}>
              <span style={{ width: 92, flexShrink: 0, fontSize: 12, fontWeight: 800, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.style}</span>
              <Bar value={s.n} max={styleMax} tint={tint} />
              <span style={{ flexShrink: 0, minWidth: 64, textAlign: "right", fontSize: 11, color: SUB, fontVariantNumeric: "tabular-nums" }}>
                {s.n} {s.n === 1 ? "session" : "sessions"}
              </span>
            </div>
          ))
        )}
      </Section>
    </>
  );
}

/* ⚠ THREE COLUMNS — MONEY · CLASSES · STATS (28 Oct 2026, batch 4). Money holds
   To pay, Paid and Rent as sections of one column, no second tab row; every old
   `?show=` (settle, earnings, paid, payments, rent) lands on Money in the route. */
export type TeamMemberShow = "money" | "stats" | "classes";

/** A sub-section head inside the Money column. */
function MoneyHead({ id, title }: { id: string; title: string }) {
  return (
    <h2 id={id} style={{ margin: "14px 2px 8px", fontSize: 11, fontWeight: 900, letterSpacing: ".08em", color: SUB, scrollMarginTop: "calc(var(--dos-top) + 12px)" }}>
      {title}
    </h2>
  );
}

export function TeamMemberPage({
  businessId,
  businessName,
  businessType,
  member,
  history,
  work,
  ledger,
  upi = null,
  rent,
  show,
  period = "all",
  meUserId,
  principalOwnerId,
  disputes = {},
  guestWord = null,
  base: baseHref,
}: {
  /** where the tabs point — "You & {name}" (money re-cut part 6) */
  base?: string;
  /** PERSON DETAIL (30 Nov 2026): somebody with work here who holds no seat — a
   *  guest artist, an outside assistant, the enquiry team. Their word replaces
   *  the role on the eyebrow and there is no seat to manage. */
  guestWord?: string | null;
  /** the latest dispute per entry on this person's payments and rent (19 Oct 2026) */
  disputes?: Record<string, PaymentDispute>;
  /** their UPI id for paying — the Pay sheet's "Pay by UPI" (2 Nov 2026), with
   *  the name at the bank and whether Cashfree confirmed it (6 Nov 2026) */
  upi?: UpiForPaying | null;
  businessId: string;
  businessName: string;
  businessType: BusinessType;
  member: TeamMember;
  history: PersonPayHistory;
  work: TeamMemberWork;
  /** this person's row of the business's pay ledger — what the To settle column lists */
  ledger: Pick<PersonPayLedger, "unpaid" | "unpaidEnquiries"> | null;
  /** rent this person's artist page paid this studio, grouped by page — the Rent
   *  column, drawn only when there is some (19 Oct 2026) */
  rent: Array<{ payerName: string; payments: RentPayment[]; classes?: HeldClass[] }>;
  show: TeamMemberShow;
  period?: EarnPeriod;
  meUserId: string;
  principalOwnerId: string | null;
}) {
  const L = MEMBER_LABEL[member.role];
  /* ⚠ THE PAGE WEARS THE TEAM TOOL'S COLOUR (4 Oct 2026, the user: "all team
     member cards and member detail pages should have Team member color theme
     cards and buttons") — the role keeps its own colour on the eyebrow alone */
  const tint = DOS_TOOLS.team.c;
  const base = baseHref ?? `/with/person/${member.userId}?as=${businessId}`;
  /* THE TEAM MEMBER'S OWN CARD, OPENED — the same three bands as their card on
     the Team desk, so the press and the page read as one object */
  const top = (
    <>
      {/* ⚠ NOTHING BETWEEN THE HEADING AND THE CARD (4 Oct 2026, the user) */}
      {/* the heading is the PERSON's name (28 Oct 2026 — a page about one person
          is headed by who it is about, in the one heading standard) */}
      <HueHead title={member.name} color={tint} bottom="12px" />
      {/* no bold line on the left (4 Oct 2026) */}
      <ToolCard testId="team-member">
        <ToolHead
          tint={tint}
          eyebrowTint={L.colour}
          name={member.name}
          photoPath={member.avatarPath}
          href={`/person/${member.userId}`}
          hrefLabel={`${member.name} — their profile`}
          eyebrow={`${guestWord ?? MEMBER_ROLE_WORD[member.role]} · ${KIND_WORD[kindOf(member.isArtist)]}`}
          /* the city alone, like the Team desk's own card (4 Oct 2026, the user:
             "remove dance style from under artist name in team detail page") */
          sub={member.city || null}
          size={64}
          /* ⚠ MANAGE IS A PILL ON THE TOP RIGHT HERE (4 Oct 2026, the user:
             "Remove manage button from card and shift inside history page on
             top right as a pill") — their role, their permissions, Remove */
          right={guestWord ? undefined : <MemberManage businessId={businessId} businessType={businessType} member={member} meUserId={meUserId} principalOwnerId={principalOwnerId} tint={tint} />}
        />
        <ToolBody>
          {/* ⚠ CLASSES, NOT SESSIONS (4 Oct 2026): Took and Assisted under Stats
              add up to the sessions, so the card says the one thing nothing
              below repeats. ⚠ NO PAID TILE (19 Oct 2026, the user: "make sure
              things aren't repeated") — the Paid column's key stats say it */}
          <ToolFacts
            tint={tint}
            items={[
              { label: work.classes.length === 1 ? "Class" : "Classes", value: work.classes.length, testId: "team-class-count" },
              { label: "Students", value: work.dancers, testId: "team-dancers" },
            ]}
          />
        </ToolBody>
        {/* ⚠ NO PROFILE, NO BACK TO THE TEAM (4 Oct 2026, the user) — the face and
            the name above are the door to their profile, and back is back */}
      </ToolCard>
    </>
  );
  return (
    <div style={{ background: LILAC, color: INK, maxWidth: 430, margin: "0 auto", fontFamily: DOS_UI, minHeight: "100dvh", padding: "12px var(--dos-gutter) 40px", boxSizing: "border-box" }}>
      {/* ⚠ NO COUNTERS ON THE COLUMNS (4 Oct 2026, the user: "columns should not
          have counters") */}
      <SegmentedPanels
        key={show}
        initial={show}
        label="Show"
        sections
        top={top}
        /* MONEY · CLASSES · STATS (28 Oct 2026, batch 4) — To pay, Paid and Rent
           are sections of the Money column, in that order. The page opens on
           Money (the route's default). */
        segments={[
          /* "Pay & records" since part 6: the tabs switch in place, so this one must
             name the column it shows — "You & {name}" (the money view) is the link
             above the page, and the Team card's own door */
          { key: "money", href: withShow(base, "payments"), label: "Pay & records", aria: `${member.name}'s pay and payment records here` },
          { key: "classes", href: withShow(base, "classes"), label: "Classes", aria: `${member.name}'s classes here` },
          { key: "stats", href: withShow(base, "stats"), label: "Stats", aria: `${member.name}'s stats here` },
        ]}
        panels={[
          {
            key: "money",
            node: (
              <div data-testid="member-money">
                <MoneyHead id="member-money-to-pay" title="TO PAY" />
                {/* ⚠ mounted first, so `?pay=1` still opens its sheet (C178) */}
                <PayeeRateEditor businessId={businessId} userId={member.userId} name={member.name} rateInr={member.payPerSessionInr ?? 0} tint={tint} />
                <MemberToSettle businessId={businessId} person={{ userId: member.userId, name: member.name, avatarPath: member.avatarPath }} ledger={ledger} upi={upi} tint={tint} rateInr={member.payPerSessionInr ?? 0} />
                <MoneyHead id="member-money-paid" title="PAID" />
                <EarningsPanel history={history} work={work} personName={member.name} businessName={businessName} tint={tint} period={period} base={base} disputes={disputes} />
                {rent.length > 0 ? (
                  <>
                    <MoneyHead id="member-money-rent" title="RENT" />
                    <div data-testid="member-rent">
                      {rent.map((r) => (
                        <RentReceivedList key={r.payerName} payments={r.payments} payerName={r.payerName} disputes={disputes} classes={r.classes} venueBusinessId={businessId} />
                      ))}
                    </div>
                  </>
                ) : null}
              </div>
            ),
          },
          {
            key: "classes",
            node: <TeamClassesPanel classes={work.classes} tint={tint} memberName={member.name} businessName={businessName} isStudio={businessType === "studio"} />,
          },
          { key: "stats", node: <StatsPanel work={work} tint={tint} /> },
        ]}
      />
    </div>
  );
}
