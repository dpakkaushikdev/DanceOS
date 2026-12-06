import { FigureHead } from "@/components/ui/FigureHead";
import { ToolChip, ToolFacts } from "@/components/ui/ToolCard";
import { PaidCovers, coveredWords } from "@/features/payouts/components/PaidCovers";
import { money as rupees } from "@/features/payouts/components/earnings-kit";
import { DOS_TOOLS } from "@/features/businesses/components/biz-kit";
import { GREEN, INK, MUTED, SUB } from "@/lib/design/tokens";
import { PAYOUT_METHOD_LABEL, payoutTone, type RentPayment } from "@/types/payout";
import { disputedInr, type PaymentDispute } from "@/repositories/disputes";
import { VenueRentEditor } from "@/features/staff/components/VenueRentEditor";
import { DisputeControl } from "@/features/payouts/components/DisputeControl";

/** THE RENT BETWEEN ONE ARTIST PAGE AND ONE STUDIO, WRITTEN OUT (19 Oct 2026, the
 *  user: "studio rent details should come properly and written better in detail").
 *
 *  ⚠ ONE VIEW FOR BOTH SIDES (rent re-cut, 6 Dec 2026, the user's follow-up: the
 *  payer's Rent column and the studio's rent list were two components that read
 *  differently). `side` says who is looking:
 *   · "venue" — the studio: what it RECEIVED; it sets each class's price here
 *     (`venueBusinessId`) and may dispute as the one paid;
 *   · "payer" — the artist page: what it PAID; it disputes as the payer.
 *  Same reading order either way: what it adds up to (and what is due), the
 *  classes held in the room with their agreed price, then every payment with the
 *  classes it paid for. Nothing here pays or deletes — the one Pay and each
 *  payment's Delete are the Money column's. */

export interface HeldClass {
  classId: string;
  title: string;
  held: number;
  upcoming: number;
  nextAt: string | null;
  lastAt: string | null;
  /** the rent per session this studio set for the class (30 Nov 2026) */
  rentInr?: number | null;
  /** sessions that have ended — rent is due on these unless a payment covers them */
  heldSessionIds?: string[];
}

/** What is still due on one class: ended sessions no payment covers, × the rent. */
export function rentDueOf(c: HeldClass, paidSessionIds: Set<string>): { sessions: number; inr: number } {
  const open = (c.heldSessionIds ?? []).filter((id) => !paidSessionIds.has(id)).length;
  return { sessions: open, inr: c.rentInr && c.rentInr > 0 ? open * c.rentInr : 0 };
}

const panel: React.CSSProperties = { background: "var(--card)", border: "1.5px solid var(--el)", borderRadius: 18, padding: "13px 14px", marginBottom: 12 };
const head: React.CSSProperties = { fontSize: 10, fontWeight: 900, letterSpacing: 1, color: MUTED };
const TONE: Record<"done" | "transit" | "held", { word: string; ink: string; ground: string }> = {
  done: { word: "PAID", ink: GREEN, ground: "rgba(34,197,94,.16)" },
  transit: { word: "IN TRANSIT", ink: "#F59E0B", ground: "rgba(245,158,11,.16)" },
  held: { word: "ON HOLD", ink: "#F87171", ground: "rgba(248,113,113,.16)" },
};
const TINT = DOS_TOOLS.rooms.c;
const dayWords = (iso: string) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(`${iso.slice(0, 10)}T00:00:00+05:30`));
const shortDay = (iso: string) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }).format(new Date(iso));

