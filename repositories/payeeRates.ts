import type { SupabaseClient } from "@supabase/supabase-js";
import { findArtistIds } from "@/repositories/profiles";
import type { TeamMember, MemberRole } from "@/repositories/businesses";
import type { ProfileRole } from "@/types/profile";

/** A RATE PER PERSON (30 Nov 2026, the user's answer: "a rate per person, not
 *  per ask"). One live row per business + person in `business_payee_rates`,
 *  written only by `set_payee_rate` (the owner's, ₹0–1,00,000), read by the
 *  business's runners and by the person themselves. It PREFILLS every pay sheet
 *  and turns "N sessions to settle" into rupees; the amount stays editable at
 *  the moment of paying. ⚠ RLS is the ceiling — the read still names the
 *  business out loud. */
export async function findPayeeRates(supabase: SupabaseClient, businessId: string): Promise<Map<string, number>> {
  const { data, error } = await supabase
    .from("business_payee_rates")
    .select("user_id, rate_inr")
    .eq("business_id", businessId)
    .is("deleted_at", null);
  if (error) return new Map();
  return new Map((data as Array<{ user_id: string; rate_inr: number }>).map((r) => [r.user_id, Number(r.rate_inr)]));
}

/** YOUR PAY ON THIS CLASS (30 Nov 2026) — what the class page shows its confirmed
 *  teacher or assistant: the sessions that have ENDED, the ones a payment named
 *  (settled once that payment is done), and the rate the business keeps for them.
 *  ⚠ Every read names the person out loud; it is never the business's takings. */
export interface MyClassPay {
  sessionsHeld: number;
  sessionsPaid: number;
  settledInr: number;
  pendingInr: number;
  rateInr: number | null;
}

export async function findMyClassPay(
  supabase: SupabaseClient,
  classId: string,
  businessId: string,
  userId: string,
): Promise<MyClassPay> {
  const nowIso = new Date().toISOString();
  const [heldRes, linesRes, rateRes] = await Promise.all([
    supabase.from("class_sessions").select("id").eq("class_id", classId).is("deleted_at", null).lt("ends_at", nowIso),
    supabase
      .from("payout_lines")
      .select("session_id, rate_inr, payouts!inner (status, deleted_at)")
      .eq("class_id", classId)
      .eq("user_id", userId)
      .is("deleted_at", null),
    supabase
      .from("business_payee_rates")
      .select("rate_inr")
      .eq("business_id", businessId)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .maybeSingle(),
  ]);
  type Line = { session_id: string | null; rate_inr: number; payouts: { status: string; deleted_at: string | null } | null };
  const lines = ((linesRes.data ?? []) as unknown as Line[]).filter((l) => !l.payouts?.deleted_at);
  const paid = new Set(lines.map((l) => l.session_id).filter(Boolean) as string[]);
  let settledInr = 0;
  let pendingInr = 0;
  for (const l of lines) {
    if (l.payouts?.status === "done") settledInr += Number(l.rate_inr);
    else if (l.payouts?.status !== "failed") pendingInr += Number(l.rate_inr);
  }
  return {
    sessionsHeld: (heldRes.data ?? []).length,
    sessionsPaid: paid.size,
    settledInr,
    pendingInr,
    rateInr: rateRes.error || !rateRes.data ? null : Number((rateRes.data as { rate_inr: number }).rate_inr),
  };
}

export async function setPayeeRate(
  supabase: SupabaseClient,
  businessId: string,
  userId: string,
  rateInr: number
): Promise<string | null> {
  const { error } = await supabase.rpc("set_payee_rate", { p_business_id: businessId, p_user_id: userId, p_rate_inr: rateInr });
  return error ? error.message : null;
}

export interface GuestMember extends TeamMember {
  /** ⚠ NOT ON THE TEAM — somebody confirmed on one of this business's classes
   *  (a guest artist, an outside assistant) or on its enquiry team. They have a
   *  Person detail page and can be paid; they have no seat to manage. */
  guest: true;
  /** what they did here, in a word: "Guest artist" · "Outside assistant" · "Enquiry team" */
  guestWord: string;
  /** how many of this business's classes they are confirmed on, and how many of
   *  its enquiries — the work, in two numbers, for the card (4 Dec 2026) */
  classCount: number;
  enquiryCount: number;
}

