"use client";

import { NAME_MAX } from "@/lib/constants/names";
import Image from "next/image";
import { useState, useTransition } from "react";
import { DosStyleCoin } from "@/components/ui/DosStyleKit";
import { AuthShell } from "@/features/auth/components/AuthShell";
import { finishOnboardingAction, saveProfileBasicsAction } from "@/features/auth/server-actions/auth";
import { adoptGooglePictureAction } from "@/features/auth/server-actions/google";
import { CityPicker } from "@/features/geo/components/CityPicker";
import { PhotoPicker, uploadPhotoFile } from "@/features/media/components/PhotoPicker";
import { setMyLearnStylesAction, updateMyProfileAction } from "@/features/profiles/server-actions/profile";
import { DragList } from "@/components/ui/DragList";
import { toast } from "@/components/ui/Toast";
import { DOS_STYLE_REG, dosStyleColor } from "@/lib/constants/styles";
import { BTN_STYLE, DOS_DISPLAY, DOS_UI, INK, LINE, SKY, SUB } from "@/lib/design/tokens";
import { dosToolPaint } from "@/lib/format/styleInk";
import { photoUrl } from "@/lib/media/photo";
import type { Profile, ProfileRole, SocialLink } from "@/types/profile";

/** WHO IS HERE: A PERSON, AND NOBODY ELSE (26 Sep 2026). The prototype's three
 *  tiles — dancer, artist, studio — became two on 8 Sep (User · Organization),
 *  and the second is retired: the user's decision that "separate login for
 *  organization also goes away as it now gets created like studios". An
 *  organization, like a studio, is a business a person opens from Home, so
 *  onboarding asks no "who" at all any more and simply proceeds as a user. The
 *  `ROLES` list and the two cards are deleted rather than left with one tile. */

const inputStyle: React.CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  background: "var(--card)",
  color: INK,
  border: `1.5px solid ${LINE}`,
  borderRadius: 14,
  padding: "13px 16px",
  fontSize: 15,
  outline: "none",
  fontFamily: "inherit",
};

/** the ▲▼ pair every ordered list in the prototype's onboarding wears (3871-3875) */
function Arrows({ i, n, onMove }: { i: number; n: number; onMove: (dir: -1 | 1) => void }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 1, flexShrink: 0 }}>
      <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => onMove(-1)} style={{ fontSize: 10, cursor: i === 0 ? "default" : "pointer", color: i === 0 ? LINE : SUB, lineHeight: 1, background: "none", border: "none", padding: 0, fontFamily: "inherit" }}>
        ▲
      </button>
      <button type="button" aria-label="Move down" disabled={i === n - 1} onClick={() => onMove(1)} style={{ fontSize: 10, cursor: i === n - 1 ? "default" : "pointer", color: i === n - 1 ? LINE : SUB, lineHeight: 1, background: "none", border: "none", padding: 0, fontFamily: "inherit" }}>
        ▼
      </button>
    </div>
  );
}

const move = <T,>(arr: T[], i: number, dir: -1 | 1): T[] => {
  const j = i + dir;
  if (j < 0 || j >= arr.length) return arr;
  const next = [...arr];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
};

/** one platform's row on the socials step (Soc, 3660-3664) */
function Soc({ ic, ph, val, set, color, label }: { ic: React.ReactNode; ph: string; val: string; set: (v: string) => void; color: string; label: string }) {
  return (
    <div style={{ display: "flex", gap: 10, alignItems: "center", background: "var(--card)", color: INK, border: `1.5px solid ${LINE}`, borderRadius: 14, padding: "5px 6px 5px 12px", marginBottom: 10 }}>
      <span style={{ width: 26, textAlign: "center" }}>{ic}</span>
      <input value={val} onChange={(e) => set(e.target.value)} placeholder={ph} aria-label={label} style={{ flex: 1, minWidth: 0, border: "none", outline: "none", fontSize: 13.5, padding: "9px 0", background: "transparent", color: INK, fontFamily: "inherit" }} />
      {val ? <span style={{ color, fontWeight: 900, marginRight: 8 }}>✓</span> : null}
    </div>
  );
}

const asUrl = (v: string): string => {
  const t = v.trim();
  if (!t) return "";
  return /^https?:\/\//i.test(t) ? t : `https://${t}`;
};

type Step = "profile" | "learn" | "styles" | "socials" | "proof" | "done";

