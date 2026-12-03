"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { toolBtn } from "@/components/ui/ToolCard";
import { invitePersonAction } from "@/features/staff/server-actions/staff";

/** INVITE A GUEST ONTO THE TEAM (4 Dec 2026). A guest who keeps coming back is
 *  asked the ordinary way — `invite_person_to_business`, the person says yes from
 *  their own Team page. The seat follows what they did here: a guest artist is
 *  asked as Faculty on a studio, an outside assistant (or anybody on an artist
 *  page, whose list has no Faculty) as an Assistant. The owner's alone; the
 *  database refuses anybody else. */
export function GuestInviteButton({
  businessId,
  businessType,
  userId,
  name,
  word,
  asked,
  tint,
}: {
  businessId: string;
  businessType: "studio" | "artist_page";
  userId: string;
  name: string;
  word: string;
  asked: boolean;
  tint: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [sent, setSent] = useState(asked);
  const role = businessType === "studio" && word === "Guest artist" ? "trainer" : "assistant";
  const roleWord = role === "trainer" ? "Faculty" : "an Assistant";

  if (sent) {
    return (
      <span data-testid="guest-card-asked" style={{ ...toolBtn("tinted", tint), pointerEvents: "auto", cursor: "default" }}>
        Asked to join
      </span>
    );
  }
  return (
    <>
      <button
        type="button"
        data-testid="guest-card-invite"
        aria-label={`Invite ${name} to the team`}
        onClick={() => {
          setErr(null);
          setOpen(true);
        }}
        style={{ ...toolBtn("tinted", tint), pointerEvents: "auto" }}
      >
        Invite to team
      </button>
      {open ? (
        <ConfirmDialog
          title={`Invite ${name} to the team?`}
          body={`They are asked to join as ${roleWord} and say yes from their own Team page. You can change the seat later.`}
          goWord="Invite"
          tone="go"
          busy={busy}
          err={err}
          onKeep={() => setOpen(false)}
          onGo={async () => {
            setBusy(true);
            const res = await invitePersonAction({ businessId, userId, role });
            setBusy(false);
            if (res.error) {
              setErr(res.error);
              return;
            }
            setOpen(false);
            setSent(true);
            router.refresh();
          }}
        />
      ) : null}
    </>
  );
}
