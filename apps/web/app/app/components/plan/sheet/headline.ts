import type { PlanDoc } from "~/session/types";
import { count, PLAN_PHASE_TEXT } from "~/session/wording";
import type { PlanView } from "../address";
import type { PlanIndex } from "../planIndex";
import type { PlanNow } from "../usePlan";

const LABEL: Record<PlanView, string> = {
  map: "Map",
  list: "List",
  journeys: "Journeys",
  data: "Data",
  access: "Who can do what",
  files: "Files",
};

/**
 * The views that have something to show: a plan that names no files has no list of files. On a phone the
 * map is a list already.
 */
export function viewsOf(
  index: PlanIndex,
  doc: PlanDoc | null,
  narrow = false,
): { id: PlanView; label: string }[] {
  const has: Record<PlanView, boolean> = {
    map: true,
    list: !narrow,
    journeys: index.journeys.length > 0,
    data: Boolean(doc?.data.length),
    access: Boolean(doc?.access.length) && index.roles.length > 1,
    files: Boolean(doc?.files.length),
  };
  return (Object.keys(LABEL) as PlanView[])
    .filter((id) => has[id])
    .map((id) => ({ id, label: narrow && id === "map" ? "Screens" : LABEL[id] }));
}

/** The head of the sheet: one fact about what is on it, and one line more. */
export function headline(
  view: PlanView,
  index: PlanIndex,
  { doc, phase, written }: Pick<PlanNow, "doc" | "phase" | "written">,
): { title: string; line: string } {
  const areas = count(index.areas.filter((a) => a.screens.length > 0).length, "area");
  if (view === "journeys")
    return { title: count(index.journeys.length, "journey"), line: "What people do, step by step" };
  if (view === "data")
    return {
      title: `${count(doc?.data.length ?? 0, "thing")} to remember`,
      line: "What the app keeps, and what happens to it",
    };
  if (view === "access")
    return { title: "Who can do what", line: `${count(index.roles.length, "kind")} of user, ${areas}` };
  if (view === "files")
    return { title: count(doc?.files.length ?? 0, "file"), line: "The whole plan, as it goes to the build" };
  const later = index.screens.length - index.first;
  const parts = [
    index.apps.length > 1 ? `${count(index.apps.length, "app")}, ${areas}` : areas,
    ...(later > 0 ? [`${later} ${later === 1 ? "waits" : "wait"} for later`] : []),
  ];
  return {
    title: count(index.screens.length, "screen"),
    line: doc ? parts.join(" · ") : `${written.size} written · ${PLAN_PHASE_TEXT[phase]}`,
  };
}
