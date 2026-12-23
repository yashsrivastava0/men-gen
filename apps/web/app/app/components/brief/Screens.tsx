import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import { Phone } from "~/components/phone/Phone";
import { ScreenTile } from "~/components/phone/ScreenTile";
import type { PreviewModel } from "~/components/phone/types";
import { usePage } from "~/components/studio/desk";
import { Button, IconButton } from "~/components/ui/Button";
import { Modal } from "~/components/ui/Modal";
import { cn } from "~/lib/cn";
import { drawScreen } from "~/session/model";
import type { BriefScreen } from "~/session/types";
import { count } from "~/session/wording";
import type { ScreenArea } from "./brief";

/** Up to here every screen is shown at once; a big app opens on request. */
const ALL_AT_ONCE = 40;
const FIRST = 24;

/** The app's model with this screen in it, drawn or sketched, for a phone that is to show it. */
export function useScreenOnPhone(
  screen: BriefScreen | null,
): { model: PreviewModel; screenId: string } | null {
  const { model } = usePage();
  return useMemo(() => {
    if (!screen) return null;
    const drawing = drawScreen(model, screen);
    // first in the list: another drawn screen may have the same id
    return { model: { ...model, screens: [drawing, ...model.screens] }, screenId: drawing.id };
  }, [model, screen]);
}

/**
 * The screens we have in mind, as small drawings in their areas. Where the phone stands beside the
 * document it shows the one pointed at; elsewhere a tap opens it.
 */
export function Screens({
  areas,
  shown,
  onShow,
  onPhone,
}: {
  areas: readonly ScreenArea[];
  shown: BriefScreen | null;
  onShow: (screen: BriefScreen | null) => void;
  /** The phone beside the document shows them. */
  onPhone: boolean;
}) {
  const { model } = usePage();
  const all = useMemo(() => areas.flatMap((a) => a.screens), [areas]);
  const [everything, setEverything] = useState(all.length <= ALL_AT_ONCE);
  const [looking, setLooking] = useState<BriefScreen | null>(null);
  const visible = useMemo(() => {
    if (everything) return areas;
    let left = FIRST;
    return areas.flatMap((a) => {
      const screens = a.screens.slice(0, Math.max(0, left));
      left -= a.screens.length;
      return screens.length > 0 ? [{ ...a, screens }] : [];
    });
  }, [areas, everything]);

  return (
    <>
      <div className="mt-4 flex flex-wrap gap-x-7 gap-y-6">
        {visible.map((area) => (
          <section key={area.id} aria-label={area.name ?? "Screens"} className="min-w-0">
            {area.name && <h3 className="t-small mb-2 text-ink-soft">{area.name}</h3>}
            <ul className="flex flex-wrap gap-x-3 gap-y-4">
              {area.screens.map((screen) => (
                <li key={screen.id} className="w-[76px]">
                  <button
                    type="button"
                    aria-pressed={onPhone ? shown?.id === screen.id : undefined}
                    onPointerEnter={(e) => e.pointerType === "mouse" && onPhone && onShow(screen)}
                    onFocus={() => onPhone && onShow(screen)}
                    onClick={() => (onPhone ? onShow(screen) : setLooking(screen))}
                    className="group/tile block w-full rounded-[14px] text-left"
                  >
                    <span
                      className={cn(
                        "block overflow-hidden rounded-[11px] shadow-[0_0_0_1px_var(--paper-line),0_6px_14px_-10px_rgb(6_40_66/0.5)] transition-[transform,box-shadow] duration-200 ease-glide group-hover/tile:-translate-y-0.5",
                        onPhone && shown?.id === screen.id && "shadow-[0_0_0_2px_var(--tone-fill)]",
                      )}
                    >
                      <ScreenTile screen={drawScreen(model, screen)} model={model} />
                    </span>
                    <span className="t-small mt-1.5 line-clamp-2 leading-[1.25] text-ink-soft group-hover/tile:text-ink">
                      {screen.name}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      {!everything && (
        <Button size="sm" className="mt-5" onClick={() => setEverything(true)}>
          Show all {count(all.length, "screen")}
        </Button>
      )}
      <QuickLook screens={all} screen={looking} onScreen={setLooking} />
    </>
  );
}

/** One screen, large, over the document; the arrow keys go through the others. */
function QuickLook({
  screens,
  screen,
  onScreen,
}: {
  screens: readonly BriefScreen[];
  screen: BriefScreen | null;
  onScreen: (screen: BriefScreen | null) => void;
}) {
  // while it closes it keeps showing the last one
  const [last, setLast] = useState(screen);
  if (screen && screen !== last) setLast(screen);
  const view = useScreenOnPhone(last);
  const at = screens.findIndex((s) => s.id === last?.id);
  const go = (by: number) => {
    const next = screens[(at + by + screens.length) % screens.length];
    if (next) onScreen(next);
  };
  return (
    <Modal
      open={screen !== null}
      onOpenChange={(open) => !open && onScreen(null)}
      title={last?.name ?? "Screen"}
      description={last?.purpose}
      className="w-[min(400px,calc(100vw-24px))]"
    >
      {/* biome-ignore lint/a11y/noStaticElementInteractions: the arrow keys repeat the two buttons in it */}
      <div
        className="flex items-center justify-between gap-2"
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") go(-1);
          else if (e.key === "ArrowRight") go(1);
        }}
      >
        <IconButton label="The screen before" size={44} tip={false} onClick={() => go(-1)}>
          <ChevronLeft className="h-5 w-5" />
        </IconButton>
        {view && (
          <Phone
            model={view.model}
            screenId={view.screenId}
            label={`Sketch of ${last?.name}`}
            className="h-[min(480px,58dvh)]"
          />
        )}
        <IconButton label="The next screen" size={44} tip={false} onClick={() => go(1)}>
          <ChevronRight className="h-5 w-5" />
        </IconButton>
      </div>
    </Modal>
  );
}
