import { ArrowUp, Paperclip } from "lucide-react";
import { type FormEvent, type KeyboardEvent, useEffect, useId, useRef } from "react";
import { cn } from "~/lib/cn";

export interface PromptBoxProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (value: string) => void;
  placeholder?: string;
  /** Label of the coral action. */
  action?: string;
  className?: string;
  /** Grows to more lines (the composing layout). */
  tall?: boolean;
  autoFocus?: boolean;
  disabled?: boolean;
}

/** The wide, low glass box where a person describes their app. Enter sends; Shift+Enter is a new line. */
export function PromptBox({
  value,
  onChange,
  onSubmit,
  placeholder = "Describe the app you want…",
  action = "Build my app",
  className,
  tall = false,
  autoFocus = false,
  disabled = false,
}: PromptBoxProps) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  const empty = value.trim().length === 0;

  useEffect(() => {
    if (autoFocus) ref.current?.focus({ preventScroll: true });
  }, [autoFocus]);

  // grow with the text, up to a limit
  // biome-ignore lint/correctness/useExhaustiveDependencies: value changes the text height, so it must re-run
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, tall ? 220 : 120)}px`;
  }, [value, tall]);

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (!empty && !disabled) onSubmit(value.trim());
  };
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
  };

  return (
    <form
      onSubmit={submit}
      className={cn("glass rounded-[26px] p-2.5 pl-5 transition-[box-shadow] duration-300", className)}
    >
      <label htmlFor={id} className="sr-only">
        Describe your app
      </label>
      <textarea
        ref={ref}
        id={id}
        value={value}
        disabled={disabled}
        rows={1}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        className={cn(
          "block w-full resize-none bg-transparent pt-2.5 pr-2 text-[17px] leading-[1.45] font-[480] tracking-[-0.01em] text-[var(--glass-text)] outline-none placeholder:text-[var(--glass-text)]/45",
          tall ? "min-h-[120px]" : "min-h-[28px]",
        )}
      />
      <div className="mt-2 flex items-center gap-2">
        <button
          type="button"
          disabled
          title="Attach a document (coming soon)"
          className="grid h-9 w-9 place-items-center rounded-full text-[var(--glass-text)]/55 transition-colors enabled:hover:bg-white/35 disabled:cursor-not-allowed"
        >
          <Paperclip className="h-[18px] w-[18px]" strokeWidth={1.9} />
          <span className="sr-only">Attach a document (coming soon)</span>
        </button>
        <button
          type="submit"
          disabled={empty || disabled}
          className="btn-coral ml-auto inline-flex h-11 items-center gap-2 rounded-full pr-2 pl-5 text-[15px] font-[640] tracking-[-0.01em]"
        >
          {action}
          <span className="grid h-7 w-7 place-items-center rounded-full bg-white/25">
            <ArrowUp className="h-4 w-4" strokeWidth={2.4} />
          </span>
        </button>
      </div>
    </form>
  );
}
