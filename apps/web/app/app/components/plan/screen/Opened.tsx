import { ChevronLeft, ChevronRight } from "lucide-react";
import { motion } from "motion/react";
import { type ReactNode, useEffect, useRef } from "react";
import type { PreviewModel } from "~/components/phone/types";
import type { PhoneView } from "~/components/studio/phone";
import { IconButton } from "~/components/ui/Button";
import { cn } from "~/lib/cn";
import { EASE, SPRING, TIME } from "~/lib/motion";
import type { ScreenEntry } from "../planIndex";
import { type Ground, type Menu, Stand } from "./Stand";

/** From this width of the sheet on, the words have room beside the screen. */
const BESIDE = 700;

/** Going on from here: to the one before, the one after, or back to where it was opened. */
export interface Turn {
  /** What the arrows lead to ("Next: Class details"). */
  next?: { label: string; go: () => void } | undefined;
  previous?: { label: string; go: () => void } | undefined;
  close: () => void;
  /** What closing leads back to ("the map"). */
  back: string;
}

/**
 * The sheet clips its corners, but not in Chrome once the phone lies on it in a layer of its own: what
 * reaches into a corner is round by itself.
 */
const CORNERS = { all: "rounded-[20px]", right: "rounded-r-[20px]", bottom: "rounded-b-[20px]" } as const;

/**
 * A screen over the sheet: the camera is inside the map, the screen stands large on the left, its words
 * are on the right. The arrow keys turn to the next one, Escape or a tap beside it goes back.
 */
export function Opened({
  entry,
  menu,
  model,
  ground,
  turn,
  over,
  label,
  children,
}: {
  entry: ScreenEntry;
  menu: Menu;
  model: PreviewModel;
  ground: Ground;
  turn: Turn;
  over?: PhoneView["over"];
  /** What this is, for a screen reader. */
  label: string;
  /** The words beside it. */
  children: ReactNode;
}) {
  useTurnKeys(turn);
  const words = useRef<HTMLDivElement>(null);
  const web = entry.app.kind === "web";
  // by its width and not by a container query: those are checked again in every frame of a move
  const beside = ground.width >= BESIDE;
  // the words are what a screen reader and the keyboard go on from
  useEffect(() => {
    words.current?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
  }, []);
  return (
    <section aria-label={label} className="absolute inset-0 z-10">
      <motion.button
        type="button"
        tabIndex={-1}
        aria-label={`Back to ${turn.back}`}
        onClick={turn.close}
        className={cn("absolute inset-0 cursor-default bg-paper", CORNERS.all)}
        initial={ground.there ? false : { opacity: 0 }}
        animate={{ opacity: 0.86 }}
        exit={{ opacity: 0, transition: { duration: 0.4, ease: EASE.soft } }}
        transition={{ duration: 0.5, ease: EASE.soft }}
      />
      <div
        className={cn(
          "pointer-events-none relative grid h-full",
          !beside && "grid-rows-[56%_minmax(0,1fr)]",
          beside && "grid-rows-1",
          beside &&
            (web
              ? "grid-cols-[minmax(0,1fr)_clamp(320px,33%,400px)]"
              : "grid-cols-[minmax(0,1fr)_clamp(330px,38%,430px)]"),
        )}
      >
        <div className="relative flex min-h-0 items-center justify-center *:pointer-events-auto">
          <Stand entry={entry} menu={menu} model={model} ground={ground} over={over} />
          <Arrow side="left" to={turn.previous} below={web} />
          <Arrow side="right" to={turn.next} below={web} />
        </div>
        <motion.div
          ref={words}
          className={cn(
            "paper pointer-events-auto flex min-h-0 flex-col",
            beside
              ? cn("shadow-[-1px_0_0_var(--paper-line)]", CORNERS.right)
              : cn("shadow-[0_-1px_0_var(--paper-line)]", CORNERS.bottom),
          )}
          initial={ground.there ? false : { opacity: 0, x: 28 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 16, transition: { duration: TIME.base, ease: EASE.soft } }}
          transition={{ ...SPRING.settle, delay: 0.1, opacity: { duration: 0.3, delay: 0.1 } }}
        >
          {children}
        </motion.div>
      </div>
    </section>
  );
}

/** Beside a phone there is room for the arrows; a browser window has them under it. */
function Arrow({ side, to, below }: { side: "left" | "right"; to: Turn["next"]; below: boolean }) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  const place = below
    ? cn("bottom-5", side === "left" ? "right-1/2 mr-1.5" : "left-1/2 ml-1.5")
    : cn("top-1/2 -mt-[22px]", side === "left" ? "left-4" : "right-4");
  return (
    <motion.div
      className={cn("absolute z-30", place)}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: TIME.quick } }}
      transition={{ delay: 0.3 }}
    >
      <IconButton
        size={44}
        label={to?.label ?? (side === "left" ? "This is the first one" : "This is the last one")}
        keys={side === "left" ? "←" : "→"}
        disabled={!to}
        onClick={to?.go}
        className="paper shadow-[var(--paper-lift)] hover:bg-row"
      >
        <Icon className="h-5 w-5" />
      </IconButton>
    </motion.div>
  );
}

/** The arrow keys and Escape work wherever the focus is, except where they already mean something. */
function useTurnKeys(turn: Turn) {
  const latest = useRef(turn);
  latest.current = turn;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      const at = e.target instanceof Element ? e.target : null;
      if (at?.closest("input,textarea,select,[contenteditable],[role=dialog],[role=menu],[role=listbox]"))
        return;
      const { next, previous, close } = latest.current;
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight" && next) next.go();
      else if (e.key === "ArrowLeft" && previous) previous.go();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
