/* Money re-cut part 8 (6 Dec 2026): no longer a route — a tab of the Money page
   (`/money` or `/business/{id}/money`); its old address 307s there (Rule 14). */
import { redirect } from "next/navigation";
import { RefundsLedger } from "@/features/settings/components/RefundsLedger";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { findMyRefunds } from "@/repositories/refunds";
import { reconcileRailRefunds } from "@/services/refundRail";

/** /refunds — my own refund requests and what became of them (S_refunds, read-only side) */
export async function RefundsPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  /* a refund Cashfree has already paid must not read "processing" here because
     a webhook is late or unregistered — the rail is asked first (30 Sep 2026) */
  await reconcileRailRefunds(supabase, { mine: user.id });
  const rows = await findMyRefunds(supabase);
  return <RefundsLedger rows={rows} side="mine" />;
}
