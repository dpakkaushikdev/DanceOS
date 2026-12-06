"use client";

import { useState } from "react";
import { PeoplePicker } from "@/features/people/components/PeoplePicker";
import { invitePersonAction } from "@/features/staff/server-actions/staff";
import { SheetHandle, sheetBody, sheetWrap } from "@/features/businesses/components/biz-kit";
import { SUB } from "@/lib/design/tokens";
import { FORM_TITLE } from "@/components/ui/formTitle";
import { BTN_RESET } from "@/components/ui/buttonReset";
import type { InvitableRole } from "@/types/staff";

/** ADD TEAM MEMBERS — the Team desk's add sheet (moved out of `StaffDesk.tsx`,
 *  6 Dec 2026, so the desk file is the desk). The ROLE is chosen first, because
 *  it is what they are being asked to be; then the app's one people search asks
 *  them in one press (a name, a mobile number, or a scanned profile link, every
 *  row with its picture — R27).
 *
 *  ⚠ ONE WAY IN SINCE 20 SEP 2026 (the user: "Remove option to add by email and
 *  remove permission section just for labelling"). The email form that stood
 *  here behind a constant nothing could change is gone with the move; what it
 *  stood on — `invite_to_business`, `business_invites.email` and `/join/{code}` —
 *  STAYS, so an invite already sent can still be accepted (Rule 14). Somebody
 *  with no DanceOS account cannot be asked onto a team: the picker cannot find
 *  them by definition. */
export function TeamAddSheet({
  businessId,
  roles,
  exclude,
  run,
  onClose,
}: {
  businessId: string;
  /** the labels this profile hands out (`rolesFor`) */
  roles: ReadonlyArray<readonly [InvitableRole, string]>;
  /** you and everybody already on the team */
  exclude: string[];
  /** the desk's one runner — busy, the error line, the toast */
  run: (op: () => Promise<{ error: string | null }>, doneMsg: string | null) => Promise<boolean>;
  onClose: () => void;
}) {
  const [role, setRole] = useState<InvitableRole>(roles.some(([k]) => k === "trainer") ? "trainer" : (roles[0]?.[0] ?? "trainer"));
  return (
    <div onClick={onClose} style={sheetWrap}>
      <div
        role="dialog"
        aria-modal="true"
        /* the sheet answers to the same words as the button that opens it
           (20 Sep 2026) — the prototype's own `aria-label` at 18788 */
        aria-label="Add Team Members"
        onClick={(e) => e.stopPropagation()}
        style={sheetBody}
      >
        <SheetHandle />
        {/* ⚠ NOTHING UNDER THE HEADING (4 Oct 2026, the user) */}
        <b style={{ ...FORM_TITLE, marginBottom: 14 }}>Add Team Members</b>

        <div style={{ fontSize: 12, color: SUB, margin: "0 0 4px" }}>Role</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {roles.map(([k, word]) => {
            const on = role === k;
            return (
              <button
                type="button"
                key={k}
                aria-pressed={on}
                onClick={() => setRole(k)}
                style={{
                  ...BTN_RESET,
                  fontSize: 11.5,
                  fontWeight: 800,
                  padding: "7px 12px",
                  borderRadius: 999,
                  cursor: "pointer",
                  background: on ? "var(--text)" : "var(--card)",
                  color: on ? "var(--solid)" : SUB,
                  border: `1.5px solid ${on ? "var(--text)" : "var(--el)"}`,
                }}
              >
                {word}
              </button>
            );
          })}
        </div>
        <div style={{ margin: "14px 0 0" }} />

        <PeoplePicker
          ariaLabel="Search for somebody to add"
          exclude={exclude}
          pickLabel={(p) => `Ask ${p.fullName}`}
          onPick={async (p) => {
            const done = await run(() => invitePersonAction({ businessId, userId: p.id, role }), `📨 ${p.fullName} asked — they accept to join`);
            if (done) onClose();
          }}
        />
      </div>
    </div>
  );
}
