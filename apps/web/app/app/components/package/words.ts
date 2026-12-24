import type { Mark, PackageLeftOut, PackageLookChoice, PackageView } from "~/session/types";

/** The words of the approval page. Simple ones: it is read in two minutes. */

export const MARK_WORDS: Record<Mark, string> = {
  said: "You said",
  usual: "Usual",
  guess: "Our guess",
  open: "You tell us",
};

export const LEFT_OUT: Record<PackageLeftOut["kind"], string> = {
  refused: "You said no",
  later: "For later",
  not_picked: "Not picked",
  not_possible: "Not possible here",
};

export const LOOK_PART: Record<PackageLookChoice["target"], string> = {
  style: "Style",
  colours: "Colours",
  main_screen: "Main screen",
  liked_app: "An app you like",
};

/** "A rule" must be kept as it is; "a wish" may give way. */
export const STRENGTH = { rule: "Must be so", wish: "A wish" } as const;

/** The features that are still in the first version, or wait, for the headline of the list. */
export function featureCount(view: PackageView): { first: number; later: number } {
  const all = view.groups.flatMap((g) => g.features);
  return {
    first: all.filter((f) => f.choice === "first").length,
    later: all.filter((f) => f.choice === "later").length,
  };
}

/** The ready answer that counts now: the person's, or else the one we propose. */
export const countsNow = (check: PackageView["pleaseCheck"][number]): string | undefined =>
  check.ownWords ? undefined : (check.answer ?? check.proposal);
