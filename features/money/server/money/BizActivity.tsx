/* Money re-cut part 8 (6 Dec 2026): no longer a route — a tab of the Money page
   (`/money` or `/business/{id}/money`); its old address 307s there (Rule 14). */
import { redirect } from "next/navigation";
import { InvoicesScreen } from "@/features/settings/components/InvoicesScreen";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { findBusinessMoneyLedger } from "@/repositories/ledger";
import { findMyMemberships, runsTheBusiness } from "@/repositories/businesses";

/** /business/{id}/invoices — what the business collected (members, by RLS) */
export async function BusinessInvoicesPage({ params }: { params: Promise<{ businessId: string }> }) {
  const { businessId } = await params;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  /* ⚠ THE SEAT HAS TO RUN THE BUSINESS (28 Sep 2026). This read "members, by
     RLS" — so a visiting teacher who had accepted one class could open a
     studio's whole invoice ledger by typing the address. */
  const seat = (await findMyMemberships(supabase)).find((m) => m.business.id === businessId);
  if (!seat || !runsTheBusiness(seat.memberRole)) redirect("/business");
  /* online takings, rent both ways, and enquiry money recorded by hand (29 Nov 2026) */
  const rows = await findBusinessMoneyLedger(supabase, businessId);
  return <InvoicesScreen rows={rows} side="business" />;
}
