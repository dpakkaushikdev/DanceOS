"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/ui/Toast";
import { toolBtn } from "@/components/ui/ToolCard";
import { money } from "@/features/payouts/components/earnings-kit";
import { INK, SUB } from "@/lib/design/tokens";
import { setVenueRentAction } from "@/features/staff/server-actions/staff";

/** RENT PER SESSION, SET BY THE VENUE (30 Nov 2026, the user: "fixed ₹ rent per
 *  session"). The studio whose room holds an artist's class names what one
 *  session costs; the artist's Pay sheet prefills it and both sides read what is
 *  due. An empty box is no rent agreed. ⚠ 16px input (no iOS zoom), 44px targets. */
export function VenueRentEditor({
  venueBusinessId,
  classId,
  title,
  rentInr,
  tint,
}: {
  venueBusinessId: string;
  classId: string;
  title: string;
  rentInr: number | null;
  tint: string;
}) {
  const router = useRouter();
  const start = rentInr ?? 0;
  const [text, setText] = useState(start > 0 ? String(start) : "");
  const [busy, setBusy] = useState(false);
  const typed = text.trim() === "" ? 0 : Number(text);
  const valid = Number.isInteger(typed) && typed >= 0 && typed <= 100000;
  const changed = valid && typed !== start;

  const save = async () => {
    if (!changed || busy) return;
    setBusy(true);
    const out = await setVenueRentAction({ venueBusinessId, classId, rentInr: typed });
    setBusy(false);
    if (out.error) {
      toast.error(out.error);
      return;
    }
    toast(typed > 0 ? `Rent for ${title} is ${money(typed)} a session` : `No rent set for ${title}`);
    router.refresh();
  };

  return (
    <div data-testid="venue-rent" style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 6, flexWrap: "wrap" }}>
      <span style={{ display: "flex", alignItems: "center", flex: "1 1 120px", minWidth: 0, border: "1.5px solid var(--el)", borderRadius: 12, padding: "0 10px", background: "var(--solid)" }}>
        <span aria-hidden style={{ fontSize: 16, fontWeight: 800, color: SUB }}>₹</span>
        <input
          aria-label={`Rent per session for ${title}`}
          data-testid="venue-rent-input"
          inputMode="numeric"
          value={text}
          placeholder="Rent per session"
          onChange={(e) => setText(e.target.value.replace(/[^\d]/g, "").slice(0, 6))}
          onKeyDown={(e) => {
            if (e.key === "Enter") void save();
          }}
          style={{ flex: 1, minWidth: 0, height: 44, fontSize: 16, fontWeight: 800, color: INK, background: "transparent", border: "none", outline: "none", padding: "0 6px", fontFamily: "inherit" }}
        />
      </span>
      <button
        type="button"
        data-testid="venue-rent-save"
        disabled={!changed || busy}
        onClick={save}
        style={{ ...toolBtn("primary", tint), minHeight: 44, opacity: !changed || busy ? 0.5 : 1 }}
      >
        {busy ? "Saving…" : "Save rent"}
      </button>
    </div>
  );
}
