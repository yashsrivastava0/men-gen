import { cn } from "~/lib/cn";

/** The number of a step, the same as on the map. Without a screen of its own it is only an outline. */
export const StepNumber = ({
  number,
  outside,
  className,
}: {
  number: number;
  outside: boolean;
  className?: string;
}) => (
  <span
    className={cn(
      "t-mark tabular grid h-6 min-w-6 shrink-0 place-items-center rounded-full px-1.5",
      outside ? "border-[1.5px] border-line-strong text-ink-soft" : "bg-tone text-on-tone",
      className,
    )}
  >
    {number}
    {outside && <span className="sr-only"> (outside the app)</span>}
  </span>
);
