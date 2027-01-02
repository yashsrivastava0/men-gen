import { type Answer, Feed, type Json, NOT_FOUND, ok, Played, pause, savedAnswer } from "./played";

interface Said {
  seq: number;
  type: string;
  [more: string]: unknown;
}

/** So many events are said at once, then there is a little pause. */
const TOGETHER = 6;

/** One run: saved events, said one after the other as if it were happening now. */
class Run {
  readonly feed: Feed;
  readonly id: string;
  private events: Said[];
  /** Somebody or something ended it before its time. */
  over = false;

  constructor(id: string, events: Said[], ends: (type: string) => boolean) {
    this.id = id;
    this.events = events;
    this.feed = new Feed(ends);
  }

  /** Says everything up to this event. `pace`: the pause between a few of them. */
  async play(upTo: number, pace: () => number): Promise<void> {
    let n = 0;
    for (const e of this.events) {
      if (e.seq <= this.feed.last || e.seq > upTo) continue;
      if (n++ % TOGETHER === 0) await pause(pace());
      if (this.over) return;
      this.say(e);
    }
  }
  say(e: Omit<Said, "seq"> & { seq?: number }): void {
    const seq = e.seq ?? this.feed.last + 1;
    const now = new Date().toISOString();
    this.feed.say(seq, e.type as string, { ...e, seq, at: now, ts: now, run_id: this.id });
  }
}

const RESEARCH = savedAnswer<{ events: Said[]; result: Json }>(
  "saved/research-run",
  new URL("./", import.meta.url),
);

/** Research, playing the recorded run of its offline test app about a small yoga studio. */
/** Where Spec says that the approved book lies. */
export const BOOK = "/work/mobigen/agents/spec/.runtime/runs/run_1/book";

export class Research extends Played {
  /** The pause between a few events. */
  pace = 40;
  /** It ends like this the next time, after some of the work is done. */
  failsWith: string | null = null;
  private runs = new Map<string, Run & { hash?: unknown; status?: string }>();

  feed = (path: string) => (path.endsWith("/events") ? (this.runAt(path)?.feed ?? null) : null);
  protected feeds = () => [...this.runs.values()].map((r) => r.feed);
  private runAt = (path: string) => this.runs.get(path.split("/")[4] ?? "");

  answer(method: string, path: string, body: Json): Answer {
    if (path === "/api/health") return ok({ ready: true });
    if (path === "/v1/research/runs" && method === "POST") return this.begin(body);
    const run = this.runAt(path);
    if (!run) return NOT_FOUND;
    if (path.endsWith("/skip")) {
      run.over = true;
      if (!run.status) run.say({ type: "run.skipped", detail: { elapsed_s: 4 } });
      run.status = "skipped";
      return ok({}, 202);
    }
    if (path.endsWith("/result")) {
      if (!run.status) return { status: 409, body: { code: "conflict", message: "still running" } };
      // nobody saved a run that was stopped: it says no more than its events did
      const found = run.status === "skipped" ? {} : RESEARCH.result;
      return ok({ ...found, status: run.status, brief_hash: run.hash });
    }
    return ok({ status: run.status ?? "running", last_seq: run.feed.last });
  }

  private begin(body: Json): Answer {
    const { export: head } = body.brief_export as { export: Json };
    const id = `rrn_${this.runs.size + 1}`;
    const run: Run & { hash?: unknown; status?: string } = new Run(id, RESEARCH.events, (type) =>
      /^run\.(finished|skipped|failed)$/.test(type),
    );
    run.hash = head.brief_hash;
    this.runs.set(id, run);
    const code = this.failsWith;
    this.failsWith = null;
    const end = RESEARCH.events.at(-1)?.seq ?? 0;
    void run
      .play(code ? 60 : end, () => this.pace)
      .then(() => {
        if (run.over) return;
        if (code) run.say({ type: "run.failed", detail: { code } });
        else run.status = "complete";
      });
    return ok({ run_id: id, status: "queued" }, 201);
  }
}

const FOLDER = "spec-run-3";
const EVENTS = savedAnswer<Said[]>(`${FOLDER}/events`);
const VIEWS: Record<string, unknown> = Object.fromEntries(
  ["g15", "g2", "graph", "data"].map((name) => [name, savedAnswer(`${FOLDER}/view-${name}`)]),
);
const TREE = savedAnswer<{ files: { path: string }[] }>(`${FOLDER}/pack-tree`);
/**
 * Of the files of the plan only the first was saved. An area's own file is written here as Spec writes it, from
 * the saved list of screens ("detail" and "form" are in the titles, every other screen is a list); of the
 * others there is only the name.
 */
