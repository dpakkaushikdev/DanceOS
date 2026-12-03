"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/ui/Toast";
import { toolBtn } from "@/components/ui/ToolCard";
import { money } from "@/features/payouts/components/earnings-kit";
import { INK, MUTED, SUB } from "@/lib/design/tokens";
import { setPayeeRateAction } from "@/features/staff/server-actions/staff";

/** A RATE PER PERSON (30 Nov 2026, the user: "a rate per person"). The owner's
 *  number for one session by this person here — it prefills every pay sheet and
 *  turns what is not settled into rupees. Optional: an empty box is no rate, and
 *  the amount is still decided at the moment of paying. ⚠ The field is 16px so
 *  iOS does not zoom it. */
export function PayeeRateEditor({
  businessId,
  userId,
  name,
  rateInr,
  tint,
}: {
  businessId: string;
  userId: string;
  name: string;
  rateInr: number;
  tint: string;
}) {
  const router = useRouter();
  const [text, setText] = useState(rateInr > 0 ? String(rateInr) : "");
  const [busy, setBusy] = useState(false);
  const typed = text.trim() === "" ? 0 : Number(text);
  const valid = Number.isInteger(typed) && typed >= 0 && typed <= 100000;
  const changed = valid && typed !== rateInr;

  const save = async () => {
    if (!changed || busy) return;
    setBusy(true);
    const out = await setPayeeRateAction({ businessId, userId, rateInr: typed });
    setBusy(false);
    if (out.error) {
      toast.error(out.error);
      return;
    }
    toast(typed > 0 ? `${name}'s rate is ${money(typed)} a session` : `${name} has no rate now`);
    router.refresh();
  };

  return (
    <div
      data-testid="payee-rate"
      style={{ background: "var(--card)", border: "1.5px solid var(--el)", borderRadius: 18, padding: "13px 14px", marginBottom: 12 }}
    >
      <label htmlFor={`rate-${userId}`} style={{ display: "block", fontSize: 10, fontWeight: 900, letterSpacing: 1, color: MUTED }}>
        RATE PER SESSION
      </label>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
        <span style={{ display: "flex", alignItems: "center", flex: "1 1 140px", minWidth: 0, border: "1.5px solid var(--el)", borderRadius: 12, padding: "0 10px", background: "var(--solid)" }}>
          <span aria-hidden style={{ fontSize: 16, fontWeight: 800, color: SUB }}>₹</span>
          <input
            id={`rate-${userId}`}
            aria-label={`Rate per session for ${name}`}
            data-testid="payee-rate-input"
            inputMode="numeric"
            value={text}
            placeholder="Not set"
            onChange={(e) => setText(e.target.value.replace(/[^\d]/g, "").slice(0, 6))}
            onKeyDown={(e) => {
              if (e.key === "Enter") void save();
            }}
            style={{ flex: 1, minWidth: 0, height: 44, fontSize: 16, fontWeight: 800, color: INK, background: "transparent", border: "none", outline: "none", padding: "0 6px", fontFamily: "inherit" }}
          />
        </span>
        <button
          type="button"
          data-testid="payee-rate-save"
          disabled={!changed || busy}
          onClick={save}
          style={{ ...toolBtn("primary", tint), minHeight: 44, opacity: !changed || busy ? 0.5 : 1 }}
        >
          {busy ? "Saving…" : "Save rate"}
        </button>
      </div>
      <div style={{ fontSize: 10.5, color: SUB, marginTop: 6, overflowWrap: "anywhere" }}>
        {valid ? "Prefills every payment to them — you can still change it when you pay." : "Whole rupees, up to ₹1,00,000."}
      </div>
    </div>
  );
}
