"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Portal } from "@/components/ui/Portal";
import { useCloseOnBack } from "@/lib/hooks/useCloseOnBack";
import { INK } from "@/lib/design/tokens";
import type { GuideStep } from "@/features/guide/registry";

/** THE WALKTHROUGH (30 Nov 2026) — a spotlight on a real control and a card
 *  that says what it is, step by step.
 *
 *  ⚠ A STEP WHOSE TARGET IS NOT ON THE PAGE IS SKIPPED, never an error: the
 *  same page draws differently for different people (an owner's Add button, a
 *  member's nothing). The list is decided ONCE, when the tour opens, so "step N
 *  of M" counts only what will actually be shown.
 *
 *  ⚠ The spotlight takes NO pointer events: the page under it still works, so
 *  the signed-out tour can say "press a class card — try it now" and mean it.
 *
 *  The target's box is read through `useSyncExternalStore` (resize, scroll and
 *  a slow poll for layout that moves under it) — no state written in an effect,
 *  which this repo's lint forbids. */

export function targetOf(step: GuideStep): Element | null {
  if (typeof document === "undefined") return null;
  const sel = step.tour ? `[data-tour="${step.tour}"]` : step.css;
  if (!sel) return null;
  try {
    const all = Array.from(document.querySelectorAll(sel));
    /* the first one that is actually drawn — a hidden twin (a HueHead's sr copy) has no box */
    return all.find((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    }) ?? null;
  } catch {
    return null;
  }
}

function subscribe(cb: () => void) {
  window.addEventListener("resize", cb);
  window.addEventListener("scroll", cb, true);
  const id = window.setInterval(cb, 400);
  return () => {
    window.removeEventListener("resize", cb);
    window.removeEventListener("scroll", cb, true);
    window.clearInterval(id);
  };
}

/** "left,top,width,height,viewportW,viewportH", or "" when the target is gone */
function boxOf(step: GuideStep | undefined): string {
  if (!step) return "";
  const el = targetOf(step);
  if (!el) return "";
  const r = el.getBoundingClientRect();
  return [r.left, r.top, r.width, r.height, window.innerWidth, window.innerHeight].map((n) => Math.round(n)).join(",");
}

function reducedMotion(): boolean {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

const PAD = 6;
const CARD_H = 190;

export function Walkthrough({
  steps,
  onClose,
  onDone,
  doneLabel = "Done",
  title = "Tour",
}: {
  steps: GuideStep[];
  /** closed early: ✕, Escape, back, or the scrim */
  onClose: () => void;
  /** the last step's button */
  onDone?: () => void;
  doneLabel?: string;
  title?: string;
}) {
  /* the steps that have something to point at, decided once at open */
  const [live] = useState<GuideStep[]>(() => steps.filter((s) => targetOf(s) !== null));
  const [at, setAt] = useState(0);
  useCloseOnBack(onClose);

  const step = live[at];
  const box = useSyncExternalStore(subscribe, () => boxOf(step), () => "");

  /* bring the target into view each time the step changes — a DOM call, no state */
  useEffect(() => {
    if (!step) return;
    const el = targetOf(step);
    if (!el) return;
    const r = el.getBoundingClientRect();
    const fits = r.top >= 90 && r.bottom <= window.innerHeight - CARD_H - 24;
    if (!fits) el.scrollIntoView({ block: "center", behavior: reducedMotion() ? "auto" : "smooth" });
  }, [step]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const last = at >= live.length - 1;
  const finish = () => (onDone ? onDone() : onClose());

  const nums = box ? box.split(",").map(Number) : null;
  let ring: React.CSSProperties | null = null;
  let cardTop: number | null = null;
  if (nums) {
    const [l, t, w, h, , vh] = nums;
    ring = {
      position: "fixed",
      left: l - PAD,
      top: t - PAD,
      width: w + PAD * 2,
      height: h + PAD * 2,
      borderRadius: 16,
      boxShadow: "0 0 0 3px #5AC8FA, 0 0 0 9999px rgba(0,0,0,.55)",
      pointerEvents: "none",
      zIndex: 975,
    };
    const below = t + h + PAD + 12;
    cardTop = below + CARD_H < vh - 8 ? below : Math.max(12, t - PAD - 12 - CARD_H);
  }

  return (
    <Portal>
      {ring ? (
        <div aria-hidden="true" data-testid="guide-spotlight" style={ring} />
      ) : (
        <div aria-hidden="true" style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.55)", pointerEvents: "none", zIndex: 975 }} />
      )}
      <div
        role="dialog"
        aria-label={title}
        aria-modal="false"
        data-testid="guide-tour"
        style={{
          position: "fixed",
          left: "50%",
          transform: "translateX(-50%)",
          top: cardTop ?? undefined,
          bottom: cardTop === null ? "calc(24px + var(--dos-safe-bottom))" : undefined,
          width: "min(360px, calc(100vw - 32px))",
          boxSizing: "border-box",
          background: "var(--solid)",
          color: INK,
          border: "1.5px solid var(--el)",
          borderRadius: 20,
          padding: "14px 14px 12px",
          boxShadow: "0 18px 50px rgba(0,0,0,.35)",
          zIndex: 980,
          fontFamily: "inherit",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
          <span data-testid="guide-tour-count" style={{ fontSize: 10.5, fontWeight: 900, letterSpacing: 0.8, color: "var(--muted)", textTransform: "uppercase", flex: 1, minWidth: 0 }}>
            {live.length > 0 ? `Step ${at + 1} of ${live.length}` : title}
          </span>
          <button
            type="button"
            aria-label="Close the tour"
            onClick={onClose}
            style={{ width: 44, height: 44, margin: "-10px -8px -10px 0", borderRadius: 22, border: "none", background: "transparent", color: "var(--sub)", fontSize: 16, cursor: "pointer", fontFamily: "inherit" }}
          >
            ✕
          </button>
        </div>
        <div aria-live="polite" data-testid="guide-tour-text" style={{ fontSize: 14.5, fontWeight: 700, lineHeight: 1.4, minWidth: 0, overflowWrap: "anywhere" }}>
          {step ? step.text : "Nothing on this page to point at right now."}
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
          {at > 0 ? (
            <button
              type="button"
              data-testid="guide-tour-back"
              onClick={() => setAt((i) => Math.max(0, i - 1))}
              style={{ flex: 1, minHeight: 44, borderRadius: 14, border: "1.5px solid var(--el)", background: "var(--card)", color: INK, fontWeight: 800, fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}
            >
              Back
            </button>
          ) : null}
          <button
            type="button"
            data-testid={last ? "guide-tour-done" : "guide-tour-next"}
            onClick={() => (last ? finish() : setAt((i) => Math.min(live.length - 1, i + 1)))}
            style={{ flex: 1, minHeight: 44, borderRadius: 14, border: "none", background: INK, color: "var(--solid)", fontWeight: 900, fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}
          >
            {last ? doneLabel : "Next"}
          </button>
        </div>
      </div>
    </Portal>
  );
}
