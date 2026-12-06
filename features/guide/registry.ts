/** THE GUIDE'S ONE REGISTRY (30 Nov 2026, the user: "Guide with tips +
 *  walkthroughs + a signed-out demo tour").
 *
 *  Every page that has a guide is ONE entry here, keyed by its route pattern and
 *  shaped by the ROLE of the person looking — so a page without a tip is visible
 *  as a missing entry rather than as a component that forgot. A plain module (no
 *  "use client"), so a server component may read it too.
 *
 *  A step points at its target either by `tour` (an element carrying
 *  `data-tour="<id>"`) or by `css` (an existing test id, or an element in a file
 *  the guide may not edit). A target that is not on the page is SKIPPED, never
 *  an error — the same page draws differently for different people. */

export type GuideRole = "person" | "artist" | "studio" | "crew" | "signedOut";

export interface GuideCtx {
  role: GuideRole;
  meId: string | null;
  /** businesses this account runs (owner or manager) */
  studioIds: string[];
  /** crews this account leads */
  crewIds: string[];
}

export interface GuideAction {
  label: string;
  href: string;
}

export interface GuideStep {
  tour?: string;
  css?: string;
  text: string;
}

export interface GuideEntry {
  /** page key — `seen:<key>` is the first-visit flag; `[a-z0-9-]` only */
  key: string;
  title: string;
  description: string;
  /** the "start here" tip for this role, drawn first in the sheet */
  startHere?: string;
  actions: GuideAction[];
  steps: GuideStep[];
  /** false for the generic fallback: no first-visit card is shown for it */
  registered: boolean;
}

/* ---- shared steps --------------------------------------------------------- */

const BELL: GuideStep = { tour: "bell", text: "The bell — everything that needs you lands here." };
const SWITCHER: GuideStep = { tour: "switcher", text: "Your picture opens the drawer: your profiles, your tools and Settings." };
const HELP: GuideStep = { tour: "guide", text: "This ? is on every page. Press it whenever you are not sure what a page does." };
const NAV: GuideStep = { tour: "nav", text: "The bar at the bottom takes you between Discover and Pulse." };
const DESK_TOP: GuideStep = { css: '[data-testid="desk-top"]', text: "The top of the page: its name and what changes the view." };
const DESK_ADD: GuideStep = { tour: "desk-add", text: "Add something new here — it opens over this page." };
const DESK_BODY: GuideStep = { css: '[data-testid="desk-body"]', text: "The list itself. Press a card to open it." };

/* ---- the registry --------------------------------------------------------- */

type Builder = (m: RegExpMatchArray, ctx: GuideCtx) => Omit<GuideEntry, "registered"> | null;

interface Route {
  pattern: RegExp;
  build: Builder;
}

const signedIn = (ctx: GuideCtx) => ctx.role !== "signedOut";

