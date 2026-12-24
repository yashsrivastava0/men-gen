import { ChevronDown } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { Fold } from "~/components/ui/bits";
import { cn } from "~/lib/cn";

/** So many lines are there at first, and so many more come with every press. */
const FIRST = 3;
const MORE = 20;

/**
 * One kind of thing to know before approving. Closed it still says how many there are and how the first one
 * begins, so a person can run down the list and open only what matters to them.
 */
export function Group<T>({
  title,
  items,
  peek,
  startOpen = false,
  after,
  children,
}: {
  title: string;
  items: readonly T[];
  /** The words of an item, for the one line that is seen while the group is closed. */
  peek: (item: T) => string;
  startOpen?: boolean;
  /** Below the last item. */
  after?: ReactNode;
  /** One item. */
  children: (item: T) => ReactNode;
}) {
  const id = useId();
  const [open, setOpen] = useState(startOpen);
  const [shown, setShown] = useState(FIRST);
  const [first] = items;
  if (first === undefined) return null;
  // one hidden line is not worth a button
  const many = items.length <= shown + 1 ? items.length : shown;
  const rest = items.length - many;
  return (
    <section aria-labelledby={id}>
      <h3>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-hover focus-visible:-outline-offset-2"
        >
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline gap-1.5">
              <span id={id} className="t-label">
                {title}
              </span>
              <span className="t-small tabular text-ink-faint">{items.length}</span>
            </span>
            {!open && (
              <span aria-hidden="true" className="t-small block truncate text-ink-faint">
                {peek(first)}
              </span>
            )}
          </span>
          <ChevronDown
            aria-hidden="true"
            className={cn(
              "h-4 w-4 shrink-0 text-ink-faint transition-transform duration-200",
              open && "rotate-180",
            )}
          />
        </button>
      </h3>
      <Fold open={open}>
        <ul className="space-y-3 px-4 pt-0.5 pb-3.5">
          {/* what cannot be seen is not drawn: some plans have hundreds of lines */}
          {open && items.slice(0, many).map((item, i) => <li key={i}>{children(item)}</li>)}
        </ul>
        {rest > 0 && (
          <button
            type="button"
            onClick={() => setShown(rest <= MORE ? items.length : shown + MORE)}
            className="t-mark mb-3 ml-2 min-h-8 rounded-full px-2 text-tone-ink hover:bg-hover"
          >
            {rest <= MORE ? `Show all ${items.length}` : `Show ${MORE} more of ${items.length}`}
          </button>
        )}
        {after && rest === 0 && <div className="-mt-1.5 px-4 pb-2 empty:hidden">{after}</div>}
      </Fold>
    </section>
  );
}
