import { Check, CornerLeftUp } from "lucide-react";
import { useId, useRef } from "react";
import { cn } from "~/lib/cn";
import { useGrow } from "~/lib/grow";
import { useTyped } from "~/lib/typed";
import { ownWords, withExample, withField } from "~/session/answers";
import type { AnswerProps } from "./Question";

/** An open question: a field that grows, and answers of others to start from. */
export function OpenAnswer({ card, answer, onAnswer, onEnter, labelledBy }: AnswerProps) {
  const field = useRef<HTMLTextAreaElement>(null);
  const text = ownWords(answer);
  const [typed] = useTyped(field, text, (now) => onAnswer({ kind: "text", text: now }));
  useGrow(field, text, 200);
  return (
    <>
      <textarea
        ref={field}
        data-start=""
        rows={1}
        aria-labelledby={labelledBy}
        placeholder="Your answer"
        {...typed}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || !onEnter) return;
          e.preventDefault();
          onEnter();
        }}
        className="field-box t-body scrollbar-soft block min-h-[66px] w-full resize-none group-data-[density=dense]/q:min-h-[44px] rounded-[16px] px-3.5 py-2.5 outline-none placeholder:text-ink-faint"
      />
      {card.examples && card.examples.length > 0 && (
        <div className="mt-[calc(var(--part,12px)-2px)]">
          <p className="t-small px-[13px] text-ink-faint group-data-[density=dense]/q:sr-only">For example</p>
          <ul>
            {card.examples.map((example) => (
              <li key={example}>
                <ExampleRow
                  text={example}
                  on={text.trim() === example}
                  onPick={() => onAnswer(withExample(card, answer, example))}
                />
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

function ExampleRow({ text, on, onPick }: { text: string; on: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      data-answer=""
      aria-pressed={on}
      onClick={onPick}
      className={cn(
        "group/row t-small flex w-full items-start gap-3 rounded-[13px] px-[13px] py-1.5 text-left text-ink-soft",
        "transition-[background-color,color] duration-150 hover:bg-hover hover:text-ink aria-pressed:bg-tone-tint aria-pressed:text-ink",
      )}
    >
      <span className="grid h-[18px] w-6 shrink-0 place-items-center text-ink-faint group-aria-pressed/row:text-tone-ink">
        {on ? (
          <Check aria-hidden="true" className="h-4 w-4" strokeWidth={2.6} />
        ) : (
          <CornerLeftUp aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2.2} />
        )}
      </span>
      <span className="min-w-0 flex-1 text-pretty group-data-[density=dense]/q:line-clamp-2">{text}</span>
    </button>
  );
}

/** A few short fields at once. Enter goes to the next one, and on from the last. */
export function FormAnswer({ card, answer, onAnswer, onEnter }: AnswerProps) {
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  const fields = card.fields ?? [];
  const values = answer?.kind === "fields" ? answer.values : {};
  const next = (at: number) => {
    const inputs = list.current?.querySelectorAll("input");
    if (inputs?.[at + 1]) inputs[at + 1]?.focus();
    else onEnter?.();
  };
  return (
    <div ref={list} className="overflow-clip rounded-[16px] border border-line bg-row">
      {fields.map((f, i) => (
        <div
          key={f.id}
          className="flex items-center gap-3 px-3.5 not-first:border-t not-first:border-line focus-within:rounded-[13px] focus-within:shadow-[inset_0_0_0_2px_var(--field-line)]"
        >
          <label htmlFor={`${id}-${f.id}`} className="t-small w-[34%] shrink-0 py-3 text-ink-soft">
            {f.label}
          </label>
          <ShortField
            id={`${id}-${f.id}`}
            first={i === 0}
            text={values[f.id] ?? ""}
            hint={f.placeholder}
            onText={(text) => onAnswer(withField(answer, f.id, text))}
            onEnter={() => next(i)}
          />
        </div>
      ))}
    </div>
  );
}

function ShortField({
  id,
  first,
  text,
  hint,
  onText,
  onEnter,
}: {
  id: string;
  first: boolean;
  text: string;
  hint?: string;
  onText: (text: string) => void;
  onEnter: () => void;
}) {
  const field = useRef<HTMLInputElement>(null);
  const [typed] = useTyped(field, text, onText);
  return (
    <input
      ref={field}
      id={id}
      data-start={first ? "" : undefined}
      {...typed}
      placeholder={hint && `e.g. ${hint}`}
      onKeyDown={(e) => {
        if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
        e.preventDefault();
        onEnter();
      }}
      className="t-body h-11 min-w-0 flex-1 bg-transparent text-ellipsis outline-none placeholder:text-ink-faint"
    />
  );
}
