import { Check, CircleDashed, PenLine } from "lucide-react";
import { type ReactNode, useRef } from "react";
import { cn } from "~/lib/cn";
import { useGrow } from "~/lib/grow";
import { useTyped } from "~/lib/typed";
import { heldTogether, usualExtra, usualIds, usualText } from "~/session/answers";
import type { Card } from "~/session/types";

/**
 * How close things stand, decided once for a whole question: `data-density` on it (column.ts) sets these,
 * and the pieces below read them. Without any they are roomy.
 */
export const DENSITY = cn(
  "group/q",
  "data-[density=snug]:[--row:7px] data-[density=snug]:[--part:10px] data-[density=snug]:[--tile:128px]",
  "data-[density=tight]:[--row:4px] data-[density=tight]:[--part:8px] data-[density=tight]:[--tile:108px]",
  "data-[density=dense]:[--row:7px] data-[density=dense]:[--part:8px] data-[density=dense]:[--tile:92px]",
);

/**
 * The pieces every kind of question is made of: one white list of answers, the person's own words as its
 * last row, and under it, quietly, what we would choose.
 */
export const LIST = "overflow-clip rounded-[16px] border border-line bg-row";

export const ROW = cn(
  "relative flex w-full items-center gap-3 px-3 py-(--row,10px) text-left not-first:border-t not-first:border-line",
  "transition-[background-color] duration-150",
);

/** The mark in front of an answer: its number for people with a keyboard, a tick once it is picked. */
export function Mark({
  n,
  on,
  ours,
  shape = "round",
  children,
}: {
  n?: number;
  on: boolean;
  /** Not picked by the person: what "You decide" comes to. */
  ours?: boolean;
  shape?: "round" | "square";
  /** Instead of the number. */
  children?: ReactNode;
}) {
  const tick = on || ours;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "tabular relative grid h-6 w-6 shrink-0 place-items-center text-[12px] leading-none font-[640]",
        "transition-[background-color,box-shadow,color] duration-150",
        shape === "square" ? "rounded-[8px]" : "rounded-full",
        on && "bg-tone text-on-tone",
        ours && "border-[1.5px] border-dashed border-tone-rim text-tone-ink",
        !tick &&
          "text-ink-faint shadow-[inset_0_0_0_1.5px_var(--paper-line-strong)] group-hover/row:text-ink",
      )}
    >
      {tick ? (
        <Check
          className="h-3.5 w-3.5 transition-[scale,opacity] duration-200 ease-glide starting:scale-50 starting:opacity-0"
          strokeWidth={3.2}
        />
      ) : (
        (children ?? (n !== undefined && n < 10 && <span className="hidden pointer-fine:block">{n}</span>))
      )}
    </span>
  );
}

/** One answer to pick. */
export function AnswerRow({
  n,
  on,
  ours,
  many,
  label,
  description,
  suggested,
  reason,
  onPick,
}: {
  n: number;
  on: boolean;
  ours?: boolean;
  many?: boolean;
  label: string;
  description?: string;
  suggested?: boolean;
  reason?: string;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      data-answer=""
      aria-pressed={on}
      onClick={onPick}
      className={cn(
        ROW,
        "group/row hover:bg-hover focus-visible:z-10 focus-visible:rounded-[13px] focus-visible:outline-offset-[-3px]",
        "active:bg-tone-wash aria-pressed:bg-tone-tint",
      )}
    >
      <Mark n={n} on={on} ours={ours} shape={many ? "square" : "round"} />
      <AnswerText label={label} description={description} reason={suggested ? reason : undefined} />
      {suggested && <span className="t-mark shrink-0 self-start pt-0.5 text-tone-ink">Suggested</span>}
    </button>
  );
}

