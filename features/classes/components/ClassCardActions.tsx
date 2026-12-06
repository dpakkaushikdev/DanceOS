"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type CSSProperties } from "react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DeleteIcon } from "@/components/ui/DeleteIconButton";
import { checkRoomClashAction, deleteClassAction, publishClassAction, respondToVenueRequestAction, venueRequestRentAction, type RoomClash } from "@/features/classes/server-actions/classes";
import { respondToClassAskAction, withdrawClassAskAction } from "@/features/classPeople/server-actions/classPeople";
import type { DraftState } from "@/features/classes/classesScreen";
import { setInboxOffAction, setRoomRequestsAction } from "@/features/inbox/server-actions/askSettings";
import { SETTING_ICONS, SettingRow } from "@/components/ui/RequestSettingsSheet";
import { cardBtn } from "@/features/classes/cardStyles";
import { toast } from "@/components/ui/Toast";

/** ⚠⚠ THE BUTTONS ON A CLASS CARD (11 Oct 2026, the user: "write buttons on class
 *  cards for doing proper action"). At most two per card, chosen by what the
 *  class is to you and where it is in time; anything rarer is on the class page.
 *  Each button refreshes the page it is on when its press lands, so the card
 *  moves to the tab it now belongs to. */

/* `cardBtn` lives in `features/classes/cardStyles.ts` (a plain module) so the
   server-built cards can call it too */

const greenBtn: CSSProperties = { ...cardBtn(true), background: "#22C55E", color: "#04220f" };

/** a short state chip that sits on the button bar, above the buttons */
export function StateChip({ word, tint }: { word: string; tint: string }) {
  return (
    <span data-testid="card-state" style={{ flexBasis: "100%", display: "flex" }}>
      <span style={{ fontSize: 10, fontWeight: 900, letterSpacing: 0.4, padding: "4px 9px", borderRadius: 999, background: `${tint}1f`, color: tint, textTransform: "uppercase" }}>{word}</span>
    </span>
  );
}

function ErrorLine({ text }: { text: string | null }) {
  return text ? (
    <span role="alert" style={{ flexBasis: "100%", fontSize: 11.5, color: "#F87171", fontWeight: 700 }}>
      {text}
    </span>
  ) : null;
}

/** ACCEPT · DECLINE — an ask put to you (teach / assist), or a room an artist
 *  asked your studio for. The Inbox's own RPCs decide who may answer. */
