import {
  Bell,
  CalendarDays,
  ChartNoAxesColumn,
  Check,
  Home,
  Map as MapIcon,
  MessageCircle,
  ReceiptText,
  Search,
  Settings,
  ShoppingBag,
  User,
  UtensilsCrossed,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type { CSSProperties, ReactNode } from "react";
import { cn } from "~/lib/cn";
import { PreviewArt } from "./PreviewArt";
import type { IconKey, PreviewBlock, PreviewModel, PreviewScreen } from "./types";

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
};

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
}

/**
 * One unbranded phone, real HTML. Everything inside is sized in container units, so the same
 * phone scales from a thumbnail to the hero without a second design. Width comes from the
 * parent (set a width or a height + aspect on the wrapper).
 */
export function Phone({ model, screenId, reveal, className, style, children, label }: PhoneProps) {
  const screen: PreviewScreen | undefined = model
    ? (model.screens.find((s) => s.id === screenId) ?? model.screens[0])
    : undefined;
  const accent = model?.accent ?? "#2f6fd6";
  const onAccent = model?.onAccent ?? "#ffffff";

  return (
    <figure
      className={cn("relative aspect-[9/19.4] [container-type:inline-size]", className)}
      style={style}
      aria-label={label ?? (model ? `Example app preview: ${model.appName}` : "Phone preview")}
    >
      {/* soft contact shadow on the meadow */}
      <div className="absolute -bottom-[3%] left-[8%] h-[6%] w-[84%] rounded-[50%] bg-black/25 blur-[6cqw]" />
      {/* frame: brushed metal rim */}
      <div
        className="absolute inset-0 rounded-[15.5cqw] p-[1.15cqw]"
        style={{
          background:
            "linear-gradient(145deg, #f4f6f9 0%, #c9d0d9 22%, #eef1f5 46%, #aab3bf 70%, #e3e7ec 100%)",
          boxShadow:
            "0 3.5cqw 9cqw -2cqw rgb(10 25 50 / 0.45), 0 1cqw 2.5cqw rgb(10 25 50 / 0.18), inset 0 0 0 0.3cqw rgb(255 255 255 / 0.5)",
        }}
      >
        {/* bezel */}
        <div className="relative h-full w-full rounded-[14.4cqw] bg-[#0b0d12] p-[2.6cqw]">
          {/* screen */}
          <div
            className="relative h-full w-full overflow-hidden rounded-[12cqw] bg-[#f6f4f0] text-[#141a24]"
            style={{ "--accent": accent, "--on-accent": onAccent } as CSSProperties}
          >
            <StatusBar />
            <div className="absolute inset-x-0 top-[11.5cqw] bottom-0 flex flex-col">
              {children ?? (screen ? <ScreenBlocks screen={screen} reveal={reveal} /> : <EmptyScreen />)}
            </div>
            {/* glass sheen over the screen */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "linear-gradient(115deg, rgb(255 255 255 / 0.22) 0%, rgb(255 255 255 / 0) 28%, rgb(255 255 255 / 0) 70%, rgb(255 255 255 / 0.08) 100%)",
              }}
            />
          </div>
          {/* camera pill (unbranded) */}
          <div className="absolute top-[4.6cqw] left-1/2 h-[6.2cqw] w-[24cqw] -translate-x-1/2 rounded-full bg-[#0b0d12]" />
        </div>
      </div>
      {/* side buttons */}
      <div className="absolute top-[21%] -left-[0.9cqw] h-[7%] w-[1cqw] rounded-l bg-[#b9c1cc]" />
      <div className="absolute top-[30%] -left-[0.9cqw] h-[11%] w-[1cqw] rounded-l bg-[#b9c1cc]" />
      <div className="absolute top-[26%] -right-[0.9cqw] h-[14%] w-[1cqw] rounded-r bg-[#b9c1cc]" />
    </figure>
  );
}

function StatusBar() {
  return (
    <div className="absolute inset-x-0 top-0 z-10 flex h-[11.5cqw] items-center justify-between px-[8cqw] pt-[1.5cqw] text-[3.6cqw] font-[650] tracking-[-0.01em]">
      <span className="tabular">9:41</span>
      <span className="flex items-center gap-[1.4cqw]" aria-hidden="true">
        <svg viewBox="0 0 18 12" className="h-[2.8cqw]">
          <rect x="0" y="8" width="3" height="4" rx="1" fill="currentColor" />
          <rect x="5" y="5.5" width="3" height="6.5" rx="1" fill="currentColor" />
          <rect x="10" y="3" width="3" height="9" rx="1" fill="currentColor" />
          <rect x="15" y="0" width="3" height="12" rx="1" fill="currentColor" />
        </svg>
        <svg viewBox="0 0 16 12" className="h-[2.8cqw]">
          <path
            d="M8 11.5 5.6 9a3.4 3.4 0 0 1 4.8 0ZM3.4 6.8a6.5 6.5 0 0 1 9.2 0l-1.1 1.1a5 5 0 0 0-7 0ZM1.1 4.5a9.7 9.7 0 0 1 13.8 0l-1.1 1.1a8.2 8.2 0 0 0-11.6 0Z"
            fill="currentColor"
          />
        </svg>
        <svg viewBox="0 0 26 12" className="h-[2.8cqw]">
          <rect x=".5" y=".5" width="22" height="11" rx="3" fill="none" stroke="currentColor" opacity=".45" />
          <rect x="2" y="2" width="17" height="8" rx="2" fill="currentColor" />
          <rect x="23.5" y="4" width="2" height="4" rx="1" fill="currentColor" opacity=".45" />
        </svg>
      </span>
    </div>
  );
}