/** What an answer says. Set `dense`, its explanation is on the same line and ends in "…". */
export const AnswerText = ({
  label,
  description,
  reason,
}: {
  label: string;
  description?: string;
  reason?: string;
}) => (
  <span className="min-w-0 flex-1 group-data-[density=dense]/q:flex group-data-[density=dense]/q:items-baseline group-data-[density=dense]/q:gap-2">
    <span
      className={cn(
        "t-label block group-data-[density=tight]/q:leading-5",
        (description || reason) &&
          "group-data-[density=dense]/q:max-w-[76%] group-data-[density=dense]/q:shrink-0",
      )}
    >
      {label}
    </span>
    {(description || reason) && (
      <span
        title={description}
        className="t-small block text-pretty text-ink-soft group-data-[density=dense]/q:min-w-0 group-data-[density=dense]/q:flex-1 group-data-[density=dense]/q:truncate group-data-[density=tight]/q:leading-[17px]"
      >
        {description}
        {description && reason && " "}
        {reason}
      </span>
    )}
  </span>
);

/** The last row of the list: the person's own words. */
export function OwnWords({
  text,
  onText,
  onEnter,
}: {
  text: string;
  onText: (text: string) => void;
  onEnter?: () => void;
}) {
  const field = useRef<HTMLTextAreaElement>(null);
  const [typed] = useTyped(field, text, onText);
  useGrow(field, text, 116);
  const on = text.trim() !== "";
  return (
    // the whole row takes a click, like the answers above it
    // biome-ignore lint/a11y/useKeyWithClickEvents: the field itself is what the keyboard reaches
    // biome-ignore lint/a11y/noStaticElementInteractions: a larger target for the field in it
    <div
      onClick={() => field.current?.focus()}
      className={cn(
        ROW,
        "group/row cursor-text items-start focus-within:rounded-[13px] focus-within:bg-row focus-within:shadow-[inset_0_0_0_2px_var(--field-line)]",
        "group-data-[density=tight]/q:py-[6px]",
        on ? "bg-tone-tint" : "hover:bg-hover",
      )}
    >
      <Mark on={on}>
        <PenLine className="h-3.5 w-3.5" strokeWidth={2.2} />
      </Mark>
      <textarea
        ref={field}
        data-own=""
        rows={1}
        aria-label="Something else"
        placeholder="Something else"
        {...typed}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || !onEnter) return;
          e.preventDefault();
          onEnter();
        }}
        className="t-body scrollbar-soft block min-h-6 w-full min-w-0 flex-1 resize-none bg-transparent leading-6 outline-none placeholder:text-ink-soft"
      />
    </div>
  );
}

/**
 * "You decide": not an answer among the others, so it stands under them, with what we would take. In two
 * lines at most; picked, it says all of it, and the list marks the answers it comes to.
 */
export function YouDecide({ card, on, onPick }: { card: Card; on: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      data-decide=""
      aria-pressed={on}
      onClick={onPick}
      className="group/row mt-[calc(var(--part,12px)-5px)] flex w-full items-start gap-3 rounded-[13px] px-[13px] py-1 text-left transition-[background-color] duration-150 hover:bg-hover aria-pressed:bg-tone-tint"
    >
      {on ? (
        <Mark on />
      ) : (
        <CircleDashed aria-hidden="true" className="h-6 w-6 shrink-0 text-ink-faint" strokeWidth={1.4} />
      )}
      <span
        className={cn(
          "t-small min-w-0 flex-1 py-[3px] text-ink-soft",
          !on &&
            "line-clamp-2 group-data-[density=dense]/q:line-clamp-1 group-data-[density=tight]/q:line-clamp-1",
        )}
      >
        <span className="font-[620] text-ink">You decide.</span> {on ? marked(card) : usually(card)}
      </span>
    </button>
  );
}

/** Picked, the list above shows most of what it comes to; here is the rest. */
function marked(card: Card): string {
  const n = usualIds(card).length;
  if (n === 0) return usually(card);
  const extra = usualExtra(card);
  return `We take ${n === 1 ? "the one" : `the ${n}`} marked above${extra ? `, and: ${extra}` : "."}`;
}

/** What "You decide" comes to, in words. */
function usually(card: Card): string {
  if (card.type === "file") return "We go on without one.";
  if (card.type === "features") return "We take the ones chosen above.";
  const text = usualText(card);
  if (!text) return "We take what usually works.";
  const example = card.examples?.indexOf(text) ?? -1;
  if (example === 0) return "We take the first example.";
  if (example > 0) return `We take example ${example + 1}.`;
  return `We would take: ${heldTogether(text)}`;
}
