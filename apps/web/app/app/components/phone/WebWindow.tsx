import type { CSSProperties, ReactNode } from "react";
import { cn } from "~/lib/cn";
import { appStyle, BADGE_TONE, Block, MapBlock, Words } from "./Phone";
import type { PreviewBlock, PreviewModel, PreviewScreen } from "./types";
import { layOut, type Of, type Piece } from "./webPage";

/**
 * A web portal in a browser window: four of the freight example's six apps are used at a desk, so they are
 * not drawn in a phone. The same parts as on a phone, laid out the way a portal is (webPage.ts).
 */
export function WebWindow({
  model,
  screen,
  nav,
  address,
  label,
  over,
  className,
  style,
}: {
  model: PreviewModel;
  screen: PreviewScreen;
  /** The menu, for a page that has none of its own. */
  nav?: { items: string[]; active: number };
  /** What the address bar says; keep it plainly made up ("control-tower"). */
  address?: string;
  label?: string;
  /** Over the page, under the address bar. */
  over?: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  const page = layOut(screen);
  const menu = page.menu ?? nav ?? { items: ["", "", "", "", ""], active: 0 };
  return (
    <figure
      aria-label={label ?? `Example page: ${screen.name}`}
      className={cn("m-0 aspect-[16/10.4] w-full select-none [container-type:inline-size]", className)}
      style={style}
    >
      <div
        className="app-screen flex h-full flex-col overflow-hidden rounded-[1.5cqw] shadow-[0_0_0_0.12cqw_rgb(10_30_50/0.2),0_2.4cqw_5cqw_-2.4cqw_rgb(8_22_48/0.5)]"
        data-dark={model.look?.dark || undefined}
        style={appStyle(model)}
      >
        <div className="flex h-[3.4cqw] shrink-0 items-center gap-[0.7cqw] bg-(--app-card) px-[1.4cqw]">
          {[0, 1, 2].map((i) => (
            <span key={i} className="h-[0.9cqw] w-[0.9cqw] rounded-full bg-(--app-ink) opacity-15" />
          ))}
          <span className="mx-auto grid h-[2.1cqw] w-[34%] place-items-center rounded-full bg-(--app-paper-low) text-[1.1cqw] font-[540] opacity-75">
            {address ?? model.appName}
          </span>
        </div>
        <div className="relative flex min-h-0 flex-1">
          {over && <div className="absolute inset-0 z-10">{over}</div>}
          <div className="flex w-[16.5%] shrink-0 flex-col gap-[0.4cqw] bg-(--app-tint) px-[1cqw] pt-[1.7cqw]">
            <p className="mb-[1.2cqw] truncate px-[0.8cqw] text-[1.6cqw] font-[720] tracking-[-0.02em]">
              {model.appName}
            </p>
            {menu.items.map((item, i) => (
              <span
                key={`${i}-${item}`}
                className={cn(
                  "truncate rounded-[0.7cqw] px-[0.8cqw] py-[0.85cqw] text-[1.4cqw] leading-none font-[600]",
                  i === menu.active ? "bg-(--app-card) text-(--app-accent-ink)" : "opacity-70",
                )}
              >
                <Words text={item} w={5 + ((i * 3) % 4)} />
              </span>
            ))}
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-[1.6cqw] px-[2.5cqw] pt-[2.1cqw]">
            <div className="flex items-center gap-[1.2cqw]">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[2.7cqw] leading-[1.15] font-[720] tracking-[-0.03em]">
                  {page.title}
                </p>
                {page.subtitle && <p className="truncate text-[1.4cqw] opacity-60">{page.subtitle}</p>}
              </div>
              {page.action && (
                <span className="shrink-0 rounded-[1cqw] bg-(--accent) px-[1.7cqw] py-[1.1cqw] text-[1.5cqw] leading-none font-[640] text-(--on-accent)">
                  <Words text={page.action.label} w={6} />
                </span>
              )}
              <span className="h-[3cqw] w-[3cqw] shrink-0 rounded-full bg-(--app-tint) shadow-[inset_0_0_0_0.14cqw_var(--accent)]" />
            </div>
            {page.figures.length > 0 && (
              <div className="flex gap-[1.4cqw]">
                {page.figures.map((f, i) => (
                  <div key={`${i}-${f.label}`} className={cn("min-w-0 flex-1 px-[1.5cqw] py-[1.2cqw]", CARD)}>
                    <p className="truncate text-[1.4cqw] opacity-60">
                      <Words text={f.label} w={6} />
                    </p>
                    <p className="tabular mt-[0.4cqw] truncate text-[2.5cqw] leading-[1.1] font-[720] tracking-[-0.03em]">
                      <Words text={f.value} w={2.4} />
                    </p>
                  </div>
                ))}
              </div>
            )}
            <div className="flex min-h-0 flex-1 gap-[1.6cqw] overflow-hidden">
              <div className="flex min-w-0 flex-[1.9] flex-col gap-[1.5cqw]">
                {page.main.map((piece, i) => (
                  <PieceView key={`${i}-${piece.blocks[0]?.kind}`} piece={piece} />
                ))}
              </div>
              {page.side.length > 0 && (
                <div className="flex min-w-0 flex-1 flex-col gap-[1.5cqw]">
                  {page.side.map((piece, i) => (
                    <PieceView key={`${i}-${piece.blocks[0]?.kind}`} piece={piece} />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </figure>
  );
}

const CARD =
  "rounded-[calc(1.4cqw*var(--round))] bg-(--app-card) shadow-[0_0_0_0.1cqw_color-mix(in_oklab,var(--app-ink)_8%,transparent)]";
const LINE = "border-t-[0.12cqw] border-[color-mix(in_oklab,var(--app-ink)_9%,transparent)] first:border-t-0";

function PieceView({ piece }: { piece: Piece }) {
  const first = piece.blocks[0];
  if (!first) return null;
  const body = drawPiece(first, piece.blocks);
  return (
    <div className="min-w-0">
      {piece.title !== undefined && (
        <p className="mb-[0.9cqw] truncate text-[1.7cqw] font-[680] tracking-[-0.015em]">
          <Words text={piece.title} w={8} />
        </p>
      )}
      {body}
    </div>
  );
}

function drawPiece(first: PreviewBlock, blocks: PreviewBlock[]): ReactNode {
  switch (first.kind) {
    case "item":
      return (
        <div className={cn("overflow-hidden", CARD)}>
          {(blocks as Of<"item">[]).map((b, i) => (
            <div
              key={`${i}-${b.title}`}
              className={cn("flex items-center gap-[1.2cqw] px-[1.5cqw] py-[1.1cqw] text-[1.5cqw]", LINE)}
            >
              <span className="min-w-0 flex-[1.2] truncate font-[620]">
                <Words text={b.title} w={8} />
              </span>
              <span className="min-w-0 flex-[1.3] truncate opacity-60">
                {b.meta !== undefined && <Words text={b.meta} w={10} />}
              </span>
              {b.badge !== undefined && (
                <span
                  className={cn(
                    "shrink-0 rounded-full px-[1cqw] py-[0.4cqw] text-[1.3cqw] leading-none font-[620]",
                    BADGE_TONE[b.badgeTone ?? "accent"],
                  )}
                >
                  <Words text={b.badge.trim()} w={3.6} />
                </span>
              )}
              {(b.price !== undefined || b.qty !== undefined) && (
                <span className="tabular w-[8.7cqw] shrink-0 text-right font-[640]">
                  <Words text={b.price ?? `${b.qty}`} w={3} />
                </span>
              )}
            </div>
          ))}
        </div>
      );
    case "row":
      return (
        <div className={cn("px-[1.5cqw]", CARD)}>
          {(blocks as Of<"row">[]).map((b, i) => (
            <div
              key={`${i}-${b.label}`}
              className={cn(
                "flex justify-between gap-[1.2cqw] py-[1.1cqw] text-[1.5cqw]",
                b.strong ? "font-[700]" : "font-[540]",
                LINE,
              )}
            >
              <span className={b.strong ? undefined : "opacity-60"}>
                <Words text={b.label} w={5} />
              </span>
              <span className="tabular truncate">
                <Words text={b.value} w={4} />
              </span>
            </div>
          ))}
        </div>
      );
    case "field":
      return (
        <div className="grid grid-cols-2 gap-[1.4cqw]">
          {(blocks as Of<"field">[]).map((b, i) => (
            <div key={`${i}-${b.label}`} className={b.icon === "search" ? "col-span-2" : undefined}>
              {!b.icon && (
                <p className="mb-[0.5cqw] text-[1.4cqw] font-[600] opacity-60">
                  <Words text={b.label} w={6} />
                </p>
              )}
              <p className={cn("truncate px-[1.4cqw] py-[1.1cqw] text-[1.5cqw]", CARD)}>
                {b.value || (
                  <span className="opacity-55">{(b.icon && b.label) || <Words text="" w={9} />}</span>
                )}
              </p>
            </div>
          ))}
        </div>
      );
    case "toggle":
      return (
        <div className={cn("px-[1.5cqw]", CARD)}>
          {(blocks as Of<"toggle">[]).map((b, i) => (
            <div
              key={`${i}-${b.label}`}
              className={cn("flex items-center justify-between py-[1cqw] text-[1.5cqw] font-[560]", LINE)}
            >
              <Words text={b.label} w={8} />
              <span
                className="relative h-[2.1cqw] w-[3.7cqw] rounded-full"
                style={{
                  background: b.on ? "var(--accent)" : "color-mix(in oklab, var(--app-ink) 18%, transparent)",
                }}
              >
                <span
                  className="absolute top-[0.25cqw] h-[1.6cqw] w-[1.6cqw] rounded-full bg-white"
                  style={{ left: b.on ? "1.85cqw" : "0.25cqw" }}
                />
              </span>
            </div>
          ))}
        </div>
      );
    case "hero":
      return (
        <div className="rounded-[calc(1.4cqw*var(--round))] bg-(--accent) px-[2cqw] py-[1.7cqw] text-(--on-accent)">
          {first.eyebrow && <p className="truncate text-[1.3cqw] font-[600] opacity-80">{first.eyebrow}</p>}
          <p className="truncate text-[2.2cqw] leading-[1.25] font-[720] tracking-[-0.02em]">
            <Words text={first.title} w={7} />
          </p>
          <p className="mt-[0.5cqw] truncate text-[1.4cqw] opacity-80">
            <Words text={first.body} w={16} />
          </p>
        </div>
      );
    case "chart":
      return (
        <div className={cn("p-[1.5cqw]", CARD)}>
          <p className="flex items-baseline justify-between text-[1.4cqw]">
            <span className="opacity-60">
              <Words text={first.label} w={8} />
            </span>
            {first.value && <span className="tabular text-[2cqw] font-[720]">{first.value}</span>}
          </p>
          <div className="mt-[1.1cqw] flex h-[14.9cqw] items-end gap-[1.1cqw]">
            {first.values.map((v, i) => (
              <span
                key={i}
                className="flex-1 rounded-[0.5cqw]"
                style={{
                  height: `${Math.max(5, Math.min(1, v) * 100)}%`,
                  background:
                    i === first.values.length - 1
                      ? "var(--accent)"
                      : "color-mix(in oklab, var(--accent) 24%, var(--app-card))",
                }}
              />
            ))}
          </div>
        </div>
      );
    case "map":
      return <MapBlock pins={first.pins ?? 3} route={first.route} className="h-[27.3cqw] rounded-[1.4cqw]" />;
    case "chips":
      return (
        <div className="flex gap-[0.9cqw]">
          {first.items.map((item, i) => (
            <span
              key={`${i}-${item}`}
              className={cn(
                "rounded-full px-[1.5cqw] py-[0.7cqw] text-[1.4cqw] leading-none font-[600]",
                i === (first.active ?? 0) ? "bg-(--app-ink) text-(--app-card)" : "bg-(--app-card)",
              )}
            >
              <Words text={item.trim()} w={3.4} />
            </span>
          ))}
        </div>
      );
    case "progress":
      return (
        <div className={cn("p-[1.5cqw] text-[1.5cqw]", CARD)}>
          <p className="flex justify-between font-[620]">
            <Words text={first.label} w={7} />
            <span className="tabular">{Math.round(first.value * 100)}%</span>
          </p>
          <span className="mt-[1cqw] block h-[0.7cqw] overflow-hidden rounded-full bg-(--app-tint)">
            <span
              className="block h-full rounded-full bg-(--accent)"
              style={{ width: `${Math.round(first.value * 100)}%` }}
            />
          </span>
        </div>
      );
    case "notice":
      return (
        <div className="flex flex-col gap-[0.9cqw]">
          {(blocks as Of<"notice">[]).map((b) => (
            <p
              key={b.text}
              className={cn(
                "rounded-[calc(1.2cqw*var(--round))] px-[1.4cqw] py-[1.1cqw] text-[1.4cqw] leading-[1.35] font-[580]",
                BADGE_TONE[b.tone === "ok" || b.tone === "warn" ? b.tone : "accent"],
              )}
            >
              {b.text}
            </p>
          ))}
        </div>
      );
    case "button":
      return (
        <div className="flex flex-col gap-[0.9cqw]">
          {(blocks as Of<"button">[]).map((b, i) => (
            <span
              key={`${i}-${b.label}`}
              className={cn("px-[1.5cqw] py-[1.2cqw] text-center text-[1.5cqw] font-[640]", CARD)}
            >
              <Words text={b.label} w={6} />
            </span>
          ))}
        </div>
      );
    default:
      // a month, a conversation: as on the phone, at the width they have there
      return (
        <div className="flex flex-col gap-[1.2cqw]">
          {blocks.map((b, i) => (
            <div key={`${i}-${b.kind}`} className="w-[70%] [container-type:inline-size]">
              <Block block={b} />
            </div>
          ))}
        </div>
      );
  }
}