function planFile(path: string): Answer {
  if (!TREE.files.some((f) => f.path === path)) return NOT_FOUND;
  if (path === "INDEX.md") return ok(savedAnswer<string>(`${FOLDER}/pack-file`));
  const area = ["Main", "Account and help"][Number(/^modules\/MOD-S00(\d)/.exec(path)?.[1]) - 1];
  if (!area) return ok(`# ${path}\n`);
  const { inventory } = VIEWS.g15 as { inventory: { id: string; title: string; module: string }[] };
  const screens = inventory
    .filter((i) => i.module === area)
    .map((i) => `- ${i.id} ${i.title} (${/: (detail|form)$/.exec(i.title)?.[1] ?? "list"})`);
  return ok([`# ${area}`, "entities:", "screens:", ...screens, ""].join("\n"));
}
/** Where the saved run waited for the person: what can wait, and the approval. */
const ASKS_WHAT_WAITS = 30;
const ASKS_FOR_YES = 94;

/** Spec, playing a saved practice run about a large app: it stops twice to ask. */
export class Spec extends Played {
  pace = 40;
  private run: Run | null = null;
  private status = "running";
  /** The plan's fingerprint. A plan that was written again has another one. */
  hash = String((VIEWS.g2 as Json).content_hash);
  private approvedHash: string | null = null;

  feed = (path: string) => (path.endsWith("/events") ? (this.run?.feed ?? null) : null);
  protected feeds = () => (this.run ? [this.run.feed] : []);

  /** The plan changes without the page knowing. */
  writeAgain(): void {
    this.hash = this.hash.replace(/^.{8}/, "0123abcd");
  }

  answer(method: string, path: string, body: Json, query: URLSearchParams): Answer {
    if (path === "/api/health") return ok({ mode: "offline_only" });
    if (path === "/api/inputs/upload") return ok({ id: "upload-1" }, 201);
    if (path === "/api/runs" && method === "POST") return this.begin();
    const { run } = this;
    if (!run || path.split("/")[3] !== run.id) return NOT_FOUND;
    const at = path.split("/").slice(4).join("/");
    if (at === "") return ok(this.snapshot(run));
    if (at === "pack/tree") return ok(TREE);
    if (at === "pack/file") return planFile(query.get("path") ?? "");
    if (at === "g15" && method === "POST") {
      this.go(run, ASKS_FOR_YES, "awaiting_g2");
      return ok({ recorded: true });
    }
    if (at === "g2" && method === "POST") return this.approve(run, body);
    const view = /^views\/(\w+)$/.exec(at)?.[1] ?? "";
    if (view === "g2") return ok({ ...(VIEWS.g2 as Json), content_hash: this.hash });
    return view in VIEWS ? ok(VIEWS[view]) : NOT_FOUND;
  }

  private snapshot = (run: Run) => ({
    run_id: run.id,
    status: this.status,
    last_seq: run.feed.last,
    partial_reason: null,
    gates: { g15: this.status === "paused_g15" ? "open" : "closed" },
    content_hash: this.hash,
    approved_hash: this.approvedHash,
  });

  private begin(): Answer {
    this.run = new Run("run_1", EVENTS, (type) => /^run\.(finished|partial|failed)$/.test(type));
    this.go(this.run, ASKS_WHAT_WAITS, "paused_g15");
    return ok({ run_id: "run_1" }, 202);
  }

  private go(run: Run, upTo: number, then: string): void {
    this.status = "running";
    void run
      .play(upTo, () => this.pace)
      .then(() => {
        this.status = then;
      });
  }

  private approve(run: Run, body: Json): Answer {
    if (this.status !== "awaiting_g2") return { status: 409, body: savedAnswer(`${FOLDER}/g2-twice`) };
    if (body.content_hash !== this.hash) {
      const { error } = savedAnswer<{ error: Json }>(`${FOLDER}/g2-stale`);
      return { status: 409, body: { error: { ...error, content_hash: this.hash } } };
    }
    this.approvedHash = this.hash;
    this.status = "approved";
    run.say({ type: "gate.closed", step: null, data: { gate: "g2", decision: "approved" } });
    run.say({
      type: "run.finished",
      step: null,
      data: { status: "approved", content_hash: this.hash, book: BOOK, offline: false },
    });
    return ok({ status: "approved", content_hash: this.hash });
  }
}
