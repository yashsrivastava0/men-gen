import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { warmStudio } from "~/components/studio/load";
import { cardOf, closest, HOME_CARD, loadRecording } from "~/demo/recordings";
import { keptStorage, putAside } from "~/lib/keep";
import { agentsHere } from "./live/here";
import { readSaved, START } from "./saved";
import type { ProjectSummary } from "./status";
import { titleFromIdea } from "./title";
import type { Answer, TimedCommand } from "./types";

/**
 * The projects of this browser. An example project is only its idea and the person's commands with
 * their times: the director (director.ts) works out everything else from them, so there is nothing that
 * can fall out of step. A live project keeps the ids it has at our agents.
 */
export interface SavedProject {
  id: string;
  /** "example": a recording plays; "live": our agents answer (session/live/). */
  source: "example" | "live";
  /** The recording that plays (examples). */
  recording: string;
  /** The person typed this idea; the recording is only the closest example to it. */
  own: boolean;
  /** One of the examples every new list starts with; no longer once the person has done something in it. */
  seeded?: boolean;
  idea: string;
  title: string;
  /** What the person calls it in their list; it wins over the title (standing.ts, `nameOf`). */
  name?: string;
  /** Epoch milliseconds. */
  startedAt: number;
  updatedAt: number;
  commands: TimedCommand[];
  /** Answers picked but not sent yet, by question. */
  drafts: Record<string, Answer>;
  /** What is typed in the text box and not sent yet. */
  say: string;
  /** Areas of a large plan the person has ticked off while reading it. */
  looked?: string[];
  /** The last event the person has seen, and when: for "Since you left". */
  seen: { seq: number; at: number };
  /** Where it stood when it was last open. */
  summary: ProjectSummary;
  /**
   * Where it will stand when it next waits for the person. A recording is known to its end, so the list, the
   * homepage and a notification can say it without playing (standing.ts). Our agents never tell this.
   */
  ahead?: { at: number; summary: ProjectSummary };
  /** Ids at our agents, by agent ("compass": "ses_..."), and what they do not know yet (session/live/). */
  live?: Record<string, string>;
}

interface ProjectsState {
  projects: Record<string, SavedProject>;
  /** The examples were added once; deleting them must not bring them back. */
  seeded: boolean;
  add: (project: SavedProject) => void;
  update: (id: string, patch: Partial<Omit<SavedProject, "id">>) => void;
  /** Adds a command at the end; the times of a project's commands only grow. Returns its time. */
  command: (id: string, command: TimedCommand["command"], at: number) => number;
  remove: (id: string) => void;
}

type Saved = Pick<ProjectsState, "projects" | "seeded">;

/** The name the projects are saved under. */
export const PROJECTS_KEY = "mobigen-studio";

const storage = keptStorage<Saved>((): boolean => useProjects.persist.hasHydrated());

/** Another tab may have saved something this one has not heard of yet: take it in before changing anything. */
export const upToDate = () => {
  if (storage.behind(PROJECTS_KEY)) void useProjects.persist.rehydrate();
};

export const useProjects = create<ProjectsState>()(
  persist(
    (set) => ({
      projects: {},
      seeded: false,
      add: (project) => {
        upToDate();
        set((s) => ({ projects: { ...s.projects, [project.id]: project } }));
      },
      update: (id, patch) => {
        upToDate();
        set((s) => {
          const current = s.projects[id];
          return current ? { projects: { ...s.projects, [id]: { ...current, ...patch } } } : s;
        });
      },
      command: (id, command, at) => {
        upToDate();
        let time = at;
        set((s) => {
          const current = s.projects[id];
          if (!current) return s;
          time = Math.max(at, (current.commands.at(-1)?.at ?? current.startedAt) + 1);
          const commands = [...current.commands, { at: time, command }];
          const { seeded: _taken, ...rest } = current;
          return { projects: { ...s.projects, [id]: { ...rest, commands, updatedAt: time } } };
        });
        return time;
      },
      remove: (id) => {
        upToDate();
        set((s) => {
          const { [id]: _gone, ...rest } = s.projects;
          return { projects: rest };
        });
      },
    }),
    {
      name: PROJECTS_KEY,
      version: 1,
      storage,
      // whatever version saved it, `merge` reads it
      migrate: (saved) => saved as Saved,
      merge: (saved, current) => {
        if (saved === undefined) return current;
        const { projects, seeded, lost } = readSaved(saved);
        if (lost > 0) putAside(PROJECTS_KEY);
        return { ...current, projects, seeded };
      },
      skipHydration: true,
      partialize: (s): Saved => ({ projects: s.projects, seeded: s.seeded }),
    },
  ),
);

/** Loads the saved projects once; safe to call from a loader and from an effect. */
export async function projectsLoaded(): Promise<void> {
  if (!useProjects.persist.hasHydrated()) await useProjects.persist.rehydrate();
}

/** A project as it is saved now, also when another tab has just changed it. */
export function savedNow(id: string): SavedProject | undefined {
  upToDate();
  return useProjects.getState().projects[id];
}

/** True once the saved projects are loaded; pages built ahead of time start without them. */
export function useProjectsReady(): boolean {
  return useSyncExternalStore(
    (onChange) => useProjects.persist.onFinishHydration(onChange),
    () => useProjects.persist.hasHydrated(),
    () => false,
  );
}

const newId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/** A project at its very beginning. */
export const blankProject = (
  patch: Pick<SavedProject, "idea" | "title" | "recording" | "own">,
): SavedProject => {
  const at = Date.now();
  return {
    id: newId(),
    source: "example",
    startedAt: at,
    updatedAt: at,
    commands: [],
    drafts: {},
    say: "",
    seen: { seq: 0, at },
    summary: START,
    ...patch,
  };
};

/** The example that plays for an idea: the closest one, or the homepage's own when none fits. */
const cardFor = (idea: string) => closest(idea) ?? HOME_CARD;

/** Fetches what a project from this idea needs, while it is still being typed. */
export function warmProject(idea: string): void {
  warmStudio();
  void loadRecording(cardFor(idea.trim()).slug).catch(() => {});
}

/**
 * Starts a project from an idea and returns its id. An idea of one's own goes to our agents where there are any
 * (open.ts makes sure of it); without them the closest recorded example plays (the homepage's own when none
 * fits), and the page says so. An idea that is word for word an example's is that example.
 */
export function startProject(idea: string, slug?: string): string {
  const text = idea.trim();
  const card = cardOf(slug) ?? cardFor(text);
  const own = card.idea.trim().toLowerCase() !== text.toLowerCase();
  const title = own ? titleFromIdea(text) : card.title;
  const source = own && !slug && agentsHere() ? "live" : "example";
  const blank = blankProject({ idea: text, title, recording: card.slug, own });
  // our agents never ask how big it is
  const summary = source === "live" ? { ...START, line: "Getting ready", noSize: true as const } : START;
  const project = { ...blank, source, summary } as const;
  useProjects.getState().add(project);
  return project.id;
}
