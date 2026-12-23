import { type RefObject, useLayoutEffect } from "react";

/**
 * A text field as tall as its text, up to `most` pixels; after that it scrolls. Until the text needs more
 * than the field has by itself, its height is left to the stylesheet.
 */
export function useGrow(field: RefObject<HTMLTextAreaElement | null>, text: string, most: number): void {
  useLayoutEffect(() => {
    const el = field.current;
    if (!el || el.value !== text) return;
    el.style.height = "auto";
    if (el.scrollHeight <= el.clientHeight) return;
    const border = el.offsetHeight - el.clientHeight;
    el.style.height = `${Math.min(most, el.scrollHeight + border)}px`;
  }, [field, text, most]);
}
