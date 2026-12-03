import { InvertedPanel } from "@/components/ui/InvertedPanel";
import { ShelfHead } from "@/features/discovery/components/discover-kit";
import { RoutineReel, type ReelItem } from "@/features/routines/components/RoutineReel";
import { photoUrl } from "@/lib/media/photo";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { findVideoFacts } from "@/lib/video/thumbs";
import { findRoutineLikeCounts, type Routine } from "@/repositories/routines";

/** ROUTINES — THE SECTION UNDER CONNECTIONS (29 Nov 2026), AS REELS (3 Dec 2026,
 *  the user: "embed the video from routines and show a thumbnail how its done on
 *  other platforms and showcase them on profile in a better way", and "can we
 *  also option to like the routines").
 *
 *  A swipe rail of 9:16 cards — the video's own picture where the platform gives
 *  one, its length, a ▶ that plays it in the app's sheet — with a heart under each
 *  and See all past two. The thumbnails and the like counts are read here, on the
 *  server, so the first paint is already right; both reads degrade to nothing
 *  rather than failing a profile. Nothing is drawn when there are no routines. */

export async function ProfileRoutines({ routines, isMe, signedIn }: { routines: Routine[]; isMe: boolean; signedIn: boolean }) {
  if (routines.length === 0) return null;
  const supabase = await createSupabaseServerClient();
  const [facts, likes] = await Promise.all([
    findVideoFacts(routines.map((r) => r.videoUrl).filter((u): u is string => Boolean(u))).catch(() => new Map()),
    findRoutineLikeCounts(supabase, routines.map((r) => r.id)).catch(() => new Map()),
  ]);
  const items: ReelItem[] = routines.map((r) => {
    const f = r.videoUrl ? facts.get(r.videoUrl) : undefined;
    const l = likes.get(r.id);
    return {
      id: r.id,
      title: r.title,
      style: r.style,
      videoUrl: r.videoUrl,
      songHref: r.songUrl ? (r.songIsFile ? photoUrl(r.songUrl) : r.songUrl) : null,
      draft: r.status === "draft",
      thumb: f?.thumb ?? null,
      seconds: f?.seconds ?? null,
      likes: l?.likes ?? 0,
      liked: l?.liked ?? false,
    };
  });
  return (
    <InvertedPanel ground="page" testId="profile-routines">
      <ShelfHead title="Routines" count={routines.length} margin="0 0 12px" />
      <RoutineReel items={items} isMe={isMe} signedIn={signedIn} />
    </InvertedPanel>
  );
}
