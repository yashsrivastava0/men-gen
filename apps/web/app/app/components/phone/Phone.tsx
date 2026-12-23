import {
  Bell,
  BookOpen,
  CalendarDays,
  ChartNoAxesColumn,
  Check,
  CircleCheck,
  Clock,
  Heart,
  Home,
  Info,
  List,
  Lock,
  Map as MapIcon,
  MessageCircle,
  Plus,
  ReceiptText,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Star,
  TriangleAlert,
  Truck,
  User,
  Users,
  UtensilsCrossed,
  Wrench,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { type CSSProperties, type ReactNode, useState } from "react";
import { cn } from "~/lib/cn";
import { PreviewArt } from "./PreviewArt";
import type { IconKey, Platform, PreviewBlock, PreviewModel, PreviewScreen } from "./types";

const ICONS: Record<IconKey, typeof Home> = {
  home: Home,
  menu: UtensilsCrossed,
  bag: ShoppingBag,
  receipt: ReceiptText,
  user: User,
  calendar: CalendarDays,
  search: Search,
  bell: Bell,
  check: Check,
  chart: ChartNoAxesColumn,
  map: MapIcon,
  chat: MessageCircle,
  settings: Settings,
  heart: Heart,
  star: Star,
  users: Users,
  shield: ShieldCheck,
  wrench: Wrench,
  book: BookOpen,
  cart: ShoppingCart,
  clock: Clock,
  plus: Plus,
  list: List,
  truck: Truck,
};

/** What a tap on a part does. */
export interface Tap {
  go: () => void;
  /** The name of the screen it opens. */
  opens?: string;
}
/** `item`: one tab of the bar, or one chip of a row. Null: a tap does nothing there. */
export type TapAt = (block: number, item?: number) => Tap | null;

export interface PhoneProps {
  /** The app to show. Without one the phone shows a calm, empty screen. */
  model?: PreviewModel | null;
  /** Which screen of the model (default: the first). */
  screenId?: string;
  /** How many blocks are visible, counted from the top; newly visible ones animate in. */
  reveal?: number;
  className?: string;
  style?: CSSProperties;
  /** Replaces the app screen with custom content (still inside the frame and status bar). */
  children?: ReactNode;
  /** Accessible name; the phone is a picture of an example app, not a real device. */
  label?: string;
  /** Draws without animation (thumbnails and long lists): nothing is measured or animated. */
  still?: boolean;
  /**
   * With `reveal`: the parts not decided yet are drawn too, only lighter, in the app's own colours, and
   * each one comes forward in place, so the screen never jumps as it fills in.
   * Without it, hidden parts take no room (the homepage sketch grows from the top).
   */
  placeholders?: boolean;
  /** The part an answer just changed (its place among the blocks): it lights up once per `touchKey`. */
  touched?: number;
  touchKey?: string | number;
  /** The app can be used: parts that lead somewhere are buttons, long screens scroll. */
  tapAt?: TapAt;
  /** Real content in place of the screen's parts; its tabs stay. */
  instead?: ReactNode;
  /**
   * The phone to picture (V3's iPhone / Android switch): an iPhone has the camera island, an
   * Android phone a single punch-hole camera. The app inside is the same.
   */
  platform?: Platform;
}

/** The app's own look as variables of its screen (app.css, .app-screen); `ownStyle` adds the colours. */
export function appStyle(model: PreviewModel | null | undefined): CSSProperties {
  const look = model?.look;
  return {
    "--accent": model?.accent ?? "#2f6fd6",
    "--on-accent": model?.onAccent ?? "#ffffff",
    "--round": look?.round === 0 ? 0.36 : look?.round === 2 ? 1.5 : 1,
    "--loose": look?.density === "calm" ? 1.3 : look?.density === "full" ? 0.78 : 1,
  } as CSSProperties;
}

/*
 * The device: a titanium band with machined highlights, a thin black border, the screen, a
 * camera island and the home indicator. Everything inside is sized in container units
 * (1cqw = 1% of the phone's width), so the same phone scales from a 120 px thumbnail to the hero
 * without a second design. These colours belong to the pictured device and the example app,
 * not to the site's palette.
 */
const BAND =
  "linear-gradient(140deg, #f7f8fa 0%, #c4c9d0 16%, #eceef1 34%, #a9afb8 58%, #e2e5e9 80%, #b3b9c2 100%)";
const BAND_SHADOW = [
  "0 0 0 0.14cqw rgb(62 66 74 / 0.55)",
  "inset 0 0 0 0.22cqw rgb(255 255 255 / 0.75)",
  "inset 0 0 0 0.6cqw rgb(140 146 156 / 0.45)",
  "0 1.2cqw 2.4cqw -0.6cqw rgb(8 22 48 / 0.28)",
  "0 6cqw 14cqw -4cqw rgb(8 22 48 / 0.5)",
].join(", ");
const BUTTON = "linear-gradient(90deg, #8d939c, #e9ecef 45%, #b2b8c0)";

/**
 * One unbranded phone, real HTML. Width comes from the parent: give the wrapper a height (the
 * width follows the 9:19.4 shape) or a width.
 */
export function Phone({
  model,
  screenId,
  reveal,
  className,
  style,
  children,
  label,
  still,
  placeholders,
  touched,
  touchKey,
  tapAt,
  instead,
  platform = "ios",
}: PhoneProps) {
  const screen: PreviewScreen | undefined = model
    ? (model.screens.find((s) => s.id === screenId) ?? model.screens[0])
    : undefined;

  return (
    <figure
      className={cn("relative m-0 aspect-[9/19.4] select-none [container-type:inline-size]", className)}
      style={style}
      aria-label={label ?? (model ? `Example app preview: ${model.appName}` : "Phone preview")}
    >
      {/* soft contact shadow on the meadow */}
      <div className="absolute -bottom-[2.2%] left-[12%] h-[4.5%] w-[76%] rounded-[50%] bg-black/30 blur-[4.5cqw]" />
      {/* buttons: action and volume on the left, power on the right */}
      <SideButton side="left" top="17%" height="4.4%" />
      <SideButton side="left" top="24%" height="7.6%" />
      <SideButton side="left" top="33%" height="7.6%" />
      <SideButton side="right" top="26.5%" height="11.5%" />
      {/* titanium band */}
      <div
        className="absolute inset-0 rounded-[16cqw] p-[1.3cqw]"
        style={{ background: BAND, boxShadow: BAND_SHADOW }}
      >
        {/* black border around the screen */}
        <div className="relative h-full w-full rounded-[14.7cqw] bg-[#040507] p-[1.75cqw] shadow-[inset_0_0_0_0.35cqw_#171a20]">
          {/* screen */}
          <div
            className="app-screen relative h-full w-full overflow-hidden rounded-[13cqw]"
            data-dark={model?.look?.dark || undefined}
            style={appStyle(model)}
          >
            <div className="absolute inset-x-0 top-[12.6cqw] bottom-0 flex flex-col">
              {children ??
                (screen ? (
                  <ScreenBlocks
                    screen={screen}
                    reveal={reveal}
                    still={still}
                    placeholders={placeholders}
                    touched={touched}
                    touchKey={touchKey}
                    tapAt={tapAt}
                    instead={instead}
                  />
                ) : (
                  <EmptyScreen />
                ))}
            </div>
            <StatusBar />
            {platform === "android" ? <PunchHole /> : <Island />}
            {/* home indicator */}
            <div className="absolute bottom-[1.9cqw] left-1/2 z-20 h-[1.3cqw] w-[34cqw] -translate-x-1/2 rounded-full bg-(--app-ink) opacity-85" />
            {/* the glass: a faint reflection and an inner edge */}
            <div
              className="pointer-events-none absolute inset-0 z-30 rounded-[inherit]"
              style={{
                // the reflection slides a little when the phone is tilted (--glint, studio/phone)
                background:
                  "linear-gradient(117deg, rgb(255 255 255 / 0.2) calc(var(--glint, 0) * 1%), rgb(255 255 255 / 0.06) calc(24% + var(--glint, 0) * 1%), rgb(255 255 255 / 0) calc(24.2% + var(--glint, 0) * 1%), rgb(255 255 255 / 0) 72%, rgb(255 255 255 / 0.05) 100%)",
                boxShadow: "inset 0 0 0 0.2cqw rgb(0 0 0 / 0.05), inset 0 0 3cqw rgb(0 0 0 / 0.04)",
              }}
            />
          </div>
        </div>
      </div>
    </figure>
  );
}

function SideButton({ side, top, height }: { side: "left" | "right"; top: string; height: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "absolute w-[1.25cqw]",
        side === "left" ? "-left-[0.8cqw] rounded-l-[0.7cqw]" : "-right-[0.8cqw] rounded-r-[0.7cqw]",
      )}
      style={{
        top,
        height,
        background: BUTTON,
        boxShadow: "inset 0 0.3cqw 0 rgb(255 255 255 / 0.6), inset 0 -0.3cqw 0 rgb(0 0 0 / 0.18)",
      }}
    />
  );
}

