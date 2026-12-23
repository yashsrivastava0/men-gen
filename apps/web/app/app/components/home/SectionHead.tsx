import { motion } from "motion/react";
import type { ReactNode } from "react";
import { cn } from "~/lib/cn";
import { revealRise, revealText } from "./motion";

/** Eyebrow, title and one line of lead text for a homepage section, straight on the sky. */
export function SectionHead({
  id,
  eyebrow,
  title,
  lead,
  align = "center",
  className,
}: {
  id: string;
  eyebrow: string;
  title: ReactNode;
  lead?: ReactNode;
  align?: "center" | "left";
  className?: string;
}) {
  return (
    <header
      className={cn(
        "flex flex-col gap-4",
        align === "center" ? "items-center text-center" : "items-start text-left",
        className,
      )}
    >
      <motion.p
        {...revealRise()}
        className="glass glass-thin w-fit rounded-full px-3.5 py-1.5 text-[13px] font-[600] tracking-[0.01em]"
      >
        {eyebrow}
      </motion.p>
      <motion.h2
        {...revealText(0.05)}
        id={id}
        className="display on-sky max-w-[16ch] text-balance [font-size:clamp(2.35rem,1.1rem+3.4vw,4.4rem)]!"
      >
        {title}
      </motion.h2>
      {lead && (
        <motion.p
          {...revealText(0.12)}
          className="on-sky max-w-[34rem] text-[17px] leading-[1.45] font-[500] text-balance sm:text-[22px] sm:leading-[1.4]"
        >
          {lead}
        </motion.p>
      )}
    </header>
  );
}