/** ONBOARDING — the prototype's screens (3781-3943), re-cut on 8 Sep 2026 for
 *  the two kinds of account the user decided on, again on 26 Sep 2026 when the
 *  organization kind was retired, and finally on 29 Sep 2026 when organizations
 *  went altogether and every `isOrg` branch here went with them — the headings,
 *  the placeholders, the "logo" wording, the skipped styles step and the
 *  organization's own half of the bow:
 *
 *  1. ONE name (no first and last), the city, and the photo once the row
 *     exists. No "who is here" — everybody is a person.
 *  2. STYLES — a person's own; an organization is not asked what it dances.
 *  3. LINKS — optional for a person; REQUIRED for an organization, because the
 *     links are what a DanceOS admin verifies before anything it runs is public.
 *  4. PHOTOS — an organization only, and REQUIRED (R16, 9 Sep 2026): five to ten
 *     pictures of the space it teaches in, which a DanceOS admin reads with the
 *     links. They go to a PRIVATE bucket; nobody but the organization and an
 *     admin ever sees them, and the screen says so.
 *  5. TAKE A BOW — and for an organization, the sentence that says it is now in
 *     review, with its studios private until an admin says yes.
 *
 *  Why the row is created at the end of the FIRST screen rather than the last:
 *  the photo, the styles and the links are written onto the profile ROW, and
 *  `set_my_profile_photo` / `update_my_profile` both refuse a person with no row
 *  ("finish onboarding first"). So Continue on the first screen creates the row
 *  and stays; every later screen writes onto it; "Open DanceOS →" leaves. The
 *  role is frozen the moment the row exists (a database guard), which is why the
 *  two cards go quiet after the first Continue.
 *
 *  Deliberate departures from the prototype, each a row in CLAUDE.md's
 *  deviations table: the two kinds; one name; the organization's mandatory
 *  links. Still not lifted (U2 needs field (b)): the date of birth and the 18+
 *  gate, and "Missing a style? Suggest it". */
