import type { CSSProperties, ReactNode } from "react";

import { ToolChip, ToolFacts } from "@/components/ui/ToolCard";
import { FigureHead } from "@/components/ui/FigureHead";
import { TeamClassesPanel } from "./TeamClassesPanel";
import { PracticeCard } from "@/features/crews/components/practice-card";
import { splitPractices, PRACTICE_HEAD } from "@/features/crews/practiceSplit";
import { GREEN, MUTED, SUB } from "@/lib/design/tokens";
import { enquiryTypeOf, type EnquiryJobAsk } from "@/types/enquiry";
import type { TeamMemberWork } from "@/repositories/teamMemberWork";
import type { CrewPractice } from "@/types/crewPractice";

/* TEAM RE-CUT T4 (6 Dec 2026): was `OtherTeamDetail.tsx`; its pages are gone and
   these are the relationship page's (`PartyPage`) Classes / Stats / Practices
   columns for a team or crew somebody else runs. */
/** YOUR OWN WORK WITH A TEAM SOMEBODY ELSE RUNS (19 Oct 2026, the user: "other
 *  team cards in team should also have a detail page which shows work done for
 *  that particular crew, artist and studio", then "handle team detail pages better
 *  with everything inside that … everything will be managed from there under right
 *  columns", and "make sure things aren't repeated in this section").
 *
 *  The owner's Member Detail page turned round: the team's card on top — WHO it is
 *  and your seat, no figures, because every figure lives in exactly one column —
 *  then a column per part of the relationship.
 *
 *  ⚠ WHAT IT CAN AND CANNOT SAY, SAID ON THE PAGE. A member reads the business's
 *  classes, sessions and their own payouts; it reads the business's attendance
 *  only where it runs that class's register, and its takings not at all (R79). So
 *  "checked in" is counted where readable and said so, and there is no revenue. */

const panel: CSSProperties = { background: "var(--card)", border: "1.5px solid var(--el)", borderRadius: 18, padding: "13px 14px", marginBottom: 12 };
const head: CSSProperties = { fontSize: 10, fontWeight: 900, letterSpacing: 1, color: MUTED };

const dateWords = (iso: string) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(iso));
const hoursWords = (min: number) => {
  const h = min / 60;
  return h === 0 ? "0" : h < 10 ? (Math.round(h * 10) / 10).toString() : String(Math.round(h));
};

function Section({ title, figure, testId, children }: { title: string; figure?: ReactNode; testId?: string; children: ReactNode }) {
  return (
    <div style={panel} data-testid={testId}>
      <FigureHead margin="0 0 10px" title={<span style={head}>{title}</span>} figure={figure == null ? undefined : <span style={{ ...head, fontVariantNumeric: "tabular-nums" }}>{figure}</span>} />
      {children}
    </div>
  );
}

/* ── A STUDIO'S OR AN ARTIST'S TEAM ─────────────────────────────────────── */

/* ⚠ TEAM RE-CUT T1 (6 Dec 2026): the pages (`OtherBusinessDetail`,
   `OtherCrewDetail`) are gone — the relationship page (`PartyPage`, drawn by
   `/with/business/{id}` and `/with/crew/{id}`) wears the header, and these are
   its columns. The old Paid column is the Money column's list now. */

export function OtherBusinessClassesPanel({
  work,
  jobs,
  tint,
  name,
  meName,
  isStudio,
}: {
  work: TeamMemberWork;
  /** the enquiry jobs this business put you on */
  jobs: EnquiryJobAsk[];
  tint: string;
  name: string;
  meName: string;
  isStudio: boolean;
}) {
  const confirmedJobs = jobs.filter((j) => j.status === "confirmed");
  return (
    <div data-testid="other-detail-classes">
      <TeamClassesPanel classes={work.classes} tint={tint} memberName={meName || "you"} businessName={name} isStudio={isStudio} />
      {jobs.length > 0 ? (
        <Section title="ENQUIRIES YOU WORK ON" figure={confirmedJobs.length} testId="other-detail-enquiries">
          {jobs.map((j) => {
            const label = (j.typeKey ? enquiryTypeOf(j.typeKey)?.label : null) ?? "Enquiry";
            return (
              <div key={j.id} data-testid="other-detail-enquiry" style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 0", borderTop: "1.5px solid var(--el)" }}>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block", fontSize: 12.5, fontWeight: 900 }}>{label}</span>
                  <span style={{ display: "block", fontSize: 10.5, color: SUB, marginTop: 1 }}>
                    {[j.kind === "team" ? "Team" : "Participant", j.role, j.firstDate ? dateWords(`${j.firstDate}T00:00:00+05:30`) : null].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <ToolChip word={j.status === "asked" ? "ASKED" : "ON IT"} fg={j.status === "asked" ? "#B45309" : GREEN} bg={j.status === "asked" ? "#F59E0B22" : "#22C55E22"} />
              </div>
            );
          })}
        </Section>
      ) : null}
    </div>
  );
}

