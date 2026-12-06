import type { ReactNode } from "react";
import Link from "next/link";

import { ToolActions, ToolBody, ToolCard, ToolFacts, ToolHead, toolBtn, type ToolFact } from "@/components/ui/ToolCard";

/** ONE CARD FOR EVERY TEAM CARD (team re-cut T3, 6 Dec 2026) — My team, Guests,
 *  Renters, Studio teams, Artist teams, studios you rent from, and crews. Four
 *  card shapes became this one, on `ToolCard`:
 *   · the face, the name, the role or kind (eyebrow) and a chip top-right;
 *   · the WORDS line — what is between you, in counts, never rupees (C177):
 *     "Something to settle", "Owes you for 3 classes", "Rent to pay for 2
 *     classes", "1 refund on the way";
 *   · facts (classes…);
 *   · the whole card opens the relationship page (`/with/…`); Pay / Pay rent only
 *     when something is owed (it opens that page with `pay=1`, sheet already up);
 *     anything else the card does (Leave, the owner's ↑↓) rides in `right` or
 *     `actions`. */

export interface TeamCardWord {
  text: string;
  ink: string;
  testId: string;
}

export function TeamCard({
  href,
  hrefLabel,
  tint,
  name,
  photoPath,
  icon,
  eyebrow,
  eyebrowTint,
  afterName,
  sub,
  right,
  words = [],
  facts = [],
  pay,
  actions,
  testId,
  dim,
}: {
  /** the relationship page — the whole card is its door */
  href?: string;
  hrefLabel?: string;
  tint: string;
  name: string;
  photoPath: string | null | undefined;
  icon?: ReactNode;
  eyebrow: ReactNode;
  eyebrowTint?: string;
  afterName?: ReactNode;
  sub?: ReactNode;
  /** a chip, the owner's ↑↓ */
  right?: ReactNode;
  words?: TeamCardWord[];
  facts?: ToolFact[];
  /** drawn only when something is owed */
  pay?: { href: string; label: string; aria: string; testId: string; tint?: string } | null;
  /** the rest of the card's bar — Leave, Invite to the team, Take it back */
  actions?: ReactNode;
  testId?: string;
  dim?: boolean;
}) {
  const hasBody = words.length > 0 || facts.length > 0;
  return (
    <ToolCard testId={testId} href={href} hrefLabel={hrefLabel} dim={dim}>
      <ToolHead tint={tint} eyebrowTint={eyebrowTint} name={name} photoPath={photoPath} icon={icon} eyebrow={eyebrow} afterName={afterName} sub={sub} right={right} />
      {hasBody ? (
        <ToolBody>
          {facts.length > 0 ? <ToolFacts tint={tint} items={facts} /> : null}
          {words.map((w) => (
            <div key={w.testId} data-testid={w.testId} style={{ fontSize: 11, fontWeight: 800, color: w.ink, marginTop: facts.length > 0 ? 6 : 2 }}>
              {w.text}
            </div>
          ))}
        </ToolBody>
      ) : null}
      {pay || actions ? (
        <ToolActions>
          {pay ? (
            <Link href={pay.href} aria-label={pay.aria} data-testid={pay.testId} style={{ ...toolBtn("primary", pay.tint ?? tint), textDecoration: "none", pointerEvents: "auto" }}>
              {pay.label}
            </Link>
          ) : null}
          {actions}
        </ToolActions>
      ) : null}
    </ToolCard>
  );
}
