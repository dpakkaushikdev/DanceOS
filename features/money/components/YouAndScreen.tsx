"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/ui/Toast";
import { ToolFacts, toolBtn } from "@/components/ui/ToolCard";
import { DisputeControl } from "@/features/payouts/components/DisputeControl";
import { rupees } from "@/lib/format/money";
import { MUTED, SUB } from "@/lib/design/tokens";
import type { LedgerEntry } from "@/repositories/ledger";
import type { DisputeKind, PaymentDispute } from "@/repositories/disputes";
import { PaySheet, type PayTo } from "./PaySheet";
import { LedgerRow } from "@/features/settings/components/LedgerRow";
import { ReceiptSheet } from "@/features/settings/components/ReceiptSheet";

/** THE MONEY COLUMN of the relationship page (`PartyPage`) — the one money list
 *  narrowed to one counterparty (money re-cut part 4): what is between you, what
 *  is still owed (in words, as the desks already count it), the one Pay (part 5:
 *  the one `PaySheet`, team, guest or rent) and every entry between you opening
 *  the one `ReceiptSheet`, a `DisputeControl` under each payment and rent line.
 *
 *  ⚠ TEAM RE-CUT T1 (6 Dec 2026): a panel, not a page — the Settings-style
 *  `BizPage` and its doors are gone; the header and the other columns are the
 *  relationship page's. `children` is what still sits under the list until T2
 *  makes this one column (the rate, the old payment records). */

export interface YouAndMoneyProps {
  entries: LedgerEntry[];
  totals: { inInr: number; outInr: number; refundsOpenInr: number };
  /** what is still owed, in words — "3 classes to settle" */
  owed: string[];
  emptyWords: string;
  /** who Pay pays — a person (team or guest) or rent; absent, no Pay */
  pay?: PayTo | null;
  /** the Dispute control under every payment and rent line, by entry id */
  disputes?: Record<string, { kind: DisputeKind; targetId: string; side: "paid" | "payer"; dispute: PaymentDispute | null }>;
  /** arrived from a card's Pay (`pay=1`) — open the sheet at once */
  openPayOnLoad?: boolean;
  tint: string;
  children?: ReactNode;
}

const panel: CSSProperties = { background: "var(--card)", border: "1.5px solid var(--el)", borderRadius: 18, padding: "13px 14px", marginBottom: 12 };
const line: CSSProperties = { fontSize: 11.5, fontWeight: 800, color: SUB, marginTop: 8, lineHeight: 1.45 };

export function YouAndMoney({ entries, totals, owed, emptyWords, pay = null, disputes = {}, openPayOnLoad = false, tint, children }: YouAndMoneyProps) {
  const router = useRouter();
  const [open, setOpen] = useState<LedgerEntry | null>(null);
  /* a card's Pay lands here with pay=1 and the sheet is already up */
  const [paying, setPayingState] = useState(openPayOnLoad && pay !== null);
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
    <div id="party-money" data-testid="party-money">
      <div style={panel}>
        <ToolFacts
          tint={tint}
          items={[
            { label: "Money in", value: rupees(totals.inInr), testId: "youand-in" },
            { label: "Money out", value: rupees(totals.outInr), testId: "youand-out" },
          ]}
        />
        {totals.refundsOpenInr > 0 ? (
          <div data-testid="youand-refunds-open" style={line}>
            {rupees(totals.refundsOpenInr)} in refunds still open
          </div>
        ) : null}
        {owed.map((w) => (
          <div key={w} data-testid="youand-owed" style={line}>
            {w}
          </div>
        ))}
        {pay ? (
          <button type="button" data-testid="youand-pay" onClick={() => setPaying(true)} style={{ ...toolBtn("primary", tint), width: "100%", minHeight: 44, marginTop: 10 }}>
            {pay.kind === "rent" ? "Pay rent" : "Pay"}
          </button>
        ) : null}
      </div>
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
        <div data-testid="youand-empty" style={{ ...panel, textAlign: "center", border: "1.5px dashed var(--el)", padding: "22px 16px" }}>
          <div style={{ fontSize: 13, fontWeight: 900, marginBottom: 5 }}>No money between you yet</div>
          <div style={{ fontSize: 11.5, color: MUTED, lineHeight: 1.5 }}>{emptyWords}</div>
        </div>
      ) : null}
      {children}
      {open ? <ReceiptSheet entry={open} onClose={() => setOpen(null)} /> : null}
      {paying && pay ? (
        <PaySheet
          to={pay}
          tint={tint}
          onClose={() => setPaying(false)}
          onDone={(words) => {
            setPaying(false);
            toast(words);
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}
