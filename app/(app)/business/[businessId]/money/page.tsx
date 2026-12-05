import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { MoneyTabs, flatQuery, moneyTabOf, querySays, type MoneyTab } from "@/features/money/components/MoneyTabs";
import { BusinessMoneyTodo } from "@/features/money/server/MoneyTodo";
import { BusinessInvoicesPage } from "@/features/money/server/money/BizActivity";
import { BusinessEarningsPage } from "@/features/money/server/money/BizEarnings";
import { BusinessRefundsPage } from "@/features/money/server/money/BizRefunds";
import { BusinessPaymentsPage } from "@/features/money/server/money/BizPayments";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { findMyMemberships, runsTheBusiness } from "@/repositories/businesses";

export const metadata: Metadata = { title: "Money — DanceOS" };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** /business/{id}/money — A BUSINESS'S MONEY (money re-cut part 8, 6 Dec 2026):
 *  Settings' one Money tile. To do · Activity (was /invoices) · Earnings (was
 *  /earnings — the OWNER's alone, so a manager is not offered the tab) · Refunds
 *  (was /refunds) · Methods (was /payments). The old addresses 307 here with their
 *  tab and query (Rule 14); each tab is the old page, unchanged, and re-checks its
 *  own seat. ⚠ `?show=verification` (the old Payments word) still lands on
 *  Verification for a studio's owner. */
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
  const tabs: MoneyTab[] = isOwner ? ["todo", "activity", "earnings", "refunds", "methods"] : ["todo", "activity", "refunds", "methods"];
  const wantsVerification = querySays(raw, ["tab", "show"], ["ver", "verification"]);
  const tab = wantsVerification ? "methods" : moneyTabOf(raw.show, tabs);
  const base = `/business/${businessId}/money`;
  const p = Promise.resolve({ businessId });
  let body: React.ReactNode;
  if (tab === "activity") body = <BusinessInvoicesPage params={p} />;
  else if (tab === "earnings") body = <BusinessEarningsPage params={p} searchParams={Promise.resolve(sp)} />;
  else if (tab === "refunds") body = <BusinessRefundsPage params={p} searchParams={Promise.resolve({ class: sp.class })} />;
  else if (tab === "methods") body = <BusinessPaymentsPage params={p} searchParams={Promise.resolve({ show: wantsVerification ? "verification" : undefined })} />;
  else body = <BusinessMoneyTodo supabase={supabase} business={seat.business} isOwner={isOwner} base={base} />;
  return (
    <>
      <MoneyTabs base={base} active={tab} tabs={tabs} />
      {body}
    </>
  );
}