export function OtherBusinessStatsPanel({ work, tint }: { work: TeamMemberWork; tint: string }) {
  return (
    <div data-testid="other-detail-stats">
      {/* ⚠ No money here — that is the Money column's, said once */}
      <div style={panel}>
        {/* ⚠ FOUR TILES, NOT SEVEN (28 Oct 2026, the design pass) — the
            dates and what is still to come are one quiet line under them */}
        <ToolFacts
          tint={tint}
          items={[
            { label: "Took", value: work.taught },
            { label: "Assisted", value: work.assisted },
            { label: "Hours", value: hoursWords(work.minutes) },
            { label: "Checked in", value: work.dancers, testId: "other-detail-checked-in" },
          ]}
        />
        <div style={{ fontSize: 10.5, color: SUB, marginTop: 8, lineHeight: 1.45 }}>
          {[work.firstAt ? `First class ${dateWords(work.firstAt)}` : null, work.lastAt ? `last ${dateWords(work.lastAt)}` : null, work.upcoming ? `${work.upcoming} to come` : null].filter(Boolean).join(" · ") || "No classes yet."}
        </div>
        <div style={{ fontSize: 10.5, color: MUTED, marginTop: 8, lineHeight: 1.45 }}>Checked in counts only the classes whose register you can open.</div>
        {!work.complete ? <div style={{ fontSize: 10.5, color: "#F59E0B", marginTop: 4 }}>Counting the latest rows only — the figures may be short.</div> : null}
      </div>
      {work.styles.length > 0 ? (
        <Section title="WHAT YOU TEACH HERE" figure={work.styles.length}>
          {work.styles.map((s) => (
            <div key={s.style} style={{ display: "flex", alignItems: "baseline", gap: 10, padding: "4px 0" }}>
              <span style={{ flex: 1, minWidth: 0, fontSize: 12, fontWeight: 800, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.style}</span>
              <span style={{ flexShrink: 0, fontSize: 11, color: SUB, fontVariantNumeric: "tabular-nums" }}>
                {s.n} {s.n === 1 ? "session" : "sessions"}
              </span>
            </div>
          ))}
        </Section>
      ) : null}
    </div>
  );
}

/* ── A CREW YOU ARE IN ──────────────────────────────────────────────────── */

export function CrewPracticesPanel({ practices, checkedIn, now }: { practices: CrewPractice[]; checkedIn: Set<string>; now: number }) {
  const { coming, over } = splitPractices(practices, now);
  const foot = (id: string) => (
    <div style={{ padding: "0 14px 12px", fontSize: 11, fontWeight: 900, color: checkedIn.has(id) ? GREEN : SUB }} data-testid="other-detail-practice-in">
      {checkedIn.has(id) ? "✓ You were checked in" : "Not checked in"}
    </div>
  );
  return (
    <div data-testid="other-detail-practices">
      <div style={PRACTICE_HEAD}>Coming up · {coming.length}</div>
      {coming.length === 0 ? <div style={{ fontSize: 11.5, color: SUB, padding: "0 2px 6px" }}>Nothing arranged yet.</div> : coming.map((p) => <PracticeCard key={p.id} practice={p} now={now} />)}
      <div style={PRACTICE_HEAD}>Over · {over.length}</div>
      {over.length === 0 ? (
        <div style={{ fontSize: 11.5, color: SUB, padding: "0 2px 6px" }}>No practice has happened yet.</div>
      ) : (
        over.map((p) => <PracticeCard key={p.id} practice={p} now={now} foot={p.status === "cancelled" ? null : foot(p.id)} />)
      )}
    </div>
  );
}

export function CrewStatsPanel({ practices, checkedIn, now, tint }: { practices: CrewPractice[]; checkedIn: Set<string>; now: number; tint: string }) {
  const { over } = splitPractices(practices, now);
  const held = over.filter((p) => p.status !== "cancelled");
  const attended = held.filter((p) => checkedIn.has(p.id)).length;
  return (
    <div data-testid="other-detail-stats" style={panel}>
      <ToolFacts
        tint={tint}
        items={[
          { label: "Held", value: held.length },
          { label: "You came", value: attended, testId: "other-detail-attended" },
          { label: "Turn-up", value: held.length ? `${Math.round((attended / held.length) * 100)}%` : "—" },
        ]}
      />
      <div style={{ fontSize: 10.5, color: MUTED, marginTop: 8, lineHeight: 1.45 }}>A practice called off is not counted.</div>
    </div>
  );
}
