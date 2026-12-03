import { DOS_TOOLS } from "@/features/businesses/components/biz-kit";
import Link from "next/link";

import { ToolActions, ToolBody, ToolCard, ToolFacts, ToolHead, toolBtn } from "@/components/ui/ToolCard";
import { GuestInviteButton } from "@/features/staff/components/GuestInviteButton";
import { FigureHead } from "@/components/ui/FigureHead";
import { INK, MUTED } from "@/lib/design/tokens";

/** GUESTS (30 Nov 2026, the money release): the people who did work here and are
 *  NOT on the team — a guest artist, an outside assistant, the enquiry team.
 *  Since R82 (11 Oct 2026) accepting a class seats nobody, so they were payable
 *  by the database and reachable from no screen. A card each, no money (C177's
 *  rule); it opens their Person detail, where they are paid. The owner's alone. */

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
}

const TINT = DOS_TOOLS.team.c;

export function GuestsOnDesk({
  businessId,
  businessType,
  isOwner,
  guests,
}: {
  businessId: string;
  businessType: "studio" | "artist_page";
  isOwner: boolean;
  guests: GuestSummary[];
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
      {guests.map((g) => (
        <ToolCard key={g.userId} href={`/business/${businessId}/people/${g.userId}`} hrefLabel={`Person Detail — ${g.name}`}>
          <ToolHead tint={TINT} name={g.name} photoPath={g.avatarPath} eyebrow={g.word.toUpperCase()} sub={g.city} />
          {/* WHAT THEY DID HERE (4 Dec 2026) — counts, never rupees (C177) */}
          <ToolBody>
            <ToolFacts
              tint={TINT}
              items={[
                { label: "Classes", value: g.classCount, testId: "guest-card-classes" },
                { label: "Enquiries", value: g.enquiryCount, testId: "guest-card-enquiries" },
              ]}
            />
          </ToolBody>
          {/* the same Pay door a team card has (4 Dec 2026) — a guest is paid exactly
              as a teammate is, from their Person detail, and no rupee on the desk */}
          <ToolActions>
            {isOwner ? (
              <GuestInviteButton
                businessId={businessId}
                businessType={businessType}
                userId={g.userId}
                name={g.name}
                word={g.word}
                asked={g.asked}
                tint={TINT}
              />
            ) : null}
            <Link
              href={`/business/${businessId}/people/${g.userId}?show=settle&pay=1`}
              aria-label={`Pay ${g.name}`}
              data-testid="guest-card-pay"
              style={{ ...toolBtn("primary", TINT), textDecoration: "none", pointerEvents: "auto" }}
            >
              Pay
            </Link>
          </ToolActions>
        </ToolCard>
      ))}
    </section>
  );
}
