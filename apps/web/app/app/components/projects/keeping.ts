import { keptText } from "~/lib/keep";
import { PROJECTS_KEY, type SavedProject, useProjects } from "~/session/projects";
import { nameOf, standing } from "~/session/standing";
import { useUi } from "~/state/ui";

/** Everything this site saves in the browser has a name that begins like this. */
const OURS = "mobigen-";

/** "214 KB": what the projects take in this browser, as far as it tells. */
export function keptSize(): string {
  const bytes = new Blob([keptText(PROJECTS_KEY) ?? ""]).size;
  return bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1e6).toFixed(1)} MB`;
}

/**
 * The file someone takes with them: their projects with every answer, and their settings. The ids at our agents
 * stay out: whoever has one can open that project there, and files are passed on.
 */
export function keptFile(projects: Record<string, SavedProject>, now: number): string {
  const { light, motionPaused, platform, draftIdea, userName, tellMe } = useUi.getState();
  return JSON.stringify(
    {
      from: "Mobigen",
      savedAt: new Date(now).toISOString(),
      settings: { name: userName, light, meadowMoves: !motionPaused, phone: platform, tellMe },
      ideaBeingTyped: draftIdea,
      projects: Object.values(projects)
        .filter((p) => !p.seeded)
        .map(({ live: _ids, ahead: _ahead, summary: _summary, ...p }) => {
          const s = standing({ ...p, summary: _summary, ...(_ahead ? { ahead: _ahead } : {}) }, now);
          return { ...p, name: nameOf(p), summary: s };
        }),
    },
    null,
    2,
  );
}

/**
 * Empties what is saved. Both saves are written empty rather than taken away: another open tab reads an empty
 * list, but would keep its own when it found nothing. Copies that were put aside go for good.
 */
export function deleteEverything(): void {
  useProjects.setState({ projects: {}, seeded: false });
  useUi.setState({
    light: "day",
    motionPaused: false,
    platform: "ios",
    draftIdea: "",
    signedIn: false,
    userName: "",
    tellMe: false,
  });
  try {
    for (const key of Object.keys(localStorage))
      if (key.startsWith(OURS) && key.endsWith("-aside")) localStorage.removeItem(key);
  } catch {
    // a browser that keeps nothing has nothing to delete
  }
}
