import { cardOf, loadRecording } from "~/demo/recordings";
import { aheadOf } from "./ahead";
import { playTo, type Script } from "./director";
import type { LiveSource } from "./live";
import { projectsLoaded, type SavedProject, savedNow, useProjects } from "./projects";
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

/** The page a person asked for last: opening takes a moment, and they may have gone on by then. */
let wanted = "";

/** Opens a saved project, or returns null when this browser does not have it. */
export async function openProject(id: string): Promise<Session | null> {
  wanted = id;
  await projectsLoaded();
  if (current?.id === id && current.mode !== "look") return take(current);
  const project = useProjects.getState().projects[id];
  if (!project) return null;
  const opened =
    (project.source === "live" ? await liveSession(project) : null) ?? (await exampleSession(project));
  // the same project was opened twice at once, or another one since
  if (wanted !== id) return null;
  if (current?.id === id && current.mode !== "look") return take(current);
  take(opened.session);
  await opened.ready;
  return opened.session;
}

interface Opened {
  session: Session;
  /** What there was before is told: the page knows which step it is on. */
  ready?: Promise<unknown>;
}

/** Longer than this the page does not wait for our agents; it says itself that they do not answer. */
const PATIENCE = 4000;

/** Our agents answer. Null: there are none here, and the project has not begun with them. */
async function liveSession(project: SavedProject): Promise<Opened | null> {
  const { id, idea, title, startedAt, seen } = project;
  // only a project of our agents needs what talks to them
  const { conversationFor, liveTransport } = await import("./live");
  const source: LiveSource = {
    project: { id, idea, title, startedAt, seen },
    live: () => savedNow(id)?.live ?? {},
    keep: (patch) => {
      const live = { ...savedNow(id)?.live, ...patch };
      useProjects.getState().update(id, { live });
    },
    onChange: (listener) => useProjects.subscribe(listener),
  };
  if (!(await conversationFor(source))) {
    useProjects.getState().update(id, { source: "example" });
    return null;
  }
  const transport = liveTransport(source);
  const session = new Session(
    id,
    {
      ...transport,
      send: (command) => {
        useProjects.getState().update(id, { updatedAt: Date.now() });
        return transport.send(command);
      },
    },
    null,
  );
  keepSummary(session);
  const enough = new Promise((resolve) => setTimeout(resolve, PATIENCE));
  return { session, ready: Promise.race([transport.ready, enough]) };
}

async function exampleSession(project: SavedProject): Promise<Opened> {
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
  keepSummary(session, () => aheadOf(script(), Date.now()));
  return { session };
}

/**
 * The list of projects says the same as the page, also after it is closed: where it stands, and where a
 * recording will stand when it has gone on by itself. Our agents never tell that ahead of time.
 */
function keepSummary(session: Session, ahead?: () => SavedProject["ahead"]) {
  let foreseen = -1;
  session.store.subscribe(({ state }) => {
    const { projects, update } = useProjects.getState();
    const known = projects[session.id];
    if (!known || state.seq === 0) return;
    const summary = summarize(state);
    const same = (Object.keys(summary) as (keyof typeof summary)[]).every(
      (key) => summary[key] === known.summary[key],
    );
    const fresh = ahead !== undefined && foreseen !== known.commands.length;
    if (same && !fresh && known.title === state.title) return;
    foreseen = known.commands.length;
    update(session.id, {
      summary,
      title: state.title,
      ...(fresh ? { ahead: ahead() } : {}),
      // a name given in the project itself is newer than the one from the list
      ...(known.title !== state.title ? { name: undefined } : {}),
    });
  });
}

/** A finished example to look through at /examples/:slug; null when there is none by that name. */
export async function openExample(slug: string): Promise<Session | null> {
  wanted = slug;
  if (current?.id === slug && current.mode === "look") return take(current);
  if (!cardOf(slug)) return null;
  const recording = await loadRecording(slug);
  const { idea, title } = recording;
  const { startedAt, commands } = playTo(recording, { idea, title }, "end", Date.now() - 60_000);
  const script = { recording, project: { idea, title, startedAt }, commands };
  return take(new Session(slug, lookTransport(script), recording));
}
