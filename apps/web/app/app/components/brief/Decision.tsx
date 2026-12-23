import {
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Fold } from "~/components/ui/bits";
import { cn } from "~/lib/cn";
import { keepInView } from "./inView";

/**
 * One thing to say yes or no to, used for what we assumed (Brief) and what research suggests. Open it is
 * a card with everything needed to judge it; decided it closes to a line, and opens again with a tap.
 * The words keep their size and place in both, so nothing jumps.
 */
export function Decision({
  id,
  mark,
  text,
  outcome,
  open,
  onOpen,
  picked,
  onPoint,
  children,
}: {
  /** Where the focus goes when it is this one's turn. */
  id: string;
  mark: ReactNode;
  text: string;
  /** What was decided, in a word. */
  outcome?: string;
  open: boolean;
  onOpen: (open: boolean) => void;
  /** Picked out from the other side of the page. */
  picked?: boolean;
  onPoint?: (pointing: boolean) => void;
  children: ReactNode;
}) {
  const item = useRef<HTMLLIElement>(null);
  const was = useRef(open);
  useEffect(() => {
    if (was.current === open) return;
    was.current = open;
    return open ? keepInView(item.current) : undefined;
  }, [open]);
  return (
    <li
      ref={item}
      onPointerEnter={(e) => e.pointerType === "mouse" && onPoint?.(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && onPoint?.(false)}
      onFocus={() => onPoint?.(true)}
      onBlur={() => onPoint?.(false)}
      className={cn(
        "scroll-my-3 rounded-[14px] border border-transparent transition-[background-color,border-color,box-shadow] duration-200",
        open && "border-line bg-row shadow-[var(--paper-lift)]",
        picked && "border-tone-rim bg-tone-tint",
      )}
    >
      <button
        type="button"
        id={id}
        aria-expanded={open}
        onClick={() => onOpen(!open)}
        className={cn(
          "flex w-full items-start gap-3 rounded-[14px] px-3.5 py-2.5 text-left max-md:min-h-11",
          !open && "hover:bg-hover",
        )}
      >
        <span className="grid h-5 w-5 shrink-0 place-items-center">{mark}</span>
        <span
          className={cn(
            "t-label min-w-0 flex-1 text-pretty break-words transition-colors duration-200",
            !open && "font-[480]",
            outcome && !open && "text-ink-soft",
          )}
        >
          {text}
        </span>
        {outcome && <span className="t-small shrink-0 pt-px text-ink-faint">{outcome}</span>}
      </button>
      <Fold open={open}>
        <div className="pr-3.5 pb-3.5 pl-[46px]">{children}</div>
      </Fold>
    </li>
  );
}

/** "Why" and "If not", line by line: short answers that are easy to compare. */
export const Reasons = ({ rows }: { rows: readonly (readonly [string, ReactNode] | null)[] }) => (
  <dl className="t-small grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5">
    {rows.map(
      (row) =>
        row && (
          <div key={row[0]} className="contents">
            <dt className="text-ink-faint">{row[0]}</dt>
            <dd className="text-pretty text-ink-soft">{row[1]}</dd>
          </div>
        ),
    )}
  </dl>
);

/**
 * Which decision is open: the first one still to make, until the person opens another or closes them all.
 * After a yes or no the next one takes the turn, and the focus goes along.
 */
export function useTurns(undecided: readonly string[], prefix: string, list: RefObject<HTMLElement | null>) {
  const [picked, setPicked] = useState<string | null | undefined>(undefined);
  const open = picked === undefined ? (undecided[0] ?? null) : picked;
  const follow = useRef(false);

  useLayoutEffect(() => {
    if (!follow.current) return;
    follow.current = false;
    const next = open ? document.getElementById(`${prefix}-${open}`) : list.current;
    next?.focus({ preventScroll: true });
  }, [open, prefix, list]);

  return {
    open,
    setOpen: useCallback((id: string, on: boolean) => setPicked(on ? id : null), []),
    /** Call it when something was decided. */
    next: useCallback(() => {
      follow.current = true;
      setPicked(undefined);
    }, []),
  };
}
