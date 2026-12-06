import type { SupabaseClient } from "@supabase/supabase-js";
import { MoneyTodoScreen, type TodoLink } from "@/features/money/components/MoneyTodoScreen";
import { OpenDisputes } from "@/features/payouts/components/OpenDisputes";
import type { MyMembership } from "@/repositories/businesses";
import { findPersonLedger, type LedgerEntry } from "@/repositories/ledger";
import { findRefundsByBusiness, type RefundLedgerRow } from "@/repositories/refunds";
import { reconcileRailRefunds } from "@/services/refundRail";
import { findBusinessPayLedger, findMyEarnings } from "@/repositories/payouts";
import { findRentVenues, findUnpricedRentals } from "@/repositories/rent";
import { findMyOpenDisputes, findOpenDisputesForBusiness } from "@/repositories/disputes";

/** TO DO's reads (money re-cut part 8, 6 Dec 2026) — every one an RLS-bounded
 *  read another money screen already makes, each failing soft to "nothing here"
 *  so the tab can never take the Money page down. */

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const isOpenRefund = (e: LedgerEntry) => e.kind === "refund" && (e.status === "requested" || e.status === "pending");
const AMBER = "#D97706";
const RED = "#DC2626";
const VIOLET = "#7C3AED";

/** rent your artist page still owes for classes already held, one line per studio */
async function rentLinks(supabase: SupabaseClient, payerBusinessId: string): Promise<TodoLink[]> {
  const venues = await findRentVenues(supabase, payerBusinessId).catch(() => []);
  return venues.flatMap((v) => {
    const due = v.unpaid.filter((s) => s.ended).length;
    return due > 0
      ? [{ href: `/with/business/${v.venueBusinessId}`, words: `Rent to pay ${v.venueName}`, sub: `for ${plural(due, "class", "classes")} already held`, tone: RED, testId: "todo-rent" }]
      : [];
  });
}

/** classes in this studio's rooms with no price agreed, one line per artist page —
 *  per-class rent can't be paid until the studio names one (rent re-cut follow-up) */
async function unpricedLinks(supabase: SupabaseClient, venueBusinessId: string): Promise<TodoLink[]> {
  const pages = await findUnpricedRentals(supabase, venueBusinessId).catch(() => []);
  return pages.map((p) => ({
    href: `/with/business/${p.payerBusinessId}?as=${venueBusinessId}&show=classes`,
    words: `Set the rent for ${p.payerName}`,
    sub: `${plural(p.classes, "class", "classes")} in your rooms with no price yet`,
    tone: AMBER,
    testId: "todo-set-rent",
  }));
}

/** a PERSON's To do: refunds coming to you (as a customer too), what studios still
 *  owe you, rent your artist page owes, and disputes waiting on you */
export async function PersonMoneyTodo({ supabase, userId, myPage }: { supabase: SupabaseClient; userId: string; myPage: MyMembership["business"] | null }) {
  const [ledger, earnings, rent, disputes] = await Promise.all([
    findPersonLedger(supabase).catch(() => [] as LedgerEntry[]),
    findMyEarnings(supabase, userId, new Date().toISOString()).catch(() => null),
    myPage ? rentLinks(supabase, myPage.id) : Promise.resolve([] as TodoLink[]),
    findMyOpenDisputes(supabase, userId).catch(() => []),
  ]);
  const owed: TodoLink[] = (earnings?.studios ?? [])
    .filter((s) => s.unsettled > 0)
    .map((s) => ({ href: `/with/business/${s.businessId}`, words: `${s.businessName} owes you`, sub: `for ${plural(s.unsettled, "class or enquiry", "classes and enquiries")}`, tone: AMBER, testId: "todo-owed" }));
  return (
    <MoneyTodoScreen
      sub="What is waiting on you, or coming to you"
      refunds={ledger.filter(isOpenRefund)}
      refundsWord="Refunds coming to you"
      links={[...owed, ...rent]}
      disputes={disputes.length ? <OpenDisputes rows={disputes} /> : undefined}
    />
  );
}

/** a BUSINESS's To do: refunds to decide or send, and — for the owner, whose the
 *  money is (R79) — people to pay, rent an artist page owes, and open disputes */
export async function BusinessMoneyTodo({ supabase, business, isOwner }: { supabase: SupabaseClient; business: MyMembership["business"]; isOwner: boolean; base?: string }) {
  /* ⚠ M2 (6 Dec 2026): the refunds to decide ARE decided here — the old Refunds
     tab's own read, rail asked first so "processing" means Cashfree still says so */
  await reconcileRailRefunds(supabase, { businessId: business.id }).catch(() => undefined);
  const [me, refundRows, pay, rent, disputes] = await Promise.all([
    supabase.auth.getUser().then((r) => r.data.user?.id ?? null),
    findRefundsByBusiness(supabase, business.id).catch(() => [] as RefundLedgerRow[]),
    isOwner ? findBusinessPayLedger(supabase, business.id, new Date().toISOString()).catch(() => null) : Promise.resolve(null),
    /* rent your artist page owes; or, for a studio, the prices still to set */
    isOwner && business.type === "artist_page"
      ? rentLinks(supabase, business.id)
      : isOwner && business.type === "studio"
        ? unpricedLinks(supabase, business.id)
        : Promise.resolve([] as TodoLink[]),
    isOwner ? findOpenDisputesForBusiness(supabase, business.id).catch(() => []) : Promise.resolve([]),
  ]);
  const people: TodoLink[] = (pay?.people ?? [])
    /* rent re-cut R2 (6 Dec 2026): nobody pays themselves — an artist teaching
       their own page's class is not somebody the page owes */
    .filter((p) => p.unsettledCount > 0 && p.userId !== me)
    .map((p) => ({
      href: `/with/person/${p.userId}?as=${business.id}`,
      words: `Pay ${p.personName}`,
      sub: `for ${plural(p.unsettledCount, "class or enquiry", "classes and enquiries")}${p.offTeam ? " · off the team now" : ""}`,
      tone: VIOLET,
      testId: "todo-pay",
    }));
  return (
    <MoneyTodoScreen
      sub={business.name}
      refunds={[]}
      refundsWord="Refunds to decide"
      /* waiting on this business: asked for, or approved and not yet sent */
      refundRows={refundRows.filter((r) => r.status === "requested" || (r.status === "pending" && !r.hasRailReference))}
      canSettle={isOwner}
      links={[...people, ...rent]}
      disputes={disputes.length ? <OpenDisputes rows={disputes} /> : undefined}
    />
  );
}
