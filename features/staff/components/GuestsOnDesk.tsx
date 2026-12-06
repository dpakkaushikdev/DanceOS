import { DOS_TOOLS } from "@/features/businesses/components/biz-kit";

import { GuestInviteButton } from "@/features/staff/components/GuestInviteButton";
import { FigureHead } from "@/components/ui/FigureHead";
import { INK, MUTED } from "@/lib/design/tokens";
import { TeamCard } from "./TeamCard";

/** GUESTS (30 Nov 2026, the money release): the people who did work here and are
 *  NOT on the team — a guest artist, an outside assistant, the enquiry team.
 *  Since R82 (11 Oct 2026) accepting a class seats nobody, so they were payable
 *  by the database and reachable from no screen. A card each, no money (C177's
 *  rule); it opens their relationship page, where they are paid. The owner's
 *  alone. One `TeamCard` since the team re-cut T3 (6 Dec 2026): Pay only when
 *  something is owed. */

export interface GuestSummary {
  userId: string;
  name: string;
  avatarPath: string | null;
  city: string | null;
  /** "Guest artist" · "Outside assistant" · "Enquiry team" */
  word: string;
  /** the work they did here, in two numbers (4 Dec 2026) */
  classCount: number;
  enquiryCount: number;
  /** an invite to the team already waits on them */
  asked: boolean;
  /** their artist page rents this studio's rooms — a guest artist too (6 Dec 2026) */
  rents?: boolean;
}

const TINT = DOS_TOOLS.team.c;

export function GuestsOnDesk({
  businessId,
  businessType,
  isOwner,
  guests,
  toSettleOf = {},
}: {
  businessId: string;
  businessType: "studio" | "artist_page";
  isOwner: boolean;
  guests: GuestSummary[];
  /** classes and enquiries no payment covers yet, by person — the desk's own pay ledger */
  toSettleOf?: Record<string, number>;
}) {
  if (guests.length === 0) return null;
  return (
    <section data-testid="team-guests" style={{ marginBottom: 16 }}>
      <FigureHead
        align="center"
        margin="2px 0 7px"
        title={
          <>
            <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 4, background: TINT, flexShrink: 0 }} />
            <span style={{ fontSize: 10.5, fontWeight: 900, letterSpacing: 1, textTransform: "uppercase", color: INK }}>Guests</span>
          </>
        }
        figure={<span style={{ fontSize: 10.5, fontWeight: 800, color: MUTED, fontVariantNumeric: "tabular-nums" }}>{guests.length}</span>}
      />
      {guests.map((g) => {
        const owes = isOwner && (toSettleOf[g.userId] ?? 0) > 0;
        return (
          <TeamCard
            key={g.userId}
            href={`/with/person/${g.userId}?as=${businessId}`}
            hrefLabel={`You & ${g.name}`}
            tint={TINT}
            name={g.name}
            photoPath={g.avatarPath}
            eyebrow={g.word.toUpperCase()}
            sub={g.city}
            /* WHAT THEY DID HERE (4 Dec 2026) — counts, never rupees (C177) */
            facts={[
              { label: "Classes", value: g.classCount, testId: "guest-card-classes" },
              /* a renter's card says it rents, not how many enquiries (none) */
              g.rents && g.enquiryCount === 0
                ? { label: "Rents rooms", value: "Yes", testId: "guest-card-rents" }
                : { label: "Enquiries", value: g.enquiryCount, testId: "guest-card-enquiries" },
            ]}
            words={owes ? [{ text: "Something to settle", ink: "#D97706", testId: "guest-card-waiting" }] : []}
            pay={owes ? { href: `/with/person/${g.userId}?as=${businessId}&pay=1`, label: "Pay", aria: `Pay ${g.name}`, testId: "guest-card-pay" } : null}
            actions={
              isOwner ? <GuestInviteButton businessId={businessId} businessType={businessType} userId={g.userId} name={g.name} word={g.word} asked={g.asked} tint={TINT} /> : undefined
            }
          />
        );
      })}
    </section>
  );
}