function EmptyScreen() {
  return (
    <div className="flex flex-1 flex-col gap-[3cqw] px-[6cqw] pt-[6cqw]">
      <div className="h-[5cqw] w-[45%] rounded-full bg-black/[0.07]" />
      <div className="h-[30cqw] rounded-[5cqw] bg-black/[0.05]" />
      <div className="h-[14cqw] rounded-[4cqw] bg-black/[0.05]" />
      <div className="h-[14cqw] rounded-[4cqw] bg-black/[0.05]" />
    </div>
  );
}

function ScreenBlocks({ screen, reveal }: { screen: PreviewScreen; reveal?: number }) {
  const limit = reveal ?? screen.blocks.length;
  const tabs = screen.blocks.find((b) => b.kind === "tabs");
  const body = screen.blocks.filter((b) => b.kind !== "tabs");
  const visible = body.slice(0, limit);
  const showTabs = tabs && limit >= screen.blocks.length;

  return (
    <>
      <div className="scrollbar-none flex flex-1 flex-col gap-[2.6cqw] overflow-hidden px-[5.2cqw] pt-[2cqw] pb-[4cqw]">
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
      </div>
      <AnimatePresence>
        {showTabs && tabs.kind === "tabs" && (
          <motion.nav
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 240, damping: 30 }}
            className="flex justify-around border-t border-black/[0.06] bg-white/90 px-[3cqw] pt-[2.4cqw] pb-[6cqw] backdrop-blur"
          >
            {tabs.items.map((t, i) => {
              const Icon = ICONS[t.icon];
              return (
                <span
                  key={t.label}
                  className={cn(
                    "flex flex-col items-center gap-[0.8cqw] text-[2.7cqw] font-[600]",
                    i === tabs.active ? "text-[var(--accent)]" : "text-black/40",
                  )}
                >
                  <Icon className="h-[5.2cqw] w-[5.2cqw]" strokeWidth={2} />
                  {t.label}
                </span>
              );
            })}
          </motion.nav>
        )}
      </AnimatePresence>
    </>
  );
}

