import type { ReactNode } from "react";
import { notFound, redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { findArtistPageOwners, findBusinessTeam, findMyMemberships, type TeamMember } from "@/repositories/businesses";
import { entriesWith, findBusinessMoneyLedger, findPersonLedger, ledgerTotals, type LedgerEntry, type LedgerParty } from "@/repositories/ledger";
import { findBusinessPayLedger, findMyEarnings, findPersonPayHistory } from "@/repositories/payouts";
import { findProfileById, findUpiForPaying } from "@/repositories/profiles";
import { findPublicBusiness } from "@/repositories/publicProfile";
import { findClassesHeldByRenter, findRenters, findRentReceivedByPerson, findRentVenues } from "@/repositories/rent";
import { findBusinessGuests, findPayeeRates } from "@/repositories/payeeRates";
import { findDisputesFor, latestByTarget, type DisputeKind, type PaymentDispute } from "@/repositories/disputes";
import { findTeamMemberWork, type TeamMemberWork } from "@/repositories/teamMemberWork";
import { findPrincipalOwner } from "@/repositories/invites";
import { findMyEnquiryJobs } from "@/repositories/enquiryTeam";
import { findCrewMembers, findMyMemberCrews } from "@/repositories/crews";
import { findMyCrewPractices, findMyPracticeCheckIns } from "@/repositories/crewPractices";
import { publicProfilePath } from "@/lib/routes/publicProfile";
import { DOS_TOOLS } from "@/features/businesses/components/biz-kit";
import { PartyPage, type PartyColumn } from "@/features/money/components/PartyPage";
import { MoneyPanel } from "@/features/money/components/MoneyPanel";
import type { PayTo } from "@/features/money/components/PaySheet";
import { ToolChip, type ToolFact } from "@/components/ui/ToolCard";
import { MemberManage } from "@/features/staff/components/MemberManage";
import { TeamClassesPanel } from "@/features/staff/components/TeamClassesPanel";
import { PersonStatsPanel } from "@/features/staff/components/PersonStatsPanel";
import { EarningsBreakup, parseEarnPeriod } from "@/features/staff/components/EarningsBreakup";
import { PayHistoryExport } from "@/features/staff/components/PayHistoryExport";
import { PaidCovers } from "@/features/payouts/components/PaidCovers";
import { RentLedger } from "@/features/payouts/components/RentLedger";
import { CrewPracticesPanel, CrewStatsPanel, OtherBusinessClassesPanel, OtherBusinessStatsPanel } from "@/features/staff/components/TeamWorkPanels";
import { CrewI } from "@/features/crews/components/crew-kit";
import { teamSeatOf } from "@/features/inbox/inviteRows";
import { SUB } from "@/lib/design/tokens";
import { KIND_WORD, kindOf } from "@/types/profile";
import { MEMBER_LABEL, MEMBER_ROLE_WORD } from "@/types/staff";
import { CREW_ROLE_WORD, CREW_TINT } from "@/types/crew";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/* the clock, stamped once outside render (react-hooks/purity) */
const stampNow = (): Date => new Date();

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const monthWords = (iso: string) => new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(iso));
const EMPTY = "Every payment, payout, rent and refund between you shows up here.";

/** THE RELATIONSHIP PAGE (team re-cut T1, 6 Dec 2026; "You & {name}" since the
 *  money re-cut part 4) — ONE ROUTE for every counterparty: `/with/person/{userId}`,
 *  `/with/business/{businessId}` (a studio or an artist page), `/with/crew/{crewId}`.
 *  `?as={businessId}` reads it from a business you own; without it, from you —
 *  your own money and your artist page's, which is the same person's money.
 *
 *  One page (`PartyPage`): their card on top, then the columns this relationship
 *  has (`docs/TEAM-RECUT.md`): business → person: Money · Classes · Stats;
 *  you → a team you are on: Money · Classes · Stats (+ Rent); studio → a renter:
 *  Money · Classes; anybody else you paid or were paid by: Money (+ Rent); crew:
 *  Practices · Stats. Every column's data is read here, once.
 *
 *  ⚠ Rule 14: every older `?show=` still lands — performance on Stats; settle,
 *  earnings, paid, payments and anything unknown on Money; `pay=1` opens the one
 *  Pay on Money. ⚠ `?as` is RE-CHECKED: money is the owner's (R79), and a URL is
 *  a request, never an authority. No `loading.tsx`: a redirect inside a streamed
 *  boundary goes out as a 200. */