function Island() {
  return (
    <div className="absolute top-[2.6cqw] left-1/2 z-20 flex h-[7.6cqw] w-[27cqw] -translate-x-1/2 items-center justify-end rounded-full bg-black pr-[2.3cqw]">
      {/* the camera behind the glass */}
      <span
        className="block h-[3.4cqw] w-[3.4cqw] rounded-full"
        style={{
          background: "radial-gradient(circle at 35% 35%, #3a4a6e 0%, #121a2c 45%, #05070c 75%)",
          boxShadow: "0 0 0 0.35cqw #0c0e12",
        }}
      />
    </div>
  );
}

/** Android: one round camera in the middle of the status bar (V3: 20 px on a 332 px phone). */
function PunchHole() {
  return (
    <span
      className="absolute top-[3.4cqw] left-1/2 z-20 block h-[6cqw] w-[6cqw] -translate-x-1/2 rounded-full bg-black"
      style={{ boxShadow: "inset 0 0 0 1.2cqw #0a0c0b" }}
    >
      <span
        className="absolute inset-[1.6cqw] rounded-full"
        style={{ background: "radial-gradient(circle at 65% 30%, #38414c, #0d1321 36%, #060b17)" }}
      />
    </span>
  );
}

function StatusBar() {
  return (
    <div
      className="absolute inset-x-0 top-0 z-10 flex h-[12.6cqw] items-center pt-[0.8cqw] text-(--app-ink)"
      aria-hidden="true"
    >
      <span className="tabular flex-1 pl-[3cqw] text-center text-[4.15cqw] font-[640] tracking-[-0.02em]">
        9:41
      </span>
      <span className="w-[30cqw] shrink-0" />
      <span className="flex flex-1 items-center justify-center gap-[1.3cqw] pr-[3cqw]">
        <svg viewBox="0 0 17 11" className="h-[2.75cqw]">
          <rect x="0" y="7" width="3" height="4" rx=".9" fill="currentColor" />
          <rect x="4.6" y="4.8" width="3" height="6.2" rx=".9" fill="currentColor" />
          <rect x="9.2" y="2.5" width="3" height="8.5" rx=".9" fill="currentColor" />
          <rect x="13.8" y="0" width="3" height="11" rx=".9" fill="currentColor" />
        </svg>
        <svg viewBox="0 0 15 11" className="h-[2.75cqw]">
          <path
            d="M7.5 10.6 5.3 8.3a3.1 3.1 0 0 1 4.4 0ZM3.2 6.2a6.1 6.1 0 0 1 8.6 0l-1.1 1.1a4.5 4.5 0 0 0-6.4 0ZM1 4a9.2 9.2 0 0 1 13 0l-1.1 1.1a7.6 7.6 0 0 0-10.8 0Z"
            fill="currentColor"
          />
        </svg>
        <svg viewBox="0 0 25 12" className="h-[2.9cqw]">
          <rect
            x=".6"
            y=".6"
            width="21"
            height="10.8"
            rx="3.2"
            fill="none"
            stroke="currentColor"
            opacity=".38"
          />
          <rect x="2.2" y="2.2" width="15.4" height="7.6" rx="1.9" fill="currentColor" />
          <path d="M23 4.2v3.6c.8-.3 1.3-1 1.3-1.8s-.5-1.5-1.3-1.8Z" fill="currentColor" opacity=".4" />
        </svg>
      </span>
    </div>
  );
}

