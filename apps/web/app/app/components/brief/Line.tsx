import { CircleDashed, MessageCircle, Pencil, Undo2 } from "lucide-react";
import { type MouseEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { Button, IconButton } from "~/components/ui/Button";
import { Fold, SOURCE_ICON, Tag } from "~/components/ui/bits";
import { Tip } from "~/components/ui/Tip";
import { cn } from "~/lib/cn";
import type { SendResult, Source } from "~/session/types";
import { SOURCE_LABEL } from "~/session/wording";
import { linesOf } from "./brief";
import { InPlace } from "./InPlace";
import { keepInView } from "./inView";
import type { Origin } from "./origins";

export interface LineProps {
  /** Its name for travelling (brief.ts, `lineKey`). */
  name: string;
  id?: string;
  label: ReactNode;
  /** What a screen reader calls the line. */
  called: string;
  value: string | readonly string[];
  source: Source;
  /** Nobody has said it yet: it has no words and no source. */
  missing?: boolean;
  origin: Origin;
  note?: string;
  tag?: string;
  /** Different from the version before; what it said then, and the way back. */
  changed?: { was?: string; undo?: () => void; undone?: boolean };
  /** What else can be done with it, once it is opened. */
  more?: ReactNode;
  /** Without it the line cannot be changed. */
  onSave?: (value: string) => Promise<SendResult>;
  onAsk?: (words: string) => void;
}

/**
 * One line of the document: what it is, what it says, where it came from. The mark at its end opens the
 * line: the person's exact words, and what can be done with it. Changing it happens in place.
 */
export function Line({
  name,
  id,
  label,
  called,
  value,
  source,
  missing,
  origin,
  note,
  tag,
  changed,
  more,
  onSave,
  onAsk,
}: LineProps) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  // what was just saved, until the next version of the Brief says it
  const [saved, setSaved] = useState<string | null>(null);
  const line = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLButtonElement>(null);
  const details = useId();
  const now = linesOf(value).join("\n");
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new value is the news we wait for
  useEffect(() => setSaved(null), [now]);
  useEffect(() => (open || editing ? keepInView(line.current) : undefined), [open, editing]);

  const leave = () => {
    setEditing(false);
    mark.current?.focus({ preventScroll: true });
  };
  const byFinger = (e: MouseEvent) => {
    const fine = window.matchMedia("(hover: hover)").matches;
    if (!fine && !(e.target as Element).closest("button, textarea")) setOpen((v) => !v);
  };
  const lines = linesOf(saved ?? value);
  const Icon = missing ? CircleDashed : SOURCE_ICON[source];
  const from = missing ? "Not said yet" : SOURCE_LABEL[source];
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/noStaticElementInteractions: a large target for a finger; the mark at the end of the line is the button
    <div
      ref={line}
      id={id}
      data-line={name}
      data-open={open || editing || undefined}
      onClick={byFinger}
      className="brief-line"
    >
      <dt className="brief-label t-body text-ink-soft">{label}</dt>
      <dd className="brief-margin">
        {onSave && !editing && (
          <IconButton
            label={`Change: ${called}`}
            tip={false}
            size={28}
            // the keyboard opens the line first and finds the same button there
            tabIndex={-1}
            onClick={() => setEditing(true)}
            className="brief-pencil"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          </IconButton>
        )}
        <Tip text={from}>
          <IconButton
            ref={mark}
            label={`${from}: ${called}`}
            tip={false}
            size={28}
            aria-expanded={open}
            aria-controls={details}
            onClick={() => setOpen((v) => !v)}
            className="text-ink-faint aria-expanded:bg-tone-tint aria-expanded:text-tone-ink"
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
          </IconButton>
        </Tip>
      </dd>
      <dd className="brief-value min-w-0">
        {editing && onSave ? (
          <InPlace
            label={called}
            value={now}
            list={linesOf(value).length > 1}
            onLeave={leave}
            onSave={async (text) => {
              const result = await onSave(text);
              if (result.ok) {
                setSaved(text);
                leave();
              }
              return result;
            }}
          />
        ) : (
          <div className="flex items-baseline justify-between gap-4">
            {lines.length > 0 && (
              <Words lines={lines} className={cn("transition-colors", saved !== null && "text-ink-soft")} />
            )}
            {tag && <Tag>{tag}</Tag>}
          </div>
        )}
        {(note || missing) && !editing && (
          <p className="t-small mt-0.5 text-pretty text-ink-soft">{note || "Not said yet."}</p>
        )}
        {missing && onSave && !editing && !open && (
          <Button size="sm" className="mt-2 mb-1 max-md:h-11" onClick={() => setEditing(true)}>
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Fill it in
          </Button>
        )}
        {changed && !editing && <ChangedNote {...changed} />}
        <Fold open={open}>
          <div id={details} className="pt-2 pb-1">
            <p className="t-small text-pretty text-ink-faint">{origin.text}</p>
            {origin.words && (
              <blockquote className="t-body mt-1.5 w-fit max-w-full rounded-[16px] rounded-bl-[5px] bg-tone-wash px-3.5 py-2 break-words whitespace-pre-line">
                {origin.words}
              </blockquote>
            )}
            {!editing && (more || onSave || onAsk) && (
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                {more}
                {onSave && (
                  <Button size="sm" onClick={() => setEditing(true)} className="max-md:h-11">
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Change
                  </Button>
                )}
                {onAsk && (
                  <Button
                    size="sm"
                    look="quiet"
                    onClick={() => onAsk(lines.join(", "))}
                    className="max-md:h-11"
                  >
                    <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" /> Ask about this
                  </Button>
                )}
              </div>
            )}
          </div>
        </Fold>
      </dd>
    </div>
  );
}

