"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/ui/Toast";
import { toolBtn } from "@/components/ui/ToolCard";
import { DisputeControl } from "@/features/payouts/components/DisputeControl";
import { rupees } from "@/lib/format/money";
import type { LedgerEntry } from "@/repositories/ledger";
import type { DisputeKind, PaymentDispute } from "@/repositories/disputes";
import { PaySheet, type PayTo } from "./PaySheet";
import { LedgerRow } from "@/features/settings/components/LedgerRow";
import { ReceiptSheet } from "@/features/settings/components/ReceiptSheet";
import { BizPage, bizCard, ghostBtn } from "@/features/settings/components/settings-kit";

/** "YOU & {name}" (money re-cut part 4, 6 Dec 2026) — the one money list
 *  narrowed to one counterparty: a person, a studio, an artist page or a crew,
 *  from either side: the figures, what is still owed (in words, as the desks
 *  already count it), every entry between you opening the one `ReceiptSheet`,
 *  and doors to the pages that still hold the classes and the stats.
 *  Part 5 (6 Dec 2026) adds Pay — the one `PaySheet`, team, guest or rent — and
 *  a `DisputeControl` under every payment and rent line. */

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
  /** part 5: who Pay pays — a person (team or guest) or rent; absent, no Pay */
  pay?: PayTo | null;
  /** part 5: the Dispute control under every payment and rent line, by entry id */
  disputes?: Record<string, { kind: DisputeKind; targetId: string; side: "paid" | "payer"; dispute: PaymentDispute | null }>;
  /** part 6: arrived from a desk card's Pay (`pay=1`) — open the sheet at once */
  openPayOnLoad?: boolean;
}

const PAY_TINT = "#7C3AED";

function Tile({ label, value, testId }: { label: string; value: string; testId: string }) {
  return (
    <div data-testid={testId} style={{ ...bizCard, marginBottom: 0, flex: 1, minWidth: 0, padding: "10px 11px" }}>
      <div style={{ fontSize: 9, fontWeight: 900, letterSpacing: ".06em", color: "var(--muted)", textTransform: "uppercase" }}>{label}</div>
      <div style={{ fontSize: 15, fontWeight: 900, marginTop: 2, overflowWrap: "anywhere" }}>{value}</div>
    </div>
  );
}

export function YouAndScreen({ name, youWord, eyebrow, entries, totals, owed, doors, emptyWords, pay = null, disputes = {}, openPayOnLoad = false }: YouAndProps) {
  const router = useRouter();
  const [open, setOpen] = useState<LedgerEntry | null>(null);
  /* part 6: a desk card's Pay lands here with pay=1 and the sheet is already up */
  const [paying, setPayingState] = useState(openPayOnLoad);
  const setPaying = (on: boolean) => {
    setPayingState(on);
    if (on) return;
    /* take pay=1 back off the address, so a reload does not re-open it — a plain
       replaceState, never a router hop (C178's rule) */
    setTimeout(() => {
      const u = new URL(window.location.href);
      if (!u.searchParams.has("pay")) return;
      u.searchParams.delete("pay");
      window.history.replaceState(window.history.state, "", `${u.pathname}${u.search}`);
    }, 0);
  };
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
          {pay ? (
            <button type="button" data-testid="youand-pay" onClick={() => setPaying(true)} style={{ ...toolBtn("primary", PAY_TINT), width: "100%", minHeight: 44 }}>
              {pay.kind === "rent" ? "Pay rent" : "Pay"}
            </button>
          ) : null}
        </div>
      }
    >
      {entries.map((r) => {
        const d = disputes[r.id];
        return (
          <div key={r.id}>
            <LedgerRow entry={r} onOpen={setOpen} />
            {d ? (
              <div data-testid="youand-dispute" style={{ margin: "-4px 0 10px 8px" }}>
                <DisputeControl kind={d.kind} targetId={d.targetId} label={`${r.what} · ${r.number}`} paidInr={r.amountInr} dispute={d.dispute} side={d.side} />
              </div>
            ) : null}
          </div>
        );
      })}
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
      {paying && pay ? (
        <PaySheet
          to={pay}
          tint={PAY_TINT}
          onClose={() => setPaying(false)}
          onDone={(words) => {
            setPaying(false);
            toast(words);
            router.refresh();
          }}
        />
      ) : null}
    </BizPage>
  );
}
