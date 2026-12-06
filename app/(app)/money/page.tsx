import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MoneyShell, flatQuery, moneyTabOf, querySays, type MoneyTab } from "@/features/money/components/MoneyTabs";
import { PersonMoneyTodo } from "@/features/money/server/MoneyTodo";
import { InvoicesPage } from "@/features/money/server/money/MyActivity";
import { MyEarningsPage } from "@/features/money/server/money/MyEarnings";
import { RefundsPage } from "@/features/money/server/money/MyRefunds";
import { PaymentsPage } from "@/features/money/server/money/MyPayments";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { findMyMemberships } from "@/repositories/businesses";

export const metadata: Metadata = { title: "Money — DanceOS" };

const TABS: MoneyTab[] = ["todo", "activity", "earnings", "settings"];

/** /money — A PERSON'S MONEY: Settings' one Money tile, one page (`MoneyShell`,
 *  money + routines re-cut M1, 6 Dec 2026): To do · Activity · Earnings ·
 *  Settings. Rule 14: the old /invoices, /earnings, /refunds and /payments 307
 *  here with their tab; `?show=refunds` is Activity's refunds, `?show=methods`
 *  (and `payments`) is Settings. */
export default async function MoneyPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = await searchParams;
  const sp: Record<string, string | undefined> = { ...flatQuery(raw), show: undefined };
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const tab = moneyTabOf(raw.show, TABS);
  /* until M2 folds refunds into Activity's list, the refunds screen is Activity's */
  const refunds = tab === "activity" && querySays(raw, ["show"], ["refunds"]);
  let body: React.ReactNode;
  if (tab === "activity") body = refunds ? <RefundsPage /> : <InvoicesPage />;
  else if (tab === "earnings") body = <MyEarningsPage searchParams={Promise.resolve(sp)} />;
  else if (tab === "settings") body = <PaymentsPage />;
  else {
    const myPage = (await findMyMemberships(supabase).catch(() => [])).find((m) => m.memberRole === "owner" && m.business.type === "artist_page")?.business ?? null;
    body = <PersonMoneyTodo supabase={supabase} userId={user.id} myPage={myPage} />;
  }
  return (
    <MoneyShell base="/money" active={tab} tabs={TABS}>
      {body}
    </MoneyShell>
  );
}
