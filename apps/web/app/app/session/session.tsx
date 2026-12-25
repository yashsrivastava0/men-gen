import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from "react";
import { type StoreApi, useStore } from "zustand";
import { useShallow } from "zustand/react/shallow";
import { createStore } from "zustand/vanilla";
import type { Recording } from "~/demo/recordings/types";
import { useProjects } from "./projects";
import { emptyState, reduce } from "./reducer";
import { isNotable } from "./since";
import { nameOf } from "./standing";
import type {
  Answer,
  ChangeCost,
  ChangePlan,
  Drawing,
  Link,
  Mode,
  ProjectState,
  SendResult,
  StudioCommand,
  StudioEvent,
  Transport,
} from "./types";

/** What the page of one project draws from. */
export interface SessionData {
  mode: Mode;
  link: Link;
  state: ProjectState;
  /** The last command that was not taken and has no place of its own to say so. Another one replaces it. */
  unsent: { command: StudioCommand; code: string; text: string; at: number } | null;
}

/** Where these are given there is no room to say what went wrong; the page says it in one place (Strip). */
const saysNothing = (c: StudioCommand): boolean =>
  ["decide_change", "write_plan", "stop", "resume", "retry", "skip", "undo", "take_back"].includes(c.type) ||
  (c.type === "decide_assumption" && c.decision === "keep");

/**
 * One open project: its state, and the only two ways in and out of it. `send` gives a command; the
 * answer comes back as events. `onEvents` tells what happens while the page is open (an approval, a
 * finished step), for things that belong to the moment and not to the state: the wind, the follow to
 * the next step, a spoken notice.
 */
export class Session {
  readonly store: StoreApi<SessionData>;
  private listeners = new Set<(events: StudioEvent[]) => void>();
  /** The few events worth telling someone who was away (since.ts). */
  readonly notable: StudioEvent[] = [];
  private close: (() => void) | null = null;

  constructor(
    /** The project's id, or the example's name when it is only looked at. */
    readonly id: string,
    private readonly transport: Transport,
    /** The recorded example behind it, if there is one: its drawings and what a tap opens. */
    readonly recording: Recording | null,
  ) {
    this.store = createStore<SessionData>(() => ({
      mode: transport.mode,
      link: "connecting",
      state: emptyState(),
      unsent: null,
    }));
  }

  get state(): ProjectState {
    return this.store.getState().state;
  }

  get mode(): Mode {
    return this.transport.mode;
  }

  /** Takes in everything so far at once, then follows. Safe to call twice (React's strict mode). */
  open(): void {
    if (this.close) return;
    const opened = Date.now();
    this.close = this.transport.open(this.state.seq, {
      link: (link) => this.store.setState({ link }),
      event: (events) => {
        const before = this.state.seq;
        this.store.setState((d) => ({ state: reduce(d.state, events) }));
        this.notable.push(...events.filter((e) => e.seq > before && isNotable(e)));
        const fresh = events.filter((e) => e.seq > before && e.at >= opened);
        if (fresh.length > 0) for (const tell of this.listeners) tell(fresh);
      },
    });
  }

  shut(): void {
    this.close?.();
    this.close = null;
  }

  readonly send = async (command: StudioCommand): Promise<SendResult> => {
    let result: SendResult;
    try {
      result = await this.transport.send(command);
    } catch (error) {
      console.error(error);
      result = {
        ok: false,
        code: "broken",
        text: "That did not work. Your work is saved; please try again.",
      };
    }
    if (!result.ok && saysNothing(command))
      this.store.setState({ unsent: { command, code: result.code, text: result.text, at: Date.now() } });
    else if (result.ok && this.store.getState().unsent) this.store.setState({ unsent: null });
    return result;
  };

  /** The command that was not taken, once more. */
  readonly sendAgain = async (): Promise<void> => {
    const { unsent } = this.store.getState();
    if (unsent) await this.send(unsent.command);
  };

  get attach(): ((file: File) => Promise<SendResult>) | undefined {
    return this.transport.attach?.bind(this.transport);
  }

  /** The text of a file of the plan. Null when there is none to be had. */
  readonly file = async (path: string): Promise<string | null> => (await this.transport.file?.(path)) ?? null;

  /** The whole document of a package version. Null when there is none to be had. */
  readonly document = async (version: number): Promise<string | null> =>
    (await this.transport.document?.(version)) ?? null;

  /** What a change of the plan would cost. Null when there is nothing to say about it. */
  readonly cost = async (change: ChangePlan): Promise<ChangeCost | null> =>
    (await this.transport.cost?.(change)) ?? null;

  /** Events as they happen while the page is open; not the ones from before. */
  onEvents(listener: (events: StudioEvent[]) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ session, children }: { session: Session; children: ReactNode }) {
  return <SessionContext value={session}>{children}</SessionContext>;
}

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession: not inside a project's page");
  return session;
}

/** A piece of the project's state. Objects and lists made in the selector are compared by content. */
export function useStudio<T>(select: (s: ProjectState) => T): T {
  const { store } = useSession();
  return useStore(
    store,
    useShallow((d: SessionData) => select(d.state)),
  );
}

/** What the project is called: the name the person gave it in their list, else its title. */
export function useProjectName(): string {
  const { id, mode } = useSession();
  const given = useProjects((s) => (mode === "look" ? undefined : s.projects[id]?.name));
  const title = useStudio((s) => s.title);
  return nameOf({ name: given, title });
}

/** Our agents answer, a recording plays, or a finished example is only looked at. */
export const useMode = (): Mode => useSession().mode;

/** Our agents take no message once the Brief is approved; an example has an answer to everything. */
export function useCanSay(): boolean {
  const approved = useStudio((s) => s.approvals.brief !== undefined);
  return useMode() !== "live" || !approved;
}

export function useLink(): Link {
  return useStore(useSession().store, (d) => d.link);
}

/** What was not taken and still waits to be sent again. */
export const useUnsent = (): SessionData["unsent"] => useStore(useSession().store, (d) => d.unsent);

/** Gives a command. When it is refused, the answer says why, for the place where it was given. */
export function useSend(): (command: StudioCommand) => Promise<SendResult> {
  return useSession().send;
}

/** Runs for events that happen while the page is open. */
export function useStudioEvents(listener: (events: StudioEvent[]) => void): void {
  const session = useSession();
  useEffect(() => session.onEvents(listener), [session, listener]);
}

/** The drawings of the recorded example, when one is playing. */
export const useDrawing = (): Drawing | null => useSession().recording?.drawing ?? null;

/** Seconds since a moment, counted while the page is open. */
export function useSeconds(since: number | null, everyMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (since === null) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), everyMs);
    return () => window.clearInterval(id);
  }, [since, everyMs]);
  return since === null ? 0 : Math.max(0, (now - since) / 1000);
}

/**
 * The answer being put together for a question: kept in the browser until the batch is sent, so a
 * refresh loses nothing.
 */
export function useDraft(cardId: string): [Answer | undefined, (answer: Answer | undefined) => void] {
  const { id } = useSession();
  const draft = useProjects((s) => s.projects[id]?.drafts[cardId]);
  const setDraft = useCallback(
    (answer: Answer | undefined) => {
      const { projects, update } = useProjects.getState();
      const drafts = { ...projects[id]?.drafts };
      if (answer) drafts[cardId] = answer;
      else delete drafts[cardId];
      update(id, { drafts });
    },
    [id, cardId],
  );
  return [draft, setDraft];
}
