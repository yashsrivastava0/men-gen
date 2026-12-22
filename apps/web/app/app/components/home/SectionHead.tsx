import { motion } from "motion/react";
import type { ReactNode } from "react";
import { cn } from "~/lib/cn";
import { EASE_GLIDE } from "./motion";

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
    <motion.header
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -12% 0px" }}
      transition={{ duration: 0.8, ease: EASE_GLIDE }}
      className={cn(
        "flex flex-col gap-4",
        align === "center" ? "items-center text-center" : "items-start text-left",
        className,
      )}
    >
      <p className="glass glass-thin w-fit rounded-full px-3.5 py-1.5 text-[13px] font-[600] tracking-[0.01em]">
        {eyebrow}
      </p>
      <h2
        id={id}
        className="display on-sky max-w-[16ch] text-balance [font-size:clamp(2.35rem,1.1rem+3.4vw,4.4rem)]!"
      >
        {title}
      </h2>
      {lead && (
        <p className="on-sky max-w-[34rem] text-[17px] leading-[1.5] font-[500] text-balance sm:text-[19px]">
          {lead}
        </p>
      )}
    </motion.header>
  );
}
