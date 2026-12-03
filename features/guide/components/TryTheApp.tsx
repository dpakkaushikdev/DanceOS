"use client";

import { useRouter } from "next/navigation";
import { BROWSE_COOKIE, BROWSE_MAX_AGE_S } from "@/lib/auth/browseFirst";
import { INK, LINE } from "@/lib/design/tokens";
import { writeTry } from "@/features/guide/tryTour";

/** TRY THE APP (30 Nov 2026) — a guided, read-only look round before signing
 *  in: Discover, a class, where you would book. It is SkipToDiscover's door with
 *  a tour behind it: the same browse cookie, then `/discover?tour=1`, and the
 *  tour's progress kept in localStorage (`features/guide/tryTour.ts`). Nothing is
 *  booked or written — a stranger has nothing to write with. */
export function TryTheApp() {
  const router = useRouter();
  const go = () => {
    document.cookie = `${BROWSE_COOKIE}=1; path=/; max-age=${BROWSE_MAX_AGE_S}; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
    writeTry("discover");
    router.push("/discover?tour=1");
  };
  return (
    <button
      type="button"
      data-testid="try-the-app"
      onClick={go}
      style={{
        display: "block",
        width: "100%",
        minHeight: 44,
        marginTop: 12,
        borderRadius: 14,
        border: `1.5px solid ${LINE}`,
        background: "transparent",
        color: INK,
        fontSize: 14,
        fontWeight: 800,
        cursor: "pointer",
        fontFamily: "inherit",
      }}
    >
      Try the app — a 1-minute tour ›
    </button>
  );
}
