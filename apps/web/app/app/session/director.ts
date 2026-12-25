import type { Recording } from "~/demo/recordings/types";
import { answerText, cardsOf, isAnswered, sameAnswer } from "./answers";
import { hashOf } from "./hash";
import { touched } from "./package";
import { emptyState, gateTarget, openBatch, reduce } from "./reducer";
import type {
  Answer,
  AnswerRecord,
  Assumption,
  Batch,
  BriefDoc,
  BriefRow,
  Card,
  Engine,
  Fact,
  PackageChange,
  PackageView,
  PlanDoc,
  ProjectState,
  SoFarRow,
  Step,
  StudioCommand,
  StudioEvent,
  StudioEventBody,
  TimedCommand,
  WorkKind,
} from "./types";
import { count, GATE_LABEL, MOST_QUESTIONS, spanText, USUAL } from "./wording";

/**
 * Plays a recorded example as if our agents were answering now.
 *
 * It is one pure function: the recording and the person's commands with their times go in, the whole log
 * comes out, future events included. Nothing but the commands is ever saved. A refresh, a second tab or
 * coming back a day later runs it again and lands exactly where the project would be. A new command never
 * changes what happened before it, so the page can keep what it has already shown.
 */
export interface Script {
  recording: Recording;
  project: {
    idea: string;
    title: string;
    startedAt: number;
    /** The person typed an idea of their own; the recording is only the closest example. */
    own?: boolean;
  };
  commands: readonly TimedCommand[];
}

/** The Brief's line "In one line", in every recording. */
const ONE_LINE = "idea.1";

/** How long things take when a recording plays, in milliseconds. The page says that it plays faster. */
export const PACE = {
  reading: 2600,
  nextQuestions: 1700,
  brief: 5200,
  smallChange: 800,
  reply: 1100,
  /** From an approval to the next step: the stamp, the wind, then the move. */
  afterApproval: 1500,
  research: 25_000,
  outline: 2600,
  screens: 12_000,
  finishPlan: 3200,
  /** The whole code run of an engine. */
  code: { app: 64_000, server: 22_000, tests: 7000 } satisfies Record<Engine, number>,
} as const;

interface Queued {
  at: number;
  order: number;
  body: StudioEventBody;
  /** Events of a run that can be stopped and go on later. */
  run?: string;
}

/** The person's own changes to the Brief; every one makes a new version. */
interface BriefEdits {
  rows: Record<string, string>;
  assumptions: Record<string, string>;
  notes: string[];
  answers: Record<string, Answer>;
}

class Director {
  readonly log: StudioEvent[] = [];
  state: ProjectState = emptyState();
  private queue: Queued[] = [];
  private order = 0;
  private held: { run: string; since: number; events: Queued[] } | null = null;

  /** What the person said, by card. Cards never asked are not in it. */
  private answers: Record<string, Answer> = {};
  private kept = new Set<string>();
  private corrections: Record<string, { value: string; at: number }> = {};
  /** When each question was last answered. */
  private answeredAt: Record<string, number> = {};
  private rowEdits: Record<string, string> = {};
  private assumptionEdits: Record<string, string> = {};
  private notes: string[] = [];
  private planNotes: string[] = [];
  private history: BriefEdits[] = [];
  private briefVersion = 0;
  private planVersion = 0;
  private touches: PackageChange[] = [];
  private othersShown = new Set<string>();
  private later: string[] | null = null;
  private factsFound: string[] = [];

  constructor(private readonly script: Script) {}

  private get rec(): Recording {
    return this.script.recording;
  }

  // ---- the clock ------------------------------------------------------------------------------

  private plan(at: number, body: StudioEventBody, run?: string) {
    this.queue.push({ at, order: this.order++, body, ...(run ? { run } : {}) });
  }

  /** Lets every event up to `until` happen. */
  run(until: number) {
    this.queue.sort((a, b) => a.at - b.at || a.order - b.order);
    let i = 0;
    for (; i < this.queue.length; i++) {
      const q = this.queue[i] as Queued;
      if (q.at > until) break;
      const event = { seq: this.log.length + 1, at: q.at, ...q.body } as StudioEvent;
      this.log.push(event);
      this.state = reduce(this.state, [event]);
      if (event.type === "research.fact" && event.fact.state !== "checking")
        this.factsFound.push(event.fact.id);
    }
    this.queue.splice(0, i);
  }

  private drop(run: string) {
    this.queue = this.queue.filter((q) => q.run !== run);
  }

  private work(at: number, kind: WorkKind, plays: number, stoppable = false) {
    this.plan(at, {
      type: "work.started",
      work: kind,
      usual: USUAL[kind],
      stoppable,
      playsIn: Math.max(1, Math.round(plays / 1000)),
    });
  }

  start() {
    const { idea, title, startedAt, own } = this.script.project;
    this.plan(startedAt, { type: "project.started", idea, title });
    if (own) {
      this.plan(startedAt, {
        type: "notice",
        tone: "info",
        text: `Our agents are not connected to this page, so they can't work on your idea yet. Here is the closest example instead: ${this.rec.title}, ${lowerFirst(this.rec.about)}. Your idea is saved.`,
      });
    }
    this.readIdea(startedAt);
  }

  // ---- commands -------------------------------------------------------------------------------

