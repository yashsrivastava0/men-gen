import type { PlanPhase } from "../types";
import { spanText, USUAL } from "../wording";
import type { LiveEvent } from "./agent";
import { type Json, number, object, rows, text, time } from "./json";
import { movesFor, outlineOf, type Part, partsOf, planOf, type SpecViews } from "./spec-plan";
import { lacks } from "./spec-words";

/*
 * What happens while Spec works (GET /spec/runs/{run}/events), told as the events of the project. Pure: it
 * remembers what was told, gets Spec's events in order and the answers they need, and gives back what the
 * page has to know (tests/unit/live-spec-story.test.ts).
 */

export interface SpecEvent {
  seq: number;
  type: string;
  at: number;
  step: string;
  data: Json;
}

export function specEvent(sent: unknown, seq: number): SpecEvent {
  const e = object(sent);
  return { seq, type: text(e.type), at: time(e.at), step: text(e.step), data: object(e.data) };
}

/** The folder of the approved book, and the command that builds the app from it. A practice plan is built in practice. */
export function byHandOf(data: Json): { folder: string; command: string } | null {
  const folder = text(data.book);
  if (!folder) return null;
  const quoted = `'${folder.replaceAll("'", "'\\''")}'`;
  const live = data.offline === false ? "LLM_MODE=live " : "";
  return { folder, command: `cd harness && ${live}node src/cli/main.ts build ${quoted}` };
}

/** After these Spec says nothing more until the run is asked to go on. */
export const isLast = (e: SpecEvent): boolean =>
  e.type === "run.finished" || e.type === "run.partial" || e.type === "run.failed";

/** Which of Spec's steps belongs to which of the five things the page speaks of. */
const PHASE: Record<string, PlanPhase> = {
  intake: "reading",
  plan: "outline",
  product: "outline",
  design: "outline",
  join: "outline",
  freeze: "outline",
  screens: "screens",
  copyl: "rules",
  assemble: "rules",
  verify: "checks",
  g2summary: "checks",
};

/** The steps of a run that writes a build book, with what is being done in each. Some run side by side. */
const BACKBONE = "Deciding what the app keeps and where each screen leads, and drawing up three looks";
const WRITING = "Writing every screen, and the messages and words that go with them";
const BOOK: Record<string, readonly [PlanPhase, string]> = {
  book_sort: ["reading", "Sorting what you asked for"],
  book_loosen: ["reading", "Separating what your app must do from how it may look"],
  book_backbone: ["outline", BACKBONE],
  book_looks: ["outline", BACKBONE],
  book_freeze: ["outline", "Fixing the names, so that every screen agrees"],
  book_anchors: ["screens", "Writing the most important screens first"],
  book_screens: ["screens", WRITING],
  book_side: ["screens", WRITING],
  book_connect: ["rules", "Checking that every button leads somewhere"],
  book_deepen: ["rules", "Asking what a builder would still have to guess"],
  book_family: ["rules", "Making screens of one kind behave alike"],
  book_verify: ["checks", "Reading the screens against each other"],
  book_words: ["rules", "Finishing every text in the app"],
  book_check: ["checks", "Checking the whole plan"],
  book_page: ["checks", "Preparing your choices"],
  book_print: ["checks", "Writing it all down"],
};

/** Why a run stopped, for a person. Spec's own messages are for programmers. */
const REASON: Record<string, string> = {
  budget_cap: "The spending limit is reached, so the plan stopped before it was finished.",
  budget_tripwire: "The spending limit is nearly reached, so the plan stopped before it was finished.",
  no_credit: "There is no credit left to go on with the plan.",
  rate_limit: "There was too much going on at once, so the plan had to stop.",
  crash: "Mobigen was started again in the middle of the plan. It can go on from where it was.",
  plan_invalid: "The first draft of the plan had mistakes that could not be put right.",
  missing_need: "The plan lacks something the build cannot do without.",
};

/** What an event needs to be told: the shape of the plan, or all of it. */
export type Needs = "outline" | "plan" | null;

