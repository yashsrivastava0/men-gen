import type {
  AnswerRecord,
  Approval,
  BriefDoc,
  CardGroup,
  SizeId,
  SoFarRow,
  StudioCommand,
  UnderstoodItem,
  WorkKind,
} from "../types";
import { SIZES, spanText, USUAL } from "../wording";
import type { LiveEvent } from "./agent";
import { newValue } from "./compass-brief";
import { type Asked, askedCard, askedGroups, decided, recordOf, toCompass } from "./compass-cards";
import {
  languages,
  plain,
  readingWords,
  sourceFrom,
  topicLabel,
  topicPath,
  valueWords,
} from "./compass-words";
import { capital, type Json, number, object, rows, text, texts, time } from "./json";

/*
 * What happens in a conversation with Compass, told as the events of the project. Compass keeps a log of both
 * sides: each thing the person did (an event with an id), and what Compass answered to it (a turn). Pure: it
 * gets the log in order and remembers what was told (tests/unit/live-compass-story.test.ts).
 */

/** One line of Compass's log. */
export interface Item {
  /** What Compass said; otherwise what the person did. */
  out: boolean;
  type: string;
  /** The person's event it is, or answers. */
  turn: string;
  payload: Json;
  at: number;
}

export function itemOf(x: unknown): Item {
  const o = object(x);
  const payload = object(o.payload);
  const out = o.direction === "out";
  return {
    out,
    type: text(o.type) || text(payload.type),
    turn: text(out ? o.turn_id : o.event_id),
    payload,
    at: time(o.at),
  };
}

const COMMANDS: Record<SizeId, string> = {
  small: "budget_quick",
  medium: "budget_standard",
  large: "budget_thorough",
};
const sizeOf = (command: unknown): SizeId | undefined =>
  (Object.keys(COMMANDS) as SizeId[]).find((size) => COMMANDS[size] === command);

type Kind =
  | "size"
  | "idea"
  | "message"
  /** A correction of what we understood from the idea. */
  | "correction"
  | "answers"
  | "edit_answer"
  | "edit_row"
  | "keep"
  | "change"
  | "undo"
  | "look_more"
  | "package"
  | "source"
  | "approval"
  | "other";

interface Turn {
  kind: Kind;
  /** What was sent, to send it again. */
  sent: Json;
  work: WorkKind | null;
  /** Compass has said what there is to say about it. */
  over: boolean;
  /** Corrections, and what stood there before. */
  item?: UnderstoodItem;
  /** Assumptions: kept, or in the person's own words. */
  about?: { id: string; decision: "keep" | "change"; value?: string };
}

/** Questions that are answered together, as the page knows them. */
interface Shown {
  id: string;
  /** Compass's name for them. Null: one question that came alone. */
  batch: string | null;
  groups: CardGroup[];
  asked: Asked[];
  closing: boolean;
  /** The questions about the look: extra, they do not count. */
  look: boolean;
  sent: boolean;
}

/**
 * The line of "Your app so far" an answer goes on: those about one named thing share it; every other question
 * has a line of its own, under the name its card carries (compass-cards.ts).
 */
function lineOf({ topic, card }: Asked): { id: string; label: string } {
  const shared = card.type !== "features" && !card.lookPart && topicLabel(topic) !== "";
  return { id: shared ? topic : card.id, label: card.name ?? card.question };
}

/** These say nothing a person can use, or the page says it better in its own place. */
const QUIET = new Set([
  "picked_up",
  "assumed",
  "assumption_accepted",
  "assumptions_all_accepted",
  "assumption_settled",
  "change_failed",
  "finish_defaults",
  "gate_blocked",
  "paused",
  "paused_resumed",
  "resumed_recap",
  "speaking_as",
  "structure_band_set",
  "structure_ready",
  "structure_redrafted",
]);
const TONE: Record<string, "warn" | "error"> = { warning: "warn", error: "error" };

/** Kept as records in Compass: a few words cannot replace them, but Compass can read a sentence about them. */
const RECORDS = new Set(["apps.list", "roles.list", "scope.features"]);

/** A remark about one line of the page. Compass reads the words; we find them again in its log. */
const ABOUT = /^About “(.{1,300}?)”: (.+)$/s;

/** An event sent again after Compass failed on it: "a.BAT-001.r2". */
const AGAIN = /\.r\d+$/;

const siteName = (url: string) => url.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "") || url;

const BRIEF_NEXT = "Now I'm writing your Brief: what the app is for, who uses it and what it does.";

