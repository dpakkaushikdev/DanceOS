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

## Parts
- [ ] **R1 — the database** (one migration, Rule 9: money + RLS): `payouts` refuses a payout to the person recording it (trigger); `class_people` refuses a teacher on an artist page's class who is not its owner (trigger); `rooms.rent_inr`; a class accepted into a room takes the room's rent when none is given (trigger); `rent_lines` refuses a session not yet held, a class with no rent agreed, and a price other than the agreed one (trigger). Dry-run with `scripts/dry-run-migration.js`; applied only after the user approves the list.
- [ ] **R2 — nobody pays themselves, in the app**: `/with/person/{you}?as=…` → your business's money; your own team card opens your money; To do / pay ledgers leave you out.
- [ ] **R3 — the artist takes the class**: the class form has no "Who takes it" on an artist page; the server refuses another teacher there.
- [ ] **R4 — the price is agreed with the room**: rent per session on each room (Rooms); the room list in the class form shows it; the studio's Accept asks the price (prefilled from the room).
- [ ] **R5 — one place for rent**: the Pay sheet's rent lines are the held sessions at the agreed price (fixed), lump sum kept; the studio's "Renting your rooms" lists every artist page that rents, team members too, and the person page no longer carries rent; Team › Studios says "Rents rooms" on the one card.
