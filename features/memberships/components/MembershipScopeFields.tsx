"use client";

import Image from "next/image";
import { DosStyleMultiPicker } from "@/components/ui/DosStyleKit";
import { FORM_LABEL } from "@/components/ui/FormPage";
import { photoUrl } from "@/lib/media/photo";
import { DOS_TOOLS } from "@/features/businesses/components/biz-kit";
import { SUB } from "@/lib/design/tokens";

/** WHAT A MEMBERSHIP COVERS — the two optional fields (30 Nov 2026), shared by
 *  Add Membership and the details page's Edit so the two cannot drift.
 *
 *  DANCE STYLES — the app's one multi-picker; nothing picked means any style.
 *  FACULTY — the studio's own team, one toggle per person with their face; none
 *  picked means any teacher. When BOTH are set a class must match both: its
 *  style AND its teacher (the database's rule, `passes_for_session`). */

export interface ScopeTeamMember {
  userId: string;
  name: string;
  avatarPath: string | null;
}

const initials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

export function MembershipScopeFields({
  styles,
  facultyIds,
  team,
  onStyles,
  onFaculty,
}: {
  styles: string[];
  facultyIds: string[];
  team: ScopeTeamMember[];
  onStyles: (next: string[]) => void;
  onFaculty: (next: string[]) => void;
}) {
  const tint = DOS_TOOLS.memberships.c;
  const toggle = (id: string) => onFaculty(facultyIds.includes(id) ? facultyIds.filter((x) => x !== id) : [...facultyIds, id]);

  return (
    <>
      <div style={FORM_LABEL}>DANCE STYLES</div>
      <div data-testid="membership-scope-styles">
        <DosStyleMultiPicker value={styles} onChange={onStyles} ariaLabel="Add a dance style to this membership" />
      </div>
      <div style={{ fontSize: 11.5, color: SUB, margin: "4px 0 10px" }}>{styles.length === 0 ? "None picked — any style" : `Only ${styles.join(", ")}`}</div>

      <div style={FORM_LABEL}>FACULTY</div>
      {team.length === 0 ? (
        <div style={{ fontSize: 12, color: SUB, marginBottom: 10 }}>Nobody on the team yet — any teacher.</div>
      ) : (
        <div role="group" aria-label="Faculty" data-testid="membership-scope-faculty" style={{ display: "flex", flexWrap: "wrap", gap: 7, marginBottom: 4 }}>
          {team.map((m) => {
            const on = facultyIds.includes(m.userId);
            const pic = photoUrl(m.avatarPath);
            return (
              <button
                key={m.userId}
                type="button"
                aria-pressed={on}
                aria-label={`${m.name}${on ? " — chosen" : ""}`}
                onClick={() => toggle(m.userId)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 7,
                  minHeight: 44,
                  maxWidth: "100%",
                  padding: "5px 12px 5px 5px",
                  borderRadius: 999,
                  cursor: "pointer",
                  fontFamily: "inherit",
                  border: `1.5px solid ${on ? tint : "var(--el)"}`,
                  background: on ? `${tint}22` : "var(--card)",
                  color: "var(--text)",
                }}
              >
                <span
                  aria-hidden
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: "30%",
                    overflow: "hidden",
                    flexShrink: 0,
                    display: "grid",
                    placeItems: "center",
                    background: tint,
                    color: "#fff",
                    fontSize: 11,
                    fontWeight: 900,
                  }}
                >
                  {pic ? <Image src={pic} alt="" width={32} height={32} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} /> : initials(m.name)}
                </span>
                <span style={{ fontSize: 13, fontWeight: 800, minWidth: 0, overflowWrap: "anywhere", textAlign: "left" }}>{m.name}</span>
                {on ? <span aria-hidden style={{ fontSize: 12, fontWeight: 900, color: tint }}>✓</span> : null}
              </button>
            );
          })}
        </div>
      )}
      <div style={{ fontSize: 11.5, color: SUB, margin: "4px 0 10px" }}>
        {facultyIds.length === 0 ? "None picked — any teacher" : `${facultyIds.length} chosen${styles.length > 0 ? " · a class must match a style AND a teacher" : ""}`}
      </div>
    </>
  );
}
