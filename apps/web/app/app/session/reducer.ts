import type {
  BuildFile,
  BuildState,
  ChatEntry,
  DocVersion,
  Fact,
  Gate,
  PlanOutline,
  PlanState,
  ProjectState,
  ResearchState,
  Step,
  StudioEvent,
} from "./types";
import { STEPS } from "./types";

/**
 * The project as its events tell it. One pure function: the same log always gives the same state, so a
 * refresh, a second tab and a lost connection all end up in the same place.
 */
export function emptyState(): ProjectState {
  return {
    seq: 0,
    step: "questions",
    idea: "",
    title: "",
    size: null,
    package: null,
    work: null,
    failure: null,
    chat: [],
    understood: null,
    batches: [],
    answers: {},
    progress: { answered: 0, about: null },
    soFar: [],
    stillOpen: [],
    sketch: null,
    brief: null,
    research: null,
    skipsResearch: false,
    plan: null,
    build: null,
    approvals: {},
    versions: [],
    sources: [],
    refused: null,
  };
}

export const stepIndex = (step: Step): number => STEPS.indexOf(step);

/** The later of two steps: a project never goes back a step on its own. */
const further = (a: Step, b: Step): Step => (stepIndex(b) > stepIndex(a) ? b : a);

const EMPTY_COUNTS = { searches: 0, pages: 0, facts: 0, topicsDone: 0, topicsTotal: 0 };

const emptyPlan = (at: number): PlanState => ({
  phase: "reading",
  startedAt: at,
  outline: null,
  written: [],
  releases: null,
  doc: null,
  lastChange: null,
});

/** Replaces the item with the same id, or adds it at the end. */
function upsert<T extends { id: string }>(list: readonly T[], item: T): T[] {
  const at = list.findIndex((x) => x.id === item.id);
  if (at < 0) return [...list, item];
  const next = [...list];
  next[at] = item;
  return next;
}

/** As long as the plan does not say what kind of screen it is, a screen is drawn as in the Brief. */
function drawnAsBefore(plan: PlanOutline, brief: ProjectState["brief"]): PlanOutline {
  if (!brief || plan.screens.every((x) => x.pattern)) return plan;
  const kinds = new Map(brief.screens.map((x) => [x.id, x.pattern]));
  return {
    ...plan,
    screens: plan.screens.map((x) => {
      const pattern = x.pattern ?? kinds.get(x.id);
      return pattern ? { ...x, pattern } : x;
    }),
  };
}

const versionOf = (
  doc: DocVersion["doc"],
  content: { version: number; hash: string },
  at: number,
  summary: string,
): DocVersion => ({ doc, version: content.version, hash: content.hash, at, summary });

const patchFile = (build: BuildState, path: string, patch: (f: BuildFile) => BuildFile): BuildFile[] =>
  build.files.map((f) => (f.path === path ? patch(f) : f));

/** What an entry of the conversation needs besides its own content. */
type NewEntry = ChatEntry extends infer E
  ? E extends ChatEntry
    ? Omit<E, "id" | "at" | "step">
    : never
  : never;

const isLook = (s: ProjectState, cardId: string): boolean =>
  s.batches.some((b) => b.groups.some((g) => g.cards.some((c) => c.id === cardId && c.lookQuestion)));

