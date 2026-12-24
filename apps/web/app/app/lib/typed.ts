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
  /** The last text React drew. The field was made with the first one, so that is no news for it. */
  const drawn = useRef(text);
  const pending = useRef<string[]>([]);
  /** The field as the typing knows it: `field` is only filled when the page has been laid out. */
  const typedIn = useRef<F>(null);
  useLayoutEffect(() => {
    // This can run long after the field is on the page: in a page move React waits for the fonts first
    // (up to half a second), and someone may be typing by then.
    if (text === drawn.current) return;
    drawn.current = text;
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
    const el = field.current ?? typedIn.current;
    if (el) el.value = now;
    take(now);
  };
  const onChange = (e: ChangeEvent<F>) => {
    typedIn.current = e.currentTarget;
    take(e.currentTarget.value);
  };
  return [{ defaultValue: first, onChange }, put] as const;
}

/** What was typed after `text` and has not been drawn yet; null when `text` was not typed here. */
export function afterDrawn(typed: readonly string[], text: string): string[] | null {
  const at = typed.lastIndexOf(text);
  return at < 0 ? null : typed.slice(at + 1);
}