export function RentLedger({
  side,
  otherName,
  payments,
  disputes,
  classes,
  venueBusinessId,
}: {
  /** who is looking — the studio paid rent, or the artist page paying it */
  side: "venue" | "payer";
  /** the other side's name — the artist page, or the studio */
  otherName: string;
  /** when set (the venue's side), the studio may name each class's rent per session here */
  venueBusinessId?: string;
  payments: RentPayment[];
  /** the latest dispute per entry — either side may dispute an entry (19 Oct 2026) */
  disputes?: Record<string, PaymentDispute>;
  /** the classes this page holds in the studio's rooms, when read */
  classes?: HeldClass[];
}) {
  const venue = side === "venue";
  const total = payments.reduce((n, p) => n + (p.status === "done" ? p.amountInr : 0), 0);
  const pending = payments.reduce((n, p) => n + (p.status !== "done" && p.status !== "failed" ? p.amountInr : 0), 0);
  const linesPaid = payments.reduce((n, p) => n + p.sessions.length, 0);
  const disputed = disputes ? disputedInr(Object.values(disputes).filter((d) => payments.some((p) => p.id === d.rentPaymentId))) : 0;
  const paidIds = new Set(payments.filter((p) => p.status !== "failed").flatMap((p) => p.sessions.map((s) => s.sessionId)));
  const dueInr = (classes ?? []).reduce((n, c) => n + rentDueOf(c, paidIds).inr, 0);
  return (
    <div style={panel} data-testid="rent-ledger" data-side={side}>
      <FigureHead margin="0 0 10px" title={<span style={head}>{venue ? "RENT FROM" : "RENT TO"} {otherName.toUpperCase()}</span>} />
      {/* ⚠ THREE SHORT FIGURES (6 Dec 2026, the user: "rent tab in teams member
          detail") — "Classes paid for" was cut off at 390px, and "Payments" was
          the list below counted twice; what is DUE is the figure that matters */}
      <ToolFacts
        tint={TINT}
        items={[
          { label: venue ? "Received" : "Paid", value: rupees(total), testId: "rent-from-total" },
          { label: "Due", value: rupees(dueInr), testId: "rent-due-figure" },
          { label: "Sessions paid", value: linesPaid },
        ]}
      />
      {pending > 0 || disputed > 0 || dueInr > 0 ? (
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", fontSize: 11.5, fontWeight: 800, margin: "8px 0 0" }}>
          {dueInr > 0 ? (
            <span data-testid="rent-from-due" style={{ color: "#DC2626" }}>
              {rupees(dueInr)} due{venue ? "" : " — Pay is on Money"}
            </span>
          ) : null}
          {pending > 0 ? <span style={{ color: "#F59E0B" }}>{rupees(pending)} on its way</span> : null}
          {disputed > 0 ? (
            <span data-testid="rent-from-disputed" style={{ color: "#D97706" }}>
              {rupees(disputed)} disputed
            </span>
          ) : null}
        </div>
      ) : null}

      {classes ? (
        <div data-testid="renter-classes" style={{ marginTop: 14 }}>
          <div style={{ ...head, marginBottom: 6 }}>{venue ? "CLASSES IN YOUR ROOMS" : "CLASSES IN THEIR ROOMS"} · {classes.length}</div>
          {classes.length === 0 ? (
            <div style={{ fontSize: 11.5, color: SUB }}>No class there now.</div>
          ) : (
            classes.map((c) => {
              const due = rentDueOf(c, paidIds);
              const priced = Boolean(c.rentInr && c.rentInr > 0);
              /* ⚠ ONE BOX PER CLASS (6 Dec 2026): its name, its price as a chip, when
                 it runs, and — on the studio's side — the price box under it */
              return (
                <div key={c.classId} data-testid="renter-class" style={{ border: "1.5px solid var(--el)", borderRadius: 14, padding: "10px 12px", marginBottom: 8 }}>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <span style={{ flex: 1, minWidth: 0, fontSize: 13, fontWeight: 900, color: INK, overflowWrap: "anywhere" }}>{c.title}</span>
                    <span data-testid="renter-class-rent">
                      <ToolChip
                        word={priced ? `${rupees(c.rentInr ?? 0)} / SESSION` : "NO RENT SET"}
                        fg={priced ? TINT : "#D97706"}
                        bg={priced ? `${TINT}1f` : "#D977061f"}
                      />
                    </span>
                  </div>
                  <div style={{ fontSize: 11, color: SUB, marginTop: 4, overflowWrap: "anywhere" }}>
                    {c.held} held · {c.upcoming} to come
                    {c.nextAt ? ` · next ${shortDay(c.nextAt)}` : c.lastAt ? ` · last ${shortDay(c.lastAt)}` : ""}
                  </div>
                  {due.inr > 0 ? (
                    <div style={{ fontSize: 11, fontWeight: 800, marginTop: 3, color: "#DC2626" }}>
                      {rupees(due.inr)} due · {due.sessions} {due.sessions === 1 ? "session" : "sessions"}
                    </div>
                  ) : null}
                  {venue && venueBusinessId ? <VenueRentEditor venueBusinessId={venueBusinessId} classId={c.classId} title={c.title} rentInr={c.rentInr ?? null} tint={TINT} /> : null}
                </div>
              );
            })
          )}
        </div>
      ) : null}

      <div style={{ ...head, margin: "14px 0 2px" }}>PAYMENTS · {payments.length}</div>
      {payments.length === 0 ? (
        <div style={{ fontSize: 11.5, color: SUB, marginTop: 4 }}>No rent paid yet.</div>
      ) : (
        payments.map((p) => {
          const tone = TONE[payoutTone(p.status)];
          return (
            <div key={p.id} data-testid="rent-from-payment" style={{ borderTop: "1.5px solid var(--el)", paddingTop: 8, marginTop: 6 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <b style={{ display: "block", fontSize: 14, fontWeight: 900, color: INK, fontVariantNumeric: "tabular-nums" }}>{rupees(p.amountInr)}</b>
                  <span style={{ display: "block", fontSize: 10.5, color: SUB, marginTop: 1 }}>
                    {dayWords(p.paidOn)} · {PAYOUT_METHOD_LABEL[p.method]} · {coveredWords(p)}
                  </span>
                </span>
                <ToolChip word={tone.word} fg={tone.ink} bg={tone.ground} />
              </div>
              {p.providerRef ? <div style={{ fontSize: 10.5, color: SUB, marginTop: 3 }}>Reference {p.providerRef}</div> : null}
              {p.note ? <div style={{ fontSize: 12, marginTop: 4 }}>{p.note}</div> : null}
              <div style={{ marginTop: 4 }}>
                <PaidCovers sessions={p.sessions} />
              </div>
              {/* ⚠ ONE KIND OF DISPUTE (6 Dec 2026, "simpler person page"): the whole
                  payment's — the lines above are what it covered, read-only */}
              {disputes ? (
                <div style={{ marginTop: 6 }}>
                  <DisputeControl kind="rent_payment" targetId={p.id} label={`Rent · ${rupees(p.amountInr)} on ${dayWords(p.paidOn)}`} paidInr={p.amountInr} dispute={disputes[p.id] ?? null} side={venue ? "paid" : "payer"} />
                </div>
              ) : null}
            </div>
          );
        })
      )}
    </div>
  );
}