export default async function PartyRoute({
  params,
  searchParams,
}: {
  params: Promise<{ kind: string; id: string }>;
  searchParams: Promise<{ as?: string; show?: string; period?: string; pay?: string }>;
}) {
  const [{ kind, id }, { as, show: asked, period, pay: searchPay }] = await Promise.all([params, searchParams]);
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
  const now = stampNow();
  const base = as ? `/with/${kind}/${id}?as=${as}` : `/with/${kind}/${id}`;

  /* ── A CREW YOU ARE IN — no money; a confirmed seat you do not lead ── */
  if (kind === "crew") {
    const crew = (await findMyMemberCrews(supabase).catch(() => [])).find((c) => c.id === id);
    if (!crew) {
      redirect("/team?show=crews");
    }
    const [members, all] = await Promise.all([findCrewMembers(supabase, id).catch(() => []), findMyCrewPractices(supabase, {})]);
    const mine = members.find((m) => m.userId === user.id && m.status === "confirmed");
    /* `my_crew_practices` is every crew the caller is on — this crew's, said out loud */
    const practices = all.filter((p) => p.crewId === id);
    const checkedIn = await findMyPracticeCheckIns(supabase, user.id, practices.map((p) => p.id)).catch(() => new Set<string>());
    const nowMs = now.getTime();
    return (
      <PartyPage
        kind="crew"
        tint={CREW_TINT}
        name={crew.name}
        photoPath={crew.photo}
        icon={<CrewI size={24} color="#fff" />}
        eyebrow="Crew · Your work"
        sub={[crew.city, `In since ${monthWords(crew.since)}`].filter(Boolean).join(" · ")}
        profileHref={`/crew/${crew.id}`}
        right={<ToolChip word={CREW_ROLE_WORD[mine?.role ?? "member"].toUpperCase()} fg={SUB} bg="var(--el)" />}
        base={base}
        show={asked === "stats" ? "stats" : "practices"}
        columns={[
          { key: "practices", label: "Practices", aria: `Practices with ${crew.name}`, node: <CrewPracticesPanel practices={practices} checkedIn={checkedIn} now={nowMs} /> },
          { key: "stats", label: "Stats", aria: `Your stats with ${crew.name}`, node: <CrewStatsPanel practices={practices} checkedIn={checkedIn} now={nowMs} tint={CREW_TINT} /> },
        ]}
      />
    );
  }

  const memberships = await findMyMemberships(supabase);
  const party: LedgerParty = { kind, id };

  /* ── WHO "YOU" ARE ── */
  const seat = as ? memberships.find((m) => m.business.id === as) : undefined;
  if (as && (!seat || seat.memberRole !== "owner")) {
    redirect(`/business/${as}/staff`);
  }
  if ((seat && kind === "business" && id === seat.business.id) || (kind === "person" && id === user.id)) {
    /* "you & you" is the Invoices screen — and from your own business too (rent
       re-cut R2, 6 Dec 2026): nobody pays themselves, so there is no page for it */
    redirect(seat ? `/business/${seat.business.id}/money?show=activity` : "/money?show=activity");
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
  const entries = entriesWith(all, party);

  /* What each branch fills in: the card, what is owed, who Pay pays, the extra
     dispute targets its own lists show, and its columns after Money. */
  const owed: string[] = [];
  let pay: PayTo | null = null;
  let name = entries[0]?.who ?? "";
  let card: {
    kind: string;
    tint: string;
    photoPath: string | null;
    eyebrow: string;
    eyebrowTint?: string;
    sub?: string | null;
    profileHref?: string | null;
    right?: ReactNode;
    facts?: ToolFact[];
  } = { kind, tint: DOS_TOOLS.team.c, photoPath: null, eyebrow: kind === "person" ? "Person" : "Studio" };
  const extraPayoutIds: string[] = [];
  const extraRentIds: string[] = [];
  /* built once the dispute map is read — every column that lists payments needs it */
  /* what the Money column adds for a person on your team or a guest: the rate,
     what each payout covered, the rent their artist page paid you, the CSV */
  let moneyMore:
    | ((d: Record<string, PaymentDispute>) => { rate: { businessId: string; userId: string; name: string; rateInr: number }; covered: Record<string, ReactNode>; summary: ReactNode; after: ReactNode; foot: ReactNode })
    | null = null;
  let more: ((d: Record<string, PaymentDispute>) => PartyColumn[]) | null = null;
  let show: string = "money";

  if (seat && kind === "person") {
    /* ── BUSINESS → PERSON: Money · Classes · Stats (team or guest) ── */
    const businessId = seat.business.id;
    const [team, ledger, rates, upi, profile] = await Promise.all([
      findBusinessTeam(supabase, businessId).catch(() => [] as TeamMember[]),
      findBusinessPayLedger(supabase, businessId, now.toISOString()).catch(() => null),
      findPayeeRates(supabase, businessId).catch(() => new Map<string, number>()),
      /* the RPC answers null for anyone the owner may not pay; fails soft */
      findUpiForPaying(supabase, id, businessId).catch(() => null),
      findProfileById(supabase, id).catch(() => null),
    ]);
    const seated = team.find((m) => m.userId === id) ?? null;
    const guest = seated ? null : ((await findBusinessGuests(supabase, businessId, team.map((m) => m.userId)).catch(() => [])).find((g) => g.userId === id) ?? null);
    const member: TeamMember | null = seated ? { ...seated, payPerSessionInr: rates.get(id) ?? seated.payPerSessionInr } : guest;
    name = member?.name || profile?.fullName || name || "Somebody";
    const avatarPath = member?.avatarPath ?? profile?.avatarPath ?? null;
    const row = ledger?.people.find((p) => p.userId === id);
    if (row && row.unsettledCount > 0) owed.push(`${plural(row.unsettledCount, "class or enquiry", "classes and enquiries")} still to pay them for`);
    /* Somebody with no work here and no payment yet is not somebody this business pays. */
    /* …but anybody on the team or a guest always has it (the old person page's Pay
       was always there — a salary is paid before any session) */
    if (member || row || entries.length > 0) {
      pay = { kind: "person", businessId, userId: id, name, avatarPath, rateInr: rates.get(id) ?? 0, unpaid: row?.unpaid ?? [], unpaidEnquiries: row?.unpaidEnquiries ?? [], upi };
    }
    /* ⚠ AN ARTIST RENTING YOUR ROOMS IS A GUEST ARTIST (6 Dec 2026, the user: "the
       artist renting your room technically are guest artists so why a separate
       list"). Their rent — with the artist PAGE they rent through — is a Rent
       column of THIS page: the shared rent view, with the studio's price editor. */
    const isStudio = seat.business.type === "studio";
    const renting = isStudio ? await findRenters(supabase, businessId).catch(() => []) : [];
    const rentPages = renting.filter((r) => r.ownerUserId === id);
    const rentData = rentPages.length
      ? await (async () => {
          const received = await findRentReceivedByPerson(supabase, businessId).catch(() => []);
          return Promise.all(
            rentPages.map(async (r) => ({
              payerName: r.payerName,
              payments: received.filter((p) => p.payerBusinessId === r.payerBusinessId),
              classes: await findClassesHeldByRenter(supabase, businessId, r.payerBusinessId, now.toISOString()).catch(() => []),
            }))
          );
        })()
      : [];
    extraRentIds.push(...rentData.flatMap((r) => r.payments.map((p) => p.id)));
    const rentCols = (disputes: Record<string, PaymentDispute>): PartyColumn[] =>
      rentData.length
        ? [
            {
              key: "rent",
              label: "Rent",
              aria: `Rent ${name} pays for your rooms`,
              node: (
                <div data-testid="member-rent">
                  {rentData.map((r) => (
                    <RentLedger key={r.payerName} side="venue" otherName={r.payerName} payments={r.payments} disputes={disputes} classes={r.classes} venueBusinessId={businessId} />
                  ))}
                </div>
              ),
            },
          ]
        : [];
    const rentsWord = rentPages.length ? "Rents your rooms" : null;
    card = {
      kind: "person",
      tint: DOS_TOOLS.team.c,
      photoPath: avatarPath,
      eyebrow: member
        ? `${guest?.guestWord ?? MEMBER_ROLE_WORD[member.role]} · ${rentsWord && guest ? rentsWord : KIND_WORD[kindOf(member.isArtist)]}`
        : rentsWord
          ? `Artist · ${rentsWord}`
          : "Person",
      eyebrowTint: member ? MEMBER_LABEL[member.role].colour : rentsWord ? DOS_TOOLS.rooms.c : undefined,
      sub: member?.city || profile?.city || null,
      profileHref: `/person/${id}`,
    };
    if (!member && rentData.length) {
      /* only renting here: their page's classes in your rooms, and the Rent column */
      card.facts = [{ label: "Classes here", value: rentPages.reduce((n, r) => n + r.classes, 0), testId: "renter-classes" }];
      more = rentCols;
      show = "rent";
    }
    if (member) {
      /* the person page's own reads, now columns of this one page */
      const [history, work, principalOwnerId] = await Promise.all([
        findPersonPayHistory(supabase, businessId, id),
        findTeamMemberWork(supabase, businessId, id, now, { businessName: seat.business.name, memberName: member.name, memberPhoto: member.avatarPath }),
        /* the Manage pill's Remove on an owner; a null simply draws no Remove */
        seated ? findPrincipalOwner(supabase, businessId).catch(() => null) : Promise.resolve(null),
      ]);
      extraPayoutIds.push(...history.payouts.map((p) => p.id));
      const tint = DOS_TOOLS.team.c;
      card.facts = [
        { label: work.classes.length === 1 ? "Class" : "Classes", value: work.classes.length, testId: "team-class-count" },
        { label: "Students", value: work.dancers, testId: "team-dancers" },
      ];
      if (seated) {
        /* ⚠ MANAGE IS A PILL ON THE TOP RIGHT (4 Oct 2026) — their role, their permissions, Remove */
        card.right = <MemberManage businessId={businessId} businessType={seat.business.type} member={member} meUserId={user.id} principalOwnerId={principalOwnerId} tint={tint} />;
      }
      /* T2: Money is one column — the rate, every payout's lines under its row,
         the rent their artist page paid you, and the CSV at the foot */
      moneyMore = () => ({
        rate: { businessId, userId: id, name: member.name, rateInr: member.payPerSessionInr ?? 0 },
        /* the statement is money, so it heads Money (6 Dec 2026, "simpler person page") */
        summary: <EarningsBreakup history={history} work={work} period={parseEarnPeriod(period)} base={base} />,
        /* ⚠ ONE KIND OF DISPUTE (6 Dec 2026): the whole payment's, in its receipt —
           the lines below are what it covered, read-only */
        covered: Object.fromEntries(
          history.payouts.map((p) => [
            `payout:${p.id}`,
            p.sessions.length > 0 || p.enquiries.length > 0 ? (
              <PaidCovers sessions={p.sessions} enquiries={p.enquiries} />
            ) : (
              /* ⚠ NOT AN EMPTY LIST — `record_team_payment` writes a payout with no session lines ON PURPOSE (R35) */
              <div style={{ fontSize: 10.5, color: SUB }}>Not against sessions.{p.note ? ` ${p.note}` : ""}</div>
            ),
          ])
        ),
        after: null,
        /* one line per SESSION — the only export that knows which (29 Sep 2026) */
        foot: <PayHistoryExport personName={member.name} businessName={seat.business.name} payouts={history.payouts} />,
      });
      /* the statement's breakup and its period chips are figures: Stats; and when
         their artist page rents your rooms, the Rent column last */
      /* ⚠ WORK — Classes and Stats were two tabs about one thing (6 Dec 2026,
         "simpler person page"): the figures on top, the classes below */
      more = (disputes) => [
        {
          key: "work",
          label: "Work",
          aria: `${member.name}'s work here`,
          node: (
            <>
              <PersonStatsPanel work={work} tint={tint} />
              <TeamClassesPanel classes={work.classes} tint={tint} memberName={member.name} businessName={seat.business.name} isStudio={isStudio} />
            </>
          ),
        },
        ...rentCols(disputes),
      ];
      /* ⚠ Rule 14 aliases: performance → Stats; earnings, and the old money column's
         period links (`?show=payments&period=…`), → Stats, where the breakup is now;
         payments, settle, paid, money and anything else → Money */
      /* ⚠ Rule 14 aliases: classes, stats, performance → Work; earnings, payments,
         settle, paid, money and anything else → Money (the breakup is there now) */
      show =
        asked === "rent" && rentData.length
          ? "rent"
          : asked === "work" || asked === "classes" || asked === "stats" || asked === "performance"
            ? "work"
            : "money";
    }
  } else if (seat && kind === "business") {
    /* ── YOUR BUSINESS → ANOTHER: a studio's renter is Money · Classes ── */
    const b = await findPublicBusiness(supabase, id).catch(() => null);
    name = b?.name || name || "A studio";
    card = { kind: b?.type === "artist_page" ? "artist_page" : "studio", tint: DOS_TOOLS.studios.c, photoPath: b?.photoPath ?? null, eyebrow: b?.type === "artist_page" ? "Artist page" : "Studio", sub: b?.city ?? null, profileHref: b ? publicProfilePath(b) : null };
    if (seat.business.type === "studio") {
      const venueId = seat.business.id;
      const [payments, classes, renters] = await Promise.all([
        findRentReceivedByPerson(supabase, venueId).then((r) => r.filter((p) => p.payerBusinessId === id)).catch(() => []),
        findClassesHeldByRenter(supabase, venueId, id, now.toISOString()).catch(() => []),
        findRenters(supabase, venueId).catch(() => []),
      ]);
      if (payments.length > 0 || classes.length > 0) {
        const renter = renters.find((r) => r.payerBusinessId === id);
        /* ⚠ A RENTER IS A GUEST ARTIST (6 Dec 2026): one page per person — this
           address (old desk cards, To do) forwards to theirs, on its Rent column */
        if (renter?.ownerUserId) {
          redirect(`/with/person/${renter.ownerUserId}?as=${venueId}&show=rent`);
        }
        const payerName = payments[0]?.payerName ?? renter?.payerName ?? name;
        name = renter?.ownerName ?? payerName;
        card = {
          kind: "renter",
          tint: DOS_TOOLS.rooms.c,
          photoPath: renter?.photoPath ?? card.photoPath,
          eyebrow: "Artist · Rents your rooms",
          sub: name !== payerName ? payerName : null,
          profileHref: renter?.ownerUserId ? `/person/${renter.ownerUserId}` : card.profileHref,
        };
        extraRentIds.push(...payments.map((p) => p.id));
        more = (disputes) => [
          {
            key: "classes",
            label: "Classes",
            aria: `Classes ${name} holds here`,
            node: <RentLedger side="venue" otherName={payerName} payments={payments} disputes={disputes} classes={classes} venueBusinessId={venueId} />,
          },
        ];
        show = asked && asked !== "money" && asked !== "payments" && asked !== "paid" ? "classes" : "money";
      }
    }
  } else if (kind === "business") {
    /* ── YOU → A STUDIO OR AN ARTIST'S TEAM: Money · Classes · Stats (+ Rent) ── */
    const seatRow = memberships.find((m) => m.business.id === id && m.memberRole !== "owner" && (m.business.type === "studio" || m.business.type === "artist_page")) ?? null;
    const [b, owners, earnings, venues, me] = await Promise.all([
      findPublicBusiness(supabase, id).catch(() => null),
      findArtistPageOwners(supabase, [id]).catch(() => ({}) as Awaited<ReturnType<typeof findArtistPageOwners>>),
      findMyEarnings(supabase, user.id, now.toISOString()).catch(() => null),
      myPage ? findRentVenues(supabase, myPage.id).catch(() => []) : Promise.resolve([]),
      findProfileById(supabase, user.id).catch(() => null),
    ]);
    const owner = owners[id] ?? null;
    const artistPage = b?.type === "artist_page" || seatRow?.business.type === "artist_page";
    /* an artist page you own is never "somebody else's team" */
    const seated = seatRow && !(owner && owner.userId === user.id) ? seatRow : null;
    name = (artistPage ? owner?.name : null) || b?.name || seatRow?.business.name || name || "A studio";
    const studio = earnings?.studios.find((s) => s.businessId === id);
    if (studio && studio.unsettled > 0) owed.push(`${plural(studio.unsettled, "class or enquiry", "classes and enquiries")} they still have to pay you for`);
    const venue = venues.find((v) => v.venueBusinessId === id) ?? null;
    const rentDue = venue ? venue.unpaid.filter((s) => s.ended).length : 0;
    if (rentDue > 0) owed.push(`Rent still to pay for ${plural(rentDue, "class", "classes")}`);
    if (venue && myPage) pay = { kind: "rent", payerBusinessId: myPage.id, venueBusinessId: id, venueName: venue.venueName || name, unpaid: venue.unpaid };
    const tint = artistPage ? DOS_TOOLS.team.c : DOS_TOOLS.studios.c;
    const word = seated ? teamSeatOf(seated.memberRole) : null;
    card = {
      kind: artistPage ? "artist_page" : "studio",
      tint,
      photoPath: (artistPage ? owner?.photoPath : null) ?? b?.photoPath ?? seatRow?.business.photoPath ?? null,
      eyebrow: artistPage ? (seated ? "Artist · Your work" : "Artist page") : seated ? "Studio · Your work" : venue ? "Studio · You rent here" : "Studio",
      sub: [b?.area, b?.city].filter(Boolean).join(", ") || null,
      profileHref: artistPage ? (owner ? `/person/${owner.userId}` : null) : b ? publicProfilePath(b) : null,
      right: word ? <ToolChip word={word.word} fg={word.colour} bg={`${word.colour}1f`} /> : undefined,
    };
    let work: TeamMemberWork | null = null;
    let jobs: Awaited<ReturnType<typeof findMyEnquiryJobs>> = [];
    if (seated) {
      [work, jobs] = await Promise.all([
        findTeamMemberWork(supabase, id, user.id, now, { businessName: seated.business.name, memberName: me?.fullName ?? "", memberPhoto: me?.avatarPath ?? null }),
        /* ⚠ `my_enquiry_jobs` names its host by NAME only, so a job is matched on
           the business's name — two businesses with one name would share a list */
        findMyEnquiryJobs(supabase)
          .then((all) => all.filter((j) => j.hostName === seated.business.name))
          .catch(() => []),
      ]);
    }
    /* the rent side: you PAID it, so you answer a dispute the studio raises */
    if (venue) extraRentIds.push(...venue.payments.map((p) => p.id));
    /* the classes your page holds in their rooms — the same rows the studio reads,
       so both sides' Rent views say the same thing (rent re-cut follow-up) */
    const heldThere = venue && myPage ? await findClassesHeldByRenter(supabase, id, myPage.id, now.toISOString()).catch(() => []) : [];
    more = (disputes) => [
      ...(work
        ? [
            /* WORK — the figures on top, your classes and enquiries below (6 Dec 2026) */
            {
              key: "work",
              label: "Work",
              aria: `Your work with ${name}`,
              node: (
                <>
                  <OtherBusinessStatsPanel work={work} tint={tint} />
                  <OtherBusinessClassesPanel work={work} jobs={jobs} tint={tint} name={name} meName={me?.fullName ?? ""} isStudio={!artistPage} />
                </>
              ),
            },
          ]
        : []),
      ...(venue && myPage
        ? [
            {
              key: "rent",
              label: "Rent",
              aria: `Rent with ${name}`,
              node: (
                <div data-testid="other-detail-rent">
                  <RentLedger side="payer" otherName={venue.venueName || name} payments={venue.payments} disputes={disputes} classes={heldThere} />
                </div>
              ),
            },
          ]
        : []),
    ];
    /* Rule 14: classes and stats were two tabs — both land on Work */
    show = asked === "rent" ? "rent" : asked === "work" || asked === "classes" || asked === "stats" ? "work" : "money";
  } else {
    /* ── YOU → A PERSON: whatever was paid between you ── */
    const p = await findProfileById(supabase, id).catch(() => null);
    name = p?.fullName || name || "Somebody";
    card = { kind: "person", tint: DOS_TOOLS.team.c, photoPath: p?.avatarPath ?? null, eyebrow: "Person", sub: p?.city ?? null, profileHref: `/person/${id}` };
  }
  if (!name) {
    notFound();
  }

  /* ── A DISPUTE CONTROL ON EVERY PAYMENT AND RENT LINE — the whole payment's
     dispute (`payout` / `rent_payment`); the RPCs decide who may raise or answer.
     Paid TO them → you are the payer; paid to YOU → you were paid. One read for
     the Money list and every other column's own list. ── */
  const targets = new Map<string, { kind: DisputeKind; targetId: string; side: "paid" | "payer" }>();
  for (const e of entries) {
    const side = e.direction === "out" ? "payer" : "paid";
    if (e.kind === "payout") targets.set(e.id, { kind: "payout", targetId: e.id.startsWith("payout:") ? e.id.slice(7) : e.id, side });
    else if (e.kind === "rent") targets.set(e.id, { kind: "rent_payment", targetId: e.id.split(":")[0], side });
  }
  const tv = [...targets.values()];
  const payoutIds = [...new Set([...tv.filter((t) => t.kind === "payout").map((t) => t.targetId), ...extraPayoutIds])];
  const rentPaymentIds = [...new Set([...tv.filter((t) => t.kind === "rent_payment").map((t) => t.targetId), ...extraRentIds])];
  const found = payoutIds.length || rentPaymentIds.length ? latestByTarget(await findDisputesFor(supabase, { payoutIds, rentPaymentIds }).catch(() => [])) : new Map();
  const disputes = Object.fromEntries([...targets.entries()].map(([eid, t]) => [eid, { ...t, dispute: found.get(t.targetId) ?? null }]));
  const byTarget = Object.fromEntries(found);

  /* `pay=1` (a card's Pay, the To do list's rows) always lands on Money's one Pay */
  const openPay = pay !== null && searchPay === "1";
  const extra = moneyMore ? moneyMore(byTarget) : null;
  const columns: PartyColumn[] = [
    {
      key: "money",
      label: "Money",
      aria: `Money between you and ${name}`,
      node: (
        <MoneyPanel
          pay={pay}
          openPayOnLoad={openPay}
          disputes={disputes}
          entries={entries}
          totals={ledgerTotals(entries)}
          owed={owed}
          emptyWords={EMPTY}
          tint={card.tint}
          rate={extra?.rate ?? null}
          covered={extra?.covered}
          summary={extra?.summary}
          foot={extra?.foot}
        >
          {extra?.after}
        </MoneyPanel>
      ),
    },
    ...(more ? more(byTarget) : []),
  ];

  return (
    <PartyPage
      kind={card.kind}
      tint={card.tint}
      name={name}
      photoPath={card.photoPath}
      eyebrow={card.eyebrow}
      eyebrowTint={card.eyebrowTint}
      sub={card.sub}
      profileHref={card.profileHref}
      right={card.right}
      facts={card.facts}
      base={base}
      show={openPay ? "money" : show}
      columns={columns}
    />
  );
}
