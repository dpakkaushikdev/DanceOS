"use client";

import { useState } from "react";
import { bizCard } from "@/features/crews/components/crew-kit";
import { toast } from "@/components/ui/Toast";
import { plainError } from "@/lib/errors";
import { DeskAddButton } from "@/features/settings/components/settings-kit";
import { DeskBody, DeskTop } from "@/components/ui/DeskSections";
import { ToolFacts } from "@/components/ui/ToolCard";
import { DOS_TOOLS, DeskHero } from "@/features/businesses/components/biz-kit";
import { DOS_UI, INK, LILAC, SUB } from "@/lib/design/tokens";
import { useCloseOnBack } from "@/lib/hooks/useCloseOnBack";
import { TeamAddSheet } from "@/features/staff/components/TeamAddSheet";
import { InviteShareSheet } from "@/features/staff/components/InviteShareSheet";
import { InviteHeadButtons } from "@/features/inbox/components/JoinInvites";
import type { AnsweredInviteRow } from "@/features/inbox/inviteRows";
import { OtherTeams } from "@/features/staff/components/OtherTeams";
import { studioTeamsCount, studioTeamsWaiting, crewTeamsCount, crewTeamsWaiting, type OtherTeamsData, type OtherTeamsPart } from "@/features/staff/otherTeams";
import { ColumnCount, columnTab, columnTrack } from "@/components/ui/ColumnTabs";
import type { TeamMember } from "@/repositories/businesses";
import type { BusinessPayLedger, PayoutRecord, RentVenue } from "@/types/payout";
import { GuestsOnDesk, type GuestSummary } from "@/features/staff/components/GuestsOnDesk";
import { TeamRoster } from "@/features/staff/components/TeamRoster";
import type { BusinessType } from "@/types/business";
import { MEMBER_LABEL, MEMBER_LABEL_ORDER, labelsFor, rolesFor, type BusinessInvite } from "@/types/staff";

/** Staff & permissions — lifted from the prototype's settings segment
 *  (DanceOSApp.jsx:18427-18435): one card per person with the level badge on the
 *  right and "role · what they may do" underneath, the footnote that says what
 *  cannot be granted, and the dashed "＋ Invite staff or team member" button.
 *
 *  The prototype's invite offers "QR / mobile / search", and since 19 Sep 2026
 *  so does this — the user: "Team should only be able to add team member by
 *  typing name, number, email or scan … similar suggestion as we get for other
 *  person dropdowns with photo and name". So the way in is the app's one
 *  `PeoplePicker` (a name, a mobile number, or a scanned profile link, with a
 *  picture on every row). The QR is kept exactly: it is what you hold up in the
 *  room.
 *
 *  ⚠ AND SINCE 20 SEP 2026 THE PICKER IS THE ONLY WAY IN (the user: "Remove
 *  option to add by email and remove permission section just for labelling").
 *  What that costs, said plainly: somebody with no DanceOS account cannot be
 *  asked onto a team at all. The email form, `invite_to_business`, the
 *  `business_invites.email` column and `/join/{code}` all STAY — an invite
 *  already sent has to stay acceptable (Rule 14) — but nothing here offers one.
 *
 *  THREE MORE THINGS, all the user's:
 *   · LABELS COME FROM THE PROFILE YOU ARE IN (`rolesFor`) — a studio hands out
 *     Faculty, Visiting faculty and Staff; an artist page hands out Faculty and
 *     Assistant. The PERMISSIONS table that stood beside them is gone (20 Sep
 *     2026): every member's own row already prints what their seat carries.
 *   · THE ORDER IS THE OWNER'S (`reorder_business_members`) — ▲▼ on every row,
 *     the crew desk's own control.
 *   · PAY THEM, WITH A METHOD, AND SEE WHAT HAS BEEN PAID. The payment lands in
 *     `payouts`, which IS the Earnings desk's MONEY OUT — so it is an expense
 *     the moment it is written, not a second ledger.
 *     ⚠ THE BUTTON IS ON THE ROW SINCE 20 SEP 2026. It was inside the member
 *     sheet, which opens only for a NON-owner — and an account whose every
 *     business has a team of one could never reach it, which is why the user
 *     asked whether it had been built at all.
 *
 *  The waiting rows wear the prototype's own "⏳ Invited" treatment (18578). */

