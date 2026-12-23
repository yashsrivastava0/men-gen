import { cardOf, loadRecording } from "~/demo/recordings";
import { aheadOf } from "./ahead";
import { playTo, type Script } from "./director";
import { projectsLoaded, type SavedProject, useProjects } from "./projects";
import { lookTransport, replayTransport } from "./replay";
import { Session } from "./session";
import { summarize } from "./status";

/** The project whose page is open; opening another one lets go of it. */
let current: Session | null = null;

function take(session: Session): Session {
  if (current && current !== session) current.shut();
  current = session;
  // everything until now is in the state before the page draws for the first time
  session.open();
  return session;
}

/** Opens a saved project, or returns null when this browser does not have it. */
export async function openProject(id: string): Promise<Session | null> {
  await projectsLoaded();
  if (current?.id === id && current.mode !== "look") return take(current);
  const project = useProjects.getState().projects[id];
  if (!project) return null;
  return take(await exampleSession(project));
}

async function exampleSession(project: SavedProject): Promise<Session> {
  const recording = await loadRecording(project.recording);
  const read = () => useProjects.getState().projects[project.id] ?? project;
  const script = (): Script => {
    const { idea, title, startedAt, own, commands } = read();
    return { recording, project: { idea, title, startedAt, own }, commands };
  };
  const transport = replayTransport({
    script,
    save: (command, at) => {
      useProjects.getState().command(project.id, command, at);
    },
    onChange: (listener) => {
      let known = read().commands.length;
      return useProjects.subscribe(() => {
        const now = read().commands.length;
        if (now === known) return;
        known = now;
        listener();
      });
    },
  });
  const session = new Session(project.id, transport, recording);
  // the list of projects says the same as the page, also after it is closed: where it stands, and where this
  // recording will stand when it has gone on by itself
  let foreseen = -1;
  session.store.subscribe(({ state }) => {
    const { projects, update } = useProjects.getState();
    const known = projects[project.id];
    if (!known || state.seq === 0) return;
    const summary = summarize(state);
    const same = (Object.keys(summary) as (keyof typeof summary)[]).every(
      (key) => summary[key] === known.summary[key],
    );
    const fresh = known.source === "example" && foreseen !== known.commands.length;
    if (same && !fresh && known.title === state.title) return;
    foreseen = known.commands.length;
    update(project.id, {
      summary,
      title: state.title,
      ...(fresh ? { ahead: aheadOf(script(), Date.now()) } : {}),
      // a name given in the project itself is newer than the one from the list
      ...(known.title !== state.title ? { name: undefined } : {}),
    });
  });
  return session;
}

/** A finished example to look through at /examples/:slug; null when there is none by that name. */
export async function openExample(slug: string): Promise<Session | null> {
  if (current?.id === slug && current.mode === "look") return take(current);
  if (!cardOf(slug)) return null;
  const recording = await loadRecording(slug);
  const { idea, title } = recording;
  const { startedAt, commands } = playTo(recording, { idea, title }, "end", Date.now() - 60_000);
  const script = { recording, project: { idea, title, startedAt }, commands };
  return take(new Session(slug, lookTransport(script), recording));
}
