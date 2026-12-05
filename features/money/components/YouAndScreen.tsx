"use client";

import Link from "next/link";
import { useState } from "react";
import { rupees } from "@/lib/format/money";
import type { LedgerEntry } from "@/repositories/ledger";
import { LedgerRow } from "@/features/settings/components/LedgerRow";
import { ReceiptSheet } from "@/features/settings/components/ReceiptSheet";
import { BizPage, bizCard, ghostBtn } from "@/features/settings/components/settings-kit";

/** "YOU & {name}" (money re-cut part 4, 6 Dec 2026) — the one money list
 *  narrowed to one counterparty: a person, a studio, an artist page or a crew,
 *  from either side. READ-ONLY in part 4: the figures, what is still owed (in
 *  words, as the desks already count it), every entry between you opening the
 *  one `ReceiptSheet`, and doors to the pages that still hold Pay, the classes
 *  and the stats until parts 5–7 move them here. */

export interface YouAndProps {
  name: string;
  /** who "you" are on this page — "You" or the business's name */
  youWord: string;
  eyebrow: string;
  entries: LedgerEntry[];
  totals: { inInr: number; outInr: number; refundsOpenInr: number };
  /** what is still owed, in words — "3 classes to settle" */
  owed: string[];
  doors: Array<{ href: string; label: string }>;
  emptyWords: string;
}

function Tile({ label, value, testId }: { label: string; value: string; testId: string }) {
  return (
    <div data-testid={testId} style={{ ...bizCard, marginBottom: 0, flex: 1, minWidth: 0, padding: "10px 11px" }}>
      <div style={{ fontSize: 9, fontWeight: 900, letterSpacing: ".06em", color: "var(--muted)", textTransform: "uppercase" }}>{label}</div>
      <div style={{ fontSize: 15, fontWeight: 900, marginTop: 2, overflowWrap: "anywhere" }}>{value}</div>
    </div>
  );
}

export function YouAndScreen({ name, youWord, eyebrow, entries, totals, owed, doors, emptyWords }: YouAndProps) {
  const [open, setOpen] = useState<LedgerEntry | null>(null);
  return (
    <BizPage
      title={`${youWord} & ${name}`}
      sub={eyebrow}
      grad="linear-gradient(135deg,#7C3AED,#0EA5E9)"
      middle={
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ display: "flex", gap: 8 }}>
            <Tile testId="youand-in" label="Money in" value={rupees(totals.inInr)} />
            <Tile testId="youand-out" label="Money out" value={rupees(totals.outInr)} />
          </div>
          {totals.refundsOpenInr > 0 ? (
            <div data-testid="youand-refunds-open" style={{ fontSize: 11.5, fontWeight: 800, color: "var(--sub)", margin: "0 2px" }}>
              {rupees(totals.refundsOpenInr)} in refunds still open
            </div>
          ) : null}
          {owed.map((w) => (
            <div key={w} data-testid="youand-owed" style={{ fontSize: 11.5, fontWeight: 800, color: "var(--sub)", margin: "0 2px" }}>
              {w}
            </div>
          ))}
        </div>
      }
    >
      {entries.map((r) => (
        <LedgerRow key={r.id} entry={r} onOpen={setOpen} />
      ))}
      {entries.length === 0 ? (
        <div data-testid="youand-empty" style={{ ...bizCard, textAlign: "center", border: "1.5px dashed var(--el)", padding: "22px 16px" }}>
          <div style={{ fontSize: 13, fontWeight: 900, marginBottom: 5 }}>No money between you yet</div>
          <div style={{ fontSize: 11.5, color: "var(--sub)", lineHeight: 1.5 }}>{emptyWords}</div>
        </div>
      ) : null}
      {doors.map((d) => (
        <Link key={d.href} href={d.href} style={{ ...ghostBtn, marginTop: 4, minHeight: 44, boxSizing: "border-box" }}>
          {d.label}
        </Link>
      ))}
      {open ? <ReceiptSheet entry={open} onClose={() => setOpen(null)} /> : null}
    </BizPage>
  );
}
