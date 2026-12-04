"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { toolBtn } from "@/components/ui/ToolCard";
import { removeCrewMemberAction } from "@/features/crews/server-actions/crews";

/** LEAVE A CREW YOURSELF (4 Dec 2026) — the crew twin of `LeaveTeamButton`.
 *  `remove_crew_member` already lets a member remove their own seat (and refuses
 *  the leader, who must hand the crew over first), so this is the door only. */
export function LeaveCrewButton({ memberId, crewId, name }: { memberId: string; crewId: string; name: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <>
      <button
        type="button"
        data-testid="crew-leave"
        aria-label={`Leave ${name}`}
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
          body="You come off the crew. To come back the leader asks you again."
          goWord="Leave"
          busy={busy}
          err={err}
          onKeep={() => setOpen(false)}
          onGo={async () => {
            setBusy(true);
            const res = await removeCrewMemberAction({ memberId, crewId });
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
