"use client";

import { useMemo, useState } from "react";
import { ColumnCount, columnTab, columnTrack } from "@/components/ui/ColumnTabs";
import { Pick } from "@/components/ui/PickSheet";
import type { LedgerEntry, LedgerKind } from "@/repositories/ledger";
import { LedgerRow } from "./LedgerRow";
import { ReceiptSheet } from "./ReceiptSheet";
import { BizPage, bizCard, ghostBtn } from "./settings-kit";

/** S_invoices (16691-16720): the ledger — a filter row, a card per invoice with
 *  who · what · number · date on the left and the amount with its state on the
 *  right, and Export ledger. Every row is a payment Step 9 recorded: PAID when it
 *  was captured, REFUNDED when it went back. The prototype's SENT and OVERDUE
 *  are states of an invoice raised before payment — nothing here is raised
 *  unpaid (a seat is paid at booking), so those two filters are honest zeros.
 *
 *  ⚠⚠ INVOICES BOTH WAYS (29 Nov 2026). The ledger also carries the money that
 *  was RECORDED rather than paid online — a Payment record a business made to a
 *  person, rent paid and received, and enquiry takings marked by hand — so each
 *  row says which way the money went (`direction`) and, where it covered work,
 *  how much (`covers`). A second chip row narrows by KIND, every chip drawn even
 *  at 0; the export takes ONE YEAR, chosen from the years that have rows. */


/** money re-cut part 2c (5 Dec 2026): the filters are the ledger's own —
 *  which way the money went, refunds, rent, and pay to your team */
type KindFilter = "all" | "in" | "out" | "refunds" | "rent" | "team";
const KIND_TEST: Record<Exclude<KindFilter, "all">, (r: LedgerEntry) => boolean> = {
  in: (r) => r.direction === "in",
  out: (r) => r.direction === "out",
  refunds: (r) => r.kind === ("refund" satisfies LedgerKind),
  rent: (r) => r.kind === ("rent" satisfies LedgerKind),
  team: (r) => r.kind === ("payout" satisfies LedgerKind),
};
const KIND_CHIPS: Array<[KindFilter, string]> = [
  ["all", "All"],
  ["in", "In"],
  ["out", "Out"],
  ["refunds", "Refunds"],
  ["rent", "Rent"],
  ["team", "Team"],
];
const kindMatches = (k: KindFilter, r: LedgerEntry) => k === "all" || KIND_TEST[k](r);

/** the year a row belongs to, in India time */
const yearOf = (iso: string) => new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", year: "numeric" });

