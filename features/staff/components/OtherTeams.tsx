"use client";

import Link from "next/link";
import { ToolActions, ToolBody, ToolCard, ToolChip, ToolHead, toolBtn } from "@/components/ui/ToolCard";
import { CrewInvites, TeamInvites } from "@/features/inbox/components/JoinInvites";
import { DOS_TOOLS } from "@/features/businesses/components/biz-kit";
import { VerifiedTick } from "@/features/settings/components/settings-kit";
import { CrewCard } from "@/features/crews/components/CrewsHub";
import { LeaveTeamButton } from "@/features/staff/components/LeaveTeamButton";
import { publicProfilePath } from "@/lib/routes/publicProfile";
import { MUTED, SUB } from "@/lib/design/tokens";
import type { OtherTeamsData } from "@/features/staff/otherTeams";
import type { RentVenue } from "@/types/payout";

const head: React.CSSProperties = { fontSize: 9.5, fontWeight: 900, letterSpacing: 1, color: MUTED, textTransform: "uppercase", margin: "6px 2px 8px" };

/** THE DOOR TO YOUR OWN WORK WITH ONE TEAM (19 Oct 2026, the user: "other team
 *  cards in team should also have a detail page which shows work done for that
 *  particular crew, artist and studio"). A button on the card's own bar, so the
 *  card's stretched link (the team's profile) keeps its name and its press. */
