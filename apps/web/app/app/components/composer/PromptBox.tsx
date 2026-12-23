import { ArrowUp, Paperclip } from "lucide-react";
import { motion } from "motion/react";
import {
  type FocusEvent,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
} from "react";
import { cn } from "~/lib/cn";

/** Spring used when the box changes place or size (brief section 4: stiffness 220 to 280). */
export const BOX_SPRING = { type: "spring", stiffness: 230, damping: 29, mass: 1 } as const;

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
  /** Accessible name of the text field (visually hidden). */
  label?: string;
  /** Id of an element that describes the box (read after the label). */
  describedBy?: string;
  /** Called when the person presses the action with an empty box. Without it the action is disabled. */
  onEmptySubmit?: () => void;
  onFocus?: (e: FocusEvent<HTMLTextAreaElement>) => void;
  onBlur?: (e: FocusEvent<HTMLTextAreaElement>) => void;
  /** Escape inside the box. */
  onEscape?: () => void;
  /** Gives the caller the text field (to focus it from elsewhere on the page). */
  textareaRef?: Ref<HTMLTextAreaElement | null>;
  /** Shown between the text and the action row (for example, example chips). */
  children?: ReactNode;
  /** Animate moves and size changes with Motion layout animations (use inside a LayoutGroup). */
  animateLayout?: boolean;
}

/**
 * The wide, low glass box where a person describes their app. Enter sends; Shift+Enter is a new
 * line. Text is always plain text (a textarea), never HTML.
 */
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
  label = "Describe your app",
  describedBy,
  onEmptySubmit,
  onFocus,
  onBlur,
  onEscape,
  textareaRef,
  children,
  animateLayout = false,
}: PromptBoxProps) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useImperativeHandle(textareaRef, () => ref.current as HTMLTextAreaElement, []);
  const id = useId();
  const empty = value.trim().length === 0;
  const actionDisabled = disabled || (empty && !onEmptySubmit);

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
    if (disabled) return;
    if (empty) onEmptySubmit?.();
    else onSubmit(value.trim());
  };
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
    else if (e.key === "Escape" && onEscape) {
      e.preventDefault();
      onEscape();
    }
  };

  const layout = animateLayout ? true : undefined;
  const childLayout = animateLayout ? ("position" as const) : undefined;

  return (
    <motion.form
      layout={layout}
      transition={{ layout: BOX_SPRING }}
      onSubmit={submit}
      style={{ borderRadius: 26 }}
      className={cn("glass p-2.5 pl-5 transition-[box-shadow] duration-300", className)}
    >
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <motion.textarea
        layout={childLayout}
        transition={{ layout: BOX_SPRING }}
        ref={ref}
        id={id}
        name="idea"
        value={value}
        disabled={disabled}
        rows={1}
        aria-describedby={describedBy}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        onFocus={onFocus}
        onBlur={onBlur}
        placeholder={placeholder}
        className={cn(
          "block w-full resize-none bg-transparent pt-2.5 pr-2 text-[17px] leading-[1.45] font-[480] tracking-[-0.01em] text-[var(--glass-text)] outline-none placeholder:text-[var(--glass-text)]/50",
          tall ? "min-h-[64px] sm:min-h-[112px]" : "min-h-[28px]",
        )}
      />
      {children}
      <motion.div
        layout={childLayout}
        transition={{ layout: BOX_SPRING }}
        className="mt-2 flex items-center gap-2"
      >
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
          disabled={actionDisabled}
          className="btn-coral ml-auto inline-flex h-11 shrink-0 items-center gap-2 rounded-full pr-2 pl-5 text-[15px] font-[640] tracking-[-0.01em]"
        >
          {action}
          <span className="grid h-7 w-7 place-items-center rounded-full bg-white/25">
            <ArrowUp className="h-4 w-4" strokeWidth={2.4} />
          </span>
        </button>
      </motion.div>
    </motion.form>
  );
}
