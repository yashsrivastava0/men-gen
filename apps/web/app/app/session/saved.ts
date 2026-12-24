import { cardOf, closest, HOME_CARD } from "~/demo/recordings";
import type { SavedProject } from "./projects";
import type { ProjectSummary } from "./status";
import { titleFromIdea } from "./title";
import { STEPS, type TimedCommand } from "./types";

/** Where every project begins. */
export const START: ProjectSummary = {
  step: "questions",
  turn: "you",
  line: "Choose how big your app is",
  size: null,
  screens: null,
};

type Loose = Record<string, unknown>;

const isObject = (value: unknown): value is Loose =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const text = (value: unknown): string => (typeof value === "string" ? value : "");
const time = (value: unknown, otherwise: number): number =>
  typeof value === "number" && Number.isFinite(value) ? value : otherwise;

const isCommand = (value: unknown): value is TimedCommand =>
  isObject(value) &&
  Number.isFinite(value.at) &&
  isObject(value.command) &&
  typeof value.command.type === "string";

const isSummary = (value: unknown): value is ProjectSummary =>
  isObject(value) &&
  (STEPS as readonly unknown[]).includes(value.step) &&
  ["you", "mobigen", "done"].includes(text(value.turn)) &&
  typeof value.line === "string";

/** A list or an object the person's work does not depend on: gone when it is not what it should be. */
const extras = (value: Loose): Loose => ({
  ...(typeof value.name === "string" ? {} : { name: undefined }),
  ...(isObject(value.ahead) && Number.isFinite(value.ahead.at) && isSummary(value.ahead.summary)
    ? {}
    : { ahead: undefined }),
  ...(Array.isArray(value.looked) ? {} : { looked: undefined }),
  ...(isObject(value.live) ? {} : { live: undefined }),
});

/**
 * One saved project, whichever version of the site wrote it: what is missing gets its usual value. Its
 * example may be gone since; then the idea begins again beside the closest one. Null: there is not even an
 * idea in it.
 */
function readProject(id: string, value: unknown): SavedProject | null {
  if (!isObject(value)) return null;
  const idea = text(value.idea).trim();
  if (!idea) return null;
  const startedAt = time(value.startedAt, Date.now());
  const seen = isObject(value.seen) ? value.seen : {};
  const project = {
    ...value,
    ...extras(value),
    id,
    source: value.source === "live" ? "live" : "example",
    recording: text(value.recording),
    own: value.own === true,
    idea,
    title: text(value.title) || titleFromIdea(idea),
    startedAt,
    updatedAt: time(value.updatedAt, startedAt),
    commands: Array.isArray(value.commands) ? value.commands.filter(isCommand) : [],
    drafts: isObject(value.drafts) ? value.drafts : {},
    say: text(value.say),
    seen: { ...seen, seq: time(seen.seq, 0), at: time(seen.at, startedAt) },
    summary: isSummary(value.summary) ? value.summary : START,
  } as SavedProject;
  if (project.source === "live" || cardOf(project.recording)) return project;
  const card = closest(idea) ?? HOME_CARD;
  const { ahead: _ahead, looked: _looked, ...rest } = project;
  return { ...rest, recording: card.slug, own: true, commands: [], drafts: {}, summary: START };
}

/** What was saved, as this version understands it. `lost`: how many projects could not be read at all. */
export function readSaved(value: unknown): {
  projects: Record<string, SavedProject>;
  seeded: boolean;
  lost: number;
} {
  const saved = isObject(value) ? value : {};
  const projects: Record<string, SavedProject> = {};
  let lost = 0;
  for (const [id, entry] of Object.entries(isObject(saved.projects) ? saved.projects : {})) {
    const project = readProject(id, entry);
    if (project) projects[id] = project;
    else lost += 1;
  }
  return { projects, seeded: saved.seeded === true, lost };
}