export function AnswerButtons({ title, classPersonId, venueClassId }: { title: string; classPersonId?: string; venueClassId?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  /* ⚠ B17 (11 Oct 2026): a no cannot be taken back, so it asks first */
  const [declining, setDeclining] = useState(false);
  /* ⚠ INSTANT (Batch 3): the answer is drawn the moment it is pressed, and the
     server's word decides — a refusal puts the buttons back with toast.error. */
  const [answered, setAnswered] = useState<null | "accepted" | "declined">(null);
  /* ⚠ RENT RE-CUT R4 (6 Dec 2026): a room is given AT A PRICE — Accept on a room
     request asks the rent per session, prefilled with the room's own */
  const [pricing, setPricing] = useState<string | null>(null);
  const openPricing = async () => {
    setPricing("");
    const rent = await venueRequestRentAction(venueClassId);
    setPricing((cur) => (cur === "" && rent != null ? String(rent) : cur));
  };
  const answer = async (accept: boolean) => {
    if (busy) return;
    setBusy(true);
    setErr(null);
    setDeclining(false);
    const rentInr = venueClassId && accept && pricing !== null && pricing !== "" ? Number(pricing) : venueClassId && accept ? null : undefined;
    setPricing(null);
    setAnswered(accept ? "accepted" : "declined");
    const out = venueClassId
      ? await respondToVenueRequestAction({ classId: venueClassId, accept, rentInr })
      : await respondToClassAskAction({ classPersonId: classPersonId!, accept });
    setBusy(false);
    if (out.error) {
      setAnswered(null);
      setErr(out.error);
      toast.error(out.error);
    } else {
      toast(accept ? "Accepted — it's on your calendar" : "Declined");
      router.refresh();
    }
  };
  if (answered) return <StateChip word={answered === "accepted" ? "Accepted" : "Declined"} tint={answered === "accepted" ? "#22C55E" : "#858585"} />;
  return (
    <>
      <button type="button" disabled={busy} aria-label={`Decline ${title}`} data-testid="card-decline" onClick={() => setDeclining(true)} style={cardBtn(false)}>
        Decline
      </button>
      <button type="button" disabled={busy} aria-label={`Accept ${title}`} data-testid="card-accept" onClick={() => void (venueClassId ? openPricing() : answer(true))} style={cardBtn(true)}>
        Accept
      </button>
      <ErrorLine text={declining ? null : err} />
      {pricing !== null ? (
        <ConfirmDialog
          title={`Give ${title} the room`}
          body={
            <>
              <span style={{ display: "block", marginBottom: 10 }}>The artist pays this for every session held in your room.</span>
              <span style={{ display: "flex", alignItems: "center", border: "1.5px solid var(--el)", borderRadius: 12, padding: "0 10px", background: "var(--solid)" }}>
                <span aria-hidden style={{ fontSize: 16, fontWeight: 800, color: "var(--sub)" }}>₹</span>
                <input
                  aria-label={`Rent per session for ${title}`}
                  data-testid="venue-accept-rent"
                  inputMode="numeric"
                  value={pricing}
                  placeholder="Rent per session"
                  onChange={(e) => setPricing(e.target.value.replace(/[^\d]/g, "").slice(0, 6))}
                  style={{ flex: 1, minWidth: 0, border: "none", outline: "none", background: "transparent", color: "var(--text)", fontSize: 16, fontWeight: 800, padding: "11px 6px", fontFamily: "inherit" }}
                />
                <span style={{ fontSize: 12, color: "var(--sub)", fontWeight: 700 }}>a session</span>
              </span>
              {pricing === "" ? <span style={{ display: "block", fontSize: 11.5, color: "#F59E0B", fontWeight: 700, marginTop: 8 }}>Empty means no rent — the artist can&apos;t pay rent for this class until you set one.</span> : null}
            </>
          }
          keepWord="Not yet"
          goWord={pricing ? `Accept · ₹${Number(pricing).toLocaleString("en-IN")} a session` : "Accept with no rent"}
          busy={busy}
          err={err}
          onKeep={() => setPricing(null)}
          onGo={() => void answer(true)}
        />
      ) : null}
      {declining ? (
        <ConfirmDialog
          title={`Decline ${title}?`}
          body={venueClassId ? "The artist is told your room is not free, and picks another." : "They are told you said no, and can ask somebody else. You cannot take it back."}
          keepWord="Keep it"
          goWord="Decline"
          busy={busy}
          err={err}
          onKeep={() => setDeclining(false)}
          onGo={() => void answer(false)}
        />
      ) : null}
    </>
  );
}

/** ⚠ A CLOSED DRAFT'S TWO WAYS ON (11 Oct 2026, D3): its date passed before it
 *  was published. It is KEPT as a record; "Pick a new date" opens the edit form
 *  (the save may move it into the future) and Delete takes it away. */
export function ClosedDraftButtons({ businessId, classId, title, canEdit }: { businessId: string; classId: string; title: string; canEdit: boolean }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (!canEdit) return <StateChip word="Closed" tint="#858585" />;
  const remove = async () => {
    setBusy(true);
    setErr(null);
    const fd = new FormData();
    fd.set("classId", classId);
    fd.set("businessId", businessId);
    const out = await deleteClassAction({ error: null }, fd);
    setBusy(false);
    if (out.error) {
      setErr(out.error);
      return;
    }
    setAsking(false);
    toast("Deleted");
    router.refresh();
  };
  return (
    <>
      <StateChip word="Closed" tint="#858585" />
      <Link href={`/business/${businessId}/classes/${classId}/edit`} data-testid="closed-new-date" aria-label={`Pick a new date for ${title}`} style={cardBtn(true)}>
        Pick a new date
      </Link>
      {/* the delete is LAST on the row, like every card's (18 Oct 2026) */}
      <DeleteIcon testId="closed-delete" label={`Delete ${title}`} onClick={() => setAsking(true)} />
      {asking ? (
        <ConfirmDialog
          title={`Delete ${title}?`}
          body="It was never published, so nobody has a spot. It goes for good."
          keepWord="Keep it"
          goWord="Delete"
          busy={busy}
          err={err}
          onKeep={() => setAsking(false)}
          onGo={() => void remove()}
        />
      ) : null}
    </>
  );
}

/** WITHDRAW — an ask you sent that nobody has answered yet */
export function WithdrawButton({ title, classPersonId }: { title: string; classPersonId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <>
      <button
        type="button"
        disabled={busy}
        aria-label={`Withdraw the ask for ${title}`}
        data-testid="card-withdraw"
        onClick={async () => {
          setBusy(true);
          setErr(null);
          const out = await withdrawClassAskAction({ classPersonId });
          setBusy(false);
          if (out.error) setErr(out.error);
          else {
            toast("Request withdrawn");
            router.refresh();
          }
        }}
        style={cardBtn(false)}
      >
        {busy ? "Withdrawing…" : "Withdraw"}
      </button>
      <ErrorLine text={err} />
    </>
  );
}

const istParts = (iso: string) => ({
  date: new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso)),
  time: new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso)).replace("24", "00"),
});

