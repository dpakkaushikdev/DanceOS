"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { inkOn } from "@/components/ui/ToolCard";
import { VideoSheet } from "@/components/ui/VideoSheet";
import { useCloseOnBack } from "@/lib/hooks/useCloseOnBack";
import { Portal } from "@/components/ui/Portal";
import { dosStyleColor } from "@/lib/constants/styles";
import { DOS_DISPLAY } from "@/lib/design/tokens";
import { durationWords, parseVideoUrl } from "@/lib/video/parse";
import { RoutineLikeButton } from "./RoutineLikeButton";

/** A ROUTINE AS A REEL (3 Dec 2026, the user: "embed the video from routines and
 *  show a thumbnail how its done on other platforms and showcase them on profile
 *  in a better way").
 *
 *  A 9:16 card: the video's own picture (YouTube from the id, Vimeo off its oEmbed,
 *  an Instagram post or reel off its og:image — both on the server), a ▶ badge and
 *  the length where it is known, then the name and the style. A press PLAYS it in
 *  the app's own sheet for YouTube, Vimeo and Instagram (since 4 Dec 2026), and
 *  opens anything else (Drive, …) in a new tab. A routine with a song and no video is a card in
 *  its style's colour with a note on it, and opens the song. */

export interface ReelItem {
  id: string;
  title: string;
  style: string;
  videoUrl: string | null;
  songHref: string | null;
  draft: boolean;
  thumb: string | null;
  seconds: number | null;
  likes: number;
  liked: boolean;
}

/* 148, not 132 (6 Dec 2026, "fix routine cards"): two and a bit tiles at 390px,
   so the name under each has room for two lines of real words */
const TILE_W = 148;

