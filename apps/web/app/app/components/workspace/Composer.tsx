import { ArrowUp } from "lucide-react";
import { type FormEvent, type KeyboardEvent, type RefObject, useEffect, useId, useState } from "react";
import { cn } from "~/lib/cn";

/**
 * The chat box under the conversation. In the demo, what is typed becomes a note for the
 * Brief or the plan; Mobigen answers politely. Enter sends, Shift+Enter is a new line.
 */
export function Composer({
  placeholder,
  onSend,
  disabled,
  inputRef,
  className,
}: {
  placeholder: string;
  onSend: (text: string) => void;
  disabled?: boolean;
  inputRef?: RefObject<HTMLTextAreaElement | null>;
  className?: string;
}) {
  const [value, setValue] = useState("");
  const id = useId();
  const empty = value.trim().length === 0;

  // grow with the text, up to four lines
  // biome-ignore lint/correctness/useExhaustiveDependencies: the height follows the text
  useEffect(() => {
    const el = inputRef?.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [value, inputRef]);

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (empty || disabled) return;
    onSend(value.trim());
    setValue("");
  };
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
  };

  return (
    <form
      onSubmit={submit}
      className={cn(
        // V3's "Ask for a change…" box: a white edge, a white outline while typing
        "field-box flex items-end gap-2 rounded-[29px] p-1.5 pl-5 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-white",
        className,
      )}
    >
      <label htmlFor={id} className="sr-only">
        Message Mobigen
      </label>
      <textarea
        ref={inputRef}
        id={id}
        rows={1}
        value={value}
        disabled={disabled}
        maxLength={600}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        className="block max-h-[120px] min-h-[24px] flex-1 resize-none self-center bg-transparent py-2 text-[16px] leading-[1.45] tracking-[-0.02em] text-white outline-none placeholder:text-[#f4f8ff]/80 disabled:cursor-not-allowed"
      />
      <button
        type="submit"
        disabled={empty || disabled}
        aria-label="Send message"
        className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-[#12364d] transition-[opacity,transform] hover:scale-105 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100"
      >
        <ArrowUp className="h-[18px] w-[18px]" strokeWidth={2.4} />
      </button>
    </form>
  );
}
