import type { BriefScreen, PlanScreen } from "~/session/types";
import { count } from "~/session/wording";

/** Whoever approved a Brief with 132 screens sees here why the plan has 141, and which ones they are. */
export interface ScreensChanged {
  before: number;
  now: number;
  /** How many of them wait for a later version. */
  later: number;
  added: PlanScreen[];
  gone: BriefScreen[];
}

const plain = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/** Null when the plan has the screens of the Brief. The plan keeps their ids; a new id with an old name is
 * the same screen as well. */
export function screensChanged(
  brief: readonly BriefScreen[],
  plan: readonly PlanScreen[],
): ScreensChanged | null {
  if (brief.length === 0) return null;
  const without = <T extends { id: string; name: string }>(
    these: readonly T[],
    those: readonly { id: string; name: string }[],
  ) => {
    const known = new Set(those.flatMap((s) => [s.id, plain(s.name)]));
    return these.filter((s) => !known.has(s.id) && !known.has(plain(s.name)));
  };
  const added = without(plan, brief);
  const gone = without(brief, plan);
  if (added.length === 0 && gone.length === 0) return null;
  const later = plan.filter((s) => s.release === "later").length;
  return { before: brief.length, now: plan.length, later, added, gone };
}

const are = (n: number, what: string) => `${n} ${n === 1 ? "is" : "are"} ${what}`;

/** "The plan has 141 screens, 107 for now and 34 for later. Your Brief had 132: 9 are new." */
export function changedInWords({ before, now, later, added, gone }: ScreensChanged): string {
  const parts = later > 0 ? `, ${now - later} for now and ${later} for later` : "";
  const what = [
    added.length > 0 && are(added.length, "new"),
    gone.length > 0 && are(gone.length, "no longer there"),
  ].filter(Boolean);
  return `The plan has ${count(now, "screen")}${parts}. Your Brief had ${before}: ${what.join(", ")}.`;
}

export const changedInShort = ({ before, now }: ScreensChanged): string =>
  now === before
    ? "Some screens are others than in your Brief"
    : `${count(now, "screen")} instead of ${before}`;