export function InvoicesScreen({ rows, side }: { rows: LedgerEntry[]; side: "mine" | "business" }) {
  const [f, setF] = useState<"all" | "paid" | "refunded">("all");
  const [k, setK] = useState<KindFilter>("all");
  const [open, setOpen] = useState<LedgerEntry | null>(null);
  const years = useMemo(() => [...new Set(rows.map((r) => yearOf(r.at)))].sort((a, b) => Number(b) - Number(a)), [rows]);
  const thisYear = yearOf(new Date().toISOString());
  const [yearPick, setYear] = useState<string | null>(null);
  /* the year asked for, else this year if it has rows, else the newest that does */
  const year = yearPick && years.includes(yearPick) ? yearPick : years.includes(thisYear) ? thisYear : (years[0] ?? thisYear);

  const byStatus = f === "all" ? rows : rows.filter((r) => r.status === f);
  const shown = byStatus.filter((r) => kindMatches(k, r));
  const csv = () => {
    const inYear = rows.filter((r) => yearOf(r.at) === year);
    const head = ["number", "kind", "direction", "who", "what", "covers", "amount_inr", "refunded_inr", "method", "status", "note", "paid_at"];
    const lines = [
      head.join(","),
      ...inYear.map((r) =>
        [r.number, r.kind, r.direction, r.who, r.what, r.covers ?? "", Math.round(r.amountInr), Math.round(r.refundedInr), r.method ?? "", r.status, r.note ?? "", r.at]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `danceos-invoices-${year}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const chipHit = { minHeight: 44 } as const;
  return (
    <BizPage
      bare
      /* "Activity" since the money re-cut part 8 — the Money page's tab name */
      title="Activity"
      sub={`${rows.length} invoice${rows.length === 1 ? "" : "s"}`}
      grad="linear-gradient(135deg,#7C3AED,#0EA5E9)"
      top={
        /* ⚠ THE FILTER IS IN THE TOP SECTION (3 Oct 2026, C116); the ledger is the lower one */
        /* ⚠ ONE COLUMN STYLE UNDER HOME (11 Oct 2026, `ColumnTabs`) — no count in
           the pill, so each button's accessible name stays its one word */
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={columnTrack()}>
            {(
              [
                ["all", "All"],
                ["paid", "Paid"],
                ["refunded", "Refunded"],
              ] as Array<["all" | "paid" | "refunded", string]>
            ).map(([key, l]) => (
              <button type="button" key={key} aria-pressed={f === key} onClick={() => setF(key)} style={{ ...columnTab(f === key), ...chipHit }}>
                {l}
              </button>
            ))}
          </div>
          {/* the KIND row (29 Nov 2026): every chip drawn, a 0 included; the count
              sits beside the word and the accessible name stays the word */}
          <div role="group" aria-label="Kind" style={columnTrack(true)}>
            {KIND_CHIPS.map(([key, l]) => {
              const n = byStatus.filter((r) => kindMatches(key, r)).length;
              return (
                <button
                  type="button"
                  key={key}
                  data-testid={`invoice-kind-${key}`}
                  aria-label={l}
                  aria-pressed={k === key}
                  onClick={() => setK(key)}
                  style={{ ...columnTab(k === key, true), ...chipHit, whiteSpace: "normal", lineHeight: 1.15, overflowWrap: "anywhere" }}
                >
                  <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{l}</span>
                  <ColumnCount n={n} on={k === key} />
                </button>
              );
            })}
          </div>
        </div>
      }
    >
      {shown.map((r) => (
        <LedgerRow key={r.id} entry={r} onOpen={setOpen} />
      ))}
      {open ? <ReceiptSheet entry={open} onClose={() => setOpen(null)} /> : null}
      {shown.length === 0 ? (
        <div style={{ ...bizCard, textAlign: "center", border: "1.5px dashed var(--el)", padding: "22px 16px" }}>
          <div style={{ fontSize: 13, fontWeight: 900, marginBottom: 5 }}>{rows.length === 0 ? (side === "mine" ? "No invoices yet" : "Nothing collected yet") : "Nothing in that state"}</div>
          <div style={{ fontSize: 11.5, color: "var(--sub)", lineHeight: 1.5 }}>
            {side === "mine" ? "Every paid booking, membership, subscription and payment record leaves an invoice here." : "Every payment, rent and enquiry taking shows up here."}
          </div>
        </div>
      ) : null}
      {/* the export is ONE YEAR — every kind, both directions (29 Nov 2026) */}
      <div style={{ display: "flex", gap: 8, alignItems: "stretch", marginTop: 4, minWidth: 0 }}>
        {/* ⚠ the app's own sheet, never a native `<select>` (C66, 27 Sep 2026) */}
        <span data-testid="invoice-year" style={{ flexShrink: 0, display: "flex" }}>
          <Pick
            ariaLabel="Year to export"
            value={year}
            rows={(years.length ? years : [thisYear]).map((y) => ({ value: y, label: y }))}
            onPick={setYear}
            disabled={years.length === 0}
            style={{ minHeight: 44, minWidth: 92, fontSize: 16, fontWeight: 800, padding: "0 12px", borderRadius: 12, border: "1.5px solid var(--el)", background: "var(--card)", color: "var(--text)" }}
          />
        </span>
        <button type="button" onClick={csv} disabled={rows.length === 0} style={{ ...ghostBtn, flex: 1, minWidth: 0, minHeight: 44, opacity: rows.length ? 1 : 0.5 }}>
          Export invoices
        </button>
      </div>
    </BizPage>
  );
}