function EmptyScreen() {
  return (
    <div className="flex flex-1 flex-col gap-[3cqw] px-[5.4cqw] pt-[3.4cqw]" aria-hidden="true">
      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-[1.6cqw]">
          <div className="h-[2.6cqw] w-[24cqw] rounded-full bg-black/[0.06]" />
          <div className="h-[5.2cqw] w-[42cqw] rounded-full bg-black/[0.08]" />
        </div>
        <div className="h-[9cqw] w-[9cqw] rounded-full bg-black/[0.06]" />
      </div>
      <div className="h-[30cqw] rounded-[calc(5cqw*var(--round))] bg-[linear-gradient(135deg,color-mix(in_oklab,var(--accent)_16%,white),color-mix(in_oklab,var(--accent)_7%,white))]" />
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="flex items-center gap-[3cqw] rounded-[calc(4.6cqw*var(--round))] bg-white/80 p-[2.6cqw]"
        >
          <div className="h-[11cqw] w-[11cqw] rounded-[calc(3.2cqw*var(--round))] bg-black/[0.05]" />
          <div className="flex flex-1 flex-col gap-[1.6cqw]">
            <div className="h-[2.8cqw] w-[60%] rounded-full bg-black/[0.08]" />
            <div className="h-[2.2cqw] w-[38%] rounded-full bg-black/[0.05]" />
          </div>
        </div>
      ))}
    </div>
  );
}

const LIST =
  "flex flex-1 flex-col gap-[calc(2.7cqw*var(--loose))] overflow-hidden px-[5cqw] pt-[2.2cqw] pb-[4cqw]";
/** A part that is not decided yet: the real one, far back, in the app's own colours. */
const UNDECIDED = { opacity: 0.34, scale: 0.985 };
const DECIDED = { opacity: 1, scale: 1 };

