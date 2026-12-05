/* Money re-cut part 8 (6 Dec 2026): no longer a route — a tab of the Money page
   (`/money` or `/business/{id}/money`); its old address 307s there (Rule 14). */
import { redirect } from "next/navigation";
import { PaymentsScreen } from "@/features/settings/components/PaymentsScreen";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { findBusinessInvoices, methodUsesOf } from "@/repositories/invoices";
import { findMyMemberships, runsTheBusiness } from "@/repositories/businesses";
import { findUpiForPaying } from "@/repositories/profiles";
import { findRefundWindowHours } from "@/repositories/refundWindow";

/** /business/{id}/payments — Payments (S_payments 16531): how students paid
 *  and the ACCEPTED FROM STUDENTS switches (the owner's to flip, through the
 *  one owner-only door). Members read it; the switches move for the owner alone.
 *  ⚠ NO VERIFICATION TAB (28 Oct 2026): a studio's verification is its own page,
 *  the Settings tile's. An address asking for the old tab (`?tab=` / `?show=`
 *  verification) lands there for a studio (Rule 14), and on this page otherwise. */
export async function BusinessPaymentsPage({
  params,
  searchParams,
}: {
  params: Promise<{ businessId: string }>;
  searchParams: Promise<{ tab?: string; show?: string }>;
}) {
  const { businessId } = await params;
  const sp = await searchParams;
  const wantsVerification = [sp.tab, sp.show].some((v) => v === "ver" || v === "verification");
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  /* ⚠ the seat has to RUN the business (28 Sep 2026) — one read, not two: the
     seat carries the business AND the role this page was fetching separately */
  const seat = (await findMyMemberships(supabase)).find((m) => m.business.id === businessId);
  if (!seat || !runsTheBusiness(seat.memberRole)) redirect("/business");
  const { business, memberRole: role } = seat;
  if (wantsVerification) {
    redirect(business.type === "studio" && role === "owner" ? `/business/${businessId}/verification` : `/business/${businessId}/money?show=methods`);
  }
  /* the studio's own refund window (11 Oct 2026) rides beside the ledger read —
     it answers 12 on any failure, so it can never take the page down */
  /* ⚠ AN ARTIST'S OWN UPI ID RIDES THEIR ARTIST PAGE'S PAYMENTS (6 Nov 2026, the
     user, on the studio-shaped page their artist profile's Settings opened:
     "i cant see such option in payments"). For an artist, "yourself" in the
     switcher IS the artist page, so its Settings → Payments is this page, not
     `/payments` — and an artist is exactly who a studio pays. The id is the
     PERSON's (`profiles.upi_id`), read for the page's owner alone; a studio or
     a crew carries none. */
  const artistOwner = business.type === "artist_page" && role === "owner";
  const [rows, refundWindowHours, upi] = await Promise.all([
    findBusinessInvoices(supabase, businessId),
    findRefundWindowHours(supabase, businessId),
    artistOwner ? findUpiForPaying(supabase, user.id, null).catch(() => null) : Promise.resolve(null),
  ]);
  return <PaymentsScreen side="business" methods={methodUsesOf(rows)} business={business} canEdit={role === "owner"} refundWindowHours={refundWindowHours} upi={upi} />;
}
