import { AnimatePresence, animate, LayoutGroup, motion, useMotionValue, useTransform } from "motion/react";
import { type CSSProperties, type RefObject, useEffect, useMemo, useState } from "react";
import { BOX_SPRING, PromptBox } from "~/components/composer/PromptBox";
import { Phone } from "~/components/phone/Phone";
import { HOME_SCENARIO } from "~/demo";
import { cn } from "~/lib/cn";
import { PREVIEW_SIDE } from "~/lib/layout";
import { ExampleChips } from "./ExampleChips";
import { EASE_GLIDE } from "./motion";
import { sketchFor } from "./sketch";

/** The entrance plays once per visit (not again when the person comes back to the homepage). */
let entered = false;

/**
 * Grid placement for the two states. Pure CSS (no measuring, no scaled stage): the phone takes the
 * room left between the headline and the box, the box sits over the phone's base.
 *
 * hero (every width)          composing, 768 px and up        composing, under 768 px
 *   pill                        .      | phone                 pill
 *   headline                    pill   | phone                 headline (smaller)
 *   phone ─┐                    title  | phone                 phone (recedes)
 *   box ───┘ (over the base)    box    | phone                 box (taller, chips)
 *   note                        note   | phone                 note
 *                               .      | phone
 * PREVIEW_SIDE mirrors the two columns.
 */
const SIDE =
  PREVIEW_SIDE === "right"
    ? {
        cols: "md:grid-cols-[minmax(0,640px)_var(--phone-col)]",
        content: "md:col-start-1",
        stage: "md:col-start-2",
      }
    : {
        cols: "md:grid-cols-[var(--phone-col)_minmax(0,640px)]",
        content: "md:col-start-2",
        stage: "md:col-start-1",
      };

// Short windows (1366 x 650 and the like) get tighter spacing and a smaller headline so the
// phone keeps a useful size: `[@media(max-height:760px)]:`.
const C = {
  grid: {
    base: "grid h-full w-full px-4 pt-[80px] pb-4 sm:px-6 sm:pt-[96px] sm:pb-6 [@media(max-height:760px)]:pt-[78px] [@media(max-height:760px)]:pb-3",
    hero: "grid-cols-[minmax(0,1fr)] grid-rows-[auto_auto_minmax(0,640px)_auto_auto] content-center",
    compose: cn(
      "grid-cols-[minmax(0,1fr)] grid-rows-[auto_auto_minmax(0,1fr)_auto_auto] content-stretch",
      "md:grid-rows-[1fr_auto_auto_auto_auto_1fr] md:justify-center md:gap-x-[clamp(32px,6vw,88px)]",
      SIDE.cols,
    ),
  },
  pill: {
    base: "glass glass-thin relative z-20 w-fit rounded-full px-3.5 py-1.5 text-[13px] font-[600] tracking-[0.01em] text-[var(--glass-text)]",
    hero: "col-start-1 row-start-1 mb-3 justify-self-center sm:mb-4 [@media(max-height:760px)]:mb-2.5",
    compose: cn("col-start-1 row-start-1 mb-2 justify-self-center md:row-start-2 md:mb-4 md:justify-self-start", SIDE.content),
  },
  head: {
    base: "display on-sky relative z-20 w-fit whitespace-nowrap",
    hero: "col-start-1 row-start-2 mb-5 justify-self-center text-center [font-size:min(var(--text-display),11svh)]! sm:mb-6 [@media(max-height:760px)]:mb-3.5 [@media(max-height:760px)]:[font-size:min(var(--text-display),10svh)]!",
    compose: cn(
      "col-start-1 row-start-2 mb-3 justify-self-center text-center [font-size:clamp(2rem,8.5vw,2.6rem)]!",
      "md:row-start-3 md:mb-6 md:justify-self-start md:text-left md:[font-size:clamp(2.6rem,1.2rem+2.6vw,4rem)]!",
      SIDE.content,
    ),
  },
  stage: {
    base: "relative min-h-0",
    hero: "col-start-1 row-start-3 row-end-5",
    compose: cn("col-start-1 row-start-3 row-end-4 mb-3 md:row-span-full md:mb-0", SIDE.stage),
  },
  rail: {
    base: "absolute inset-x-0 top-0 bottom-3 flex flex-col items-center justify-end",
    hero: "[filter:drop-shadow(0_22px_36px_rgb(10_25_50/0.3))]",
    compose: "bottom-0 md:inset-0 md:justify-center md:gap-3",
  },
  phone: {
    base: "relative aspect-[9/19.4]",
    hero: "h-[min(100%,760px,138vw)]",
    compose: "h-[min(100%,760px,138vw)] md:h-auto md:w-full",
  },
  box: {
    base: "relative z-10",
    hero: "col-start-1 row-start-4 w-[min(760px,100%)] justify-self-center",
    compose: cn("col-start-1 row-start-4 w-full justify-self-stretch md:max-w-[640px]", SIDE.content),
  },
  note: {
    base: "on-sky text-center text-[14px] leading-[1.45] font-[540] sm:text-[15px]",
    hero: "col-start-1 row-start-5 mt-3 justify-self-center sm:mt-4 [@media(max-height:760px)]:mt-2",
    compose: cn("col-start-1 row-start-5 mt-3 justify-self-center md:mt-4 md:justify-self-start md:text-left", SIDE.content),
  },
} as const;