function DetailLink({ href, name, tint }: { href: string; name: string; tint: string }) {
  return (
    <Link href={href} data-testid="other-team-detail" aria-label={`You & ${name} — money and work`} style={toolBtn("tinted", tint)}>
      Detail ›
    </Link>
  );
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** WHAT IS BETWEEN YOU, IN WORDS (money re-cut part 7, 6 Dec 2026) — the other
 *  side of the Team desk's "Something to settle": what this studio or artist still
 *  owes you, the rent you owe it, and refunds on their way to you. COUNTS, never
 *  rupees (C177); the figures are its "You & {name}", which Detail opens. */
function MoneyWords({ owedToYou, rentDue, refundsComing }: { owedToYou: number; rentDue: number; refundsComing: number }) {
  const lines: Array<[string, string, string]> = [];
  if (owedToYou > 0) lines.push(["other-team-owed", `Owes you for ${plural(owedToYou, "class or enquiry", "classes and enquiries")}`, "#D97706"]);
  if (rentDue > 0) lines.push(["other-team-rent-due", `Rent to pay for ${plural(rentDue, "class", "classes")}`, "#DC2626"]);
  if (refundsComing > 0) lines.push(["other-team-refunds", `${plural(refundsComing, "refund", "refunds")} on the way to you`, "#0EA5E9"]);
  if (lines.length === 0) return null;
  return (
    <ToolBody>
      {lines.map(([id, words, ink]) => (
        <div key={id} data-testid={id} style={{ fontSize: 11, fontWeight: 800, color: ink, marginTop: 2 }}>
          {words}
        </div>
      ))}
    </ToolBody>
  );
}

/** A GROUP'S HEAD — the word at shelf size, a dot in the group's colour, the count */
function GroupHead({ word, n, tint }: { word: string; n: number; tint: string }) {
  return (
    <h2 style={{ display: "flex", alignItems: "center", gap: 8, margin: "4px 2px 10px", fontSize: 16, fontWeight: 900, color: "var(--text)" }}>
      <span aria-hidden style={{ width: 9, height: 9, borderRadius: 999, background: tint, flexShrink: 0 }} />
      {word}
      <span style={{ fontSize: 11, fontWeight: 900, padding: "1px 8px", borderRadius: 999, background: "var(--el)", color: SUB, fontVariantNumeric: "tabular-nums" }}>{n}</span>
    </h2>
  );
}

/** PAY RENT, FROM THE CARD (28 Oct 2026, the user's batch 4). Drawn only on a
 *  studio this person's artist page holds unpaid classes in; it goes INSIDE first
 *  — the studio's Other Team Detail on its Rent column with the sheet open
 *  (`?show=rent&pay=1`), the team card's Pay → Member Detail precedent (C178).
 *  ⚠ No rupees on the card (C177): the button names the act, not the amount. */
function PayRentLink({ venueId, name, tint }: { venueId: string; name: string; tint: string }) {
  return (
    <Link href={`/with/business/${venueId}?show=rent&pay=1`} data-testid="other-team-pay-rent" aria-label={`Pay rent to ${name} — open the studio's detail`} style={toolBtn("primary", tint)}>
      Pay rent
    </Link>
  );
}

/** THE OTHER TEAMS COLUMN (18 Oct 2026, the user: "crew team and studio team
 *  should all be managed within teams in artist teams column and should be
 *  removed from studio and crew sections for easier management of all kinds of
 *  teams within section should be called Other Teams. so basically artist studio
 *  and crew team managed from one column in teams sections").
 *
 *  Every team that is somebody ELSE's, in one column: the invitations first —
 *  a studio's, an artist's, a crew leader's, each answered with Join · Decline —
 *  then the studio teams, the artist teams and the crews you are already on. It
 *  replaced the Studios hub's Team column, the Crews hub's Member column and the
 *  Artist Teams column; the old addresses forward here (Rule 14). */
export function OtherTeams({ data, stayOn, rentVenues = [], part }: { data: OtherTeamsData; stayOn: string; rentVenues?: RentVenue[]; part?: "studios" | "crews" }) {
  const tint = DOS_TOOLS.team.c;
  const studioTint = DOS_TOOLS.studios.c;
  const { studioInvites, artistInvites, crewAsks, studioTeams, artistTeams, crews } = data;
  /* ⚠ A STUDIO YOU RENT FROM AND ARE ON THE TEAM OF IS ONE CARD — its studio-team
     card's Detail page carries the Rent column too, so it is not listed twice */
  const seatStudios = new Set(studioTeams.map((t) => t.business.id));
  const rentOnly = rentVenues.filter((v) => !seatStudios.has(v.venueBusinessId));
  const rentTint = DOS_TOOLS.rooms.c;
  /* the studios with a class in their rooms still to pay rent for */
  const owesRent = new Set(rentVenues.filter((v) => v.unpaid.length > 0).map((v) => v.venueBusinessId));
  /* part 7: the classes ALREADY HELD with no rent paid — what is due, said in words */
  const rentDueOf = (id: string) => rentVenues.find((v) => v.venueBusinessId === id)?.unpaid.filter((s) => s.ended).length ?? 0;
  const money = data.money ?? {};
  const words = (id: string) => <MoneyWords owedToYou={money[id]?.owedToYou ?? 0} rentDue={rentDueOf(id)} refundsComing={money[id]?.refundsComing ?? 0} />;
  const studioCount = studioInvites.length + artistInvites.length + studioTeams.length + artistTeams.length + rentOnly.length;
  const crewCount = crewAsks.length + crews.length;
  /* ⚠ ONE COLUMN EACH SINCE 4 Dec 2026 (the user: "other team split for studios
     and crews as two colums with the My team") — `part` draws one group alone,
     with no group head (the column's pill already names it) */
  const showStudios = part !== "crews";
  const showCrews = part !== "studios";
  const empty = (showStudios ? studioCount : 0) + (showCrews ? crewCount : 0) === 0;
  const emptyWords = part === "studios"
    ? "No studio or artist has asked you onto their team yet."
    : part === "crews"
      ? "No crew has asked you to join yet."
      : "No studio, artist or crew has asked you onto their team yet.";
  return (
    <div data-testid="other-teams">
      {/* ⚠ TWO GROUPS, STUDIOS AND CREWS (4 Dec 2026, the user: "other teams section
          can also be divided into studios and crews"). Every studio and artist team
          — the asks, the seats, the rooms you rent — under one head, every crew
          under the other; the test ids inside are unchanged. */}
      {showStudios && studioCount > 0 ? (
        <section data-testid="other-teams-studios" style={{ marginBottom: 14 }}>
          {part ? null : <GroupHead word="Studios" n={studioCount} tint={studioTint} />}
      <TeamInvites invites={studioInvites} stayOn={stayOn} heading="Invited to a studio's team" testId="team-invites" />
      <TeamInvites invites={artistInvites} stayOn={stayOn} heading="Invited to an artist's team" testId="artist-team-invites" />

      {studioTeams.length > 0 ? (
        <div data-testid="studio-teams">
          <div style={head}>Studio teams you are on · {studioTeams.length}</div>
          {studioTeams.map((t) => (
            <div key={t.business.id} style={{ marginBottom: 10 }}>
              <ToolCard testId="studio-team" href={publicProfilePath(t.business)} hrefLabel={`${t.business.name} — open the profile`}>
                <ToolHead
                  tint={studioTint}
                  name={t.business.name}
                  photoPath={t.business.photoPath}
                  eyebrow="Studio · Team"
                  afterName={t.business.verifiedAt ? <VerifiedTick size={15} /> : null}
                  sub={[t.business.area, t.business.city].filter(Boolean).join(", ") || undefined}
                  right={<ToolChip word={t.seatWord} fg={t.seatColour} bg={`${t.seatColour}1f`} />}
                />
                {words(t.business.id)}
                <ToolActions>
                  {owesRent.has(t.business.id) ? <PayRentLink venueId={t.business.id} name={t.business.name} tint={rentTint} /> : null}
                  <DetailLink href={`/with/business/${t.business.id}`} name={t.business.name} tint={studioTint} />
                  <LeaveTeamButton businessId={t.business.id} name={t.business.name} />
                </ToolActions>
              </ToolCard>
            </div>
          ))}
        </div>
      ) : null}

      {artistTeams.length > 0 ? (
        <div data-testid="artist-teams">
          <div style={head}>Artist teams you are on · {artistTeams.length}</div>
          {artistTeams.map((t) => (
            <div key={t.businessId} style={{ marginBottom: 10 }}>
              <ToolCard testId="artist-team" href={t.ownerId ? `/person/${t.ownerId}` : undefined} hrefLabel={`${t.name} — open the profile`}>
                <ToolHead
                  tint={tint}
                  name={t.name}
                  photoPath={t.photoPath}
                  eyebrow="Artist · Team"
                  sub={t.city ?? undefined}
                  right={<ToolChip word={t.seatWord} fg={t.seatColour} bg={`${t.seatColour}1f`} />}
                />
                {words(t.businessId)}
                <ToolActions>
                  <DetailLink href={`/with/business/${t.businessId}`} name={t.name} tint={tint} />
                  <LeaveTeamButton businessId={t.businessId} name={t.name} />
                </ToolActions>
              </ToolCard>
            </div>
          ))}
        </div>
      ) : null}

      {rentOnly.length > 0 ? (
        <div data-testid="rent-venues">
          <div style={head}>Studios you rent from · {rentOnly.length}</div>
          {rentOnly.map((v) => {
            /* ⚠ NO MONEY ON THE CARD (19 Oct 2026) — what was paid is on the
               studio's Detail page, Rent column */
            const classes = v.unpaid.length + v.payments.reduce((n, p) => n + p.sessions.length, 0);
            return (
              <div key={v.venueBusinessId} style={{ marginBottom: 10 }}>
                <ToolCard testId="rent-venue-card">
                  <ToolHead
                    tint={rentTint}
                    name={v.venueName}
                    photoPath={null}
                    eyebrow="Studio · You rent here"
                    sub={`${classes} ${classes === 1 ? "class" : "classes"} in its rooms`}
                  />
                  {words(v.venueBusinessId)}
                  <ToolActions>
                    {owesRent.has(v.venueBusinessId) ? <PayRentLink venueId={v.venueBusinessId} name={v.venueName} tint={rentTint} /> : null}
                    {/* part 7: Detail opens "You & {name}" — the rent is in its money and its Rent tab */}
                    <DetailLink href={`/with/business/${v.venueBusinessId}`} name={v.venueName} tint={rentTint} />
                  </ToolActions>
                </ToolCard>
              </div>
            );
          })}
        </div>
      ) : null}
        </section>
      ) : null}

      {showCrews && crewCount > 0 ? (
        <section data-testid="other-teams-crews" style={{ marginBottom: 14 }}>
          {part ? null : <GroupHead word="Crews" n={crewCount} tint={DOS_TOOLS.crews.c} />}
          <CrewInvites asks={crewAsks} stayOn={stayOn} />
      {crews.length > 0 ? (
        <div data-testid="member-crews">
          <div style={head}>Crews you are in · {crews.length}</div>
          {crews.map((c) => (
            <CrewCard key={c.id} crew={c} own={false} since={c.since} foundedByMe={c.foundedByMe} detailHref={`/with/crew/${c.id}`} leaveMemberId={c.memberId} />
          ))}
        </div>
      ) : null}
        </section>
      ) : null}

      {empty ? (
        <div data-testid="other-teams-empty" style={{ border: "1.5px dashed var(--el)", borderRadius: 18, padding: "22px 16px", textAlign: "center", fontSize: 13, color: SUB }}>
          {emptyWords}
        </div>
      ) : null}
    </div>
  );
}
