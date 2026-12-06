# CLAUDE.md — DanceOS

## PROJECT ACCOUNTS (since 17 Oct 2026) — the only current ones

| | Current | Old (history only — never use) |
|---|---|---|
| GitHub | https://github.com/dpakkaushikdev/DanceOS (`origin`) | `dpakkaushik/dancestudio` |
| Supabase | https://supabase.com/dashboard/project/gfpxbmanxkmhmrzfbqqw (`gfpxbmanxkmhmrzfbqqw`, pooler `aws-0-ap-south-1.pooler.supabase.com`, user `postgres.gfpxbmanxkmhmrzfbqqw`) | `wonhocebhckjokfssvja` |
| Vercel | https://vercel.com/dpakkaushikdev/danceos | project `dancestudio` |
| Live site | https://danceos-sigma.vercel.app | `dancestudio-orcin.vercel.app` |

Keys for all of these are in `.env.local` (gitignored). Any older record below that names the old account, project ref or host is history: it was true on its date, against the old account.

**Checked 27 Oct 2026 (this machine):** git remotes now match the table — `origin` = `dpakkaushikdev/DanceOS` (and `main` tracks `origin/main`), the old repo is `old-origin` and is never pushed to; `credential.https://github.com.username` is set locally to `dpakkaushikdev`. `.env.local` names `gfpxbmanxkmhmrzfbqqw`. The old host `dancestudio-orcin.vercel.app` was removed from `.env.local.example` and from `scripts/qr-proof.js`, `stranger-smoke.ps1`, `webpush-proof.mjs`, `vercel-set-google-keys.js`; `android/` already named the new host. No file outside this log mentions the old account any more. ⚠ Still open with the user: re-register the Cashfree webhook on `https://danceos-sigma.vercel.app/api/webhooks/cashfree` (it was registered on the old host). The TWA APK was rebuilt on the keystore PC later the same day — 1.2.0, versionCode 3, same key, see the top block — but has not been installed on a phone yet.

## NOW — replaced on every push (Rule 13)

