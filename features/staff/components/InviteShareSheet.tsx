"use client";

import { useSyncExternalStore } from "react";
import { QRBlock } from "@/components/ui/QRBlock";
import { CENTER_CARD, CENTER_SCRIM } from "@/components/ui/centerModal";
import { toast } from "@/components/ui/Toast";
import { SUB } from "@/lib/design/tokens";
import { FORM_TITLE } from "@/components/ui/formTitle";
import { BTN_RESET } from "@/components/ui/buttonReset";
import { MEMBER_ROLE_WORD, type BusinessInvite } from "@/types/staff";

/** THE INVITE, SHOWN — the QR the prototype promised: hold it up, or send the
 *  link (moved out of `StaffDesk.tsx`, 6 Dec 2026, so the desk file is the desk).
 *  Centred, like every QR (2 Oct 2026). Either way the person signs in as the
 *  address the invite names to accept — a link that reaches the wrong person
 *  cannot join the business. */

const DOS_MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace';

/* the page's own origin, read the sanctioned way (no impure render access) —
   the same pattern ShareSheet uses for the booking link */
const subscribeNever = () => () => {};
const readOrigin = () => window.location.origin;
const readServerOrigin = () => "";

export function InviteShareSheet({ invite, onClose }: { invite: BusinessInvite; onClose: () => void }) {
  const origin = useSyncExternalStore(subscribeNever, readOrigin, readServerOrigin);
  const link = `${origin}/join/${invite.code}`;
  const pill = { ...BTN_RESET, flex: 1, textAlign: "center" as const, padding: "12px", borderRadius: 999, fontSize: 12.5, cursor: "pointer" };
  return (
    <div onClick={onClose} style={CENTER_SCRIM}>
      <div role="dialog" aria-modal="true" aria-label={`Invite for ${invite.name}`} onClick={(e) => e.stopPropagation()} style={{ ...CENTER_CARD, textAlign: "center" }}>
        <b style={FORM_TITLE}>{invite.name}</b>
        <div style={{ fontSize: 11.5, color: SUB, margin: "3px 0 14px" }}>
          Invited as {MEMBER_ROLE_WORD[invite.memberRole].toLowerCase()} · {invite.email}
        </div>
        <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}>
          <QRBlock code={link} size={168} label="Invite code" />
        </div>
        <div style={{ background: "var(--card)", border: "1.5px solid var(--el)", borderRadius: 12, padding: "10px 12px", fontSize: 11, fontFamily: DOS_MONO, color: SUB, wordBreak: "break-all", marginBottom: 10 }}>{link}</div>
        <div style={{ fontSize: 10.5, color: "var(--muted)", lineHeight: 1.55, marginBottom: 14 }}>
          Show the square or send the link. Either way they sign in as <b style={{ color: SUB }}>{invite.email}</b> to accept — a link that reaches the wrong person cannot join your business.
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            aria-label="Copy invite link"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link);
                toast("Link copied");
              } catch {
                toast.error("Could not copy — press and hold the link");
              }
            }}
            style={{ ...pill, background: "var(--card)", border: "1.5px solid var(--el)", fontWeight: 800, color: "var(--text)" }}
          >
            Copy link
          </button>
          <button type="button" onClick={onClose} style={{ ...pill, background: "var(--text)", color: "var(--solid)", fontWeight: 900 }}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
