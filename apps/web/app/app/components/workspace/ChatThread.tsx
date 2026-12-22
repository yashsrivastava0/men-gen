import { ArrowUpRight, FastForward } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { LogoMark } from "~/components/brand/Logo";
import type { Answer, DemoProject } from "~/demo/projects";
import type { ThreadEntry } from "~/demo/thread";
import type { Scenario } from "~/demo/types";
import {
  answerText,
  type BriefDoc,
  isAssumed,
  type PlanDoc,
  type QuestionGroup,
  type ResearchProgress,
} from "~/demo/workspace";
import { cn } from "~/lib/cn";
import { Chip, TypingDots } from "./bits";
import { ApprovedBubble, GateCard, HandoffCard, ResearchDoneCard, ResearchLiveCard } from "./ChatCards";
import { QuestionCard } from "./QuestionCard";

export type View = "preview" | "brief" | "research" | "plan";

export interface ThreadActions {
  submitGroup: (group: number, answers: Record<string, Answer>) => void;
  decideRest: (group: number, answers: Record<string, Answer>) => void;
  approveBrief: () => void;
  approvePlan: () => void;
  change: (what: "brief" | "plan") => void;
  skipResearch: () => void;
  chooseConfirm: (index: number, choice: string) => void;
  writePlan: () => void;
  open: (view: View) => void;
}

export interface ThreadProps {
  entries: ThreadEntry[];
  scenario: Scenario;
  project: DemoProject;
  groups: QuestionGroup[];
  brief: BriefDoc;
  briefHash: string | null;
  plan: PlanDoc;
  planHash: string | null;
  research: ResearchProgress;
  researchElapsed: number;
  actions: ThreadActions;
}

const OPEN_LABEL: Record<View, string> = {
  preview: "See the preview",
  brief: "Open the Brief",
  research: "Watch the research",
  plan: "Open the plan",
};

/** The conversation: the person's messages on the right, Mobigen's on the left. */
export function ChatThread(props: ThreadProps) {
  return (
    <ol className="flex flex-col gap-5" aria-label="Conversation with Mobigen">
      <AnimatePresence initial={false}>
        {props.entries.map((entry) => (
          <motion.li
            key={entry.key}
            data-entry={entry.kind}
            data-from={entry.from}
            layout="position"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
            transition={{ type: "spring", stiffness: 260, damping: 30 }}
            className={cn("scroll-mt-3", entry.from === "you" ? "flex justify-end" : "flex gap-3")}
          >
            {entry.from === "you" ? (
              <YourMessage entry={entry} {...props} />
            ) : (
              <MobigenMessage entry={entry} {...props} />
            )}
          </motion.li>
        ))}
      </AnimatePresence>
    </ol>
  );
}

const bubble =
  "max-w-[88%] rounded-[20px] rounded-br-md bg-[var(--color-navy)] px-4 py-2.5 text-[15px] leading-snug text-white shadow-sm [html[data-phase=night]_&]:bg-white/14 [html[data-phase=night]_&]:text-[var(--ink)] [html[data-phase=night]_&]:ring-1 [html[data-phase=night]_&]:ring-white/15";

function YourMessage({ entry, groups, project }: { entry: ThreadEntry } & ThreadProps) {
  switch (entry.kind) {
    case "idea":
      return <p className={cn(bubble, "whitespace-pre-wrap")}>{entry.text}</p>;
    case "note":
      return <p className={cn(bubble, "whitespace-pre-wrap")}>{entry.note.text}</p>;
    case "answers": {
      const group = groups[entry.group];
      if (!group) return null;
      return (
        <div className={cn(bubble, "flex flex-col gap-2")}>
          <p className="text-[12px] font-[650] tracking-[0.04em] uppercase opacity-70">{group.title}</p>
          {group.questions.map((q) => {
            const a = project.answers[q.id];
            return (
              <div key={q.id}>
                <p className="text-[13px] opacity-70 text-pretty">{q.prompt}</p>
                <p className="font-[560]">
                  {answerText(q, a)}
                  {isAssumed(a) && (
                    <span className="ml-1.5 text-[13px] font-[500] opacity-75">(you decide)</span>
                  )}
                </p>
              </div>
            );
          })}
        </div>
      );
    }
    case "decide-rest":
      return (
        <p className={cn(bubble, "inline-flex items-center gap-2 font-[560]")}>
          <FastForward className="h-4 w-4" strokeWidth={2} /> Decide the rest for me
        </p>
      );
    case "approved":
      return (
        <div className={bubble}>
          <ApprovedBubble what={entry.what} approval={entry.approval} />
        </div>
      );
    case "write-plan":
      return <p className={cn(bubble, "font-[560]")}>Write the plan</p>;
    default:
      return null;
  }
}

