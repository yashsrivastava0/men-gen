import { type KeyboardEvent, useId, useLayoutEffect, useRef, useState } from "react";
import { Button } from "~/components/ui/Button";
import { cn } from "~/lib/cn";
import type { SendResult } from "~/session/types";

/**
 * Changing words where they stand. The text box has the size and the place of the words it replaces, so
 * nothing moves when it opens. Enter saves, Escape leaves; a list has one item on each line, and on a
 * touch keyboard, which has no Shift and Enter, Enter begins the next one.
 */
export function InPlace({
  label,
  value,
  list,
  inCard,
  onSave,
  onLeave,
}: {
  /** What is being changed, for screen readers. */
  label: string;
  value: string;
  list?: boolean;
  /** Under other words instead of in the place of some: the box keeps inside its column. */
  inCard?: boolean;
  onSave: (value: string) => Promise<SendResult>;
  onLeave: () => void;
}) {
  const whole = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const hint = useId();
  const [keys] = useState(() => window.matchMedia("(hover: hover)").matches);
  const [text, setText] = useState(value);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const clean = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .join("\n");

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    el.setSelectionRange(el.value.length, el.value.length);
  }, []);
  // as tall as the words in it
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || el.value !== text) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [text]);
  // the way out is as visible as the words
  useLayoutEffect(() => {
    // in braces: newer browsers return a promise here, which React would take for a clean-up
    whole.current?.scrollIntoView({ block: "nearest" });
  }, []);

  const save = async () => {
    if (!clean) return setProblem("This line needs some words.");
    if (clean === value) return onLeave();
    setBusy(true);
    const result = await onSave(clean);
    setBusy(false);
    if (!result.ok) setProblem(result.text);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onLeave();
    } else if (e.key === "Enter" && !e.shiftKey && (keys || !list)) {
      e.preventDefault();
      void save();
    }
  };

  return (
    <div ref={whole} className="scroll-my-5">
      <div className={cn("field-box rounded-[12px] px-2.5 py-1.5", !inCard && "-mx-[11.5px] -my-[7.5px]")}>
        <textarea
          ref={box}
          rows={1}
          value={text}
          aria-label={label}
          aria-describedby={hint}
          onChange={(e) => {
            setText(e.target.value);
            setProblem(null);
          }}
          onKeyDown={onKeyDown}
          className="t-body block w-full resize-none overflow-hidden bg-transparent outline-none"
        />
      </div>
      <div className={cn("flex flex-wrap items-center gap-x-1 gap-y-2", inCard ? "mt-2.5" : "mt-4")}>
        <Button
          size="sm"
          look="tone"
          busy={busy}
          disabled={!clean}
          onClick={() => void save()}
          className="max-md:h-11"
        >
          Save
        </Button>
        <Button size="sm" look="quiet" onClick={onLeave} className="max-md:h-11">
          Leave it
        </Button>
        <p id={hint} className="t-small ml-2 text-ink-faint">
          {list && (keys ? "One on each line: Shift and Enter. " : "One on each line.")}
          {keys && "Enter saves, Escape leaves."}
        </p>
      </div>
      {problem && (
        <p role="alert" className="t-small mt-1.5 text-bad-ink">
          {problem}
        </p>
      )}
    </div>
  );
}
