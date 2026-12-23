/**
 * What a key does while a question is open. The number keys pick, the arrows walk, Enter goes on. No
 * React here; tests/unit/questions-keys.test.ts.
 *
 * Enter keeps its native meaning on every button: on an answer that is not picked it picks it. Only on an
 * answer that is picked already does it go on, so Enter twice is "this one, next"; Space always turns an
 * answer on and off. On a blank question Enter first moves to "Skip" and only a second one skips: nobody
 * loses a question by leaning on a key.
 */
export type KeyAction =
  | { do: "pick"; index: number }
  /** To the person's own words. */
  | { do: "write" }
  | { do: "walk"; by: 1 | -1 }
  | { do: "next" }
  | { do: "to-skip" };

export interface KeyPlace {
  /** The focus is in a text field: every key belongs to it. */
  typing: boolean;
  /** A dialog, a menu or a pop-up is open and has the keyboard. */
  covered: boolean;
  /** The focus is on an answer. */
  answer: { picked: boolean } | null;
  /** The focus is on another button or link. */
  control: boolean;
  /** The focus is in the question, or nowhere in particular. */
  here: boolean;
  /** How many answers there are to pick. */
  answers: number;
  /** There is a row for the person's own words after them. */
  own: boolean;
  answered: boolean;
}

export interface KeyPress {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
  repeat?: boolean;
  isComposing?: boolean;
}

export function keyAction(e: KeyPress, at: KeyPlace): KeyAction | null {
  if (at.typing || at.covered || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return null;
  if (/^[1-9]$/.test(e.key) && !e.repeat) {
    const index = Number(e.key) - 1;
    if (index < at.answers) return { do: "pick", index };
    return index === at.answers && at.own ? { do: "write" } : null;
  }
  if ((e.key === "ArrowDown" || e.key === "ArrowUp") && at.here && !e.shiftKey)
    return { do: "walk", by: e.key === "ArrowDown" ? 1 : -1 };
  if (e.key === "Enter" && !e.repeat && !e.shiftKey && at.here) {
    if (at.answer) return at.answer.picked ? { do: "next" } : null;
    if (at.control) return null;
    return at.answered ? { do: "next" } : { do: "to-skip" };
  }
  return null;
}