function reduceOne(s: ProjectState, e: StudioEvent): ProjectState {
  const say = (entry: NewEntry, step: Step = s.step): ChatEntry[] => [
    ...s.chat,
    { ...entry, id: `e${e.seq}`, at: e.at, step } as ChatEntry,
  ];
  const research = (patch: (r: ResearchState) => ResearchState): ProjectState =>
    s.research ? { ...s, research: patch(s.research) } : s;
  const plan = (patch: (p: PlanState) => PlanState): ProjectState => ({
    ...s,
    plan: patch(s.plan ?? emptyPlan(e.at)),
  });
  const build = (patch: (b: BuildState) => BuildState): ProjectState =>
    s.build ? { ...s, build: patch(s.build) } : s;

  switch (e.type) {
    case "project.started":
      return { ...s, idea: e.idea, title: e.title, chat: say({ kind: "idea", from: "you", text: e.idea }) };
    case "project.named":
      return { ...s, title: e.title };
    case "size.known":
      return { ...s, size: e.size };
    case "package.ready":
      return { ...s, package: e.package, size: e.package?.size ?? s.size };

    case "work.started":
      return {
        ...s,
        failure: null,
        refused: null,
        work: {
          kind: e.work,
          since: e.at,
          usual: e.usual,
          stoppable: e.stoppable ?? false,
          ...(e.playsIn ? { playsIn: e.playsIn } : {}),
        },
      };
    case "work.finished":
      return s.work?.kind === e.work ? { ...s, work: null } : s;
    case "work.stopped":
      return s.work?.kind === e.work ? { ...s, work: { ...s.work, stopped: true } } : s;
    case "work.resumed":
      return s.work?.kind === e.work ? { ...s, work: { ...s.work, stopped: false } } : s;
    case "work.failed":
      return { ...s, work: null, failure: { work: e.work, code: e.code, text: e.text, retry: e.retry } };

    case "said":
      return {
        ...s,
        chat: say({ kind: "text", from: e.from, text: e.text, ...(e.about ? { about: e.about } : {}) }),
      };
    case "notice":
      return {
        ...s,
        chat: say({
          kind: "notice",
          from: "mobigen",
          tone: e.tone,
          text: e.text,
          ...(e.command ? { command: e.command } : {}),
          ...(e.label ? { label: e.label } : {}),
        }),
      };
    case "handover": {
      const to: Step = e.handover.to === "server" ? "build" : e.handover.to;
      const step = further(s.step, to);
      const skipsResearch = s.skipsResearch && to !== "research";
      return {
        ...s,
        step,
        skipsResearch,
        chat: say({ kind: "handover", from: "mobigen", handover: e.handover }, step),
      };
    }

    case "source.added":
      return { ...s, sources: upsert(s.sources, e.source) };

    // ---- questions ---------------------------------------------------------------------------
    case "understood":
      return {
        ...s,
        understood: { items: e.items, unclear: e.unclear },
        chat: s.understood ? s.chat : say({ kind: "understood", from: "mobigen" }),
      };
    case "understood.corrected":
      if (!s.understood) return s;
      return {
        ...s,
        understood: {
          ...s.understood,
          items: s.understood.items.map((i) => (i.id === e.id ? { ...i, value: e.value, source: "you" } : i)),
        },
      };
    case "questions.asked":
      return {
        ...s,
        progress: e.progress,
        batches: upsert(s.batches, { ...e.batch, sentAt: null, decidedRest: false }),
      };
    case "question.reworded":
      return {
        ...s,
        batches: s.batches.map((b) => ({
          ...b,
          groups: b.groups.map((g) => ({
            ...g,
            cards: g.cards.map((c) => (c.id === e.card.id ? e.card : c)),
          })),
        })),
      };
    case "answers.sent": {
      const answers = { ...s.answers };
      for (const record of e.answers) answers[record.cardId] = record;
      return {
        ...s,
        answers,
        // the questions about the look are not counted among the others
        progress: { ...s.progress, answered: Object.keys(answers).filter((id) => !isLook(s, id)).length },
        batches: s.batches.map((b) =>
          b.id === e.batchId ? { ...b, sentAt: e.at, decidedRest: e.decidedRest } : b,
        ),
        chat: say({ kind: "answers", from: "you", batchId: e.batchId, decidedRest: e.decidedRest }),
      };
    }
    case "answer.changed":
      return {
        ...s,
        answers: { ...s.answers, [e.record.cardId]: e.record },
        chat: say({ kind: "changed_answer", from: "you", cardId: e.record.cardId, text: e.record.text }),
      };
    case "sofar":
      return { ...s, soFar: e.rows, stillOpen: e.open };
    case "sketch":
      return { ...s, sketch: e.sketch };

    // ---- the Brief ---------------------------------------------------------------------------
    case "brief.ready":
      return {
        ...s,
        brief: e.brief,
        step: further(s.step, "brief"),
        versions: [...s.versions, { ...versionOf("brief", e.brief, e.at, "First version"), brief: e.brief }],
      };
    case "brief.changed":
      return {
        ...s,
        brief: e.brief,
        refused: null,
        versions: [...s.versions, { ...versionOf("brief", e.brief, e.at, e.summary), brief: e.brief }],
        chat: e.summary ? say({ kind: "text", from: "mobigen", text: e.summary }) : s.chat,
      };
    case "brief.version":
      return {
        ...s,
        versions: [...s.versions, versionOf("brief", e, e.at, e.summary)],
        chat: e.summary ? say({ kind: "text", from: "mobigen", text: e.summary }) : s.chat,
      };
    case "assumption.decided":
      if (!s.brief) return s;
      return {
        ...s,
        brief: {
          ...s.brief,
          assumptions: s.brief.assumptions.map((a) =>
            a.id === e.id ? { ...a, decision: e.decision, ...(e.value ? { value: e.value } : {}) } : a,
          ),
        },
      };

    // ---- approvals ---------------------------------------------------------------------------
    case "approved":
      return {
        ...s,
        refused: null,
        approvals: { ...s.approvals, [e.approval.gate]: e.approval },
        chat: say({ kind: "approved", from: "you", approval: e.approval }),
        build: e.approval.gate === "look" && s.build ? { ...s.build, look: null } : s.build,
      };
    case "approval.refused":
      return { ...s, refused: { gate: e.gate, reason: e.reason, text: e.text } };

    // ---- research ----------------------------------------------------------------------------
    case "research.skipped":
      return { ...s, skipsResearch: true };
    case "research.planned":
      return {
        ...s,
        step: further(s.step, "research"),
        research: {
          status: "running",
          startedAt: e.at,
          topics: e.topics,
          facts: [],
          now: null,
          counts: { ...EMPTY_COUNTS, topicsTotal: e.topics.length },
          result: null,
        },
      };
    case "research.now":
      return research((r) => ({ ...r, now: e.activity }));
    case "research.fact":
      return research((r) => ({ ...r, facts: mergeFact(r.facts, e.fact) }));
    case "research.topic":
      return research((r) => ({
        ...r,
        topics: r.topics.map((t) =>
          t.id === e.id ? { ...t, state: e.state, filled: e.filled ?? t.filled } : t,
        ),
      }));
    case "research.counts":
      return research((r) => ({ ...r, counts: e.counts }));
    case "research.finished":
      return research((r) => ({
        ...r,
        status: e.partial ? "partial" : "finished",
        now: null,
        result: e.result,
        // a topic that never got its closing event is settled now
        topics:
          e.topics ??
          r.topics.map((t) =>
            t.state === "waiting" || t.state === "checking"
              ? { ...t, state: t.filled > 0 ? "partly" : "dropped" }
              : t,
          ),
        facts: e.facts
          ? // the saved findings; what did not hold up is not among them, and stays counted
            [...e.facts, ...r.facts.filter((f) => f.state === "set_aside")]
          : // a fact that was still being checked is settled too
            r.facts.map((f) => (f.state === "checking" ? { ...f, state: "set_aside" } : f)),
      }));
    case "research.decided":
      return research((r) =>
        r.result
          ? {
              ...r,
              result: {
                ...r.result,
                changes: r.result.changes.map((c) => (c.id === e.id ? { ...c, decision: e.decision } : c)),
              },
            }
          : r,
      );

    // ---- the plan ----------------------------------------------------------------------------
    case "plan.phase":
      return {
        ...plan(({ doing: _, ...p }) => ({ ...p, phase: e.phase, ...(e.doing ? { doing: e.doing } : {}) })),
        step: further(s.step, "plan"),
      };
    case "plan.outline":
      return plan((p) => ({ ...p, outline: drawnAsBefore(e.outline, s.brief) }));
    case "plan.releases.asked":
      return plan((p) => ({ ...p, releases: { first: e.first, later: e.later, chosen: null } }));
    case "plan.releases.chosen":
      return plan((p) => (p.releases ? { ...p, releases: { ...p.releases, chosen: e.later } } : p));
    case "plan.screens":
      return plan((p) => ({ ...p, written: [...new Set([...p.written, ...e.ids])] }));
    case "plan.ready":
      return {
        ...plan((p) => ({
          ...p,
          phase: "checks",
          outline: drawnAsBefore(e.plan, s.brief),
          doc: e.plan,
          written: e.plan.screens.map((x) => x.id),
        })),
        versions: [...s.versions, versionOf("plan", e.plan, e.at, "First version")],
      };
    case "plan.changed":
      return {
        ...plan((p) => ({
          ...p,
          doc: e.plan,
          outline: drawnAsBefore(e.plan, s.brief),
          lastChange: e.summary || null,
        })),
        refused: null,
        versions: [...s.versions, versionOf("plan", e.plan, e.at, e.summary)],
        chat: e.summary ? say({ kind: "text", from: "mobigen", text: e.summary }) : s.chat,
      };

    // ---- the build ---------------------------------------------------------------------------
    case "build.started":
      return {
        ...s,
        step: "build",
        build: {
          startedAt: e.at,
          engine: "app",
          tasks: e.tasks.map((t) => ({ ...t, state: "waiting" })),
          files: e.files.map((f) => ({ ...f, state: "waiting", text: "" })),
          activePath: null,
          checks: [],
          readyScreens: [],
          look: null,
          finished: null,
        },
      };
    case "engine.changed":
      return build((b) => ({ ...b, engine: e.engine }));
    case "task.started":
      return build((b) => ({
        ...b,
        tasks: b.tasks.map((t) => (t.id === e.id ? { ...t, state: "doing" } : t)),
      }));
    case "task.finished":
      return build((b) => ({
        ...b,
        tasks: b.tasks.map((t) => (t.id === e.id ? { ...t, state: e.ok ? "done" : "failed" } : t)),
      }));
    case "file.opened":
      return build((b) => ({
        ...b,
        activePath: e.path,
        files: patchFile(b, e.path, (f) => ({ ...f, state: "writing", text: "" })),
      }));
    case "file.delta":
      return build((b) => ({ ...b, files: patchFile(b, e.path, (f) => ({ ...f, text: f.text + e.text })) }));
    case "file.saved":
      return build((b) => ({ ...b, files: patchFile(b, e.path, (f) => ({ ...f, state: "saved" })) }));
    case "check.result":
      return build((b) => ({ ...b, checks: upsert(b.checks, e.check) }));
    case "preview.ready":
      return build((b) =>
        b.readyScreens.includes(e.screenId) ? b : { ...b, readyScreens: [...b.readyScreens, e.screenId] },
      );
    case "gate.opened":
      return e.gate === "look" ? build((b) => ({ ...b, look: { version: e.version, hash: e.hash } })) : s;
    case "build.finished":
      return build((b) => ({ ...b, finished: e.text }));
  }
}

