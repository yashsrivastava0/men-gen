import { type RefObject, useCallback, useLayoutEffect, useRef } from "react";
import { useStudio } from "~/session/session";
import type { Step } from "~/session/types";
import { useAsking } from "./store";
import { newestTurn } from "./talk";

/** This close to the end counts as being there. */
const NEAR = 80;
/** The space over a stamp or a hand-over that starts at the top: the line above it is just out of sight. */
const OVER = 13;
/**
 * In a window lower than this a step starts at its newest turn: the steps before it are one scroll up, and
 * the first thing to decide has its buttons in sight. (The column itself is not known yet: what stands under
 * it is still being loaded.)
 */
const LOW = 700;
/** So long the text stays where it is when something under it goes away: a new step often comes right then. */
const MOMENT = 260;

/**
 * What the conversation holds on to while things come and go in it. `end`: the newest words stay in view.
 * `turn`: the newest stamp or hand-over stays at the top, with what goes on now under it. `null`: the
 * person has scrolled away to read, and nothing moves.
 */
type Holds = "end" | "turn" | null;

/** Where something lies in what scrolls, also while it is still moving in. */
function topIn(scroller: HTMLElement, el: HTMLElement): number {
  let top = 0;
  let node: HTMLElement | null = el;
  while (node && node !== scroller && scroller.contains(node)) {
    top += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return node === scroller ? top : top - scroller.offsetTop;
}

/** On a phone the conversation is in a sheet, which scrolls by itself. */
export function useFollowInSheet(box: RefObject<HTMLElement | null>, on: boolean, step: Step): void {
  const sheet = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    let el = on ? (box.current?.parentElement ?? null) : null;
    while (el && !/auto|scroll/.test(getComputedStyle(el).overflowY)) el = el.parentElement;
    sheet.current = el;
  }, [box, on]);
  useFollow(sheet, step, false);
}

/**
 * A new step starts at its top, or, in a low window, at its newest stamp. A new stamp or hand-over goes to
 * the top. Someone who writes to us goes to the end: that is where the reply comes. Scrolling up lets go of
 * all of it. `column`: things stand under it that come and go, and when one goes the text stays in its place.
 */