export class CompassStory {
  /** The Brief as the page has it. */
  doc: BriefDoc | null = null;
  /** The newest version there is, and its fingerprint: an approval names both. */
  version = 0;
  hash = "";
  approved: Approval | null = null;
  /** The last work Compass could not finish, until it is asked again. */
  failed: { turn: string; sent: Json } | null = null;

  /** What could not be done, for the place where it was asked for: a line that did not change, a link. */
  readonly problems = new Map<string, string>();

  private turns = new Map<string, Turn>();
  /** What Compass works on, or will: it does one thing after the other. */
  private works = new Map<string, WorkKind>();
  /** The last thing the person did that has no answer yet, in Compass's log. */
  private unanswered: string | null = null;

  private size: SizeId | null = null;
  private understood: UnderstoodItem[] = [];
  private unclear: string[] = [];
  private shown = new Map<string, Shown>();
  private asked = new Map<string, Asked>();
  private answers = new Map<string, AnswerRecord>();
  private handed = false;
  /** Changes of the Brief that can be taken back. */
  private changes = 0;
  private title: string;

  constructor(
    title: string,
    /** Names of the files given, in order: Compass's log does not have them. */
    private readonly files: readonly string[] = [],
  ) {
    this.title = title;
  }

  // ---- what the page asks ----------------------------------------------------------------------------------

  /** The version of the Brief that is needed to tell this, when it is not the one we have. */
  wants(items: readonly Item[]): number | null {
    let ready = this.version > 0;
    let wanted: number | null = null;
    for (const { out, type, payload } of items) {
      if (!out) continue;
      if (type === "brief_ready") {
        ready = true;
        const same = payload.version === this.doc?.version && payload.brief_hash === this.doc?.hash;
        wanted = same ? null : number(payload.version);
      } else if (type === "brief_patch" && ready) wanted = number(payload.to_version);
    }
    return wanted;
  }

  /** The turns that wait for an answer of Compass, the oldest first. */
  get waiting(): string[] {
    return [...this.turns].filter(([, t]) => !t.over).map(([id]) => id);
  }

  isOver(turn: string): boolean {
    return this.turns.get(turn)?.over ?? false;
  }

  /** Something is under way that was not sent from this page: Compass works on it, or has forgotten it. */
  unfinished(mine: ReadonlySet<string>): boolean {
    return [...this.turns].some(
      ([id, t]) => !mine.has(id) && (this.works.has(id) || (t.kind === "source" && !t.over)),
    );
  }

  /** What Compass has of the beginning. */
  get begun(): { size: boolean; idea: boolean } {
    return { size: this.size !== null, idea: [...this.turns.values()].some((t) => t.kind === "idea") };
  }

  /** Compass still has something to do, or its next questions are on their way. */
  get working(): boolean {
    return this.works.size > 0;
  }

  // ---- what the person did ---------------------------------------------------------------------------------

