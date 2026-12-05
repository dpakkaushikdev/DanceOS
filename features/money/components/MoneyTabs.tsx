import Link from "next/link";
import { columnTab, columnTrack } from "@/components/ui/ColumnTabs";
import { DOS_UI } from "@/lib/design/tokens";

/** THE MONEY TILE'S TABS (money re-cut part 8, 6 Dec 2026). Settings' Payments,
 *  Invoices and Refunds, and the Earnings tool, are ONE place now: To do ·
 *  Activity · Earnings · Refunds · Methods. A plain link row (each tab is its own
 *  server render, so the address always says what is shown), drawn above the
 *  tab's own page. */
export type MoneyTab = "todo" | "activity" | "earnings" | "refunds" | "methods";

const LABEL: Record<MoneyTab, string> = { todo: "To do", activity: "Activity", earnings: "Earnings", refunds: "Refunds", methods: "Methods" };

export function MoneyTabs({ base, active, tabs }: { base: string; active: MoneyTab; tabs: MoneyTab[] }) {
  return (
    <nav aria-label="Money" data-testid="money-tabs" style={{ maxWidth: 430, margin: "0 auto", padding: "10px var(--dos-gutter) 0", boxSizing: "border-box", fontFamily: DOS_UI }}>
      <div style={{ fontSize: 10, fontWeight: 900, letterSpacing: 1, color: "var(--sub)", margin: "0 2px 6px", textTransform: "uppercase" }}>Money</div>
      <div style={columnTrack(true)}>
        {tabs.map((t) => (
          <Link
            key={t}
            href={`${base}?show=${t}`}
            replace
            scroll={false}
            data-testid={`money-tab-${t}`}
            aria-current={t === active ? "page" : undefined}
            style={{ ...columnTab(t === active, true), minHeight: 40, textDecoration: "none" }}
          >
            {LABEL[t]}
          </Link>
        ))}
      </div>
    </nav>
  );
}

type Query = Record<string, string | string[] | undefined>;
const all = (v: string | string[] | undefined): string[] => (Array.isArray(v) ? v : v ? [v] : []);

/** which tab an address asks for; anything else is To do. ⚠ An old address that
 *  carried its own `?show=` arrives with TWO (the forward's and its own) — Next
 *  hands them over as an array — so every value is looked at. */
export const moneyTabOf = (v: string | string[] | undefined, tabs: MoneyTab[]): MoneyTab =>
  (all(v).find((x) => tabs.includes(x as MoneyTab)) as MoneyTab | undefined) ?? "todo";

/** does any value of these keys say one of these words */
export const querySays = (sp: Query, keys: string[], words: string[]): boolean => keys.some((k) => all(sp[k]).some((x) => words.includes(x)));

/** the query as plain strings (the last value of a repeated key) — what the old pages read */
export const flatQuery = (sp: Query): Record<string, string | undefined> =>
  Object.fromEntries(Object.entries(sp).map(([k, v]) => [k, Array.isArray(v) ? v[v.length - 1] : v]));
