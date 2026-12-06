"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Portal } from "@/components/ui/Portal";
import { FORM_TITLE } from "@/components/ui/formTitle";
import { useCloseOnBack } from "@/lib/hooks/useCloseOnBack";
import { INK, SKY } from "@/lib/design/tokens";
import { GUIDE_PAGE_KEYS, TRY_TOUR_STEPS, guideFor, type GuideCtx, type GuideEntry } from "@/features/guide/registry";
import { resetMyGuideAction, setMyGuideAction } from "@/features/guide/server-actions/guide";
import { readTry, subscribeTry, writeTry } from "@/features/guide/tryTour";
import { Walkthrough } from "@/features/guide/components/Walkthrough";

/** THE GUIDE LAYER (30 Nov 2026) — everything the `?` chip and the first visit
 *  draw, mounted once by the chrome on every page.
 *
 *  ⚠ Nothing here writes state in an effect: what is open is either a prop the
 *  chrome derives from the address, or state KEYED on the pathname it was opened
 *  for, so a navigation closes it by no longer matching. The account's flags
 *  arrive from the layout and local presses override them at once, so a "Got it"
 *  never waits on the round trip. */

const noop = () => () => {};
/** true only on the client after hydration — the first paint matches the server */
function useMounted(): boolean {
  return useSyncExternalStore(noop, () => true, () => false);
}

const SCRIM: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  background: "rgba(0,0,0,.6)",
  display: "flex",
  alignItems: "flex-end",
  justifyContent: "center",
  zIndex: 965,
};
const PANEL: React.CSSProperties = {
  width: "100%",
  maxWidth: 430,
  maxHeight: "78dvh",
  overflowY: "auto",
  background: "var(--solid)",
  color: INK,
  borderRadius: "24px 24px 0 0",
  padding: "16px var(--dos-gutter) calc(26px + var(--dos-safe-bottom))",
  boxSizing: "border-box",
  animation: "dosSheetUp .28s cubic-bezier(.22,.9,.34,1)",
};
const HANDLE = <div aria-hidden="true" style={{ width: 40, height: 4, borderRadius: 2, background: "var(--el)", margin: "0 auto 14px" }} />;
const ROW_BTN: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 10,
  width: "100%",
  minHeight: 48,
  padding: "12px 14px",
  borderRadius: 14,
  border: "1.5px solid var(--el)",
  background: "var(--card)",
  color: INK,
  fontWeight: 800,
  fontSize: 14,
  textAlign: "left",
  textDecoration: "none",
  cursor: "pointer",
  fontFamily: "inherit",
  boxSizing: "border-box",
  minWidth: 0,
  overflowWrap: "anywhere",
};
const PRIMARY: React.CSSProperties = {
  width: "100%",
  minHeight: 48,
  borderRadius: 14,
  border: "none",
  background: INK,
  color: "var(--solid)",
  fontWeight: 900,
  fontSize: 15,
  cursor: "pointer",
  fontFamily: "inherit",
};

