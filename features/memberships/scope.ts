import type { MembershipScope } from "@/repositories/memberships";

/** WHAT A MEMBERSHIP COVERS, IN WORDS (30 Nov 2026) — a plain module, so a
 *  server page and a client card read one sentence and cannot drift.
 *
 *  "Kathak, Bollywood · with Meera, Aditya" — or "Any style · any teacher".
 *  Three names at most, then "+N": the line sits under a card's name and must
 *  never be the thing that makes a card tall. An unnamed teacher (a reader who
 *  may not see that profile) counts in the "+N" rather than printing as nobody. */

const LIST_MAX = 3;

const listWords = (names: string[]): string => {
  if (names.length <= LIST_MAX) return names.join(", ");
  return `${names.slice(0, LIST_MAX).join(", ")} +${names.length - LIST_MAX}`;
};

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;

export function scopeStylesWords(scope: MembershipScope | undefined): string {
  const styles = scope?.styles ?? [];
  return styles.length === 0 ? "Any style" : listWords(styles);
}

export function scopeFacultyWords(scope: MembershipScope | undefined): string {
  const ids = scope?.facultyIds ?? [];
  if (ids.length === 0) return "any teacher";
  const named = (scope?.faculty ?? []).map((p) => p.name).filter((n): n is string => Boolean(n)).map(firstName);
  const unnamed = ids.length - named.length;
  if (named.length === 0) return `${ids.length} chosen teacher${ids.length === 1 ? "" : "s"}`;
  const base = listWords(named);
  return `with ${unnamed > 0 ? `${base} +${unnamed}` : base}`;
}

export function scopeLine(scope: MembershipScope | undefined): string {
  return `${scopeStylesWords(scope)} · ${scopeFacultyWords(scope)}`;
}

export const isAnyScope = (scope: MembershipScope | undefined) => !scope || (scope.styles.length === 0 && scope.facultyIds.length === 0);

/** WHERE "Find classes for this pass" goes (30 Nov 2026). A pass that names
 *  styles opens Discover's Classes tab narrowed to them, in every city (a pass
 *  is a studio's, and Discover's city would otherwise be the reader's). A pass
 *  for any style opens the studio's own page — its Schedule bar is the list of
 *  what the pass can be spent on. */
export function findClassesHref(scope: MembershipScope | undefined, businessId: string): string {
  const styles = scope?.styles ?? [];
  if (styles.length === 0) return `/studio/${businessId}`;
  return `/discover?tab=classes&city=all&styles=${encodeURIComponent(styles.join(","))}`;
}

/** WHAT ONE SEAT PAID FOR WITH A PASS IS WORTH (30 Nov 2026). An hours pass:
 *  price ÷ hours bought × the hours this class took. A classes pass (sold
 *  before 3 Oct 2026): price ÷ classes bought. A free pass is worth ₹0. Rounded
 *  to the rupee, because it is an estimate and says so ("≈"). */
export function passSeatValueInr(
  pass: { unit: "classes" | "hours"; priceInr: number; unitsTotal: number },
  sessionMinutes: number,
): number {
  const total = Number(pass.unitsTotal);
  const price = Number(pass.priceInr);
  if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(price) || price <= 0) return 0;
  if (pass.unit === "classes") return Math.round(price / total);
  const hours = Math.max(0, Number(sessionMinutes) || 0) / 60;
  return Math.round((price / total) * hours);
}
