import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useStill } from "~/lib/media";
import type { ChatEntry } from "~/session/types";
import { glide } from "./column";
import { firstWhole } from "./fit";
import { asking, LINE, useAsking } from "./store";

/** Between two things said, and the space above and below them all. */
const GAP = 14;
const AROUND = 20;
/** One line of what we understood, and the space around them. */
const TEXT = { line: 18, around: 12 } as const;

/**
 * Over a question the conversation shows only what stands there whole, counted from the newest. This
 * says how many of the older ones are folded into one line, and how many lines that one may have when it
 * says what we understood (`told`). It also tells the question how much room the newest words need. In
 * the box, `[data-said]` are the things said, in order, and `[data-note]` a note that is always there.
 */
export function useFolded(
  box: RefObject<HTMLElement | null>,
  on: boolean,
  entries: readonly ChatEntry[],
  told: boolean,
): { folded: number; lines: number } {
  const [folded, setFolded] = useState(0);
  const [lines, setLines] = useState(2);
  const heard = useAsking((s) => s.heard);
  const reply = replyFrom(entries, heard);
  const said = entries.length;

  const measure = useCallback(() => {
    const el = box.current;
    if (!el) return;
    if (!on) return setFolded(0);
    const line = told ? 2 * TEXT.line + TEXT.around : LINE;
    const heights = [...el.querySelectorAll<HTMLElement>("[data-said]")].map((x) => x.offsetHeight);
    const note = el.querySelector<HTMLElement>("[data-note]")?.offsetHeight ?? 0;
    const always = AROUND + (note > 0 ? note + GAP : 0);
    const from = (i: number) => heights.slice(i).reduce((sum, h) => sum + h + GAP, always);

    const first = firstWhole(heights, el.clientHeight - always, { gap: GAP, line });
    setFolded(first);
    const spare = el.clientHeight - from(first) - TEXT.around;
    setLines(Math.max(2, Math.min(4, Math.floor(spare / TEXT.line))));

    const least = line + always;
    const nice = said > 0 ? line + from(said - 1) : 0;
    const must = reply < 0 ? 0 : line + from(reply);
    const { needs } = useAsking.getState();
    if (needs.least !== least || needs.nice !== nice || needs.must !== must)
      asking.set({ needs: { least, nice, must } });
  }, [box, on, told, reply, said]);
  useLayoutEffect(measure);
  useEffect(() => {
    const el = box.current;
    if (!el || !on || said === 0) return;
    // the question below took or gave room: fold in the same frame
    const room = new ResizeObserver(() => flushSync(measure));
    room.observe(el);
    // a reply that is still being written grows by itself
    let frame = 0;
    const words = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => flushSync(measure));
    });
    for (const x of el.querySelectorAll("[data-said], [data-note]")) words.observe(x);
    return () => {
      room.disconnect();
      words.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [box, on, measure, said]);

  return { folded: on ? folded : 0, lines };
}

/**
 * Where the step's own part stands among the things said: after the last stamp or hand-over, so it is about
 * what goes on now. What the person and we said since then comes after it.
 */
export const sideAfter = (entries: readonly ChatEntry[]): number => entries.findLastIndex(isTurn) + 1;

const isTurn = (e: ChatEntry) => e.kind === "handover" || e.kind === "approved";

/** The newest turn of the project: the stamp and the hand-over right after it are one. Its first entry. */
export function newestTurn(entries: readonly ChatEntry[]): string | null {
  let first = sideAfter(entries);
  for (let e = entries[first - 1]; e && isTurn(e); e = entries[first - 1]) first -= 1;
  const start = entries[first];
  return start && isTurn(start) ? start.id : null;
}

/** Where the newest exchange starts, while the person has not gone on from it; else -1. */
function replyFrom(entries: readonly ChatEntry[], heard: string | null): number {
  const last = entries.at(-1);
  if (last?.kind !== "text" || last.id === heard) return -1;
  const asked = entries.findLastIndex((e) => e.kind === "text" && e.from === "you");
  return asked >= 0 ? asked : entries.length - 1;
}

/**
 * When something under the words goes away or comes (the question, the line about our work), they glide to
 * their new place. While a question is open it moves them along with itself (column.ts).
 */
export function useSettle(box: RefObject<HTMLElement | null>, on: boolean, docked: boolean): void {
  const still = useStill();
  const before = useRef<number | null>(null);
  const settle = useCallback(() => {
    const scroller = box.current?.closest("section");
    if (!scroller || !on) return;
    const { bottom } = scroller.getBoundingClientRect();
    const was = before.current ?? bottom;
    before.current = bottom;
    if (!docked && !still && Math.abs(was - bottom) >= 1) glide(was - bottom);
  }, [box, on, docked, still]);
  useLayoutEffect(settle);
  useEffect(() => {
    const scroller = box.current?.closest("section");
    if (!scroller || !on) return;
    const watch = new ResizeObserver(settle);
    watch.observe(scroller);
    return () => watch.disconnect();
  }, [box, on, settle]);
}

/** "Your idea, 5 answers, 2 messages": what is in the line for older things. */
export function inWords(entries: readonly ChatEntry[], answersIn: (batchId: string) => number): string {
  const parts: string[] = [];
  let answers = 0;
  let messages = 0;
  for (const e of entries) {
    if (e.kind === "idea") parts.push("your idea");
    else if (e.kind === "understood") parts.push("what I understood");
    else if (e.kind === "answers") answers += answersIn(e.batchId);
    else if (e.kind === "text") messages += 1;
  }
  if (answers > 0) parts.push(answers === 1 ? "1 answer" : `${answers} answers`);
  if (messages > 0) parts.push(messages === 1 ? "1 message" : `${messages} messages`);
  const text = parts.join(", ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}