export function needsOf(e: SpecEvent): Needs {
  if (e.type === "gate.opened") return e.data.gate === "g2" ? "plan" : "outline";
  // when "plan" begins the first list of screens is saved; when "screens" begins it is settled
  if (e.type === "step.started" && (e.step === "plan" || e.step === "screens")) return "outline";
  return e.type === "run.partial" && e.data.reason === "missing_need" ? "plan" : null;
}

export class SpecStory {
  /** What the person is asked to share out between now and later; null when nothing is asked. */
  parts: Part[] | null = null;
  /** The plan on the page, waiting for a yes: its version and its fingerprint. */
  offered: { version: number; hash: string } | null = null;
  /** The run ended by itself, and can be asked to go on. */
  halted = false;
  approved = false;
  /** The run writes a build book. Null until it is known. */
  book: boolean | null = null;
  /** How often a build book has asked for the yes: each time is a version. */
  private asked = 0;
  /** What is at work now: a change to a finished book has its own name. */
  private kind: "planning" | "updating_plan" = "planning";
  /** A change was begun, and its new plan does not wait for the yes yet. */
  private changing = false;
  private doing = "";
  private page = "";
  /** What the person let wait, sent but not told yet: the page follows Spec's word, not our own. */
  chosen: string[] | null = null;

  private begun = false;
  private work: "none" | "running" | "stopped" = "none";
  private usual: readonly [number, number] = USUAL.planning;
  private phase: PlanPhase | null = null;
  /** The fingerprint of the plan as it was last put together. */
  private latest = "";
  /** Every plan that was offered for approval, oldest first. */
  private hashes: string[] = [];
  /** Screens in the order Spec writes them, and the first screen of each batch that is done. */
  private order: string[] = [];
  private batches = new Map<number, string>();

  tell(e: SpecEvent, views: SpecViews): LiveEvent[] {
    const { at } = e;
    switch (e.type) {
      case "run.queued": {
        // the person chose something at the second yes: the parts it touches are written again
        if (e.data.change === true) {
          this.kind = "updating_plan";
          this.changing = true;
          this.phase = null;
          this.doing = "";
        }
        const estimate = object(e.data.estimate);
        const low = number(estimate.minutes_low);
        const high = number(estimate.minutes_high);
        if (low !== null && high !== null && high > 0) this.usual = [low * 60, high * 60];
        return [...this.begin(at), ...this.working(at)];
      }
      case "run.started":
      case "run.resumed":
        return [...this.begin(at), ...this.working(at)];

      case "step.started": {
        const [phase, doing = ""] = BOOK[e.step] ?? [PHASE[e.step]];
        const told: LiveEvent[] = [];
        if (doing) this.book = true;
        if (phase && (phase !== this.phase || doing !== this.doing)) {
          this.phase = phase;
          this.doing = doing;
          told.push({ at, type: "plan.phase", phase, ...(doing ? { doing } : {}) });
        }
        if (needsOf(e) && views.g15) told.push(this.outline(at, views));
        return told;
      }
      case "step.finished":
        return e.step === "screens" ? this.wrote(at, this.order) : [];
      case "checkpoint":
        return this.batchDone(at, text(e.data.batch));
      case "validators.done":
        if (e.data.gate === 3) this.latest = text(e.data.content_hash);
        return [];

      case "gate.opened": {
        if (e.data.taken_back === true) return this.tookBack(at, views);
        const rest = this.rested(at);
        this.changing = false;
        if (e.data.gate === "g2") {
          if (this.book) this.asked += 1;
          return [...rest, ...this.offer(at, views)];
        }
        const parts = partsOf(views.g15);
        this.parts = parts;
        const named = (later: boolean) =>
          parts
            .filter((p) => p.later === later)
            .map(({ id, name, why }) => ({ id, name, ...(why ? { why } : {}) }));
        return [
          { at, type: "plan.outline", outline: outlineOf(views, parts) },
          ...rest,
          { at, type: "plan.releases.asked", first: named(false), later: named(true) },
        ];
      }
      case "gate.closed": {
        if (e.data.gate !== "g15" || !this.parts) return [];
        const later = this.chosen ?? this.parts.filter((p) => p.later).map((p) => p.id);
        this.parts = null;
        this.chosen = null;
        return [{ at, type: "plan.releases.chosen", later }, ...this.working(at)];
      }

      case "run.finished": {
        this.approved = true;
        const hash = text(e.data.content_hash);
        const version = this.offered?.hash === hash ? this.offered.version : this.versionOf(hash);
        this.offered = null;
        const byHand = byHandOf(e.data);
        return [
          { at, type: "approved", approval: { gate: "plan", version, hash, at, by: "You" } },
          {
            at,
            type: "handover",
            handover: {
              to: "build",
              done: `Plan version ${version} approved and saved.`,
              next: byHand
                ? "The builder takes it from here. You start it yourself, with one command in a terminal."
                : "The builder takes it from here. It is not connected yet, so your project ends with the plan for now.",
              ...(byHand ? { byHand } : {}),
            },
          },
        ];
      }
      case "run.partial":
        return this.partial(at, text(e.data.reason), views);
      case "run.failed":
        this.halted = false;
        this.work = "none";
        // the plan from before the change is still there, and can be had back
        if (this.changing)
          return [
            {
              at,
              type: "work.failed",
              work: this.kind,
              code: "change_failed",
              text: "Something broke on our side while your choices were written in.",
              retry: false,
            },
          ];
        return [
          {
            at,
            type: "work.failed",
            work: "planning",
            code: "run_failed",
            text: "Something broke on our side while the plan was written. This plan cannot be finished any more.",
            retry: false,
          },
        ];
    }
    return [];
  }

