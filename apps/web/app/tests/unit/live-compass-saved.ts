import { readFileSync } from "node:fs";
import { join } from "node:path";
import { type Json, object } from "~/session/live/json";

/** Answers the real Compass gave (practice mode, 2026-12-23), as they came over the wire. */
const FOLDER = join(process.cwd(), "../../../docs/frontend/handoff-2026-12-23/agent-answers");

export function saved(name: string): Json {
  const text = readFileSync(join(FOLDER, `compass-${name}.json`), "utf8").replace(/^\uFEFF/, "");
  const answer = object(JSON.parse(text));
  return "body" in answer ? object(answer.body) : answer;
}