function ScreenBlocks({
  screen,
  reveal,
  still,
  placeholders,
  touched,
  touchKey,
  tapAt,
  instead,
}: {
  screen: PreviewScreen;
  reveal?: number;
  still?: boolean;
  placeholders?: boolean;
  touched?: number;
  touchKey?: string | number;
  tapAt?: TapAt;
  instead?: ReactNode;
}) {
  // a tap beside the buttons shows for a moment where they are
  const [missed, setMissed] = useState(0);
  const limit = reveal ?? screen.blocks.length;
  const tabs = screen.blocks.find((b) => b.kind === "tabs");
  const body = screen.blocks.filter((b) => b.kind !== "tabs");
  const visible = body.slice(0, limit);
  const showTabs = tabs?.kind === "tabs" && limit >= screen.blocks.length ? tabs : null;

  if (placeholders) {
    // Every part is laid out from the start, so the screen keeps its final shape: a part that is not
    // decided yet lies further back, and comes forward in place.
    const slots = body.map((block, i) => (
      <Slot
        key={`${screen.id}-${i}-${block.kind}`}
        block={block}
        shown={i < limit}
        still={still}
        touchKey={touched === i ? (touchKey ?? i) : undefined}
        tapAt={tapAt && ((item) => tapAt(screen.blocks.indexOf(block), item))}
        missed={missed}
      />
    ));
    const bar = tabs?.kind === "tabs" && (
      <motion.div
        className="absolute inset-x-0 bottom-0 z-10"
        initial={false}
        animate={showTabs ? DECIDED : UNDECIDED}
        transition={SLOT_MOVE}
      >
        <TabBar
          tabs={tabs}
          tapAt={tapAt && ((item) => tapAt(screen.blocks.indexOf(tabs), item))}
          missed={missed}
        />
      </motion.div>
    );
    if (still) {
      return (
        <>
          <div className={LIST}>{slots}</div>
          {bar}
        </>
      );
    }
    return (
      <>
        <AnimatePresence initial={false} mode="popLayout">
          <motion.div
            key={instead ? `${screen.id}-instead` : screen.id}
            className={cn(
              instead ? "relative flex-1" : LIST,
              !instead && tapAt && "scrollbar-none overflow-y-auto overscroll-contain",
              !instead && tapAt && tabs && "pb-[24cqw]",
            )}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: tapAt ? 0.22 : 0.35, ease: [0.22, 1, 0.36, 1] }}
            onClick={tapAt && ((e) => !(e.target as Element).closest("button") && setMissed((n) => n + 1))}
          >
            {instead ?? slots}
          </motion.div>
        </AnimatePresence>
        {bar}
      </>
    );
  }

  if (still) {
    return (
      <>
        <div className={LIST}>
          {visible.map((block, i) => (
            <Block key={`${screen.id}-${i}-${block.kind}`} block={block} />
          ))}
        </div>
        {showTabs && <TabBar tabs={showTabs} />}
      </>
    );
  }

  return (
    <>
      {/* A new screen replaces the old one in place (the old one is popped out of the layout and
          fades), so its blocks never render below the leaving ones and jump up. */}
      <AnimatePresence initial={false} mode="popLayout">
        <motion.div
          key={screen.id}
          className={LIST}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        >
          <AnimatePresence initial={false}>
            {visible.map((block, i) => (
              <motion.div
                key={`${screen.id}-${i}-${block.kind}`}
                layout="position"
                initial={{ opacity: 0, y: 10, scale: 0.97, filter: "blur(4px)" }}
                animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -6, transition: { duration: 0.2 } }}
                transition={{ type: "spring", stiffness: 260, damping: 28, mass: 0.9 }}
              >
                <Block block={block} />
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      </AnimatePresence>
      <AnimatePresence>
        {showTabs && (
          <motion.div
            className="absolute inset-x-0 bottom-0 z-10"
            initial={{ y: "120%", opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: "120%", opacity: 0 }}
            transition={{ type: "spring", stiffness: 240, damping: 30 }}
          >
            <TabBar tabs={showTabs} />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

const SLOT_MOVE = { type: "spring", visualDuration: 0.42, bounce: 0.16 } as const;

/** One part of a screen that fills in. The part an answer changed gets a ring of light, once. */
function Slot({
  block,
  shown,
  still,
  touchKey,
  tapAt,
  missed = 0,
}: {
  block: PreviewBlock;
  shown: boolean;
  still?: boolean;
  touchKey?: string | number;
  tapAt?: (item?: number) => Tap | null;
  missed?: number;
}) {
  if (still) {
    return (
      <div style={shown ? undefined : { opacity: UNDECIDED.opacity }}>
        <Block block={block} />
      </div>
    );
  }
  const tap = tapAt?.();
  return (
    <div className="relative shrink-0">
      <motion.div initial={false} animate={shown ? DECIDED : UNDECIDED} transition={SLOT_MOVE}>
        <Block block={block} tapAt={tapAt} />
      </motion.div>
      {tap && (
        <button
          type="button"
          {...(block.kind === "toggle" && { role: "switch", "aria-checked": block.on })}
          aria-label={tapName(block, tap)}
          onClick={tap.go}
          className="phone-tap"
        >
          {missed > 0 && <span key={missed} className="phone-tap-here" />}
        </button>
      )}
      {touchKey !== undefined && <span key={touchKey} className="app-touched" aria-hidden="true" />}
    </div>
  );
}

/** What a button over a part is called: its own words, then what it opens. */
function tapName(block: PreviewBlock, { opens }: Tap): string {
  const words =
    block.kind === "button" || block.kind === "toggle" || block.kind === "field"
      ? block.label
      : block.kind === "appbar"
        ? "Back"
        : "title" in block
          ? block.title
          : "";
  if (!opens) return words ?? "";
  return words ? `${words}, opens ${opens}` : `Open ${opens}`;
}

/** The floating glass tab bar of a 2026 app. */
function TabBar({
  tabs,
  tapAt,
  missed = 0,
}: {
  tabs: Extract<PreviewBlock, { kind: "tabs" }>;
  tapAt?: (item?: number) => Tap | null;
  missed?: number;
}) {
  return (
    <nav
      aria-hidden={tapAt ? undefined : "true"}
      aria-label={tapAt ? "Tabs of the app" : undefined}
      className="absolute inset-x-[4.4cqw] bottom-[5.6cqw] z-10 flex items-stretch rounded-full bg-[color-mix(in_oklab,var(--app-card)_82%,transparent)] p-[1.1cqw]"
      style={{
        backdropFilter: "blur(3cqw) saturate(1.6)",
        WebkitBackdropFilter: "blur(3cqw) saturate(1.6)",
        boxShadow:
          "0 0 0 0.25cqw var(--app-card), 0 0 0 0.45cqw rgb(16 24 40 / 0.05), 0 2.6cqw 6cqw -2cqw rgb(16 24 40 / 0.26)",
      }}
    >
      {tabs.items.map((t, i) => {
        const Icon = ICONS[t.icon] ?? Home;
        const active = i === tabs.active;
        const tap = tapAt?.(i);
        return (
          <span
            key={`${t.label}-${i}`}
            className={cn(
              "relative flex flex-1 flex-col items-center justify-center gap-[0.5cqw] rounded-full py-[1.5cqw] text-[2.5cqw] leading-none font-[620] tracking-[-0.005em]",
              active
                ? "bg-(--app-tint) text-(--app-accent-ink)"
                : "text-[color-mix(in_oklab,var(--app-ink)_55%,transparent)]",
            )}
          >
            <Icon className="h-[5cqw] w-[5cqw]" strokeWidth={active ? 2.3 : 2} />
            {t.label}
            {tap && (
              <button type="button" aria-label={t.label} onClick={tap.go} className="phone-tap rounded-full!">
                {missed > 0 && <span key={missed} className="phone-tap-here" />}
              </button>
            )}
          </span>
        );
      })}
    </nav>
  );
}

/** A white card on the app's paper background. */
const CARD =
  "bg-(--app-card) shadow-[0_0_0_0.22cqw_rgb(16_24_40/0.045),0_0.5cqw_1.8cqw_-0.6cqw_rgb(16_24_40/0.12)]";
const ROUND_BUTTON =
  "grid h-[9.4cqw] w-[9.4cqw] shrink-0 place-items-center rounded-full bg-(--app-card) text-(--app-ink) shadow-[0_0_0_0.22cqw_rgb(16_24_40/0.06),0_0.6cqw_1.6cqw_-0.4cqw_rgb(16_24_40/0.16)]";

/** Something to fill in: sunk into the app's paper. */
const WELL =
  "rounded-[calc(4cqw*var(--round))] bg-(--app-card) shadow-[inset_0_0_0_0.3cqw_color-mix(in_oklab,var(--app-ink)_14%,transparent)]";

export const BADGE_TONE = {
  accent: "bg-(--app-tint) text-(--app-accent-ink)",
  ok: "bg-(--app-ok) text-(--app-ok-ink)",
  warn: "bg-(--app-warn) text-(--app-warn-ink)",
  muted:
    "bg-[color-mix(in_oklab,var(--app-ink)_6%,transparent)] text-[color-mix(in_oklab,var(--app-ink)_60%,transparent)]",
} as const;

/** The words, or a soft bar where a sketch has none. `w` is the bar's width in the text's own size. */
export function Words({ text, w = 7 }: { text: string | undefined; w?: number }) {
  return text ? text : <span className="app-bar" style={{ width: `${w}em` }} />;
}

/** One part of an app's screen. Sizes are in cqw: the nearest container's width decides the scale. */
export function Block({ block, tapAt }: { block: PreviewBlock; tapAt?: (item?: number) => Tap | null }) {
  switch (block.kind) {
    case "appbar":
      return (
        <div className="flex items-center justify-between gap-[2cqw] pt-[1.2cqw] pb-[0.6cqw]">
          <div className="min-w-0">
            {block.subtitle && (
              <p className="truncate text-[3.1cqw] leading-[1.3] font-[560] text-[color-mix(in_oklab,var(--app-ink)_50%,transparent)]">
                {block.subtitle}
              </p>
            )}
            <p className="truncate text-[7cqw] leading-[1.08] font-[730] tracking-[-0.035em]">
              <Words text={block.title} w={4.6} />
            </p>
          </div>
          {block.trailing === "avatar" && (
            <span
              className="grid h-[9.4cqw] w-[9.4cqw] shrink-0 place-items-center rounded-full text-[3.3cqw] font-[700] tracking-[0.01em] text-[var(--on-accent)] shadow-[0_0_0_0.5cqw_white,0_0.8cqw_2cqw_-0.6cqw_rgb(16_24_40/0.3)]"
              style={{
                background:
                  "linear-gradient(145deg, color-mix(in oklab, var(--accent) 78%, white), var(--accent))",
              }}
            >
              {block.initials?.trim() ? (
                block.initials.trim().slice(0, 2).toUpperCase()
              ) : (
                <User className="h-[4.6cqw] w-[4.6cqw]" strokeWidth={2.2} />
              )}
            </span>
          )}
          {block.trailing === "bell" && (
            <span className={cn(ROUND_BUTTON, "relative")}>
              <Bell className="h-[4.4cqw] w-[4.4cqw]" strokeWidth={2} />
              <span className="absolute top-[2.1cqw] right-[2.3cqw] h-[1.9cqw] w-[1.9cqw] rounded-full bg-[#ff4d3d] shadow-[0_0_0_0.4cqw_white]" />
            </span>
          )}
          {block.trailing === "bag" && (
            <span className={ROUND_BUTTON}>
              <ShoppingBag className="h-[4.4cqw] w-[4.4cqw]" strokeWidth={2} />
            </span>
          )}
        </div>
      );
    case "hero":
      return (
        <div
          className="relative overflow-hidden rounded-[calc(5.4cqw*var(--round))] p-[4.6cqw] pr-[3cqw] text-[var(--on-accent)]"
          style={{
            background: [
              "radial-gradient(90% 120% at 0% 0%, rgb(255 255 255 / 0.22), transparent 55%)",
              "radial-gradient(60% 80% at 100% 100%, rgb(0 0 0 / 0.22), transparent 70%)",
              "linear-gradient(140deg, color-mix(in oklab, var(--accent) 92%, white), color-mix(in oklab, var(--accent) 78%, black))",
            ].join(", "),
            boxShadow:
              "inset 0 0.3cqw 0 rgb(255 255 255 / 0.22), 0 2cqw 5cqw -2.4cqw color-mix(in oklab, var(--accent) 70%, black)",
          }}
        >
          {block.eyebrow && (
            <p className="text-[2.8cqw] font-[640] tracking-[0.02em] uppercase opacity-80">{block.eyebrow}</p>
          )}
          <p className="mt-[0.8cqw] max-w-[64%] text-[5.2cqw] leading-[1.12] font-[720] tracking-[-0.025em]">
            <Words text={block.title} w={7} />
          </p>
          {block.body && (
            <p className="mt-[1.4cqw] max-w-[62%] text-[2.95cqw] leading-[1.35] opacity-85">{block.body}</p>
          )}
          {block.art && (
            <PreviewArt
              art={block.art}
              className="absolute top-1/2 -right-[1.5cqw] h-[29cqw] w-[29cqw] -translate-y-1/2 drop-shadow-[0_1.4cqw_1.6cqw_rgb(0_0_0/0.22)]"
            />
          )}
        </div>
      );
    case "chips":
      return (
        <div className="flex gap-[1.8cqw] overflow-hidden">
          {block.items.map((c, i) => (
            <span
              key={`${c}-${i}`}
              className={cn(
                "relative shrink-0 rounded-full px-[3.6cqw] py-[1.7cqw] text-[3.05cqw] leading-none font-[620] tracking-[-0.005em]",
                i === (block.active ?? 0)
                  ? "bg-(--app-ink) text-(--app-card) shadow-[0_0.6cqw_1.6cqw_-0.4cqw_rgb(16_24_40/0.35)]"
                  : cn(CARD, "text-[color-mix(in_oklab,var(--app-ink)_65%,transparent)]"),
              )}
            >
              {c}
              {tapAt?.(i) && (
                <button
                  type="button"
                  aria-label={c}
                  aria-pressed={i === (block.active ?? 0)}
                  onClick={() => tapAt(i)?.go()}
                  className="phone-tap rounded-full!"
                />
              )}
            </span>
          ))}
        </div>
      );
    case "section":
      return (
        <div className="flex items-baseline justify-between pt-[1.4cqw]">
          <p className="text-[4.3cqw] font-[710] tracking-[-0.02em]">
            <Words text={block.title} w={6} />
          </p>
          {block.action && (
            <p className="text-[3.1cqw] font-[640] text-(--app-accent-ink)">
              {block.action}
              <span aria-hidden="true"> ›</span>
            </p>
          )}
        </div>
      );
    case "item":
      return (
        <div
          className={cn(
            "flex items-center gap-[3cqw] rounded-[calc(4.8cqw*var(--round))] p-[2.3cqw] pr-[3.2cqw]",
            CARD,
          )}
        >
          {block.art && (
            <span className="grid h-[13.4cqw] w-[13.4cqw] shrink-0 place-items-center rounded-[calc(3.6cqw*var(--round))] bg-(--app-well)">
              <PreviewArt art={block.art} className="h-[11.6cqw] w-[11.6cqw]" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[3.8cqw] leading-[1.25] font-[650] tracking-[-0.015em]">
              <Words text={block.title} w={8} />
            </p>
            {block.meta === "" && (
              <p className="text-[2.95cqw] leading-[1.3] opacity-60">
                <Words text="" w={5.5} />
              </p>
            )}
            {block.meta && (
              <p className="mt-[0.4cqw] truncate text-[2.95cqw] leading-[1.3] text-[color-mix(in_oklab,var(--app-ink)_50%,transparent)]">
                {block.meta}
              </p>
            )}
          </div>
          <div className="flex shrink-0 flex-col items-end gap-[1cqw]">
            {block.price && (
              <p className="tabular text-[3.7cqw] leading-none font-[710] tracking-[-0.01em]">
                {block.price}
              </p>
            )}
            {block.qty !== undefined && (
              <span className="tabular rounded-full bg-(--app-tint) px-[2cqw] py-[0.6cqw] text-[2.6cqw] leading-none font-[700] text-(--app-accent-ink)">
                ×{block.qty}
              </span>
            )}
            {block.badge && (
              <span
                className={cn(
                  "rounded-full px-[2.2cqw] py-[0.9cqw] text-[2.55cqw] leading-none font-[660]",
                  BADGE_TONE[block.badgeTone ?? "muted"],
                )}
              >
                {block.badge}
              </span>
            )}
          </div>
        </div>
      );
    case "stat":
      return (
        <div className="grid grid-cols-2 gap-[2.2cqw]">
          {block.items.map((s, i) => (
            <div
              key={`${s.label}-${i}`}
              className={cn("rounded-[calc(4.4cqw*var(--round))] p-[3.2cqw]", CARD)}
            >
              <p className="flex items-center gap-[1.2cqw] text-[2.8cqw] font-[560] text-[color-mix(in_oklab,var(--app-ink)_50%,transparent)]">
                <span className="h-[1.6cqw] w-[1.6cqw] rounded-full bg-[var(--accent)]" />
                {s.label}
              </p>
              <p className="tabular mt-[1cqw] text-[5.8cqw] leading-none font-[730] tracking-[-0.03em]">
                <Words text={s.value} w={2} />
              </p>
            </div>
          ))}
        </div>
      );
    case "row":
      return (
        <div
          className={cn(
            "flex items-center justify-between px-[1.2cqw]",
            block.strong
              ? "mt-[0.4cqw] border-t border-[color-mix(in_oklab,var(--app-ink)_10%,transparent)] pt-[2.4cqw] text-[3.9cqw] font-[730] tracking-[-0.015em]"
              : "text-[3.3cqw] font-[500] text-[color-mix(in_oklab,var(--app-ink)_58%,transparent)]",
          )}
        >
          <span>
            <Words text={block.label} w={6} />
          </span>
          <span className="tabular">
            <Words text={block.value} w={3.4} />
          </span>
        </div>
      );
    case "progress": {
      const pct = Math.round(Math.min(1, Math.max(0, block.value)) * 100);
      return (
        <div className={cn("rounded-[calc(4.4cqw*var(--round))] p-[3.2cqw]", CARD)}>
          <div className="flex items-baseline justify-between text-[3.1cqw] font-[630]">
            <span>{block.label}</span>
            <span className="tabular text-[color-mix(in_oklab,var(--app-ink)_50%,transparent)]">{pct}%</span>
          </div>
          <div className="mt-[2cqw] h-[2cqw] overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--app-ink)_7%,transparent)]">
            <div
              className="h-full rounded-full"
              style={{
                width: `${pct}%`,
                background:
                  "linear-gradient(90deg, color-mix(in oklab, var(--accent) 70%, white), var(--accent))",
              }}
            />
          </div>
        </div>
      );
    }
    case "notice": {
      const tone = block.tone ?? "info";
      const Icon = tone === "ok" ? CircleCheck : tone === "warn" ? TriangleAlert : Info;
      return (
        <div
          className={cn(
            "flex items-center gap-[2.2cqw] rounded-[calc(3.8cqw*var(--round))] px-[3.2cqw] py-[2.5cqw] text-[3cqw] leading-[1.3] font-[580]",
            tone === "ok" && "bg-(--app-ok) text-(--app-ok-ink)",
            tone === "warn" && "bg-(--app-warn) text-(--app-warn-ink)",
            tone === "info" && "bg-(--app-tint) text-(--app-accent-ink)",
          )}
        >
          <Icon className="h-[4cqw] w-[4cqw] shrink-0" strokeWidth={2.2} />
          <span className="min-w-0">{block.text}</span>
        </div>
      );
    }
    case "button": {
      const secondary = block.tone === "secondary";
      return (
        <div
          className={cn(
            "mt-[1.2cqw] flex items-center justify-between rounded-[calc(4.8cqw*var(--round))] py-[3.5cqw] pr-[2.6cqw] pl-[4.8cqw] text-[3.9cqw] leading-none font-[700] tracking-[-0.01em]",
            secondary ? cn(CARD, "text-(--app-ink)") : "text-[var(--on-accent)]",
          )}
          style={
            secondary
              ? undefined
              : {
                  background:
                    "linear-gradient(180deg, color-mix(in oklab, var(--accent) 86%, white), var(--accent) 60%)",
                  boxShadow:
                    "inset 0 0.3cqw 0 rgb(255 255 255 / 0.25), 0 2.2cqw 4.6cqw -2.2cqw color-mix(in oklab, var(--accent) 75%, black)",
                }
          }
        >
          <span>{block.label}</span>
          {block.trailing ? (
            <span
              className={cn(
                "tabular rounded-full px-[2.6cqw] py-[1.3cqw] text-[3.3cqw]",
                secondary ? "bg-[color-mix(in_oklab,var(--app-ink)_6%,transparent)]" : "bg-white/20",
              )}
            >
              {block.trailing}
            </span>
          ) : (
            <span className="pr-[1.8cqw] text-[4.4cqw] opacity-85" aria-hidden="true">
              →
            </span>
          )}
        </div>
      );
    }
    case "field":
      return (
        <div>
          {!block.icon && (
            <p className="mb-[1.2cqw] text-[2.95cqw] font-[600] opacity-60">
              <Words text={block.label} w={5} />
            </p>
          )}
          <div className={cn("flex items-center gap-[2.2cqw] px-[3.4cqw] py-[3.1cqw]", WELL)}>
            {block.icon === "search" && (
              <Search className="h-[4.2cqw] w-[4.2cqw] shrink-0 opacity-50" strokeWidth={2.2} />
            )}
            {block.icon === "lock" && (
              <Lock className="h-[4cqw] w-[4cqw] shrink-0 opacity-50" strokeWidth={2.2} />
            )}
            <span
              className={cn(
                "min-w-0 truncate text-[3.5cqw] leading-[1.2]",
                block.value ? "font-[560]" : "opacity-55",
              )}
            >
              {block.value || (block.icon && block.label) || <Words text="" w={8} />}
            </span>
          </div>
        </div>
      );
    case "toggle":
      return (
        <div
          className={cn(
            "flex items-center justify-between rounded-[calc(4.4cqw*var(--round))] px-[3.2cqw] py-[3cqw]",
            CARD,
          )}
        >
          <span className="text-[3.5cqw] font-[600]">
            <Words text={block.label} w={8} />
          </span>
          <span
            className="relative h-[5.4cqw] w-[9.4cqw] shrink-0 rounded-full"
            style={{
              background: block.on ? "var(--accent)" : "color-mix(in oklab, var(--app-ink) 16%, transparent)",
            }}
          >
            <span
              className="absolute top-[0.6cqw] h-[4.2cqw] w-[4.2cqw] rounded-full bg-white shadow-[0_0.4cqw_1cqw_rgb(0_0_0/0.22)]"
              style={{ left: block.on ? "4.6cqw" : "0.6cqw" }}
            />
          </span>
        </div>
      );
    case "calendar":
      return (
        <div className={cn("rounded-[calc(4.8cqw*var(--round))] p-[3.2cqw]", CARD)}>
          {block.title && (
            <p className="mb-[1.8cqw] text-[3.6cqw] font-[680] tracking-[-0.015em]">{block.title}</p>
          )}
          <div className="grid grid-cols-7 gap-y-[0.9cqw] text-center text-[2.9cqw] leading-none font-[580]">
            {Array.from({ length: 35 }, (_, i) => {
              const day = i - 1;
              const on = day === block.active;
              const marked = block.marked?.includes(day);
              return (
                <span key={i} className="grid place-items-center">
                  <span
                    className="relative grid h-[7.4cqw] w-[7.4cqw] place-items-center rounded-full"
                    style={
                      on
                        ? { background: "var(--accent)", color: "var(--on-accent)" }
                        : { opacity: marked ? 1 : 0.55 }
                    }
                  >
                    {day >= 1 && day <= 31 ? day : ""}
                    {marked && !on && (
                      <span className="absolute bottom-[0.7cqw] h-[1.1cqw] w-[1.1cqw] rounded-full bg-(--accent)" />
                    )}
                  </span>
                </span>
              );
            })}
          </div>
        </div>
      );
    case "map":
      return <MapBlock pins={block.pins ?? 3} route={block.route} />;
    case "chat":
      return (
        <div className="flex flex-col gap-[1.8cqw]">
          {block.lines.map((line, i) => (
            <p
              key={`${i}-${line.from}`}
              className={cn(
                "max-w-[78%] rounded-[calc(4.6cqw*var(--round))] px-[3.4cqw] py-[2.4cqw] text-[3.3cqw] leading-[1.35]",
                line.from === "me" ? "self-end" : cn("self-start", CARD),
              )}
              style={
                line.from === "me" ? { background: "var(--accent)", color: "var(--on-accent)" } : undefined
              }
            >
              <Words text={line.text} w={line.from === "me" ? 9 : 12} />
            </p>
          ))}
        </div>
      );
    case "chart":
      return (
        <div className={cn("rounded-[calc(4.4cqw*var(--round))] p-[3.2cqw]", CARD)}>
          <div className="flex items-baseline justify-between text-[3cqw] font-[600]">
            <span className="opacity-60">
              <Words text={block.label} w={6} />
            </span>
            {block.value && <span className="tabular text-[4.6cqw] font-[720]">{block.value}</span>}
          </div>
          <div className="mt-[2.4cqw] flex h-[20cqw] items-end gap-[1.6cqw]">
            {block.values.map((v, i) => (
              <span
                key={i}
                className="flex-1 rounded-[1.2cqw]"
                style={{
                  height: `${Math.max(6, Math.min(1, v) * 100)}%`,
                  background:
                    i === block.values.length - 1
                      ? "var(--accent)"
                      : "color-mix(in oklab, var(--accent) 24%, var(--app-card))",
                }}
              />
            ))}
          </div>
        </div>
      );
    case "tabs":
      return null;
  }
}

/** A few streets, some water, and where things are. */
export function MapBlock({ pins, route, className }: { pins: number; route?: boolean; className?: string }) {
  const at = [
    [58, 42],
    [26, 26],
    [78, 70],
    [38, 72],
    [84, 22],
    [14, 58],
  ].slice(0, Math.max(1, Math.min(6, pins)));
  return (
    <svg
      viewBox="0 0 100 92"
      aria-hidden="true"
      preserveAspectRatio="xMidYMid slice"
      className={cn("w-full rounded-[calc(4.8cqw*var(--round))]", className)}
      style={{ background: "color-mix(in oklab, var(--accent) 9%, var(--app-well))" }}
    >
      <path
        d="M-4 74C18 66 26 84 48 80S84 62 104 70V96H-4Z"
        fill="color-mix(in oklab, var(--accent) 20%, var(--app-card))"
      />
      <g stroke="var(--app-card)" strokeWidth="4.4" fill="none" strokeLinecap="round">
        <path d="M-4 34 104 20M20-4 34 96M66-4 58 96M-4 58 104 48" />
        <path d="M84-4 90 60" strokeWidth="2.6" />
      </g>
      {route && (
        <path
          d="M26 26 24 32 60 28 58 42 57 50 78 49 78 70"
          stroke="var(--accent)"
          strokeWidth="2.6"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {at.map(([x, y], i) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
          <path
            d="M0 0C-4.4-5.4-5.6-7.6-5.6-10a5.6 5.6 0 0 1 11.2 0C5.6-7.6 4.4-5.4 0 0Z"
            fill={i === 0 ? "var(--accent)" : "var(--app-ink)"}
            opacity={i === 0 ? 1 : 0.72}
          />
          <circle cy="-10" r="2.1" fill="var(--app-card)" />
        </g>
      ))}
    </svg>
  );
}