/** A fact can come again: checked, better supported, or set aside. A checked one never goes back to checking. */
function mergeFact(facts: readonly Fact[], fact: Fact): Fact[] {
  const old = facts.find((f) => f.id === fact.id);
  if (old && old.state !== "checking" && fact.state === "checking") return facts as Fact[];
  return upsert(facts, old ? { ...old, ...fact } : fact);
}

/** Folds events into the state, dropping any that were already applied. */
export function reduce(state: ProjectState, events: readonly StudioEvent[]): ProjectState {
  let s = state;
  for (const e of events) {
    if (e.seq <= s.seq) continue;
    s = { ...reduceOne(s, e), seq: e.seq };
  }
  return s;
}

// ---- small questions the screens ask -------------------------------------------------------------

export type Turn = "you" | "mobigen" | "done";

/** Whose turn it is: the person's, ours, or nobody's (finished). */
export function turnOf(s: ProjectState): Turn {
  if (s.build?.finished) return "done";
  if (s.failure) return "you";
  if (s.plan?.releases && !s.plan.releases.chosen) return "you";
  if (s.build?.look) return "you";
  if (s.work && !s.work.stopped) return "mobigen";
  if (s.approvals.plan && !s.build) return "done";
  return "you";
}

/** The batch waiting for answers. */
export const openBatch = (s: ProjectState) => s.batches.find((b) => b.sentAt === null) ?? null;

/** The document a gate approves, as it stands now. */
export function gateTarget(s: ProjectState, gate: Gate): { version: number; hash: string } | null {
  const doc = gate === "brief" ? s.brief : gate === "plan" ? s.plan?.doc : s.build?.look;
  return doc ? { version: doc.version, hash: doc.hash } : null;
}

/** A step can be opened once the project has reached it. */
export const canOpen = (s: ProjectState, step: Step): boolean =>
  stepIndex(step) <= stepIndex(s.step) && !(step === "research" && s.skipsResearch && !s.research);
