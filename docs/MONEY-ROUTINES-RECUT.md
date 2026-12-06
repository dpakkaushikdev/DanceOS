# Money + routines re-cut — simpler pages, less text, crew routines

Asked 6 Dec 2026: "routines for crews and visible on their profiles. can we make the money tab and pages simpler and more refined in terms of looks", then "make all pages better and reduce text also fix routine cards and design layouts make them better and start the entire thing now. ask me questions if you get stuck somewhere with suggestions." — accepting every recommendation offered:
- crew routines are the LEADER's to add; live ones are public;
- a person's profile shows their LIVE routines (not only those on a published class);
- a routine on a practice: later, its own step.

**Theme = the Team desk's** (HueHead + ToolCard/ToolFacts + toolBtn + `SegmentedPanels sections`). One card style, one button style, figures as tiles, status as a word (no coloured left stripes), nothing under 10.5px, explanatory sentences cut to one line or removed. Rule 14 for every moved address. Each part: typecheck · lint · build · its own check · commit · push · tick here.

## Money (no migration)
- [x] **M1 — one Money page** (6 Dec 2026): `MoneyShell` (in `MoneyTabs.tsx`) — one "Money" HueHead in the Earnings green, the four tabs INSIDE the top section, the business's name as its sub-line; each tab's screen draws only its body (`BizPage bare`; `EarningsScreen` lost its own frame and hero — its period, chart and figures are one middle band). `?show=refunds` → the Activity tab (the refunds screen until M2), `?show=methods|payments|verification` → Settings. Screenshots at 390px checked.
- [x] **M2–M5 done (6 Dec 2026)**: To do decides refunds in place (`RefundRow`: Decline · Approve, Paid in person · Send via Cashfree — `toolBtn`, a state chip, no stripe), the waiting lines are rows of one card with a dot; Activity is one row of six filters (`?show=refunds` opens it on Refunds; the Refunds tab's screen and its two loaders are deleted); Earnings: open disputes are To do's alone, nothing under 10.5px, a "›" door instead of a Details pill, "Recent payments only", month statements behind one "Monthly statements & CSV" fold; Settings: UPI · Accepted from students · Refund window, the "how students paid" list gone; `LedgerRow`: no stripe, the sign on the amount (+ in, − out), the state one word under it. e2e: the Money heading, the tabs, the statements fold.
- [ ] ~~**M2 — To do + Activity**~~ (folded into the line above): To do is the one place for waiting things (refunds to decide in a sheet: Approve · Decline · Send; people to pay; rent; set-rent; disputes). Activity: one filter row (All · In · Out · Refunds · Rent · Team) over the plain list; receipts hold actions. The Refunds tab's screen retires.
- [ ] **M3 — Earnings**: one time control; In · Out · Take-home as `ToolFacts`; sections fold one level; reports kept; month statements + CSV behind one Export.
- [ ] **M4 — Settings**: get paid by UPI, methods students may use, refund window — one card each; the "how students paid" list goes (Earnings shows it).
- [ ] **M5 — the shared rows**: `LedgerRow` (status word, no stripe, ≥10.5px), `RefundRow`, `ReceiptSheet` in the theme.

## Routines
- [x] **R1–R3 LIVE (6 Dec 2026, the user's "push to live")** — migration applied with `db-push.ps1` (dry run 16/16 before); on the live API a stranger reads 13 routines and no draft; `rls-proof-crews` PASS. Built: `20261206110000_crew_routines_and_live_routines_on_profiles.sql` (checks: `scripts/dry-run-checks/20261206110000.js`); app: `findCrewRoutines`, `findCrewRoutineForLeader`, `saveRoutine({crewId})`, the crew desk `/crews/{id}/manage/routines` + its tile, `RoutineForm crew`, `RoutinesDesk crew` mode, the crew profile's Routines reel (`ProfileRoutines`, leader sees drafts), the routine page opens for a crew routine's leader, routine cards (no "you" head on your own, state chip by the style, ≥10.5px; reel tiles 148px, style pill filled). ⚠ This code reads `routines.crew_id` — it ships AFTER the migration.
- [ ] **R1 — the database** (one migration, shown to the user before applying): `routines.crew_id`; anyone reads a LIVE routine of a live crew, and a LIVE routine of a person on their profile; the leader saves/deletes a crew routine; likes and like-counts read the same rule.
- [ ] **R2 — routine cards and the desks**: one routine card (the reel and the desk), the crew desk's Routines tile + page (leader), `RoutineForm` in crew mode.
- [ ] **R3 — the profiles**: crew profile Routines section; person profile shows live routines; the routine page opens for anybody who may read it.

## Follow-up fixes (6 Dec 2026, the user: "fix delete buttons everywhere, routine song and video buttons, better team studios section in artist/user, rent tab in teams member detail, guide can be made better")
- [x] **Delete at the bottom** (the user chose "move to the bottom"): `DeleteIcon` is `toolBtn("danger")` — the shape of every other row button; the routine page, the membership page and the class page lost their head/poster Delete for a last row; a class's routine Remove asks first (`DeleteIconButton`) and is that card's last row; a practice's call-off box lost its sentence. Inline removes inside editors (a style chip, a link, a photo) stay small.
- [x] **Song / Video**: `toolBtn("tinted")` instead of two filled pink buttons; the in-app Video no longer loses its size to a `font: inherit`.
- [x] **Studios tab**: "Where you teach as a guest" — every business you teach a published class at without a seat (`findPersonTeachesAt` → `guestStudios`), each opening "You & {studio}"; counted on the pill.
- [x] **Rent tab** (`RentLedger`): Received · Due · Sessions paid; one box per class with its price as a chip; one-line empty states.
- [x] **Guide**: no more "Start here · Start here:", the right words for an artist's Team, Money not Earnings, doors as a 2-column grid, "Show me around · n steps"; new entries for `/money`, `/with/…`, `/routines/{id}` and the crew desks.

## Everything else
- ~~**P — less text, better layouts on the main pages**~~ — **DROPPED by the user (6 Dec 2026)** after seeing the list of 20 cuts (class-card labels, Discover tagline, membership sub-words, Team count tiles, role kind words, own-page Enquiry, routine-tile badges…). Nothing was cut. Do not restart it unless asked.
