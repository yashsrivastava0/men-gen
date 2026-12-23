import type { CSSProperties } from "react";
import { cn } from "~/lib/cn";
import { appStyle, Block } from "./Phone";
import type { PreviewModel, PreviewScreen } from "./types";

/**
 * A web portal in a browser window: four of the freight example's five apps are used at a desk, so they
 * are not drawn in a phone. The parts are the same as on a phone, laid out as a page: the menu at the
 * side and the parts in columns.
 */
export function WebWindow({
  model,
  screen,
  nav,
  address,
  label,
  className,
  style,
}: {
  model: PreviewModel;
  screen: PreviewScreen;
  /** The menu; without one the tab bar's words are used. */
  nav?: { items: string[]; active: number };
  /** What the address bar says; keep it plainly made up ("control-tower"). */
  address?: string;
  label?: string;
  className?: string;
  style?: CSSProperties;
}) {
  const tabs = screen.blocks.find((b) => b.kind === "tabs");
  const bar = screen.blocks.find((b) => b.kind === "appbar");
  const menu =
    nav ??
    (tabs?.kind === "tabs"
      ? { items: tabs.items.map((t) => t.label), active: tabs.active }
      : { items: ["", "", "", "", ""], active: 0 });
  const body = screen.blocks.filter((b) => b.kind !== "tabs" && b.kind !== "appbar");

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
        <div className="flex h-[3.6cqw] shrink-0 items-center gap-[0.7cqw] bg-(--app-card) px-[1.4cqw]">
          {[0, 1, 2].map((i) => (
            <span key={i} className="h-[0.9cqw] w-[0.9cqw] rounded-full bg-(--app-ink) opacity-15" />
          ))}
          <span className="mx-auto grid h-[2.2cqw] w-[34%] place-items-center rounded-full bg-(--app-paper-low) text-[1.15cqw] font-[540] opacity-75">
            {address ?? model.appName}
          </span>
        </div>
        <div className="flex min-h-0 flex-1">
          <div className="flex w-[17%] shrink-0 flex-col gap-[0.5cqw] bg-(--app-tint) px-[1.1cqw] pt-[1.8cqw]">
            <p className="mb-[1.2cqw] truncate px-[0.8cqw] text-[1.5cqw] font-[720] tracking-[-0.02em]">
              {model.appName}
            </p>
            {menu.items.map((item, i) => (
              <span
                key={`${i}-${item}`}
                className={cn(
                  "truncate rounded-[0.8cqw] px-[0.8cqw] py-[0.75cqw] text-[1.25cqw] leading-none font-[600]",
                  i === menu.active ? "bg-(--app-card) text-(--app-accent-ink)" : "opacity-70",
                )}
              >
                {item || <span className="app-bar" style={{ width: `${5 + ((i * 3) % 4)}em` }} />}
              </span>
            ))}
          </div>
          <div className="flex min-w-0 flex-1 flex-col px-[2.2cqw] pt-[1.8cqw]">
            <div className="mb-[1.6cqw] flex items-center gap-[1cqw]">
              <p className="min-w-0 flex-1 truncate text-[2.3cqw] leading-tight font-[720] tracking-[-0.03em]">
                {bar?.kind === "appbar" ? bar.title : screen.name}
              </p>
              <span className="h-[2.6cqw] w-[2.6cqw] rounded-full bg-(--accent) opacity-90" />
            </div>
            {/* every part is its own container, so it is drawn at the size it has on a phone */}
            <div
              className={cn(
                "min-h-0 flex-1 gap-[1.8cqw] overflow-hidden",
                body.length > 7 ? "columns-3" : "columns-2",
              )}
            >
              {body.map((block, i) => (
                <div
                  key={`${i}-${block.kind}`}
                  className="mb-[1.3cqw] break-inside-avoid [container-type:inline-size]"
                >
                  <Block block={block} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </figure>
  );
}