function MobigenMessage({ entry, ...p }: { entry: ThreadEntry } & ThreadProps) {
  const { actions } = p;
  let body: React.ReactNode = null;
  switch (entry.kind) {
    case "intro":
      body = (
        <div className="flex flex-col items-start gap-2">
          <p className="text-[15px] leading-relaxed text-pretty">{entry.text}</p>
          <Chip tone="example" className="whitespace-normal">
            Example interview · closest example: {p.scenario.title}
          </Chip>
        </div>
      );
      break;
    case "bot":
      body = (
        <div className="flex flex-col items-start gap-2">
          <p className="text-[15px] leading-relaxed text-pretty">{entry.text}</p>
          {entry.open && (
            <button
              type="button"
              onClick={() => entry.open && actions.open(entry.open)}
              className="inline-flex items-center gap-1 text-[13px] font-[620] text-[var(--ink)] underline-offset-4 hover:underline"
            >
              {OPEN_LABEL[entry.open]}
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2.2} />
            </button>
          )}
        </div>
      );
      break;
    case "ask": {
      const group = p.groups[entry.group];
      if (group)
        body = (
          <QuestionCard
            key={group.index}
            group={group}
            groupCount={p.groups.length}
            questionCount={p.scenario.questions.length}
            onSubmit={(answers) => actions.submitGroup(group.index, answers)}
            onDecideRest={(answers) => actions.decideRest(group.index, answers)}
          />
        );
      break;
    }
    case "brief-gate":
      body = (
        <GateCard
          what="brief"
          version={p.brief.version}
          hash={p.briefHash}
          assumed={p.brief.assumed.length}
          onApprove={actions.approveBrief}
          onChange={() => actions.change("brief")}
          onOpen={() => actions.open("brief")}
        />
      );
      break;
    case "plan-gate":
      body = (
        <GateCard
          what="plan"
          version={p.plan.version}
          hash={p.planHash}
          onApprove={actions.approvePlan}
          onChange={() => actions.change("plan")}
          onOpen={() => actions.open("plan")}
        />
      );
      break;
    case "research-live":
      body = (
        <ResearchLiveCard
          progress={p.research}
          elapsed={p.researchElapsed}
          onSkip={actions.skipResearch}
          onOpen={() => actions.open("research")}
        />
      );
      break;
    case "research-done":
      body = (
        <ResearchDoneCard
          progress={p.research}
          elapsed={p.researchElapsed}
          skipped={p.project.researchSkippedAt !== undefined}
          choices={p.project.researchChoices ?? {}}
          active={entry.active}
          onChoose={actions.chooseConfirm}
          onWritePlan={actions.writePlan}
          onOpen={() => actions.open("research")}
        />
      );
      break;
    case "handoff":
      body = p.project.planApproval ? (
        <HandoffCard
          version={p.project.planApproval.version}
          hash={p.project.planApproval.hash}
          onOpen={() => actions.open("plan")}
        />
      ) : null;
      break;
    case "typing":
      body = <TypingDots label={entry.label} />;
      break;
    default:
      body = null;
  }
  const wide =
    entry.kind !== "bot" &&
    entry.kind !== "intro" &&
    entry.kind !== "typing" &&
    !(entry.kind === "research-done" && !entry.active);
  return (
    <>
      <LogoMark className={cn("mt-0.5 h-7 w-7 shrink-0", wide && "max-sm:hidden")} />
      <div className={cn("min-w-0", wide ? "flex-1" : "max-w-[92%] pt-0.5")}>{body}</div>
    </>
  );
}