function PlayBadge() {
  return (
    <span aria-hidden="true" style={{ position: "absolute", left: "50%", top: "50%", transform: "translate(-50%,-50%)", width: 40, height: 40, borderRadius: 999, background: "rgba(0,0,0,.55)", border: "1.5px solid rgba(255,255,255,.7)", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="#fff">
        <path d="M7 4.8v14.4a1 1 0 0 0 1.5.86l11.6-7.2a1 1 0 0 0 0-1.72L8.5 3.94A1 1 0 0 0 7 4.8z" />
      </svg>
    </span>
  );
}

export function ReelCard({ item, isMe, signedIn, width }: { item: ReelItem; isMe: boolean; signedIn: boolean; width?: number | string }) {
  const [playing, setPlaying] = useState(false);
  const col = dosStyleColor(item.style);
  const video = parseVideoUrl(item.videoUrl);
  const length = durationWords(item.seconds);
  const face: CSSProperties = {
    position: "relative",
    display: "block",
    width: "100%",
    aspectRatio: "9 / 16",
    borderRadius: 14,
    overflow: "hidden",
    background: item.thumb ? "#000" : `linear-gradient(160deg, ${col}, ${col}88)`,
    color: inkOn(col),
    border: "none",
    padding: 0,
    cursor: "pointer",
    textDecoration: "none",
  };
  const inside = (
    <>
      {item.thumb ? (
        // eslint-disable-next-line @next/next/no-img-element -- a third-party thumbnail, never optimised
        <img src={item.thumb} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
      ) : (
        <span aria-hidden="true" style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 34 }}>
          {item.videoUrl ? "" : "🎵"}
        </span>
      )}
      {item.videoUrl ? <PlayBadge /> : null}
      {video && !video.playable ? (
        <span style={{ position: "absolute", left: 6, top: 6, fontSize: 10.5, fontWeight: 900, letterSpacing: 0.4, color: "#fff", background: "rgba(0,0,0,.55)", borderRadius: 999, padding: "2px 8px" }}>{video.label}</span>
      ) : null}
      {length ? (
        <span style={{ position: "absolute", right: 6, bottom: 6, fontSize: 10.5, fontWeight: 800, color: "#fff", background: "rgba(0,0,0,.65)", borderRadius: 6, padding: "1px 6px" }}>{length}</span>
      ) : null}
      {item.draft && isMe ? (
        <span style={{ position: "absolute", left: 6, bottom: 6, fontSize: 10.5, fontWeight: 900, letterSpacing: 0.6, color: "#fff", background: "rgba(0,0,0,.6)", borderRadius: 999, padding: "2px 8px" }}>DRAFT</span>
      ) : null}
    </>
  );
  /* ⚠ AN INSTAGRAM VIDEO OPENS INSTAGRAM (4 Dec 2026, the user: "instagram
     thumbnail clicking on it should take to insta directly") — the phone hands
     the link to the Instagram app; YouTube and Vimeo still play in the sheet */
  const toInstagram = video?.provider === "instagram";
  const label = item.videoUrl ? (toInstagram ? `Open ${item.title} on Instagram` : `Play ${item.title}`) : `Open the song for ${item.title}`;
  let media;
  if (item.videoUrl && video?.playable && !toInstagram) {
    media = (
      <button type="button" aria-label={label} onClick={() => setPlaying(true)} style={face}>
        {inside}
      </button>
    );
  } else if (item.videoUrl || item.songHref) {
    media = (
      <a href={item.videoUrl ?? item.songHref ?? undefined} target="_blank" rel="noreferrer" aria-label={label} style={face}>
        {inside}
      </a>
    );
  } else {
    media = <span style={{ ...face, cursor: "default" }}>{inside}</span>;
  }
  return (
    <div data-testid="profile-routine" style={{ width: width ?? TILE_W, flexShrink: 0, minWidth: 0 }}>
      {media}
      <div style={{ display: "flex", alignItems: "flex-start", gap: 4, marginTop: 6 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          {isMe ? (
            <Link href={`/routines/${item.id}`} aria-label={`Open ${item.title}`} style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", overflowWrap: "anywhere", fontFamily: DOS_DISPLAY, fontSize: 13, fontWeight: 800, lineHeight: 1.2, color: "var(--text)", textDecoration: "none" }}>
              {item.title}
            </Link>
          ) : (
            <span style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", overflowWrap: "anywhere", fontFamily: DOS_DISPLAY, fontSize: 13, fontWeight: 800, lineHeight: 1.2, color: "var(--text)" }}>{item.title}</span>
          )}
          <span style={{ display: "inline-block", marginTop: 5, fontSize: 10.5, fontWeight: 900, color: inkOn(col), background: col, borderRadius: 999, padding: "2px 8px", maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.style}</span>
        </div>
        <RoutineLikeButton routineId={item.id} title={item.title} count={item.likes} liked={item.liked} signedIn={signedIn} isOwner={isMe} compact />
      </div>
      {playing && video ? <VideoSheet video={video} title={item.title} onClose={() => setPlaying(false)} /> : null}
    </div>
  );
}

function AllSheet({ items, isMe, signedIn, onClose }: { items: ReelItem[]; isMe: boolean; signedIn: boolean; onClose: () => void }) {
  useCloseOnBack(onClose, true);
  const styles = [...new Set(items.map((i) => i.style))];
  const [style, setStyle] = useState<string | null>(null);
  const shown = style ? items.filter((i) => i.style === style) : items;
  const chip = (on: boolean): CSSProperties => ({ flexShrink: 0, border: on ? "1.5px solid var(--text)" : "1.5px solid var(--el)", background: on ? "var(--text)" : "var(--card)", color: on ? "var(--solid)" : "var(--text)", borderRadius: 999, padding: "5px 11px", fontSize: 12, fontWeight: 800, cursor: "pointer" });
  return (
    <Portal>
      <div role="dialog" aria-modal="true" aria-label="All routines" data-testid="routines-all" style={{ position: "fixed", inset: 0, zIndex: 960, background: "var(--bg)", overflowY: "auto", overscrollBehavior: "contain", padding: "max(14px, env(safe-area-inset-top)) 12px max(20px, env(safe-area-inset-bottom))" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
          <h2 style={{ flex: 1, margin: 0, fontFamily: DOS_DISPLAY, fontSize: 22, fontWeight: 900, color: "var(--text)" }}>Routines · {items.length}</h2>
          <button type="button" onClick={onClose} aria-label="Close all routines" style={{ width: 40, height: 40, borderRadius: 999, border: "1.5px solid var(--el)", background: "var(--card)", color: "var(--text)", fontSize: 18, cursor: "pointer" }}>
            ✕
          </button>
        </div>
        {styles.length > 1 ? (
          <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 10, marginBottom: 4 }}>
            <button type="button" onClick={() => setStyle(null)} style={chip(style === null)}>
              All
            </button>
            {styles.map((s) => (
              <button key={s} type="button" onClick={() => setStyle(s)} style={chip(style === s)}>
                {s}
              </button>
            ))}
          </div>
        ) : null}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 12 }}>
          {shown.map((i) => (
            <ReelCard key={i.id} item={i} isMe={isMe} signedIn={signedIn} width="100%" />
          ))}
        </div>
      </div>
    </Portal>
  );
}

export function RoutineReel({ items, isMe, signedIn }: { items: ReelItem[]; isMe: boolean; signedIn: boolean }) {
  const [all, setAll] = useState(false);
  return (
    <>
      <div style={{ display: "flex", gap: 10, overflowX: "auto", scrollSnapType: "x mandatory", paddingBottom: 4, marginRight: -4 }}>
        {items.map((i) => (
          <div key={i.id} style={{ scrollSnapAlign: "start" }}>
            <ReelCard item={i} isMe={isMe} signedIn={signedIn} />
          </div>
        ))}
      </div>
      {items.length > 2 ? (
        <button type="button" onClick={() => setAll(true)} data-testid="routines-see-all" style={{ marginTop: 12, width: "100%", minHeight: 44, border: "1.5px solid var(--el)", background: "var(--card)", color: "var(--text)", borderRadius: 999, padding: "10px 12px", fontSize: 13, fontWeight: 900, cursor: "pointer", fontFamily: "inherit" }}>
          See all {items.length} routines
        </button>
      ) : null}
      {all ? <AllSheet items={items} isMe={isMe} signedIn={signedIn} onClose={() => setAll(false)} /> : null}
    </>
  );
}