export function useFollow(scroller: RefObject<HTMLElement | null>, step: Step, column = true): void {
  const said = useStudio((s) => s.chat.length);
  const written = useStudio((s) => s.chat.findLast((e) => e.kind === "text" && e.from === "you")?.id);
  const turn = useStudio((s) => newestTurn(s.chat.filter((e) => e.step === step)));
  const editing = useAsking((s) => s.editing !== null);
  const holds = useRef<Holds>(step === "questions" ? "end" : null);
  const was = useRef<{ step: Step | null; written?: string; turn: string | null }>({
    step: null,
    written,
    turn,
  });
  /** Where we put it ourselves: a scroll to there is not the person's. */
  const placed = useRef(-1);
  /** Where the text was last. */
  const seen = useRef(0);
  /** Keeps the text in its place when something under it has just gone, and gives that place up again (below). */
  const place = useRef<{ hold: () => boolean; letGo: () => void }>({ hold: () => false, letGo: () => {} });
  /** There was not enough under the turn yet to bring it to the top. */
  const short = useRef(false);

  const keep = useCallback(() => {
    const el = scroller.current;
    short.current = false;
    if (!el || place.current.hold() || !holds.current) return;
    const start = el.querySelector<HTMLElement>(`[data-said="${was.current.turn}"]`);
    // it is not shown any more (the plan is there, and waiting for it is over): nothing to hold on to
    if (holds.current === "turn" && !start) {
      holds.current = null;
      return;
    }
    const to = holds.current === "turn" && start ? topIn(el, start) - OVER : el.scrollHeight;
    el.scrollTop = to;
    seen.current = placed.current = el.scrollTop;
    short.current = holds.current === "turn" && to - el.scrollTop > 1;
  }, [scroller]);

  // an answer that is being changed stays in view; after that the newest words are at the end again
  useLayoutEffect(() => {
    if (!editing) return;
    holds.current = null;
    return () => {
      holds.current = "end";
    };
  }, [editing]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: everything newly said may need its place
  useLayoutEffect(() => {
    const before = was.current;
    was.current = { step, written, turn };
    // a new step, a new stamp and someone who writes go to a place of their own
    if (before.step !== step || turn !== before.turn || written !== before.written) {
      place.current.letGo();
      seen.current = scroller.current?.scrollTop ?? 0;
    }
    if (before.step !== step && !(before.step === null && step === "questions")) {
      const low = turn !== null && window.innerHeight < LOW;
      holds.current = low ? "turn" : null;
      if (low) keep();
      else if (scroller.current) scroller.current.scrollTop = seen.current = 0;
      return;
    }
    if (turn !== before.turn) holds.current = "turn";
    else if (written !== before.written) holds.current = "end";
    keep();
  }, [said, written, turn, step, scroller, keep]);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const inner = column ? (el.firstElementChild as HTMLElement | null) : null;
    let timer = 0;
    let gliding = false;
    seen.current = el.scrollTop;
    const end = () => {
      clearTimeout(timer);
      timer = 0;
      gliding = false;
      if (inner) inner.style.minHeight = "";
    };
    // nothing new came: down to where the text ends now
    const settle = () => {
      const natural = (inner?.firstElementChild as HTMLElement | null)?.offsetHeight ?? 0;
      const to = Math.max(0, natural - el.clientHeight);
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (still || to >= el.scrollTop) {
        end();
        seen.current = placed.current = el.scrollTop;
        return;
      }
      gliding = true;
      el.scrollTo({ top: to, behavior: "smooth" });
    };
    /** Something under the text went away, and the browser has just pulled the text down: back, for a moment. */
    const hold = (): boolean => {
      if (!inner || was.current.step === "questions") return false;
      if (!timer && el.scrollTop > seen.current - 2) return false;
      if (gliding) return true;
      inner.style.minHeight = `${seen.current + el.clientHeight}px`;
      el.scrollTop = seen.current;
      placed.current = el.scrollTop;
      if (!timer) timer = window.setTimeout(settle, MOMENT);
      return true;
    };
    place.current = { hold, letGo: end };
    const read = () => {
      const up = el.scrollTop < seen.current;
      const top = el.scrollTop;
      seen.current = top;
      if (gliding) {
        placed.current = top;
        return;
      }
      if (Math.abs(top - placed.current) < 1) return;
      const left = el.scrollHeight - top - el.clientHeight;
      // what stood below went away and the browser pulled us up to the end: nobody has scrolled
      if (holds.current === "turn" && up && left < 1) {
        short.current = true;
        return;
      }
      if (left < NEAR) holds.current = "end";
      // while things grow we may be far from the end for a moment; only going up is leaving it
      else if (up || holds.current === "turn") holds.current = null;
    };
    const glided = () => gliding && end();
    // someone who opens or uses something here has seen what is new
    const uses = () => {
      if (holds.current === "turn") holds.current = null;
    };
    // a turn only until it is at the top: after that the step moves its own part into view (the build does)
    const around = new ResizeObserver(() => {
      if (holds.current === "end" || short.current) keep();
      else hold();
    });
    const inside = new ResizeObserver(() => {
      if (short.current) keep();
      else hold();
    });
    around.observe(el);
    if (el.firstElementChild) inside.observe(el.firstElementChild);
    el.addEventListener("scroll", read, { passive: true });
    el.addEventListener("scrollend", glided);
    el.addEventListener("pointerdown", uses);
    el.addEventListener("keydown", uses);
    return () => {
      around.disconnect();
      inside.disconnect();
      end();
      place.current = { hold: () => false, letGo: () => {} };
      el.removeEventListener("scroll", read);
      el.removeEventListener("scrollend", glided);
      el.removeEventListener("pointerdown", uses);
      el.removeEventListener("keydown", uses);
    };
  }, [scroller, keep, column]);
}