  handle({ at, command: c }: TimedCommand) {
    this.run(at);
    switch (c.type) {
      case "other_looks":
        return this.otherLooks(at, c.cardId);
      case "package_change":
        return this.packageChange(at, c);
      case "correct":
        return this.correct(at, c.id, c.value);
      case "send_answers":
        return this.sendAnswers(at, c.batchId, c.answers, c.decideRest ?? false);
      case "change_answer":
        return this.changeAnswer(at, c.cardId, c.answer);
      case "say":
        return this.say(at, c.text, c.about);
      case "edit_row":
        return this.editRow(at, c.rowId, c.value);
      case "decide_assumption":
        return this.decideAssumption(at, c.id, c.decision, c.value);
      case "decide_change":
        // once the plan is being written it follows these choices; later changes are said in the chat
        if (this.state.research?.result && !this.state.plan)
          this.plan(at, { type: "research.decided", id: c.id, decision: c.decision });
        return;
      case "choose_releases":
        return this.chooseReleases(at, c.later);
      case "approve":
        return this.approve(at, c.gate, c.version, c.hash, c.acceptBlockers ?? false);
      case "write_plan":
        return this.writePlan(at);
      case "stop":
        return this.stop(at);
      case "resume":
        return this.resume(at);
      case "undo":
        return this.undo(at);
      case "skip":
        return this.skip(at);
      case "add_link":
        return this.plan(at, {
          type: "source.added",
          source: { id: c.url, kind: "link", name: c.url, state: "read" },
        });
      case "retry":
      // a recorded example has no looks to choose from
      case "change_plan":
      case "take_back":
        return;
    }
  }

  /** Our side reads the idea at once; then the first questions come. */
  private readIdea(at: number) {
    const { interview } = this.rec;
    this.work(at, "reading_idea", PACE.reading);
    const ready = at + PACE.reading;
    this.plan(ready, { type: "work.finished", work: "reading_idea" });
    this.plan(ready, { type: "understood", ...interview.understood });
    this.plan(ready, this.soFar());
    this.plan(ready, { type: "sketch", sketch: interview.start });
    this.ask(ready + 350, 0);
  }

  private ask(at: number, index: number) {
    const batch = this.rec.interview.batches[index];
    if (!batch) return;
    const answered = this.rec.interview.batches.slice(0, index).reduce((n, b) => n + cardsOf(b).length, 0);
    this.plan(at, {
      type: "questions.asked",
      batch,
      progress: { answered, about: this.about },
    });
  }

  /** A number we may promise, or none. */
  private get about(): number | null {
    return this.rec.interview.about <= MOST_QUESTIONS ? this.rec.interview.about : null;
  }

  /** Other options for a look question, and the first ones again the next time. */
  private otherLooks(at: number, cardId: string) {
    const card = this.card(cardId);
    const others = this.rec.interview.otherLooks?.[cardId];
    if (!card || !others) return;
    const again = this.othersShown.delete(cardId);
    if (!again) this.othersShown.add(cardId);
    this.plan(at, { type: "question.reworded", card: again ? card : { ...card, options: others } });
  }

  private packageChange(at: number, change: PackageChange) {
    if (!this.state.package || this.state.approvals.brief) return;
    this.touches.push(change);
    this.newBrief(at, "");
    const done = at + PACE.smallChange;
    const version = this.briefVersion;
    this.planLater(done, () => this.packageNow(version));
  }

  private packageNow(version: number): StudioEventBody {
    const own = this.rec.package;
    const view = own ? this.touches.reduce(touched, this.answered(own)) : null;
    return {
      type: "package.ready",
      package: view ? { ...view, version, briefHash: this.state.brief?.hash ?? "" } : null,
    };
  }

  /** The example's approval page with what the person chose and said on the way. */
  private answered(view: PackageView): PackageView {
    let page = view;
    let look = view.look;
    const said: string[] = [...this.notes, ...Object.values(this.corrections).map((c) => c.value)];
    for (const card of this.rec.interview.batches.flatMap(cardsOf)) {
      const answer = this.answers[card.id] ?? this.rec.interview.answers[card.id];
      const own = this.answers[card.id];
      if ((own?.kind === "picks" || own?.kind === "choices") && own.text) said.push(own.text);
      if (own?.kind === "text") said.push(own.text);
      // only what the person changed themselves: the rest stands as the example has it
      if (own?.kind === "choices")
        for (const o of card.options) {
          const value = own.choices[o.id];
          if (value && value !== o.choice)
            page = touched(page, { action: "set_feature", target: o.id, value });
        }
      if (card.lookQuestion && answer?.kind === "picks") {
        const picked = [...card.options, ...(this.rec.interview.otherLooks?.[card.id] ?? [])].find(
          (o) => o.id === answer.ids[0],
        );
        if (!picked) continue;
        look = {
          ...look,
          ...picked.drawing,
          choices: look.choices.map((c) =>
            c.target === card.lookQuestion ? { ...c, label: picked.label } : c,
          ),
        };
      }
    }
    const summary = [
      ...page.summary,
      ...said
        .filter((t) => t.trim())
        .map((text) => ({ label: "You also said", text, mark: "said" as const })),
    ];
    return { ...page, look, summary };
  }