  /** What to send to Compass. A string is why it cannot be sent; null: nothing to do with Compass. */
  eventOf(command: StudioCommand, raw: unknown): { id?: string; event: Json } | string | null {
    if (this.approved) return null;
    switch (command.type) {
      case "correct": {
        const value = command.value.trim();
        // a list of kinds of users or features is not replaced by a few words; Compass reads them as a remark
        if (RECORDS.has(command.id))
          return { event: { type: "user_message", text: `${topicLabel(command.id)}: ${value}` } };
        const path = topicPath(command.id);
        return { event: { type: "brief_edit", item_id: path, value: newValue(raw, path, value) } };
      }
      case "send_answers": {
        const shown = this.shown.get(command.batchId);
        if (!shown || shown.sent) return "These answers were sent already.";
        const answers = shown.asked.map((a) => ({
          card_id: a.card.id,
          ...toCompass(a, command.answers[a.card.id]),
        }));
        const id = `a.${shown.id}`;
        if (shown.batch === null) return { id, event: alone(answers[0]) };
        // "Decide the rest" leaves out what the person left blank: Compass decides it, and lists it in the Brief
        const given = command.decideRest
          ? answers.filter((a) => a.action === "answer" || a.action === "none")
          : answers;
        return {
          id,
          event: {
            type: "batch_answer",
            batch_id: shown.batch,
            answers: given,
            decide_rest: command.decideRest === true,
          },
        };
      }
      case "change_answer": {
        const asked = this.asked.get(command.cardId);
        if (!asked) return null;
        const answer = command.answer.kind === "decide" ? decided(asked) : command.answer;
        const { action, value, custom_text, strength } = toCompass(asked, answer ?? undefined);
        if (action !== "answer") return "Please say what should stand there instead.";
        const firm = strength ? { strength } : {};
        return { event: { type: "answer_edit", card_id: command.cardId, value, custom_text, ...firm } };
      }
      case "say": {
        const words = command.text.trim();
        return {
          event: {
            type: "user_message",
            text: command.about ? `About “${command.about}”: ${words}` : words,
          },
        };
      }
      case "add_link":
        return { event: { type: "link_added", url: command.url } };
      case "look_more":
        return { event: { type: "look_more", card_id: command.cardId } };
      case "package_action":
        return { event: { type: "package_action", ...command.action } };
      case "edit_row":
        return {
          event: {
            type: "brief_edit",
            item_id: command.rowId,
            value: newValue(raw, command.rowId, command.value),
          },
        };
      case "decide_assumption": {
        const { id, decision, value = "" } = command;
        if (decision === "keep")
          return { event: { type: "assumption_decision", id, decision: "accept", value: null } };
        if (!value.trim()) return "Please say how it should be.";
        const slot = text(rows(object(raw).assumptions).find((a) => a.id === id)?.slot_id);
        return {
          event: {
            type: "assumption_decision",
            id,
            decision: "change",
            value: newValue(raw, topicPath(slot), value),
          },
        };
      }
      case "undo":
        return this.changes > 0
          ? { event: { type: "command", name: "undo" } }
          : "There is nothing more to take back.";
      default:
        return null;
    }
  }

  /**
   * What the person did, from Compass's log or as it is sent: the page does not wait for the log to show it.
   * The second time the same event is met it says nothing.
   */
  begin({ type, turn, payload, at }: Item): LiveEvent[] {
    if (!turn || this.turns.has(turn)) return [];
    const before = this.turns.get(turn.replace(AGAIN, ""));
    if (before) {
      // the same once more, because Compass failed on it: it is in the conversation already
      this.failed = null;
      this.turns.set(turn, { ...before, sent: payload, over: false });
      return before.work ? this.start(turn, before.work, at) : [];
    }
    const know = (kind: Kind, work: WorkKind | null, more: Partial<Turn> = {}): LiveEvent[] => {
      this.turns.set(turn, { kind, work, sent: payload, over: false, ...more });
      return work ? this.start(turn, work, at) : [];
    };
    const change = this.version > 0 ? "updating_brief" : null;
    switch (type) {
      case "command": {
        const size = sizeOf(payload.name);
        if (payload.name === "undo") return know("undo", "updating_brief");
        know(size ? "size" : "other", null);
        if (!size || size === this.size) return [];
        this.size = size;
        return [{ at, type: "size.chosen", size, about: SIZES[size].about }];
      }
      case "user_message":
        return this.message(text(payload.text), at, know);
      case "batch_answer":
      case "card_answer":
      case "card_skip":
      case "card_you_decide":
        return this.answered(type, payload, at, know);
      case "answer_edit": {
        const asked = this.asked.get(text(payload.card_id));
        const work = know("edit_answer", change);
        if (!asked) return work;
        const record = recordOf(asked, payload);
        this.answers.set(record.cardId, record);
        return [{ at, type: "answer.changed", record }, this.soFar(at), ...work];
      }
      case "brief_edit": {
        const item = this.understood.find((i) => topicPath(i.id) === payload.item_id);
        // before there is a Brief, these are the lines of "Here is what I understood"
        if (change || !item) return know("edit_row", change);
        know("correction", null, { item });
        return this.correct(at, item, listed(payload.value));
      }
      case "assumption_decision": {
        const id = text(payload.id);
        const keep = payload.decision === "accept";
        const value = keep ? "" : listed(payload.value);
        const about = { id, decision: keep ? "keep" : "change", ...(value ? { value } : {}) } as const;
        const work = know(keep ? "keep" : "change", "updating_brief", { about });
        return [{ at, type: "assumption.decided", ...about }, ...work];
      }
      case "link_added":
      case "upload_added": {
        const url = text(payload.url);
        const files = [...this.turns.values()].filter((t) => t.kind === "source" && !t.sent.url).length;
        know("source", null);
        return [
          {
            at,
            type: "source.added",
            source: {
              id: turn,
              kind: url ? "link" : "file",
              name: url ? siteName(url) : (this.files[files] ?? "Your file"),
              state: "reading",
            },
          },
        ];
      }
      case "approve_all":
        return know("approval", null);
      case "look_more":
        return know("look_more", null);
      case "package_action":
        return know("package", change);
      default:
        return know("other", null);
    }
  }

