import { ArrowUp } from "lucide-react";
import { motion } from "motion/react";
import { EASE_GLIDE } from "./motion";

/** The last call to action: takes the person back up to the prompt box. */
export function FinalCta({ onStart }: { onStart: () => void }) {
  return (
    <section aria-labelledby="cta-title" className="px-4 pt-20 pb-28 sm:px-6 sm:pt-28 sm:pb-36">
      <motion.div
        initial={{ opacity: 0, y: 28 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "0px 0px -10% 0px" }}
        transition={{ duration: 0.9, ease: EASE_GLIDE }}
        className="mx-auto flex max-w-[760px] flex-col items-center text-center"
      >
        <h2
          id="cta-title"
          className="display on-sky text-balance [font-size:clamp(2.6rem,1.2rem+4.4vw,5.4rem)]!"
        >
          What will you build?
        </h2>
        <p className="on-sky mt-5 max-w-[30rem] text-[17px] leading-[1.5] font-[500] sm:text-[19px]">
          Describe it in a sentence. Mobigen asks a few questions, and you approve the plan before anything is
          built.
        </p>
        <button
          type="button"
          onClick={onStart}
          className="glass glass-strong mt-9 inline-flex h-14 items-center gap-3 rounded-full pr-2.5 pl-7 text-[17px] font-[640] tracking-[-0.01em] transition-transform duration-300 hover:-translate-y-0.5 active:translate-y-0"
        >
          Describe your app
          <span className="grid h-9 w-9 place-items-center rounded-full bg-[var(--glass-text)] text-[var(--poster-horizon)]">
            <ArrowUp className="h-4.5 w-4.5" strokeWidth={2.3} />
          </span>
        </button>
      </motion.div>
    </section>
  );
}
