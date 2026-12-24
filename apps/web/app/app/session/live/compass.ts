import type { SendResult, StudioCommand } from "../types";
import type { AgentPart, AgentSink, LiveEvent } from "./agent";
import { briefDoc } from "./compass-brief";
import { packageView } from "./compass-package";
import { CompassStory, type Item, itemOf } from "./compass-story";
import { ask, type Reply, read } from "./http";
import { codeIn, type Json, number, object, rows, text } from "./json";
import { type Following, follow } from "./stream";

/**
 * Compass, which asks the questions and writes the Brief. Its log of both sides is the project's log: the
 * stream only says that there is something new, then the log is read from where we were. So a refresh, a second
 * window and a lost connection all end at the same page.
 *
 * What the person does goes out one thing after the other, each with an id: Compass does a thing with a known
 * id only once, so a repeat is safe. An approval is the exception: the program never sends it a second time.
 */

const MINUTE = 60_000;
/** Compass answers when it has thought, and that may take minutes. */
const TURN_MS = 15 * MINUTE;
const LARGEST_FILE = 15 * 1024 * 1024;

const OK: SendResult = { ok: true };
type Refused = Extract<Reply, { ok: false }>;
const no = (reply: Refused, words = reply.text): SendResult => ({
  ok: false,
  code: codeIn(reply.data) || reply.code,
  text: words,
});

/** Something the person did that Compass may not have yet. */
export interface Unsent {
  id: string;
  event: Json;
}

export interface Conversation {
  session: string;
  title: string;
  idea: string;
  /** Names of the files given: Compass's log does not have them. */
  files: readonly string[];
  unsent: readonly Unsent[];
  /** Kept with the project, so closing the page in the wrong moment loses nothing. */
  keep: (what: { files?: readonly string[]; unsent?: readonly Unsent[] }) => void;
}

export interface CompassPart extends AgentPart {
  attach: (file: File) => Promise<SendResult>;
  /** The long document of the complete package, as markdown. */
  document: () => Promise<string | null>;
}

/** A new conversation. It costs nothing until somebody says something. */
export async function newConversation(): Promise<{ session: string } | Refused> {
  const body = { mode: "guided", locale: "en", user_label: "" };
  const reply = await ask("POST", "/compass/sessions", { body });
  if (!reply.ok) return reply;
  const session = text(object(reply.data).id);
  return session
    ? { session }
    : { ok: false, status: 502, code: "agent_down", text: "", data: null, unsure: false };
}

