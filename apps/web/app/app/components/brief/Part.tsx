import { ChevronDown } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Fold } from "~/components/ui/bits";
import { cn } from "~/lib/cn";
import { count } from "~/session/wording";

/** A section of the document. A long list of small details starts folded and says how long it is. */
export function Part({
  id,
  title,
  apart,
  folds,
  lines = 0,
  open: always = false,
  children,
}: {
  id: string;
  title: string;
  /** Set off with a line: something else than the Brief's own words. */
  apart?: boolean;
  folds?: boolean;
  lines?: number;
  /** Open whatever the person chose, because only some lines are shown. */
  open?: boolean;
  children: ReactNode;
}) {
  const [chosen, setOpen] = useState(false);
  const open = chosen || always;
  const name = `brief-${id}-title`;
  return (
    <section
      id={`brief-${id}`}
      aria-labelledby={name}
      className={cn(apart ? "mt-10 border-t border-line pt-8" : "mt-9")}
    >
      <h2 id={name} data-arrive="" className="t-head mb-2">
        {folds ? (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="-my-2 -ml-3 flex min-h-11 items-center gap-2 rounded-[12px] px-3 text-left hover:bg-hover"
          >
            {title}
            <span className="t-small text-ink-faint">{count(lines, "line")}</span>
            <ChevronDown
              aria-hidden="true"
              className={cn("h-5 w-5 text-ink-faint transition-transform duration-200", open && "rotate-180")}
            />
          </button>
        ) : (
          title
        )}
      </h2>
      {folds ? (
        // the light behind a line reaches past the words; the fold must not cut it off
        <div className="-mx-3">
          <Fold open={open} className="px-3">
            {children}
          </Fold>
        </div>
      ) : (
        <div data-arrive={apart ? "" : undefined}>{children}</div>
      )}
    </section>
  );
}
