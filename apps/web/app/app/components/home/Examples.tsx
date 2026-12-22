import { ArrowUpRight } from "lucide-react";
import { motion } from "motion/react";
import { Phone } from "~/components/phone/Phone";
import { EASE_GLIDE } from "./motion";
import { SectionHead } from "./SectionHead";
import { SHOWCASE } from "./showcase";

/** Screen 3 of the brief, part two: a row of phones, each a different kind of app (examples). */
export function Examples({ onTry }: { onTry: (idea: string) => void }) {
  return (
    <section id="examples" aria-labelledby="examples-title" className="scroll-mt-16 py-24 sm:py-32">
      <div className="px-4 sm:px-6">
        <SectionHead
          id="examples-title"
          eyebrow="Examples"
          title="Any kind of app, in plain words."
          lead="Each example below begins with one sentence. Pick one to start from it."
        />
      </div>
      {/* scrolls sideways when the phones do not fit; centred when they do */}
      <ul className="mx-auto mt-14 flex w-fit max-w-full snap-x snap-mandatory scroll-px-6 gap-5 overflow-x-auto px-6 pt-2 pb-8 scrollbar-none sm:gap-6">
        {SHOWCASE.map((e, i) => (
          <motion.li
            key={e.id}
            initial={{ y: 40 }}
            whileInView={{ y: 0 }}
            viewport={{ once: true, margin: "0px 0px -8% 0px" }}
            transition={{ duration: 0.8, ease: EASE_GLIDE, delay: Math.min(i, 4) * 0.07 }}
            className="group flex w-[min(232px,64vw)] shrink-0 snap-center flex-col"
          >
            <motion.div
              whileHover={{ y: -6 }}
              transition={{ type: "spring", stiffness: 260, damping: 24 }}
              className="[filter:drop-shadow(0_18px_28px_rgb(10_25_50/0.22))]"
            >
              <Phone model={e.preview} label={`Example app preview: ${e.title}`} className="w-full" />
            </motion.div>
            <div className="glass glass-strong mt-5 flex flex-1 flex-col items-start rounded-[20px] p-4">
              <p className="text-[13px] font-[600] text-[var(--ink-soft)]">{e.kind}</p>
              <h3 className="mt-0.5 text-[17px] leading-[1.25] font-[660] tracking-[-0.015em]">{e.title}</h3>
              <p className="mt-1.5 mb-4 text-[15px] leading-[1.45] text-pretty text-[var(--ink-soft)]">
                “{e.idea}”
              </p>
              <button
                type="button"
                onClick={() => onTry(e.idea)}
                className="mt-auto inline-flex items-center gap-1 rounded-full border border-[var(--hairline)] bg-[var(--field)] px-3 py-1.5 text-[13px] font-[620] transition-colors hover:bg-[var(--glass-text)]/10"
              >
                Start from this idea
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2.2} />
                <span className="sr-only">: {e.title}</span>
              </button>
            </div>
          </motion.li>
        ))}
      </ul>
    </section>
  );
}