/** a tip without its own "Start here:" — the box's label already says it */
function tipWords(text: string): string {
  const t = text.replace(/^start here:\s*/i, "");
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/* ---- the "On this page" sheet ------------------------------------------- */

function HelpSheet({
  entry,
  pathname,
  onClose,
  onShowMe,
}: {
  entry: GuideEntry;
  pathname: string;
  onClose: () => void;
  onShowMe: () => void;
}) {
  useCloseOnBack(onClose);
  return (
    <Portal>
      <div style={SCRIM} onClick={onClose}>
        <div role="dialog" aria-modal="true" aria-label="On this page" data-testid="guide-sheet" style={PANEL} onClick={(e) => e.stopPropagation()}>
          {HANDLE}
          <div style={{ fontSize: 10.5, fontWeight: 900, letterSpacing: 1, color: "var(--muted)", textTransform: "uppercase" }}>On this page</div>
          <h2 data-testid="guide-sheet-title" style={{ ...FORM_TITLE, margin: "4px 0 4px", overflowWrap: "anywhere" }}>{entry.title}</h2>
          {/* ⚠ WHAT IT IS, THEN WHERE TO START (6 Dec 2026, the user: "guide can be
              made better") — the description under the title, the tip in its own
              box with START HERE as its label (it used to read "Start here · Start
              here: …"), the doors as a two-column grid */}
          <p data-testid="guide-description" style={{ fontSize: 13.5, lineHeight: 1.45, color: "var(--sub)", margin: "0 0 12px", overflowWrap: "anywhere" }}>
            {entry.description}
          </p>
          {entry.startHere ? (
            <div
              data-testid="guide-start-here"
              style={{ border: `1.5px solid ${SKY}`, background: "rgba(90,200,250,.12)", borderRadius: 14, padding: "10px 12px", marginBottom: 14, overflowWrap: "anywhere" }}
            >
              <div style={{ fontSize: 10.5, fontWeight: 900, letterSpacing: 1, color: SKY, marginBottom: 3 }}>START HERE</div>
              <div style={{ fontSize: 13.5, fontWeight: 700, lineHeight: 1.4 }}>{tipWords(entry.startHere)}</div>
            </div>
          ) : null}
          {entry.actions.length > 0 ? (
            <>
              <div style={{ fontSize: 10.5, fontWeight: 900, letterSpacing: 1, color: "var(--muted)", textTransform: "uppercase", marginBottom: 8 }}>Go to</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8, marginBottom: 14 }}>
                {entry.actions.map((a) => {
                  const href = a.href.startsWith("?") ? `${pathname}${a.href}` : a.href;
                  return (
                    <Link key={a.label} href={href} data-testid="guide-action" onClick={onClose} style={ROW_BTN}>
                      <span style={{ minWidth: 0 }}>{a.label}</span>
                      <span aria-hidden="true" style={{ color: "var(--muted)" }}>›</span>
                    </Link>
                  );
                })}
              </div>
            </>
          ) : null}
          {entry.steps.length > 0 ? (
            <button type="button" data-testid="guide-show-me" onClick={onShowMe} style={PRIMARY}>
              Show me around · {entry.steps.length} {entry.steps.length === 1 ? "step" : "steps"}
            </button>
          ) : null}
        </div>
      </div>
    </Portal>
  );
}

/* ---- Settings › Guide ------------------------------------------------------ */

function GuideSettingsSheet({
  showCards,
  onClose,
  onReplay,
  onReset,
  onToggleCards,
  resetDone,
}: {
  showCards: boolean;
  onClose: () => void;
  onReplay: () => void;
  onReset: () => void;
  onToggleCards: () => void;
  resetDone: boolean;
}) {
  /* the replay is followed by a navigation off ?settings=1, so this closer must
     not spend an entry of its own (useCloseOnBack rule 2) */
  useCloseOnBack(onClose, true, { spend: false });
  return (
    <Portal>
      <div style={SCRIM} onClick={onClose}>
        <div role="dialog" aria-modal="true" aria-label="Guide" data-testid="guide-settings" style={PANEL} onClick={(e) => e.stopPropagation()}>
          {HANDLE}
          <h2 style={{ ...FORM_TITLE, margin: "0 0 14px" }}>Guide</h2>
          <div style={{ display: "grid", gap: 8 }}>
            <button type="button" data-testid="guide-replay" onClick={onReplay} style={ROW_BTN}>
              <span style={{ minWidth: 0 }}>Replay the tour for this page</span>
              <span aria-hidden="true" style={{ color: "var(--muted)" }}>›</span>
            </button>
            <button type="button" data-testid="guide-reset" onClick={onReset} style={ROW_BTN}>
              <span style={{ minWidth: 0 }}>{resetDone ? "Tips reset — every page will greet you again" : "Reset all tips"}</span>
            </button>
            <button
              type="button"
              role="switch"
              aria-checked={showCards}
              data-testid="guide-cards-switch"
              onClick={onToggleCards}
              style={ROW_BTN}
            >
              <span style={{ minWidth: 0 }}>Show first-visit cards</span>
              <span
                aria-hidden="true"
                style={{ width: 44, height: 26, borderRadius: 13, background: showCards ? "#10B981" : "var(--el)", position: "relative", flexShrink: 0, transition: "background .2s" }}
              >
                <span style={{ position: "absolute", top: 3, left: showCards ? 21 : 3, width: 20, height: 20, borderRadius: 10, background: "#fff", transition: "left .2s" }} />
              </span>
            </button>
          </div>
        </div>
      </div>
    </Portal>
  );
}

