# Money + routines re-cut — simpler pages, less text, crew routines

Asked 6 Dec 2026: "routines for crews and visible on their profiles. can we make the money tab and pages simpler and more refined in terms of looks", then "make all pages better and reduce text also fix routine cards and design layouts make them better and start the entire thing now. ask me questions if you get stuck somewhere with suggestions." — accepting every recommendation offered:
- crew routines are the LEADER's to add; live ones are public;
- a person's profile shows their LIVE routines (not only those on a published class);
- a routine on a practice: later, its own step.

**Theme = the Team desk's** (HueHead + ToolCard/ToolFacts + toolBtn + `SegmentedPanels sections`). One card style, one button style, figures as tiles, status as a word (no coloured left stripes), nothing under 10.5px, explanatory sentences cut to one line or removed. Rule 14 for every moved address. Each part: typecheck · lint · build · its own check · commit · push · tick here.

## Money (no migration)
- [x] **M1 — one Money page** (6 Dec 2026): `MoneyShell` (in `MoneyTabs.tsx`) — one "Money" HueHead in the Earnings green, the four tabs INSIDE the top section, the business's name as its sub-line; each tab's screen draws only its body (`BizPage bare`; `EarningsScreen` lost its own frame and hero — its period, chart and figures are one middle band). `?show=refunds` → the Activity tab (the refunds screen until M2), `?show=methods|payments|verification` → Settings. Screenshots at 390px checked.
- [ ] **M2 — To do + Activity**: To do is the one place for waiting things (refunds to decide in a sheet: Approve · Decline · Send; people to pay; rent; set-rent; disputes). Activity: one filter row (All · In · Out · Refunds · Rent · Team) over the plain list; receipts hold actions. The Refunds tab's screen retires.
- [ ] **M3 — Earnings**: one time control; In · Out · Take-home as `ToolFacts`; sections fold one level; reports kept; month statements + CSV behind one Export.
- [ ] **M4 — Settings**: get paid by UPI, methods students may use, refund window — one card each; the "how students paid" list goes (Earnings shows it).
- [ ] **M5 — the shared rows**: `LedgerRow` (status word, no stripe, ≥10.5px), `RefundRow`, `ReceiptSheet` in the theme.

## Routines
- [ ] **R1 — the database** (one migration, shown to the user before applying): `routines.crew_id`; anyone reads a LIVE routine of a live crew, and a LIVE routine of a person on their profile; the leader saves/deletes a crew routine; likes and like-counts read the same rule.
- [ ] **R2 — routine cards and the desks**: one routine card (the reel and the desk), the crew desk's Routines tile + page (leader), `RoutineForm` in crew mode.
- [ ] **R3 — the profiles**: crew profile Routines section; person profile shows live routines; the routine page opens for anybody who may read it.

## Everything else
- [ ] **P — less text, better layouts on the main pages**: a pass over Home, Classes, Team, profiles and Settings once M and R land — what to cut is listed here before it is cut.
