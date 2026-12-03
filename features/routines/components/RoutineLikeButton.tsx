"use client";

import Link from "next/link";
import { useState, useTransition, type CSSProperties } from "react";
import { setRoutineLikeAction } from "@/features/routines/server-actions/routines";
import { toast } from "@/components/ui/Toast";

/** THE HEART UNDER A ROUTINE (3 Dec 2026, the user: "can we also option to like
 *  the routines"). Optimistic: the count moves on the press and is put back if
 *  the database refuses, with its words in a toast. Signed out, it is a door to
 *  sign in. The OWNER sees the count and no control — the database refuses a like
 *  of your own, so offering it would be a press that can only fail. */

const HEART = "M12 20.5s-7.5-4.6-9.6-9.2C.9 8 2.7 4.5 6.2 4.5c2.1 0 3.4 1.1 4.1 2.2.3.5 1.1.5 1.4 0 .7-1.1 2-2.2 4.1-2.2 3.5 0 5.3 3.5 3.8 6.8-2.1 4.6-9.6 9.2-9.6 9.2z";

function Heart({ on, size }: { on: boolean; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill={on ? "#F43F5E" : "none"} stroke={on ? "#F43F5E" : "currentColor"} strokeWidth="2" strokeLinejoin="round">
      <path d={HEART} />
    </svg>
  );
}

export function RoutineLikeButton({
  routineId,
  title,
  count,
  liked,
  signedIn,
  isOwner = false,
  compact = false,
}: {
  routineId: string;
  title: string;
  count: number;
  liked: boolean;
  signedIn: boolean;
  isOwner?: boolean;
  compact?: boolean;
}) {
  const [state, setState] = useState({ count, liked });
  const [pending, start] = useTransition();
  const size = compact ? 16 : 18;
  const box: CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
    flexShrink: 0,
    minHeight: compact ? 30 : 36,
    padding: compact ? "0 6px" : "0 10px",
    borderRadius: 999,
    border: compact ? "none" : "1.5px solid var(--el)",
    background: compact ? "transparent" : "var(--card)",
    color: "var(--sub)",
    fontSize: compact ? 12 : 13,
    fontWeight: 800,
    textDecoration: "none",
    cursor: "pointer",
  };
  const figure = state.count > 0 ? <span>{state.count}</span> : null;

  if (isOwner) {
    return (
      <span data-testid="routine-likes" aria-label={`${state.count} ${state.count === 1 ? "like" : "likes"}`} style={{ ...box, cursor: "default" }}>
        <Heart on={false} size={size} />
        {figure ?? <span>0</span>}
      </span>
    );
  }
  if (!signedIn) {
    return (
      <Link href="/login" data-testid="routine-like" aria-label={`Sign in to like ${title}`} style={box}>
        <Heart on={false} size={size} />
        {figure}
      </Link>
    );
  }
  const press = () => {
    const next = !state.liked;
    const before = state;
    setState({ liked: next, count: Math.max(0, state.count + (next ? 1 : -1)) });
    start(async () => {
      const res = await setRoutineLikeAction({ routineId, on: next });
      if (res.error) {
        setState(before);
        toast.error(res.error);
      }
    });
  };
  return (
    <button
      type="button"
      data-testid="routine-like"
      aria-pressed={state.liked}
      aria-label={state.liked ? `Unlike ${title}` : `Like ${title}`}
      disabled={pending}
      onClick={(e) => {
        e.stopPropagation();
        press();
      }}
      style={{ ...box, font: "inherit", fontSize: box.fontSize, fontWeight: 800 }}
    >
      <Heart on={state.liked} size={size} />
      {figure}
    </button>
  );
}
