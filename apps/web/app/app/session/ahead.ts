import { direct, type Script } from "./director";
import type { SavedProject } from "./projects";
import { emptyState, reduce, turnOf } from "./reducer";
import { summarize } from "./status";

/**
 * Where an example will stand when it next waits for the person, and when; nothing when it waits already.
 * The recording is known to its end, so this is worked out once per command and saved with the project.
 */
export function aheadOf(script: Script, now: number): SavedProject["ahead"] {
  let state = emptyState();
  let since: number | null = null;
  for (const event of direct(script)) {
    state = reduce(state, [event]);
    if (turnOf(state) === "mobigen") since = null;
    else since ??= event.at;
  }
  return since === null || since <= now ? undefined : { at: since, summary: summarize(state) };
}
