import { DOS_TOOLS } from "@/features/businesses/components/biz-kit";
import { FigureHead } from "@/components/ui/FigureHead";
import { INK, MUTED } from "@/lib/design/tokens";
import { TeamCard } from "./TeamCard";

/** THE ARTISTS WHO RENT THIS STUDIO'S ROOMS, AS CARDS WITH NO MONEY (19 Oct 2026,
 *  the user: "rent received for studio team section should be inside team detail
 *  for that specific person … payments should not be visible outside"). One card
 *  per artist page that holds classes here and is NOT on this team — a renter on
 *  the team is their own Team card. The card says how many classes, never rupees;
 *  the whole card opens the relationship page (`/with/business/{payer}?as={id}`).
 *  One `TeamCard` since the team re-cut T3 (6 Dec 2026). The studio is paid rent,
 *  it never pays it, so there is no Pay here. */

export interface RenterSummary {
  payerBusinessId: string;
  /** the artist page's name */
  payerName: string;
  /** the person who owns that page, when it could be read */
  ownerName: string | null;
  photoPath: string | null;
  /** accepted classes this page holds in our rooms */
  classes: number;
  /** the relationship page */
  href: string;
}

const TINT = DOS_TOOLS.rooms.c;

export function RentersOnDesk({ renters }: { renters: RenterSummary[] }) {
  if (renters.length === 0) return null;
  return (
    <section data-testid="rent-renters" style={{ marginBottom: 16 }}>
      <FigureHead
        align="center"
        margin="2px 0 7px"
        title={
          <>
            <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 4, background: TINT, flexShrink: 0 }} />
            <span style={{ fontSize: 10.5, fontWeight: 900, letterSpacing: 1, textTransform: "uppercase", color: INK }}>Renting your rooms</span>
          </>
        }
        figure={<span style={{ fontSize: 10.5, fontWeight: 800, color: MUTED, fontVariantNumeric: "tabular-nums" }}>{renters.length}</span>}
      />
      {renters.map((r) => (
        <TeamCard
          key={r.payerBusinessId}
          href={r.href}
          hrefLabel={`You & ${r.ownerName ?? r.payerName}`}
          tint={TINT}
          name={r.ownerName ?? r.payerName}
          photoPath={r.photoPath}
          eyebrow="ARTIST · RENTS YOUR ROOMS"
          sub={r.ownerName && r.ownerName !== r.payerName ? r.payerName : null}
          facts={[{ label: r.classes === 1 ? "Class here" : "Classes here", value: r.classes, testId: "renter-classes" }]}
        />
      ))}
    </section>
  );
}