const pick = (part: { base: string; hero: string; compose: string }, composing: boolean) =>
  cn(part.base, composing ? part.compose : part.hero);

/**
 * In the first screen the phone's base sinks into the glass box: the part under the box fades,
 * so the glass shows a soft hint of the phone instead of a bright blur. `fade` is 1 in the hero
 * and 0 while composing; at 0 the mask is removed, so the phone's own shadow is not clipped.
 */
export function phoneMask(fade: number): string {
  if (fade < 0.01) return "none";
  const f = Math.min(1, fade).toFixed(3);
  return `linear-gradient(to bottom, #000 calc(100% - 104px * ${f}), rgb(0 0 0 / calc(1 - 0.82 * ${f})) calc(100% - 40px * ${f}))`;
}

/** 9 : 19.4 is the phone's shape; the composing column is sized so phone + label fit the height. */
const GRID_VARS = { "--phone-col": "min(calc((100svh - 190px) * 0.4639), 352px, 42%)" } as CSSProperties;

export interface HeroProps {
  value: string;
  onValueChange: (value: string) => void;
  composing: boolean;
  onComposingChange: (composing: boolean) => void;
  onSubmit: (idea: string) => void;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
}

/** Screens 1 and 2 of the brief: the first screen, and the composing state after the first keystroke. */
export function Hero({ value, onValueChange, composing, onComposingChange, onSubmit, textareaRef }: HeroProps) {
  const [first] = useState(() => !entered);
  useEffect(() => {
    entered = true;
  }, []);

  const fade = useMotionValue(composing ? 0 : 1);
  const mask = useTransform(fade, phoneMask);
  useEffect(() => {
    const controls = animate(fade, composing ? 0 : 1, { duration: 0.45, ease: EASE_GLIDE });
    return () => controls.stop();
  }, [composing, fade]);

  const trimmed = value.trim();
  const sketch = useMemo(() => (composing && trimmed ? sketchFor(trimmed) : null), [composing, trimmed]);
  const phoneKey = composing ? (sketch?.key ?? "empty") : "hero";

  const setValue = (v: string) => {
    onValueChange(v);
    if (v.length > 0) onComposingChange(true);
  };
  const pickIdea = (idea: string) => {
    onValueChange(idea);
    onComposingChange(true);
    const el = textareaRef.current;
    if (el) {
      el.focus({ preventScroll: true });
      requestAnimationFrame(() => el.setSelectionRange(idea.length, idea.length));
    }
  };

  const enter = <T extends object>(from: T, delay: number) =>
    first
      ? { initial: from, transition: { duration: 0.8, ease: EASE_GLIDE, delay, layout: BOX_SPRING } }
      : { initial: false as const, transition: { layout: BOX_SPRING } };

  return (
    <section aria-labelledby="hero-title" className="relative h-svh min-h-[600px]">
      <LayoutGroup id="hero">
        <div className={pick(C.grid, composing)} style={GRID_VARS}>
          <motion.p
            layout
            {...enter({ opacity: 0, y: 12 }, 0.1)}
            animate={{ opacity: 1, y: 0 }}
            className={pick(C.pill, composing)}
          >
            AI mobile app builder
          </motion.p>

          <motion.h1
            layout
            id="hero-title"
            {...enter({ opacity: 0, y: 18 }, 0.2)}
            animate={{ opacity: 1, y: 0 }}
            className={pick(C.head, composing)}
          >
            Type it. Tap it.
          </motion.h1>

          <div className={pick(C.stage, composing)}>
            <div className={pick(C.rail, composing)}>
              <motion.div
                layout
                initial={first ? { opacity: 0, y: 56, scale: 0.96 } : false}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{
                  default: { type: "spring", stiffness: 110, damping: 19, delay: 0.32 },
                  opacity: { duration: 0.7, delay: 0.32 },
                  layout: BOX_SPRING,
                }}
                className={pick(C.phone, composing)}
                // the same phone glides into the workspace when the idea is sent (app.css)
                style={{ viewTransitionName: "app-phone", maskImage: mask, WebkitMaskImage: mask }}
              >
                {/* A new example crossfades in over the old one (which stays opaque below it), so
                    the frame never flickers; growing the same example adds blocks one by one. */}
                <AnimatePresence initial={false}>
                  <motion.div
                    key={phoneKey}
                    className="absolute inset-0"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1, transition: { duration: 0.32, ease: EASE_GLIDE } }}
                    exit={{ opacity: 1, transition: { duration: 0.34 } }}
                  >
                    <Phone
                      model={composing ? (sketch?.model ?? null) : HOME_SCENARIO.preview}
                      screenId={composing ? sketch?.screenId : HOME_SCENARIO.heroScreen}
                      reveal={composing ? sketch?.reveal : undefined}
                      className="h-full w-full"
                    />
                  </motion.div>
                </AnimatePresence>
              </motion.div>
              <AnimatePresence>
                {composing && (
                  <motion.p
                    key="label"
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0, transition: { delay: 0.25, duration: 0.4 } }}
                    exit={{ opacity: 0, transition: { duration: 0.15 } }}
                    aria-live="polite"
                    className="glass glass-thin hidden w-fit items-center gap-1.5 rounded-full px-3 py-1 text-[12.5px] font-[600] text-[var(--glass-text)] md:inline-flex"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--glass-text)]/45" aria-hidden="true" />
                    Example preview{sketch ? ` · ${sketch.title}` : ""}
                  </motion.p>
                )}
              </AnimatePresence>
            </div>
          </div>

          <motion.div
            layout="position"
            {...enter({ opacity: 0, y: 20 }, 0.5)}
            animate={{ opacity: 1, y: 0 }}
            className={pick(C.box, composing)}
          >
            <PromptBox
              animateLayout
              value={value}
              onChange={setValue}
              onSubmit={onSubmit}
              placeholder={HOME_SCENARIO.idea}
              tall={composing}
              describedBy="hero-note"
              textareaRef={textareaRef}
              className="glass-strong w-full"
              onFocus={() => trimmed && onComposingChange(true)}
              onBlur={() => !trimmed && onComposingChange(false)}
              onEscape={() => onComposingChange(false)}
              onEmptySubmit={() => pickIdea(HOME_SCENARIO.idea)}
            >
              <AnimatePresence initial={false}>
                {composing && <ExampleChips key="chips" current={trimmed} onPick={pickIdea} />}
              </AnimatePresence>
            </PromptBox>
          </motion.div>

          <motion.div
            layout="position"
            {...enter({ opacity: 0 }, 0.75)}
            animate={{ opacity: 1 }}
            className={pick(C.note, composing)}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.p
                key={composing ? "compose" : "hero"}
                id="hero-note"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.25 }}
              >
                {composing
                  ? "Mobigen asks a few questions, then writes a plan you approve."
                  : "You approve the plan before anything is built."}
              </motion.p>
            </AnimatePresence>
          </motion.div>
        </div>
      </LayoutGroup>
    </section>
  );
}