  /** What has to move so that exactly these parts wait. */
  movesFor(later: readonly string[]) {
    return movesFor(this.parts ?? [], later);
  }

  /** Spec has a newer plan than the page: the new one, as the next version. Nothing when it is the same. */
  renew(at: number, views: SpecViews): LiveEvent[] {
    const hash = text(object(views.g2).content_hash);
    if (!hash || hash === this.offered?.hash) return [];
    this.latest = hash;
    return this.offer(at, views);
  }

  get running(): boolean {
    return this.work === "running";
  }

  /** A change ended without a new plan, so the one from before it can be had back. */
  get canTakeBack(): boolean {
    return this.changing && this.work !== "running";
  }

  /** The page goes on after a failure of its own; Spec itself never stopped. */
  again(at: number): LiveEvent {
    const usual = this.kind === "planning" ? this.usual : USUAL.updating_plan;
    return { at, type: "work.started", work: this.kind, usual, stoppable: true };
  }

  private begin(at: number): LiveEvent[] {
    if (this.begun) return [];
    this.begun = true;
    return [
      {
        at,
        type: "handover",
        handover: {
          to: "plan",
          done: "Your Brief is approved and saved.",
          next: "Now I'm planning every screen: what it shows, what it does and what it says when something goes wrong.",
          usual: `This usually takes ${spanText(this.usual)}.`,
          meanwhile: [
            this.book
              ? "When it is ready, you choose how your app looks."
              : "Open any screen as soon as it is written.",
            "You can close this page and come back.",
          ],
        },
      },
    ];
  }

  private working(at: number): LiveEvent[] {
    const was = this.work;
    this.halted = false;
    this.work = "running";
    if (was === "running") return [];
    if (was === "stopped") return [{ at, type: "work.resumed", work: this.kind }];
    return [this.again(at)];
  }

  /** The change is gone: the plan of before it waits for the yes, and is no new version. */
  private tookBack(at: number, views: SpecViews): LiveEvent[] {
    this.changing = false;
    this.halted = false;
    // what went wrong on the page goes away when something works, and this did
    const works = this.work === "none" ? [this.again(at)] : [];
    this.work = "running";
    return [
      ...works,
      ...this.rested(at),
      ...this.offer(at, views),
      {
        at,
        type: "notice",
        tone: "info",
        text: "The change is taken back. Your plan is as it was before it, and you can approve it.",
      },
    ];
  }

  /** It is the person's turn. */
  private rested(at: number): LiveEvent[] {
    if (this.work === "none") return [];
    this.work = "none";
    return [{ at, type: "work.finished", work: this.kind }];
  }