const newId = () => `w.${Date.now().toString(36)}.${Math.random().toString(36).slice(2, 10)}`;
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function talk(about: Conversation, sink: AgentSink): CompassPart {
  const path = `/compass/sessions/${about.session}`;
  const files = [...about.files];
  const story = new CompassStory(about.title, files);
  /** Compass's Brief as it wrote it: a changed line needs to know what kind of line it was. */
  let raw: unknown = {};
  /** The last line of the log that was told, and the last thing Compass said: the stream counts those. */
  let last = 0;
  let heard = 0;
  let stream: Following | null = null;
  let closed = false;
  /** The project is gone at Compass. */
  let gone = false;
  /** The approval page as it was told last, to say only what is new. */
  let told = "null";
  /** The Brief is there and could not be loaded: what comes after it waits. */
  let stuck = false;
  let unsent: Unsent[] = [...about.unsent];
  /** What went out from this page, by its id. */
  const mine = new Set<string>();

  const say = (events: LiveEvent[]) => {
    if (!closed && events.length > 0) sink.events(events);
  };

  // ---- reading ---------------------------------------------------------------------------------------------

  /** Everything after what we have. Null: the log cannot be read now. */
  async function news(): Promise<{ items: Item[]; last: number; heard: number } | Refused> {
    const got: Json[] = [];
    for (let after: number | null = last; after !== null; ) {
      const reply = await read(`${path}/history?after=${after}&limit=200`);
      if (!reply.ok) return reply;
      const page = object(reply.data);
      got.push(...rows(page.items));
      after = number(page.next_after_idx);
    }
    const most = (name: string, before: number) =>
      got.reduce((n, i) => Math.max(n, number(i[name]) ?? 0), before);
    return { items: got.map(itemOf), last: most("idx", last), heard: most("seq", heard) };
  }

  /** One version of the Brief, as data and as a page; both have to be the same one. */
  async function load(version: number) {
    const [data, page] = await Promise.all([
      read(`${path}/brief?version=${version}`),
      read(`${path}/brief/view?version=${version}`),
    ]);
    if (!data.ok || !page.ok) return null;
    const doc = briefDoc(data.data, page.data, about.title);
    return doc?.version === version ? { doc, raw: data.data } : null;
  }

  /**
   * The approval page of the complete package. An older conversation has none (404, or not ready).
   * Undefined: it could not be asked for.
   */
  async function loadPackage() {
    const reply = await read(`${path}/package`);
    if (reply.ok) return packageView(reply.data);
    return reply.status === 404 ? null : undefined;
  }

  async function catchUp(): Promise<Refused | null> {
    const got = await news();
    if ("ok" in got) {
      if (got.code === "not_found" && !gone) {
        gone = true;
        stream?.close();
        const why = { code: "not_found", text: got.text, retry: false };
        say([{ at: Date.now(), type: "work.failed", work: "reading_idea", ...why }]);
      }
      return got;
    }
    const version = story.wants(got.items);
    const loaded = version === null ? null : await load(version);
    // every change of the Brief, and every touch on the page, can change the approval page
    const has = got.items.length > 0 && (version !== null || story.version > 0);
    const found = has ? await loadPackage() : undefined;
    if (version !== null && (!loaded || found === undefined)) {
      if (!stuck) {
        stuck = true;
        const why = {
          code: "agent_down",
          text: "Your Brief is written, but it could not be loaded.",
          retry: true,
        };
        say([{ at: Date.now(), type: "work.failed", work: "writing_brief", ...why }]);
      }
      return null;
    }
    if (loaded) raw = loaded.raw;
    last = got.last;
    heard = got.heard;
    if (found !== undefined) story.packaged = found !== null;
    const events = story.tell(got.items, loaded?.doc ?? null);
    const now = found === undefined ? told : JSON.stringify(found);
    if (found !== undefined && now !== told) {
      told = now;
      events.push({ at: Date.now(), type: "package.ready", package: found });
    }
    say(events);
    return null;
  }

  let reading: Promise<Refused | null> | null = null;
  let more = false;
  /** Reads the log. Asked while it is being read, it is read once more: the end may have moved. */
  function pull(): Promise<Refused | null> {
    if (stuck || gone || closed) return Promise.resolve(null);
    if (reading) {
      more = true;
      return reading;
    }
    reading = (async () => {
      let result: Refused | null;
      do {
        more = false;
        result = await catchUp();
      } while (more && !stuck && !gone && !closed);
      return result;
    })().finally(() => {
      reading = null;
    });
    return reading;
  }

  // ---- sending ---------------------------------------------------------------------------------------------

  const keepUnsent = (list: Unsent[]) => {
    unsent = list;
    about.keep({ unsent });
  };
  const arrived = (id: string) => {
    if (unsent.some((u) => u.id === id)) keepUnsent(unsent.filter((u) => u.id !== id));
  };

  /** One thing after the other, in the order the person did them. */
  let line: Promise<unknown> = Promise.resolve();
  function inLine<T>(work: () => Promise<T>): Promise<T> {
    const mine = line.then(work);
    line = mine.catch(() => {});
    return mine;
  }

  /**
   * Gives Compass one event and waits until it has dealt with it. When nobody knows whether it arrived, the log
   * is read first, and then the same event goes out once more: a repeat waits for Compass and changes nothing.
   */
  async function deliver({ id, event }: Unsent): Promise<Refused | null> {
    mine.add(id);
    const post = () =>
      ask("POST", `${path}/events`, { body: { ...event, event_id: id }, timeoutMs: TURN_MS });
    let reply = await post();
    if (!reply.ok && reply.unsure) {
      await pause(1500);
      await pull();
      if (!story.isOver(id)) reply = await post();
    }
    if (!reply.ok && !story.isOver(id)) {
      // the log says it too, and then the page does
      if (reply.code === "not_found") await pull();
      return reply;
    }
    arrived(id);
    await pull();
    // Compass took it and has nothing to say about it
    say(story.over(id, Date.now()));
    return null;
  }

  /** Shown at once, sent in its turn. What goes wrong is said on the page, with a way to try again. */
  function doNow(id: string, event: Json): SendResult {
    const at = Date.now();
    mine.add(id);
    say(story.begin({ out: false, type: text(event.type), turn: id, payload: event, at }));
    keepUnsent([...unsent, { id, event }]);
    void inLine(() => bring({ id, event }));
    return OK;
  }

  async function bring(what: Unsent): Promise<void> {
    const reply = await deliver(what);
    if (!reply) return;
    // refused for good: the same again would be refused again
    const retry = reply.unsure || reply.status === 429 || reply.status >= 500;
    if (!retry) arrived(what.id);
    if (reply.code !== "not_found")
      say(story.fail(what.id, Date.now(), { code: reply.code, text: reply.text, retry }));
  }

  /** The place where it was asked waits for the answer, and says itself what went wrong. */
  async function askFor(id: string, event: Json): Promise<SendResult> {
    const busy = story.version > 0 && !story.working;
    const work = "updating_brief" as const;
    if (busy) say([{ at: Date.now(), type: "work.started", work, usual: [5, 20] }]);
    const reply = await inLine(() => deliver({ id, event }));
    if (busy) say([{ at: Date.now(), type: "work.finished", work }]);
    if (reply) return no(reply);
    const problem = story.problems.get(id);
    return problem ? { ok: false, code: "refused", text: problem } : OK;
  }

  const sendIdea = () => doNow("idea", { type: "user_message", text: about.idea });

  function send(command: StudioCommand): Promise<SendResult> | null {
    if (gone) return null;
    if (command.type === "retry") return retry();
    if (command.type === "approve")
      return command.gate === "brief" && !story.approved
        ? inLine(() => approve(command.version, command.hash))
        : null;
    const what = story.eventOf(command, raw);
    if (!what) return null;
    if (typeof what === "string") return Promise.resolve({ ok: false, code: "refused", text: what });
    const { id = newId(), event } = what;
    switch (command.type) {
      case "send_answers":
      case "say":
      case "undo":
        return Promise.resolve(doNow(id, event));
      case "decide_assumption":
        return command.decision === "keep" ? Promise.resolve(doNow(id, event)) : askFor(id, event);
      default:
        return askFor(id, event);
    }
  }

  /** Compass is busy with one thing at a time; a known event is answered when it is free, and does nothing. */
  async function untilFree(): Promise<Refused | null> {
    const event = { type: "user_message", text: about.idea, event_id: "idea" };
    const reply = await ask("POST", `${path}/events`, { body: event, timeoutMs: TURN_MS });
    return reply.ok ? null : reply;
  }

  const LOST = { code: "interrupted", text: "Mobigen was started again in the middle of it.", retry: true };

  function retry(): Promise<SendResult> | null {
    if (stuck) {
      stuck = false;
      const work = "writing_brief" as const;
      say([{ at: Date.now(), type: "work.started", work, usual: [1, 5] }]);
      return pull().then(() => {
        if (!stuck) say([{ at: Date.now(), type: "work.finished", work }]);
        return OK;
      });
    }
    const { failed } = story;
    if (!failed) return null;
    const waits = unsent.find((u) => u.id === failed.turn);
    if (waits) {
      say(story.again(failed.turn, Date.now()));
      void inLine(() => bring(waits));
      return Promise.resolve(OK);
    }
    // Compass had it and could not do it: the same id would only be answered with "I know that one"
    const [, name = failed.turn, times = "0"] = failed.turn.match(/^(.*)\.r(\d+)$/) ?? [];
    return Promise.resolve(doNow(`${name}.r${Number(times) + 1}`, failed.sent));
  }

  /** Sent once. Whatever happens on the way, the answer is what Compass's log says. */
  async function approve(version: number, hash: string): Promise<SendResult> {
    const id = newId();
    // with a complete package the yes names every part; an older Brief is approved as before
    const event = story.packaged
      ? {
          type: "gate_decision",
          decision: "approve",
          version,
          brief_hash: hash,
          section_hashes: story.sectionHashes,
        }
      : { type: "approve_all", version, brief_hash: hash };
    story.begin({ out: false, type: event.type, turn: id, payload: event, at: Date.now() });
    const reply = await ask("POST", `${path}/gate`, { body: { ...event, event_id: id }, timeoutMs: TURN_MS });
    if (!reply.ok && reply.unsure) await untilFree();
    const unread = await pull();
    if (story.isOver(id)) return OK;
    if (unread)
      return no(
        unread,
        "The connection was lost, so we do not know whether your approval arrived. The page shows it as soon as the connection is back.",
      );
    if (!reply.ok && reply.status !== 409) {
      story.over(id, Date.now());
      return no(reply, "Your approval did not arrive, so nothing is approved yet. Please press it again.");
    }
    const refused = story.over(id, Date.now());
    say(refused);
    return refused.length > 0
      ? OK
      : {
          ok: false,
          code: "refused",
          text: "Your approval was not taken. Please look at the Brief and try again.",
        };
  }

  function attach(file: File): Promise<SendResult> {
    if (story.approved)
      return Promise.resolve({
        ok: false,
        code: "refused",
        text: "Your Brief is approved, so nothing can be added to it any more.",
      });
    if (file.size > LARGEST_FILE)
      return Promise.resolve({
        ok: false,
        code: "too_large",
        text: "That file is larger than 15 MB. Please choose a smaller one.",
      });
    return inLine(async () => {
      const form = new FormData();
      form.set("file", file);
      const before = new Set(story.problems.keys());
      files.push(file.name);
      const reply = await ask("POST", `${path}/uploads`, { form, timeoutMs: TURN_MS });
      if (!reply.ok && !reply.unsure) files.pop();
      about.keep({ files: [...files] });
      await pull();
      if (!reply.ok) return no(reply);
      const problem = [...story.problems].find(([id]) => !before.has(id))?.[1];
      return problem ? { ok: false, code: "refused", text: problem } : OK;
    });
  }

  // ---- the beginning ---------------------------------------------------------------------------------------

  /** Reads what there is, sends what never left, and follows from there. */
  async function open(): Promise<void> {
    sink.link("connecting");
    for (let wait = 1000; !closed; wait = Math.min(wait * 2, 30_000)) {
      const unread = await pull();
      if (gone || closed) return;
      if (!unread) break;
      sink.link(wait > 4000 ? "offline" : "reconnecting");
      await pause(wait);
    }
    if (closed) return;
    stream = follow({
      path: `${path}/stream`,
      after: heard,
      // what belongs together comes together: the log is read once for all of it
      event: () => void pause(30).then(pull),
      link: sink.link,
    });
    const waiting = story.unfinished(mine);
    for (const what of about.unsent) {
      // it had arrived: only the page was closed too early to hear of it
      if (story.isOver(what.id)) arrived(what.id);
      else {
        const { id, event } = what;
        say(story.begin({ out: false, type: text(event.type), turn: id, payload: event, at: Date.now() }));
        void inLine(() => bring(what));
      }
    }
    if (!story.begun) sendIdea();
    // Compass may still be at it, or it was started again and has forgotten: when it is free we know
    if (waiting)
      void inLine(async () => {
        if (await untilFree()) return;
        await pull();
        say(story.settle(Date.now(), LOST));
      });
  }
  void open();

  return {
    send,
    attach,
    async document() {
      const reply = await read(`${path}/package/document`);
      return reply.ok ? text(object(reply.data).markdown) || null : null;
    },
    close() {
      closed = true;
      stream?.close();
    },
  };
}
