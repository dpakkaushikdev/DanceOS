"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { setMyGuide } from "@/repositories/guide";

/** THE GUIDE'S FLAGS (30 Nov 2026). `set_my_guide` is scoped to `auth.uid()`
 *  inside and refuses a bad key or a value over 40 characters; this validates
 *  the same shape first so a bad press is a sentence, not an exception (Rule 6).
 *
 *  ⚠ No `revalidatePath`: the chrome holds the flags optimistically, and a
 *  re-render of the whole tree on every dismissed card would fight it. */
const KEY = z.string().regex(/^[a-z][a-z0-9_:/-]{0,79}$/);

const setSchema = z.object({ key: KEY, value: z.string().min(1).max(40).nullable() });
const resetSchema = z.object({ keys: z.array(KEY).max(200) });

export interface GuideResult {
  error: string | null;
}

async function signedIn() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return supabase;
}

/** Set one flag, or remove it (`value` null — never an empty string). */
export async function setMyGuideAction(input: { key: string; value: string | null }): Promise<GuideResult> {
  const parsed = setSchema.safeParse(input);
  if (!parsed.success) return { error: "Something went wrong — please try again." };
  const supabase = await signedIn();
  try {
    await setMyGuide(supabase, parsed.data.key, parsed.data.value);
    return { error: null };
  } catch {
    return { error: "Could not save that — please try again." };
  }
}

/** "Reset all tips": remove every key named (the chrome passes the ones it holds). */
export async function resetMyGuideAction(input: { keys: string[] }): Promise<GuideResult> {
  const parsed = resetSchema.safeParse(input);
  if (!parsed.success) return { error: "Something went wrong — please try again." };
  const supabase = await signedIn();
  try {
    for (const key of parsed.data.keys) {
      await setMyGuide(supabase, key, null);
    }
    return { error: null };
  } catch {
    return { error: "Could not reset the tips — please try again." };
  }
}
