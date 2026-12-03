/** A ROUTINE'S VIDEO LINK, READ (3 Dec 2026, the user: "embed the video from
 *  routines and show a thumbnail how its done on other platforms").
 *
 *  Pure — no fetch, no React — so a server page and a client card read one rule.
 *  YouTube (watch, youtu.be, Shorts, embed, live), Vimeo and (since 4 Dec 2026) an
 *  Instagram post or reel are played in the app; anything else (Drive, …) is
 *  named and opened in a new tab. */

export type VideoProvider = "youtube" | "vimeo" | "instagram" | "drive" | "other";

export interface ParsedVideo {
  provider: VideoProvider;
  /** the provider's own id — youtube, vimeo, and an instagram post's shortcode */
  id: string | null;
  /** true when this app can play it in its own sheet */
  playable: boolean;
  /** the thumbnail when it is knowable from the link alone (YouTube) */
  thumb: string | null;
  /** the player URL for the sheet's iframe, or null */
  embed: string | null;
  /** a YouTube Short or a tall reel — drawn 9:16 in the player */
  tall: boolean;
  /** the platform's name, for a card that cannot show a picture */
  label: string;
}

const YT_ID = /^[A-Za-z0-9_-]{11}$/;

export function parseVideoUrl(raw: string | null | undefined): ParsedVideo | null {
  if (!raw) return null;
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const host = u.hostname.replace(/^www\.|^m\./, "").toLowerCase();

  if (host === "youtube.com" || host === "youtu.be" || host === "youtube-nocookie.com" || host === "music.youtube.com") {
    let id: string | null = null;
    let tall = false;
    const parts = u.pathname.split("/").filter(Boolean);
    if (host === "youtu.be") id = parts[0] ?? null;
    else if (parts[0] === "watch") id = u.searchParams.get("v");
    else if (parts[0] === "shorts") {
      id = parts[1] ?? null;
      tall = true;
    } else if (parts[0] === "embed" || parts[0] === "live" || parts[0] === "v") id = parts[1] ?? null;
    else id = u.searchParams.get("v");
    if (id && YT_ID.test(id)) {
      return {
        provider: "youtube",
        id,
        playable: true,
        thumb: `https://img.youtube.com/vi/${id}/hqdefault.jpg`,
        embed: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0`,
        tall,
        label: "YouTube",
      };
    }
    return { provider: "other", id: null, playable: false, thumb: null, embed: null, tall: false, label: "YouTube" };
  }

  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const id = u.pathname.split("/").filter(Boolean).find((p) => /^\d{5,12}$/.test(p)) ?? null;
    if (id) {
      return { provider: "vimeo", id, playable: true, thumb: null, embed: `https://player.vimeo.com/video/${id}?autoplay=1&playsinline=1`, tall: false, label: "Vimeo" };
    }
  }

  if (host === "instagram.com") {
    // 4 Dec 2026: a post or a reel IS embeddable — instagram.com/p/{code}/embed/
    // sends no X-Frame-Options and no frame-ancestors (probed). Its picture is read
    // on the server off the post's og:image (lib/video/thumbs.ts).
    const m = u.pathname.match(/^\/(?:[A-Za-z0-9_.]+\/)?(?:p|reel|reels|tv)\/([A-Za-z0-9_-]{5,40})/);
    if (m) {
      const code = m[1];
      return {
        provider: "instagram",
        id: code,
        playable: true,
        thumb: null,
        embed: `https://www.instagram.com/p/${code}/embed/`,
        tall: true,
        label: "Instagram",
      };
    }
    return { provider: "instagram", id: null, playable: false, thumb: null, embed: null, tall: true, label: "Instagram" };
  }
  if (host === "drive.google.com") return { provider: "drive", id: null, playable: false, thumb: null, embed: null, tall: false, label: "Drive" };
  return { provider: "other", id: null, playable: false, thumb: null, embed: null, tall: false, label: host };
}

/** "3:05" from seconds; null when not known */
export function durationWords(seconds: number | null | undefined): string | null {
  if (!seconds || seconds <= 0) return null;
  const s = Math.round(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`;
}
