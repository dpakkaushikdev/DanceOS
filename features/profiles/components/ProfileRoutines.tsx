import Link from "next/link";
import type { CSSProperties } from "react";
import { InvertedPanel } from "@/components/ui/InvertedPanel";
import { inkOn } from "@/components/ui/ToolCard";
import { ShelfHead } from "@/features/discovery/components/discover-kit";
import { RoutineMediaButton } from "@/features/routines/components/routine-kit";
import { dosStyleColor } from "@/lib/constants/styles";
import { DOS_DISPLAY } from "@/lib/design/tokens";
import { photoUrl } from "@/lib/media/photo";
import type { Routine } from "@/repositories/routines";

/** ROUTINES — THE SECTION UNDER CONNECTIONS (29 Nov 2026, the user: "routines
 *  created by user/artist should be visible on their profile as a new section
 *  below connections").
 *
 *  The same squircle Connections stands in, one card per routine in the shape the
 *  class page already draws (`ClassRoutines`): the name, its style, and the song
 *  and the video as the Routines tool's buttons. The owner's cards open the
 *  routine's own page (its usage is theirs alone) and a draft says so; a
 *  visitor's are the song and the video and nothing else. Nothing is drawn when
 *  there is nothing — an empty shelf would read as a measured zero. */

const card: CSSProperties = { border: "1.5px solid var(--el)", borderRadius: 16, overflow: "hidden", background: "var(--card)" };

export function ProfileRoutines({ routines, isMe }: { routines: Routine[]; isMe: boolean }) {
  if (routines.length === 0) return null;
  return (
    <InvertedPanel ground="page" testId="profile-routines">
      <ShelfHead title="Routines" count={routines.length} margin="0 0 12px" />
      <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
        {routines.map((r) => {
          const col = dosStyleColor(r.style);
          const songHref = r.songUrl ? (r.songIsFile ? photoUrl(r.songUrl) : r.songUrl) : null;
          const head = (
            <>
              <span aria-hidden="true" style={{ width: 40, height: 40, flexShrink: 0, borderRadius: 12, background: `linear-gradient(135deg, ${col}, ${col}99)`, color: inkOn(col), display: "flex", alignItems: "center", justifyContent: "center" }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 18V5l11-2v13" />
                  <circle cx="6" cy="18" r="3" />
                  <circle cx="17" cy="16" r="3" />
                </svg>
              </span>
              <span style={{ flex: 1, minWidth: 0, display: "block" }}>
                <span style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", overflowWrap: "anywhere", fontFamily: DOS_DISPLAY, fontSize: 15.5, fontWeight: 800, letterSpacing: -0.3, lineHeight: 1.2, color: "var(--text)" }}>{r.title}</span>
                <span style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4 }}>
                  <span style={{ fontSize: 10, fontWeight: 800, color: col, background: `${col}1f`, borderRadius: 999, padding: "2px 8px" }}>{r.style}</span>
                  {isMe && r.status === "draft" ? <span style={{ fontSize: 9.5, fontWeight: 900, letterSpacing: 0.6, color: "var(--muted)", border: "1.5px solid var(--el)", borderRadius: 999, padding: "1px 7px" }}>DRAFT</span> : null}
                </span>
              </span>
              {isMe ? <span aria-hidden="true" style={{ color: "var(--muted)", fontSize: 14, fontWeight: 900 }}>›</span> : null}
            </>
          );
          const headStyle: CSSProperties = { display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", background: `linear-gradient(135deg, ${col}1a, transparent 72%)`, color: "inherit", textDecoration: "none" };
          return (
            <div key={r.id} data-testid="profile-routine" style={card}>
              {isMe ? (
                <Link href={`/routines/${r.id}`} aria-label={`Open ${r.title}`} style={headStyle}>
                  {head}
                </Link>
              ) : (
                <div style={headStyle}>{head}</div>
              )}
              {songHref || r.videoUrl ? (
                <div style={{ display: "flex", gap: 8, padding: "9px 12px 11px", borderTop: "1.5px solid var(--el)" }}>
                  {songHref ? <RoutineMediaButton kind="song" href={songHref} word={r.songIsFile && !r.songTitle ? "MP3" : "Song"} title={r.title} /> : null}
                  {r.videoUrl ? <RoutineMediaButton kind="video" href={r.videoUrl} word="Video" title={r.title} /> : null}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </InvertedPanel>
  );
}