const ChangedNote = ({ was, undo, undone }: NonNullable<LineProps["changed"]>) => (
  <div className="t-small mt-1">
    <p className="flex items-center gap-1.5 text-tone-ink">
      <span className="font-[620]">{undone ? "Put back" : "Changed"}</span>
      {undo && (
        <button
          type="button"
          onClick={undo}
          className="-my-1 inline-flex min-h-7 items-center gap-1 rounded-full px-2 font-[620] hover:bg-tone-tint max-md:min-h-11"
        >
          <Undo2 className="h-3.5 w-3.5" aria-hidden="true" /> Undo
        </button>
      )}
    </p>
    {was && <p className="text-pretty text-ink-faint">Before: {was}</p>}
  </div>
);

/** A longer list than this shows its beginning, and the rest when asked. */
const LONG = 10;
const BEGINNING = 7;

/** One sentence, or a list as a list. */
export function Words({ lines, className }: { lines: readonly string[]; className?: string }) {
  const [all, setAll] = useState(lines.length <= LONG);
  if (lines.length < 2)
    return (
      <p className={cn("t-body min-w-0 flex-1 font-[500] text-pretty break-words", className)}>{lines[0]}</p>
    );
  const shown = all ? lines : lines.slice(0, BEGINNING);
  return (
    <div className="min-w-0 flex-1">
      <ul className={cn("t-body space-y-0.5 font-[500]", className)}>
        {shown.map((l, i) => (
          <li
            key={`${i} ${l}`}
            className="relative pl-3.5 break-words before:absolute before:top-[0.62em] before:left-0.5 before:h-[5px] before:w-[5px] before:rounded-full before:bg-tone-rim"
          >
            {l}
          </li>
        ))}
      </ul>
      {!all && (
        <button
          type="button"
          onClick={() => setAll(true)}
          className="t-small mt-1 min-h-7 rounded-full font-[620] text-tone-ink hover:underline max-md:min-h-11"
        >
          Show {lines.length - BEGINNING} more
        </button>
      )}
    </div>
  );
}
