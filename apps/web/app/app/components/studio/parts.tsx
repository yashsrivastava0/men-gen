import { ArrowRight, Check, CirclePause, FastForward, Play } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { TellMe } from "~/components/projects/TellMe";
import { Failure } from "~/components/situations/Failure";
import { useOldVersion } from "~/components/situations/oldVersion";
import { Button } from "~/components/ui/Button";
import { Fold, Ring, Stamp } from "~/components/ui/bits";
import { cn } from "~/lib/cn";
import { gateTarget } from "~/session/reducer";
import { useMode, useSeconds, useSend, useStudio } from "~/session/session";
import type { Gate, Handover, ProjectState, Work } from "~/session/types";
import { clock, GATE_NAME, PLAN_PHASE_TEXT, spanText, WORK_TEXT } from "~/session/wording";
import { useDesk, usePage } from "./desk";

// ---- what is happening now ---------------------------------------------------------------------------

/** The thing itself being worked on, when the agent says so. */
function detailOf(s: ProjectState): string | undefined {
  if (s.work?.kind === "researching") return s.research?.now?.text;
  if (s.work?.kind === "planning" && s.plan) return s.plan.doing ?? PLAN_PHASE_TEXT[s.plan.phase];
  if (s.work?.kind === "updating_plan") return s.plan?.doing;
  if (s.work?.kind === "building") {
    const task = s.build?.tasks.find((t) => t.state === "doing");
    return task ? `Now: ${task.title}` : undefined;
  }
  return undefined;
}

/** How far the work is, only where parts are really counted. */
function partOf(s: ProjectState): number | null {
  if (s.work?.kind === "researching" && s.research) {
    const { topicsDone, topicsTotal } = s.research.counts;
    return topicsTotal > 0 ? topicsDone / topicsTotal : null;
  }
  if (s.work?.kind === "planning" && s.plan?.outline) {
    const first = s.plan.outline.screens.filter((x) => x.release === "first").length;
    return first > 0 ? s.plan.written.length / first : null;
  }
  if (s.work?.kind === "building" && s.build) {
    const tasks = s.build.tasks.filter((t) => t.engine === s.build?.engine);
    return tasks.length > 0 ? tasks.filter((t) => t.state === "done").length / tasks.length : null;
  }
  return null;
}

/**
 * One calm line while our side works: what is happening to what, how long it has been going on, how long
 * it usually takes, and a way to stop. Never a bare spinner, never a stage we cannot see.
 */
export function WorkLine() {
  const work = useStudio((s) => s.work);
  const failure = useStudio((s) => s.failure);
  const detail = useStudio(detailOf);
  const part = useStudio(partOf);
  const mode = useMode();
  const seconds = useSeconds(work && !work.stopped ? work.since : null);
  if (failure) return <Failure failure={failure} />;
  // most changes to a document are done in a moment: only a longer one gets a line of its own
  const change = work?.kind === "updating_brief" || work?.kind === "updating_plan";
  if (!work || (change && !work.stopped && seconds < 1)) return null;
  const usual = `Usually takes ${spanText(work.usual)}.${
    work.playsIn ? ` Played here in ${work.playsIn} seconds.` : ""
  }`;
  return (
    <div className="border-t border-line px-5 py-3 first:border-t-0">
      <div className="flex min-h-9 items-center gap-3">
        {part !== null && !work.stopped ? (
          <Ring value={part} />
        ) : (
          <span aria-hidden="true" className="relative grid h-5 w-5 shrink-0 place-items-center">
            {!work.stopped && (
              <span className="absolute h-3.5 w-3.5 animate-ping rounded-full bg-tone opacity-30" />
            )}
            <span className={cn("h-2 w-2 rounded-full", work.stopped ? "bg-ink-faint" : "bg-tone")} />
          </span>
        )}
        <p className={cn("t-label min-w-0 flex-1 text-pretty", !work.stopped && "working-text")}>
          {work.stopped ? `Stopped: ${WORK_TEXT[work.kind].toLowerCase()}` : WORK_TEXT[work.kind]}
        </p>
        {!work.stopped && (
          <span aria-hidden="true" className="t-small tabular text-ink-faint">
            {clock(seconds)}
          </span>
        )}
        {mode !== "look" && <WorkButtons work={work} />}
      </div>
      <div className="t-small pl-8">
        {detail && !work.stopped && <p className="truncate text-ink-soft">{detail}</p>}
        <p className="text-pretty text-ink-faint">
          {work.stopped ? "What is done is kept. You can go on at any time." : usual}
        </p>
      </div>
      {/* only worth asking for when even a quick one takes a minute */}
      {!work.stopped && work.usual[0] >= 60 && mode !== "look" && <TellMe className="mt-2 pl-8" />}
    </div>
  );
}

function WorkButtons({ work }: { work: Work }) {
  const send = useSend();
  if (work.stopped)
    return (
      <Button size="sm" look="tone" onClick={() => void send({ type: "resume" })}>
        <Play className="h-4 w-4" /> Go on
      </Button>
    );
  return (
    <div className="-mr-3 flex shrink-0">
      {work.stoppable && (
        <Button size="sm" look="quiet" className="px-2.5" onClick={() => void send({ type: "stop" })}>
          <CirclePause className="h-4 w-4" /> Stop
        </Button>
      )}
      {work.playsIn && (
        <Button size="sm" look="quiet" className="px-2.5" onClick={() => void send({ type: "skip" })}>
          <FastForward className="h-4 w-4" /> Skip
        </Button>
      )}
    </div>
  );
}