/** ⚠ THE SHARED CARD, NOT A LOCAL ONE (27 Sep 2026, the user: *"fix team layout
 *  for all types of profiles should be clean"*). This was declared here as
 *  `{ background, borderRadius: 16, padding: 14 }` — no BORDER — while the
 *  organization's and the crew's Team rows are `bizCard`, which has one. So a
 *  studio's roster was the one of the three whose rows had no outline, and the
 *  padding differed by a pixel either way. It keeps its name so the three call
 *  sites below read as they did; what changed is where it comes from. */
const card = bizCard;

/* ⚠ THE ADD SHEET AND THE INVITE'S QR ARE THEIR OWN FILES (6 Dec 2026, "the desk
   file is the desk"): `TeamAddSheet.tsx` and `InviteShareSheet.tsx`, both on the
   shared sheet styles (21 Sep 2026's lesson about local copies drifting). */

/* DosTeamRow's marks (18560-18565): the label wears its own colour, the person's
   kind rides beside it.
   ⚠ `LEVEL_TINT` — two colours keyed on "Admin" / "Staff" — is DELETED (20 Sep
   2026). The roster is grouped by LABEL now and every label carries its own ink
   (`MEMBER_LABEL`), so a second colour scale keyed on a coarser word would paint
   Faculty and Visiting faculty and Assistant all the same orange, which is the
   opposite of what the grouping is for.
   ⚠ The face's own gradient and initials helpers went on 3 Oct 2026: the shared
   `ToolFace` draws them, in the label's colour. */