export function OnboardingForm({
  userId,
  existing = null,
  suggestedName = null,
  googlePhotoUrl = null,
  suggestedCity = null,
}: {
  userId: string;
  existing?: Profile | null;
  /** the name on the Google account, already cut to NAME_MAX (27 Oct 2026) */
  suggestedName?: string | null;
  /** Google's picture, shown as the face and adopted by the first Continue */
  googlePhotoUrl?: string | null;
  /** the served city nearest where the phone says it is (28 Oct 2026) */
  suggestedCity?: string | null;
}) {
  /* ⚠ ALWAYS A USER (26 Sep 2026): the server refuses any other word */
  const role: ProfileRole = "user";
  /* ⚠ `isOrg` went with organizations (29 Sep 2026) — it skipped the STYLES step
     for an organization, which dances nothing; everybody here dances */
  /* RESUMING: a row already exists when the page re-renders mid-flow (every server
     action refetches the route) or when somebody comes back the next morning —
     the form picks up from what the row holds rather than asking it all again */
  const [step, setStep] = useState<Step>(existing ? (existing.avatarPath ? "learn" : "profile") : "profile");
  /* ⚠ GOOGLE'S NAME IS A SUGGESTION, NOT A VALUE THE ROW ALREADY HAS: what is
     stored always wins, so somebody who changed their name and came back is not
     handed Google's version again (27 Oct 2026) */
  const [name, setName] = useState(existing?.fullName ?? suggestedName ?? "");
  /* the same rule for the city: the phone's answer fills a blank, never a stored one */
  const [city, setCity] = useState(existing?.city ?? suggestedCity ?? "");
  const [avatarPath, setAvatarPath] = useState<string | null>(existing?.avatarPath ?? null);
  const [saved, setSaved] = useState(Boolean(existing));
  /* ⚠ A PHOTO PICKED BEFORE THE ROW EXISTS (2 Oct 2026, the user: "add a photo
     during profile creation should be already on screen with a plus button,
     right now it is an extra step for it to appear"). Saving a photo needs the
     profile row, so the picker used to appear only after a first Continue. It is
     on the square from the start now: the cropped file waits here, previewed,
     and the one Continue makes the row, uploads it and moves on. */
  const [staged, setStaged] = useState<{ file: File; url: string } | null>(null);
  const [mine, setMine] = useState<string[]>(existing?.styles ?? []);
  /* the styles to LEARN (11 Oct 2026) — private, so a resumed form starts empty */
  const [learn, setLearn] = useState<string[]>([]);
  const [yt, setYt] = useState("");
  const [ig, setIg] = useState("");
  const [fb, setFb] = useState("");
  const [extras, setExtras] = useState<Array<{ label: string; url: string }>>([]);
  const [pending, start] = useTransition();

  /* every message here is a refusal — the app's one toast, as an alert */
  const fire = (m: string) => {
    toast.error(m);
  };
  const fullName = name.trim();
  const firstWord = fullName.split(" ")[0] ?? "";
  const handle = fullName.toLowerCase().replace(/[^a-z]/g, "") || "you";
  const face = photoUrl(avatarPath);
  const total = 4;

  /* ⚠ GOOGLE'S PICTURE COUNTS AS THE PHOTO (27 Oct 2026). It cannot be stored
     until the first Continue makes the row, so until then it is only a URL —
     but demanding "Add your profile photo" from somebody whose face is already
     on the square would be nonsense. It stops counting the moment they stage
     one of their own, which is also what the adopt step below checks. */
  const useGoogleFace = Boolean(googlePhotoUrl) && !avatarPath && !staged;
  /* the button says what is missing (3820-3821): the reason, not a grey nothing */
  /* the city is the user's "location" (requirement 2, 9 Sep 2026): asked before the row is made, required by the database too */
  const missing = !fullName
    ? "Enter your name"
    : !city.trim()
      ? "Enter your city"
      : saved && !avatarPath && !staged && !useGoogleFace
        ? "Add your profile photo"
        : "";
  const shown = face ?? staged?.url ?? (useGoogleFace ? googlePhotoUrl : null);
  const ready = !missing;

  /* every later screen lands on the ONE record, through the Profile tab's own door */
  const socials = (): SocialLink[] => {
    const out: SocialLink[] = [];
    if (ig.trim()) out.push({ platform: "Instagram", url: asUrl(ig) });
    if (yt.trim()) out.push({ platform: "YouTube", url: asUrl(yt) });
    if (fb.trim()) out.push({ platform: "Facebook", url: asUrl(fb) });
    extras.forEach((x) => {
      if (x.label.trim() && x.url.trim()) out.push({ platform: x.label.trim().slice(0, 40), url: asUrl(x.url) });
    });
    return out;
  };
  const writeProfile = (next: { styles: string[]; socials: SocialLink[] }, then: () => void) => {
    start(async () => {
      const out = await updateMyProfileAction({ fullName, city: city.trim(), age: null, styles: next.styles, socials: next.socials });
      if (out.error) return fire(out.error);
      then();
    });
  };

  /* ─── PROFILE: who, the name, the city, the photo ─── */
  if (step === "profile") {
    return (
      <AuthShell progress={[1, total]}>
        {/* each step is a screen, so each step's title is that screen's `<h1>` —
            only one of the four is ever rendered at a time (28 Sep 2026) */}
        <h1 style={{ fontSize: 24, fontWeight: 800, margin: "14px 0 4px", fontFamily: DOS_DISPLAY, letterSpacing: -0.5 }}>Set up your profile</h1>
        <div style={{ fontSize: 13, color: SUB, marginBottom: 18 }}>A photo and your basics — this is how the community sees you.</div>

        {/* ⚠ NO "I AM HERE AS…" CARDS (26 Sep 2026): the organization kind is
            retired, and a choice with one option is not a choice.
            ⚠⚠ AND EVERY `isOrg` BRANCH ON THIS SCREEN WENT ON 29 Sep 2026 with
            organizations themselves — the headings, the placeholders, the "logo"
            wording and the step that skipped styles. They had been unreachable
            since R48 retired the role on 26 Sep; this is what removed them. */}

        {/* ONE NAME (8 Sep 2026) */}
        <div style={{ fontSize: 12, color: SUB, fontWeight: 700, marginBottom: 8, letterSpacing: 0.5 }}>YOUR NAME</div>
        <input
          name="name"
          value={name}
          maxLength={NAME_MAX}
          onChange={(e) => setName(e.target.value.replace(/(^|\s)\S/g, (c) => c.toUpperCase()))}
          placeholder="e.g. Rhea Kapoor"
          autoFocus
          disabled={saved}
          style={{ ...inputStyle, opacity: saved ? 0.7 : 1 }}
        />
        {fullName ? (
          <div style={{ fontSize: 12, color: SUB, marginTop: 10 }}>
            Your handle: <b style={{ color: SKY }}>@{handle}</b> · editable later
          </div>
        ) : null}

        <div style={{ fontSize: 12, color: SUB, fontWeight: 700, margin: "16px 0 8px", letterSpacing: 0.5 }}>CITY (OPTIONAL)</div>
        {/* THE ONE CITY DROPDOWN (19 Sep 2026) — the registry, and a search behind it; `name="city"` rides as a hidden input for the post */}
        <div style={{ marginBottom: 18 }}>
          <CityPicker value={city.trim() || null} onChange={(c) => setCity(c ?? "")} label="" disabled={saved} name="city" />
        </div>

        {/* ONE PICTURE, SQUARE (3783-3796) — no cover photo. The picker is the app's
            own; it needs the row to exist, so before the first Continue the square explains
            that the photo comes right after the name. */}
        <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
          <div aria-label={shown ? "Your profile photo" : "Your profile photo, not added yet"} style={{ width: 112, height: 112, borderRadius: "50%", overflow: "hidden", background: "rgba(255,255,255,.07)", border: shown ? "none" : `2px dashed ${LINE}`, display: "flex", alignItems: "center", justifyContent: "center", color: SUB, fontSize: 26, fontWeight: 800, flexShrink: 0, position: "relative" }}>
            {face ? (
              <Image src={face} alt="" width={112} height={112} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
            ) : staged ? (
              /* a local blob: preview of the cropped file, before it is uploaded */
              // eslint-disable-next-line @next/next/no-img-element
              <img src={staged.url} alt="" width={112} height={112} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
            ) : useGoogleFace && googlePhotoUrl ? (
              /* ⚠ GOOGLE'S CDN, AND A PLAIN <img> ON PURPOSE (27 Oct 2026):
                 `next/image` would need googleusercontent in `remotePatterns`,
                 which is a permanent hole in the image proxy for one preview
                 that is on screen for about twenty seconds. The stored copy, a
                 Continue later, is served from our own bucket as every other
                 face is. */
              // eslint-disable-next-line @next/next/no-img-element
              <img src={googlePhotoUrl} alt="" width={112} height={112} referrerPolicy="no-referrer" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
            ) : (
              "📷"
            )}
            {/* THE ＋ IS ON THE SQUARE FROM THE START (2 Oct 2026) — before the row
                exists it stages the cropped file; after, it uploads as before */}
            {saved ? (
              <PhotoPicker overlay owner={{ kind: "avatar", id: userId }} hasPhoto={Boolean(avatarPath)} label="Change your photo" cropLabel="Profile photo" onSaved={setAvatarPath} />
            ) : (
              <PhotoPicker
                overlay
                owner={{ kind: "avatar", id: userId }}
                hasPhoto={Boolean(staged)}
                label="Change your photo"
                cropLabel="Profile photo"
                onPicked={(file) =>
                  setStaged((prev) => {
                    if (prev) URL.revokeObjectURL(prev.url);
                    return { file, url: URL.createObjectURL(file) };
                  })
                }
              />
            )}
          </div>
          <div style={{ flex: 1, minWidth: 0, fontSize: 11.5, color: SUB, lineHeight: 1.5 }}>{shown ? "this is how you will look · change it any time" : "Tap ＋ to add your profile photo · required"}</div>
        </div>
        <div style={{ height: 22 }} />

        <button
          type="button"
          disabled={pending || !ready}
          aria-disabled={!ready}
          onClick={() => {
            start(async () => {
              /* the first Continue makes the row, and stays — the photo needs it */
              if (!saved) {
                const out = await saveProfileBasicsAction({ fullName, role, city: city.trim() });
                if (out.error) return fire(out.error);
                setSaved(true);
              }
              /* a photo picked before the row existed goes up now, and the same
                 press moves on — one Continue, not two (2 Oct 2026). ⚠ Checked on
                 EVERY press, not only the first: a photo picked while the first
                 save was still in flight is staged by the deferred picker, and the
                 next press (row already made) must still upload it */
              if (staged) {
                const up = await uploadPhotoFile({ kind: "avatar", id: userId }, staged.file);
                if (up.error) return fire(up.error);
                URL.revokeObjectURL(staged.url);
                setStaged(null);
                setAvatarPath(up.path);
                setStep("learn");
                return;
              }
              /* ⚠ GOOGLE'S PICTURE IS ADOPTED HERE, AND ONLY HERE (27 Oct 2026),
                 because the row this press just made is what
                 `set_my_profile_photo` was waiting for. The server re-reads the
                 address off the session — nothing about which picture to fetch
                 is sent from this browser. A refusal is not fatal: it is said
                 out loud and the ＋ is still on the square. */
              if (!avatarPath && googlePhotoUrl) {
                const got = await adoptGooglePictureAction();
                if (got.error || !got.path) return fire(got.error ?? "Could not use your Google picture — add your own");
                setAvatarPath(got.path);
                setStep("learn");
                return;
              }
              if (saved && avatarPath) setStep("learn");
            });
          }}
          style={{ ...BTN_STYLE, background: ready ? SKY : LINE, color: ready ? "#fff" : SUB, marginTop: 4, transition: "all .2s" }}
        >
          {pending ? "Saving…" : ready ? "Continue" : missing}
        </button>
      </AuthShell>
    );
  }

  /* ─── THE TWO STYLE SCREENS (11 Oct 2026, the user: "Setting up profile should
        show selecting dance styles twice once for which 1. Dance Styles they want
        to learn and 2. Dance Styles they already know … in both pages … like a
        drag and drop"). The prototype's one StyleGrid (3655-3659), drawn twice: the
        styles to LEARN (private; what Discover recommends from; optional) and the
        styles they already DANCE (on the profile; at least one — the database's
        rule). Each picked list is arranged by pressing a tile and dragging it. ─── */
  const styleScreen = (o: {
    n: number;
    back: Step;
    title: string;
    sub: string;
    eyebrow: string;
    eyebrowSub: string;
    picked: string[];
    setPicked: (next: string[]) => void;
    orderWords: string;
    button: string;
    canGo: boolean;
    go: () => void;
  }) => (
    <AuthShell progress={[o.n, total]}>
      <button type="button" aria-label="Back" onClick={() => setStep(o.back)} style={{ fontSize: 20, cursor: "pointer", background: "none", border: "none", color: INK, padding: 0, fontFamily: "inherit" }}>
        ←
      </button>
      <h1 style={{ fontSize: 24, fontWeight: 800, margin: "14px 0 4px", fontFamily: DOS_DISPLAY, letterSpacing: -0.5 }}>{o.title}</h1>
      <div style={{ fontSize: 13, color: SUB, marginBottom: 18 }}>{o.sub}</div>
      <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: 1.2, color: SUB, marginBottom: 8 }}>
        {o.eyebrow} <span style={{ fontWeight: 600, letterSpacing: 0 }}>· {o.eyebrowSub}</span>
      </div>
      {/* StyleGrid (3655-3659): every style in the registry, a coin and its name, ✓ when picked */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 6 }}>
        {DOS_STYLE_REG.map(([l]) => {
          const on = o.picked.includes(l);
          return (
            <button type="button" key={l} aria-pressed={on} aria-label={l} onClick={() => o.setPicked(on ? o.picked.filter((x) => x !== l) : [...o.picked, l])} style={{ display: "flex", alignItems: "center", gap: 7, padding: "6px 13px 6px 6px", borderRadius: 999, cursor: "pointer", fontSize: 13, fontWeight: 750, background: on ? `${SKY}14` : "var(--card)", color: on ? SKY : SUB, border: `2px solid ${on ? SKY : LINE}`, transition: "all .15s", fontFamily: "inherit" }}>
              <DosStyleCoin label={l} size={30} active={on} />
              {l}
              {on ? " ✓" : ""}
            </button>
          );
        })}
      </div>
      {o.picked.length > 1 ? (
        <>
          <div style={{ fontSize: 11, fontWeight: 700, color: SUB, margin: "10px 0 6px" }}>{o.orderWords}</div>
          <div style={{ marginBottom: 4 }}>
            <DragList
              items={o.picked}
              keyOf={(l) => l}
              nameOf={(l) => l}
              gap={10}
              onReorder={o.setPicked}
              render={(l, grip, dragging) => (
                <div style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 58, padding: "6px 14px 6px 4px", borderRadius: 16, background: "var(--solid)", color: INK, border: `2px solid ${dragging ? SKY : LINE}`, boxSizing: "border-box" }}>
                  {grip}
                  <DosStyleCoin label={l} size={32} />
                  <span style={{ flex: 1, fontSize: 15, fontWeight: 750 }}>{l}</span>
                </div>
              )}
            />
          </div>
        </>
      ) : null}
      <button
        type="button"
        disabled={pending || !o.canGo}
        aria-disabled={!o.canGo}
        onClick={() => o.canGo && o.go()}
        style={{ ...BTN_STYLE, background: o.canGo ? SKY : LINE, color: o.canGo ? "#fff" : SUB, marginTop: 14 }}
      >
        {pending ? "Saving…" : o.button}
      </button>
    </AuthShell>
  );

  /* 1 · THE STYLES TO LEARN — optional, private, and what Discover recommends from */
  if (step === "learn") {
    return styleScreen({
      n: 2,
      back: "profile",
      title: "Styles you want to learn",
      sub: "Pick what you'd love to learn — Discover recommends classes from these. Only you see this list.",
      eyebrow: "🎯 TO LEARN",
      eyebrowSub: "change it any time from Discover",
      picked: learn,
      setPicked: setLearn,
      orderWords: "Press and drag a style to reorder — the first is recommended first.",
      button: learn.length ? `Continue · ${learn.length} to learn` : "Skip for now",
      canGo: true,
      go: () =>
        start(async () => {
          if (learn.length) {
            const out = await setMyLearnStylesAction({ styles: learn });
            if (out.error) return fire(out.error);
          }
          setStep("styles");
        }),
    });
  }

  /* 2 · THE STYLES THEY ALREADY DANCE — on the profile, at least one */
  if (step === "styles") {
    return styleScreen({
      n: 3,
      back: "learn",
      title: "Styles you already dance",
      sub: "How you'd describe yourself — these are shown on your profile.",
      eyebrow: "🕺 YOU DANCE",
      eyebrowSub: "how you'd describe yourself",
      picked: mine,
      setPicked: setMine,
      orderWords: "Press and drag a style to reorder — this is the order shown on your profile.",
      button: mine.length ? `Continue · ${mine.length} ${mine.length === 1 ? "style" : "styles"}` : "Pick at least one style",
      canGo: mine.length > 0,
      go: () => writeProfile({ styles: mine, socials: [] }, () => setStep("socials")),
    });
  }

  /* ─── SOCIALS (3890-3913) — a PERSON's, and optional. An organization never
        reaches this screen since 11 Sep 2026: it is asked for no links at all,
        and the ones it could add were shown to nobody anyway — an organization
        has no public page; its studios have theirs. ─── */
  if (step === "socials") {
    const any = Boolean(yt.trim() || ig.trim() || fb.trim() || extras.some((x) => x.url.trim()));
    return (
      <AuthShell progress={[4, total]}>
        <button type="button" aria-label="Back" onClick={() => setStep("styles")} style={{ fontSize: 20, cursor: "pointer", background: "none", border: "none", color: INK, padding: 0, fontFamily: "inherit" }}>
          ←
        </button>
        <h1 style={{ fontSize: 24, fontWeight: 800, margin: "14px 0 4px", fontFamily: DOS_DISPLAY, letterSpacing: -0.5 }}>Your social links</h1>
        <div style={{ fontSize: 13, color: SUB, marginBottom: 16 }}>Optional now — worth adding if you take the Artist plan later.</div>
        <Soc ic={<span style={{ background: "linear-gradient(45deg,#F56040,#C13584)", WebkitBackgroundClip: "text", color: "transparent", fontWeight: 900 }}>◎</span>} ph="Instagram profile URL" label="Instagram profile URL" val={ig} set={setIg} color="#C13584" />
        <Soc ic={<span style={{ color: "#FF0000", fontWeight: 900 }}>▶</span>} ph="YouTube channel URL" label="YouTube channel URL" val={yt} set={setYt} color="#FF0000" />
        <Soc ic={<span style={{ color: "#1877F2", fontWeight: 900, fontFamily: "Georgia" }}>f</span>} ph="Facebook page URL" label="Facebook page URL" val={fb} set={setFb} color="#1877F2" />
        {extras.map((x, i, arr) => (
          <div key={i} style={{ display: "flex", gap: 6, marginBottom: 10, alignItems: "center" }}>
            <Arrows i={i} n={arr.length} onMove={(dir) => setExtras(move(arr, i, dir))} />
            <input value={x.label} onChange={(e) => setExtras((a) => a.map((v, vi) => (vi === i ? { ...v, label: e.target.value } : v)))} placeholder="Label (e.g. Website)" aria-label="Link label" style={{ ...inputStyle, width: 110, flex: "0 0 auto", padding: "11px 10px", fontSize: 13 }} />
            <input value={x.url} onChange={(e) => setExtras((a) => a.map((v, vi) => (vi === i ? { ...v, url: e.target.value } : v)))} placeholder="https://…" aria-label="Link URL" style={{ ...inputStyle, flex: 1, minWidth: 0, padding: "11px 12px", fontSize: 13 }} />
            <button type="button" aria-label="Remove this link" onClick={() => setExtras((a) => a.filter((_, vi) => vi !== i))} style={{ alignSelf: "center", color: "#EF4444", fontWeight: 900, cursor: "pointer", background: "none", border: "none", fontFamily: "inherit" }}>
              ✕
            </button>
          </div>
        ))}
        <button type="button" onClick={() => setExtras((a) => [...a, { label: "", url: "" }])} style={{ fontSize: 12.5, fontWeight: 800, color: SKY, cursor: "pointer", margin: "4px 0 16px", background: "none", border: "none", padding: 0, fontFamily: "inherit" }}>
          ＋ Add another link
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => writeProfile({ styles: mine, socials: socials() }, () => setStep("done"))}
          style={{ ...BTN_STYLE, background: SKY, color: "#fff" }}
        >
          {pending ? "Saving…" : any ? "Continue" : "Skip for now →"}
        </button>
      </AuthShell>
    );
  }


  /* ─── DONE — take a bow 🎉 (3915-3943); for an organization, the review begins ─── */
  const myStyles = [...new Set(mine)].slice(0, 5);
  /* nothing is asked of DanceOS as the flow ends any more (11 Sep 2026): an
     organization is not reviewed — its studios are, one by one, from the hub.
     An organization also writes its profile HERE rather than on the links
     screen, because it no longer sees one: without this, the name and city it
     typed would never reach `update_my_profile` at all. */
  const leave = () =>
    start(async () => {
      /* ⚠ an ORGANIZATION wrote its profile HERE (it never saw the links
         screen); that branch went with organizations on 29 Sep 2026 */
      await finishOnboardingAction();
    });
  /* 29 Nov 2026, the user: "make sure welcome message is also streamlined and
     displays everything properly". The room is full-bleed (it was a 430px strip
     on a wide screen), the column is centred top-to-bottom and scrolls on a
     short phone, a long name or handle wraps instead of running off, the styles
     line is drawn only when there are styles, and the card is three short
     next steps that name where things ARE now (the menu behind the picture). */
  const nextSteps: [string, string][] = [
    ["🔎", "Find a class near you on Discover."],
    ["⭐", "Teach? Turn on Artist tools under Subscription."],
    ["🏠", "Run a studio? Open one under Studios."],
  ];
  return (
    <div style={{ background: "radial-gradient(ellipse at 50% 16%, #2E1D45 0%, #0E0A14 60%)", minHeight: "100dvh", color: "#F5F2FA", fontFamily: DOS_UI, position: "relative", overflowX: "hidden", textAlign: "center", display: "flex", flexDirection: "column" }}>
    <div style={{ maxWidth: 430, width: "100%", margin: "auto", padding: "40px 22px 40px", boxSizing: "border-box" }}>
      <style>{`
        @keyframes dosConf{0%{transform:translateY(-8vh) rotate(0)}100%{transform:translateY(108vh) rotate(720deg)}}
        @keyframes dosOrb{to{transform:rotate(360deg)}}
        @keyframes dosGlow{0%,100%{box-shadow:0 0 24px rgba(236,72,153,.4)}50%{box-shadow:0 0 46px rgba(236,72,153,.75)}}
        @keyframes dosRise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:translateY(0)}}
        @media (prefers-reduced-motion:reduce){*{animation:none !important}}
      `}</style>
      {Array.from({ length: 16 }, (_, i) => (
        <div key={i} aria-hidden="true" style={{ position: "fixed", top: 0, pointerEvents: "none", left: `${(i * 61) % 100}%`, width: 7, height: 11, borderRadius: 2, background: ["#EC4899", "#F59E0B", "#22C55E", "#3498DB", "#7C3AED"][i % 5], animation: `dosConf ${2.6 + (i % 5) * 0.5}s linear ${i * 0.22}s infinite`, opacity: 0.85 }} />
      ))}
      <div style={{ fontSize: 12, letterSpacing: 3, color: "#B7AECB", animation: "dosRise .5s ease both" }}>5 · 6 · 7 · 8</div>
      <div style={{ display: "flex", justifyContent: "center", margin: "22px 0 0", animation: "dosRise .5s .1s ease both" }}>
        <div style={{ position: "relative", width: 112, height: 112 }}>
          <div aria-hidden="true" style={{ position: "absolute", inset: -7, borderRadius: 63, animation: "dosOrb 3s linear infinite", background: "conic-gradient(from 0deg,#EC4899,#F59E0B,transparent 62%,#EC4899)", WebkitMask: "radial-gradient(farthest-side,transparent calc(100% - 4px),#000 calc(100% - 3px))", mask: "radial-gradient(farthest-side,transparent calc(100% - 4px),#000 calc(100% - 3px))" }} />
          <div style={{ width: 112, height: 112, borderRadius: 56, overflow: "hidden", animation: "dosGlow 2.4s ease infinite", background: "#1A1425", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 42 }}>
            {face ? <Image src={face} alt="" width={112} height={112} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} /> : "🕺"}
          </div>
        </div>
      </div>
      <h1 style={{ fontSize: 30, fontWeight: 800, margin: "18px 0 4px", lineHeight: 1.15, animation: "dosRise .5s .2s ease both", fontFamily: DOS_DISPLAY, overflowWrap: "anywhere" }}>{`Take a bow, ${firstWord || "dancer"}!`}</h1>
      <div style={{ fontSize: 13.5, color: "#B7AECB", animation: "dosRise .5s .25s ease both", overflowWrap: "anywhere" }}>
        <b style={{ color: "#F5F2FA" }}>{`@${handle}`}</b> · The stage is yours.
      </div>
      {myStyles.length > 0 ? (
      <>
      <div style={{ display: "flex", justifyContent: "center", flexWrap: "wrap", gap: 8, margin: "24px 0 8px", animation: "dosRise .5s .35s ease both" }}>
        {myStyles.map((l) => {
          const c = dosStyleColor(l) || "#EC4899";
          return (
            <span key={l} style={{ padding: "9px 15px", borderRadius: 999, background: dosToolPaint(c), color: "#fff", fontWeight: 800, fontSize: 13, fontFamily: DOS_DISPLAY, letterSpacing: -0.2, boxShadow: `0 3px 12px ${c}44` }}>
              {l}
            </span>
          );
        })}
      </div>
      <div style={{ fontSize: 11.5, color: "#7E7492", animation: "dosRise .5s .4s ease both" }}>Your styles</div>
      </>
      ) : null}
      <div data-testid="bow-next" style={{ marginTop: 22, background: "rgba(255,255,255,.05)", border: "1.5px solid #241B33", borderRadius: 14, padding: "12px 14px", animation: "dosRise .5s .5s ease both", textAlign: "left" }}>
        <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: 1.2, color: "#7E7492", marginBottom: 6 }}>WHAT&apos;S NEXT</div>
        {nextSteps.map(([icon, text]) => (
          <div key={text} style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 13, color: "#D9D2E6", lineHeight: 1.45, padding: "4px 0" }}>
            <span aria-hidden="true" style={{ width: 18, flex: "none", textAlign: "center" }}>{icon}</span>
            <span>{text}</span>
          </div>
        ))}
        <div style={{ fontSize: 11.5, color: "#7E7492", marginTop: 6 }}>Subscription and Studios are in the menu behind your profile picture.</div>
      </div>
      {/* the flow ends here and nowhere else: the cookie goes with it, and Home is next */}
      <button type="button" disabled={pending} onClick={leave} style={{ marginTop: 26, padding: 16, borderRadius: 999, background: "#EC4899", color: "#fff", fontWeight: 800, fontSize: 15.5, cursor: "pointer", animation: "dosGlow 2.4s ease infinite", border: "none", width: "100%", fontFamily: "inherit" }}>
        {pending ? "One moment…" : "Open DanceOS →"}
      </button>
    </div>
    </div>
  );
}
