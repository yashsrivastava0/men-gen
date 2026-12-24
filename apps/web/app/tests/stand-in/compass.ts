import { type Answer, Feed, type Json, NOT_FOUND, ok, Played, pause, savedAnswer } from "./played";

interface Saved {
  direction: "in" | "out";
  type: string;
  event_id: string | null;
  turn_id: string | null;
  payload: Json;
}
type Line = Saved & { idx: number; seq: number | null; at: string };

const FOLDER = "compass-small-bakery";
/** The idea this conversation was about. */
export const IDEA = "An app for my bakery in Pune so customers can order custom cakes and pick them up";

const SAID = savedAnswer<{ items: Saved[] }>(`${FOLDER}/history-approved`).items.filter(
  (i) => i.direction === "out",
);
const turn = (id: RegExp) => SAID.filter((i) => id.test(i.turn_id ?? ""));
const WELCOME = SAID.filter((i) => i.turn_id === null);
const UNDERSTOOD = turn(/^p1-idea$/);
const QUESTIONS = turn(/^int_/);
const AFTER_ANSWERS = [1, 2, 3, 4, 5].map((n) => turn(new RegExp(`^p1-a${n}$`)));
/** Approving version 9 settled what was assumed and gave version 10; approving that one gave 11, approved. */
const AFTER_APPROVAL: Record<number, Saved[]> = { 9: turn(/^p1-ok$/), 10: turn(/^again-/) };

/** The Brief of the versions a page can see: the data and the page of it. */
const BRIEFS: Record<number, { hash: string; data: Json; page: Json }> = (() => {
  const data = savedAnswer(`${FOLDER}/brief-approved`);
  const page = savedAnswer(`${FOLDER}/view-approved`);
  const hashOf = (version: number) =>
    String(SAID.find((i) => i.type === "brief_ready" && i.payload.version === version)?.payload.brief_hash);
  const between = hashOf(10);
  return {
    9: {
      hash: hashOf(9),
      data: savedAnswer(`${FOLDER}/06-brief`),
      page: savedAnswer(`${FOLDER}/07-view`),
    },
    // nobody saved version 10; it says the same as 11, before the approval
    10: {
      hash: between,
      data: { ...data, version: 10, _hash: between },
      page: {
        ...page,
        brief_hash: between,
        header: { ...(page.header as Json), version: 10, status: "in_review", status_label: "In review" },
      },
    },
    11: { hash: hashOf(11), data, page },
  };
})();

/** Compass, playing one saved conversation: whatever is answered, the next saved question comes. */
export class Compass extends Played {
  readonly session = "ses_01MAHDYN9YC29GBCP5WWBMCRTR";
  /** How long it thinks about something. */
  thinks = 150;
  private log: Line[] = [];
  private stream = new Feed();
  private known = new Map<string, Promise<void>>();
  private answered = 0;
  private version = 0;
  approved = false;
  /** The complete package of every version, when a test gives one; without it there is none (404). */
  package: Json | null = null;
  /** One thing after the other, as the real one does. */
  private line: Promise<void> = Promise.resolve();

  constructor() {
    super();
    for (const item of WELCOME) this.write(item, null);
  }

  feed = (path: string) => (path.endsWith("/stream") ? this.stream : null);
  protected feeds = () => [this.stream];

  async answer(method: string, path: string, body: Json, query: URLSearchParams): Promise<Answer> {
    if (path === "/healthz") return ok({ status: "ok" });
    if (path === "/v1/compass/sessions" && method === "POST") return ok({ id: this.session }, 201);
    const at = path.replace(`/v1/compass/sessions/${this.session}`, "");
    if (at === path) return NOT_FOUND;
    if (method === "POST") {
      if (at === "/events") return this.event(body);
      if (at === "/gate") return this.gate(body);
      return NOT_FOUND;
    }
    const wanted = BRIEFS[Number(query.get("version"))];
    if (at === "/history") return ok(this.history(Number(query.get("after")), Number(query.get("limit"))));
    if (at === "/package" && this.package)
      return ok({ ...this.package, version: Number(query.get("version")) });
    if (at === "/package/document") return ok({ markdown: "# Bakery" });
    if (at === "/brief" && wanted) return ok(this.package ? { ...wanted.data, package: {} } : wanted.data);
    if (at === "/brief/view" && wanted) return ok(wanted.page);
    if (at === "/export") return ok(savedAnswer(`${FOLDER}/${this.approved ? "export" : "14-export"}`));
    return NOT_FOUND;
  }

  private history(after: number, limit: number) {
    const items = this.log.filter((i) => i.idx > after).slice(0, limit);
    const last = items.at(-1)?.idx ?? after;
    return { items, next_after_idx: last < this.log.length ? last : null };
  }

  private write(item: Saved, turnId: string | null): void {
    const out = item.direction === "out";
    const seq = out ? this.stream.last + 1 : null;
    const idx = this.log.length + 1;
    this.log.push({ ...item, turn_id: turnId, idx, seq, at: new Date().toISOString() });
    if (item.payload.version && item.type === "brief_ready") this.version = Number(item.payload.version);
    if (item.type === "brief_approved") this.approved = true;
    // the stream only says that there is something new
    if (seq !== null) this.stream.say(seq, item.type, item.payload);
  }
  private receive(id: string, type: string, payload: Json): void {
    this.write({ direction: "in", type, event_id: id, turn_id: null, payload: { type, ...payload } }, null);
  }

  /** The same id twice is the same thing: it is waited for, and nothing happens again. */
  private async event(body: Json): Promise<Answer> {
    const id = String(body.event_id);
    const before = this.known.get(id);
    const done = before ?? this.line.then(() => this.take(id, body));
    if (!before) {
      this.known.set(id, done);
      this.line = done;
    }
    await done;
    return ok({ accepted: true, duplicate: Boolean(before), events: [] });
  }

  private async take(id: string, body: Json): Promise<void> {
    const type = String(body.type);
    this.receive(id, type, body);
    if (type === "command") return;
    await pause(this.thinks);
    if (type === "batch_answer") {
      // "decide the rest": no more questions, the Brief comes
      if (body.decide_rest === true) this.answered = AFTER_ANSWERS.length - 1;
      for (const item of AFTER_ANSWERS[this.answered++] ?? []) this.write(item, id);
    } else if (
      type === "user_message" &&
      this.answered === 0 &&
      !this.log.some((i) => i.type === "playback")
    ) {
      for (const item of UNDERSTOOD) this.write(item, id);
      // it prepares the questions in a turn of its own
      const own = "int_1";
      this.line = this.line.then(async () => {
        this.receive(own, "command", { event_id: own, name: "prepare_questions" });
        await pause(this.thinks);
        for (const item of QUESTIONS) this.write(item, own);
      });
    }
  }

  private async gate(body: Json): Promise<Answer> {
    const { event_id, type, version, brief_hash } = body;
    this.receive(String(event_id), String(type), body);
    if (version !== this.version || brief_hash !== BRIEFS[this.version]?.hash)
      return { status: 409, body: savedAnswer(`${FOLDER}/12-gate-stale`) };
    await pause(this.thinks);
    for (const item of AFTER_APPROVAL[this.version] ?? []) this.write(item, String(event_id));
    return ok({ accepted: this.approved, version: this.version, brief_hash: BRIEFS[this.version]?.hash });
  }
}