export function StaffDesk({
  businessId,
  businessType,
  team,
  invites,
  answered = [],
  classCounts = null,
  isOwner,
  meUserId,
  otherTeams = null,
  initialColumn = "mine",
  payLedger = null,
  rentVenues = [],
  renterOwners = [],
  guests = [],
  openAdd = false,
}: {
  /** `?new=1` — Pulse's quick-add opens the add sheet straight away (4 Dec 2026) */
  openAdd?: boolean;
  /** people with work here who are not on the team (30 Nov 2026) */
  guests?: GuestSummary[];
  /** the studios this artist page holds classes in — rent paid from Other Teams */
  rentVenues?: RentVenue[];
  /** team members whose own artist page rents our rooms — their card says so,
   *  and their Member Detail page carries the rent */
  renterOwners?: string[];
  /** WHAT YOU OWE YOUR PEOPLE (18 Oct 2026 — moved here from Earnings): the
   *  owner's pay ledger; null for anybody else or when the read failed */
  payLedger?: BusinessPayLedger | null;
  /** the Other Teams column (18 Oct 2026; Artist Teams since 11 Oct) — drawn
   *  only on the viewer's OWN artist page; a studio's desk has one column */
  otherTeams?: { data: OtherTeamsData; stayOn: string } | null;
  initialColumn?: "mine" | OtherTeamsPart;
  /** the invites this desk sent that are over — the head's Answered sheet */
  answered?: AnsweredInviteRow[];
  /** each member's classes here, by user id — null when the read failed */
  classCounts?: Record<string, number> | null;
  businessId: string;
  businessName: string;
  /** which labels this profile has to give (19 Sep 2026) */
  businessType: BusinessType;
  team: TeamMember[];
  /** the person asked's own picture rides each row (12 Oct 2026) */
  invites: Array<BusinessInvite & { photoPath?: string | null }>;
  /** ⚠ READ BY NOTHING since 19 Oct 2026 — a card shows no money; the history
   *  is the Member Detail page's. Kept so a caller passing it still compiles. */
  payments?: PayoutRecord[];
  isOwner: boolean;
  meUserId: string;
}) {
  /* ⚠ THE PUBLIC FACE OF THE BUSINESS THIS DESK BELONGS TO (21 Sep 2026): a
     studio has a page of its own; an ARTIST PAGE does not — an artist IS their
     profile since 18 Sep (R24), so the door is the OWNER's person page, taken
     from the roster rather than from `/artist/{id}`, which only redirects there */
  /* ⚠ MY TEAM · ARTIST TEAMS (11 Oct 2026) — client state, with the address kept
     in step by a replace so a reload and a Join's `stayOn` land on the column */
  /* ⚠ MY TEAM · STUDIOS · CREWS (4 Dec 2026, the user: "other team split for
     studios and crews as two colums with the My team") */
  const [col, setColState] = useState<"mine" | OtherTeamsPart>(otherTeams ? initialColumn : "mine");
  /** where Join and Decline land back — this column, not the first one */
  const stayOnFor = (part: OtherTeamsPart) => {
    const base = otherTeams?.stayOn ?? "";
    return /[?&]show=/.test(base) ? base.replace(/([?&]show=)[^&]*/, `$1${part}`) : `${base}${base.includes("?") ? "&" : "?"}show=${part}`;
  };
  const setCol = (c: "mine" | OtherTeamsPart) => {
    setColState(c);
    try {
      const u = new URL(window.location.href);
      if (c !== "mine") u.searchParams.set("show", c);
      else u.searchParams.delete("show");
      window.history.replaceState(window.history.state, "", u.pathname + u.search);
    } catch {
      /* the column still switches */
    }
  };
  const [addOpen, setAddOpen] = useState(openAdd && isOwner);
  const [shareInvite, setShareInvite] = useState<BusinessInvite | null>(null);
  /* ⚠ WHO IS BEING PAID, ITS OWN STATE (3 Oct 2026): Pay on the card opened the
     manage sheet AND the pay sheet over it, so cancelling a payment landed on a
     sheet nobody had asked for. The manage sheet carries no payment controls now
     (the user: *"manage page for team without option to see history and record
     payment in it"*), so the two never open together. */
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /* system back closes the sheet that is open, exactly as tapping the scrim does */
  useCloseOnBack(() => setAddOpen(false), addOpen);
  useCloseOnBack(() => setShareInvite(null), Boolean(shareInvite));

  /** the labels this profile has to give, and the seats already on the team */
  const roles = rolesFor(businessType);
  /* ⚠ the member sheet may hand over OWNER; an invite may not (20 Sep 2026) */
  const labels = labelsFor(businessType);
  const onTeam = team.map((m) => m.userId);
  /* the people on this team whose own artist page rents our rooms (19 Oct 2026) */
  const rentsHere = new Set(renterOwners);
  /* how many classes and enquiries each person has that are not settled yet —
     a COUNT, never rupees: the amount is set when paying (18 Oct 2026) */
  const toSettleOf: Record<string, number> = Object.fromEntries((payLedger?.people ?? []).map((p) => [p.userId, p.unsettledCount]));
  /** how many hold each label, in the roster's own order — ⚠ EVERY label this
   *  profile hands out, 0 included (4 Oct 2026, the user: "count for each role
   *  should be mentioned even if 0"), plus any label somebody holds that this
   *  profile no longer offers. Three to a row, so the words stay whole. */
  const shown = new Set<string>([...labels.map(([r]) => r), ...team.map((m) => m.role)]);
  const roleCounts = MEMBER_LABEL_ORDER.filter((r) => shown.has(r)).map((r) => {
    const n = team.filter((m) => m.role === r).length;
    return { label: MEMBER_LABEL[r].short, value: n, testId: `team-count-${r}`, tint: n > 0 ? MEMBER_LABEL[r].colour : undefined };
  });
  const roleRows: (typeof roleCounts)[] = [];
  for (let i = 0; i < roleCounts.length; i += 3) roleRows.push(roleCounts.slice(i, i + 3));

  const fire = (m: string) => toast(m);


  const run = async (op: () => Promise<{ error: string | null }>, doneMsg: string | null) => {
    if (busy) return false;
    setBusy(true);
    setError(null);
    const out = await op();
    setBusy(false);
    if (out.error) {
      setError(out.error);
      return false;
    }
    if (doneMsg) fire(doneMsg);
    return true;
  };


  return (
    <div
      style={{
        background: LILAC,
        color: INK,
        maxWidth: 430,
        margin: "0 auto",
        fontFamily: DOS_UI,
        minHeight: "100dvh",
        padding: "0 var(--dos-gutter) 40px",
        boxSizing: "border-box",
      }}
    >
      {/* ⚠⚠ THE SHARED HERO, AND A REAL <h1> (21 Sep 2026, the user: "fix Team
          pages for all kinds of profile types"). This was a HAND-COPY of
          `DeskHero` — the same paint and the same geometry, drawn from the same
          `dosToolPaint(DOS_TOOLS.team.c)` — with the title as a `<div>`, so this
          page had **no heading at all** for a screen reader while the crew's and
          the organization's Team desks both render `<h1>Team</h1>`. A copy that
          looks identical and is not the same element is the worst kind, because
          nothing on screen ever shows it drifting.
          ⚠ AND IT NAMES THE BUSINESS, which the other two desks already did: an
          organization runs several studios, and the tool hero names the tool. */}
      <DeskTop>
      {/* ⚠ THE TOP SECTION (3 Oct 2026, C116) — the hero, whose team it is, and Add */}
      {/* ⚠ NOTHING BETWEEN THE HEADING AND THE BUTTON (4 Oct 2026, the user) */}
      {/* ⚠ THE ANSWERED INVITES SIT IN THE HERO'S TOP RIGHT (11 Oct 2026), the
          place and the shape Classes gives its own — no gear: this desk's
          switches are the PEOPLE asked, not this business's */}
      <div style={{ position: "relative", margin: "0 0 12px" }}>
        <DeskHero tool="team" as="h1" margin="0" toggle={false} />
        {col !== "mine" && otherTeams ? (
          <InviteHeadButtons
            key="other"
            answered={otherTeams.data.answered}
            answeredTestId="other-team-answered"
            answeredListTestId="other-team-answered-list"
            answeredLabel="Answered team invitations"
            settings={{ testId: "other-teams-settings", kinds: ["team", "crew"], off: otherTeams.data.inboxOff, title: "Team and crew invitations" }}
          />
        ) : (
          <InviteHeadButtons key="mine" answered={answered} answeredTestId="team-answered" answeredListTestId="team-answered-list" answeredLabel="Answered invites" />
        )}
      </div>

      {/* ＋ ADD, AT THE TOP, THE WAY CLASSES AND EVENTS OPEN (20 Sep 2026, the
          user: "Add button for team, room, crew to be similar to add class and
          event and should be on top of the page"). It was a dashed row at the
          FOOT of the roster, so on a studio with a real team you scrolled past
          everybody to add somebody. */}
      {/* ⚠ "Add a team member" — the prototype's own words (18673), and the
          user's: *"butoon should say add team member"*. It read "Invite staff or
          team member", which is the DASHED row's wording from the settings
          segment (18435) carried onto a pill it no longer belongs on: "staff" is
          not a seat any more (it is "Other team member" since 20 Sep) and the
          sheet behind it asks somebody by NAME, not by post. */}
      {isOwner ? (
        <DeskAddButton
          label="Add Team Members"
          onClick={() => {
            /* the sheet mounts fresh each time, so its role starts on Faculty again */
            setError(null);
            setAddOpen(true);
          }}
        />
      ) : null}
      {otherTeams ? (
        <div role="tablist" aria-label="Team columns" style={{ ...columnTrack(), marginBottom: 8 }}>
          <button type="button" role="tab" aria-selected={col === "mine"} data-testid="team-col-mine" onClick={() => setCol("mine")} style={columnTab(col === "mine")}>
            My Team <ColumnCount n={team.length} on={col === "mine"} />
          </button>
          <button type="button" role="tab" aria-selected={col === "studios"} data-testid="team-col-studios" onClick={() => setCol("studios")} style={columnTab(col === "studios")}>
            Studios <ColumnCount n={studioTeamsCount(otherTeams.data)} on={col === "studios"} attention={studioTeamsWaiting(otherTeams.data) > 0} />
          </button>
          <button type="button" role="tab" aria-selected={col === "crews"} data-testid="team-col-crews" onClick={() => setCol("crews")} style={columnTab(col === "crews")}>
            Crews <ColumnCount n={crewTeamsCount(otherTeams.data)} on={col === "crews"} attention={crewTeamsWaiting(otherTeams.data) > 0} />
          </button>
        </div>
      ) : null}
      {/* ⚠ THE FIGURES ARE PART OF THE TOP SECTION (12 Oct 2026, the user: "the
          middle section … should be merged with the top section") — counted off
          the roster below, never stored; My Team's alone */}
      {col !== "mine" && otherTeams ? null : (
        <div style={{ marginTop: 12 }}>
          <ToolFacts
            tint={DOS_TOOLS.team.c}
            /* ⚠ NO MONEY ON THE DESK (19 Oct 2026, the user: "payments should not be
               visible outside") — what is to settle is on each Member Detail page */
            items={[{ label: "Team", value: team.length, testId: "team-total" }]}
          />
          {roleRows.map((row, i) => (
            <ToolFacts key={i} tint={DOS_TOOLS.team.c} style={{ marginTop: 6 }} items={row} />
          ))}
        </div>
      )}
      </DeskTop>

      {col !== "mine" && otherTeams ? (
        <DeskBody style={{ paddingBottom: 4 }}>
          {/* ⚠ NO "PAID TO YOU" HERE (19 Oct 2026, the user: "for users paid to you
              section should be inside the team you are a part of") — each team's
              payments are its Detail page's Paid column. RENT IS A CARD PER STUDIO
              with no money on it; Pay rent and the payments are that studio's page. */}
          <OtherTeams data={otherTeams.data} stayOn={stayOnFor(col)} rentVenues={rentVenues} part={col} />
        </DeskBody>
      ) : (
      <>
      <DeskBody style={{ paddingBottom: 4 }}>
      {/* ⚠ THE LOWER SECTION (3 Oct 2026, C116) — the roster and what it says */}
      {/* the roster — one group per label, its cards and its waiting asks (moved
          to TeamRoster.tsx in the money re-cut part 9, 6 Dec 2026, unchanged) */}
      <TeamRoster
        team={team}
        invites={invites}
        meUserId={meUserId}
        isOwner={isOwner}
        businessId={businessId}
        busy={busy}
        run={run}
        classCounts={classCounts}
        rentsHere={rentsHere}
        toSettleOf={toSettleOf}
        onShareInvite={setShareInvite}
      />

      <GuestsOnDesk
        businessId={businessId}
        businessType={businessType === "studio" ? "studio" : "artist_page"}
        isOwner={isOwner}
        guests={guests}
        toSettleOf={toSettleOf}
      />
      {/* ⚠ no "Renting your rooms" list (6 Dec 2026, the user) — an artist renting
          our rooms is a guest artist, so a Guests card above */}

      {/* ⚠ A TEAM OF ONE IS WHY PAY LOOKED MISSING (20 Sep 2026). Everything a
          team desk does — labelling, ordering, paying — needs somebody other
          than the owner on it, so when there is nobody the desk says so and
          points at the one thing that changes it. */}
      {/* ⚠ THE EMPTY STATE IS THE ONE SHAPE ALL THREE TEAM DESKS WEAR (27 Sep
          2026): a dashed, centred `bizCard`, which is also what Assets, Invoices
          and Refunds draw. This was a solid card with a coloured left edge — the
          same paint as a ROSTER ROW — so on a team of one the "nobody here yet"
          note read as a person. */}
      {isOwner && team.length === 1 && invites.length === 0 ? (
        <div style={{ ...card, textAlign: "center", border: "1.5px dashed var(--el)", padding: "18px 14px", lineHeight: 1.5 }}>
          <div style={{ fontSize: 12.5, fontWeight: 900 }}>Nobody else on the team yet</div>
          <div style={{ fontSize: 11.5, color: SUB, marginTop: 4 }}>
            Ask somebody on, and you can label them, put them in order and record what you pay them.
          </div>
        </div>
      ) : null}

      {/* ⚠ THE §10.9 FOOTNOTE IS GONE (27 Sep 2026, the user: the app stops
          explaining itself). It was the prototype's own line (18434) lifted
          verbatim — and verbatim is what made it wrong here: "§10.9" is a
          section number in a document this app does not have, "attachments" is
          not a word DanceOS uses, and the rule it stated (consent before a seat)
          is said where it happens, in the add sheet. Neither of the other two
          Team desks carries a footnote. */}

      {/* what stays is the sentence for somebody who cannot invite, because its
          job was never the button — it was saying why there isn't one */}
      {isOwner ? null : (
        <div style={{ fontSize: 11.5, color: "var(--muted)", marginTop: 8 }}>
          Only the owner can invite or remove people.
        </div>
      )}

      {/* ⚠ `role="alert"`, like the other two desks: a refusal that is only a
          red line is a refusal a screen reader never hears */}
      {error && <div role="alert" style={{ fontSize: 11.5, color: "#F87171", fontWeight: 700, marginTop: 10 }}>{plainError(error)}</div>}

      {/* ⚠ NO SEPARATE "WHAT YOU OWE" LEDGER UNDER THE CARDS (18 Oct 2026, the
          user: "What you owe should be managed alongside the pay button on the
          team members with details should not be managed seprately below"). Each
          card's Pay opens what that person is owed, session by session; the
          settled payments are on their Member Detail page. */}
      </DeskBody>
      </>
      )}

      {/* the add sheet and the invite's QR — their own files since 6 Dec 2026 */}
      {addOpen ? <TeamAddSheet businessId={businessId} roles={roles} exclude={[meUserId, ...onTeam].filter((x): x is string => Boolean(x))} run={run} onClose={() => setAddOpen(false)} /> : null}
      {shareInvite ? <InviteShareSheet invite={shareInvite} onClose={() => setShareInvite(null)} /> : null}

      {/* ⚠ NO PAY SHEET ON THE DESK (19 Oct 2026): paying is Member Detail's To
          settle column, the one door — the desk shows no money at all */}

      {/* ⚠ THE SHARED TOAST (27 Sep 2026) — this was a byte-identical copy of
          `crew-kit`'s, declared inline, which is the same shape as the sheet
          styles 21 Sep found here: a copy that matches today and drifts the day
          one of the two is touched. */}
    </div>
  );
}
