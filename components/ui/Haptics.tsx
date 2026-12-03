"use client";

import { useEffect } from "react";

/** A TAP THAT IS FELT (12 Oct 2026, the user: "make the app haptic for all
 *  clicks toggles everything"), and since 19 Oct 2026 ("make haptics better") a
 *  small VOCABULARY rather than one buzz for everything:
 *
 *  - light   — a link or a plain button: you moved somewhere
 *  - firm    — a switch, a tab, a checkbox, a radio, a chip, a fold: you changed
 *              a state
 *  - heavy   — Delete, Remove, Void, Call off, Log out: a double pulse, so a
 *              destructive press never feels like any other
 *  - success — a toast (`role="status"`) appearing: something went through
 *  - warning — an error (`role="alert"`) appearing: something did not
 *
 *  ONE listener for the whole app, in the capture phase, so no component has to
 *  remember to ask for it. Anything can also ask directly:
 *  `window.dispatchEvent(new CustomEvent("dos:haptic", { detail: "success" }))`.
 *
 *  ⚠ TWO ENGINES, because the platforms disagree. Android's browsers (and the
 *  installed TWA) answer `navigator.vibrate` — and 8 ms, the old value, is under
 *  what many phone motors can even spin up to, which is why taps often were not
 *  felt; the durations below are what a cheap motor actually renders. iOS Safari
 *  has no vibrate at all, and since iOS 18 the ONE thing that fires the Taptic
 *  Engine from a page is toggling a native `<input type="checkbox" switch>` inside
 *  the user's own gesture — so iOS gets one crisp tick per press, and the success
 *  and warning patterns (which arrive after the gesture) are Android's alone.
 *  A laptop silently does nothing, which is the right answer.
 *
 *  ⚠ The hidden label's own click bubbles through this same listener, so a flag
 *  stops it ticking itself; and two ticks closer than 35 ms collapse into one, so
 *  a press that lands on a label AND its control is felt once. */

type Kind = "light" | "firm" | "heavy" | "success" | "warning";

/* 29 Nov 2026: light 12 → 15 and firm 20 → 25 — on the budget Android motors
   the pilots carry, 12 ms was still often below spin-up, so a plain tap read as
   nothing at all. */
const PATTERN: Record<Kind, number | number[]> = {
  light: 15,
  firm: 25,
  heavy: [22, 55, 30],
  success: [14, 70, 22],
  warning: [32, 60, 32],
};

const CONTROL = 'button, a[href], [role="button"], [role="switch"], [role="tab"], [role="option"], [role="menuitem"], [role="radio"], [role="checkbox"], input[type="checkbox"], input[type="radio"], select, summary, label';
const STATEFUL = '[role="switch"], [role="tab"], [role="option"], [role="radio"], [role="checkbox"], input[type="checkbox"], input[type="radio"], summary, [aria-pressed]';
const DANGER_WORDS = /\b(delete|remove|void|call off|cancel booking|withdraw|log out|sign out|decline|reject)\b/i;

/** ⚠ the iOS engine toggles a real checkbox, and doing that could move the focus
 *  — and the keyboard — off the field somebody is typing in. Until 29 Nov 2026
 *  that was answered by NOT ticking while a field had focus, and since iOS does
 *  not move focus to a pressed button, the press after typing (Save, Send, Next)
 *  was never felt — on exactly the presses that matter most. Now the field is
 *  remembered and handed its focus back in the same synchronous turn, which is
 *  still inside the user's gesture, so the keyboard never drops. */
const typingField = (): HTMLElement | null => {
  const a = document.activeElement;
  if (a instanceof HTMLTextAreaElement) return a;
  if (a instanceof HTMLInputElement && !["checkbox", "radio", "button", "submit"].includes(a.type)) return a;
  if (a instanceof HTMLElement && a.isContentEditable) return a;
  return null;
};

const kindOf = (el: Element): Kind => {
  const words = `${el.getAttribute("aria-label") ?? ""} ${(el.textContent ?? "").slice(0, 60)}`;
  if (DANGER_WORDS.test(words)) return "heavy";
  if (el.matches(STATEFUL)) return "firm";
  return "light";
};

export function Haptics() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    const canVibrate = typeof navigator.vibrate === "function";
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    let label: HTMLLabelElement | null = null;
    if (!canVibrate) {
      label = document.createElement("label");
      label.setAttribute("aria-hidden", "true");
      label.style.cssText = "position:fixed;left:-9999px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.setAttribute("switch", "");
      input.tabIndex = -1;
      label.appendChild(input);
      document.body.appendChild(label);
    }
    let self = false;
    let last = 0;
    let lastResult = 0;

    const fire = (kind: Kind, inGesture: boolean) => {
      try {
        if (canVibrate) {
          /* reduced motion keeps a single short tick and drops the patterns */
          navigator.vibrate(reduced ? 12 : PATTERN[kind]);
        } else if (label && inGesture) {
          const field = typingField();
          self = true;
          label.click();
          self = false;
          if (field && document.activeElement !== field) field.focus({ preventScroll: true });
        }
      } catch {
        self = false;
      }
    };

    const onClick = (e: MouseEvent) => {
      if (self || !e.isTrusted) return;
      const target = e.target as Element | null;
      if (!target || typeof target.closest !== "function") return;
      const el = target.closest(CONTROL);
      if (!el || (el as HTMLButtonElement).disabled || el.getAttribute("aria-disabled") === "true") return;
      const now = performance.now();
      if (now - last < 35) return;
      last = now;
      fire(kindOf(el), true);
    };

    /* a toast or an error arriving is felt — once per 600 ms, and never in the
       same breath as the press that caused it (the press has already ticked) */
    const result = (kind: Kind) => {
      const now = performance.now();
      /* ⚠ only a RESULT of a press is felt (3 Dec 2026): a status line that
         simply renders with a page also lands here, and buzzed on page load —
         and before the first tap Chrome refuses `vibrate` with a console error.
         `last` is 0 until somebody presses something. */
      if (last === 0 || now - last > 8000) return;
      if (now - lastResult < 600 || now - last < 120) return;
      lastResult = now;
      fire(kind, false);
    };
    const observer = new MutationObserver((records) => {
      for (const r of records) {
        for (const n of Array.from(r.addedNodes)) {
          if (!(n instanceof HTMLElement)) continue;
          const hit = n.matches('[role="alert"], [role="status"]') ? n : n.querySelector('[role="alert"], [role="status"]');
          if (!hit || !(hit.textContent ?? "").trim()) continue;
          result(hit.getAttribute("role") === "alert" ? "warning" : "success");
          return;
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });

    const onAsk = (e: Event) => {
      const kind = (e as CustomEvent<Kind>).detail;
      if (kind && kind in PATTERN) fire(kind, false);
    };

    document.addEventListener("click", onClick, true);
    window.addEventListener("dos:haptic", onAsk);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("dos:haptic", onAsk);
      observer.disconnect();
      label?.remove();
    };
  }, []);
  return null;
}
