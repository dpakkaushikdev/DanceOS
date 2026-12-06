import type { ReactNode } from "react";

import { HueHead } from "@/features/businesses/components/biz-kit";
import { SegmentedPanels } from "@/features/shell/components/SegmentedNav";
import { ToolBody, ToolCard, ToolFacts, ToolHead, type ToolFact } from "@/components/ui/ToolCard";
import { DOS_UI, INK, LILAC } from "@/lib/design/tokens";

/** THE RELATIONSHIP PAGE (team re-cut T1, 6 Dec 2026) — one page per somebody you
 *  have something with: a person on your team or a guest, the studio or artist
 *  you work for, an artist page renting your rooms, a studio you rent from or
 *  paid, a crew you are in. `/with/{person|business|crew}/{id}[?as={business}]`
 *  draws it; `docs/TEAM-RECUT.md` has the column table.
 *
 *  In the Team desk's theme, the one the person page already wore: `HueHead`
 *  with THEIR name, their own card (face, role chip, city, the face a door to
 *  their public profile, Manage top-right for the owner), then one column row
 *  (`SegmentedPanels sections`). Every column is rendered here in the one pass,
 *  so switching is client state (`?show=` follows by replaceState). */

export interface PartyColumn {
  key: string;
  label: string;
  aria: string;
  node: ReactNode;
}

/** a column's address under a base that may already carry a query (`?as=…`) */
export const partyHref = (base: string, key: string, first: string) => (key === first ? base : `${base}${base.includes("?") ? "&" : "?"}show=${key}`);

export function PartyPage({
  kind,
  tint,
  name,
  photoPath,
  eyebrow,
  eyebrowTint,
  sub,
  profileHref,
  icon,
  right,
  facts,
  base,
  show,
  columns,
}: {
  /** `data-kind` — person, studio, artist_page, renter, crew */
  kind: string;
  tint: string;
  name: string;
  photoPath: string | null;
  eyebrow: ReactNode;
  eyebrowTint?: string;
  sub?: ReactNode;
  /** their public profile — the face and the name are the door */
  profileHref?: string | null;
  icon?: ReactNode;
  /** top-right: the owner's Manage pill, or your seat's chip */
  right?: ReactNode;
  /** figures on the card itself (a team member's classes and students) */
  facts?: ToolFact[];
  /** the page's own address, without `show` */
  base: string;
  /** the column the server decided from `?show=` */
  show: string;
  columns: PartyColumn[];
}) {
  const first = columns[0]?.key ?? "money";
  const initial = columns.some((c) => c.key === show) ? show : first;
  const top = (
    <>
      <HueHead title={name} color={tint} bottom="12px" />
      <ToolCard testId="party-card">
        <ToolHead
          tint={tint}
          eyebrowTint={eyebrowTint}
          name={name}
          photoPath={photoPath}
          icon={icon}
          href={profileHref ?? undefined}
          hrefLabel={profileHref ? `${name} — their profile` : undefined}
          eyebrow={eyebrow}
          sub={sub ?? null}
          size={64}
          right={right}
        />
        {facts && facts.length > 0 ? (
          <ToolBody>
            <ToolFacts tint={tint} items={facts} />
          </ToolBody>
        ) : null}
      </ToolCard>
    </>
  );
  return (
    <div data-testid="party-page" data-kind={kind} style={{ background: LILAC, color: INK, maxWidth: 430, margin: "0 auto", fontFamily: DOS_UI, minHeight: "100dvh", padding: "12px var(--dos-gutter) 40px", boxSizing: "border-box" }}>
      {/* `key` remounts on a link from elsewhere naming another column (SegmentedPanels' note) */}
      <SegmentedPanels
        key={initial}
        initial={initial}
        label="Show"
        sections
        top={top}
        segments={columns.map((c) => ({ key: c.key, href: partyHref(base, c.key, first), label: c.label, aria: c.aria }))}
        panels={columns.map((c) => ({ key: c.key, node: c.node }))}
      />
    </div>
  );
}
