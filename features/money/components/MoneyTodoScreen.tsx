"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { rupees } from "@/lib/format/money";
import type { LedgerEntry } from "@/repositories/ledger";
import { LedgerRow } from "@/features/settings/components/LedgerRow";
import { ReceiptSheet } from "@/features/settings/components/ReceiptSheet";
import { BizPage, bizCard, eyebrow, ghostBtn } from "@/features/settings/components/settings-kit";

/** TO DO (money re-cut part 8, 6 Dec 2026) — what is waiting, on one list:
 *  refunds (to decide or send, or coming to you), people to pay, money still owed
 *  to you, rent to pay, and open disputes. Every line goes where it is done:
 *  a refund opens its receipt (and the Refunds tab decides it), a person or a
 *  studio opens its "You & {name}". */

export interface TodoLink {
  href: string;
  words: string;
  /** a second line, e.g. what kind of seat */
  sub?: string;
  tone: string;
  testId: string;
}

export function MoneyTodoScreen({
  sub,
  refunds,
  refundsWord,
  refundsHref,
  links,
  disputes,
}: {
  sub: string;
  /** open refunds on this side — to decide/send (a business) or coming to you (a person) */
  refunds: LedgerEntry[];
  refundsWord: string;
  /** where refunds are decided — the Refunds tab; absent for a person */
  refundsHref?: string;
  links: TodoLink[];
  /** the open disputes row, drawn as the Earnings screen draws it */
  disputes?: ReactNode;
}) {
  const [open, setOpen] = useState<LedgerEntry | null>(null);
  const nothing = refunds.length === 0 && links.length === 0 && !disputes;
  const openInr = refunds.reduce((n, r) => n + r.amountInr, 0);
  return (
    <BizPage bare title="To do" sub={sub} grad="linear-gradient(135deg,#F97316,#7C3AED)">
      {disputes}
      {refunds.length > 0 ? (
        <section data-testid="todo-refunds" style={{ marginBottom: 12 }}>
          <div style={eyebrow}>
            {refundsWord} · {refunds.length} · {rupees(openInr)}
          </div>
          {refunds.map((r) => (
            <LedgerRow key={r.id} entry={r} onOpen={setOpen} />
          ))}
          {refundsHref ? (
            <Link href={refundsHref} data-testid="todo-refunds-decide" style={{ ...ghostBtn, minHeight: 44, boxSizing: "border-box", marginTop: 2 }}>
              Decide them in Refunds
            </Link>
          ) : null}
        </section>
      ) : null}
      {links.map((l) => (
        <Link
          key={l.href + l.words}
          href={l.href}
          data-testid={l.testId}
          style={{ ...bizCard, display: "flex", alignItems: "center", gap: 10, textDecoration: "none", color: "var(--text)", borderLeft: `4px solid ${l.tone}`, minHeight: 44 }}
        >
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: "block", fontSize: 12.5, fontWeight: 900, overflowWrap: "anywhere" }}>{l.words}</span>
            {l.sub ? <span style={{ display: "block", fontSize: 10.5, color: "var(--sub)", marginTop: 2 }}>{l.sub}</span> : null}
          </span>
          <span aria-hidden="true" style={{ color: "var(--sub)" }}>›</span>
        </Link>
      ))}
      {nothing ? (
        <div data-testid="todo-empty" style={{ ...bizCard, textAlign: "center", border: "1.5px dashed var(--el)", padding: "22px 16px" }}>
          <div style={{ fontSize: 13, fontWeight: 900, marginBottom: 5 }}>Nothing waiting</div>
          <div style={{ fontSize: 11.5, color: "var(--sub)", lineHeight: 1.5 }}>Refunds to decide, people to pay, money owed to you and open disputes show up here.</div>
        </div>
      ) : null}
      {open ? <ReceiptSheet entry={open} onClose={() => setOpen(null)} /> : null}
    </BizPage>
  );
}
