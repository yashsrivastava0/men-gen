import { useState } from "react";
import type { BriefDoc } from "~/session/types";
import { changedLines, linesOf } from "./brief";

export interface Changes {
  brief: BriefDoc;
  /** What a line said before the last change, by row id. */
  was: ReadonlyMap<string, string>;
  /** What each version changed. */
  lines: ReadonlyMap<number, readonly ChangedLine[]>;
}

export interface ChangedLine {
  /** Of the row or the assumption. */
  id: string;
  text: string;
}

const rowsOf = (brief: BriefDoc) => brief.sections.flatMap((s) => s.rows);

/** What changed from version to version, as far as this page has seen it happen. */
export function useChanges(brief: BriefDoc): Changes {
  const [seen, setSeen] = useState<Changes>(() => ({
    brief,
    was: new Map(),
    lines: new Map([[brief.version, changedLines(brief)]]),
  }));
  if (seen.brief.version === brief.version) return seen;
  const old = new Map(rowsOf(seen.brief).map((r) => [r.id, linesOf(r.value).join(", ")]));
  const was = new Map<string, string>();
  for (const row of rowsOf(brief)) {
    const before = old.get(row.id);
    if (row.changed && before) was.set(row.id, before);
  }
  const next = {
    brief,
    was,
    lines: new Map(seen.lines).set(brief.version, changedLines(brief, seen.brief)),
  };
  setSeen(next);
  return next;
}