function Block({ block }: { block: PreviewBlock }) {
  switch (block.kind) {
    case "appbar":
      return (
        <div className="flex items-center justify-between pt-[1cqw]">
          <div className="min-w-0">
            {block.subtitle && (
              <p className="truncate text-[3.1cqw] font-[550] text-black/45">{block.subtitle}</p>
            )}
            <p className="truncate text-[6.4cqw] leading-[1.1] font-[720] tracking-[-0.03em]">
              {block.title}
            </p>
          </div>
          {block.trailing === "avatar" && (
            <span className="grid h-[9cqw] w-[9cqw] place-items-center rounded-full bg-[var(--accent)] text-[3.4cqw] font-[700] text-[var(--on-accent)]">
              JR
            </span>
          )}
          {block.trailing === "bell" && (
            <span className="grid h-[9cqw] w-[9cqw] place-items-center rounded-full bg-white shadow-sm">
              <Bell className="h-[4.4cqw] w-[4.4cqw]" />
            </span>
          )}
          {block.trailing === "bag" && (
            <span className="grid h-[9cqw] w-[9cqw] place-items-center rounded-full bg-white shadow-sm">
              <ShoppingBag className="h-[4.4cqw] w-[4.4cqw]" />
            </span>
          )}
        </div>
      );
    case "hero":
      return (
        <div
          className="relative overflow-hidden rounded-[5cqw] p-[4.4cqw] text-[var(--on-accent)]"
          style={{
            background:
              "linear-gradient(140deg, var(--accent), color-mix(in oklab, var(--accent) 70%, black))",
          }}
        >
          {block.eyebrow && <p className="text-[2.9cqw] font-[600] opacity-80">{block.eyebrow}</p>}
          <p className="max-w-[70%] text-[5cqw] leading-[1.15] font-[700] tracking-[-0.02em]">
            {block.title}
          </p>
          {block.body && <p className="mt-[1.2cqw] max-w-[68%] text-[3cqw] opacity-85">{block.body}</p>}
          {block.art && (
            <PreviewArt
              art={block.art}
              className="absolute -right-[2cqw] -bottom-[2cqw] h-[24cqw] w-[24cqw]"
            />
          )}
        </div>
      );
    case "chips":
      return (
        <div className="scrollbar-none flex gap-[1.8cqw] overflow-hidden">
          {block.items.map((c, i) => (
            <span
              key={c}
              className={cn(
                "shrink-0 rounded-full px-[3.4cqw] py-[1.6cqw] text-[3cqw] font-[600]",
                i === (block.active ?? 0) ? "bg-[#141a24] text-white" : "bg-white text-black/60 shadow-sm",
              )}
            >
              {c}
            </span>
          ))}
        </div>
      );
    case "section":
      return (
        <div className="flex items-baseline justify-between pt-[1cqw]">
          <p className="text-[3.9cqw] font-[700] tracking-[-0.01em]">{block.title}</p>
          {block.action && <p className="text-[3cqw] font-[600] text-[var(--accent)]">{block.action}</p>}
        </div>
      );
    case "item":
      return (
        <div className="flex items-center gap-[3cqw] rounded-[4.4cqw] bg-white p-[2.4cqw] shadow-[0_1px_2px_rgb(0_0_0/0.05)]">
          {block.art && (
            <span className="grid h-[13cqw] w-[13cqw] shrink-0 place-items-center rounded-[3.4cqw] bg-[#f3efe9]">
              <PreviewArt art={block.art} className="h-[11cqw] w-[11cqw]" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[3.7cqw] font-[650] tracking-[-0.01em]">{block.title}</p>
            {block.meta && <p className="truncate text-[2.9cqw] text-black/50">{block.meta}</p>}
          </div>
          <div className="flex flex-col items-end gap-[0.6cqw]">
            {block.price && <p className="tabular text-[3.5cqw] font-[700]">{block.price}</p>}
            {block.qty !== undefined && (
              <span className="rounded-full bg-[var(--accent)]/12 px-[2cqw] py-[0.4cqw] text-[2.7cqw] font-[700] text-[var(--accent)]">
                x{block.qty}
              </span>
            )}
            {block.badge && (
              <span className="rounded-full bg-black/[0.06] px-[2cqw] py-[0.4cqw] text-[2.6cqw] font-[650] text-black/60">
                {block.badge}
              </span>
            )}
          </div>
        </div>
      );
    case "stat":
      return (
        <div className="grid grid-cols-2 gap-[2cqw]">
          {block.items.map((s) => (
            <div
              key={s.label}
              className="rounded-[4cqw] bg-white p-[3cqw] shadow-[0_1px_2px_rgb(0_0_0/0.05)]"
            >
              <p className="text-[2.8cqw] text-black/50">{s.label}</p>
              <p className="tabular text-[5.2cqw] font-[720] tracking-[-0.02em]">{s.value}</p>
            </div>
          ))}
        </div>
      );
    case "row":
      return (
        <div
          className={cn(
            "flex items-center justify-between px-[1cqw] text-[3.4cqw]",
            block.strong ? "border-t border-black/10 pt-[2cqw] font-[720]" : "text-black/60",
          )}
        >
          <span>{block.label}</span>
          <span className="tabular">{block.value}</span>
        </div>
      );
    case "progress":
      return (
        <div className="rounded-[4cqw] bg-white p-[3cqw] shadow-[0_1px_2px_rgb(0_0_0/0.05)]">
          <div className="flex justify-between text-[3cqw] font-[600]">
            <span>{block.label}</span>
            <span className="tabular text-black/50">{Math.round(block.value * 100)}%</span>
          </div>
          <div className="mt-[1.8cqw] h-[1.8cqw] rounded-full bg-black/[0.07]">
            <div
              className="h-full rounded-full bg-[var(--accent)]"
              style={{ width: `${block.value * 100}%` }}
            />
          </div>
        </div>
      );
    case "notice":
      return (
        <div
          className={cn(
            "rounded-[3.6cqw] px-[3.4cqw] py-[2.4cqw] text-[3cqw] font-[550]",
            block.tone === "ok" && "bg-[#e3f5ea] text-[#16794a]",
            block.tone === "warn" && "bg-[#fff2d6] text-[#8a5a00]",
            (!block.tone || block.tone === "info") && "bg-[var(--accent)]/10 text-[var(--accent)]",
          )}
        >
          {block.text}
        </div>
      );
    case "button":
      return (
        <div
          className={cn(
            "mt-[1cqw] flex items-center justify-between rounded-[4.4cqw] px-[4.6cqw] py-[3.6cqw] text-[3.8cqw] font-[700]",
            block.tone === "secondary"
              ? "bg-white text-[#141a24] shadow-sm"
              : "bg-[var(--accent)] text-[var(--on-accent)] shadow-[0_2cqw_5cqw_-2cqw_var(--accent)]",
          )}
        >
          <span>{block.label}</span>
          {block.trailing && <span className="tabular opacity-90">{block.trailing}</span>}
        </div>
      );
    case "tabs":
      return null;
  }
}
