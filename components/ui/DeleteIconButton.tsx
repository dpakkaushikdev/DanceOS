"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DELETE_RED } from "@/components/ui/trash";
import { toolBtn } from "@/components/ui/ToolCard";

/** ONE DELETE, EVERYWHERE (12 Oct 2026, the user: "these types of delete in
 *  sections should look similar and should just be an icon and ask before
 *  deleting always").
 *
 *  A round trash icon in the danger red on the page's solid ground — the same
 *  36px control on a class page, a routine, a membership, an asset, a room, a
 *  student, a team member and a practice. Its accessible name is the act
 *  ("Delete Bollywood · Beginner"), so a screen reader hears what it does.
 *
 *  `DeleteIcon` is only the trigger, for a screen that already owns its question;
 *  `DeleteIconButton` carries the question itself, so a caller cannot forget to
 *  ask: `onConfirm` runs only after "Delete" is pressed in the dialog, and an
 *  error it returns is printed inside that dialog rather than lost. */

export { DELETE_RED };

/** ONE SIZE (18 Oct 2026, the user: "fix delete button on all cards or cards
 *  detail pages … make it consistent"): 36px everywhere — last on a card's
 *  action bar, top right in a detail page's head. Callers no longer pass a size. */
export const DELETE_SIZE = 36;

/** THE SAME DELETE, AT THE END OF A ROW (6 Dec 2026, the user's "yes" to the row
 *  removes in editors) — a style, a link, a contact, a person on a class: one
 *  thing in a list, so it keeps its own width instead of growing */
export const DELETE_IN_ROW: CSSProperties = { flex: "0 0 auto", minHeight: 32, padding: "6px 12px" };

/** ⚠⚠ A WORD, NOT A TRASH CAN (18 Oct 2026, the user: "delete and remove should
 *  just be delete button to not be trash can … it looks completly off right
 *  now"). A 36px-tall pill reading **Delete** in the danger red on a soft red
 *  wash — the same control everywhere, whether the act removes a room, a
 *  student or a team member. The accessible name still says WHAT goes
 *  ("Remove Studio A"), so every screen reader and locator keeps its meaning. */
export function DeleteIcon({
  label,
  onClick,
  disabled = false,
  testId,
  style,
  word = "Delete",
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  testId?: string;
  style?: CSSProperties;
  /** the visible word — "Delete" everywhere but a practice, which is called off */
  word?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      data-testid={testId}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      style={toolBtn("danger", DELETE_RED, {
        /* ⚠ AT THE BOTTOM, THE SHAPE OF EVERY OTHER BUTTON (6 Dec 2026, the user:
           "fix delete buttons everywhere" → "move to the bottom"): it shares the
           card's action row and grows like its neighbours, never a pill in a head */
        minHeight: DELETE_SIZE + 4,
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.5 : 1,
        ...style,
      })}
    >
      {word}
    </button>
  );
}

export function DeleteIconButton({
  label,
  title,
  body,
  goWord = "Delete",
  onConfirm,
  disabled,
  testId,
  style,
  word,
}: {
  label: string;
  word?: string;
  /** the question — "Delete this room?" */
  title: string;
  body?: ReactNode;
  goWord?: string;
  /** the removal; return an error sentence to keep the dialog open with it */
  onConfirm: () => Promise<string | null | void> | string | null | void;
  disabled?: boolean;
  testId?: string;
  style?: CSSProperties;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <>
      <DeleteIcon
        label={label}
        testId={testId}
        style={style}
        word={word}
        disabled={disabled || busy}
        onClick={() => {
          setErr(null);
          setOpen(true);
        }}
      />
      {open ? (
        <ConfirmDialog
          title={title}
          body={body}
          goWord={goWord}
          busy={busy}
          err={err}
          onKeep={() => (busy ? undefined : setOpen(false))}
          onGo={async () => {
            if (busy) return;
            setBusy(true);
            setErr(null);
            const out = await onConfirm();
            setBusy(false);
            if (typeof out === "string" && out) {
              setErr(out);
              return;
            }
            setOpen(false);
          }}
        />
      ) : null}
    </>
  );
}
