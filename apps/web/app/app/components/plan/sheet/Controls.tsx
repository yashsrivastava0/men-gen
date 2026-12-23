import type { ReactNode } from "react";

/** Whose screens, and which areas were looked at: over the end of a list, which fades out under them. */
export const Controls = ({ children }: { children: ReactNode }) => (
  <>
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0 z-[9] h-20 rounded-b-[20px] bg-[linear-gradient(transparent,var(--paper)_62%)]"
    />
    <div className="absolute inset-x-3 bottom-3 z-10 flex flex-wrap gap-2">{children}</div>
  </>
);
