import { type RefObject, useLayoutEffect } from "react";

/** A text field as tall as its text, up to `most` pixels; after that it scrolls. */
export function useGrow(field: RefObject<HTMLTextAreaElement | null>, text: string, most: number): void {
  useLayoutEffect(() => {
    const el = field.current;
    if (!el || el.value !== text) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(most, el.scrollHeight)}px`;
  }, [field, text, most]);
}
