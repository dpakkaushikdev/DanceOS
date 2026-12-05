import { notFound, redirect } from "next/navigation";
import { YouAndScreen } from "@/features/money/components/YouAndScreen";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { findArtistPageOwners, findBusinessTeam, findMyMemberships } from "@/repositories/businesses";
import { YouAndLink } from "@/features/money/components/YouAndLink";
import { PersonDetail } from "@/features/money/server/PersonDetail";
import { RenterDetail } from "@/features/money/server/RenterDetail";
import { OtherBusinessDetailServer } from "@/features/money/server/OtherBusinessDetailServer";
import { OtherCrewDetailServer } from "@/features/money/server/OtherCrewDetailServer";
import { entriesWith, findBusinessMoneyLedger, findPersonLedger, ledgerTotals, type LedgerEntry, type LedgerParty } from "@/repositories/ledger";
import { findBusinessPayLedger, findMyEarnings } from "@/repositories/payouts";
import { findProfileById } from "@/repositories/profiles";
import { findPublicBusiness } from "@/repositories/publicProfile";
import { findRentVenues } from "@/repositories/rent";
import { publicProfilePath } from "@/lib/routes/publicProfile";
import { findBusinessGuests, findPayeeRates } from "@/repositories/payeeRates";
import { findUpiForPaying } from "@/repositories/profiles";
import { findDisputesFor, latestByTarget, type DisputeKind } from "@/repositories/disputes";
import type { PayTo } from "@/features/money/components/PaySheet";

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
 *  Pay and Dispute since part 5 — each through the RPCs that already guard
 *  them (only the payer's owner records). Every figure is the one money list (`repositories/ledger.ts`)
 *  narrowed by `entriesWith`, so it can show nothing the Invoices screen of the
 *  same side cannot. ⚠ `?as` is RE-CHECKED: money is the owner's (R79), and a
 *  URL is a request, never an authority. No `loading.tsx`: a redirect inside a
 *  streamed boundary goes out as a 200. */
export default async function YouAndRoute({
  params,
  searchParams,
}: {
  params: Promise<{ kind: string; id: string }>;
  searchParams: Promise<{ as?: string; show?: string; period?: string; pay?: string }>;
}) {
  const [{ kind, id }, { as, show, period, pay: searchPay }] = await Promise.all([params, searchParams]);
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

  /* ── PART 6: ONE PAGE PER COUNTERPARTY. Money (this page's own) is the default;
     the views that were their own routes until 6 Dec 2026 are its `?show=` tabs,
     each re-checking its own seat exactly as it did as a route. A crew has no
     money, so it IS its practices and stats. ── */
  if (kind === "crew") {
    return <OtherCrewDetailServer crewId={id} asked={show} />;
  }
  const moneyHref = as ? `/with/${kind}/${id}?as=${as}` : `/with/${kind}/${id}`;
  if (show && show !== "money") {
    const back = <YouAndLink href={moneyHref} label="All money between you" />;
    if (kind === "person" && as) {
      return (
        <>
          {back}
          <PersonDetail businessId={as} userId={id} asked={show} askedPeriod={period} base={moneyHref} />
        </>
      );
    }
    if (kind === "business" && as) {
      return (
        <>
          {back}
          <RenterDetail businessId={as} payerBusinessId={id} />
        </>
      );
    }
    if (kind === "business") {
      return (
        <>
          {back}
          <OtherBusinessDetailServer businessId={id} asked={show} pay={searchPay} />
        </>
      );
    }
  }
  const memberships = await findMyMemberships(supabase);
  const now = stampNow();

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
    redirect(seat ? `/business/${seat.business.id}/money?show=activity` : "/money?show=activity");
  }
  const entries = entriesWith(all, party);

  /* ── THEIR NAME ── */
  let name = entries[0]?.who ?? "";
  let eyebrow = kind === "person" ? "PERSON" : "STUDIO";
  let artistPage = false;
  let avatarPath: string | null = null;
  if (kind === "person") {
    const p = await findProfileById(supabase, id).catch(() => null);
    name = p?.fullName || name || "Somebody";
    avatarPath = p?.avatarPath ?? null;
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
  let pay: PayTo | null = null;
  if (seat && kind === "person") {
    const [ledger, rates, upi] = await Promise.all([
      findBusinessPayLedger(supabase, seat.business.id, now.toISOString()).catch(() => null),
      findPayeeRates(supabase, seat.business.id).catch(() => new Map<string, number>()),
      /* the RPC answers null for anyone the owner may not pay; fails soft */
      findUpiForPaying(supabase, id, seat.business.id).catch(() => null),
    ]);
    const row = ledger?.people.find((p) => p.userId === id);
    if (row && row.unsettledCount > 0) owed.push(`${plural(row.unsettledCount, "class or enquiry", "classes and enquiries")} still to pay them for`);
    /* part 5: Pay is here — a team member or a guest, the same sheet. Somebody
       with no work here and no payment yet is not somebody this business pays. */
    if (row || entries.length > 0) {
      pay = { kind: "person", businessId: seat.business.id, userId: id, name, avatarPath, rateInr: rates.get(id) ?? 0, unpaid: row?.unpaid ?? [], unpaidEnquiries: row?.unpaidEnquiries ?? [], upi };
    }
    /* the tabs exist only for somebody on the team or a guest with work here —
       the person page answers 404 for anybody else (somebody paid once and since
       gone), and a door to a 404 is the broken-APK look Rule 14 guards against */
    const team = await findBusinessTeam(supabase, seat.business.id).catch(() => []);
    const onTeam = team.some((m) => m.userId === id);
    const guest = onTeam
      ? false
      : (await findBusinessGuests(supabase, seat.business.id, team.map((m) => m.userId)).catch(() => [])).some((g) => g.userId === id);
    if (onTeam || guest) {
      doors.push(
        { href: `${moneyHref}&show=classes`, label: onTeam ? "Classes, stats and Manage" : "Classes and stats" },
        { href: `${moneyHref}&show=payments`, label: "Rate, payment records and rent" }
      );
    }
  } else if (seat && kind === "business") {
    if (seat.business.type === "studio") doors.push({ href: `${moneyHref}&show=classes`, label: "Classes they hold here" });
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
    if (venue && myPage) pay = { kind: "rent", payerBusinessId: myPage.id, venueBusinessId: id, venueName: name, unpaid: venue.unpaid };
    if (studio || venue || memberships.some((m) => m.business.id === id)) {
      doors.push({ href: `${moneyHref}?show=${studio || memberships.some((m) => m.business.id === id) ? "classes" : "rent"}`, label: venue ? "Your work there and rent" : "Your work there" });
    }
    doors.push({ href: publicProfilePath({ id, type: artistPage ? "artist_page" : "studio" }), label: artistPage ? "Their page" : "Their studio page" });
  } else if (!seat && kind === "person") {
    doors.push({ href: `/person/${id}`, label: "Their profile" });
  }

  /* ── part 5: A DISPUTE CONTROL ON EVERY PAYMENT AND RENT LINE — the whole
     payment's dispute (`payout` / `rent_payment`); the RPCs decide who may raise
     or answer. Paid TO them → you are the payer; paid to YOU → you were paid. */
  const targets = new Map<string, { kind: DisputeKind; targetId: string; side: "paid" | "payer" }>();
  for (const e of entries) {
    const side = e.direction === "out" ? "payer" : "paid";
    if (e.kind === "payout") targets.set(e.id, { kind: "payout", targetId: e.id.startsWith("payout:") ? e.id.slice(7) : e.id, side });
    else if (e.kind === "rent") targets.set(e.id, { kind: "rent_payment", targetId: e.id.split(":")[0], side });
  }
  const tv = [...targets.values()];
  const found = tv.length
    ? latestByTarget(
        await findDisputesFor(supabase, {
          payoutIds: tv.filter((t) => t.kind === "payout").map((t) => t.targetId),
          rentPaymentIds: tv.filter((t) => t.kind === "rent_payment").map((t) => t.targetId),
        }).catch(() => [])
      )
    : new Map();
  const disputes = Object.fromEntries([...targets.entries()].map(([eid, t]) => [eid, { ...t, dispute: found.get(t.targetId) ?? null }]));

  return (
    <YouAndScreen
      pay={pay}
      openPayOnLoad={pay !== null && searchPay === "1"}
      disputes={disputes}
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