  private correct(at: number, id: string, value: string) {
    const text = value.trim();
    if (!text || !this.state.understood) return;
    this.corrections[id] = { value: text, at };
    this.plan(at, { type: "understood.corrected", id, value: text });
    if (id === "name") this.plan(at, { type: "project.named", title: text });
    this.plan(at, this.soFar());
    if (this.state.brief && !this.state.approvals.brief)
      this.newBrief(at, "Updated. Your Brief says it now.");
  }

  private card(id: string): Card | undefined {
    return this.rec.interview.batches.flatMap(cardsOf).find((c) => c.id === id);
  }

  /** What an answer stands for: "You decide" stands for what the recording answered. */
  private record(card: Card, answer: Answer): AnswerRecord {
    const recorded = this.rec.interview.answers[card.id];
    if (answer.kind === "decide")
      return { cardId: card.id, answer, text: answerText(card, recorded), assumed: true };
    return { cardId: card.id, answer, text: answerText(card, answer), assumed: false };
  }

  private sendAnswers(at: number, batchId: string, given: Record<string, Answer>, decideRest: boolean) {
    const batch = openBatch(this.state);
    if (!batch || batch.id !== batchId) return;
    const records = cardsOf(batch as Batch).map((card) => {
      const answer = given[card.id];
      if (isAnswered(answer)) return this.record(card, answer as Answer);
      return this.record(card, decideRest ? { kind: "decide" } : { kind: "skip" });
    });
    for (const r of records) {
      this.answers[r.cardId] = r.answer;
      this.answeredAt[r.cardId] = at;
    }
    this.plan(at, { type: "answers.sent", batchId, answers: records, decidedRest: decideRest });
    this.plan(at, this.soFar());
    const drawn = records
      .map((r) => this.rec.interview.sketches[r.cardId])
      .filter((s) => s !== undefined)
      .at(-1);
    if (drawn) this.plan(at, { type: "sketch", sketch: drawn });

    const index = this.rec.interview.batches.findIndex((b) => b.id === batchId);
    if (!decideRest && index + 1 < this.rec.interview.batches.length) {
      this.work(at, "planning_questions", PACE.nextQuestions);
      const ready = at + PACE.nextQuestions;
      this.plan(ready, { type: "work.finished", work: "planning_questions" });
      this.ask(ready, index + 1);
      return;
    }
    const left = this.rec.interview.batches.slice(index + 1).reduce((n, b) => n + cardsOf(b).length, 0);
    this.plan(at + 700, {
      type: "handover",
      handover: {
        to: "brief",
        done:
          decideRest && left > 0
            ? `Done. I chose the usual answer for the ${count(left, "question")} left; your Brief lists them for you to check.`
            : "Thank you, that is everything I need.",
        next: "Now I'm writing your Brief: what the app is for, who uses it and what it does.",
        usual: `This usually takes ${spanText(USUAL.writing_brief)}.`,
        meanwhile: ["You can still change any answer.", "You can close this page and come back."],
      },
    });
    this.work(at + 700, "writing_brief", PACE.brief);
    const ready = at + 700 + PACE.brief;
    this.plan(ready, { type: "work.finished", work: "writing_brief" });
    this.later = null;
    this.planLater(ready, () => {
      this.briefVersion = 1;
      return { type: "brief.ready", brief: this.briefDoc(1) };
    });
    // the size comes from what was found out, so it is known only now
    this.plan(ready, { type: "size.known", size: this.rec.size });
    if (this.rec.package) this.planLater(ready, () => this.packageNow(1));
  }

  private changeAnswer(at: number, cardId: string, answer: Answer) {
    const card = this.card(cardId);
    if (!card || this.state.approvals.brief || !this.state.answers[cardId]) return;
    this.remember();
    const record = this.record(card, answer);
    this.answers[cardId] = answer;
    this.answeredAt[cardId] = at;
    this.plan(at, { type: "answer.changed", record });
    this.plan(at, this.soFar());
    if (this.state.brief) this.newBrief(at, "Updated. The Brief follows your new answer.");
  }

  private say(at: number, text: string, about?: string) {
    const clean = text.trim();
    if (!clean) return;
    this.plan(at, { type: "said", from: "you", text: clean, ...(about ? { about } : {}) });
    const reply = at + PACE.reply;
    const { step } = this.state;
    if (step === "questions") {
      this.notes.push(clean);
      this.plan(reply, { type: "said", from: "mobigen", text: "Noted. It goes into your Brief." });
    } else if (step === "brief" && !this.state.approvals.brief) {
      this.remember();
      this.notes.push(about ? `About "${about}": ${clean}` : clean);
      this.newBrief(at, "Noted. It is in your Brief now, under “Also keep in mind”.");
    } else if (step === "research" || step === "brief") {
      this.planNotes.push(clean);
      this.plan(reply, { type: "said", from: "mobigen", text: "Noted. The plan will take it into account." });
    } else if (step === "plan" && !this.state.approvals.plan) {
      this.planNotes.push(about ? `About "${about}": ${clean}` : clean);
      if (this.state.plan?.doc) {
        this.work(at, "updating_plan", PACE.smallChange * 2);
        const done = at + PACE.smallChange * 2;
        this.plan(done, { type: "work.finished", work: "updating_plan" });
        this.planVersion += 1;
        const plan = this.planDoc(this.planVersion);
        this.plan(done, {
          type: "plan.changed",
          plan,
          summary: `Noted. Your plan is now version ${plan.version}, with your request at the top.`,
        });
      } else {
        this.plan(reply, { type: "said", from: "mobigen", text: "Noted. I'll work it into the plan." });
      }
    } else {
      this.plan(reply, {
        type: "said",
        from: "mobigen",
        text: "The approved plan is being built now. A change like this starts a new version of the plan, which you approve again.",
      });
    }
  }

