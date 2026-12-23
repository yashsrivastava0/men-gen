import type { Approval, DocVersion, Gate } from "~/session/types";

/** One version of the Brief or of the plan, with its approval if this very text was approved. */
export interface RecordLine {
  /** "Plan, version 2" */
  name: string;
  /** What this version is about. */
  about: string;
  at: number;
  hash: string;
  approved: Approval | null;
}

const NAME = { brief: "Brief", plan: "Plan" } as const;

/** What was written and what was approved, the newest first. */
export function recordOf(
  versions: readonly DocVersion[],
  approvals: Partial<Record<Gate, Approval>>,
): RecordLine[] {
  return versions
    .map(({ doc, version, hash, at, summary }) => {
      const yes = approvals[doc];
      return {
        name: `${NAME[doc]}, version ${version}`,
        about: summary,
        at,
        hash,
        approved: yes?.hash === hash ? yes : null,
      };
    })
    .reverse();
}
