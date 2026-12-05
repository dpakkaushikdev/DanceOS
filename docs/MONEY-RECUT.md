# Money re-cut — teams, pay, rent, refunds, invoices

Approved 4 Dec 2026. **One part per chat.** Each part ends: typecheck 0 · lint 0 · build green · its own check · commit · push · tick it here in the same push. A new chat starts with "do part N" and reads only this file plus the files that part names.

**The model:** every rupee that moves is ONE entry of one shape (`LedgerEntry`, `repositories/ledger.ts`) — date · from · to · amount · what it was for · status · receipt number. Screens are views of that list: **Activity** (every entry, one `ReceiptSheet`), **To do** (refunds to decide/send, unpaid lines, open disputes), **"You & {name}"** (the list filtered to one counterparty + what is owed + Pay — the same page from both sides), **Earnings** (the summary).

**The user's decisions:** roles stay five (Owner · Manager · Faculty · Assistant · Other team member); rent per session OR lump sum, same Pay sheet as team pay; the counterparty page is "You & {name}"; Settings' Payments · Invoices · Refunds · Earnings become one Money tile, old addresses forward (Rule 14); refund approval unchanged (owner, manager, refunds-job holder).

## Parts

- [x] **1** One money list, data only — `repositories/ledger.ts` (`findPersonLedger`, `findBusinessMoneyLedger`, `ledgerTotals`); `scripts/ledger-check.mjs` read-only on production. ⚠ Studio "11ft down": Earnings counts ₹800 more expenses (assets/rent/hand-backs not yet in the ledger).
- [x] **2** One `ReceiptSheet` + Activity — both Invoices pages read the ledger, filters In · Out · Refunds · Rent · Team, year CSV. Probe 69/69.
- [x] **3a** One `RefundRow`, drawn by the class page's Refunds tab (`59ea4e09`).
- [x] **3b** The refunds ledger (`RefundsLedger`) draws `RefundRow` (`03e234a6`).
- [x] **4a** "You & {name}", read-only — `/with/{person|business|crew}/{id}[?as={businessId}]` (`app/(app)/with/[kind]/[id]/page.tsx`, `features/money/components/YouAndScreen.tsx`). Every `LedgerEntry` now names its counterparty (`party`, filled in `invoices.ts` + `ledger.ts`; `entriesWith`). Invoices and this page draw one `LedgerRow`. Person detail, renter page and Other Teams › studio carry a "You & {name} — all money" link (`YouAndLink`). `ledger-check.mjs` also flags any entry without a party: 9 businesses + 15 people, 0 gaps.
- [ ] **4b** The forwards — Person detail (`/business/{id}/people/{user}`), Other Teams Detail (`/team/other/…`) and the renter page (`/business/{id}/renters/{payer}`) 307 to `/with/…` (Rule 14). ⚠ **Do it with/after part 5**: those pages still hold Pay, the classes and the stats; forwarding them before "You & {name}" holds Pay would take Pay away. Then delete `YouAndLink`.
- [ ] **5** One Pay sheet — team pay, guest pay and rent: tick lines (rate prefilled) or a lump sum, total, method, record; a Dispute control on every history line. Replaces `SettleSheet`, `TeamPaySheet`, `RentPanel`'s flow.
- [ ] **6** Team desk re-cut — five roles unchanged; guests automatic; every card opens its "You & {name}"; no rupees on cards. Shrink `StaffDesk.tsx`.
- [ ] **7** The other side — Team › Studios / Crews show "owed to you", "rent you owe", refunds coming to you, through the same page.
- [ ] **8** The Money tile — Earnings · Activity · To do in Settings for every profile; Payments/Invoices/Refunds/Earnings addresses forward.
- [ ] **9** Clean-up — delete dead components, re-cut e2e and shoots, the whole e2e suite on one worker, push live.

## Rules for every part
- Rule 9: money — say so in the commit. Nothing moves money through code that does not already.
- No migration unless the part needs one; if it does, show the list to the user before `db-push`.
- Edit with the Edit tool (Rule 17). Read big files by range, never whole.
