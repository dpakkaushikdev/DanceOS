import type { CSSProperties } from "react";

/* ⚠ A PLAIN MODULE, ON PURPOSE (3 Dec 2026). These two lived in
   `components/practice-card.tsx`, which is "use client" — and a value exported
   from a client module is a CLIENT REFERENCE on the server, not a value. The
   server-rendered "crew you are in" page (`OtherCrewDetail`) called
   `splitPractices` and answered 500 (React #441) for every member who opened it.
   Server and client both import from here; `practice-card` re-exports them. */

/** COMING UP, then OVER — the one split every practice list makes. A called-off
 *  practice is OVER whatever the clock says: nobody is going to it. */
export function splitPractices<T extends { endsAt: string; status: string }>(practices: T[], now: number): { coming: T[]; over: T[] } {
  return {
    coming: practices.filter((p) => new Date(p.endsAt).getTime() >= now && p.status !== "cancelled"),
    over: practices.filter((p) => new Date(p.endsAt).getTime() < now || p.status === "cancelled"),
  };
}

export const PRACTICE_HEAD: CSSProperties = { fontSize: 10, fontWeight: 900, letterSpacing: 1, color: "var(--sub)", textTransform: "uppercase", margin: "14px 2px 9px" };