/** A DRAFT'S BUTTONS: the one way forward its state allows. Ready → Publish
 *  (behind a question, the room asked first); a no → the edit form under the
 *  right words; waiting on a teacher → Withdraw. `canEdit` is the people who run
 *  the business — owner or manager since `20261016090000` (`runs_business` on
 *  `classes` UPDATE, the publish door and `withdraw_class_ask`). */
export function DraftButtons({
  businessId,
  classId,
  title,
  when,
  capacity,
  room,
  roomId,
  startsAt,
  endsAt,
  isVenueClass,
  state,
  askedTeacherId,
  canEdit,
}: {
  businessId: string;
  classId: string;
  title: string;
  when: string;
  capacity: number;
  room: string | null;
  roomId: string | null;
  startsAt: string | null;
  endsAt: string | null;
  isVenueClass: boolean;
  state: DraftState;
  askedTeacherId: string | null;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [asking, setAsking] = useState<{ clash: RoomClash } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const editHref = `/business/${businessId}/classes/${classId}/edit`;
  if (!canEdit) return <StateChip word={state.chip} tint={state.tint} />;

  const openPublish = async () => {
    if (checking) return;
    setErr(null);
    let clash: RoomClash = null;
    if (roomId && startsAt && endsAt && !isVenueClass) {
      /* busy while the room is checked, so a second tap cannot open two sheets */
      setChecking(true);
      const s = istParts(startsAt);
      const e = istParts(endsAt);
      clash = await checkRoomClashAction({ businessId, roomId, date: s.date, startTime: s.time, endTime: e.time, excludeClassId: classId });
      setChecking(false);
    }
    setAsking({ clash });
  };
  const publish = async () => {
    setBusy(true);
    const fd = new FormData();
    fd.set("classId", classId);
    fd.set("businessId", businessId);
    const out = await publishClassAction({ error: null }, fd);
    setBusy(false);
    if (out.error) {
      setErr(out.error);
      return;
    }
    setAsking(null);
    toast("Published — it's on sale");
    router.refresh();
  };

  return (
    <>
      <StateChip word={state.chip} tint={state.tint} />
      {state.kind === "ready" ? (
        <>
          <Link href={editHref} style={cardBtn(false)}>
            Edit
          </Link>
          <button type="button" data-testid="card-publish" aria-label={`Publish ${title}`} disabled={checking} onClick={() => void openPublish()} style={greenBtn}>
            {checking ? "Checking…" : "Publish"}
          </button>
        </>
      ) : state.kind === "fix" ? (
        <Link href={editHref} data-testid="card-fix" style={cardBtn(true)}>
          {state.fix === "studio" ? "Pick another studio" : state.fix === "teacher" ? "Ask someone else" : "Edit"}
        </Link>
      ) : (
        <>
          <Link href={editHref} style={cardBtn(false)}>
            Edit
          </Link>
          {askedTeacherId ? <WithdrawButton title={title} classPersonId={askedTeacherId} /> : null}
        </>
      )}
      <ErrorLine text={asking ? null : err} />
      {asking ? (
        asking.clash ? (
          <ConfirmDialog
            title="That room is taken"
            body={`${room ?? "The room"} already has ${asking.clash.label} at ${asking.clash.at}. Pick another slot.`}
            keepWord="Back"
            goWord="Change the slot"
            tone="go"
            onKeep={() => setAsking(null)}
            onGo={() => router.push(editHref)}
          />
        ) : (
          <ConfirmDialog
            title={`Publish ${title}?`}
            body={`${when} · ${capacity} spots. It goes on sale at once.`}
            keepWord="Not yet"
            goWord="Publish"
            tone="go"
            busy={busy}
            err={err}
            onKeep={() => setAsking(null)}
            onGo={() => void publish()}
          />
        )
      ) : null}
    </>
  );
}

/** SCAN — the door of a class you run, while it is open. The class page opens
 *  straight onto the camera (`?open=scan`) and re-checks who may.
 *  ⚠ No Register button on a card (11 Oct 2026, the user: "remove register
 *  button from class cards") — the card itself opens the class page, whose
 *  Attendance tab is the register; `?open=register` still works for old links. */
export function ScanButton({ path, title }: { path: string; title: string }) {
  return (
    <Link href={`${path}?open=scan`} aria-label={`Scan a code at ${title}`} data-testid="card-scan" style={greenBtn}>
      Scan
    </Link>
  );
}

/** ⚠ ONE SWITCH IN THE CLASSES GEAR (11 Oct 2026, `20261016090000`): "Taking
 *  requests". For a PERSON it writes both class kinds of `inbox_off` at once
 *  (teach + assist) and leaves the team and crew kinds as they were; for a
 *  STUDIO it is `takes_room_requests`. The database refuses an ask that is
 *  switched off, in words that name the person, so off really turns new asks
 *  away — the ones already made are untouched. */
export function TakingRequestsSwitch(
  props: { mode: "person"; off: string[] } | { mode: "studio"; businessId: string; on: boolean }
) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const classKinds = ["teach", "assist"];
  const startOn = props.mode === "person" ? !classKinds.some((k) => props.off.includes(k)) : props.on;
  const [on, setOn] = useState(startOn);

  const flip = async () => {
    const next = !on;
    setOn(next);
    setErr(null);
    setBusy(true);
    const out =
      props.mode === "person"
        ? await setInboxOffAction({ off: [...props.off.filter((k) => !classKinds.includes(k)), ...(next ? [] : classKinds)] })
        : await setRoomRequestsAction({ businessId: props.businessId, on: next });
    setBusy(false);
    if (out.error) {
      setErr(out.error);
      setOn(!next);
      return;
    }
    router.refresh();
  };

  /* ⚠ THE SHARED ROW (11 Oct 2026) — an icon, the label, one line, the switch;
     the sheet's own line ("Off turns new asks away.") is the sheet's now. The
     accessible name is still "Taking requests". */
  return (
    <div data-testid="request-settings">
      <SettingRow
        icon={SETTING_ICONS[props.mode === "person" ? "class" : "room"]}
        tint="#0D9488"
        label="Taking requests"
        note={props.mode === "person" ? "Studios and artists asking you to teach or assist on a class" : "Artists asking to hold a class in one of your rooms"}
        on={on}
        busy={busy}
        onClick={() => void flip()}
      />
      {err ? (
        <div role="alert" style={{ fontSize: 11.5, color: "#F87171", marginTop: 6 }}>
          {err}
        </div>
      ) : null}
    </div>
  );
}

/** SHARE — the phone's own share sheet, or the link copied */
export function ShareButton({ path, title }: { path: string; title: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      aria-label={`Share ${title}`}
      data-testid="card-share"
      onClick={async () => {
        const url = `${window.location.origin}${path}`;
        try {
          if (navigator.share) {
            await navigator.share({ title, url });
            return;
          }
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        } catch {
          /* a cancelled share sheet is not an error */
        }
      }}
      style={cardBtn(false)}
    >
      {copied ? "Link copied" : "Share"}
    </button>
  );
}