  private message(
    words: string,
    at: number,
    know: (kind: Kind, work: WorkKind | null, more?: Partial<Turn>) => LiveEvent[],
  ): LiveEvent[] {
    // the first message is the idea; the project starts with it
    if (![...this.turns.values()].some((t) => t.kind === "idea")) return know("idea", "reading_idea");
    const item = this.understood.find(
      (i) => RECORDS.has(i.id) && words.startsWith(`${i.label}: `) && this.version === 0,
    );
    if (item) {
      know("correction", null, { item });
      return this.correct(at, item, words.slice(item.label.length + 2));
    }
    const [, about, rest] = words.match(ABOUT) ?? [];
    return [
      { at, type: "said", from: "you", text: rest ?? words, ...(about ? { about } : {}) },
      ...know("message", "replying"),
    ];
  }

  private correct(at: number, item: UnderstoodItem, value: string): LiveEvent[] {
    this.understood = this.understood.map((i) => (i.id === item.id ? { ...i, value, source: "you" } : i));
    return [{ at, type: "understood.corrected", id: item.id, value }, this.soFar(at)];
  }

  private answered(
    type: string,
    payload: Json,
    at: number,
    know: (kind: Kind, work: WorkKind | null) => LiveEvent[],
  ): LiveEvent[] {
    const card = text(payload.card_id);
    const shown = [...this.shown.values()].find((s) =>
      type === "batch_answer"
        ? s.batch === payload.batch_id && !s.sent
        : s.batch === null && s.asked[0]?.card.id === card,
    );
    // answered in another window already
    if (!shown || shown.sent) return know("other", null);
    shown.sent = true;
    const rest = payload.decide_rest === true;
    const given = type === "batch_answer" ? rows(payload.answers) : [{ ...payload, action: ACTION[type] }];
    const answers = shown.asked.map((a) =>
      recordOf(a, given.find((g) => g.card_id === a.card.id) ?? { action: rest ? "you_decide" : "skip" }),
    );
    for (const record of answers) this.answers.set(record.cardId, record);
    const last = rest || shown.closing;
    return [
      { at, type: "answers.sent", batchId: shown.id, answers, decidedRest: rest },
      this.soFar(at),
      ...(last ? this.handover(at, rest) : []),
      ...know("answers", last ? "writing_brief" : "planning_questions"),
    ];
  }

  private handover(at: number, rest: boolean): LiveEvent[] {
    if (this.handed) return [];
    this.handed = true;
    return [
      {
        at,
        type: "handover",
        handover: {
          to: "brief",
          done: rest
            ? "Done. I choose a usual answer for everything still open; your Brief lists each one for you to check."
            : "Thank you, that is everything I need.",
          next: BRIEF_NEXT,
          usual: `This usually takes ${spanText(USUAL.writing_brief)}.`,
          meanwhile: ["You can close this page and come back."],
        },
      },
    ];
  }

  /** "Your app so far": what the idea said, then every answer; an answer takes the place of the idea's line. */
  private soFar(at: number): LiveEvent {
    const lines = new Map<string, SoFarRow>(this.understood.map((i) => [i.id, { ...i }]));
    const left: string[] = [];
    for (const { cardId, answer, text: words, assumed } of this.answers.values()) {
      const asked = this.asked.get(cardId);
      if (!asked) continue;
      const { card } = asked;
      const { id, label } = lineOf(asked);
      if (answer.kind === "skip") {
        left.push(label);
        continue;
      }
      const picks =
        answer.kind === "picks"
          ? answer.ids.flatMap((id) => card.options.find((o) => o.id === id)?.label ?? [])
          : [];
      const own = answer.kind === "picks" && answer.text ? [answer.text] : [];
      const value =
        picks.length > 0 ? [...picks, ...own] : [card.decideAs || !assumed ? words : "Ours to choose"];
      const before = lines.get(id);
      // asked twice about the same thing: both answers count
      const all = [...new Set(before?.cardId ? [before.value, value].flat() : value)];
      lines.set(id, {
        id,
        label,
        value: all.length === 1 ? (all[0] ?? "") : all,
        source: assumed ? "assumed" : "you",
        cardId,
      });
    }
    const known = new Set([...lines.values()].map((l) => l.label));
    const open = [...new Set([...this.unclear, ...left])].filter((label) => !known.has(label));
    return { at, type: "sofar", rows: [...lines.values()], open };
  }