const ROUTES: Route[] = [
  {
    pattern: /^\/discover\/?$/,
    build: (_m, ctx) => ({
      key: "discover",
      title: "Discover",
      description: "Find classes, studios, artists and dance styles near you.",
      startHere:
        ctx.role === "signedOut"
          ? "Start here: pick a class below and open it — you can look around without an account."
          : ctx.role === "studio"
            ? "You are in a studio — switch to yourself in the drawer to book classes."
            : "Start here: set where you are, then press a class to book it.",
      actions: [
        { label: "Classes", href: "/discover?tab=classes" },
        { label: "Studios", href: "/discover?tab=studios" },
        { label: "Artists", href: "/discover?tab=artists" },
        { label: "Dance styles", href: "/discover?tab=styles" },
        ...(signedIn(ctx) ? [{ label: "Pulse", href: "/pulse" }] : [{ label: "Sign in", href: "/login" }]),
      ],
      steps: [
        { tour: "discover-title", text: "This is Discover — the whole of DanceOS, near you." },
        { tour: "discover-place", text: "Set an address, or use Near me — everything below is measured from it." },
        { tour: "discover-dock", text: "Switch between classes, studios, artists and styles." },
        { tour: "discover-shelf", text: "The list, with filters and sort under its heading." },
        { css: '[data-card="session"]', text: "Press a class card to see the class and book it." },
        ...(signedIn(ctx) ? [NAV, BELL, SWITCHER] : []),
        HELP,
      ],
    }),
  },
  {
    pattern: /^\/pulse\/?$/,
    build: () => ({
      key: "pulse",
      title: "Pulse",
      description: "Your day: upcoming classes, your record and where you stand.",
      startHere: "Start here: your upcoming classes are the first list.",
      actions: [
        { label: "My classes", href: "/my-classes" },
        { label: "Calendar", href: "/calendar" },
        { label: "Rankings", href: "/rankings" },
        { label: "Discover", href: "/discover" },
      ],
      steps: [
        { css: '[data-testid="big-qr"]', text: "Your own QR — show it at the door to be checked in." },
        { css: '[data-testid="pulse-shortcuts"]', text: "Quick add — shortcuts you can arrange." },
        { tour: "pulse-today", text: "Your next classes, soonest first." },
        { tour: "pulse-record", text: "Your record: what you taught, assisted and trained." },
        { tour: "pulse-board", text: "The board — where you stand in your city." },
        NAV,
        HELP,
      ],
    }),
  },
  {
    pattern: /^\/person\/([^/]+)\/?$/,
    build: (m, ctx) =>
      m[1] !== ctx.meId
        ? null
        : {
            key: "profile",
            title: "Your profile",
            description: "This is your page — what everybody else sees, with your editors on it.",
            startHere: "Start here: press the pencil to edit your picture, styles and links.",
            actions: [
              { label: "Your stats", href: `/person/${ctx.meId}/stats` },
              { label: "Settings", href: "?settings=1" },
              { label: "Discover", href: "/discover" },
            ],
            steps: [
              { css: '[data-testid="hero-corner"]', text: "The pencil turns edit mode on — every editor appears." },
              { css: '[data-testid="hero-rail"]', text: "Your posters swipe across the top." },
              { css: '[data-testid="hero-eyebrow"]', text: "Who you are on DanceOS, and your account number." },
              SWITCHER,
              HELP,
            ],
          },
  },
  {
    pattern: /^\/studio\/([^/]+)\/?$/,
    build: (m, ctx) =>
      !ctx.studioIds.includes(m[1])
        ? null
        : {
            key: "studio-home",
            title: "Your studio",
            description: "The studio's page — what dancers see, with your editors on it.",
            startHere: "Start here: open the drawer for the studio's tools — Classes, Team, Rooms and more.",
            actions: [
              { label: "Classes", href: `/business/${m[1]}/classes` },
              { label: "Team", href: `/business/${m[1]}/staff` },
              { label: "Rooms", href: `/business/${m[1]}/rooms` },
              { label: "Money", href: `/business/${m[1]}/money` },
            ],
            steps: [
              { css: '[data-testid="hero-corner"]', text: "The pencil turns edit mode on." },
              { css: '[data-testid="hero-rail"]', text: "The studio's posters." },
              SWITCHER,
              HELP,
            ],
          },
  },
  {
    pattern: /^\/crew\/([^/]+)\/?$/,
    build: (m, ctx) =>
      !ctx.crewIds.includes(m[1])
        ? null
        : {
            key: "crew-home",
            title: "Your crew",
            description: "The crew's page, with the roster and your editors on it.",
            startHere: "Start here: open the drawer for the crew's Team, Practice and Routines.",
            actions: [
              { label: "Team", href: `/crews/${m[1]}/manage/team` },
              { label: "Practice", href: `/crews/${m[1]}/manage/practice` },
              { label: "Routines", href: `/crews/${m[1]}/manage/routines` },
              { label: "Crews", href: "/crews" },
            ],
            steps: [{ css: '[data-testid="hero-corner"]', text: "The pencil turns edit mode on." }, SWITCHER, HELP],
          },
  },
  {
    pattern: /^\/my-classes\/?$/,
    build: () => ({
      key: "my-classes",
      title: "Your classes",
      description: "Everything you book, teach and assist — what needs you first.",
      startHere: "Start here: To do is what is waiting on you.",
      actions: [
        { label: "To do", href: "/my-classes?tab=todo" },
        { label: "Upcoming", href: "/my-classes?tab=upcoming" },
        { label: "Past", href: "/my-classes?tab=past" },
        { label: "Find a class", href: "/discover?tab=classes" },
      ],
      steps: [
        { css: '[data-testid="classes-chips"]', text: "Narrow the list: booked, teaching or assisting." },
        { css: '[data-testid="classes-todo"]', text: "Asks waiting on you — accept or decline on the card." },
        { css: '[data-card="session"]', text: "Press a class to open it." },
        HELP,
      ],
    }),
  },
  {
    pattern: /^\/calendar\/?$/,
    build: () => ({
      key: "calendar",
      title: "Calendar",
      description: "Your classes and practices by day, week or month.",
      startHere: "Start here: the ☰ menu switches the view and what is shown.",
      actions: [
        { label: "Your classes", href: "/my-classes" },
        { label: "Pulse", href: "/pulse" },
      ],
      steps: [
        { css: '[data-testid="cal-title"]', text: "The month — press it to open a small calendar." },
        { css: '[data-testid="cal-today"]', text: "Jump back to today." },
        { css: '[data-testid="calendar-sync"]', text: "Sync it to Google or Apple Calendar." },
        { css: '[data-testid="cal-pill"]', text: "Press a session to open it." },
        HELP,
      ],
    }),
  },
  {
    pattern: /^\/inbox\/?$/,
    build: () => ({
      key: "inbox",
      title: "Inbox",
      description: "Enquiries — people who want to book you or your studio.",
      startHere: "Start here: open an enquiry to quote, accept or decline it.",
      actions: [
        { label: "Your classes", href: "/my-classes?tab=todo" },
        { label: "Teams", href: "/team" },
      ],
      steps: [
        { css: '[data-testid="inbox-title"]', text: "Your enquiries — received, sent and completed." },
        { css: '[data-testid="enquiry-settings"]', text: "Choose which kinds of enquiry you take." },
        { css: '[data-testid="enquiries-chips"]', text: "Narrow the list." },
        HELP,
      ],
    }),
  },
  {
    pattern: /^\/business\/([^/]+)\/classes\/?$/,
    build: (m) => ({
      key: "business-classes",
      title: "Classes",
      description: "The studio's classes — what needs you, what is coming and what has run.",
      startHere: "Start here: Add Class — save it, and publish once its teacher says yes.",
      actions: [
        { label: "Add Class", href: `/business/${m[1]}/classes?new=1` },
        { label: "Calendar", href: `/business/${m[1]}/calendar` },
        { label: "Rooms", href: `/business/${m[1]}/rooms` },
      ],
      steps: [DESK_TOP, DESK_ADD, { css: '[data-testid="classes-chips"]', text: "Your own classes, or guest artists'." }, { css: '[data-card="session"]', text: "Press a class to open it and run its register." }, HELP],
    }),
  },
  {
    pattern: /^\/business\/([^/]+)\/staff\/?$/,
    /* ⚠ WHOSE TEAM (6 Dec 2026, the user: "guide can be made better") — an
       artist's own Team desk read "this studio's team"; and Earnings is Money now */
    build: (m, ctx) => ({
      key: "business-team",
      title: "Team",
      description:
        ctx.role === "studio"
          ? "Your team, guest artists and renters — press a card for its money and work."
          : "Your team, the studios you teach at and your crews — press a card for its money and work.",
      startHere: "Start here: Add Team Members — they join when they say yes.",
      actions: [
        { label: "Add Team Members", href: `/business/${m[1]}/staff` },
        ...(ctx.role === "studio"
          ? []
          : [
              { label: "Studios", href: `/business/${m[1]}/staff?show=studios` },
              { label: "Crews", href: `/business/${m[1]}/staff?show=crews` },
            ]),
        { label: "Money", href: `/business/${m[1]}/money` },
      ],
      steps: [DESK_TOP, DESK_ADD, DESK_BODY, HELP],
    }),
  },
  {
    pattern: /^\/business\/([^/]+)\/students\/?$/,
    build: (m) => ({
      key: "business-students",
      title: "Students",
      description: "Everybody who has danced here or holds one of your passes.",
      startHere: "Start here: students appear on their own when they check in — invite new ones from the top.",
      actions: [
        { label: "Memberships", href: `/business/${m[1]}/memberships` },
        { label: "Classes", href: `/business/${m[1]}/classes` },
      ],
      steps: [DESK_TOP, DESK_ADD, DESK_BODY, HELP],
    }),
  },
  {
    pattern: /^\/business\/([^/]+)\/rooms\/?$/,
    build: (m) => ({
      key: "business-rooms",
      title: "Rooms",
      description: "The studio's rooms — a class is held in one, and its capacity caps the class.",
      startHere: "Start here: Add a room with its capacity and amenities.",
      actions: [
        { label: "Add a room", href: `/business/${m[1]}/rooms?new=1` },
        { label: "Classes", href: `/business/${m[1]}/classes` },
      ],
      steps: [DESK_TOP, { css: '[data-testid="rooms-studio"]', text: "The studio's address, from its map pin." }, DESK_ADD, DESK_BODY, HELP],
    }),
  },
  {
    /* the Money page (money re-cut part 8) — Earnings is one of its tabs */
    pattern: /^\/business\/([^/]+)\/money\/?$/,
    build: (m) => ({
      key: "business-earnings",
      title: "Money",
      description: "Everything paid in and out, in four tabs: To do · Activity · Earnings · Settings.",
      startHere: "Start here: To do — refunds to decide and people to pay.",
      actions: [
        { label: "To do", href: `/business/${m[1]}/money?show=todo` },
        { label: "Activity", href: `/business/${m[1]}/money?show=activity` },
        { label: "Earnings", href: `/business/${m[1]}/money?show=earnings` },
        { label: "Settings", href: `/business/${m[1]}/money?show=settings` },
      ],
      steps: [DESK_TOP, { css: '[data-testid="earn-trend"]', text: "The shape of it — press a column to read that day." }, { css: '[data-testid="earn-line"]', text: "Every line opens onto the rows behind it." }, HELP],
    }),
  },
  {
    /* your own Money (6 Dec 2026) — it had no entry, so the ? drew the generic sheet */
    pattern: /^\/money\/?$/,
    build: () => ({
      key: "money",
      title: "Money",
      description: "What you paid, were paid and are owed — To do · Activity · Earnings · Settings.",
      startHere: "Start here: To do — anything waiting on you.",
      actions: [
        { label: "To do", href: "/money?show=todo" },
        { label: "Activity", href: "/money?show=activity" },
        { label: "Earnings", href: "/money?show=earnings" },
        { label: "Settings", href: "/money?show=settings" },
      ],
      steps: [DESK_TOP, DESK_BODY, HELP],
    }),
  },
  {
    /* "You & {name}" — one page per person, studio or crew (6 Dec 2026) */
    pattern: /^\/with\/(person|business|crew)\/([^/]+)\/?$/,
    build: (m) => ({
      key: "with",
      title: "You & them",
      description:
        m[1] === "crew"
          ? "One crew you are in — its practices and how you stand."
          : "Everything between you and them — money, classes and rent, in tabs.",
      startHere: m[1] === "crew" ? "Start here: Practices — what is coming." : "Start here: Money — what is owed either way, and Pay.",
      actions: [
        { label: "Team", href: "/team" },
        { label: "Money", href: "/money" },
      ],
      steps: [DESK_TOP, DESK_BODY, HELP],
    }),
  },
  {
    /* one routine (6 Dec 2026) */
    pattern: /^\/routines\/([^/]+)\/?$/,
    build: () => ({
      key: "routine",
      title: "A routine",
      description: "One routine — its song and video, the classes it is on and who learned it.",
      startHere: "Start here: Song and Video play it; put it on a class from the class page.",
      actions: [
        { label: "All routines", href: "/routines" },
        { label: "Your classes", href: "/my-classes" },
      ],
      steps: [DESK_TOP, DESK_BODY, HELP],
    }),
  },
  {
    /* a crew leader's desks (6 Dec 2026) — Team, Practice, Routines */
    pattern: /^\/crews\/([^/]+)\/manage\/(team|practice|routines)\/?$/,
    build: (m) => ({
      key: `crew-${m[2]}`,
      title: m[2] === "team" ? "Crew team" : m[2] === "practice" ? "Crew practice" : "Crew routines",
      description:
        m[2] === "team"
          ? "Who is in the crew, and who you have asked."
          : m[2] === "practice"
            ? "The crew's practices — arrange one and the crew is told."
            : "The crew's routines — live ones show on the crew's page.",
      startHere: m[2] === "team" ? "Start here: ask people onto the crew." : m[2] === "practice" ? "Start here: add a practice." : "Start here: Add Routine.",
      actions: [
        { label: "Team", href: `/crews/${m[1]}/manage/team` },
        { label: "Practice", href: `/crews/${m[1]}/manage/practice` },
        { label: "Routines", href: `/crews/${m[1]}/manage/routines` },
        { label: "Crew page", href: `/crew/${m[1]}` },
      ],
      steps: [DESK_TOP, DESK_ADD, DESK_BODY, HELP],
    }),
  },
  {
    pattern: /^\/business\/([^/]+)\/memberships\/?$/,
    build: (m) => ({
      key: "business-memberships",
      title: "Memberships",
      description: "Hour passes this studio sells, and who holds them.",
      startHere: "Start here: Add Membership — a name, hours, a price and how many.",
      actions: [
        { label: "Add Membership", href: `/business/${m[1]}/memberships?new=1` },
        { label: "Students", href: `/business/${m[1]}/students` },
      ],
      steps: [DESK_TOP, DESK_ADD, DESK_BODY, HELP],
    }),
  },
  {
    pattern: /^\/memberships\/?$/,
    build: () => ({
      key: "memberships",
      title: "Memberships",
      description: "The passes you hold, and what each has left.",
      startHere: "Start here: buy a pass on a studio's page, then pay for a class with it.",
      actions: [{ label: "Find a studio", href: "/discover?tab=studios" }],
      steps: [DESK_TOP, DESK_BODY, HELP],
    }),
  },
  {
    pattern: /^\/routines\/?$/,
    build: () => ({
      key: "routines",
      title: "Routines",
      description: "Your routines — a song and a video — and the classes that teach them.",
      startHere: "Start here: Add Routine, then put it on a class from the class page.",
      actions: [{ label: "Add Routine", href: "/routines?new=1" }],
      steps: [DESK_TOP, DESK_ADD, DESK_BODY, HELP],
    }),
  },
  {
    pattern: /^\/practice\/?$/,
    build: () => ({
      key: "practice",
      title: "Practice",
      description: "Your crews' practices, coming and past.",
      startHere: "Start here: a crew leader arranges a practice; the crew is told.",
      actions: [
        { label: "Crews", href: "/crews" },
        { label: "Calendar", href: "/calendar" },
      ],
      steps: [DESK_TOP, DESK_BODY, HELP],
    }),
  },
  {
    pattern: /^\/crews\/?$/,
    build: () => ({
      key: "crews",
      title: "Crews",
      description: "The crews you lead and the crews you dance in.",
      startHere: "Start here: Add Crew, then ask people onto it.",
      actions: [
        { label: "Add Crew", href: "/crews?new=1" },
        { label: "Practice", href: "/practice" },
      ],
      steps: [DESK_TOP, DESK_ADD, DESK_BODY, HELP],
    }),
  },
  {
    pattern: /^\/business\/?$/,
    build: () => ({
      key: "studios",
      title: "Studios",
      description: "The studios you run, and the ones you teach or learn at.",
      startHere: "Start here: Add Studio — it goes on Discover once DanceOS verifies it.",
      actions: [{ label: "Add Studio", href: "/business?new=1" }],
      steps: [DESK_TOP, DESK_ADD, DESK_BODY, HELP],
    }),
  },
  {
    pattern: /^\/team\/?$/,
    build: () => ({
      key: "teams",
      title: "Team",
      description: "The studios you are on or teach at, your crews, and invitations to join one.",
      startHere: "Start here: answer an invitation with Join or Decline.",
      actions: [
        { label: "Studios", href: "/team?show=studios" },
        { label: "Crews", href: "/team?show=crews" },
        { label: "Your classes", href: "/my-classes" },
      ],
      steps: [DESK_TOP, DESK_BODY, HELP],
    }),
  },
  {
    pattern: /^\/notifications\/?$/,
    build: () => ({
      key: "notifications",
      title: "Notifications",
      description: "Everything DanceOS told you, newest first.",
      startHere: "Start here: swipe a row to mark it read.",
      actions: [{ label: "Pulse", href: "/pulse" }],
      steps: [
        { css: '[data-testid="notif-chips"]', text: "Narrow by area." },
        { css: '[data-testid="notif-read-all"]', text: "Mark everything read." },
        { css: '[data-testid="notif-settings"]', text: "Choose what reaches you, here and by push." },
        HELP,
      ],
    }),
  },
  {
    pattern: /^\/c\/([^/]+)\/?$/,
    build: (_m, ctx) => ({
      key: "class-page",
      title: "A class",
      description: "Everything about one class — when, where, who teaches it, and booking.",
      startHere: ctx.role === "signedOut" ? "Start here: sign in from the bar at the bottom to book it." : "Start here: book from the bar at the bottom.",
      actions: [
        { label: "Your classes", href: "/my-classes" },
        { label: "More classes", href: "/discover?tab=classes" },
      ],
      steps: [
        { css: '[data-testid="class-head"]', text: "The class: its style, its teacher and its studio." },
        { css: '[data-testid="class-page-card"]', text: "When it is, and how many places are left." },
        { css: '[data-testid="class-place"]', text: "Where it is held — open it in Maps." },
        {
          css: 'a[href^="/login?next=%2Fc%2F"], [data-testid="enroll-button"], [data-testid="book-now"]',
          text: "Book from here. A paid class asks how you are paying.",
        },
        HELP,
      ],
    }),
  },
];

