import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { MoneyShell, flatQuery, moneyTabOf, querySays, type MoneyTab } from "@/features/money/components/MoneyTabs";
import { BusinessMoneyTodo } from "@/features/money/server/MoneyTodo";
import { BusinessInvoicesPage } from "@/features/money/server/money/BizActivity";
import { BusinessEarningsPage } from "@/features/money/server/money/BizEarnings";
import { BusinessRefundsPage } from "@/features/money/server/money/BizRefunds";
import { BusinessPaymentsPage } from "@/features/money/server/money/BizPayments";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { findMyMemberships, runsTheBusiness } from "@/repositories/businesses";

export const metadata: Metadata = { title: "Money — DanceOS" };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** /business/{id}/money — A BUSINESS'S MONEY: Settings' one Money tile, one page
 *  (`MoneyShell`, money + routines re-cut M1, 6 Dec 2026): To do · Activity ·
 *  Earnings (the OWNER's alone, so a manager is not offered it) · Settings. Each
 *  tab re-checks its own seat. Rule 14: the old /business/{id}/invoices, /earnings,
 *  /refunds and /payments 307 here; `?show=refunds` is Activity's refunds,
 *  `?show=methods|payments` is Settings, and `?show=verification` (the old
 *  Payments word) still lands on Verification for a studio's owner. */
export default async function BusinessMoneyPage({
  params,
  searchParams,
}: {
  params: Promise<{ businessId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ businessId }, raw] = await Promise.all([params, searchParams]);
  const sp: Record<string, string | undefined> = { ...flatQuery(raw), show: undefined };
  if (!UUID_RE.test(businessId)) notFound();
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const seat = (await findMyMemberships(supabase)).find((m) => m.business.id === businessId);
  if (!seat || !runsTheBusiness(seat.memberRole)) redirect("/business");
  const isOwner = seat.memberRole === "owner";
  const tabs: MoneyTab[] = isOwner ? ["todo", "activity", "earnings", "settings"] : ["todo", "activity", "settings"];
  const wantsVerification = querySays(raw, ["tab", "show"], ["ver", "verification"]);
  const tab = wantsVerification ? "settings" : moneyTabOf(raw.show, tabs);
  /* until M2 folds refunds into Activity's list, the refunds screen is Activity's */
  const refunds = tab === "activity" && querySays(raw, ["show"], ["refunds"]);
  const base = `/business/${businessId}/money`;
  const p = Promise.resolve({ businessId });
  let body: React.ReactNode;
  if (tab === "activity") body = refunds ? <BusinessRefundsPage params={p} searchParams={Promise.resolve({ class: sp.class })} /> : <BusinessInvoicesPage params={p} />;
  else if (tab === "earnings") body = <BusinessEarningsPage params={p} searchParams={Promise.resolve(sp)} />;
  else if (tab === "settings") body = <BusinessPaymentsPage params={p} searchParams={Promise.resolve({ show: wantsVerification ? "verification" : undefined })} />;
  else body = <BusinessMoneyTodo supabase={supabase} business={seat.business} isOwner={isOwner} base={base} />;
  return (
    <MoneyShell base={base} active={tab} tabs={tabs} sub={seat.business.name}>
      {body}
    </MoneyShell>
  );
}
