"use client";

import Link from "next/link";
import { useState, type CSSProperties, type ReactNode } from "react";
import { rupees } from "@/lib/format/money";
import { SUB } from "@/lib/design/tokens";
import type { LedgerEntry } from "@/repositories/ledger";
import type { RefundLedgerRow } from "@/repositories/refunds";
import { LedgerRow } from "@/features/settings/components/LedgerRow";
import { ReceiptSheet } from "@/features/settings/components/ReceiptSheet";
import { RefundRow } from "@/features/payments/components/RefundRow";
import { BizPage } from "@/features/settings/components/settings-kit";

/** TO DO — the ONE place for what is waiting (money + routines re-cut M2, 6 Dec
 *  2026): open disputes, refunds to decide (decided right here — Approve ·
 *  Decline · Send; the Refunds tab is gone), refunds coming to you, people to
 *  pay, rent, prices to set. Every other line goes where it is done (a person or
 *  a studio opens its relationship page). In the Team desk's look: one section
 *  head per group, the waiting lines as rows of ONE card with a dot for their
 *  kind (no coloured stripes), one line when there is nothing. */

export interface TodoLink {
  href: string;
  words: string;
  /** a second line, e.g. what kind of seat */
  sub?: string;
  tone: string;
  testId: string;
}

const panel: CSSProperties = { background: "var(--card)", border: "1.5px solid var(--el)", borderRadius: 18, padding: "4px 14px", marginBottom: 12 };
const head: CSSProperties = { fontSize: 10.5, fontWeight: 900, letterSpacing: 1, color: SUB, margin: "2px 2px 8px", textTransform: "uppercase" };

export function MoneyTodoScreen({
  sub,
  refunds,
  refundsWord,
  refundRows = [],
  canSettle = false,
  links,
  disputes,
}: {
  sub: string;
  /** open refunds coming to you (a person) — a receipt each */
  refunds: LedgerEntry[];
  refundsWord: string;
  /** a business's refunds waiting on it — decided right here */
  refundRows?: RefundLedgerRow[];
  canSettle?: boolean;
  /** legacy: where refunds were decided before M2 — no longer drawn */
  refundsHref?: string;
  links: TodoLink[];
  /** the open disputes row */
  disputes?: ReactNode;
}) {
  const [open, setOpen] = useState<LedgerEntry | null>(null);
  const nothing = refunds.length === 0 && refundRows.length === 0 && links.length === 0 && !disputes;
  const openInr = refunds.reduce((n, r) => n + r.amountInr, 0) + refundRows.reduce((n, r) => n + r.amountInr, 0);
  const refundCount = refunds.length + refundRows.length;
  return (
    <BizPage bare title="To do" sub={sub}>
      {disputes}
      {refundCount > 0 ? (
        <section data-testid="todo-refunds" style={{ marginBottom: 14 }}>
          <div style={head}>
            {refundsWord} · {refundCount} · {rupees(openInr)}
          </div>
          {refundRows.map((r) => (
            <RefundRow key={r.id} refund={r} canSettle={canSettle} side="business" />
          ))}
          {refunds.map((r) => (
            <LedgerRow key={r.id} entry={r} onOpen={setOpen} />
          ))}
        </section>
      ) : null}
      {links.length > 0 ? (
        <section data-testid="todo-links">
          <div style={head}>Waiting on you · {links.length}</div>
          <div style={panel}>
            {links.map((l, i) => (
              <Link
                key={l.href + l.words}
                href={l.href}
                data-testid={l.testId}
                style={{ display: "flex", alignItems: "center", gap: 11, minHeight: 52, padding: "8px 0", textDecoration: "none", color: "var(--text)", borderTop: i === 0 ? "none" : "1.5px solid var(--el)" }}
              >
                <span aria-hidden="true" style={{ width: 9, height: 9, borderRadius: 999, background: l.tone, flexShrink: 0 }} />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block", fontSize: 13, fontWeight: 900, overflowWrap: "anywhere" }}>{l.words}</span>
                  {l.sub ? <span style={{ display: "block", fontSize: 11, color: SUB, marginTop: 2 }}>{l.sub}</span> : null}
                </span>
                <span aria-hidden="true" style={{ color: SUB, fontWeight: 900 }}>›</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
      {nothing ? (
        <div data-testid="todo-empty" style={{ ...panel, padding: "20px 16px", textAlign: "center", border: "1.5px dashed var(--el)", fontSize: 13, fontWeight: 900, color: SUB }}>
          Nothing waiting on you
        </div>
      ) : null}
      {open ? <ReceiptSheet entry={open} onClose={() => setOpen(null)} /> : null}
    </BizPage>
  );
}
