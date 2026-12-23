import { type RefObject, useLayoutEffect, useRef } from "react";
import { keyAction } from "./keys";

/**
 * Listens for the keys of the open question (keys.ts), wherever the focus is on the page. Inside the
 * card, `[data-answer]` are the answers in order, `[data-decide]` is "You decide", `[data-own]` the field
 * for the person's own words and `[data-main]` the button that goes on.
 */
export function useAnswerKeys(
  card: RefObject<HTMLElement | null>,
  on: boolean,
  now: { answered: boolean; onNext: () => void },
): void {
  const latest = useRef(now);
  latest.current = now;
  // before the question is seen: a quick hand presses a key at once
  useLayoutEffect(() => {
    if (!on) return;
    const press = (e: KeyboardEvent) => {
      const root = card.current;
      if (!root || e.defaultPrevented) return;
      // a question on its way out is still in the page for a moment
      const all = (what: string) =>
        [...root.querySelectorAll<HTMLElement>(what)].filter((el) => !el.closest("[inert]"));
      const answers = all("[data-answer]");
      const stops = [...answers, ...all("[data-decide]")];
      const own = all("[data-own]")[0];
      const focus = document.activeElement as HTMLElement | null;
      const index = focus ? stops.indexOf(focus) : -1;
      const action = keyAction(e, {
        typing: Boolean(focus && (focus.matches("input, textarea, select") || focus.isContentEditable)),
        covered: Boolean(document.querySelector("[role='dialog'], [role='menu'], [role='listbox']")),
        answer: index >= 0 ? { picked: focus?.getAttribute("aria-pressed") === "true" } : null,
        control: Boolean(focus?.matches("button, a, summary, [role='button']")),
        here: !focus || focus === document.body || root.contains(focus),
        answers: answers.length,
        own: own !== undefined,
        answered: latest.current.answered,
      });
      if (!action) return;
      e.preventDefault();
      switch (action.do) {
        case "pick":
          answers[action.index]?.click();
          answers[action.index]?.focus();
          return;
        case "write":
          return own?.focus();
        case "walk": {
          const to = index < 0 ? (action.by === 1 ? 0 : stops.length - 1) : index + action.by;
          return stops[Math.max(0, Math.min(stops.length - 1, to))]?.focus();
        }
        case "next":
          return latest.current.onNext();
        case "to-skip":
          return root.querySelector<HTMLElement>("[data-main]")?.focus();
      }
    };
    document.addEventListener("keydown", press);
    return () => document.removeEventListener("keydown", press);
  }, [card, on]);
}
