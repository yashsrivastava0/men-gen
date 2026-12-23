import { type ChangeEvent, type RefObject, useLayoutEffect, useRef, useState } from "react";

type Field = HTMLInputElement | HTMLTextAreaElement;

/**
 * A text field whose words are kept somewhere else (a store, a draft). While a page opens or one view
 * turns into another, React draws late, and a field with `value` would put its old text back under the
 * typing hand. This one keeps what is typed, and takes over only what was not typed in it: an example
 * that was tapped.
 *
 * Returns the props of the field, and a way to put a text in it at once (the empty one after sending).
 * Call it before `useGrow`, which measures the text.
 */
export function useTyped<F extends Field>(
  field: RefObject<F | null>,
  text: string,
  onText: (text: string) => void,
) {
  const [first] = useState(text);
  const pending = useRef<string[]>([]);
  useLayoutEffect(() => {
    const rest = afterDrawn(pending.current, text);
    pending.current = rest ?? [];
    const el = field.current;
    if (rest === null && el && el.value !== text) el.value = text;
  }, [field, text]);
  const take = (now: string) => {
    pending.current.push(now);
    onText(now);
  };
  const put = (now: string) => {
    if (field.current) field.current.value = now;
    take(now);
  };
  return [{ defaultValue: first, onChange: (e: ChangeEvent<F>) => take(e.target.value) }, put] as const;
}

/** What was typed after `text` and has not been drawn yet; null when `text` was not typed here. */
export function afterDrawn(typed: readonly string[], text: string): string[] | null {
  const at = typed.lastIndexOf(text);
  return at < 0 ? null : typed.slice(at + 1);
}
