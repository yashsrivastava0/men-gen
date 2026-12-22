import { ChevronLeft, MessageSquare, Smartphone } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { AppTopBar } from "~/components/nav/AppTopBar";
import {
  type DemoNote,
  type DemoProject,
  STAGE_LABEL,
  STAGES,
  type Stage,
  useProjects,
} from "~/demo/projects";
import { buildThread } from "~/demo/thread";
import type { Scenario } from "~/demo/types";
import {
  answeredGroups,
  briefDoc,
  checkpointOf,
  fillAnswers,
  groupQuestions,
  planDoc,
  previewAfter,
  researchAt,
  shortHash,
  stageIndex,
} from "~/demo/workspace";
import { cn } from "~/lib/cn";
import { PREVIEW_SIDE } from "~/lib/layout";
import { BriefView } from "./BriefView";
import { DocSkeleton, ui } from "./bits";
import { ChatThread, type ThreadActions, type View } from "./ChatThread";
import { Composer } from "./Composer";
import { PhoneStage } from "./PhoneStage";
import { PlanView } from "./PlanView";
import { PreviewPane } from "./PreviewPane";
import { ResearchView } from "./ResearchView";
import { Stepper } from "./Stepper";

type PendingKind = "reply" | "brief" | "plan" | "research" | "handoff";
interface Pending {
  kind: PendingKind;
  label?: string;
}

const VIEW_OF: Record<Stage, View> = {
  interview: "preview",
  brief: "brief",
  research: "research",
  plan: "plan",
  handoff: "plan",
};

const PLACEHOLDER: Record<Stage, string> = {
  interview: "Add a detail, or ask me something…",
  brief: "What should change in the Brief?",
  research: "Anything the plan should know?",
  plan: "What should change in the plan?",
  handoff: "The plan is with the builder",
};

/** How long Mobigen "works" before each reply (the demo has no server; this keeps the rhythm). */
const WAIT = { reply: 950, doc: 1700, research: 900, handoff: 1300 } as const;

function useShortHash(content: unknown): string | null {
  const [hash, setHash] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    shortHash(content).then((h) => live && setHash(h));
    return () => {
      live = false;
    };
  }, [content]);
  return hash;
}

