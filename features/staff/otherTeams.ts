import type { MyMembership } from "@/repositories/businesses";
import type { AnsweredInviteRow } from "@/features/inbox/inviteRows";
import type { CrewInviteRow, TeamInviteRow } from "@/features/inbox/components/JoinInvites";
import type { AskKind } from "@/repositories/askSettings";
import type { CrewSummary } from "@/types/crew";

/** The Other Teams column's shapes and its two counts — a plain module, because
 *  the server page and the client desk both read them (a function exported from
 *  a "use client" file is a client reference on the server — 11 Oct 2026). */

/** an artist's team this person holds a seat on — drawn as the ARTIST, because
 *  an artist page has no face of its own (R24) */
export interface ArtistTeamRow {
  businessId: string;
  /** the artist's own name, else the page's */
  name: string;
  photoPath: string | null;
  /** the artist's person id — the card is a door to their profile */
  ownerId: string | null;
  city: string | null;
  seatWord: string;
  seatColour: string;
}

/** a studio's team this person holds a seat on (a trainer's, an assistant's, or
 *  the Visiting Faculty seat accepting a class gives — R19) */
export interface StudioTeamRow {
  business: MyMembership["business"];
  seatWord: string;
  seatColour: string;
}

/** A STUDIO (OR ANOTHER ARTIST'S PAGE) YOU TEACH AT WITHOUT A SEAT (6 Dec 2026,
 *  the user: "better team studios section in artist/user") — a guest artist's
 *  classes there; the Studios tab used to say nobody had asked you on */
export interface GuestStudioRow {
  businessId: string;
  name: string;
  type: "studio" | "artist_page";
  city: string | null;
  photoPath: string | null;
  classes: number;
}

export interface OtherTeamsData {
  studioInvites: TeamInviteRow[];
  artistInvites: TeamInviteRow[];
  crewAsks: CrewInviteRow[];
  studioTeams: StudioTeamRow[];
  artistTeams: ArtistTeamRow[];
  /** where you teach as a guest — no seat, a published class there */
  guestStudios: GuestStudioRow[];
  crews: Array<CrewSummary & { since: string; foundedByMe: boolean; memberId: string }>;
  /** every invitation already answered — studio, artist and crew — one sheet */
  answered: AnsweredInviteRow[];
  inboxOff: AskKind[];
  /** THE OTHER SIDE (money re-cut part 7, 6 Dec 2026) — per business id, what is
   *  between you, as COUNTS (a card shows words, never rupees — C177): the classes
   *  and enquiries it has not paid you for yet, and the refunds on their way to you.
   *  Rent you owe is read off the rent venues the column already gets. */
  money: Record<string, { owedToYou: number; refundsComing: number }>;
}

/* ⚠ TWO COLUMNS, STUDIOS AND CREWS (4 Dec 2026, the user: "other team split for
   studios and crews as two colums with the My team") — each pill counts its own */
export type OtherTeamsPart = "studios" | "crews";
export const studioTeamsCount = (d: OtherTeamsData) => d.studioInvites.length + d.artistInvites.length + d.studioTeams.length + d.artistTeams.length + d.guestStudios.length;
export const studioTeamsWaiting = (d: OtherTeamsData) => d.studioInvites.length + d.artistInvites.length;
export const crewTeamsCount = (d: OtherTeamsData) => d.crewAsks.length + d.crews.length;
export const crewTeamsWaiting = (d: OtherTeamsData) => d.crewAsks.length;

/** which column an address asks for — `other` and `artists` are the old words for
 *  the one column there was, and land on Studios (Rule 14); with no word, the
 *  column where somebody is waiting on an answer */
export function otherTeamsPartOf(asked: string | undefined, d: OtherTeamsData): OtherTeamsPart | null {
  if (asked === "crews") return "crews";
  if (asked === "studios" || asked === "other" || asked === "artists") {
    /* the old single column: open crews when only a crew ask waits */
    if (asked !== "studios" && studioTeamsWaiting(d) === 0 && crewTeamsWaiting(d) > 0) return "crews";
    return "studios";
  }
  return null;
}