  // ---- the Brief --------------------------------------------------------------------------------

  private remember() {
    this.history.push({
      rows: { ...this.rowEdits },
      assumptions: { ...this.assumptionEdits },
      notes: [...this.notes],
      answers: { ...this.answers },
    });
  }

  private editRow(at: number, rowId: string, value: string) {
    if (!this.state.brief || this.state.approvals.brief || !value.trim()) return;
    this.remember();
    this.rowEdits[rowId] = value.trim();
    this.newBrief(at, "");
  }

  private decideAssumption(at: number, id: string, decision: "keep" | "change", value?: string) {
    if (!this.state.brief || this.state.approvals.brief) return;
    this.plan(at, { type: "assumption.decided", id, decision, ...(value ? { value } : {}) });
    if (decision === "keep") {
      this.kept.add(id);
      delete this.assumptionEdits[id];
      return;
    }
    if (!value?.trim()) return;
    this.remember();
    this.kept.delete(id);
    this.assumptionEdits[id] = value.trim();
    this.newBrief(at, "Changed. Your words are in the Brief now.");
  }

  private undo(at: number) {
    if (!this.state.brief || this.state.approvals.brief) return;
    const last = this.history.pop();
    if (!last) return;
    this.rowEdits = last.rows;
    this.assumptionEdits = last.assumptions;
    this.notes = last.notes;
    this.answers = last.answers;
    this.newBrief(at, "Undone.");
  }

  private newBrief(at: number, summary: string) {
    this.work(at, "updating_brief", PACE.smallChange);
    const done = at + PACE.smallChange;
    this.plan(done, { type: "work.finished", work: "updating_brief" });
    this.briefVersion += 1;
    const brief = this.briefDoc(this.briefVersion);
    // a name given in the Brief is the project's name; undoing it brings the old one back
    const { own, title } = this.script.project;
    const name = own && brief.title === this.rec.brief.title ? title : brief.title;
    if (name !== this.state.title) this.plan(done, { type: "project.named", title: name });
    this.plan(done, { type: "brief.changed", brief, summary });
  }

  /** An event whose content is worked out only when its time comes: answers and notes may still arrive. */
  private planLater(at: number, make: () => StudioEventBody, run?: string) {
    const body = {} as StudioEventBody;
    let made: StudioEventBody | null = null;
    const get = () => {
      made ??= make();
      return made;
    };
    const lazy = new Proxy(body, {
      get: (_, key) => Reflect.get(get(), key),
      ownKeys: () => Reflect.ownKeys(get()),
      getOwnPropertyDescriptor: (_, key) => Object.getOwnPropertyDescriptor(get(), key),
      has: (_, key) => Reflect.has(get(), key),
    });
    this.plan(at, lazy, run);
  }

  /** The Brief as it stands: the recording, with everything the person said instead. */
  private briefDoc(version: number): BriefDoc {
    const { brief, interview } = this.rec;
    const before = this.state.brief;
    const old = new Map(before?.sections.flatMap((s) => s.rows).map((r) => [r.id, r]) ?? []);
    const rowNow = (row: BriefRow): BriefRow => {
      const edit =
        this.rowEdits[row.id] ??
        // "Please check" shows the same decision once more; changing it there changes this line
        (row.cardId ? this.assumptionEdits[`answer-${row.cardId}`] : undefined) ??
        this.corrected(row.understoodId, row.cardId);
      if (edit) return { ...row, value: edit, source: "you", quote: undefined, note: undefined };
      if (!row.cardId) return row;
      const card = this.card(row.cardId);
      const given = this.answers[row.cardId];
      if (!card) return row;
      if (!given || given.kind === "decide") return { ...row, source: "assumed", quote: undefined };
      if (given.kind === "skip") return { ...row, source: "assumed", quote: undefined };
      if (sameAnswer(given, interview.answers[card.id])) return row;
      return { ...row, value: answerText(card, given), source: "you", note: undefined, quote: undefined };
    };
    const sections = brief.sections.map((s) => ({ ...s, rows: s.rows.map(rowNow) }));
    if (this.notes.length > 0) {
      sections.push({
        id: "notes",
        title: "Also keep in mind",
        rows: this.notes.map((text, i) => ({
          id: `note-${i + 1}`,
          label: "You said",
          value: text,
          source: "you" as const,
          editable: true,
        })),
      });
    }
    const decided: Assumption[] = interview.batches.flatMap(cardsOf).flatMap((card) => {
      const given = this.answers[card.id];
      if (given && given.kind !== "decide" && given.kind !== "skip") return [];
      const chosen = answerText(card, interview.answers[card.id]);
      return [
        {
          id: `answer-${card.id}`,
          text: chosen,
          why: `You left this one to us: “${card.question}”`,
          important: false,
        },
      ];
    });
    const assumptions = [...brief.assumptions, ...decided].map((a) => {
      const edit = this.assumptionEdits[a.id];
      if (edit) return { ...a, decision: "change" as const, value: edit };
      return this.kept.has(a.id) ? { ...a, decision: "keep" as const } : a;
    });
    // the head of the page says the same as the lines it is taken from
    const rewritten = (is: (row: BriefRow) => boolean): string | undefined => {
      const before = brief.sections.flatMap((s) => s.rows).find(is);
      const now = sections.flatMap((s) => s.rows).find(is);
      return typeof now?.value === "string" && now.value !== before?.value ? now.value : undefined;
    };
    const doc: BriefDoc = {
      ...brief,
      // under a person's own idea the Brief keeps the example's name: it is not their app
      title:
        rewritten((r) => r.understoodId === "name") ??
        this.corrections.name?.value ??
        (this.script.project.own ? brief.title : this.script.project.title),
      oneLine: rewritten((r) => r.id === ONE_LINE) ?? brief.oneLine,
      sections: sections.map((s) => ({
        ...s,
        rows: s.rows.map((r) => {
          const was = old.get(r.id);
          const changed = before !== null && (!was || JSON.stringify(was.value) !== JSON.stringify(r.value));
          return changed ? { ...r, changed: true } : r;
        }),
      })),
      assumptions,
      version,
      hash: "",
    };
    return { ...doc, hash: briefHash(doc) };
  }

