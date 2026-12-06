"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { DragList } from "@/components/ui/DragList";
import { DELETE_IN_ROW, DeleteIcon } from "@/components/ui/DeleteIconButton";
import { toast } from "@/components/ui/Toast";
import { ToolGlyph } from "@/features/home/components/tool-grid";
import { setToolOrderAction } from "@/features/home/server-actions/toolOrder";
import { NONE, pulseCatalogue, pulseLayoutKey, pulseShown, type PulseKind, type PulseShortcut } from "@/features/pulse/pulseShortcuts";

/** QUICK ADD ON PULSE (29 Nov 2026) — the add buttons as shortcuts, arranged
 *  the way the drawer's tools are: Edit opens a list you drag, take a shortcut
 *  off, put one back, or Reset. Saved on the account through `set_my_layout`
 *  under `pulse:user` / `pulse:artist` (see `pulseShortcuts.ts` for why the
 *  stored list is authoritative here).
 *
 *  ⚠ Every change saves at once (one whole order — the door is atomic); a
 *  refused save puts the list back and says so. */

const pill = (active: boolean): React.CSSProperties => ({
  background: active ? "var(--text)" : "transparent",
  color: active ? "var(--solid)" : "var(--text)",
  border: "1.5px solid var(--el)",
  borderRadius: 999,
  padding: "5px 12px",
  fontSize: 11,
  fontWeight: 900,
  cursor: "pointer",
  fontFamily: "inherit",
  WebkitTapHighlightColor: "transparent",
});

export function PulseShortcuts({ kind, stored, pageId = null }: { kind: PulseKind; stored: string[] | null; pageId?: string | null }) {
  const [keys, setKeys] = useState<string[]>(() => pulseShown(kind, stored, pageId).map((s) => s.k));
  const [editing, setEditing] = useState(false);
  const [pending, start] = useTransition();

  const all = pulseCatalogue(kind, pageId);
  const byKey = new Map(all.map((s) => [s.k, s]));
  const shown = keys.map((k) => byKey.get(k)).filter((s): s is PulseShortcut => Boolean(s));
  const hidden = all.filter((s) => !keys.includes(s.k));

  const save = (next: string[], order: string[]) => {
    const prev = keys;
    setKeys(next);
    start(async () => {
      const res = await setToolOrderAction({ key: pulseLayoutKey(kind), order });
      if (res.error) {
        setKeys(prev);
        toast.error("Could not save your shortcuts — try again.");
      }
    });
  };
  const store = (next: string[]) => save(next, next.length === 0 ? [NONE] : next);
  const reset = () => save(all.map((s) => s.k), []);

  return (
    <div data-testid="pulse-shortcuts">
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 8 }}>
        <div style={{ fontSize: 9.5, fontWeight: 900, letterSpacing: 1.2, color: "var(--muted)", textTransform: "uppercase" }}>Quick add</div>
        <button type="button" data-testid="pulse-shortcuts-edit" aria-pressed={editing} onClick={() => setEditing((e) => !e)} style={pill(editing)}>
          {editing ? "Done" : "Edit"}
        </button>
      </div>

      {editing ? (
        <div role="group" aria-label="Arrange shortcuts" data-testid="pulse-shortcuts-editing">
          {shown.length > 0 ? (
            <DragList
              items={shown}
              keyOf={(s) => s.k}
              nameOf={(s) => s.name}
              gap={4}
              onReorder={(next) => store(next.map((s) => s.k))}
              render={(s, grip, dragging) => (
                <div
                  data-testid="pulse-shortcut-row"
                  data-shortcut={s.k}
                  style={{ display: "flex", alignItems: "center", gap: 10, padding: "3px 0 3px 8px", borderRadius: 14, background: dragging ? "var(--card)" : "var(--el)", border: "1.5px solid var(--el)", color: "var(--text)" }}
                >
                  <ToolGlyph k={s.glyph} c={s.c} size={32} />
                  <span style={{ flex: 1, minWidth: 0, fontSize: 13.5, fontWeight: 900 }}>Add {s.name}</span>
                  {/* ⚠ THE APP'S ONE DELETE LOOK (6 Dec 2026) — without a question:
                      a shortcut taken off waits just below to be put back */}
                  <DeleteIcon label={`Remove the ${s.name} shortcut`} word="Remove" style={DELETE_IN_ROW} onClick={() => store(keys.filter((k) => k !== s.k))} />
                  {grip}
                </div>
              )}
            />
          ) : (
            <p style={{ margin: "4px 2px", fontSize: 12, color: "var(--sub)" }}>No shortcuts on Pulse.</p>
          )}
          {hidden.length > 0 ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
              {hidden.map((s) => (
                <button
                  key={s.k}
                  type="button"
                  data-testid="pulse-shortcut-add-back"
                  aria-label={`Put back the ${s.name} shortcut`}
                  onClick={() => store([...keys, s.k])}
                  style={{ ...pill(false), display: "inline-flex", alignItems: "center", gap: 6 }}
                >
                  ＋ {s.name}
                </button>
              ))}
            </div>
          ) : null}
          <div style={{ marginTop: 10 }}>
            <button type="button" data-testid="pulse-shortcuts-reset" onClick={reset} disabled={pending} style={pill(false)}>
              {pending ? "Saving…" : "Reset to default"}
            </button>
          </div>
        </div>
      ) : shown.length > 0 ? (
        <nav aria-label="Quick add" style={{ display: "grid", gridTemplateColumns: `repeat(${Math.min(shown.length, 3)}, 1fr)`, gap: 8 }}>
          {shown.map((s) => (
            <Link
              key={s.k}
              href={s.href}
              data-testid="pulse-shortcut"
              data-shortcut={s.k}
              style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, padding: "10px 6px", borderRadius: 14, background: "var(--card)", border: "1.5px solid var(--el)", color: "var(--text)", textDecoration: "none", minWidth: 0 }}
            >
              <ToolGlyph k={s.glyph} c={s.c} size={34} />
              <span style={{ fontSize: 12, fontWeight: 900, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "100%" }}>Add {s.name}</span>
            </Link>
          ))}
        </nav>
      ) : (
        <p style={{ margin: 0, fontSize: 12, color: "var(--sub)" }}>No shortcuts — press Edit to put some back.</p>
      )}
    </div>
  );
}
