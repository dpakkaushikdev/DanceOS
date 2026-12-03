import { parseVideoUrl } from "@/lib/video/parse";

/** THE PICTURE AND THE LENGTH OF A ROUTINE'S VIDEO, ON THE SERVER (3 Dec 2026).
 *
 *  YouTube's thumbnail is knowable from the id; its length is not without an API
 *  key, so a YouTube card carries no length. Vimeo answers both through its
 *  public oEmbed endpoint — asked here, cached a day by Next's fetch cache, and
 *  cut off at 1.5 s so a slow Vimeo can never hold a profile page. Anything that
 *  fails is simply no picture: the card falls back to the style's colour. */

export interface VideoFacts {
  thumb: string | null;
  seconds: number | null;
}

async function vimeoFacts(id: string): Promise<VideoFacts> {
  try {
    const r = await fetch(`https://vimeo.com/api/oembed.json?url=${encodeURIComponent(`https://vimeo.com/${id}`)}&width=640`, {
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(1500),
    });
    if (!r.ok) return { thumb: null, seconds: null };
    const j = (await r.json()) as { thumbnail_url?: string; duration?: number };
    const thumb = typeof j.thumbnail_url === "string" && j.thumbnail_url.startsWith("https://i.vimeocdn.com/") ? j.thumbnail_url : null;
    return { thumb, seconds: typeof j.duration === "number" ? j.duration : null };
  } catch {
    return { thumb: null, seconds: null };
  }
}

/** facts for each distinct video link — keyed by the link itself */
export async function findVideoFacts(urls: Array<string | null | undefined>): Promise<Map<string, VideoFacts>> {
  const out = new Map<string, VideoFacts>();
  const distinct = [...new Set(urls.filter((u): u is string => Boolean(u)))].slice(0, 40);
  await Promise.all(
    distinct.map(async (url) => {
      const v = parseVideoUrl(url);
      if (!v) return;
      if (v.provider === "youtube") out.set(url, { thumb: v.thumb, seconds: null });
      else if (v.provider === "vimeo" && v.id) out.set(url, await vimeoFacts(v.id));
    }),
  );
  return out;
}
