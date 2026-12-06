"use client";

import Link from "next/link";
import { FigureHead } from "@/components/ui/FigureHead";
import { ToolActions, ToolBody, ToolCard, ToolChip, ToolFacts, ToolHead, toolBtn } from "@/components/ui/ToolCard";
import { DOS_TOOLS } from "@/features/businesses/components/biz-kit";
import { reorderMembersAction, revokeInviteAction } from "@/features/staff/server-actions/staff";
import { INK, MUTED, SUB } from "@/lib/design/tokens";
import type { TeamMember } from "@/repositories/businesses";
import { KIND_WORD, kindOf } from "@/types/profile";
import { MEMBER_LABEL, MEMBER_LABEL_ORDER, MEMBER_ROLE_WORD, type BusinessInvite } from "@/types/staff";

const TEAM_TINT = DOS_TOOLS.team.c;
const EL = "var(--el)";

/** THE TEAM DESK'S ROSTER — one group per label (the prototype's S_team,
 *  18679-18698), each person's card (a door to their "You & {name}", Pay with
 *  the sheet already up, no rupees — C177) and the asks still waiting in the group
 *  they were asked into. Moved out of `StaffDesk.tsx` unchanged in the money
 *  re-cut part 9 (6 Dec 2026), so the desk file is the desk and this is the list. */