  // ---- "Your app so far" --------------------------------------------------------------------------

  /** The person's correction of a line, unless they answered the question behind it later. */
  private corrected(id: string | undefined, cardId?: string): string | undefined {
    const correction = id ? this.corrections[id] : undefined;
    if (!correction) return undefined;
    const later = cardId ? (this.answeredAt[cardId] ?? 0) > correction.at : false;
    return later ? undefined : correction.value;
  }

  private soFar(): StudioEventBody {
    const { interview } = this.rec;
    const rows = interview.soFar.flatMap((row): SoFarRow[] => {
      const { after, ...shown } = row;
      const own = this.corrected(row.id, after);
      if (own) return [{ ...shown, value: own, source: "you" }];
      if (after === "idea") return [shown];
      const given = this.answers[after];
      const card = this.card(after);
      if (!given || !card || given.kind === "skip") return [];
      if (given.kind === "decide") return [{ ...shown, source: "assumed", cardId: after }];
      if (sameAnswer(given, interview.answers[after])) return [{ ...shown, cardId: after }];
      return [{ ...shown, value: answerText(card, given), source: "you", cardId: after }];
    });
    const open = interview.open.filter((o) => !this.answers[o.until]).map((o) => o.text);
    return { type: "sofar", rows, open };
  }

  // ---- approvals ----------------------------------------------------------------------------------

  private approve(
    at: number,
    gate: "brief" | "plan" | "look",
    version: number,
    hash: string,
    acceptBlockers: boolean,
  ) {
    if (this.state.approvals[gate]) return;
    const target = gateTarget(this.state, gate);
    const refuse = (reason: "old_version" | "blocked" | "not_ready", text: string) =>
      this.plan(at, { type: "approval.refused", gate, reason, text });
    const what = GATE_LABEL[gate];
    if (!target || this.state.work) return refuse("not_ready", `The ${what} is not ready to approve yet.`);
    if (target.version !== version || target.hash !== hash)
      return refuse(
        "old_version",
        `This ${what} changed after you opened it. Please look at version ${target.version} before you approve it.`,
      );
    const blockers =
      gate === "brief"
        ? (this.state.brief?.blockers ?? [])
        : gate === "plan"
          ? (this.state.plan?.doc?.check.items.filter((i) => i.blocking).map((i) => i.text) ?? [])
          : [];
    if (blockers.length > 0 && !acceptBlockers)
      return refuse("blocked", `Before approving: ${blockers.join(" ")}`);
    this.plan(at, { type: "approved", approval: { gate, version, hash, at, by: "You" } });
    const next = at + PACE.afterApproval;
    if (gate === "brief") this.startResearch(next, version);
    else if (gate === "plan") this.startBuild(next, version);
    else this.startServer(next);
  }

  // ---- research -----------------------------------------------------------------------------------