**6 Dec 2026.** This file was split so it fits a chat: everything that used to sit here (every LAST SESSION block, the progress tracker, the deviation tables R*/C*/A*, the parity backlog, the audit, the old NEXT TO DO rows #0*, the step records, the session log) is now **`docs/history/CLAUDE-HISTORY.md`**, verbatim. **Grep it, never read it whole.** Before "restoring parity" on anything, grep it for a deviation row first — many prototype departures are the user's own decisions.

**Where things stand**
* Live: https://danceos-sigma.vercel.app, `main` on `origin` (`dpakkaushikdev/DanceOS`). Nothing is pending in the database.
* **The money re-cut is the current work.** Its whole plan and status is **`docs/MONEY-RECUT.md`** — **all nine parts are live — the re-cut is complete** (6 Dec 2026). Every money screen reads the one list; "You & {name}" (`/with/…`) is the page per counterparty; Settings has one Money tile (`/money`, `/business/{id}/money`). The e2e suite is green except the phone-number webhook spec below.
* **The team re-cut is complete** (6 Dec 2026): one relationship page (`/with/…`, `PartyPage`), Money one column (`MoneyPanel`), one card (`TeamCard`). Record: **`docs/TEAM-RECUT.md`**. Whole e2e suite 62/64 — the 2 failures are the phone-number webhook specs below.
* **The rent re-cut is live** (6 Dec 2026, `docs/RENT-RECUT.md`, migration `20261206090000`): a room has a rent per session, a studio's Accept agrees the price, rent is paid for held sessions at that price (lump sum kept), nobody pays themselves, an artist page's class is taught by its artist. Follow-up the same day (commit c802c7de): one rent view for both sides (`RentLedger`), a renter is a GUEST artist (no "Renting your rooms" list; their person page has a Rent column), the studio's To do says "Set the rent for {page}". Own rooms are free since migration `20261206120000` (an artist page in its owner's own studio pays no rent; a room priced later prices its unpriced classes) — RENT-RECUT.md › Own rooms. Whole e2e 62/64 after it (the 2 phone-number specs); shoots money-detail 24/24, founder 20/20. 
* **"Simpler person page" is live** (commit e5c8bb40, `docs/TEAM-RECUT.md` › After the re-cut): Money rows are plain (actions + what it covered live in the receipt), one kind of dispute (the whole payment's), Reorder is a mode, Money · Work (+ Rent), `StaffDesk.tsx` split (TeamAddSheet, InviteShareSheet), role word "Team member". The invite notifications say "Team member" too since migration `20261206100000` (applied with the user's "push to live"; proofs staff + notifications PASS; the commit's message says "NOT PUSHED" because it was written before approval).
* **Money + routines re-cut** (`docs/MONEY-ROUTINES-RECUT.md`): Money M1–M5 live (one Money page, To do · Activity · Earnings · Settings; refunds decided on To do; rows without stripes). Routines R1–R3 live (migration `20261206110000`): crews own routines (leader adds; Routines tile + `/crews/{id}/manage/routines`), live crew routines on the crew profile, an artist's live routines on their profile, calmer routine cards. Part P (less text on Home, Classes, Team, profiles, Settings) was DROPPED by the user after seeing its list — nothing cut; the re-cut is complete. Follow-up fixes (same doc, "Follow-up fixes"): every Delete is a bottom-row `toolBtn("danger")`, tinted Song/Video, guest studios on the Studios tab, a cleaner Rent tab, a better guide.

**How to work (so chats do not break)**
* **One part per chat.** Read only `docs/MONEY-RECUT.md` and the files that part names. Edit → `npm run typecheck` → `npm run lint` → `npm run build` (stop the :3100 server first) → commit → push → tick the part in `docs/MONEY-RECUT.md` in the same push.
* Do not read big files whole; use Grep and ranged Read. The full e2e suite runs at part 9 only.
* Push: `$t=(Select-String -Path .env.local -Pattern '^NEW_GITHUB_TOKEN=').Line.Split('=',2)[1].Trim('"'); git push -q "https://x-access-token:$t@github.com/dpakkaushikdev/DanceOS.git" main:main` — never write the token to config, never push to `old-origin`. Commit with `-c user.name=dpakkaushikdev -c user.email=310953992+dpakkaushikdev@users.noreply.github.com`.
* After a push: Vercel `/v4/aliases/danceos-sigma.vercel.app` → deployment READY on the sha, then `scripts/stranger-smoke.ps1 -Site https://danceos-sigma.vercel.app`.

**Waiting on the user (ops only they can do)**
* Re-register the Cashfree webhook on `https://danceos-sigma.vercel.app/api/webhooks/cashfree`.
* **Supabase test phone numbers** (6 Dec 2026: `e2e/paid-webhook.spec.ts` and the phone-number proofs fail at `/auth/v1/verify` with 403 — almost certainly lost in the 17 Oct project move): dashboard → Authentication → Sign In / Providers → Phone: on, test numbers `919999999999=123456`, `918888888888=123456`. `SUPABASE_ACCESS_TOKEN` in `.env.local` is EMPTY, so this cannot be read or set from here.
* ~~cleanup-proof-leftovers / ensure-test-phone-profiles~~ — done 6 Dec 2026: the sweep found 0 leftovers (35 profiles, 16 businesses, 7 crews kept); both proof phone profiles set.
* Install the 1.3.5 APK on a phone.
* Cashfree KYC + Easy Split, a billed Maps key, a verified Resend domain, the Supabase email templates (`token_hash`), counsel on `/legal/*`.


## What this repo is

DanceOS: an app for dance studios and dancers — class management, bookings, crews,
events, discovery. Two things live here:

1. **`prototype/`** — a complete, tested frontend prototype (the product specification)
2. **Repo root** — the real app being built from it: Next.js + Supabase, multi-tenant

## The prototype (`prototype/` — reference only, do not edit)

- `DanceOSApp.jsx` (19,399 lines) — the entire app as one React file. 127 screens,
  all flows working. **This is the product spec**: when building a real feature,
  open the matching prototype screen and match its behavior.
- `DanceOS.html` — self-contained build of the JSX. Double-click to preview locally.
  (The `build.sh` that compiles JSX → HTML is NOT in this repo; don't edit the HTML.)
- `D4-START-HERE.md` / `REVIEW-D3.md` — the prototype's status and review docs
  (16 Aug 2026): 13 Playwright suites green, 22/22 poison boots, all product
  decisions documented there.
- The prototype has **no backend**: all data lives in browser localStorage via
  `dosStorage` (`__DOSACCOUNT`, `__DOSACTIVESTUDIO`, `__DOSEVENTS`, `__DOSBOOKED`,
  `__DOSLINKS`, …). These storage shapes are the source material for the real
  database schema. UI-only keys (`__DOSTHEME`, `__DOSNAV`, `__DOSTAB`) stay client-side.

## Tech stack

- Next.js (App Router) + TypeScript + Tailwind v4 (+ shadcn/ui when UI work starts)
- Supabase: Postgres, Auth, Storage; RLS mandatory
- Zod for validation, pnpm for packages
- Razorpay for payments (Phase 2, webhook-driven)

## Rules

1. **Never edit anything in `prototype/`** — it is the reference.
2. **Keep the prototype's UI — do not redesign it.** Every screen's JSX (markup,
   styles, interactions) is lifted directly from `prototype/DanceOSApp.jsx` into the
   real app. Only the data wiring changes: `dosStorage` reads/writes are replaced
   with server actions. The built screen must look identical to the prototype screen.
   **Two standing exceptions: auth, and the account model.** Auth the user overruled on 7 Sep 2026:
   the prototype has no password field anywhere, so its auth screens cannot be
   lifted part for part. Those departures are enumerated in "Deliberate
   deviations from the prototype — auth" — eight rows, each with its reason. The
  account model the user overruled on 8 Sep 2026 (user | org, Pro as the plan,
  admins who verify) — "Deliberate deviations from the prototype — accounts".
   **Do not "restore parity" on any of them**; they are decisions, not drift. Any
   NEW deviation still needs the user's say-so and a row in that table.
3. **Every table ships with**: UUID PK, `tenant_id` (if tenant-scoped), audit columns
   (`created_at`, `updated_at`, `created_by`, `updated_by`), soft delete (`deleted_at`),
   and its RLS policy — all in the same migration.
4. **Never modify an applied migration** — write a new one.
5. **No direct Supabase calls from components** — repository layer only
   (`/repositories`), orchestrated by server actions (`/features/*/server-actions`).
6. **Validate every input server-side with Zod.** Never trust the client.
7. **Secrets only in `.env.local`** (gitignored). `.env.local.example` documents the keys.
8. **Pagination on every list endpoint** (cursor-based for feeds).
9. Anything touching money, auth, or RLS gets flagged explicitly in the summary of changes.
10. **When the user asks to end a session**, append an entry to the Session log
    (below) with exactly four things — this session / done so far / remaining /
    next session — then commit and push it. Newest entry on top.
11. **After every push, update the Progress tracker** (top of the Build plan) in
    the same push or the immediately following one: steps complete / 28, what
    just landed, and what's next. The tracker and the step table must always
    match reality — a stale tracker is a bug.
12. **Nothing is deferred without a row.** Every time a slice ships something
    simplified, absent, or "for later" — a prototype control not lifted, a
    figure that needs a field, a feature waiting on an account — it goes into
    the **UI parity backlog** table in the SAME push, with three things: what
    the gap is, the prototype line it comes from, and what closes it. The step
    record's "Deliberately not lifted" list and the backlog table must agree;
    a deferral that lives only in prose is a deferral that gets skipped. When a
    later slice closes a gap, edit or remove its row in that push too — a
    backlog row for something already built is the same bug pointing the other
    way. Audit the two against each other whenever a step lands (the last audit
    is dated at the head of the table).
13. **The top of this file is the handoff.** `LAST SESSION` and `NEXT TO DO`
    sit above everything else and are REPLACED — not appended to — in the same
    push as the work they describe, so somebody opening this file on another
    machine starts from what is true now. A stale top block is a bug, exactly
    as a stale tracker is (Rule 11).
14. **A route is a promise; deleting or moving one needs a redirect in the SAME
    push.** The installed TWA reopens on the last URL it showed, bookmarks and
    the back button keep old paths alive, and a removed page becomes a bare 404
    with no address bar to explain it — indistinguishable from a broken APK.
    Add a `redirects()` entry in `next.config.ts` for every removed or moved
    route. Use `permanent: false` (307) unless the path is gone for good: a 308
    is browser-cached indefinitely and revives as the same stale-URL bug if the
    route ever returns. (7 Sep 2026: `/login/phone`, `/login/verify`.)
15. **Verify emailed auth links with the link Supabase actually sends.**
    `/auth/confirm` must accept whatever the DASHBOARD email template produces —
    a setting outside this repo — not what the code wishes it produced. A link
    built by hand from the admin API (`generate_link` → `hashed_token`) proves
    the route, not the product: `auth-proof-email.ps1` did exactly that while
    every real link was dead for two weeks. After any change to `/auth/confirm`,
    the email templates, or the redirect URLs: request a real email, open the
    real link, land signed in. Test accounts still come from the admin API with
    `email_confirm: true` — the public signup endpoint spends the shared email
    quota.
16. **A rename can reach a VALUE, and a rename of the database is a rename of
    the app's strings.** (16 Sep 2026.) Postgres renames follow the OID —
    policies, FKs, indexes, defaults, comments all keep working — but FUNCTION
    TEXT does not (a plpgsql body is a string), and neither do the LITERALS
    inside parsed expressions: a CHECK that lists `'tenant'` still lists it after
    every function was rewritten to write `'business'`. Before any mechanical
    rewrite of function text, read the word on BOTH sides — `pg_get_constraintdef`,
    `pg_policies.qual`, `pg_get_indexdef`, and a `group by` on every column that
    could hold it as a value — and write the follow-up in the same push. On the
    app side, TypeScript checks none of `.from("…")`, `.rpc("…")`, embed strings,
    `p_*` argument keys or `row.column` reads: the ONLY nets are the proofs and
    the e2e, and a rename is not done until both have run against the renamed
    database. Storage FOLDER prefixes (`tenants/`, `proof/`, `avatars/`,
    `gallery/`, `crews/`) are addresses of objects that exist and are never
    renamed — **on the APP side either** (19 Sep 2026): the 16 Sep sweep turned
    `tenants` into `businesses` in `lib/media/photo.ts`'s FOLDER map, and every
    studio disc upload was refused by the storage policy for two and a half
    days while every typed check stayed green. A rename sweep skips any literal
    that names a folder, and `shoot-hero.js` — the one thing that uploads to
    every folder from a real browser — runs after it.
17. **Never build a file's CONTENT inside a PowerShell string.** (23 Sep 2026,
    after four bites.) Two separate failures, and they compound: **a BOM-less
    file is decoded as ANSI** by PowerShell 5.1, so a round trip through
    `Get-Content`/`Set-Content` mojibakes every em dash and ⚠ (11 Sep, 18 Sep,
    19 Sep, 21 Sep); and **a backtick inside a double-quoted PowerShell string is
    the ESCAPE character**, so `` `r `` becomes a carriage return, `` `n `` a
    line feed, and `` `a `` eats the `a` — which is how three markdown table rows
    became eight physical lines with their columns gone (23 Sep). Use the **Edit
    tool**, which preserves the bytes it does not touch. Where an edit is
    genuinely mechanical — a sweep over many files, or cutting a line range —
    write it in **Node**, reading and writing UTF-8 explicitly, and make it
    ASSERT its own anchors, its span and the resulting length before it writes;
    a mechanical patch that does not assert its own anchor fails SILENTLY
    (19 Sep: a `String.replace` that matched nothing was reported as applied).
    The cheap tells, worth checking after any bulk edit: `git diff --stat` for a
    line count that cannot be right, a grep for `â€`, and — for a markdown
    table — **the number of `|` per row**.
    ⚠⚠ **AND IT BITES WHEN YOU READ, TOO** (29 Sep 2026). The same ANSI decode
    happens on the way IN: `Get-Content` on a BOM-less UTF-8 source file PRINTS
    `â€"` for an em dash, `âš ` for ⚠ and `ðŸ”—` for an emoji, so **a perfectly
    clean file displays as mojibake** — and a user-facing string read that way
    looks like damage already committed and deployed. `ClassShare.tsx` read
    exactly like that and was intact, confirmed with the Read tool. **Read a
    source file with the Read tool, never `Get-Content`**; and before
    "repairing" any mojibake, confirm it with something that does UTF-8 —
    writing the "fix" is what would actually break it.
18. **A MIGRATION NEVER WRITES `begin;`/`commit;`, AND A DRY RUN ASSERTS ITS OWN
    TRANSACTION IS STILL OPEN.** (29 Sep 2026, learnt the expensive way.)
    `supabase db push` wraps each file in a transaction already, so a file's own
    `begin`/`commit` buys nothing — and **Postgres does not nest transactions**,
    so inside a dry run's `BEGIN … ROLLBACK` the file's `begin` is a warning and
    **its `commit` ends the OUTER transaction**. Everything the runner did up to
    that line becomes permanent, the final `rollback` has nothing to undo, and
    the run prints "ROLLED BACK, nothing persisted" — a lie no harness could
    detect. It put a migration the user had not approved onto production and
    left a real account soft-deleted; both were found only because a later
    measurement disagreed with the catalog's own function body, and repaired
    within the hour. Use **`scripts/dry-run-migration.js`**, which probes with a
    SAVEPOINT (outside a transaction block that raises `25P01`) and refuses to
    report success if the file committed. ⚠ And plant nothing destructive before
    the apply, whatever the runner says.
    ⚠⚠ **AND THE CHECK ITSELF CAN LIE, WHICH IS THE PART THAT NEARLY GOT AWAY.**
    `Set-Content -Encoding UTF8` WRITES A BOM, and PowerShell's `>` redirect adds
    one too — so `git show HEAD:file > tmp` and then comparing leading bytes
    reported "HEAD has a BOM" when HEAD had none, and the BOM this session had
    just added to `CLAUDE.md` read as pre-existing. **Compare bytes through git
    itself** (`git cat-file -p HEAD:file` read as a Buffer in Node), never
    through a shell redirect, and read `git diff -U0` for what a file actually
    LOST — a diff that claims line 1 changed when you never touched line 1 is
    the tell.

## Structure

```
app/            → Next.js routes (thin — no business logic)
features/       → feature slices: components, server-actions, types
repositories/   → all database access, one module per domain
services/       → business logic orchestration
lib/            → shared helpers (auth, formatting)
components/ui/  → shared primitives
types/          → shared types
supabase/
  migrations/   → SQL migrations (never edit applied ones)
prototype/      → the reference prototype (read-only)
```

## Commands

```
npm run dev         → run locally (http://localhost:3000)  [this machine has no pnpm on PATH]
corepack pnpm@10 install --config.confirmModulesPurge=false
                    → sync deps after a pull that touches package.json. Stop the dev
                      server first. NOT npm install: node_modules is a pnpm store and
                      npm's arborist crashes on it (8 Sep 2026). Then rm -rf .next.
npm run build       → production build (never beside a running dev server)
npm run lint        → eslint
npm run typecheck   → tsc --noEmit
npx playwright test → both e2e specs, against a FRESH npm run dev
npm run audit:client-refs → fails when a server file imports a VALUE (not a component/type)
                      from a "use client" module — a live 500 that typecheck/lint/build pass. In CI.
npm run crawl -- [email|stranger] [maxPages]
                    → signs in (admin magic link) and walks every same-origin link, reporting
                      page errors, console errors, 5xx, error boundaries, sideways scroll, no <h1>.
                      Live site by default; $env:SITE="http://localhost:3100" for a local build.
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/run-proofs.ps1 [name fragments…]
                    → every rls-proof-*.ps1 (33 since 22 Sep 2026) one after another, PASS/FAIL per
                      script. Sequential on purpose: the phone-number proofs share an OTP rate limit.
                      ⚠ `rls-proof-layout` shells out to `scripts/tool-order-proof.mjs` for its first
                      group, because half of what it proves is a PURE RULE in TypeScript that no SQL
                      can see. Node 24 imports the .ts directly — a proof running a COPY of the rules
                      proves nothing about the rules (28 Aug). No `2>&1` on that call: PowerShell 5.1
                      turns a native exe's stderr into a TERMINATING error under -ErrorAction Stop.
                      PowerShell 5.1 traps met writing proofs: $pid is a READ-ONLY automatic variable
                      (never a parameter name); Invoke-RestMethod reads an empty JSON [] as ONE item —
                      count rows off Invoke-WebRequest's raw Content (Get-Rows / Rpc-Rows).
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/db-push.ps1 [-DryRun]
                    → apply pending migrations (calls the CLI's platform .exe directly since
                      16 Sep 2026 — the npx shim's spawnSync fails with UNKNOWN on this machine)

# On a machine where port 3000 is ANOTHER project (both known machines):
npx next start -p 3100                                          # build first
PLAYWRIGHT_BASE_URL=http://localhost:3100 npx playwright test    # note: localhost, NOT 127.0.0.1
$env:DANCEOS_BASE_URL="http://localhost:3100"; powershell -File scripts/auth-proof-email.ps1

# USE localhost, NOT 127.0.0.1 (learned 7 Sep 2026, cost two full e2e runs).
# They are DIFFERENT COOKIE DOMAINS. `next start` resolves its own redirects to
# localhost, so a suite pointed at 127.0.0.1:3100 lands the magic link, gets
# Set-Cookie for 127.0.0.1, is redirected to localhost:3100/onboarding, sends no
# cookie, and proxy.ts bounces it to /login. It reads exactly like broken auth:
# "Expected /onboarding, received /login". The cookie was always fine.
#
# SECOND reason (7 Sep 2026, third session), and it bites `next dev` too: Next 16
# blocks its own chunks and HMR for a 127.0.0.1 origin (allowedDevOrigins), so
# nothing hydrates — every submit button stays disabled, every hydration test
# burns its full timeout, and SSR-only tests pass and hide it. localhost. Always.

node scripts/demo-data.js seed     → build the demo world in the live project
node scripts/demo-data.js status   → what demo data exists right now
node scripts/demo-data.js wipe     → remove ALL of it, in one step

NODE_PATH=$(pwd)/node_modules node scripts/shots/shoot-proto.js  → screenshot every prototype screen (scripts/shots/shots/proto-*.png)
NODE_PATH=$(pwd)/node_modules node scripts/shots/shoot-app.js    → screenshot the app's routes with a throwaway account (needs npm run dev)
```

### Demo data — one command in, one command out (28 Aug 2026)

`scripts/demo-data.js` fills the **hosted** project with a world to click
around in: eight people, two studios and an artist business, rooms, a trainer
who accepted a real invite, eight classes (free, paid, a full one with a real
waitlist, a draft, and one three days past with a register that was run), a
captured ₹300 payment and a refund waiting on the studio's queue, a settled
trainer payout, three leads at three stages, four follows, an enquiry quoted at
₹24,000, a crew with one member confirmed and one still asked, and four events
(a ticketed showcase, a solo/duet/crew battle with entries including a crew
entered by its leader and a duet awaiting its partner, another studio's battle,
and a draft).

Two properties make it safe to leave lying around:

* **It is written through the app's own doors.** Every demo user signs in for
  real and the rows are created by the same RPCs the screens call, so consent,
  capacity and the waitlist are all genuine — the demo world cannot contain a
  state the real one couldn't. The service role is used for exactly three things
  no user may do: creating the accounts, back-dating a session so a past class
  exists, and standing in for the Cashfree webhook (`apply_captured_payment`)
  so the money screens have real rows.
* **The wipe is total and precise.** Every account is
  `demo.<name>@example.com` and every row is owned by one of them, so the wipe
  deletes the demo businesses (cascading rooms, classes, sessions, enrollments,
  claims, invites, leads, orders, payments, refunds, payouts, events and event
  bookings) and then the demo accounts (cascading profiles, and with them crews,
  follows, bookings and enquiries). It never issues a delete that is not keyed
  on a demo id it just looked up, so nothing real can be caught by it.

The cast is the prototype's own (Bounce Dance Academy, EEE Crew, Rhea Kapoor…),
which is what makes demo data recognisable as demo data at a glance. The
password is printed by `seed`; sign-in is by email, so use the ✉️ Email tab.
`supabase/seed.sql` is a different thing and stays as it was: LOCAL ONLY, for
`supabase db reset`.

## Definition of Done (each slice)

- RLS proven with two test tenants (cross-tenant reads fail)
- Zod validation + server-side authorization on every action
- At least one test on the happy path
- Loading and error states in UI
- Demoable in the browser

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