export function TeamRoster({
  team,
  invites,
  meUserId,
  isOwner,
  businessId,
  busy,
  run,
  classCounts,
  rentsHere,
  toSettleOf,
  onShareInvite: setShareInvite,
}: {
  team: TeamMember[];
  invites: Array<BusinessInvite & { photoPath?: string | null }>;
  meUserId: string | null;
  isOwner: boolean;
  businessId: string;
  busy: boolean;
  run: (op: () => Promise<{ error: string | null }>, doneMsg: string | null) => Promise<unknown>;
  classCounts: Record<string, number> | null;
  rentsHere: Set<string>;
  toSettleOf: Record<string, number>;
  onShareInvite: (inv: BusinessInvite) => void;
}) {
  return (
    <>
      {/* ── THE ROSTER, GROUPED BY LABEL (20 Sep 2026) ──────────────────────
          The user held up the prototype's own Team screen: *"fix team view like
          this"*. S_team (18679-18698) does not draw a list of people — it draws
          a group per LABEL, each headed by the label's colour as a dot, its
          short plural, the count, and a badge saying what that seat may do. This
          desk was a flat stack of cards, so a studio with a dozen people had no
          shape at all and you read twelve names to find the one assistant.

          Three things the heading carries, all the prototype's (18680-18688):
          the DOT in the label's own ink, "· N", and CAN TAKE A CLASS / CAN
          ASSIST — which is not decoration, it is the rule `can_run_register_for_class`
          keeps, said where somebody is choosing a label.

          ⚠ THE PEOPLE WHO HAVE NOT ANSWERED SIT IN THEIR OWN GROUP, not in a
          block underneath it (18578's "⏳ Invited" treatment, on the row rather
          than beside it). Somebody asked to be a class assistant IS what the
          Class assistants group is about; parking them below the whole roster
          made the group's count and the group's rows disagree. The count says
          so: it is members + waiting, because that is what you asked for.

          ⚠ AND NO DRAG HANDLE, though the prototype's row has one (18692-18696)
          and the screenshot shows it. Its gesture is a 220 ms hold, a pointer
          capture and a per-row measurement that commits to localStorage; ours
          would have to commit a SERVER action, so it is its own slice and it is
          on the backlog. ▲▼ are drawn instead — they are in the same screenshot,
          they already work, and six grey dots that do nothing would be the same
          lie as a tile that opens nothing. */}
      {MEMBER_LABEL_ORDER.map((role) => {
        const L = MEMBER_LABEL[role];
        const members = team.filter((m) => m.role === role);
        /* an owner is never INVITED (the seat is not grantable through an
           invite — `rolesFor` leaves it out), so that group never has a waiting
           row; the others may */
        const waiting = invites.filter((inv) => inv.memberRole === role);
        if (!members.length && !waiting.length) return null;
        return (
          <div key={role} style={{ marginBottom: 14 }}>
            {/* the heading (18680-18688), with the rule between it and its count
                since 22 Sep 2026 — it was "· N", which reads as punctuation
                between two words rather than as a heading and its figure.
                ⚠ `align="center"`, because the title here begins with a DOT and
                a baseline would drop the rule onto the text's own baseline. The
                capability badge rides AFTER the figure, where it always did. */}
            <FigureHead
              align="center"
              margin="2px 0 7px"
              title={
                <>
                  {/* ⚠ a FRAGMENT, so the dot and the label are two flex children
                      of the head itself and the row's own gap spaces them — a
                      margin here would be added to that gap */}
                  <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 4, background: L.colour, flexShrink: 0 }} />
                  <span style={{ fontSize: 10.5, fontWeight: 900, letterSpacing: 1, textTransform: "uppercase", color: INK }}>{L.short}</span>
                </>
              }
              figure={<span style={{ fontSize: 10.5, fontWeight: 800, color: MUTED, fontVariantNumeric: "tabular-nums" }}>{members.length + waiting.length}</span>}
              /* ⚠ no "CAN TAKE A CLASS / CAN ASSIST" badge (4 Dec 2026) — the group's
                 own word already says what the seat does */
            />

            {members.map((m, i) => {
              const mine = m.userId === meUserId;
              /* ⚠⚠ AN OWNER'S CARD OPENS TOO (29 Sep 2026, the user: *"owners can
                 also be paid from the studio"*). `record_team_payment` asks only
                 that they "are, or have been, on this team" — so the sheet opens on
                 every row for an owner of the desk, and each control inside decides
                 for itself (the powers block is still not drawn for an owner, and
                 Remove is still not offered for one). */
              const manageable = isOwner;
              /* ⚠ NO POWERS ON THE CARD (4 Oct 2026, the user: "remove powers from
                 card") — they are the Manage sheet's, on the Member Detail page */
              /* ⚠⚠ A TEAM CARD (3 Oct 2026, the user: *"better and bigger cards …
                 each has a profile linked to it which should be visible with profile
                 pic and name and big … buttons segregated"*). The PERSON leads —
                 their face and name at a profile's size, and a door to their page,
                 which this desk's row could not have while the ROW was the manage
                 control (21 Sep). Their label in its own colour and what they are on
                 DanceOS ride above the name; what they dance and where under it;
                 then the three figures a team row is read by; then the buttons on a
                 bar of their own — Pay, History, Manage — so arranging, paying and
                 opening the sheet are three presses that cannot be confused. */
              /* ⚠ THE CARD WEARS THE TEAM TOOL'S COLOUR (4 Oct 2026, the user: "all
                 team member cards … should have Team member color theme cards and
                 buttons. remove bold line from left of the card. only role mentioned
                 above name and artist/user to retain color from their roles color")
                 — no edge; the wash, the face, the tiles and the buttons are Team's,
                 and only the eyebrow (FACULTY · ARTIST) keeps the role's colour */
              return (
                /* ⚠ THE WHOLE CARD IS THE DOOR TO MEMBER DETAIL (12 Oct 2026, the
                   user: "detail buttons can be removed now as clicking on the tile
                   takes to the detailed page") — one stretched link, its accessible
                   name the old button's, so the button went */
                <ToolCard
                  key={m.userId}
                  /* part 6 (6 Dec 2026): every card opens its "You & {name}" */
                  href={manageable ? `/with/person/${m.userId}?as=${businessId}` : undefined}
                  hrefLabel={manageable ? `You & ${m.name}` : undefined}
                >
                  <ToolHead
                    tint={TEAM_TINT}
                    eyebrowTint={L.colour}
                    name={m.name}
                    photoPath={m.avatarPath}
                    eyebrow={`${MEMBER_ROLE_WORD[m.role]} · ${KIND_WORD[kindOf(m.isArtist)]}`}
                    /* ⚠ NO DANCE STYLES ON A TEAM CARD (4 Oct 2026, the user) — the city alone */
                    sub={m.city || null}
                    right={
                      <>
                      {/* ⚠ "You", capital Y, as a pill on the top right (4 Oct 2026) */}
                      {mine ? <ToolChip word="You" fg={TEAM_TINT} bg={`${TEAM_TINT}1c`} testId="team-you" /> : null}
                      {/* ── THE ORDER, WITHIN THE GROUP (20 Sep 2026) ── they swap with
                         their NEIGHBOUR IN THE SAME GROUP; the stored `sort` is still
                         one global order. Drawn even for a group of one, disabled —
                         a control that comes and goes is harder to find. */}
                      {isOwner ? (
                        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                          {([-1, 1] as const).map((dir) => {
                            const partner = members[i + dir];
                            const off = !partner || busy;
                            return (
                              <button
                                key={dir}
                                type="button"
                                disabled={off}
                                aria-label={dir === -1 ? `Move ${m.name} up` : `Move ${m.name} down`}
                                onClick={() => {
                                  if (!partner) return;
                                  const next = team.map((x) => x.userId);
                                  const a = next.indexOf(m.userId);
                                  const b = next.indexOf(partner.userId);
                                  if (a < 0 || b < 0) return;
                                  [next[a], next[b]] = [next[b], next[a]];
                                  void run(() => reorderMembersAction({ businessId, userIds: next }), null);
                                }}
                                style={{ fontSize: 12, lineHeight: 1.1, padding: "3px 7px", background: off ? "transparent" : "var(--el)", borderRadius: 8, border: "none", cursor: off ? "default" : "pointer", color: off ? EL : SUB, fontFamily: "inherit", pointerEvents: "auto" }}
                              >
                                {dir === -1 ? "↑" : "↓"}
                              </button>
                            );
                          })}
                        </div>
                      ) : null}
                      </>
                    }
                  />
                  <ToolBody>
                    {/* ⚠⚠ NO MONEY ON A TEAM CARD (19 Oct 2026, the user: "should
                        handle all payments between parties from here … payments should
                        not be visible outside"). Paid, Payments, To settle and the Pay
                        button moved INSIDE Member Detail (its To settle, Paid and Rent
                        columns); the card is the door and says only what they do here.
                        Whether something is waiting is said as a word, never rupees. */}
                    <ToolFacts
                      tint={TEAM_TINT}
                      items={[
                        ...(classCounts
                          ? [{ label: (classCounts[m.userId] ?? 0) === 1 ? "Class" : "Classes", value: classCounts[m.userId] ?? 0, testId: "team-card-classes" }]
                          : []),
                        ...(rentsHere.has(m.userId) ? [{ label: "Rents rooms", value: "Yes", testId: "team-card-rents" }] : []),
                      ]}
                    />
                    {/* ⚠ never on your OWN card (4 Dec 2026) — you do not settle with yourself */}
                    {isOwner && !mine && (toSettleOf[m.userId] ?? 0) > 0 ? (
                      <div data-testid="team-card-waiting" style={{ fontSize: 11, fontWeight: 800, color: "#D97706", marginTop: 6 }}>
                        Something to settle
                      </div>
                    ) : null}
                  </ToolBody>
                  {/* ⚠ PAY IS ON THE CARD AGAIN, AS A DOOR (19 Oct 2026, the user:
                      "cards on team should have pay button but first should take you
                      inside detail page"): it opens Member Detail's To settle column
                      with the pay sheet already up, so no rupee is drawn on the desk. */}
                  {isOwner && manageable && !mine ? (
                    <ToolActions>
                      <Link
                        href={`/with/person/${m.userId}?as=${businessId}&pay=1`}
                        aria-label={`Pay ${m.name}`}
                        data-testid="team-card-pay"
                        style={{ ...toolBtn("primary", TEAM_TINT), textDecoration: "none", pointerEvents: "auto" }}
                      >
                        Pay
                      </Link>
                    </ToolActions>
                  ) : null}
                </ToolCard>
              );
            })}

            {/* ── asked, and not answered yet (18578) — in the group they were
                asked INTO, wearing the same card so the group reads as one list ── */}
            {waiting.map((inv) => {
              const declined = inv.status === "declined";
              return (
                <ToolCard key={inv.id} dim={declined}>
                  <ToolHead
                    tint={TEAM_TINT}
                    eyebrowTint={L.colour}
                    name={inv.name}
                    photoPath={inv.photoPath ?? null}
                    /* the role alone — the WAITING chip already says they were asked,
                       and "· asked" cut the longer words off at 390px (4 Dec 2026) */
                    eyebrow={MEMBER_ROLE_WORD[inv.memberRole]}
                    sub={inv.email ?? null}
                    right={<ToolChip word={declined ? "SAID NO" : "WAITING"} fg={declined ? "#F87171" : "#F59E0B"} bg={declined ? "#F8717118" : "#F59E0B18"} />}
                  />
                  <ToolBody>
                    <div style={{ fontSize: 11, fontWeight: 800, color: declined ? "#F87171" : "#F59E0B" }}>
                      {declined ? "✕ They said no to being on your team" : "⏳ Waiting on them to confirm"}
                    </div>
                  </ToolBody>
                  {isOwner && (
                    <ToolActions>
                      <button type="button" aria-label={`Show the invite for ${inv.name}`} onClick={() => setShareInvite(inv)} style={toolBtn("secondary", TEAM_TINT)}>
                        Show QR &amp; link
                      </button>
                      <button
                        type="button"
                        aria-label={`Withdraw the invite for ${inv.name}`}
                        onClick={() => run(() => revokeInviteAction({ businessId, inviteId: inv.id }), `${inv.name} — invite withdrawn`)}
                        style={toolBtn("danger", TEAM_TINT)}
                      >
                        Withdraw
                      </button>
                    </ToolActions>
                  )}
                </ToolCard>
              );
            })}
          </div>
        );
      })}
    </>
  );
}