  private outline(at: number, views: SpecViews): LiveEvent {
    const outline = outlineOf(views);
    this.order = outline.screens
      .filter((s) => s.release === "first")
      .map((s) => s.id)
      .sort();
    this.batches.clear();
    return { at, type: "plan.outline", outline };
  }

  /** The batch says its place and its first screen ("scrn-003-SCR-S014"), not which others it has. */
  private batchDone(at: number, name: string): LiveEvent[] {
    const [, n = "", first = ""] = /^scrn-(\d+)-(.+)$/.exec(name) ?? [];
    if (!first) return [];
    this.batches.set(Number(n), first);
    // it reaches as far as the next one begins, once that is known; until then only its first is certain
    const reach = (batch: number): string[] => {
      const from = this.batches.get(batch);
      const next = this.batches.get(batch + 1);
      if (!from) return [];
      const start = this.order.indexOf(from);
      const end = next ? this.order.indexOf(next) : -1;
      return start < 0 || end <= start ? [from] : this.order.slice(start, end);
    };
    return this.wrote(at, [...reach(Number(n) - 1), ...reach(Number(n))]);
  }

  private wrote(at: number, ids: readonly string[]): LiveEvent[] {
    return ids.length > 0 ? [{ at, type: "plan.screens", ids: [...new Set(ids)] }] : [];
  }

  private versionOf(hash: string): number {
    if (!this.hashes.includes(hash)) this.hashes.push(hash);
    return this.hashes.indexOf(hash) + 1;
  }

  /**
   * The events of a build book carry no fingerprint, so its versions are counted by how often it asked. A newer
   * book that reaches the page before its event counts one more.
   */
  private bookVersion(hash: string): number {
    const before = this.offered;
    const next = before && before.hash !== hash ? before.version + 1 : (before?.version ?? 1);
    return Math.max(this.asked, next);
  }

  private offer(at: number, views: SpecViews): LiveEvent[] {
    const hash = text(object(views.g2).content_hash);
    const version = this.book ? this.bookVersion(hash) : this.versionOf(this.latest || hash);
    // the answers are of now; a plan that was offered before this one only counts
    if (!hash || (this.latest && this.latest !== hash)) return [];
    const same = this.offered?.hash === hash;
    if (!this.book && same) return [];
    const plan = planOf(views, version);
    // a book can ask again with the same fingerprint and a page that says something else
    const page = JSON.stringify(plan.book ?? null);
    if (same && this.offered?.version === version && this.page === page) return [];
    this.page = page;
    const first = this.offered === null;
    this.offered = { version, hash };
    if (first) return [{ at, type: "plan.ready", plan }];
    return [
      ...this.wrote(
        at,
        plan.screens.map((x) => x.id),
      ),
      {
        at,
        type: "plan.changed",
        plan,
        summary: this.book
          ? `The plan was written again with your choices. This is version ${version}.`
          : `The plan was written again. This is version ${version}.`,
      },
    ];
  }

  private partial(at: number, reason: string, views: SpecViews): LiveEvent[] {
    this.halted = true;
    if (reason === "stop") {
      const was = this.work;
      this.work = "stopped";
      const stopped: LiveEvent = { at, type: "work.stopped", work: this.kind };
      return was === "running" ? [stopped] : [this.again(at), stopped];
    }
    this.work = "none";
    const told: LiveEvent[] = [];
    let why = REASON[reason] ?? "The plan stopped before it was finished.";
    if (reason === "missing_need") {
      // what is written can be read, but it is no plan to say yes to
      if (views.g15) told.push({ at, type: "plan.outline", outline: outlineOf(views) });
      const missing = rows(object(views.g2).risks)
        .map((r) => /something it needs: (.+?)\.?$/.exec(text(r.text))?.[1])
        .find(Boolean);
      if (missing) why = lacks(missing);
    }
    told.push({
      at,
      type: "work.failed",
      work: this.kind,
      code: reason || "run_failed",
      text: why,
      // going on would find the same thing missing
      retry: reason !== "missing_need",
    });
    return told;
  }
}
