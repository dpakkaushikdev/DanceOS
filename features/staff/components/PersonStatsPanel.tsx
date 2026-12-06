import type { CSSProperties, ReactNode } from "react";

import { ToolFacts } from "@/components/ui/ToolCard";
import { FigureHead } from "@/components/ui/FigureHead";
import { INK, MUTED, SUB } from "@/lib/design/tokens";
import type { TeamMemberWork } from "@/repositories/teamMemberWork";

/** ONE PERSON'S STATS ON ONE TEAM — what they have taken and assisted here, in
 *  sessions and hours, by month and by style; how full their rooms were and how
 *  many of the people who booked actually came. All of it attendance, never
 *  bookings (Step 25). Lifted out of `TeamMemberPage` (team re-cut T1, 6 Dec
 *  2026) — the Stats column of the relationship page (`/with/person/{id}?as=…`). */

const panel: CSSProperties = { background: "var(--card)", border: "1.5px solid var(--el)", borderRadius: 18, padding: "13px 14px", marginBottom: 12 };
const head: CSSProperties = { fontSize: 10, fontWeight: 900, letterSpacing: 1, color: MUTED };

const pct = (a: number, b: number): number | null => (b > 0 ? Math.round((a / b) * 100) : null);
const pctTint = (p: number | null, good = 75, ok = 50) => (p == null ? undefined : p >= good ? "#22C55E" : p >= ok ? "#F59E0B" : "#F87171");
const hoursWords = (min: number) => {
  const h = min / 60;
  return h === 0 ? "0" : h < 10 ? (Math.round(h * 10) / 10).toString() : String(Math.round(h));
};
const dateWords = (iso: string) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(iso));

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

export function PersonStatsPanel({ work, tint }: { work: TeamMemberWork; tint: string }) {
  const styleMax = Math.max(1, ...work.styles.map((s) => s.n));
  const turnUp = pct(work.dancers, work.booked);
  /* ⚠ ROOM FULL IS BOOKED OVER CAPACITY (4 Oct 2026) — the Classes section's
     bar measures the same thing, so one word means one figure on this page */
  const fill = pct(work.booked, work.seats);
  /* ⚠ THE TOP SECTION SAYS EACH FIGURE ONCE (4 Oct 2026): First class and Last
     class LEAD, as boxes. */
  return (
    <div data-testid="person-stats">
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
    </div>
  );
}
