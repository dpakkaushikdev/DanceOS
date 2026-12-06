import { redirect } from "next/navigation";
import { StaffDesk } from "@/features/staff/components/StaffDesk";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { findSentInvites } from "@/repositories/invites";
import { findProfilePhotoPaths } from "@/repositories/profiles";
import { sentTeamAnsweredRow } from "@/features/inbox/inviteRows";
import { findBusinessPayLedger } from "@/repositories/payouts";
import { findMyMemberships, findBusinessTeam, runsTheBusiness } from "@/repositories/businesses";
import { findTeamClassCounts } from "@/repositories/teamMemberWork";
import { findRenters, findRentVenues } from "@/repositories/rent";
import type { GuestSummary } from "@/features/staff/components/GuestsOnDesk";
import { loadOtherTeams } from "@/features/staff/server/loadOtherTeams";
import { crewTeamsWaiting, otherTeamsPartOf, studioTeamsWaiting, type OtherTeamsPart } from "@/features/staff/otherTeams";
import { findBusinessGuests } from "@/repositories/payeeRates";

/* the clock, stamped once outside render (react-hooks/purity) */
const stampNowIso = (): string => new Date().toISOString();

export default async function BusinessStaffPage({
  params,
  searchParams,
}: {
  params: Promise<{ businessId: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { businessId } = await params;
  const sp = await searchParams;
  const asked = sp.show;
  const wantsNew = sp.new === "1";
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  /* ⚠ THE SEAT HAS TO RUN THE BUSINESS (28 Sep 2026). This was membership-only,
     so a visiting teacher who had accepted one class read the whole roster —
     every colleague's name and seat, every invite the studio had sent, and the
     ledger of what it had paid each of them. `MEMBER_POWER_NOTE` never claimed
     that, which is what makes it a gate rather than a new rule. ⚠ The role rides
     the guard's own query now, so the separate `findMyMembershipRole` is gone. */
  const seat = (await findMyMemberships(supabase)).find((m) => m.business.id === businessId);
  if (!seat || !runsTheBusiness(seat.memberRole)) {
    redirect("/business");
  }
  const business = seat.business;
  const myRole = seat.memberRole;

  /* ⚠ WHO MAY REMOVE ANOTHER OWNER is read by the Member Detail page now
     (4 Oct 2026): the Manage sheet moved there, so this desk no longer asks */
  /* ⚠ EVERY INVITE THE DESK HAS SENT (11 Oct 2026): the pending ones are the
     WAITING rows, the answered ones the head's Answered sheet, as on Classes */
  const [team, sent, ledger] = await Promise.all([
    findBusinessTeam(supabase, businessId),
    findSentInvites(supabase, businessId),
    /* WHAT THIS BUSINESS HAS PAID ITS PEOPLE (19 Sep 2026, the user: "able to pay
       them, track payment history"). One read for the whole desk — every row
       carries its `userId`, so a person's history is that list filtered, rather
       than a query per person opened. It fails soft: a Team desk must not break
       over a money read. */
    findBusinessPayLedger(supabase, businessId, stampNowIso()).catch(() => null),
  ]);
  /* each member's Classes figure (4 Oct 2026, the user: "Paid Payments and Classes
     for - Team Member Cards") — the Member Detail page's own rule, one batch for
     the desk; a failed read draws no figure rather than a wrong one */
  /* the person asked wears their own picture (12 Oct 2026) — one read for every
     invite the desk sent; an address-only invite has no person and keeps initials */
  const faces = await findProfilePhotoPaths(supabase, sent.map((i) => i.userId ?? "")).catch(() => ({}) as Record<string, string | null>);
  const faceOf = (i: (typeof sent)[number]) => (i.userId ? (faces[i.userId] ?? null) : null);
  const invites = sent.filter((i) => i.status === "pending").map((i) => ({ ...i, photoPath: faceOf(i) }));
  const answered = sent.flatMap((i) => {
    const row = sentTeamAnsweredRow(i, faceOf(i));
    return row ? [row] : [];
  });
  /* ⚠ MY TEAM · ARTIST TEAMS (11 Oct 2026, the user: "Team section to have two
     columns My Team … and Artist Teams which manages team invites from artist").
     Only on the viewer's OWN artist page — a studio's desk is its team alone,
     and a studio's invitations are answered on the Studios hub. */
  const ownArtistPage = business.type === "artist_page" && myRole === "owner";
  /* ⚠ NO "PAID TO YOU" ON THIS DESK (19 Oct 2026, the user: "for users paid to
     you section should be inside the team you are a part of") — each team's
     payments are its Other Teams Detail page's Paid column */
  const [classCounts, artistData, rentVenues, renting] = await Promise.all([
    findTeamClassCounts(supabase, businessId, team.map((m) => m.userId)).catch(() => null),
    ownArtistPage ? loadOtherTeams(supabase, user.id) : Promise.resolve(null),
    /* RENT (18 Oct 2026): an artist pays the studios that hold its classes from
       Other Teams; a studio sees who rents its rooms on its own Team desk */
    ownArtistPage ? findRentVenues(supabase, businessId).catch(() => []) : Promise.resolve([]),
    business.type === "studio" && myRole === "owner" ? findRenters(supabase, businessId).catch(() => []) : Promise.resolve([]),
  ]);
  /* GUESTS (30 Nov 2026): people with work here who are not on the team — a guest
     artist, an outside assistant, the enquiry team. No money on the card; the
     card opens their Person detail, which is the owner's. Fails soft. */
  const guests = myRole === "owner" ? await findBusinessGuests(supabase, businessId, team.map((m) => m.userId)).catch(() => []) : [];
  /* ⚠ AN ARTIST RENTING OUR ROOMS IS A GUEST ARTIST (6 Dec 2026, the user: "the
     artist renting your room technically are guest artists so why a separate list
     for it in teams for studios"). There is no "Renting your rooms" list: a team
     member who rents keeps "Rents rooms" on their own card; anybody else is a
     GUEST card ("Rents your rooms"), whose person page carries the Rent column. */
  const onTeam = new Set(team.map((m) => m.userId));
  const renterOwners: string[] = [];
  const guestCards: GuestSummary[] = guests.map((g) => ({
    userId: g.userId,
    name: g.name,
    avatarPath: g.avatarPath,
    city: g.city,
    word: g.guestWord,
    classCount: g.classCount,
    enquiryCount: g.enquiryCount,
    /* an invite already waiting on them — the card says so instead of
       offering a second one (4 Dec 2026) */
    asked: invites.some((i) => i.userId === g.userId && i.status === "pending"),
  }));
  for (const r of renting) {
    if (!r.ownerUserId) continue;
    if (onTeam.has(r.ownerUserId)) {
      renterOwners.push(r.ownerUserId);
      continue;
    }
    const already = guestCards.find((g) => g.userId === r.ownerUserId);
    if (already) {
      /* teaches or assists here too — one card, both said */
      if (!already.rents) already.word = `${already.word} · Rents your rooms`;
      already.rents = true;
      already.classCount += r.classes;
      continue;
    }
    guestCards.push({
      userId: r.ownerUserId,
      name: r.ownerName ?? r.payerName,
      avatarPath: r.photoPath,
      city: null,
      word: "Rents your rooms",
      classCount: r.classes,
      enquiryCount: 0,
      asked: invites.some((i) => i.userId === r.ownerUserId && i.status === "pending"),
      rents: true,
    });
  }
  /* `?show=artists` is the column's name before 18 Oct 2026 — Rule 14 */
  /* and `?show=other` the one column's name until 4 Dec 2026 — both land on
     Studios (or Crews when only a crew ask waits); with no word, the column
     where somebody is waiting on an answer */
  let initialColumn: "mine" | OtherTeamsPart = "mine";
  if (artistData) {
    const part = otherTeamsPartOf(asked, artistData);
    if (part) initialColumn = part;
    else if (asked === undefined) {
      if (studioTeamsWaiting(artistData) > 0) initialColumn = "studios";
      else if (crewTeamsWaiting(artistData) > 0) initialColumn = "crews";
    }
  }

  return (
    <StaffDesk
      openAdd={wantsNew}
      businessId={businessId}
      businessName={business.name}
      businessType={business.type}
      team={team}
      invites={invites}
      answered={answered}
      payments={ledger?.payouts ?? []}
      payLedger={myRole === "owner" ? ledger : null}
      rentVenues={rentVenues}
      renterOwners={renterOwners}
      guests={guestCards}
      classCounts={classCounts ? Object.fromEntries(classCounts) : null}
      // asking and removing are the owner's alone (§10.9); everyone else reads
      isOwner={myRole === "owner"}
      meUserId={user.id}
      otherTeams={artistData ? { data: artistData, stayOn: `/business/${businessId}/staff?show=studios` } : null}
      initialColumn={initialColumn}
    />
  );
}
