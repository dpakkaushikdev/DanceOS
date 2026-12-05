import { notFound, redirect } from "next/navigation";
import { YouAndScreen } from "@/features/money/components/YouAndScreen";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { findArtistPageOwners, findMyMemberships } from "@/repositories/businesses";
import { findMyMemberCrews } from "@/repositories/crews";
import { entriesWith, findBusinessMoneyLedger, findPersonLedger, ledgerTotals, type LedgerEntry, type LedgerParty } from "@/repositories/ledger";
import { findBusinessPayLedger, findMyEarnings } from "@/repositories/payouts";
import { findProfileById } from "@/repositories/profiles";
import { findPublicBusiness } from "@/repositories/publicProfile";
import { findRentVenues } from "@/repositories/rent";
import { publicProfilePath } from "@/lib/routes/publicProfile";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/* the clock, stamped once outside render (react-hooks/purity) */
const stampNow = (): Date => new Date();

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "YOU & {name}" (money re-cut part 4, 6 Dec 2026) — ONE ROUTE for every
 *  counterparty: `/with/person/{userId}`, `/with/business/{businessId}` (a studio
 *  or an artist page), `/with/crew/{crewId}`. `?as={businessId}` reads it from a
 *  business you own; without it, from you — your own money and your artist
 *  page's, which is the same person's money.
 *
 *  READ-ONLY. Every figure is the one money list (`repositories/ledger.ts`)
 *  narrowed by `entriesWith`, so it can show nothing the Invoices screen of the
 *  same side cannot. ⚠ `?as` is RE-CHECKED: money is the owner's (R79), and a
 *  URL is a request, never an authority. No `loading.tsx`: a redirect inside a
 *  streamed boundary goes out as a 200. */
export default async function YouAndRoute({
  params,
  searchParams,
}: {
  params: Promise<{ kind: string; id: string }>;
  searchParams: Promise<{ as?: string }>;
}) {
  const [{ kind, id }, { as }] = await Promise.all([params, searchParams]);
  if ((kind !== "person" && kind !== "business" && kind !== "crew") || !UUID_RE.test(id) || (as !== undefined && !UUID_RE.test(as))) {
    notFound();
  }
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }
  const memberships = await findMyMemberships(supabase);
  const now = stampNow();

  /* ── a crew: no money moves through a crew in DanceOS yet ── */
  if (kind === "crew") {
    const crew = (await findMyMemberCrews(supabase).catch(() => [])).find((c) => c.id === id);
    if (!crew) {
      redirect("/team?show=crews");
    }
    return (
      <YouAndScreen
        name={crew.name}
        youWord="You"
        eyebrow="CREW"
        entries={[]}
        totals={{ inInr: 0, outInr: 0, refundsOpenInr: 0 }}
        owed={[]}
        doors={[{ href: `/team/other/crew/${id}`, label: "Practices and stats" }]}
        emptyWords="A crew's practices and battles carry no payments here."
      />
    );
  }

  const party: LedgerParty = { kind, id };

  /* ── WHO "YOU" ARE ── */
  const seat = as ? memberships.find((m) => m.business.id === as) : undefined;
  if (as && (!seat || seat.memberRole !== "owner")) {
    redirect(`/business/${as}/staff`);
  }
  const myPage = memberships.find((m) => m.memberRole === "owner" && m.business.type === "artist_page")?.business ?? null;

  let all: LedgerEntry[];
  if (seat) {
    all = await findBusinessMoneyLedger(supabase, seat.business.id);
  } else {
    /* you, and your artist page — one person's money, read from both ledgers */
    const [mine, page] = await Promise.all([
      findPersonLedger(supabase),
      myPage ? findBusinessMoneyLedger(supabase, myPage.id).catch(() => []) : Promise.resolve([] as LedgerEntry[]),
    ]);
    const seen = new Set<string>();
    all = [...mine, ...page].filter((e) => (seen.has(e.id) ? false : (seen.add(e.id), true))).sort((a, b) => (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0));
  }
  if ((seat && kind === "business" && id === seat.business.id) || (!seat && kind === "person" && id === user.id)) {
    /* "you & you" is the Invoices screen */
    redirect(seat ? `/business/${seat.business.id}/invoices` : "/invoices");
  }
  const entries = entriesWith(all, party);

  /* ── THEIR NAME ── */
  let name = entries[0]?.who ?? "";
  let eyebrow = kind === "person" ? "PERSON" : "STUDIO";
  let artistPage = false;
  if (kind === "person") {
    const p = await findProfileById(supabase, id).catch(() => null);
    name = p?.fullName || name || "Somebody";
  } else {
    const b = await findPublicBusiness(supabase, id).catch(() => null);
    if (b?.type === "artist_page") {
      artistPage = true;
      eyebrow = "ARTIST PAGE";
      const owner = (await findArtistPageOwners(supabase, [id]).catch(() => ({}) as Record<string, { name: string }>))[id];
      name = owner?.name || b.name;
    } else {
      name = b?.name || name || "A studio";
    }
  }
  if (!name) {
    notFound();
  }

  /* ── WHAT IS STILL OWED, in the words the desks already count ── */
  const owed: string[] = [];
  const doors: Array<{ href: string; label: string }> = [];
  if (seat && kind === "person") {
    const ledger = await findBusinessPayLedger(supabase, seat.business.id, now.toISOString()).catch(() => null);
    const row = ledger?.people.find((p) => p.userId === id);
    if (row && row.unsettledCount > 0) owed.push(`${plural(row.unsettledCount, "class or enquiry", "classes and enquiries")} still to pay them for`);
    doors.push({ href: `/business/${seat.business.id}/people/${id}`, label: "Classes, stats and Pay" });
  } else if (seat && kind === "business") {
    if (seat.business.type === "studio") doors.push({ href: `/business/${seat.business.id}/renters/${id}`, label: "Classes they hold here" });
  } else if (!seat && kind === "business") {
    const [earnings, venues] = await Promise.all([
      findMyEarnings(supabase, user.id, now.toISOString()).catch(() => null),
      myPage ? findRentVenues(supabase, myPage.id).catch(() => []) : Promise.resolve([]),
    ]);
    const studio = earnings?.studios.find((s) => s.businessId === id);
    if (studio && studio.unsettled > 0) owed.push(`${plural(studio.unsettled, "class or enquiry", "classes and enquiries")} they still have to pay you for`);
    const venue = venues.find((v) => v.venueBusinessId === id);
    const rentDue = venue ? venue.unpaid.filter((s) => s.ended).length : 0;
    if (rentDue > 0) owed.push(`Rent still to pay for ${plural(rentDue, "class", "classes")}`);
    if (studio || venue || memberships.some((m) => m.business.id === id)) {
      doors.push({ href: `/team/other/business/${id}`, label: venue ? "Your work there, rent and Pay" : "Your work there" });
    }
    doors.push({ href: publicProfilePath({ id, type: artistPage ? "artist_page" : "studio" }), label: artistPage ? "Their page" : "Their studio page" });
  } else if (!seat && kind === "person") {
    doors.push({ href: `/person/${id}`, label: "Their profile" });
  }

  return (
    <YouAndScreen
      name={name}
      youWord={seat ? seat.business.name : "You"}
      eyebrow={eyebrow}
      entries={entries}
      totals={ledgerTotals(entries)}
      owed={owed}
      doors={doors}
      emptyWords="Every payment, payout, rent and refund between you shows up here."
    />
  );
}