/** EVERYBODY WITH WORK HERE WHO IS NOT ON THE TEAM (30 Nov 2026). Since R82
 *  (11 Oct 2026) accepting a class seats nobody, so a guest artist was payable by
 *  `record_session_payment` and reachable from no screen. Two reads off rows the
 *  business's members already read: confirmed `class_people` and confirmed
 *  `enquiry_people` of this business, minus the seated team. */
export async function findBusinessGuests(
  supabase: SupabaseClient,
  businessId: string,
  teamIds: string[]
): Promise<GuestMember[]> {
  const [cp, ep] = await Promise.all([
    supabase
      .from("class_people")
      .select("user_id, kind, class_id, classes!inner(deleted_at)")
      .eq("business_id", businessId)
      .eq("status", "confirmed")
      .is("deleted_at", null)
      .is("classes.deleted_at", null)
      .limit(400),
    supabase
      .from("enquiry_people")
      .select("user_id, enquiry_id, enquiries!inner(business_id, deleted_at)")
      .eq("enquiries.business_id", businessId)
      .is("enquiries.deleted_at", null)
      /* ⚠ the enquiry TEAM, never participants (18 Oct 2026) */
      .eq("kind", "team")
      .eq("status", "confirmed")
      .is("deleted_at", null)
      .limit(400),
  ]);
  const team = new Set(teamIds);
  const word = new Map<string, string>();
  const classesOf = new Map<string, Set<string>>();
  const enquiriesOf = new Map<string, Set<string>>();
  const add = (m: Map<string, Set<string>>, k: string, v: string) => {
    const s = m.get(k) ?? new Set<string>();
    s.add(v);
    m.set(k, s);
  };
  for (const r of (cp.error ? [] : (cp.data as Array<{ user_id: string; kind: string; class_id: string }>))) {
    if (team.has(r.user_id)) continue;
    add(classesOf, r.user_id, r.class_id);
    /* teaching outranks assisting when the same person did both */
    if (r.kind === "artist") word.set(r.user_id, "Guest artist");
    else if (!word.has(r.user_id)) word.set(r.user_id, "Outside assistant");
  }
  for (const r of (ep.error ? [] : (ep.data as Array<{ user_id: string; enquiry_id: string }>))) {
    if (team.has(r.user_id)) continue;
    add(enquiriesOf, r.user_id, r.enquiry_id);
    if (!word.has(r.user_id)) word.set(r.user_id, "Enquiry team");
  }
  const ids = [...word.keys()];
  if (ids.length === 0) return [];
  const [{ data: people }, artists, rates] = await Promise.all([
    supabase.from("profiles").select("id, full_name, city, role, profile_photo_path, styles").in("id", ids).is("deleted_at", null),
    findArtistIds(supabase, ids),
    findPayeeRates(supabase, businessId),
  ]);
  interface PersonRow {
    id: string;
    full_name: string;
    city: string | null;
    role: ProfileRole;
    profile_photo_path: string | null;
    styles: string[] | null;
  }
  return ((people ?? []) as PersonRow[])
    .map((p) => ({
      userId: p.id,
      name: p.full_name,
      role: (word.get(p.id) === "Guest artist" ? "visiting_faculty" : "assistant") as MemberRole,
      city: p.city,
      profileRole: p.role,
      isArtist: artists.has(p.id),
      avatarPath: p.profile_photo_path,
      canAttendance: false,
      canRefunds: false,
      style: Array.isArray(p.styles) && p.styles.length ? p.styles[0] : null,
      payPerSessionInr: rates.get(p.id) ?? 0,
      guest: true as const,
      guestWord: word.get(p.id) ?? "Guest",
      classCount: classesOf.get(p.id)?.size ?? 0,
      enquiryCount: enquiriesOf.get(p.id)?.size ?? 0,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