/** The generic sheet for a page with no entry. */
function generic(ctx: GuideCtx): GuideEntry {
  return {
    key: "page",
    title: "This page",
    description: "Every page in DanceOS has the same frame: the bell, your profiles and this help.",
    startHere: ctx.role === "signedOut" ? "Sign in to book, follow and keep your record." : undefined,
    actions:
      ctx.role === "signedOut"
        ? [
            { label: "Discover", href: "/discover" },
            { label: "Sign in", href: "/login" },
          ]
        : [
            { label: "Discover", href: "/discover" },
            { label: "Pulse", href: "/pulse" },
            { label: "Settings", href: "?settings=1" },
          ],
    steps: ctx.role === "signedOut" ? [NAV, HELP] : [BELL, SWITCHER, NAV, HELP],
    registered: false,
  };
}

/** The guide for a pathname and the person looking. Always answers. */
export function guideFor(pathname: string, ctx: GuideCtx): GuideEntry {
  for (const route of ROUTES) {
    const m = pathname.match(route.pattern);
    if (!m) continue;
    const built = route.build(m, ctx);
    if (built) return { ...built, actions: built.actions.slice(0, 5), registered: true };
  }
  return generic(ctx);
}

/** The signed-out "Try the app" tour, page by page (Discover → a class → its
 *  booking bar → Pulse). Read-only: nothing is booked or written. */
