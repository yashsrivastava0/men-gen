import { ArrowUp } from "lucide-react";
import { motion } from "motion/react";
import { revealRise, revealText } from "./motion";

/**
 * The last call to action: one question and a glass field shaped like the prompt box. Pressing
 * it takes the person back up to the real box (one box on the page, one coral action).
 */
export function FinalCta({ onStart }: { onStart: () => void }) {
  return (
    // At the end of the page the camera stands in the meadow with the horizon near the middle of
    // the window: the bottom space (relative to the window) keeps the question in the sky and
    // the field on the horizon, at every window height.
    <section
      id="end"
      aria-labelledby="cta-title"
      className="px-4 pt-24 pb-[max(6rem,calc(44svh_-_150px))] sm:px-6 sm:pt-32 sm:pb-[max(8rem,calc(48svh_-_150px))]"
    >
      <div className="mx-auto flex max-w-[760px] flex-col items-center text-center">
        <motion.h2
          {...revealText()}
          id="cta-title"
          className="display on-sky text-balance [font-size:clamp(2.6rem,1.2rem+4.4vw,5.4rem)]!"
        >
          What will you build?
        </motion.h2>
        <motion.button
          {...revealRise(0.12)}
          whileTap={{ scale: 0.99 }}
          type="button"
          onClick={onStart}
          className="glass glass-sheet group mt-9 flex h-[64px] w-[min(600px,100%)] items-center gap-3 rounded-[26px] pr-2.5 pl-6 text-left transition-[box-shadow,transform] duration-300 ease-[var(--ease-glide)] hover:-translate-y-0.5 sm:mt-10"
        >
          <span className="min-w-0 flex-1 truncate text-[15px] font-[480] tracking-[-0.01em] text-[var(--glass-text)]/62 sm:text-[17px]">
            Describe your app in a sentence
          </span>
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--glass-text)] text-[var(--ink-inverse)] transition-transform duration-300 ease-[var(--ease-glide)] group-hover:-translate-y-0.5">
            <ArrowUp className="h-[18px] w-[18px]" strokeWidth={2.3} aria-hidden="true" />
          </span>
        </motion.button>
      </div>
    </section>
  );
}