/* ---- the first-visit card -------------------------------------------------- */

/* ⚠ IN THE PAGE'S FLOW, NOT OVER IT (3 Dec 2026): a fixed card at the foot of
   the screen covered whatever control sat under it, so somebody who ignored it
   could not press that control — found by `shoot-money-detail`. It is portalled
   into `#dos-guide-slot`, the first child of `#dos-main`, and pushes the page down. */
function FirstVisitCard({ entry, onShowMe, onDismiss }: { entry: GuideEntry; onShowMe: () => void; onDismiss: () => void }) {
  const slot = typeof document === "undefined" ? null : document.getElementById("dos-guide-slot");
  if (!slot) return null;
  return createPortal(
      <div
        role="region"
        aria-label="New here?"
        data-testid="guide-first-visit"
        style={{
          margin: "10px auto 4px",
          width: "min(398px, calc(100% - 32px))",
          boxSizing: "border-box",
          background: "var(--solid)",
          color: INK,
          border: `1.5px solid ${SKY}`,
          borderRadius: 18,
          padding: "12px 12px 10px",
          boxShadow: "0 6px 20px rgba(0,0,0,.16)",
        }}
      >
        <div style={{ fontSize: 10.5, fontWeight: 900, letterSpacing: 1, color: "var(--muted)", textTransform: "uppercase" }}>New here?</div>
        <div style={{ fontSize: 15, fontWeight: 900, marginTop: 2, overflowWrap: "anywhere" }}>{entry.title}</div>
        <div style={{ fontSize: 13, lineHeight: 1.4, color: "var(--sub)", marginTop: 3, overflowWrap: "anywhere" }}>{entry.startHere ? tipWords(entry.startHere) : entry.description}</div>
        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
          <button
            type="button"
            data-testid="guide-first-visit-dismiss"
            onClick={onDismiss}
            style={{ flex: 1, minHeight: 44, borderRadius: 14, border: "1.5px solid var(--el)", background: "var(--card)", color: INK, fontWeight: 800, fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}
          >
            Got it
          </button>
          {entry.steps.length > 0 ? (
            <button type="button" data-testid="guide-first-visit-show" onClick={onShowMe} style={{ ...PRIMARY, flex: 1, minHeight: 44, fontSize: 14 }}>
              Show me
            </button>
          ) : null}
        </div>
      </div>,
    slot,
  );
}

/* ---- the layer ------------------------------------------------------------- */

export function GuideLayer({
  pathname,
  tourParam,
  ctx,
  guide,
  signedOut,
  sheetOpen,
  onSheetClose,
  settingsOpen,
  onSettingsClose,
  onLeaveSettings,
}: {
  pathname: string;
  /** `?tour=1` on the address — the welcome screen's "Try the app" */
  tourParam: boolean;
  ctx: GuideCtx;
  guide: Record<string, string>;
  signedOut: boolean;
  sheetOpen: boolean;
  onSheetClose: () => void;
  settingsOpen: boolean;
  onSettingsClose: () => void;
  /** take the Settings sheet/drawer down before a tour starts over the page */
  onLeaveSettings: () => void;
}) {
  const mounted = useMounted();
  const entry = guideFor(pathname, ctx);
  const [local, setLocal] = useState<Record<string, string | null>>({});
  const [tourFor, setTourFor] = useState<string | null>(null);
  const [resetDone, setResetDone] = useState(false);

  const flag = (k: string): string | null => (k in local ? local[k] : (guide[k] ?? null));

  const write = (key: string, value: string | null) => {
    setLocal((m) => ({ ...m, [key]: value }));
    void setMyGuideAction({ key, value }).catch(() => undefined);
  };

  const seenKey = `seen:${entry.key}`;
  const tourOpen = tourFor === pathname;

  /* the signed-out "Try the app" tour */
  const tryStage = useSyncExternalStore(subscribeTry, readTry, () => null);
  const onDiscover = pathname === "/discover";
  const onClass = pathname.startsWith("/c/");
  /* a tour closed on this page stays closed even when the store cannot remember it */
  const [tryClosedOn, setTryClosedOn] = useState<string | null>(null);
  const tryTour =
    signedOut && mounted && tryClosedOn !== pathname
      ? onDiscover && (tryStage === "discover" || (tourParam && tryStage === null))
        ? "discover"
        : onClass && (tryStage === "discover" || tryStage === "class")
          ? "class"
          : null
      : null;

  const showFirstVisit =
    mounted &&
    !signedOut &&
    entry.registered &&
    !sheetOpen &&
    !settingsOpen &&
    !tourOpen &&
    flag(seenKey) !== "1" &&
    flag("off") !== "1";

  const startTour = () => setTourFor(pathname);

  const resetAll = () => {
    const keys = new Set<string>(GUIDE_PAGE_KEYS.map((k) => `seen:${k}`));
    for (const k of Object.keys(guide)) if (k.startsWith("seen:")) keys.add(k);
    for (const k of Object.keys(local)) if (k.startsWith("seen:")) keys.add(k);
    const list = [...keys];
    setLocal((m) => {
      const next = { ...m };
      for (const k of list) next[k] = null;
      return next;
    });
    setResetDone(true);
    void resetMyGuideAction({ keys: list }).catch(() => undefined);
  };

  return (
    <>
      {sheetOpen ? (
        <HelpSheet
          entry={entry}
          pathname={pathname}
          onClose={onSheetClose}
          onShowMe={() => {
            onSheetClose();
            if (!signedOut) write(seenKey, "1");
            startTour();
          }}
        />
      ) : null}

      {settingsOpen && !signedOut ? (
        <GuideSettingsSheet
          showCards={flag("off") !== "1"}
          resetDone={resetDone}
          onClose={onSettingsClose}
          onReplay={() => {
            onSettingsClose();
            onLeaveSettings();
            startTour();
          }}
          onReset={resetAll}
          onToggleCards={() => write("off", flag("off") === "1" ? null : "1")}
        />
      ) : null}

      {showFirstVisit ? (
        <FirstVisitCard
          entry={entry}
          onDismiss={() => write(seenKey, "1")}
          onShowMe={() => {
            write(seenKey, "1");
            startTour();
          }}
        />
      ) : null}

      {mounted && tourOpen ? (
        <Walkthrough key={pathname} title={`Tour: ${entry.title}`} steps={entry.steps} onClose={() => setTourFor(null)} />
      ) : null}

      {tryTour === "discover" && !tourOpen && !sheetOpen ? (
        <Walkthrough
          key="try-discover"
          title="Try the app"
          steps={TRY_TOUR_STEPS.discover}
          doneLabel="Got it"
          onClose={() => {
            setTryClosedOn(pathname);
            writeTry("done");
          }}
          onDone={() => {
            setTryClosedOn(pathname);
            writeTry("class");
          }}
        />
      ) : null}

      {tryTour === "class" && !tourOpen && !sheetOpen ? (
        <Walkthrough
          key="try-class"
          title="Try the app"
          steps={TRY_TOUR_STEPS.class}
          doneLabel="Finish"
          onClose={() => {
            setTryClosedOn(pathname);
            writeTry("done");
          }}
          onDone={() => {
            setTryClosedOn(pathname);
            writeTry("done");
          }}
        />
      ) : null}
    </>
  );
}