  private startResearch(at: number, version: number) {
    const { research } = this.rec;
    this.plan(at, {
      type: "handover",
      handover: {
        to: "research",
        done: `Brief version ${version} approved and saved.`,
        next: `Now I'm checking ${count(research.topics.length, "topic")} on the web, so your plan follows how apps like yours really work.`,
        usual: `This usually takes ${spanText(USUAL.researching)}.`,
        meanwhile: ["Read the facts as they come in.", "You can close this page and come back."],
      },
    });
    this.work(at, "researching", PACE.research, true);
    this.plan(at, {
      type: "research.planned",
      topics: research.topics.map((t) => ({ ...t, state: "waiting", filled: 0 })),
    });

    const run = "research";
    const total = PACE.research - 2200;
    const steps = research.activities.length;
    const time = (i: number) => at + 700 + (total * i) / Math.max(1, steps);
    const lastOf = new Map<string, number>();
    research.activities.forEach((a, i) => {
      if (a.topicId) lastOf.set(a.topicId, i);
    });
    const begun = new Set<string>();
    research.activities.forEach((activity, i) => {
      const t = time(i);
      this.plan(t, { type: "research.now", activity }, run);
      if (activity.topicId && !begun.has(activity.topicId)) {
        begun.add(activity.topicId);
        this.plan(t, { type: "research.topic", id: activity.topicId, state: "checking" }, run);
      }
    });
    // Facts arrive after their topic's last page, first as "checking", then checked or set aside.
    let done = 0;
    for (const topic of research.topics) {
      const facts = research.facts.filter((f) => f.topicId === topic.id);
      const first = [...research.activities.keys()].find((i) => research.activities[i]?.topicId === topic.id);
      const from = time(first ?? 0) + 350;
      const until = time((lastOf.get(topic.id) ?? steps - 1) + 1);
      facts.forEach((fact, i) => {
        const t = from + ((until - from) * (i + 0.4)) / Math.max(1, facts.length);
        this.plan(t, { type: "research.fact", fact: { ...fact, state: "checking" } satisfies Fact }, run);
        this.plan(t + 650, { type: "research.fact", fact }, run);
      });
      this.plan(
        until + 700,
        { type: "research.topic", id: topic.id, state: topic.state, filled: topic.filled },
        run,
      );
    }
    for (let i = 0; i <= steps; i++) {
      const share = i / Math.max(1, steps);
      done = research.topics.filter((t) => (lastOf.get(t.id) ?? steps) < i).length;
      this.plan(
        time(i),
        {
          type: "research.counts",
          counts: {
            searches: Math.round(research.counts.searches * share),
            pages: Math.round(research.counts.pages * share),
            facts: Math.round(research.counts.facts * share),
            topicsDone: i === steps ? research.topics.length : done,
            topicsTotal: research.topics.length,
          },
        },
        run,
      );
    }
    const end = at + PACE.research;
    this.plan(end, { type: "work.finished", work: "researching" }, run);
    this.plan(end, { type: "research.finished", result: research.result, partial: false }, run);
  }

  // ---- the plan -----------------------------------------------------------------------------------

  private writePlan(at: number) {
    if (!this.state.research?.result || this.state.plan) return;
    const { plan, releases } = this.rec;
    this.plan(at, {
      type: "handover",
      handover: {
        to: "plan",
        done: "Research is in.",
        next: `Now I'm planning every screen: what it shows, what it does and what it says when something goes wrong.`,
        usual: `This usually takes ${spanText(USUAL.planning)}.`,
        meanwhile: ["Open any screen as soon as it is written.", "You can close this page and come back."],
      },
    });
    const plays = PACE.outline + PACE.screens + PACE.finishPlan + 900;
    this.work(at, "planning", plays, true);
    this.plan(at, { type: "plan.phase", phase: "reading" });
    const run = "planning";
    this.plan(at + 900, { type: "plan.phase", phase: "outline" }, run);
    const outline = at + PACE.outline;
    this.plan(
      outline,
      {
        type: "plan.outline",
        outline: {
          apps: plan.apps,
          roles: plan.roles,
          areas: plan.areas,
          journeys: plan.journeys,
          screens: this.screens().map(({ parts: _p, states: _s, actions: _a, fromResearch: _r, ...s }) => s),
        },
      },
      run,
    );
    if (releases) {
      this.plan(outline + 400, { type: "work.finished", work: "planning" }, run);
      this.plan(
        outline + 400,
        { type: "plan.releases.asked", first: releases.first, later: releases.later },
        run,
      );
      return;
    }
    this.writeScreens(outline + 400);
  }

  private chooseReleases(at: number, later: string[]) {
    const asked = this.state.plan?.releases;
    if (!asked || asked.chosen) return;
    this.later = later;
    this.plan(at, { type: "plan.releases.chosen", later });
    this.work(at, "planning", PACE.screens + PACE.finishPlan + 1000, true);
    this.writeScreens(at + 500);
  }

  /** Screens are written in small batches, as Spec really does (about four at a time). */
  private writeScreens(at: number) {
    const run = "planning";
    const screens = this.screens().filter((s) => s.release === "first");
    this.plan(at, { type: "plan.phase", phase: "screens" }, run);
    const size = Math.max(2, Math.round(screens.length / 16), 0);
    const batches = Math.ceil(screens.length / size);
    for (let i = 0; i < batches; i++) {
      const ids = screens.slice(i * size, (i + 1) * size).map((s) => s.id);
      this.plan(at + 500 + (PACE.screens * i) / batches, { type: "plan.screens", ids }, run);
    }
    const written = at + 500 + PACE.screens;
    this.plan(written, { type: "plan.phase", phase: "rules" }, run);
    this.plan(written + PACE.finishPlan / 2, { type: "plan.phase", phase: "checks" }, run);
    const end = written + PACE.finishPlan;
    this.plan(end, { type: "work.finished", work: "planning" }, run);
    this.planVersion = 1;
    this.planLater(end, () => ({ type: "plan.ready", plan: this.planDoc(1) }), run);
  }

  private screens() {
    const later = this.later;
    return this.rec.plan.screens.map((s) => {
      if (!later || !s.featureIds || s.featureIds.length === 0) return s;
      const waits = s.featureIds.every((id) => later.includes(id));
      return { ...s, release: waits ? ("later" as const) : ("first" as const) };
    });
  }

