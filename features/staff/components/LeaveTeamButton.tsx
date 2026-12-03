"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { toolBtn } from "@/components/ui/ToolCard";
import { leaveBusinessAction } from "@/features/staff/server-actions/staff";

/** LEAVE A TEAM YOURSELF (4 Dec 2026). Until today only the owner could end a
 *  seat; now the person on it can, from /team. Asks first, says what goes with
 *  the seat, and the owners are told by the database. */
export function LeaveTeamButton({ businessId, name }: { businessId: string; name: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <>
      <button
        type="button"
        data-testid="other-team-leave"
        aria-label={`Leave ${name}'s team`}
        onClick={() => {
          setErr(null);
          setOpen(true);
        }}
        style={{ ...toolBtn("danger", "#DC2626"), pointerEvents: "auto" }}
      >
        Leave
      </button>
      {open ? (
        <ConfirmDialog
          title={`Leave ${name}?`}
          body="You come off the team and off its classes. They are told. To come back they ask you again."
          goWord="Leave"
          busy={busy}
          err={err}
          onKeep={() => setOpen(false)}
          onGo={async () => {
            setBusy(true);
            const res = await leaveBusinessAction({ businessId });
            setBusy(false);
            if (res.error) {
              setErr(res.error);
              return;
            }
            setOpen(false);
            router.refresh();
          }}
        />
      ) : null}
    </>
  );
}
