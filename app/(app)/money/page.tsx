import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MoneyTabs, flatQuery, moneyTabOf, type MoneyTab } from "@/features/money/components/MoneyTabs";
import { PersonMoneyTodo } from "@/features/money/server/MoneyTodo";
import { InvoicesPage } from "@/features/money/server/money/MyActivity";
import { MyEarningsPage } from "@/features/money/server/money/MyEarnings";
import { RefundsPage } from "@/features/money/server/money/MyRefunds";
import { PaymentsPage } from "@/features/money/server/money/MyPayments";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { findMyMemberships } from "@/repositories/businesses";

export const metadata: Metadata = { title: "Money — DanceOS" };

const TABS: MoneyTab[] = ["todo", "activity", "earnings", "refunds", "methods"];

/** /money — A PERSON'S MONEY (money re-cut part 8, 6 Dec 2026): Settings' one
 *  Money tile. To do · Activity (was /invoices) · Earnings (was /earnings) ·
 *  Refunds (was /refunds) · Methods (was /payments). Each old address 307s here
 *  with its tab and its query (Rule 14); each tab is the old page, unchanged,
 *  re-checking its own access. */
export default async function MoneyPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = await searchParams;
  const sp: Record<string, string | undefined> = { ...flatQuery(raw), show: undefined };
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const tab = moneyTabOf(raw.show, TABS);
  let body: React.ReactNode;
  if (tab === "activity") body = <InvoicesPage />;
  else if (tab === "earnings") body = <MyEarningsPage searchParams={Promise.resolve(sp)} />;
  else if (tab === "refunds") body = <RefundsPage />;
  else if (tab === "methods") body = <PaymentsPage />;
  else {
    const myPage = (await findMyMemberships(supabase).catch(() => [])).find((m) => m.memberRole === "owner" && m.business.type === "artist_page")?.business ?? null;
    body = <PersonMoneyTodo supabase={supabase} userId={user.id} myPage={myPage} />;
  }
  return (
    <>
      <MoneyTabs base="/money" active={tab} tabs={TABS} />
      {body}
    </>
  );
}