// ---- from one step to the next ------------------------------------------------------------------------

/** The work a hand-over announced has ended: from then on only what finished is worth its place. */
function handoverIsOver(s: ProjectState, to: Handover["to"]): boolean {
  switch (to) {
    case "brief":
      return s.brief !== null;
    case "research":
      return Boolean(s.research?.result);
    case "plan":
      return Boolean(s.plan?.doc);
    case "build":
      return Boolean(s.build?.look || s.build?.finished || s.approvals.look);
    case "server":
      return Boolean(s.build?.finished);
    default:
      return false;
  }
}

/** What finished, what starts now, how long it takes and what to do meanwhile. */
export function HandoverCard({ handover: h }: { handover: Handover }) {
  const over = useStudio((s) => handoverIsOver(s, h.to));
  return (
    <div
      className={cn(
        "transition-[padding,background-color,border-color] duration-300 ease-glide",
        over ? "border border-transparent" : "row-card px-4 py-3.5",
      )}
    >
      <p className="t-label flex items-start gap-2">
        <Check className="mt-0.5 h-4 w-4 shrink-0 text-ok-ink" strokeWidth={2.6} aria-hidden="true" />
        {h.done}
      </p>
      <Fold open={!over}>
        <p className="t-body pt-2 text-ink-soft">
          {h.next} {h.usual}
        </p>
        {h.meanwhile && h.meanwhile.length > 0 && (
          <ul className="t-small mt-2 space-y-0.5 text-ink-faint">
            {h.meanwhile.map((line) => (
              <li key={line} className="flex gap-2">
                <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {line}
              </li>
            ))}
          </ul>
        )}
      </Fold>
    </div>
  );
}

// ---- approvals ------------------------------------------------------------------------------------------

/**
 * The approval of a document: what exactly (version), what happens next, what stands in the way. It
 * approves the version on the page; if that changed meanwhile the server refuses and the page says so.
 */
export function ApprovalBar({
  gate,
  label = `Approve ${GATE_NAME[gate]}`,
  next,
  known,
  look,
  children,
}: {
  gate: Gate;
  label?: string;
  /** What happens after yes, in one line. */
  next: string;
  /** What stands in the way is listed above already: this is said next to the tick instead. */
  known?: string;
  /** The look that is approved with it, for a plan that offers some. */
  look?: number;
  /** More to do next to the button ("4 things to check"). */
  children?: ReactNode;
}) {
  const { readOnly } = usePage();
  const send = useSend();
  const target = useStudio((s) => gateTarget(s, gate));
  const approval = useStudio((s) => s.approvals[gate]);
  const refused = useStudio((s) => (s.refused?.gate === gate ? s.refused : null));
  const working = useStudio((s) => s.work !== null && !s.work.stopped);
  const blockers = useStudio((s) => blockersOf(s, gate));
  // Compass takes no Brief with an answer missing, so there it is said and not offered
  const firm = useMode() === "live" && gate === "brief";
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [accept, setAccept] = useState(false);
  const old = useOldVersion(gate, target?.version ?? null);
  const unseen = useDesk((s) => s.unseen);
  // set down with a thud only when it happens while the person is looking
  const wasApproved = useRef(Boolean(approval));
  useEffect(() => {
    if (approval) setBusy(false);
  }, [approval]);

  if (approval)
    return (
      <div className="flex justify-center border-t border-line px-5 py-4">
        <Stamp approval={approval} press={!wasApproved.current} />
      </div>
    );
  if (!target || readOnly) return null;

  const approve = async () => {
    setBusy(true);
    setProblem(null);
    old.approving(target.version);
    const chosen = look ? { look } : {};
    const result = await send({ type: "approve", gate, ...target, acceptBlockers: accept, ...chosen });
    if (!result.ok) setProblem(result.text);
    setBusy(false);
  };
  const say = busy ? null : (old.text ?? problem ?? refused?.text);
  return (
    <div className="border-t border-line px-5 py-4">
      {say && (
        <p
          role="alert"
          className="t-small mb-3 rounded-[12px] bg-warn-tint px-3 py-2 font-[560] text-warn-ink"
        >
          {say}
        </p>
      )}
      {blockers.length > 0 && firm && (
        <p className="t-small mb-3 text-ink-soft">{known ?? blockers.join(" ")}</p>
      )}
      {blockers.length > 0 && !firm && (
        <label className="t-small mb-3 flex items-start gap-2.5 text-ink-soft">
          <input
            type="checkbox"
            checked={accept}
            onChange={(e) => setAccept(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[var(--tone-fill)]"
          />
          <span>
            {known ?? blockers.join(" ")} <span className="font-[600] text-ink">Approve it anyway.</span>
          </span>
        </label>
      )}
      <div className="flex items-center gap-3">
        <Button
          look="approve"
          size="lg"
          busy={busy}
          disabled={working || unseen || (blockers.length > 0 && (firm || !accept))}
          onClick={() => void approve()}
          className="flex-1"
        >
          {label}
          <span className="tabular text-[13px] font-[560] opacity-90">version {target.version}</span>
        </Button>
        {children}
      </div>
      <p className="t-small mt-2 text-center text-ink-faint">
        {unseen ? "You can approve it when it can be shown again." : next}
      </p>
    </div>
  );
}

function blockersOf(s: ProjectState, gate: Gate): string[] {
  if (gate === "brief") return s.brief?.blockers ?? [];
  if (gate === "plan") return s.plan?.doc?.check.items.filter((i) => i.blocking).map((i) => i.text) ?? [];
  return [];
}
