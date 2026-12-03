import type { SupabaseClient } from "@supabase/supabase-js";

/** THE GUIDE'S MEMORY (30 Nov 2026) — `profiles.guide`, one small jsonb object
 *  of string flags (`seen:<page>` = "1" once a first-visit card is dismissed,
 *  `off` = "1" when first-visit cards are switched off). Written only through
 *  `set_my_guide`, which is scoped to `auth.uid()` inside.
 *
 *  ⚠ NOT in `PROFILE_COLUMNS`, for the reason `layout` is not: it is a
 *  preference about one's own screen, never a fact about a person. */

function toGuide(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === "string") out[k] = v;
  }
  return out;
}

/** The whole object. ⚠ A failure is an empty object, never a broken chrome —
 *  the worst it can do is show a first-visit card twice. */
export async function findMyGuide(supabase: SupabaseClient, userId: string): Promise<Record<string, string>> {
  const { data, error } = await supabase.from("profiles").select("guide").eq("id", userId).is("deleted_at", null).maybeSingle();
  if (error || !data) return {};
  return toGuide((data as { guide: unknown }).guide);
}

/** Set one flag, or remove it (`value` null). */
export async function setMyGuide(supabase: SupabaseClient, key: string, value: string | null): Promise<void> {
  const { error } = await supabase.rpc("set_my_guide", { p_key: key, p_value: value });
  if (error) {
    throw new Error(`guide.setMyGuide failed: ${error.message}`);
  }
}
