import { type ReactNode, useEffect, useRef, useState } from "react";
import { cn } from "~/lib/cn";
import { useStill } from "~/lib/media";
import { type Smoother, smoother } from "~/session/smooth";

/** The person's own words, on the right. Long ones show their beginning and open where they stand. */
export function Bubble({ about, children }: { about?: string; children: string }) {
  const [open, setOpen] = useState(false);
  const long = children.length > 340;
  return (
    <div className="flex max-w-[90%] flex-col items-end self-end">
      {about && <p className="t-small mb-1 line-clamp-2 px-1 text-right text-ink-faint">“{about}”</p>}
      <div className="t-body rounded-[18px] rounded-br-[6px] bg-tone-wash px-3.5 py-2.5 text-ink">
        <p className={cn("break-words whitespace-pre-wrap", long && !open && "line-clamp-6")}>{children}</p>
        {long && (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="t-mark -mb-1 min-h-7 text-tone-ink underline-offset-3 hover:underline"
          >
            {open ? "Show less" : "Show all"}
          </button>
        )}
      </div>
    </div>
  );
}

/** One short thing the person chose, in the same place as their words. */
export const Chosen = ({ children }: { children: ReactNode }) => (
  <p className="t-body self-end rounded-[18px] rounded-br-[6px] bg-tone-wash px-3.5 py-2 text-ink">
    {children}
  </p>
);

/**
 * Our own words. New ones are written out evenly, also while more of the text is still arriving; old
 * ones, and all of them without motion, are simply there. The words still to come have their room
 * already, so nothing around them moves.
 */
export function Written({ text, fresh, className }: { text: string; fresh: boolean; className?: string }) {
  const still = useStill();
  const writes = fresh && !still;
  const [shown, setShown] = useState(writes ? 0 : text.length);
  const pen = useRef<Smoother | null>(null);

  useEffect(() => {
    if (!writes) return;
    pen.current ??= smoother((so) => setShown(so.length));
    pen.current.push(text);
  }, [text, writes]);
  useEffect(
    () => () => {
      pen.current?.stop();
      pen.current = null;
    },
    [],
  );

  const upTo = writes ? Math.min(shown, text.length) : text.length;
  return (
    <p className={cn("t-body max-w-[96%] break-words whitespace-pre-wrap text-ink", className)}>
      {text.slice(0, upTo)}
      {upTo < text.length && <span className="opacity-0">{text.slice(upTo)}</span>}
    </p>
  );
}
