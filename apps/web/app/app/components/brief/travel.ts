import { cascade, EASE } from "~/lib/motion";

/**
 * Lines that travel: from the answers into the document, from the page being read into its topic. We
 * remember where each one lay (by name), React puts the page as it will be, and every line starts from
 * its old place. The browser's own animations do it, so nothing stutters while React is still busy.
 */
export type Places = Map<string, DOMRect>;

const NAME = "data-line";
const EASING = `cubic-bezier(${EASE.glide.join(", ")})`;

/** Remembers where every named line in `root` lies now. */
export function rememberPlaces(root: HTMLElement | null, places: Places): void {
  if (!root) return;
  for (const el of root.querySelectorAll<HTMLElement>(`[${NAME}]`)) {
    const name = el.getAttribute(NAME);
    if (name) places.set(name, el.getBoundingClientRect());
  }
}

/** Moves one line from where it lay to where it lies now. `lifted`: like a slip of paper over the others. */
export function travel(
  el: HTMLElement,
  from: DOMRect,
  { delay = 0, seconds = 0.7, lifted = false }: { delay?: number; seconds?: number; lifted?: boolean } = {},
): void {
  const to = el.getBoundingClientRect();
  const x = from.left - to.left;
  const y = from.top - to.top;
  if (Math.abs(x) < 1 && Math.abs(y) < 1) return;
  el.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: "none" }], {
    duration: seconds * 1000,
    delay: delay * 1000,
    easing: EASING,
    fill: "backwards",
  });
  if (!lifted) return;
  // while it moves it is a slip of paper of its own: it covers what it passes
  el.dataset.travelling = "";
  window.setTimeout(() => delete el.dataset.travelling, (delay + seconds) * 1000);
}

/** Something that was not there before: it comes up a little, `order` places after the first. */
export function arrive(el: HTMLElement, order: number, wait = 0): void {
  el.animate(
    [
      { opacity: 0, transform: "translateY(8px)" },
      { opacity: 1, transform: "none" },
    ],
    { duration: 360, delay: (wait + cascade(order)) * 1000, easing: EASING, fill: "backwards" },
  );
}

/** With reduced motion nothing travels: the new page fades in where it is. */
export function fadeIn(el: HTMLElement): void {
  el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: "linear" });
}
