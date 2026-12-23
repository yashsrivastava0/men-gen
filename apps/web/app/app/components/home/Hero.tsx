import {
  AnimatePresence,
  animate,
  type MotionStyle,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";
import { type RefObject, useEffect, useMemo, useState, ViewTransition } from "react";
import { PromptBox } from "~/components/composer/PromptBox";
import { HOME_CARD } from "~/demo/recordings";
import { PREVIEW_SIDE } from "~/lib/layout";
import { useUi } from "~/state/ui";
import { Continue } from "./Continue";
import { CrossfadePhone } from "./CrossfadePhone";
import { DinnerScreen } from "./DinnerScreen";
import { ExampleChips } from "./ExampleChips";
import { sketchFor } from "./sketch";

/** The entrance plays once per visit (not again when the person comes back to the homepage). */
let entered = false;

/** V3's easing (motion.js `smooth` and `ease`): a smoothstep, and one over part of the glide. */
const smooth = (x: number) => {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
};
const easeIn = (t: number, a: number, b: number) => smooth((t - a) / (b - a));

export interface HeroProps {
  value: string;
  onValueChange: (value: string) => void;
  composing: boolean;
  onComposingChange: (composing: boolean) => void;
  onSubmit: (idea: string) => void;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
}

/**
 * The first screen, as ChatGPT's V3 lays it out (Source/work/motion.js, `layout()`): the eyebrow
 * and headline, the restaurant phone, the wide glass composer and the approval line, on a
 * 1600 × 900 design scaled to the window (app/styles/public.css: one unit, --u). Typing glides into
 * the composing state over V3's 780 ms (550 ms back): the headline shrinks to .69, the composer
 * narrows and the phone grows beside it. V3 put the phone on the left; ours follows PREVIEW_SIDE
 * (the conversation left, the preview right). One animated value, --f, drives the glide; the
 * stylesheet turns it into places and sizes, so phones and narrow windows keep their own layout.
 */
export function Hero({
  value,
  onValueChange,
  composing,
  onComposingChange,
  onSubmit,
  textareaRef,
}: HeroProps) {
  const [first] = useState(() => !entered);
  // V3's notice, under the page for three seconds (the microphone)
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(() => setNotice(null), 3000);
    return () => window.clearTimeout(id);
  }, [notice]);
  useEffect(() => {
    entered = true;
  }, []);
  const reduce = useReducedMotion();
  const paused = useUi((s) => s.motionPaused);
  const platform = useUi((s) => s.platform);

  // V3's focus value: 0 on the first screen, 1 while composing
  const f = useMotionValue(composing ? 1 : 0);
  useEffect(() => {
    const glide = animate(f, composing ? 1 : 0, {
      duration: reduce ? 0 : composing ? 0.78 : 0.55,
      ease: smooth,
    });
    return () => glide.stop();
  }, [composing, f, reduce]);
  const copyX = useTransform(f, (v) => easeIn(v, 0, 0.56));
  const copyY = useTransform(f, (v) => easeIn(v, 0.48, 1));
  const copyScale = useTransform(f, (v) => easeIn(v, 0, 0.49));
  const arc = useTransform(f, (v) => v * (1 - v));
  const note = useTransform(f, (v) => Math.max(1 - easeIn(v, 0.02, 0.24), easeIn(v, 0.73, 0.96)));
  const glide = {
    "--side": PREVIEW_SIDE === "right" ? -1 : 1,
    "--f": f,
    "--f-cx": copyX,
    "--f-cy": copyY,
    "--f-cs": copyScale,
    "--f-arc": arc,
    "--f-note": note,
  } as MotionStyle;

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

  return (
    <motion.section
      aria-labelledby="hero-title"
      className="hero"
      data-composing={composing || undefined}
      data-enter={first || undefined}
      data-paused={paused || undefined}
      style={glide}
    >
      <div className="hero-copy">
        <p className="hero-eyebrow">
          <Continue>AI mobile app builder</Continue>
        </p>
        <h1 id="hero-title" className="hero-title">
          Type it. Tap it.
        </h1>
      </div>

      <div className="hero-phone">
        {/* the same phone glides into the project when the idea is sent (app.css, phone-glide) */}
        <ViewTransition name="app-phone" share="phone-glide" default="none">
          <div className="hero-float">
            <CrossfadePhone
              contentKey={phoneKey}
              model={composing ? (sketch?.model ?? null) : HOME_CARD.drawing.preview}
              screenId={composing ? sketch?.screenId : HOME_CARD.drawing.heroScreen}
              reveal={composing ? sketch?.reveal : undefined}
              platform={platform}
              className="h-full w-full"
            >
              {composing ? undefined : <DinnerScreen />}
            </CrossfadePhone>
          </div>
        </ViewTransition>
        <AnimatePresence>
          {composing && (
            <motion.p
              key="label"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0, transition: { delay: 0.25, duration: 0.4 } }}
              exit={{ opacity: 0, transition: { duration: 0.15 } }}
              aria-live="polite"
              className="hero-phone-label"
            >
              {sketch
                ? sketch.example
                  ? `Example preview · ${sketch.title}`
                  : "A first sketch"
                : "Your app"}
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      <div className="hero-box">
        {/* and the words rise into the conversation (idea-rise) */}
        <ViewTransition name="idea" share="idea-rise" default="none">
          <PromptBox
            variant="hero"
            value={value}
            onChange={setValue}
            onSubmit={onSubmit}
            placeholder={HOME_CARD.idea}
            tall={composing}
            describedBy="hero-note"
            textareaRef={textareaRef}
            onFocus={() => trimmed && onComposingChange(true)}
            onBlur={() => !trimmed && onComposingChange(false)}
            onEscape={() => onComposingChange(false)}
            onEmptySubmit={() => pickIdea(HOME_CARD.idea)}
            onVoice={() =>
              setNotice("This demo takes typed ideas. You can also use your keyboard's dictation.")
            }
          >
            <AnimatePresence initial={false}>
              {composing && <ExampleChips key="chips" current={trimmed} onPick={pickIdea} />}
            </AnimatePresence>
          </PromptBox>
        </ViewTransition>
        <p id="hero-note" className="hero-note">
          {composing
            ? "A few questions next, then a plan you approve."
            : "You approve the plan before anything is built."}
        </p>
      </div>

      <p role="status" className="hero-toast" hidden={!notice}>
        {notice}
      </p>
    </motion.section>
  );
}
