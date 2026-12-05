import { notFound, redirect } from "next/navigation";
import { TeamMemberPage, parseEarnPeriod, type TeamMemberShow } from "@/features/staff/components/TeamMemberPage";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { findBusinessPayLedger, findPersonPayHistory } from "@/repositories/payouts";
import { findClassesHeldByRenter, findRenters, findRentReceivedByPerson } from "@/repositories/rent";
import type { HeldClass } from "@/features/staff/components/RentReceivedList";
import { findDisputesFor, latestByTarget } from "@/repositories/disputes";
import type { RentPayment } from "@/types/payout";
import { findTeamMemberWork } from "@/repositories/teamMemberWork";
import { findMyMemberships, findBusinessTeam, runsTheBusiness } from "@/repositories/businesses";
import { findPrincipalOwner } from "@/repositories/invites";
import { findUpiForPaying } from "@/repositories/profiles";
import { findBusinessGuests, findPayeeRates } from "@/repositories/payeeRates";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** PERSON DETAIL (30 Nov 2026; was Member Detail at `/staff/{user}`, which
 *  307s here). ONE PERSON WITH WORK HERE — their payments, their stats and how their classes
 *  went here (29 Sep 2026 as the payment history; 3 Oct 2026 as the team
 *  member's own page, the user: *"should have payment details, artist stats and
 *  performance for that team"*). `?show=payments|stats|performance`.
 *
 *  ⚠ THE OWNER'S ALONE, and re-checked here rather than trusted from the card.
 *  `runsTheBusiness` lets a manager onto the Team desk (28 Sep 2026, R55/R56)
 *  and what somebody is PAID is the owner's. A URL is a request, never an
 *  authority. */
/* ⚠ MONEY RE-CUT PART 6 (6 Dec 2026): no longer a route. `/business/{id}/people/
   {user}` 307s to `/with/person/{user}?as={id}` (next.config.ts, Rule 14), and
   "You & {name}" draws this for its Classes and Stats tabs and for the old money
   column (`?show=payments`, every older money word too). `base` is where the
   tabs point. */
export async function PersonDetail({
  businessId,
  userId,
  asked,
  askedPeriod,
  base,
}: {
  businessId: string;
  userId: string;
  asked?: string;
  askedPeriod?: string;
  base: string;
}) {
  if (!UUID_RE.test(businessId) || !UUID_RE.test(userId)) {
    notFound();
  }
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  const seat = (await findMyMemberships(supabase)).find((m) => m.business.id === businessId);
  if (!seat || !runsTheBusiness(seat.memberRole) || seat.memberRole !== "owner") {
    redirect(`/business/${businessId}/staff`);
  }

  /* ⚠ THE PERSON COMES OFF THE TEAM, NOT OFF THE PAYMENTS — somebody paid
     nothing yet has no payout row to read a name from */
  const [team, history, principalOwnerId] = await Promise.all([
    findBusinessTeam(supabase, businessId),
    findPersonPayHistory(supabase, businessId, userId),
    /* the Manage pill's Remove on an owner (30 Sep 2026's rule, moved here with
       the sheet on 4 Oct 2026); fails soft — a null simply draws no Remove */
    findPrincipalOwner(supabase, businessId).catch(() => null),
  ]);
  /* PERSON DETAIL (30 Nov 2026): somebody with work here who is not on the team
     — a guest artist, an outside assistant, the enquiry team — has this page too,
     because they are paid here and nothing else could reach them since R82 */
  const guest = team.some((m) => m.userId === userId)
    ? null
    : (await findBusinessGuests(supabase, businessId, team.map((m) => m.userId))).find((g) => g.userId === userId) ?? null;
  const seated = team.find((m) => m.userId === userId) ?? null;
  /* the rate per person (30 Nov 2026) outranks the old per-seat column */
  const rate = seated ? (await findPayeeRates(supabase, businessId)).get(userId) : undefined;
  const member = seated ? { ...seated, payPerSessionInr: rate ?? seated.payPerSessionInr } : guest;
  if (!member) {
    notFound();
  }
  const now = new Date();
  const isStudio = seat.business.type === "studio";
  const [work, ledger, upi, rentIn, renting] = await Promise.all([
    findTeamMemberWork(supabase, businessId, userId, now, {
      businessName: seat.business.name,
      memberName: member.name,
      memberPhoto: member.avatarPath,
    }),
    /* the To settle column — this person's row of the desk's own ledger, so the
       page and the card's Pay sheet list the same sessions; fails soft */
    findBusinessPayLedger(supabase, businessId, now.toISOString()).catch(() => null),
    /* THEIR UPI ID FOR PAYING (2 Nov 2026) — the RPC answers null for anyone the
       owner may not pay; fails soft to the plain record sheet */
    findUpiForPaying(supabase, userId, businessId).catch(() => null),
    /* RENT RECEIVED FROM THIS PERSON (19 Oct 2026) — rent their artist page paid
       this studio, recorded by them; a studio's alone */
    isStudio ? findRentReceivedByPerson(supabase, businessId).catch(() => []) : Promise.resolve([]),
    /* ⚠ THE RENT COLUMN IS DRAWN WHENEVER THEIR PAGE HOLDS CLASSES HERE (19 Oct
       2026, the user: "rent received for studio team section should be inside
       team detail for that specific person") — not only once a payment exists */
    isStudio ? findRenters(supabase, businessId).catch(() => []) : Promise.resolve([]),
  ]);
  const personLedger = ledger?.people.find((p) => p.userId === userId) ?? null;
  const pages = new Map<string, string>();
  for (const r of renting) if (r.ownerUserId === userId) pages.set(r.payerBusinessId, r.payerName);
  for (const p of rentIn) if (p.recordedBy === userId && !pages.has(p.payerBusinessId)) pages.set(p.payerBusinessId, p.payerName);
  const rent: Array<{ payerName: string; payments: RentPayment[]; classes: HeldClass[] }> = await Promise.all(
    [...pages.entries()].map(async ([payerId, payerName]) => ({
      payerName,
      payments: rentIn.filter((p) => p.payerBusinessId === payerId),
      classes: await findClassesHeldByRenter(supabase, businessId, payerId, now.toISOString()).catch(() => []),
    }))
  );
  const disputes = Object.fromEntries(
    latestByTarget(
      await findDisputesFor(supabase, {
        payoutIds: history.payouts.map((p) => p.id),
        rentPaymentIds: rent.flatMap((r) => r.payments.map((p) => p.id)),
      })
    )
  );

  /* MONEY · CLASSES · STATS (28 Oct 2026, batch 4). ⚠ Rule 14: every older
     `?show=` still lands — performance on Stats; settle, earnings, paid,
     payments, rent (and anything unknown) on Money, which holds all of them.
     `?show=settle&pay=1` keeps opening the pay sheet: To pay is in Money. */
  const show: TeamMemberShow = asked === "stats" || asked === "performance" ? "stats" : asked === "classes" ? "classes" : "money";
  return (
    <TeamMemberPage
      base={base}
      businessId={businessId}
      businessName={seat.business.name}
      businessType={seat.business.type}
      member={member}
      guestWord={guest?.guestWord ?? null}
      history={history}
      work={work}
      ledger={personLedger}
      upi={upi}
      rent={rent}
      show={show}
      period={parseEarnPeriod(askedPeriod)}
      meUserId={user.id}
      principalOwnerId={principalOwnerId}
      disputes={disputes}
    />
  );
}
