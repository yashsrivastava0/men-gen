import type { ReactNode } from "react";

/** Title and one line of lead text for a part of the homepage, straight on the sky (sections.css). */
export function SectionHead({ id, title, lead }: { id: string; title: ReactNode; lead: ReactNode }) {
  return (
    <header className="section-head">
      <h2
        id={id}
        className="display on-sky max-w-[16ch] text-balance [font-size:clamp(2.35rem,1.1rem+3.4vw,4.4rem)]!"
      >
        {title}
      </h2>
      <p className="on-sky max-w-[34rem] text-[17px] leading-[1.45] font-[500] text-pretty sm:text-[22px] sm:leading-[1.4]">
        {lead}
      </p>
    </header>
  );
}
