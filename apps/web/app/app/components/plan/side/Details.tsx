import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { Fold } from "~/components/ui/bits";
import { cn } from "~/lib/cn";

/** What was written for a builder, word for word. Nobody has to read it, and nothing is hidden. */
export function Details({ lines }: { lines: readonly string[] | undefined }) {
  const [open, setOpen] = useState(false);
  if (!lines?.length) return null;
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="t-small inline-flex min-h-8 items-center gap-1 text-ink-faint hover:text-ink"
      >
        Details for builders
        <ChevronDown
          aria-hidden="true"
          className={cn("h-3.5 w-3.5 transition-transform duration-200", open && "rotate-180")}
        />
      </button>
      <Fold open={open}>
        <ul className="t-small space-y-1 pb-1 break-words text-ink-faint">
          {open && lines.map((line) => <li key={line}>{line}</li>)}
        </ul>
      </Fold>
    </div>
  );
}
