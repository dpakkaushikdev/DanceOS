"use client";

import { Portal } from "@/components/ui/Portal";
import { useCloseOnBack } from "@/lib/hooks/useCloseOnBack";
import type { ParsedVideo } from "@/lib/video/parse";

/** THE IN-APP PLAYER (3 Dec 2026). A routine's YouTube or Vimeo video plays in a
 *  full-screen sheet over the page it was pressed on — the iframe is only mounted
 *  while the sheet is open, so a profile with twenty routines loads twenty
 *  pictures and no players. Back (or the swipe-back gesture) closes it, through
 *  the same history entry every sheet in the app owns. Portalled, because the
 *  card it opens from may sit inside an animated panel (the 16 Sep lesson). */
export function VideoSheet({ video, title, onClose }: { video: ParsedVideo; title: string; onClose: () => void }) {
  useCloseOnBack(onClose, true);
  if (!video.embed) return null;
  return (
    <Portal>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Video — ${title}`}
        data-testid="video-sheet"
        onClick={onClose}
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 980,
          background: "rgba(0,0,0,.92)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "max(14px, env(safe-area-inset-top)) 12px max(14px, env(safe-area-inset-bottom))",
        }}
      >
        <div style={{ width: "100%", maxWidth: video.tall ? 420 : 820, display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
          <div style={{ flex: 1, minWidth: 0, color: "#fff", fontSize: 14, fontWeight: 800, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{title}</div>
          <button
            type="button"
            aria-label="Close the video"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            style={{ width: 40, height: 40, borderRadius: 999, border: "1.5px solid rgba(255,255,255,.3)", background: "rgba(255,255,255,.08)", color: "#fff", fontSize: 18, cursor: "pointer", flexShrink: 0 }}
          >
            ✕
          </button>
        </div>
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            width: "100%",
            maxWidth: video.tall ? 420 : 820,
            aspectRatio: video.tall ? "9 / 16" : "16 / 9",
            maxHeight: "calc(100dvh - 110px)",
            borderRadius: 16,
            overflow: "hidden",
            background: "#000",
          }}
        >
          <iframe
            src={video.embed}
            title={title}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            style={{ width: "100%", height: "100%", border: 0, display: "block" }}
          />
        </div>
      </div>
    </Portal>
  );
}