  // ---- work, one thing after the other -----------------------------------------------------------------------

  private start(turn: string, work: WorkKind, at: number): LiveEvent[] {
    this.works.set(turn, work);
    return this.works.size === 1 ? [{ at, type: "work.started", work, usual: USUAL[work] }] : [];
  }

  private stop(turn: string, at: number): LiveEvent[] {
    const [first] = this.works.keys();
    const work = this.works.get(turn);
    this.works.delete(turn);
    if (!work || first !== turn) return [];
    const [next] = this.works.values();
    return [
      { at, type: "work.finished", work },
      ...(next ? [{ at, type: "work.started" as const, work: next, usual: USUAL[next] }] : []),
    ];
  }

  // ---- what Compass says -------------------------------------------------------------------------------------

  /** The next part of the log. `doc`: the version of the Brief that `wants` asked for. */
  tell(items: readonly Item[], doc: BriefDoc | null): LiveEvent[] {
    const told: LiveEvent[] = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i] as Item;
      if (!item.out) {
        // Compass does one thing after the other: what came before this has had its answer
        if (this.unanswered) told.push(...this.over(this.unanswered, item.at));
        this.unanswered = item.turn;
        told.push(...this.begin(item));
        continue;
      }
      const outs = [item];
      for (let next = items[i + 1]; next?.out && next.turn === item.turn; next = items[i + 1]) {
        outs.push(next);
        i++;
      }
      // what belongs to nothing the person did is the welcome; the site has its own
      if (!item.turn) continue;
      if (this.unanswered === item.turn) this.unanswered = null;
      told.push(...this.said(item.turn, outs, doc));
    }
    return told;
  }

  /** Compass has answered, or it is certain that it will not. */
  over(id: string, at: number): LiveEvent[] {
    if (this.unanswered === id) this.unanswered = null;
    const turn = this.turns.get(id);
    if (!turn || turn.over) return [];
    turn.over = true;
    const told = this.stop(id, at);
    if (turn.kind === "message") told.push(this.unchanged(at));
    if (turn.kind === "approval" && this.isOld(turn.sent)) told.push(this.oldVersion(at));
    return told;
  }

  private unchanged = (at: number): LiveEvent => ({
    at,
    type: "said",
    from: "mobigen",
    text:
      this.version > 0
        ? "I read it. Nothing in your Brief changes."
        : "I read it. My questions stay the same.",
  });

  /** Compass could not do it, or it cannot be reached. */
  fail(id: string, at: number, why: { code: string; text: string; retry: boolean }): LiveEvent[] {
    // the questions about the idea come in a turn of Compass's own: it is the idea that is sent again
    const [first] = this.works.keys();
    const failed = this.works.has(id) || !first || !this.turns.get(first)?.over ? id : first;
    const turn = this.turns.get(failed);
    if (!turn || (turn.over && failed === id)) return [];
    turn.over = true;
    this.works.delete(failed);
    this.failed = { turn: failed, sent: turn.sent };
    return [{ at, type: "work.failed", work: turn.work ?? "replying", ...why }];
  }

  /** The same event goes out once more: nobody knows whether it arrived the first time. */
  again(id: string, at: number): LiveEvent[] {
    const turn = this.turns.get(id);
    if (!turn) return [];
    turn.over = false;
    this.failed = null;
    return turn.work ? this.start(id, turn.work, at) : [];
  }

  /** Compass is free and has said all it had to say: what still waits for it now will not come by itself. */
  settle(at: number, why: { code: string; text: string; retry: boolean }): LiveEvent[] {
    const told: LiveEvent[] = [];
    for (const id of this.waiting) {
      const kind = this.turns.get(id)?.kind;
      const lost = kind === "idea" || kind === "answers" || (kind === "message" && !this.approved);
      told.push(...(lost || this.inside(id) ? this.fail(id, at, why) : this.over(id, at)));
    }
    const [left] = this.works.keys();
    return left ? [...told, ...this.fail("", at, why)] : told;
  }

  /** A step of Compass's own, while the idea still waits for its questions. */
  private inside(id: string): boolean {
    const [first] = this.works.keys();
    return first !== undefined && first !== id && this.turns.get(first)?.over === true;
  }

  private isOld = (approval: Json) =>
    approval.version !== this.version || (this.hash !== "" && approval.brief_hash !== this.hash);

  private oldVersion = (at: number): LiveEvent => ({
    at,
    type: "approval.refused",
    gate: "brief",
    reason: "old_version",
    text: `This Brief changed after you opened it. Please look at version ${this.version} before you approve it.`,
  });

  /** Everything Compass said to one event. */
  private said(id: string, outs: readonly Item[], doc: BriefDoc | null): LiveEvent[] {
    // a question of its own ("prepare the questions") goes on with the idea
    const turn = this.turns.get(id);
    const kind = turn?.kind ?? "other";
    const at = outs.at(-1)?.at ?? Date.now();
    const has = (type: string) => outs.some((o) => o.type === type);
    const wrong = outs.find((o) => o.type === "error");
    if (wrong) {
      const { code, message } = wrong.payload;
      // said where it was asked: the rest of the project goes on
      if (turn && (kind === "look_more" || kind === "package")) {
        turn.over = true;
        this.problems.set(id, plain(message) || "That did not work. Please try again.");
        return this.finish(id, at);
      }
      return this.fail(id, at, {
        code: text(code) || "turn_failed",
        text: plain(message) || "Something went wrong on our side.",
        retry: true,
      });
    }
    // the idea was understood; the questions about it come next, in a turn of their own
    const goesOn = kind === "idea" && has("playback") && !has("question_batch") && !has("brief_ready");
    const told = goesOn ? [] : this.finish(id, at);
    if (turn) turn.over = true;

    const patches = outs.filter((o) => o.type === "brief_patch").map((o) => o.payload);
    const progress = object(outs.find((o) => o.type === "progress")?.payload);
    let version = 0;
    let hash = "";
    let replies = 0;
    for (const [i, { type, payload }] of outs.entries()) {
      switch (type) {
        case "playback":
          told.push(...this.playback(at, payload));
          break;
        case "question_batch":
        case "card": {
          const asked =
            type === "card"
              ? this.card(at, object(payload.card), progress)
              : this.questions(at, payload, progress, kind === "look_more");
          replies += asked.length;
          told.push(...asked);
          break;
        }
        case "notice": {
          const notice = this.notice(at, kind, payload);
          replies += notice.length;
          told.push(...notice);
          break;
        }
        case "assistant_message": {
          const words = readingWords(text(payload.text)) ?? plain(payload.text);
          const next = outs[i + 1];
          // "The Brief is not ready to approve yet": the page shows what is missing in its own place
          const gate = next?.type === "brief_ready" && next.payload.approvable !== true;
          if (!words || gate || kind === "approval" || patches.some((p) => plain(p.summary) === words)) break;
          replies += 1;
          told.push({ at, type: "said", from: "mobigen", text: words });
          break;
        }
        case "brief_patch":
          version = number(payload.to_version) ?? version;
          hash = "";
          break;
        case "brief_ready":
          version = number(payload.version) ?? version;
          hash = text(payload.brief_hash);
          break;
      }
    }

    if (outs.some((o) => o.payload.code === "change_failed")) {
      this.problems.set(id, "That did not fit here. You can say it in the conversation instead.");
      if (turn?.item) told.push(...this.correct(at, turn.item, turn.item.value));
    }
    if (kind === "source") {
      // when it could not read it, Compass says so and goes no further
      const read = outs.some((o) => o.type !== "assistant_message" || readingWords(text(o.payload.text)));
      if (!read) this.problems.set(id, plain(outs[0]?.payload.text));
      told.push(this.source(at, id, turn?.sent ?? {}, read ? "read" : "failed"));
    }
    // "undo" typed in the conversation is a message whose only change takes one back
    const typed = kind === "message" && patches.every((p) => p.undoable === false);
    const back = patches.length > 0 && (kind === "undo" || typed);
    if (back) this.changes = Math.max(0, this.changes - 1);
    else this.changes += patches.filter((p) => p.undoable === true).length;

    // before the first Brief Compass counts versions too, but there is nothing to show yet
    const shown = version > 0 && (this.version > 0 || has("brief_ready"));
    const brief = shown
      ? this.brief(at, version, hash, doc, () => this.summary(back ? "undo" : kind, replies))
      : [];
    told.push(...brief);
    // a message is never left without an answer, also when Compass only repeats what was there
    if (kind === "message" && replies === 0 && brief.length === 0) told.push(this.unchanged(at));
    if (kind === "approval") told.push(...this.approval(at, outs));
    return told;
  }

  /** The end of the work that these answers belong to. */
  private finish(id: string, at: number): LiveEvent[] {
    if (this.works.has(id)) return this.stop(id, at);
    const [first] = this.works.keys();
    // the questions about the idea come in a turn of Compass's own
    return first && this.turns.get(first)?.over ? this.stop(first, at) : [];
  }

  private playback(at: number, payload: Json): LiveEvent[] {
    this.understood = rows(payload.items).flatMap((i): UnderstoodItem[] => {
      const id = text(i.key);
      const value = capital(id === "locales" ? languages(plain(i.value)) : plain(i.value));
      const label = topicLabel(id) || "Also";
      return id && value ? [{ id, label, value, source: sourceFrom(i.basis) }] : [];
    });
    this.unclear = texts(payload.unclear);
    return [{ at, type: "understood", items: this.understood, unclear: this.unclear }, this.soFar(at)];
  }

  private questions(at: number, payload: Json, progress: Json, others = false): LiveEvent[] {
    const batch = text(payload.batch_id);
    let { groups, asked } = askedGroups(payload);
    if (!batch || asked.length === 0) return [];
    const open = [...this.shown.values()].find((s) => !s.sent && s.batch !== null);
    // answered in the meantime: Compass repeats the batch it still had open
    if ([...this.shown.values()].some((s) => s.batch === batch && s.sent)) return [];
    // "Show me others" may send only the card that changed: the others stay where they are
    if (others && open?.batch === batch) {
      const fresh = new Map(asked.map((a) => [a.card.id, a]));
      asked = [...open.asked.map((a) => fresh.get(a.card.id) ?? a)];
      asked.push(...[...fresh.values()].filter((a) => !open.asked.some((o) => o.card.id === a.card.id)));
      const known = new Map(asked.map((a) => [a.card.id, a.card]));
      const inOpen = new Set(open.asked.map((a) => a.card.id));
      groups = open.groups.map((g, i) => ({
        ...g,
        cards: [
          ...g.cards.map((c) => known.get(c.id) ?? c),
          ...(i === 0 ? asked.filter((a) => !inOpen.has(a.card.id)).map((a) => a.card) : []),
        ],
      }));
    }
    const same = open && JSON.stringify(open.groups) === JSON.stringify(groups);
    const shown: Shown = {
      // other questions for the ones that were still open: they take their place on the page
      id: open?.id ?? batch,
      batch,
      groups,
      asked,
      closing: object(payload.progress).closing === true || (same ? open.closing : false),
      look: asked.every((a) => a.origin === "look"),
      sent: false,
    };
    const target = number(object(payload.progress).target);
    return this.ask(at, shown, progress, same === true, target);
  }

  /** One question by itself: a new one, or one we know in other words. */
  private card(at: number, x: Json, progress: Json): LiveEvent[] {
    const asked = askedCard(x);
    if (!asked) return [];
    const { card } = asked;
    const known = this.asked.get(card.id);
    if (known) {
      if (known.card.question === card.question) return [];
      this.asked.set(card.id, asked);
      for (const s of this.shown.values()) s.asked = s.asked.map((a) => (a.card.id === card.id ? asked : a));
      return [{ at, type: "question.reworded", card }];
    }
    const groups = [{ id: "one", title: lineOf(asked).label, cards: [card] }];
    const shown = {
      id: `card.${card.id}`,
      batch: null,
      groups,
      asked: [asked],
      closing: x.origin === "closing",
      look: asked.origin === "look",
      sent: false,
    };
    return this.ask(at, shown, progress, false, null);
  }

  private ask(at: number, shown: Shown, progress: Json, same: boolean, planned: number | null): LiveEvent[] {
    this.shown.set(shown.id, shown);
    for (const a of shown.asked) this.asked.set(a.card.id, a);
    if (same) return [];
    // Compass's own number; an older conversation has only the size it was asked for
    const target = planned || (this.size ? SIZES[this.size].about : 0);
    const counted = [...this.answers.keys()].filter((id) => this.asked.get(id)?.origin !== "look").length;
    const answered = Math.max(0, (number(progress.n) ?? counted + 1) - 1);
    return [
      {
        at,
        type: "questions.asked",
        batch: {
          id: shown.id,
          groups: shown.groups,
          ...(shown.closing ? { closing: true } : {}),
          ...(shown.look ? { look: true } : {}),
        },
        // past the usual number nobody can say how many are left
        progress: { answered, about: !shown.look && answered < target ? target : null },
      },
    ];
  }

  private notice(at: number, kind: Kind, payload: Json): LiveEvent[] {
    const code = text(payload.code);
    if (kind === "approval") return [];
    if (code === "picked_up" && kind === "message") {
      const chips = texts(payload.chips).map((chip) => languages(plain(chip)));
      return chips.length > 0
        ? [{ at, type: "said", from: "mobigen", text: `Noted. ${chips.join("; ")}.` }]
        : [];
    }
    const words = plain(payload.text);
    if (!words || QUIET.has(code)) return [];
    // a button to change the size is not offered: the size is counted, and changed on the approval page
    return [{ at, type: "notice", tone: TONE[text(payload.severity)] ?? "info", text: words }];
  }

  private source(at: number, id: string, sent: Json, state: "read" | "failed"): LiveEvent {
    const url = text(sent.url);
    const files = [...this.turns].filter(([, t]) => t.kind === "source" && !t.sent.url).map(([turn]) => turn);
    return {
      at,
      type: "source.added",
      source: {
        id,
        kind: url ? "link" : "file",
        name: url ? siteName(url) : (this.files[files.indexOf(id)] ?? "Your file"),
        state,
      },
    };
  }

  // ---- the Brief ---------------------------------------------------------------------------------------------

  private summary(kind: Kind, replies: number): string {
    switch (kind) {
      case "undo":
        return "Undone.";
      case "package":
        return "Changed. Everything that depends on it follows.";
      case "message":
        return "Updated. Your Brief follows your message.";
      case "edit_answer":
        return "Updated. The Brief follows your new answer.";
      case "change":
        // Compass did not understand the words and said so
        return replies > 0 ? "" : "Changed. Your words are in the Brief now.";
      default:
        return "";
    }
  }

  private brief(
    at: number,
    version: number,
    hash: string,
    doc: BriefDoc | null,
    summary: () => string,
  ): LiveEvent[] {
    if (version === this.version && (!hash || hash === this.hash)) return [];
    const first = this.version === 0;
    const repeated = version === this.version;
    this.version = version;
    this.hash = hash;
    const told = first ? this.handover(at, false) : [];
    if (doc?.version !== version || (hash && doc.hash !== hash))
      // a newer one follows; of this one it is enough to know that it was there
      return repeated
        ? told
        : [...told, { at, type: "brief.version", version, hash, summary: first ? "" : summary() }];
    this.hash = doc.hash;
    this.doc = doc;
    if (doc.title !== this.title) {
      this.title = doc.title;
      told.push({ at, type: "project.named", title: doc.title });
    }
    told.push(
      first
        ? { at, type: "brief.ready", brief: doc }
        : { at, type: "brief.changed", brief: doc, summary: summary() },
    );
    // decided on the page, still on its way to Compass: this version does not know it yet
    for (const t of this.turns.values())
      if (t.about && !t.over) told.push({ at, type: "assumption.decided", ...t.about });
    return told;
  }

  private approval(at: number, outs: readonly Item[]): LiveEvent[] {
    const yes = outs.find((o) => o.type === "brief_approved")?.payload;
    const version = number(yes?.version);
    const hash = text(yes?.brief_hash);
    if (version !== null && hash) {
      this.approved = { gate: "brief", version, hash, at, by: "You" };
      return [{ at, type: "approved", approval: this.approved }];
    }
    const refused = (reason: "blocked" | "not_ready", words: string): LiveEvent[] => [
      { at, type: "approval.refused", gate: "brief", reason, text: words },
    ];
    if (this.doc?.version === this.version && this.doc.blockers.length > 0)
      return refused("blocked", "It cannot be approved yet, because something is still missing.");
    return refused(
      "not_ready",
      `Keeping what we assumed changed something else too. Please look at version ${this.version} and approve it once more.`,
    );
  }
}

const ACTION: Record<string, string> = { card_skip: "skip", card_you_decide: "you_decide" };

/** The answer to a question that came alone. */
function alone(answer: (Json & { action?: unknown }) | undefined): Json {
  const { action, card_id } = answer ?? {};
  if (action === "skip") return { type: "card_skip", card_id };
  if (action === "you_decide") return { type: "card_you_decide", card_id };
  return {
    type: "card_answer",
    card_id,
    value: answer?.value ?? null,
    custom_text: answer?.custom_text ?? null,
  };
}

const listed = (value: unknown): string => [valueWords(value)].flat().join(", ");
