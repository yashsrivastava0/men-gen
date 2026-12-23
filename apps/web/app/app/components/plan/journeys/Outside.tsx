/**
 * Lies over the screen while a step of a journey happens outside the app: the screen before it stays, but
 * steps back. One element for all: the phone compares what it is given.
 */
export const OUTSIDE = (
  <div className="grid h-full place-items-center bg-[color-mix(in_oklab,var(--paper)_84%,transparent)]">
    <p className="max-w-[70%] text-center text-[20px] leading-tight font-[640] tracking-[-0.02em] text-balance text-[var(--paper-ink)]">
      Meanwhile, outside the app
    </p>
  </div>
);