  private planDoc(version: number): PlanDoc {
    const { plan, releases } = this.rec;
    const decided = new Map(
      this.state.research?.result?.changes.map((c) => [c.id, c.decision ?? c.suggested]),
    );
    const names = new Map([...(releases?.first ?? []), ...(releases?.later ?? [])].map((f) => [f.id, f]));
    const doc: PlanDoc = {
      ...plan,
      screens: this.screens(),
      added: plan.added.filter((a) => (decided.get(a.id) ?? "add") === "add"),
      later: this.later
        ? this.later.flatMap((id) => {
            const f = names.get(id);
            return f ? [{ name: f.name }] : [];
          })
        : plan.later,
      notes: [...this.planNotes],
      version,
      hash: "",
    };
    return { ...doc, hash: hashOf({ ...doc, hash: undefined }) };
  }

  // ---- stop and go on --------------------------------------------------------------------------------

  private stop(at: number) {
    const work = this.state.work;
    if (!work?.stoppable || work.stopped) return;
    if (work.kind === "researching") {
      // what is checked is kept, and the plan can go on from it
      this.drop("research");
      const found = new Set(this.factsFound);
      const { result } = this.rec.research;
      this.plan(at, { type: "work.finished", work: "researching" });
      this.plan(at, {
        type: "research.finished",
        partial: true,
        // what only the whole run could tell stays out: its length, what it missed, where it disagrees
        result: {
          changes: result.changes.filter((c) => c.factIds.every((id) => found.has(id))),
          conflicts: [],
          gaps: [],
          seconds: 0,
        },
      });
      return;
    }
    const run = work.kind === "planning" ? "planning" : "building";
    this.held = { run, since: at, events: this.queue.filter((q) => q.run === run) };
    this.drop(run);
    this.plan(at, { type: "work.stopped", work: work.kind });
  }

  /** Shows the result of the running work now: everything already planned happens at once. */
  private skip(at: number) {
    if (this.state.work?.stopped) this.resume(at);
    this.queue.sort((a, b) => a.at - b.at || a.order - b.order);
    this.queue = this.queue.map((q) => ({ ...q, at }));
  }

  private resume(at: number) {
    const work = this.state.work;
    if (!this.held || !work?.stopped) return;
    const { events, since } = this.held;
    this.held = null;
    this.plan(at, { type: "work.resumed", work: work.kind });
    for (const q of events) this.queue.push({ ...q, at: q.at - since + at });
  }

  // ---- the build ----------------------------------------------------------------------------------------

  private startBuild(at: number, version: number) {
    const { build } = this.rec;
    if (!build) {
      this.plan(at, {
        type: "handover",
        handover: {
          to: "build",
          done: `Plan version ${version} approved and saved.`,
          next: "The builder takes it from here. It is not connected yet, so this example ends with your plan.",
        },
      });
      return;
    }
    this.plan(at, {
      type: "handover",
      handover: {
        to: "build",
        done: `Plan version ${version} approved and saved.`,
        next: "Now the screens are being written, one file at a time. Each screen comes alive when its file is finished.",
        meanwhile: ["Watch the code, or just the phone.", "You approve the look before the data is built."],
      },
    });
    this.work(at, "building", PACE.code.app, true);
    this.plan(at, {
      type: "build.started",
      tasks: build.tasks,
      files: build.files.map(({ text: _text, ...f }) => f),
    });
    const end = this.writeCode(at + 600, "app");
    const run = "building";
    this.plan(end, { type: "work.finished", work: "building" }, run);
    this.plan(
      end,
      {
        type: "gate.opened",
        gate: "look",
        version: 1,
        hash: hashOf(build.files.map((f) => [f.path, f.text])),
      },
      run,
    );
  }

  private startServer(at: number) {
    const { build } = this.rec;
    if (!build) return;
    const run = "building";
    this.plan(at, {
      type: "handover",
      handover: {
        to: "server",
        done: "You approved the look.",
        next: "Now the data behind the screens is being built: tables, rules and the server. The app on the phone stays usable.",
        meanwhile: ["Turn the phone around to watch the data.", "You can close this page and come back."],
      },
    });
    this.work(at, "building", PACE.code.server + PACE.code.tests, true);
    let t = at + 500;
    for (const engine of build.engines.filter((e) => e !== "app")) {
      this.plan(t, { type: "engine.changed", engine }, run);
      t = this.writeCode(t + 300, engine) + 200;
    }
    this.plan(t, { type: "work.finished", work: "building" }, run);
    this.plan(
      t,
      {
        type: "build.finished",
        text: "Every screen in the plan is written, the data is connected and the checks passed.",
      },
      run,
    );
  }

