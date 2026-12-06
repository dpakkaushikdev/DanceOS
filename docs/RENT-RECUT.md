# Rent re-cut — a price agreed with the room, one place for rent, nobody pays themselves

Asked 6 Dec 2026 ("solve renting logics and merge it properly in the teams section … as an artist there should be no way of paying money to your own … artist while creating a class should not be able to add someone else to take a class on his behalf"), then "proceed" with the defaults offered:

1. **Nobody pays themselves** — anywhere (studios too); co-owners still pay each other.
2. **Rent is paid for held sessions at the agreed price**; a lump sum stays for old rent with no classes.
3. **A room has a rent per session**, shown on the request, adjustable when the studio accepts.
4. **An artist page's class is taught by its artist** — assistants still allowed.

## Audit before (read-only, 6 Dec 2026)
- 18 accepted room requests, **0** with a rent set; 408 rooms, none priced.
- 10 rent lines: 0 paid ahead, 0 off the agreed price (none was agreed).
- 5 payouts recorded to oneself (3 on an artist page, 2 on a studio) — kept as history; the guard stops new ones.
- 1 artist-page class taught by someone other than the page owner — kept; the guard stops new ones.

## Status — LIVE (6 Dec 2026, commit 1747fe43)
All five parts shipped in one approved go-live. Migration `20261206090000` dry-run 11/11 (rolled back), then applied with `db-push.ps1`; `rooms.rent_inr` answers on the live API. Proofs: payouts, disputes, staff, classes-final PASS; `rls-proof-classes` and `rls-proof-rooms-people` cannot sign in (`phone_provider_disabled` — the Supabase test numbers, waiting on the user). Vercel READY on 1747fe43, stranger smoke PASS. Signed in on LIVE, read-only, 13/14: no "Somebody else" on an artist page's form, you & you → your money, To do never says "Pay {you}", the rent sheet has no typed amounts and keeps Lump sum, rooms show and ask Rent / session, your own team card opens your money, Renting your rooms lists the artist page, 0 page errors. ⚠ NOT browser-verified: step 2 of the artist's class form ("You" fixed) — reaching it means saving a real class on live; the database and the server action both refuse another teacher.
⚠ **For the user:** none of the 18 accepted room requests has a price — per-class rent is not payable until the studio sets it (renter's page, or Rooms for future requests); lump sum still works.

## Follow-up (6 Dec 2026, same day — "solve all of them")
- **One rent view for both sides** — `features/payouts/components/RentLedger.tsx` (was `RentReceivedList`): `side="venue"` (received, the studio's price editor) or `side="payer"` (paid). The payer's old `RentToPay` (`RentPanel.tsx`) is deleted; the artist's Rent column reads the same rows the studio does (`findClassesHeldByRenter`).
- **A renter is a guest artist** (the user: "the artist renting your room technically are guest artists so why a separate list"): the studio's Team desk has no "Renting your rooms" list (`RentReceivedSummary.tsx` deleted). A renter not on the team is a **Guests** card ("Rents your rooms", or "Guest artist · Rents your rooms"); their person page has a **Rent** column (`RentLedger`, studio's side). `/with/business/{page}?as={studio}` forwards there (`&show=rent`, Rule 14).
- **No price yet → the studio's To do says so**: "Set the rent for {page}" (`findUnpricedRentals`), opening that Rent column. Prices are the studio's to name — nothing was invented.
- **The exception class** ("Hip-Hop · All levels", taught by Sam on Deepak Kaushik's page): one session, held, already paid to Sam, no bookings — kept as history; rewriting a paid record would be wrong.
- Checks on a local build: the artist's class form step 2 (reached, nothing saved) shows "You" only; the live-check script 18/18 (two different owners); `shoot-money-detail.js` 24/24 incl. both sides of the shared view; `shoot-founder.js` 20/20 (re-pointed: your own card opens your money; crews at `/team?show=crews`).

## Own rooms (6 Dec 2026, the user: "fix room rent issue" → "yes, no rent" + "use the room price"; "push to live")
- Audit: 14 of 17 unpriced accepted bookings were Deepak Kaushik's artist page in his own studio, 11ft down (same owner); 2 were other artists in 11ft down rooms priced later (Room 1 ₹600, Room 2 ₹800); 1 a demo.
- Migration `20261206120000_no_rent_in_your_own_rooms` (dry run 13/13, applied with `db-push.ps1`): `businesses_share_an_owner` (internal); `rent_free_partners(business, others[])` for members only; `rent_payments` refuses a payment between businesses with one owner (lump sums too); `set_venue_rent` refuses pricing the owner's own page; `class_takes_its_rooms_rent` skips own rooms; a room's new rent prices the unpriced classes already in it; backfill priced Naman Nanda's class ₹600 and Shashank Hota's draft ₹800. The two old self-rent payments (₹11,800, ₹500) are kept as history.
- App: `findRentFreePartners` — `findRentVenues`, `findUnpricedRentals`, `findRenters` leave own-room pairs out (no "Set the rent" to do, no Pay rent, not a renter card).

## Parts
- [x] **R1 — the database** (one migration, Rule 9: money + RLS): `payouts` refuses a payout to the person recording it (trigger); `class_people` refuses a teacher on an artist page's class who is not its owner (trigger); `rooms.rent_inr`; a class accepted into a room takes the room's rent when none is given (trigger); `rent_lines` refuses a session not yet held, a class with no rent agreed, and a price other than the agreed one (trigger). Dry-run with `scripts/dry-run-migration.js`; applied only after the user approves the list.
- [x] **R2 — nobody pays themselves, in the app**: `/with/person/{you}?as=…` → your business's money; your own team card opens your money; To do / pay ledgers leave you out.
- [x] **R3 — the artist takes the class**: the class form has no "Who takes it" on an artist page; the server refuses another teacher there.
- [x] **R4 — the price is agreed with the room**: rent per session on each room (Rooms); the room list in the class form shows it; the studio's Accept asks the price (prefilled from the room).
- [x] **R5 — one place for rent**: the Pay sheet's rent lines are the held sessions at the agreed price (fixed), lump sum kept; the studio's "Renting your rooms" lists every artist page that rents, team members too, and the person page no longer carries rent; Team › Studios says "Rents rooms" on the one card.
