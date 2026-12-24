import { useMemo } from "react";
import { useStudio } from "~/session/session";
import type { Topic } from "~/session/types";
import { topicsNow } from "./board";

const NONE: readonly Topic[] = [];

/** The topics as they stand, with nothing "being checked" while the work stands still. */
export function useTopics(): readonly Topic[] {
  const topics = useStudio((s) => s.research?.topics ?? NONE);
  const working = useStudio((s) => s.work?.kind === "researching" && !s.work.stopped);
  return useMemo(() => topicsNow(topics, working), [topics, working]);
}
