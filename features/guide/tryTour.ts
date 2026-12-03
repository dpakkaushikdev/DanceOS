/** The signed-out "Try the app" tour's progress (30 Nov 2026).
 *
 *  It lives in localStorage — a stranger has no account to keep it on — and
 *  every read and write is wrapped, because a private window, a blocked store or
 *  a preview can throw. Nothing here is load-bearing: a tour that loses its place
 *  simply does not show. A plain module so the welcome screen and the chrome
 *  share one key. Stages: "discover" → "class" → "done". */

export const TRY_KEY = "dos_try_tour";
export type TryStage = "discover" | "class" | "done";

const listeners = new Set<() => void>();

export function readTry(): TryStage | null {
  try {
    const v = window.localStorage.getItem(TRY_KEY);
    return v === "discover" || v === "class" || v === "done" ? v : null;
  } catch {
    return null;
  }
}

export function writeTry(v: TryStage | null): void {
  try {
    if (v === null) window.localStorage.removeItem(TRY_KEY);
    else window.localStorage.setItem(TRY_KEY, v);
  } catch {
    /* no store: the tour just will not remember */
  }
  listeners.forEach((f) => f());
}

export function subscribeTry(cb: () => void): () => void {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}
