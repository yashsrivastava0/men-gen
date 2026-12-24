import { animate } from "motion/react";
import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { useStill } from "~/lib/media";
import { chooseDensity, type Density } from "./fit";
import { lift, useAsking } from "./store";

/** A question finding its place: quick, and over before the eye gets there. */
const GLIDE = { type: "spring", visualDuration: 0.26, bounce: 0.05 } as const;

/** A phone held sideways, or a page at 200 %: only the question, its answers and the button (`data-low`). */
const LOW = 340;

/** How much of the end of a list fades out (`fade-bottom` in app.css), and a little air. */
const FADE = 36;

const NO_NEEDS = { least: 0, nice: 0, must: 0 };

/** Everything above the buttons starts `from` pixels away and glides to its place. */
export function glide(from: number): void {
  lift.jump(lift.get() + from);
  animate(lift, 0, GLIDE);
}

/**
 * Gives a card its place in the left column before the browser paints: how close its answers stand, and
 * how tall it may get before they scroll (fit.ts). Inside the card, `[data-scroll]` is the part that may
 * scroll. When `turn` changes, another question stands there: it glides in from where the last one was.
 *
 * On a phone the card stands above the on-screen keyboard while someone types in it, so the field and the
 * button are both in sight.
 */
export function useColumn(card: RefObject<HTMLElement | null>, turn: string, arrives: boolean): void {
  const still = useStill();
  const last = useRef<{ turn: string; room: number; top: number } | null>(null);
  const comes = useRef(arrives);

  const place = useCallback(
    (typed = false) => {
      const el = card.current;
      const column = el?.parentElement;
      const list = el?.querySelector<HTMLElement>("[data-scroll]");
      const inner = list?.firstElementChild as HTMLElement | null | undefined;
      if (!el || !column || !list || !inner) return;

      const typing = overKeyboard(el);
      el.toggleAttribute("data-over", typing !== null);
      el.style.bottom = typing ? `${typing.hidden}px` : "";
      const { room, alone } = typing ? { room: typing.room, alone: true } : roomIn(column, el);
      const low = alone && room < LOW;
      el.toggleAttribute("data-low", low);
      const before = last.current;
      const same = before?.turn === turn && Math.abs(before.room - room) < 1;
      const { density, most } = chooseDensity(
        room,
        alone ? NO_NEEDS : useAsking.getState().needs,
        (d) => {
          if (el.dataset.density !== d) el.dataset.density = d;
          return el.offsetHeight - list.clientHeight + inner.offsetHeight;
        },
        // while someone writes, the answers may move closer together, never apart again
        same ? (el.dataset.density as Density) : "roomy",
        // a finger scrolls easily, and has no pointer to read a shortened explanation with
        alone && !low ? "tight" : "dense",
      );
      el.dataset.density = density;
      el.style.maxHeight = `${Math.floor(most)}px`;

      keepWriting(list);
      hintAtMore(list);
      const top = el.getBoundingClientRect().top;
      last.current = { turn, room, top };
      if (still) return lift.jump(0);
      if (!before) {
        if (comes.current) glide(el.offsetHeight);
      } else if (Math.abs(before.top - top) >= 1 && !(typed && same && isWriting())) glide(before.top - top);
    },
    [card, turn, still],
  );

  // every render may have changed how tall it is: another question, a longer text, a problem to tell
  useLayoutEffect(() => place(true));

  useEffect(() => {
    const el = card.current;
    const column = el?.parentElement;
    if (!el || !column) return;
    const again = () => place();
    const around = new ResizeObserver(again);
    const watch = () => {
      for (const child of column.children) if (child !== el && !takesTheRest(child)) around.observe(child);
    };
    // the line about our work and the text box come, go and grow
    const neighbours = new MutationObserver(() => {
      watch();
      again();
    });
    neighbours.observe(column, { childList: true });
    watch();
    const scrolled = (e: Event) => hintAtMore(e.target as HTMLElement);
    el.addEventListener("scroll", scrolled, { capture: true, passive: true });
    const seen = window.visualViewport;
    window.addEventListener("resize", again);
    seen?.addEventListener("resize", again);
    seen?.addEventListener("scroll", again);
    const unsubscribe = useAsking.subscribe((s, was) => {
      if (s.needs !== was.needs) again();
    });
    return () => {
      around.disconnect();
      neighbours.disconnect();
      el.removeEventListener("scroll", scrolled, { capture: true });
      window.removeEventListener("resize", again);
      seen?.removeEventListener("resize", again);
      seen?.removeEventListener("scroll", again);
      unsubscribe();
    };
  }, [card, place]);
}

/** What someone writes stays clear of the fade at the bottom, also when it grows. */
function keepWriting(list: HTMLElement) {
  const field = document.activeElement;
  if (!isWriting() || !field || !list.contains(field)) return;
  const [own, seen] = [field.getBoundingClientRect(), list.getBoundingClientRect()];
  const under = own.bottom - seen.bottom + FADE;
  if (under > 0) list.scrollTop += Math.min(under, own.top - seen.top);
}

/** While there is more below, the last answer in sight fades out instead of being cut. */
export const hintAtMore = (list: HTMLElement) =>
  list.toggleAttribute("data-more", list.scrollHeight - list.clientHeight - list.scrollTop > 2);

const takesTheRest = (el: Element) => getComputedStyle(el).flexGrow !== "0";

/** What the column has for the card and the conversation above it; `alone` when there is none (a phone). */
function roomIn(column: HTMLElement, card: HTMLElement): { room: number; alone: boolean } {
  // on a phone the column is as tall as its content, up to a limit
  const limit = Number.parseFloat(getComputedStyle(column).maxHeight);
  let room = Number.isNaN(limit) ? column.clientHeight : limit;
  for (const child of column.children) {
    if (child !== card && !takesTheRest(child)) room -= (child as HTMLElement).offsetHeight;
  }
  return { room, alone: !Number.isNaN(limit) };
}

/** Under a hand that writes the card grows at once; everything else that changes its height glides. */
const isWriting = () => document.activeElement?.matches("textarea, input") ?? false;

/** Someone types in the card and a keyboard covers part of the window: how much of it, and what is left. */
function overKeyboard(card: HTMLElement): { hidden: number; room: number } | null {
  const seen = window.visualViewport;
  if (!seen || seen.scale > 1.01) return null;
  const hidden = Math.round(window.innerHeight - seen.height - seen.offsetTop);
  const field = document.activeElement;
  const writing = field instanceof HTMLTextAreaElement || field instanceof HTMLInputElement;
  return hidden > 120 && writing && card.contains(field) ? { hidden, room: seen.height - 8 } : null;
}
