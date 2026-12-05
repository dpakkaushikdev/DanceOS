import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { InvoicesScreen } from "@/features/settings/components/InvoicesScreen";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { findPersonLedger } from "@/repositories/ledger";
import { reconcileSubscriptionRefunds } from "@/services/subscriptionRefundRail";

export const metadata: Metadata = { title: "Invoices — DanceOS" };

/** /invoices — my own payments, as the prototype's S_invoices lists them */
export default async function InvoicesPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  /* a first-month refund lands when Cashfree says so — asked when this opens */
  await reconcileSubscriptionRefunds({ mine: user.id });
  /* what I paid, and — since 29 Nov 2026 — what businesses paid me */
  const rows = await findPersonLedger(supabase);
  return <InvoicesScreen rows={rows} side="mine" />;
}
