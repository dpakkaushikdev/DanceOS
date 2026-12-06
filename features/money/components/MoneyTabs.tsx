import type { ReactNode } from "react";
import Link from "next/link";
import { columnTab, columnTrack } from "@/components/ui/ColumnTabs";
import { DeskTop } from "@/components/ui/DeskSections";
import { DOS_TOOLS, HueHead } from "@/features/businesses/components/biz-kit";
import { DOS_UI, INK, LILAC } from "@/lib/design/tokens";

/** THE MONEY PAGE'S SHELL (money + routines re-cut M1, 6 Dec 2026, the user: "make
 *  the money tab and pages simpler and more refined in terms of looks").
 *
 *  ONE page in the Team desk's theme, the way the person page reads: one "Money"
 *  heading in ONE colour with the tabs INSIDE the top section — it was a strip of
 *  five pills floating above five different headings in five different hues.
 *  Four tabs now: To do · Activity · Earnings · Settings. Each tab is still its own
 *  server render (the address always says what is shown); each tab's screen draws
 *  only its body (`BizPage bare`). Rule 14: `?show=refunds` lands on Activity
 *  (refunds), `?show=methods|payments` on Settings. */
export type MoneyTab = "todo" | "activity" | "earnings" | "settings";

const LABEL: Record<MoneyTab, string> = { todo: "To do", activity: "Activity", earnings: "Earnings", settings: "Settings" };
/** Money's one colour — the Earnings tool's, which is the Money tile's own green */
export const MONEY_TINT = DOS_TOOLS.earn.c;

export function MoneyShell({ base, active, tabs, sub, children }: { base: string; active: MoneyTab; tabs: MoneyTab[]; sub?: string; children: ReactNode }) {
  return (
    <div data-testid="money-page" style={{ background: LILAC, color: INK, maxWidth: 430, margin: "0 auto", fontFamily: DOS_UI, minHeight: "100dvh", padding: "12px var(--dos-gutter) 40px", boxSizing: "border-box" }}>
      <DeskTop style={{ margin: "0 0 12px" }}>
        <HueHead title="Money" color={MONEY_TINT} sub={sub} bottom="12px" />
        <nav aria-label="Money" data-testid="money-tabs" style={columnTrack()}>
          {tabs.map((t) => (
            <Link
              key={t}
              href={`${base}?show=${t}`}
              replace
              scroll={false}
              data-testid={`money-tab-${t}`}
              aria-current={t === active ? "page" : undefined}
              style={{ ...columnTab(t === active), textDecoration: "none" }}
            >
              {LABEL[t]}
            </Link>
          ))}
        </nav>
      </DeskTop>
      {children}
    </div>
  );
}

type Query = Record<string, string | string[] | undefined>;
const all = (v: string | string[] | undefined): string[] => (Array.isArray(v) ? v : v ? [v] : []);

/** the old tab words, and where each lands now (Rule 14) */
const ALIAS: Record<string, MoneyTab> = { refunds: "activity", methods: "settings", payments: "settings", invoices: "activity" };

/** which tab an address asks for; anything else is To do. ⚠ An old address that
 *  carried its own `?show=` arrives with TWO (the forward's and its own) — Next
 *  hands them over as an array — so every value is looked at. */
export const moneyTabOf = (v: string | string[] | undefined, tabs: MoneyTab[]): MoneyTab => {
  for (const x of all(v)) {
    const t = (ALIAS[x] ?? x) as MoneyTab;
    if (tabs.includes(t)) return t;
  }
  return "todo";
};

/** does any value of these keys say one of these words */
export const querySays = (sp: Query, keys: string[], words: string[]): boolean => keys.some((k) => all(sp[k]).some((x) => words.includes(x)));

/** the query as plain strings (the last value of a repeated key) — what the old pages read */
export const flatQuery = (sp: Query): Record<string, string | undefined> =>
  Object.fromEntries(Object.entries(sp).map(([k, v]) => [k, Array.isArray(v) ? v[v.length - 1] : v]));
