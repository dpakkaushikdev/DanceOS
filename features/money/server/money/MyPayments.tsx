/* Money re-cut part 8 (6 Dec 2026): no longer a route — a tab of the Money page
   (`/money` or `/business/{id}/money`); its old address 307s there (Rule 14). */
import { redirect } from "next/navigation";
import { PaymentsScreen } from "@/features/settings/components/PaymentsScreen";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { findMyInvoices, methodUsesOf } from "@/repositories/invoices";
import { findUpiForPaying } from "@/repositories/profiles";

/** /payments — a person's Payments (S_payments 16531, the dancer's dress: no
 *  Verification tab). YOUR METHODS is how they actually paid, off their own
 *  payments (`user_id = auth.uid()` out loud). */
export async function PaymentsPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  /* YOUR OWN UPI ID (6 Nov 2026) — behind the phone's wall, so its own read
     through `upi_for_paying`; fails soft to an empty box */
  const [rows, upi] = await Promise.all([findMyInvoices(supabase), findUpiForPaying(supabase, user.id, null).catch(() => null)]);
  return <PaymentsScreen side="mine" methods={methodUsesOf(rows)} upi={upi} />;
}