const noteId = () => `n-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/**
 * The signed-in workspace (screens 6 to 10 of WEBSITE-V4.md): the conversation on one side,
 * the live preview and the documents on the other, the five steps across the top bar.
 * Every change goes through the projects store; the conversation is derived from it.
 */
export function Workspace({ project, scenario }: { project: DemoProject; scenario: Scenario }) {
  const update = useProjects((s) => s.update);
  const { id, stage, answers, notes, briefVersion, planVersion, researchChoices } = project;
  const at = stageIndex(stage);
  const groups = useMemo(() => groupQuestions(scenario), [scenario]);

  // ---- documents and their hashes --------------------------------------------------------
  const brief = useMemo(
    () => briefDoc(scenario, { answers, notes, briefVersion }),
    [scenario, answers, notes, briefVersion],
  );
  const plan = useMemo(
    () => planDoc(scenario, { answers, notes, planVersion, researchChoices }),
    [scenario, answers, notes, planVersion, researchChoices],
  );
  const briefHash = useShortHash(brief);
  const planHash = useShortHash(plan);

  // ---- Mobigen at work ---------------------------------------------------------------------
  const [pending, setPending] = useState<Pending | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const wait = useCallback((ms: number, p: Pending) => {
    window.clearTimeout(timer.current);
    setPending(p);
    timer.current = window.setTimeout(() => setPending(null), ms);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  // ---- what the right side shows, and which pane a phone shows -------------------------------
  const [view, setView] = useState<View>(VIEW_OF[stage]);
  useEffect(() => {
    setView(VIEW_OF[stage]);
  }, [stage]);
  const available: Record<View, boolean> = {
    preview: true,
    brief: at >= stageIndex("brief"),
    research: at >= stageIndex("research"),
    plan: at >= stageIndex("plan"),
  };
  const [pane, setPane] = useState<"chat" | "preview">("chat");
  const [unseen, setUnseen] = useState(false);

  // ---- research playback -----------------------------------------------------------------
  const duration = useMemo(() => scenario.research.reduce((m, e) => Math.max(m, e.at), 0), [scenario]);
  const elapsedRef = useRef(0);
  const [elapsed, setElapsed] = useState(0);
  const running = stage === "research" && !project.researchDone && !pending;
  useEffect(() => {
    if (stage === "research" && !project.researchDone) {
      elapsedRef.current = 0;
      setElapsed(0);
    }
  }, [stage, project.researchDone]);
  useEffect(() => {
    if (!running) return;
    const start = performance.now() - elapsedRef.current;
    const tick = window.setInterval(() => {
      const e = Math.min(performance.now() - start, duration);
      elapsedRef.current = e;
      setElapsed(e);
      if (e >= duration) {
        window.clearInterval(tick);
        update(id, { researchDone: true });
      }
    }, 120);
    return () => window.clearInterval(tick);
  }, [running, duration, id, update]);
  const researchElapsed = project.researchDone ? (project.researchSkippedAt ?? duration) : elapsed;
  const research = useMemo(() => researchAt(scenario.research, researchElapsed), [scenario, researchElapsed]);

  // ---- the preview -----------------------------------------------------------------------
  const preview = useMemo(
    () => (at > 0 ? previewAfter(scenario, "all") : previewAfter(scenario, answeredGroups(groups, answers))),
    [scenario, groups, answers, at],
  );
  const firstPreview = useRef(true);
  // biome-ignore lint/correctness/useExhaustiveDependencies: mark the Preview switch when the right side changes
  useEffect(() => {
    if (firstPreview.current) {
      firstPreview.current = false;
      return;
    }
    if (pane === "chat") setUnseen(true);
  }, [preview.screenId, preview.reveal, stage]);

  // ---- the conversation ------------------------------------------------------------------
  const entries = useMemo(
    () => buildThread(scenario, project, { pending: pending ? { label: pending.label } : null }),
    [scenario, project, pending],
  );
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const firstScroll = useRef(true);
  const lastKey = entries.at(-1)?.key;
  // biome-ignore lint/correctness/useExhaustiveDependencies: follow the newest entry
  useEffect(() => {
    const box = scrollRef.current;
    if (!box) return;
    const behavior = firstScroll.current ? "auto" : "smooth";
    firstScroll.current = false;
    // Like a chat app: the person's latest message moves to the top and the reply follows
    // below it; when everything after it fits, simply show the end.
    const items = Array.from(box.querySelectorAll<HTMLElement>(":scope > ol > li"));
    const mine = items.filter((li) => li.dataset.from === "you").at(-1);
    const end = box.scrollHeight - box.clientHeight;
    const top = mine ? Math.min(end, mine.offsetTop - 16) : end;
    box.scrollTo({ top: Math.max(0, top), behavior });
  }, [lastKey, entries.length]);

  const now = () => new Date().toISOString();

  const actions: ThreadActions = {
    submitGroup: (group, given) => {
      const last = group === groups.length - 1;
      update(id, { answers: { ...answers, ...given }, ...(last ? { stage: "brief" as const } : {}) });
      if (last) wait(WAIT.doc, { kind: "brief", label: "Writing your Brief…" });
      else wait(WAIT.reply, { kind: "reply" });
    },
    decideRest: (group, given) => {
      const filled = fillAnswers(scenario, { ...answers, ...given }, "youDecide", group);
      update(id, { answers: filled, decidedRestFrom: group, stage: "brief" });
      wait(WAIT.doc, { kind: "brief", label: "Writing your Brief…" });
    },
    approveBrief: () => {
      if (!briefHash) return;
      update(id, {
        briefApproval: { version: brief.version, hash: briefHash, at: now() },
        stage: "research",
        researchDone: false,
        researchSkippedAt: undefined,
      });
      wait(WAIT.research, { kind: "research" });
    },
    approvePlan: () => {
      if (!planHash) return;
      update(id, { planApproval: { version: plan.version, hash: planHash, at: now() }, stage: "handoff" });
      wait(WAIT.handoff, { kind: "handoff", label: "Sending the plan to the builder…" });
    },
    change: () => {
      setPane("chat");
      requestAnimationFrame(() => composerRef.current?.focus());
    },
    skipResearch: () => update(id, { researchDone: true, researchSkippedAt: Math.round(elapsedRef.current) }),
    chooseConfirm: (index, choice) =>
      update(id, { researchChoices: { ...(researchChoices ?? {}), [String(index)]: choice } }),
    writePlan: () => {
      update(id, { stage: "plan" });
      wait(WAIT.doc, { kind: "plan", label: "Writing your plan…" });
    },
    open: (v) => {
      setView(v);
      setPane("preview");
      setUnseen(false);
    },
  };

  const sendNote = (text: string) => {
    const bumpBrief = stage === "brief" && !project.briefApproval;
    const bumpPlan = stage === "plan" && !project.planApproval;
    const version = bumpBrief ? (briefVersion ?? 1) + 1 : bumpPlan ? (planVersion ?? 1) + 1 : undefined;
    const note: DemoNote = {
      id: noteId(),
      text,
      stage,
      after: checkpointOf(scenario, project),
      version,
      at: now(),
    };
    update(id, {
      notes: [...(notes ?? []), note],
      ...(bumpBrief ? { briefVersion: version } : {}),
      ...(bumpPlan ? { planVersion: version } : {}),
    });
    if (bumpBrief) wait(WAIT.doc, { kind: "brief", label: "Updating your Brief…" });
    else if (bumpPlan) wait(WAIT.doc, { kind: "plan", label: "Updating your plan…" });
    else wait(WAIT.reply, { kind: "reply" });
  };

  // ---- layout ----------------------------------------------------------------------------
  const left = PREVIEW_SIDE === "right";
  const showPane = (p: "chat" | "preview") => {
    setPane(p);
    if (p === "preview") setUnseen(false);
  };

  const rightView =
    view === "preview" ? (
      <PhoneStage
        scenario={scenario}
        preview={preview}
        growing={at === 0}
        fresh={at === 0 && answeredGroups(groups, answers) === 0}
      />
    ) : view === "brief" ? (
      pending?.kind === "brief" ? (
        <DocSkeleton label={pending.label ?? "Writing your Brief…"} />
      ) : (
        <BriefView doc={brief} title={project.title} hash={briefHash} approval={project.briefApproval} />
      )
    ) : view === "research" ? (
      <ResearchView
        progress={research}
        elapsed={researchElapsed}
        running={stage === "research" && !project.researchDone}
        skipped={project.researchSkippedAt !== undefined}
        choices={researchChoices ?? {}}
        onSkip={actions.skipResearch}
      />
    ) : pending?.kind === "plan" ? (
      <DocSkeleton label={pending.label ?? "Writing your plan…"} />
    ) : (
      <PlanView
        doc={plan}
        scenario={scenario}
        title={project.title}
        hash={planHash}
        approval={project.planApproval}
        handedOff={stage === "handoff" && pending?.kind !== "handoff"}
      />
    );

  return (
    <div className="flex h-dvh flex-col">
      <AppTopBar>
        <Link
          to="/app"
          aria-label="All projects"
          className="-mr-1 hidden h-9 w-9 shrink-0 place-items-center rounded-full transition-colors hover:bg-white/30 sm:grid"
        >
          <ChevronLeft className="h-5 w-5" strokeWidth={2} />
        </Link>
        <div className="min-w-0 leading-tight">
          <h1 className="truncate text-[15px] font-[660] tracking-[-0.015em]">{project.title}</h1>
          <p className="hidden truncate text-[13px] text-[var(--glass-text)]/65 md:block">
            {scenario.preview.appName} · example project
          </p>
          {/* below md the five steps do not fit: the current one sits under the title */}
          <p className="truncate text-[13px] text-[var(--glass-text)]/70 md:hidden">
            Step <span className="tabular">{at + 1}</span> of {STAGES.length} · {STAGE_LABEL[stage]}
          </p>
        </div>
        <Stepper stage={stage} className="mx-auto shrink-0" />
      </AppTopBar>

      <div
        className={cn(
          "grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] gap-3 p-3 max-md:pb-2",
          left
            ? "md:grid-cols-[380px_minmax(0,1fr)] xl:grid-cols-[460px_minmax(0,1fr)]"
            : "md:grid-cols-[minmax(0,1fr)_380px] xl:grid-cols-[minmax(0,1fr)_460px]",
        )}
      >
        <section
          aria-label="Conversation"
          className={cn(
            ui.sheet,
            "flex min-h-0 flex-col overflow-hidden rounded-[22px]",
            !left && "md:order-2",
            pane !== "chat" && "max-md:hidden",
          )}
        >
          <div
            ref={scrollRef}
            className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-5 pb-6 [mask-image:linear-gradient(to_bottom,transparent,black_18px,black_calc(100%-18px),transparent)] sm:px-5"
          >
            <ChatThread
              entries={entries}
              scenario={scenario}
              project={project}
              groups={groups}
              brief={brief}
              briefHash={briefHash}
              plan={plan}
              planHash={planHash}
              research={research}
              researchElapsed={researchElapsed}
              actions={actions}
            />
          </div>
          <div className="border-t border-[var(--hairline)] p-3">
            <Composer
              inputRef={composerRef}
              placeholder={PLACEHOLDER[stage]}
              onSend={sendNote}
              disabled={stage === "handoff"}
            />
          </div>
        </section>

        <PreviewPane
          view={view}
          available={available}
          onView={setView}
          // a document being written is a placeholder; the finished one arrives in its place
          contentKey={(view === "brief" || view === "plan") && pending?.kind === view ? "writing" : "ready"}
          className={cn(pane !== "preview" && "max-md:hidden")}
        >
          {rightView}
        </PreviewPane>
      </div>

      <nav
        aria-label="Show"
        className="flex justify-center px-3 pb-[max(10px,env(safe-area-inset-bottom))] md:hidden"
      >
        <div className={cn(ui.sheet, "flex gap-1 rounded-full p-1")}>
          {(
            [
              ["chat", "Chat", MessageSquare],
              ["preview", "Preview", Smartphone],
            ] as const
          ).map(([p, label, Icon]) => (
            <button
              key={p}
              type="button"
              aria-pressed={pane === p}
              onClick={() => showPane(p)}
              className={cn(
                "relative inline-flex h-10 items-center gap-2 rounded-full px-5 text-[15px] font-[620] transition-colors",
                pane === p
                  ? "bg-white text-[var(--color-navy)] shadow-[0_1px_2px_rgb(10_25_50/0.12),0_4px_12px_-6px_var(--glass-shade)] [html[data-phase=night]_&]:bg-white/16 [html[data-phase=night]_&]:text-[var(--ink)]"
                  : "text-[var(--glass-text)]/80 hover:text-[var(--glass-text)]",
              )}
            >
              <Icon className="h-4 w-4" strokeWidth={2} />
              {label}
              {p === "preview" && unseen && pane !== "preview" && (
                <>
                  <span className="absolute top-2 right-3 h-2 w-2 rounded-full bg-sky" />
                  <span className="sr-only">(updated)</span>
                </>
              )}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
