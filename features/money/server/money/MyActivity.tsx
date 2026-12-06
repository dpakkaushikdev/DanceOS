/* Money re-cut part 8 (6 Dec 2026): no longer a route — a tab of the Money page
   (`/money` or `/business/{id}/money`); its old address 307s there (Rule 14). */
import { redirect } from "next/navigation";
import { InvoicesScreen, type KindFilter } from "@/features/settings/components/InvoicesScreen";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { findPersonLedger } from "@/repositories/ledger";
import { reconcileSubscriptionRefunds } from "@/services/subscriptionRefundRail";

/** /invoices — my own payments, as the prototype's S_invoices lists them */
export async function InvoicesPage({ kind = "all" }: { kind?: KindFilter } = {}) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  /* a first-month refund lands when Cashfree says so — asked when this opens */
  await reconcileSubscriptionRefunds({ mine: user.id });
  /* what I paid, and — since 29 Nov 2026 — what businesses paid me */
  const rows = await findPersonLedger(supabase);
  return <InvoicesScreen rows={rows} side="mine" initialKind={kind} />;
}
