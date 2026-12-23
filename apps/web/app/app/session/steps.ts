import { canOpen } from "./reducer";
import type { ProjectState, Step } from "./types";
import { STEPS } from "./types";

/** The names the steps had in addresses before; old links still work. */
const OLD: Record<string, Step> = { interview: "questions", handoff: "build" };

const isStep = (name: string): name is Step => (STEPS as readonly string[]).includes(name);

/** The step an address means: the one it names when the project has reached it, else where the project is. */
export function stepFor(state: ProjectState, name: string | null | undefined): Step {
  const step = name ? (OLD[name] ?? name) : null;
  return step && isStep(step) && canOpen(state, step) ? step : state.step;
}