  /** Writes the files of one engine, task by task, at an even pace; returns when it ends. */
  private writeCode(at: number, engine: Engine): number {
    const { build } = this.rec;
    if (!build) return at;
    const run = "building";
    const tasks = build.tasks.filter((t) => t.engine === engine);
    const files = build.files.filter((f) => f.engine === engine);
    const chars = files.reduce((n, f) => n + f.text.length, 0);
    const pauses = files.length * 260 + tasks.length * 320;
    const perChar = Math.max(0.2, (PACE.code[engine] - pauses) / Math.max(1, chars));
    let t = at;
    for (const task of tasks) {
      this.plan(t, { type: "task.started", id: task.id }, run);
      for (const file of files.filter((f) => f.taskId === task.id)) {
        this.plan(t + 60, { type: "file.opened", path: file.path }, run);
        t += 160;
        for (const piece of pieces(file.text)) {
          t += piece.length * perChar;
          this.plan(t, { type: "file.delta", path: file.path, text: piece }, run);
        }
        t += 100;
        this.plan(t, { type: "file.saved", path: file.path }, run);
      }
      for (const check of build.checks.filter((c) => c.afterTask === task.id)) {
        t += 120;
        this.plan(
          t,
          {
            type: "check.result",
            check: { id: `${task.id}:${check.name}`, name: check.name, ok: true, text: check.text },
          },
          run,
        );
      }
      const ready = build.ready[task.id];
      if (ready) this.plan(t + 80, { type: "preview.ready", screenId: ready }, run);
      t += 320;
      this.plan(t, { type: "task.finished", id: task.id, ok: true }, run);
    }
    return t;
  }
}

/** The Brief's fingerprint: its content, without the marks that say what changed or what was only read and kept. */
function briefHash(doc: BriefDoc): string {
  return hashOf({
    ...doc,
    hash: undefined,
    sections: doc.sections.map((s) => ({ ...s, rows: s.rows.map(({ changed: _c, ...r }) => r) })),
    assumptions: doc.assumptions.map(({ decision, ...a }) =>
      decision === "change" ? { ...a, decision } : a,
    ),
  });
}

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** Text in the small pieces a model writes: a few words at a time, never in the middle of a line break. */
export function pieces(text: string, size = 14): string[] {
  const out: string[] = [];
  let at = 0;
  while (at < text.length) {
    let end = Math.min(text.length, at + size);
    const line = text.indexOf("\n", at);
    if (line >= 0 && line < end) end = line + 1;
    // never split a pair of UTF-16 halves
    const code = text.charCodeAt(end - 1);
    if (code >= 0xd800 && code <= 0xdbff && end < text.length) end += 1;
    out.push(text.slice(at, end));
    at = end;
  }
  return out;
}

/** The whole log of a script, future events included. */
export function direct(script: Script): StudioEvent[] {
  const d = new Director(script);
  d.start();
  for (const c of script.commands) d.handle(c);
  d.run(Number.POSITIVE_INFINITY);
  return d.log;
}

// ---- playing a project forward by itself -----------------------------------------------------------------

/** Where an example may stop: at a step with its work done, or at the very end. */
export type Until = Step | "end";

/** What a person who agrees with everything would do next. */
function nextCommand(s: ProjectState, recording: Recording): StudioCommand | null {
  const batch = openBatch(s);
  if (batch) {
    const answers = Object.fromEntries(
      cardsOf(batch).flatMap((c) => {
        const answer = recording.interview.answers[c.id];
        return answer ? [[c.id, answer] as const] : [];
      }),
    );
    return { type: "send_answers", batchId: batch.id, answers };
  }
  if (s.plan?.releases && !s.plan.releases.chosen)
    return { type: "choose_releases", later: s.plan.releases.later.map((f) => f.id) };
  for (const gate of ["look", "plan", "brief"] as const) {
    const target = gateTarget(s, gate);
    if (target && !s.approvals[gate]) return { type: "approve", gate, ...target, acceptBlockers: true };
  }
  const undecided = s.research?.result?.changes.find((c) => !c.decision);
  if (undecided && !s.plan) return { type: "decide_change", id: undecided.id, decision: undecided.suggested };
  if (s.research?.result && !s.plan) return { type: "write_plan" };
  return null;
}

/** True when a project that plays by itself has come as far as asked. */
function arrived(s: ProjectState, until: Until): boolean {
  switch (until) {
    case "questions":
      return s.batches.length > 0;
    case "brief":
      return s.brief !== null;
    case "research":
      return s.research?.result !== null && s.research !== null;
    case "plan":
      return Boolean(s.plan?.doc);
    case "build":
      return s.step === "build" && (s.build === null || s.build.look !== null || s.build.finished !== null);
    case "end":
      return s.build?.finished != null || (s.step === "build" && s.build === null);
  }
}

/**
 * The commands that bring an example to a step, as a person who agrees with everything would give them,
 * ending at `endAt`. Used for the example pages, the first projects in the list and the tests.
 */
export function playTo(
  recording: Recording,
  project: { idea: string; title: string },
  until: Until,
  endAt: number,
): { startedAt: number; commands: TimedCommand[] } {
  const commands: TimedCommand[] = [];
  const start = { ...project, startedAt: 0 };
  let log = direct({ recording, project: start, commands });
  let state = reduce(emptyState(), log);
  for (let i = 0; i < 200 && !arrived(state, until); i++) {
    const command = nextCommand(state, recording);
    if (!command) break;
    const at = (log.at(-1)?.at ?? 0) + (command.type === "decide_change" ? 400 : 3500);
    commands.push({ at, command });
    log = direct({ recording, project: start, commands });
    state = reduce(emptyState(), log);
  }
  const shift = endAt - (log.at(-1)?.at ?? 0);
  return { startedAt: shift, commands: commands.map((c) => ({ ...c, at: c.at + shift })) };
}
