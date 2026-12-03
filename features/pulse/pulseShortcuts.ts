import { DOS_TOOLS } from "@/features/businesses/components/biz-kit";
import type { GLYPH } from "@/features/home/components/tool-grid";

/** PULSE'S QUICK-ADD SHORTCUTS (29 Nov 2026). The user: *"giving these add
 *  buttons as shortcuts on pulse and should be option to add or remove or
 *  rearrange buttons similar to arrange tools for these buttons."*
 *
 *  Every shortcut opens a form that already exists as a sheet over its own desk
 *  (`?new=1`, C54) — nothing here is a new form.
 *
 *  ⚠ Pulse is a PERSON's screen (a studio or crew sticky profile is sent to its
 *  own page), so there are two sets: a user's and an artist's. A Class is an
 *  artist's alone — a plain user has no register to make one in.
 *
 *  ⚠ THE STORED LIST IS AUTHORITATIVE, unlike the drawer's tool order: here a
 *  shortcut can be REMOVED, so an absent key means "taken off", not "added
 *  later". No stored key at all means the default (every shortcut, in this
 *  order). Removing every one stores `NONE`, because an empty order is how
 *  `set_my_layout` forgets the key — which would bring them all back. */

export type PulseKind = "user" | "artist";

export interface PulseShortcut {
  k: string;
  name: string;
  href: string;
  glyph: keyof typeof GLYPH;
  c: string;
}

export const NONE = "none";

/* ⚠ MORE QUICK-ADDS (4 Dec 2026, the user: "give more quick add buttons from
   tools in pulse"). An artist's Team member, Student and Asset open the desks of
   the artist page they OWN (`pageId`), each at its own `?new=1` sheet; with no
   page yet they are simply not offered. */
function catalogue(pageId: string | null): Record<string, PulseShortcut> {
  const desk = (path: string) => `/business/${pageId}/${path}?new=1`;
  return {
    class: { k: "class", name: "Class", href: "/my-classes?new=1", glyph: "classesmod", c: DOS_TOOLS.classes.c },
    routine: { k: "routine", name: "Routine", href: "/routines?new=1", glyph: "routines", c: DOS_TOOLS.routines.c },
    crew: { k: "crew", name: "Crew", href: "/crews?new=1", glyph: "crews", c: DOS_TOOLS.crews.c },
    studio: { k: "studio", name: "Studio", href: "/business?new=1", glyph: "studios", c: DOS_TOOLS.studios.c },
    ...(pageId
      ? {
          team: { k: "team", name: "Team member", href: desk("staff"), glyph: "team", c: DOS_TOOLS.team.c },
          student: { k: "student", name: "Student", href: desk("students"), glyph: "students", c: DOS_TOOLS.students.c },
          asset: { k: "asset", name: "Asset", href: desk("assets"), glyph: "assets", c: DOS_TOOLS.assets.c },
        }
      : {}),
  };
}

const SETS: Record<PulseKind, string[]> = {
  user: ["crew", "studio", "routine"],
  /* ⚠ no Membership: only a STUDIO sells one (4 Oct 2026), and a studio's own
     memberships desk is on its own home, which Pulse never is */
  artist: ["class", "routine", "student", "team", "crew", "studio", "asset"],
};

export const pulseLayoutKey = (kind: PulseKind) => `pulse:${kind}`;

/** Every shortcut this kind may have, in the default order. */
export function pulseCatalogue(kind: PulseKind, pageId: string | null = null): PulseShortcut[] {
  const all = catalogue(pageId);
  return SETS[kind].map((k) => all[k]).filter((s): s is PulseShortcut => Boolean(s));
}

/** What is shown, in the order shown. Unknown keys (a retired shortcut, or a
 *  Class key left over from when the person held the Artist plan) are dropped. */
export function pulseShown(kind: PulseKind, stored: string[] | null | undefined, pageId: string | null = null): PulseShortcut[] {
  if (!stored || stored.length === 0) return pulseCatalogue(kind, pageId);
  const all = catalogue(pageId);
  const allowed = new Set(SETS[kind]);
  const seen = new Set<string>();
  const out: PulseShortcut[] = [];
  for (const k of stored) {
    if (allowed.has(k) && all[k] && !seen.has(k)) {
      seen.add(k);
      out.push(all[k]);
    }
  }
  return out;
}
