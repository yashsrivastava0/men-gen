import { useEffect, useMemo, useRef } from "react";
import { usePage } from "~/components/studio/desk";
import { cn } from "~/lib/cn";
import { useStill } from "~/lib/media";
import { BETWEEN } from "~/session/answers";
import { openBatch } from "~/session/reducer";
import { useSession, useStudio } from "~/session/session";
import { useDrafts, useGoTo } from "./answering";
import { hintAtMore } from "./column";
import { type SoFarLine, soFarLines } from "./so-far";
import { asking, useAsking } from "./store";

/** Above this many lines each one gets a single row, and long values end in "…". */
const MANY = 11;

/**
 * "Your app so far": a page with blanks. A soft bar is what is still to decide (as on the phone), an
 * answer fills it in the moment it is picked, and it turns dark once it is sent.
 */
export function SoFar({ className }: { className?: string }) {
  const { recording } = useSession();
  const { readOnly } = usePage();
  const asked = useStudio((s) => ({
    soFar: s.soFar,
    stillOpen: s.stillOpen,
    answers: s.answers,
    batch: openBatch(s),
  }));
  const fixed = useStudio((s) => Boolean(s.approvals.brief));
  const drafts = useDrafts();
  const cardId = useAsking((s) => s.cardId);
  const editing = useAsking((s) => s.editing);
  const goTo = useGoTo(asked.batch);
  const lines = useMemo(() => soFarLines(asked, recording, drafts), [asked, recording, drafts]);
  const list = useRef<HTMLUListElement>(null);
  const still = useStill();

  // the question on the card, or the answer being changed; in a long list its line stays in sight
  const now = editing ?? (asked.batch ? cardId : null);
  useEffect(() => {
    const el = list.current;
    const line = now && el?.querySelector<HTMLElement>("[data-now]");
    if (!el || !line) return;
    const top = line.offsetTop - el.offsetTop;
    if (top < el.scrollTop + 24 || top + line.offsetHeight > el.scrollTop + el.clientHeight - 24)
      el.scrollTo({ top: top - el.clientHeight / 2, behavior: still ? "auto" : "smooth" });
  }, [now, still]);

  // where it does not fit, its last line in sight fades out
  const shown = asked.soFar.length > 0;
  useEffect(() => {
    const el = list.current;
    if (!shown || !el) return;
    const again = () => hintAtMore(el);
    const size = new ResizeObserver(again);
    size.observe(el);
    el.addEventListener("scroll", again, { passive: true });
    return () => {
      size.disconnect();
      el.removeEventListener("scroll", again);
    };
  }, [shown]);

  if (!shown) return null;
  const inBatch = (id: string) => asked.batch?.groups.some((g) => g.cards.some((c) => c.id === id)) ?? false;
  return (
    <section
      aria-labelledby="so-far"
      className={cn("paper sheet flex max-h-full min-h-0 flex-col pt-4 pb-2", className)}
    >
      <h2 id="so-far" className="t-lead px-5 pb-2">
        Your app so far
      </h2>
      <ul ref={list} className="scrollbar-soft min-h-0 overflow-y-auto px-2.5 pb-2 data-[more]:fade-bottom">
        {lines.map((l, i) => {
          const id = l.cardId;
          const asks = id !== undefined && inBatch(id);
          const change = id !== undefined && !asks && !readOnly && !fixed && Boolean(asked.answers[id]);
          return (
            <Line
              key={l.id}
              line={l}
              i={i}
              tight={lines.length > MANY}
              now={now !== null && id === now}
              onOpen={asks ? () => goTo(id) : change ? () => asking.edit(id) : undefined}
            />
          );
        })}
      </ul>
    </section>
  );
}

/** Bars of different lengths, always the same ones. */
const BARS = [62, 44, 78, 52, 70, 38, 58];

function Line({
  line: l,
  i,
  tight,
  now,
  onOpen,
}: {
  line: SoFarLine;
  i: number;
  tight: boolean;
  /** The question on the card is about this line. */
  now: boolean;
  onOpen?: () => void;
}) {
  const value = Array.isArray(l.value) ? l.value.join(BETWEEN) : l.value;
  const long = l.label.length > 16;
  const body = (
    <>
      <span
        className={cn(
          "t-small",
          now ? "text-ink-soft" : "text-ink-faint",
          long && value === null ? "max-w-[72%]" : "w-[94px]",
          "shrink-0",
        )}
      >
        {l.label}
      </span>
      {value !== null ? (
        <span
          key={l.state === "open" ? "open" : value}
          className={cn(
            "min-w-0 flex-1 text-[14px] leading-[1.35] [overflow-wrap:anywhere] font-[580] tracking-[-0.008em] transition-[color,opacity,translate] duration-300 ease-glide starting:translate-y-1 starting:opacity-0",
            tight ? "truncate" : "line-clamp-3",
            l.state === "picked" ? "text-tone-ink opacity-75" : "text-ink",
          )}
          title={tight ? value : undefined}
        >
          {value}
          {l.state === "picked" && <span className="sr-only"> (not sent yet)</span>}
        </span>
      ) : (
        <span className="flex min-w-10 flex-1 items-center self-stretch">
          {l.state === "left" ? (
            <span className="t-small text-ink-faint">Left to us</span>
          ) : (
            <>
              <span
                aria-hidden="true"
                className={cn(
                  "h-2 rounded-full transition-colors duration-300",
                  now ? "bg-tone-rim/45" : "bg-ink/8",
                )}
                style={{ width: `${BARS[i % BARS.length]}%` }}
              />
              <span className="sr-only">Still to decide</span>
            </>
          )}
        </span>
      )}
    </>
  );
  const look = cn(
    "relative flex w-full items-baseline gap-3 rounded-[10px] px-2.5 text-left transition-[background-color] duration-200",
    tight ? "min-h-7 py-[4px]" : "min-h-9 py-[7px]",
    now && "bg-tone-tint",
  );
  return onOpen ? (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className={cn(look, "hover:bg-hover")}
        data-now={now ? "" : undefined}
      >
        {body}
      </button>
    </li>
  ) : (
    <li className={look} data-now={now ? "" : undefined}>
      {body}
    </li>
  );
}
