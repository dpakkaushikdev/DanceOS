"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "@/components/ui/Toast";
import { toolBtn } from "@/components/ui/ToolCard";
import { DOS_TOOLS } from "@/features/businesses/components/biz-kit";
import { MembershipScopeFields, type ScopeTeamMember } from "@/features/memberships/components/MembershipScopeFields";
import { setMembershipScopeAction } from "@/features/memberships/server-actions/memberships";

/** EDIT WHAT A MEMBERSHIP COVERS — the details page's owner-only door (30 Nov
 *  2026). The same two fields Add Membership asks; empty means any. ⚠ The scope
 *  is copied onto a pass at PURCHASE, so a change here reaches passes bought
 *  from now on — passes already held keep what they were sold with. */
export function MembershipScopeEditor({
  membershipId,
  businessId,
  styles: initialStyles,
  facultyIds: initialFaculty,
  team,
}: {
  membershipId: string;
  businessId: string;
  styles: string[];
  facultyIds: string[];
  team: ScopeTeamMember[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [styles, setStyles] = useState<string[]>(initialStyles);
  const [facultyIds, setFacultyIds] = useState<string[]>(initialFaculty);
  const [pending, start] = useTransition();
  const tint = DOS_TOOLS.memberships.c;

  const save = () =>
    start(async () => {
      const out = await setMembershipScopeAction({ membershipId, businessId, styles, facultyIds });
      if (out.error) return toast.error(out.error);
      toast("Saved — passes bought from now on carry it");
      setOpen(false);
      router.refresh();
    });

  if (!open) {
    return (
      <button type="button" data-testid="membership-scope-edit" onClick={() => setOpen(true)} style={{ ...toolBtn("secondary", tint), minHeight: 44, marginTop: 10, width: "100%" }}>
        Edit what it covers
      </button>
    );
  }
  return (
    <div data-testid="membership-scope-editor" style={{ marginTop: 12, minWidth: 0 }}>
      <MembershipScopeFields styles={styles} facultyIds={facultyIds} team={team} onStyles={setStyles} onFaculty={setFacultyIds} />
      <div style={{ fontSize: 11.5, color: "var(--sub)", margin: "2px 0 10px" }}>Passes already bought keep what they were sold with.</div>
      <div style={{ display: "flex", gap: 8 }}>
        <button
          type="button"
          onClick={() => {
            setStyles(initialStyles);
            setFacultyIds(initialFaculty);
            setOpen(false);
          }}
          style={{ ...toolBtn("secondary", tint), minHeight: 44, flex: 1 }}
        >
          Cancel
        </button>
        <button type="button" data-testid="membership-scope-save" disabled={pending} onClick={save} style={{ ...toolBtn("primary", tint), minHeight: 44, flex: 1 }}>
          {pending ? "Saving…" : "Save"}
        </button>
      </div>
    </div>
  );
}
