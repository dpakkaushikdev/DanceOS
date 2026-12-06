# Team re-cut — one page per relationship, one card, one Pay

Asked 6 Dec 2026 ("fix teams and teams detail and the pay page to have better routes and looks similar and reduce no. of pages … do it cleanly … in current design theme"). **One part per chat.** Each part ends: typecheck 0 · lint 0 · build green · its own signed-in check · commit · push · tick it here in the same push. A new chat starts with "do team part N" and reads only this file plus the files that part names.

## The problem (after the money re-cut)

One person or studio is drawn by four stitched screens in three looks: the money view (`YouAndScreen`, a Settings-style `BizPage`), the old person page (`TeamMemberPage`: Pay & records · Classes · Stats) under an "All money between you" strip, `OtherBusinessDetail` (Classes · Paid · Stats · Rent), `RenterDetail` — money shows twice and Pay opens from three places (money view, Pay & records, Rent tab). Team cards come in four shapes.

## The design (decided — the defaults the user accepted by "do it cleanly")

1. **One page per relationship: `/with/{person|business|crew}/{id}[?as={businessId}]`** — the address stays (it is live and every old address already forwards to it). Built on the **Team desk theme**, the one `TeamMemberPage` already wears: `HueHead` with THEIR name → their `ToolCard`/`ToolHead` (face, role chip, city, a door to their public profile, **Manage pill top-right**, owner only) → `SegmentedPanels sections` with one column row. `YouAndScreen`/`BizPage` and `YouAndLink` go.
2. **The columns, by relationship** (`?show=`, the URL wins on load, tabs switch in place):

   | You → them | Columns |
   |---|---|
   | business → person (team or guest) | **Money** · Classes · Stats |
   | person → studio / artist team you are on | **Money** · Classes · Stats (+ **Rent** if your artist page rents there) |
   | studio → artist page renting its rooms | **Money** · Classes (held here) |
   | you → a studio you only rent from, or only paid as a customer | **Money** (+ **Rent**) |
   | you → crew | Practices · Stats (a crew carries no money) |

3. **Money is ONE column** — the one place money is: what is between you (In · Out · refunds open), what is still owed in words, **the one Pay** (`PaySheet`: team, guest or rent — whichever this side pays), the person's **rate** (owner, `PayeeRateEditor`), then every entry (`LedgerRow` → `ReceiptSheet`) with its actions under it: Dispute, "Didn't go through", Delete (recorded by mistake). CSV export at the foot. The old column's "earned for the team / studio keeps" breakup and its period chips are figures, so they move to **Stats**.
4. **Pay opens from two places only**: the Money column, and a card's Pay button (→ Money with `pay=1`, sheet already up). `MemberToSettle`, `RentToPay`'s own button and the money view's button go.
5. **One card** (`TeamCard`, on `ToolCard`): face, name, role/kind chip, the words line (counts, never rupees — C177: "Something to settle", "Owes you for 3 classes", "Rent to pay for 2 classes", "1 refund on the way"), facts (classes…), and actions: the **whole card opens the page**; **Pay / Pay rent** only when something is owed; reorder ↑↓ (owner, own team); Leave (Other Teams). Used by My team, Guests, Renters, Studios, Artist teams, rent venues and Crews.
6. **Routes**: no new address. `?show=payments|settle|paid|money` → Money (with `pay=1` kept); `?show=performance` → Stats. `/business/{id}/staff` stays the Team desk (renaming it buys nothing and `/business/{id}/team` already forwards to it).
7. **No migration. Rule 9**: no money path changes — the same RPCs, the same sheet.

Pages after: **the Team desk** (one look for a person's `/team` and a business's `/business/{id}/staff`) and **the relationship page** — two, from about eight.

## Parts

- [x] **T1** (done 6 Dec 2026) — `PartyPage.tsx` is the one page for all five relationships; `/with/[kind]/[id]/page.tsx` reads every column once, plus one dispute read for every list. Money = `YouAndMoney` (in `YouAndScreen.tsx`: In/Out as `ToolFacts`, owed words, the one Pay, `LedgerRow`s with `DisputeControl`; no `BizPage`, no doors). Columns: Classes = `TeamClassesPanel` / `OtherBusinessClassesPanel` / `RentReceivedList` (renter); Stats = `PersonStatsPanel` (new file) / `OtherBusinessStatsPanel`; Rent = `RentToPay` (its own button still there until T2); crew = `CrewPracticesPanel` · `CrewStatsPanel`. Deleted: `PersonDetail`, `RenterDetail`, `OtherBusinessDetailServer`, `OtherCrewDetailServer`, `YouAndLink`, and the `TeamMemberPage` / `OtherBusinessDetail` / `OtherCrewDetail` page components (their files now hold only panels). **Interim until T2:** under the Money list for business → person: `PayeeRateEditor`, `EarningsPanel` (Void / Didn't go through / disputes / CSV) and their rent lists. `MemberToSettle` is no longer drawn, so `pay=1` opens one sheet, not two. The old Paid column (`PaidToYou`) is gone: its payouts are Money rows. `?show=`: classes/stats/performance/rent as before, everything else → Money, and `pay=1` always lands on Money. A person with no seat and no guest work gets a Money-only page, not a 404. Checked signed in on a local build, read-only, 5 accounts and about 45 page loads: every relationship's columns, `?show=stats`, `pay=1` sheet up when something is owed, 0 page or console errors, no sideways scroll. ⚠ e2e `member-pay` (MemberToSettle) and `openPersonDetail` are stale and get re-cut in T4.
  - Original scope: The shell — `features/money/components/PartyPage.tsx` (header + Manage + `SegmentedPanels`), `/with` route builds it for all five relationships, loading every column's data once; Classes / Stats / Rent / Practices are the existing panels (`TeamClassesPanel`, `StatsPanel` lifted out of `TeamMemberPage`, `OtherBusinessDetail`'s, `RentReceivedList`, `OtherCrewDetail`'s). Money = today's `YouAndScreen` body as a panel (no `BizPage`). `YouAndLink` and the `features/money/server/*Detail*` wrappers go. Files: `app/(app)/with/[kind]/[id]/page.tsx`, `features/money/server/*`, `features/staff/components/TeamMemberPage.tsx`, `OtherTeamDetail.tsx`.
- [ ] **T2** Money is one column — rate, row actions (Dispute · Didn't go through · Delete) under `LedgerRow`, CSV; the breakup + period chips to Stats; `MemberToSettle` and `RentToPay`'s button removed; `?show=` aliases. Files: `YouAndScreen.tsx` (→ `MoneyPanel.tsx`), `MemberMoney.tsx`, `RentPanel.tsx`, `TeamMemberPage.tsx` (EarningsPanel), `PayHistoryExport.tsx`.
- [ ] **T3** One card — `TeamCard` for every card on the Team desk and Team › Studios / Crews; whole card → the page. Files: `TeamRoster.tsx`, `GuestsOnDesk.tsx`, `RentReceivedSummary.tsx`, `OtherTeams.tsx`, `CrewsHub.tsx` (`CrewCard` detail door).
- [ ] **T4** Clean-up — delete what T1–T3 orphaned (`TeamMemberPage`, `OtherTeamDetail`, `RenterDetail`, `MemberMoney` if empty), re-cut e2e (`openPersonDetail`, Pay & records, Detail ›) and shoots, whole suite on one worker, push live.

## Rules for every part
- Rule 2: no new look — every piece is an existing component of the desk theme. Rule 14: every address that works today still works.
- Read big files by range; edit with the Edit tool or an anchor-asserting Node script (Rule 17); `git status` before every commit (part 8's slip).