export const TRY_TOUR_STEPS: Record<"discover" | "class", GuideStep[]> = {
  discover: [
    { tour: "discover-title", text: "Welcome to DanceOS. This is Discover — dance near you." },
    { tour: "discover-place", text: "Everything is measured from here: an address, or Near me." },
    { tour: "discover-dock", text: "Classes, studios, artists and dance styles." },
    { css: '[data-card="session"]', text: "Press a class card to open the class — try it now." },
  ],
  class: [
    { css: '[data-testid="class-head"]', text: "A class page: the style, the teacher and the studio." },
    { css: '[data-testid="class-page-card"]', text: "When it is, and how many places are left." },
    {
      css: 'a[href^="/login?next=%2Fc%2F"]',
      text: "This is where you book. Sign in and the seat is one press — that's the tour!",
    },
  ],
};

/** Every page key the registry can name — what "Reset all tips" clears. */
export const GUIDE_PAGE_KEYS = [
  "discover",
  "pulse",
  "profile",
  "studio-home",
  "crew-home",
  "my-classes",
  "calendar",
  "inbox",
  "business-classes",
  "business-team",
  "business-students",
  "business-rooms",
  "business-earnings",
  "business-memberships",
  "memberships",
  "routines",
  "practice",
  "crews",
  "studios",
  "teams",
  "notifications",
  "class-page",
  "money",
  "with",
  "routine",
  "crew-team",
  "crew-practice",
  "crew-routines",
] as const;
