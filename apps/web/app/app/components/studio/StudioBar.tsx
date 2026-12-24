import { Check, ChevronDown, CloudOff, Lock } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { LogoMark } from "~/components/brand/Logo";
import { AccountMenu } from "~/components/nav/AccountMenu";
import { SceneControls } from "~/components/nav/SceneControls";
import { useLinkNews } from "~/components/situations/linkNews";
import { buttonClass } from "~/components/ui/Button";
import { Tag } from "~/components/ui/bits";
import { Sheet } from "~/components/ui/Modal";
import { Tip } from "~/components/ui/Tip";
import { cn } from "~/lib/cn";
import { canOpen, stepIndex, turnOf } from "~/session/reducer";
import { useLink, useMode, useProjectName, useStudio } from "~/session/session";
import { statusLine } from "~/session/status";
import type { ProjectState, Step } from "~/session/types";
import { STEPS } from "~/session/types";
import { STEP_LABEL } from "~/session/wording";
import { usePage } from "./desk";

/** What comes before a step. */
const BEFORE: Record<Step, string> = {
  questions: "",
  brief: "After the questions",
  research: "After you approve the Brief",
  plan: "After the research",
  build: "After you approve the plan",
};
/** Why a step cannot be opened (yet). */
function before(s: ProjectState, step: Step): string {
  if (!s.skipsResearch || (step !== "research" && step !== "plan")) return BEFORE[step];
  return step === "plan" ? BEFORE.research : "This project goes on without research";
}

/** "open": reached, but there is nothing in it yet (the plan is approved and no builder is connected). */
type Mark = "done" | "you" | "working" | "open" | "locked";

function markOf(s: ProjectState, step: Step): Mark {
  const reached = stepIndex(s.step);
  const at = stepIndex(step);
  if (!canOpen(s, step)) return "locked";
  if (at < reached) return "done";
  const turn = turnOf(s);
  if (turn === "done") return step === "build" && !s.build ? "open" : "done";
  return turn === "you" ? "you" : "working";
}

/** The page's top bar: where am I, whose app is this, how far is it. */
export function StudioBar({ step }: { step: Step }) {
  const { readOnly, narrow } = usePage();
  const title = useProjectName();
  const mode = useMode();
  return (
    <header
      className={cn(
        "paper relative z-30 grid h-[52px] shrink-0 items-center gap-3 border-b border-line px-3 md:h-14 md:px-4",
        // on a phone the step takes the room the two ends leave, so it never runs under "Build yours"
        narrow
          ? "grid-cols-[auto_minmax(0,1fr)_auto] max-sm:gap-2"
          : "grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]",
      )}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <Link
          to={readOnly ? "/" : "/app"}
          aria-label={readOnly ? "Mobigen home" : "All projects"}
          className="shrink-0 rounded-xl"
        >
          <LogoMark tile className="h-8 w-8" />
        </Link>
        {narrow ? (
          <h1 className="sr-only">{title}</h1>
        ) : (
          <>
            <h1 className="t-label min-w-0 truncate" title={title}>
              {title}
            </h1>
            {mode !== "live" && <Tag>Example</Tag>}
          </>
        )}
      </div>
      {narrow ? <StepButton step={step} /> : <StepRail step={step} />}
      <div className="flex items-center justify-end gap-1.5">
        <LinkState />
        {!narrow && <SceneControls lightOnly />}
        {readOnly ? (
          <Link to="/" className={buttonClass("go", "sm")}>
            Build yours
          </Link>
        ) : (
          <AccountMenu className="ring-line-strong hover:ring-ink-faint data-[popup-open]:ring-ink-faint" />
        )}
      </div>
    </header>
  );
}

const LINK_NEWS = {
  offline: "No connection",
  reconnecting: "Connecting again",
  back: "Connected again",
} as const;

/**
 * Only when it matters: a connection that is back within a moment is not worth a word. On a phone there
 * is room for the sign alone; what it means for the work stands under the stage (Strip).
 */
function LinkState() {
  const { narrow } = usePage();
  const shown = useLinkNews(useLink());
  if (!shown) return null;
  return (
    <Tag tone={shown === "back" ? "ok" : "warn"} icon={shown === "back" ? Check : CloudOff}>
      <span className={cn(narrow && "sr-only")}>{LINK_NEWS[shown]}</span>
    </Tag>
  );
}

function StepRail({ step }: { step: Step }) {
  return (
    <nav aria-label="Steps">
      <ol className="flex items-center">
        {STEPS.map((s, i) => (
          <li key={s} className="flex items-center">
            {i > 0 && <Joint to={s} />}
            <RailStep step={s} at={i + 1} here={s === step} />
          </li>
        ))}
      </ol>
    </nav>
  );
}

function Joint({ to }: { to: Step }) {
  const open = useStudio((s) => markOf(s, to) !== "locked");
  return (
    <span
      aria-hidden="true"
      className={cn(
        "h-[2px] w-2 rounded-full transition-colors duration-700 lg:w-5",
        open ? "bg-tone" : "bg-line",
      )}
    />
  );
}

function RailStep({ step, at, here }: { step: Step; at: number; here: boolean }) {
  const { to } = usePage();
  const mark = useStudio((s) => markOf(s, step));
  const why = useStudio((s) => before(s, step));
  const label = STEP_LABEL[step];
  const inner = (
    <>
      <StepMark mark={mark} at={at} />
      <span className={cn("t-mark", !here && "max-[1100px]:sr-only")}>{label}</span>
      {mark === "you" && !here && <span className="sr-only">, waiting for you</span>}
    </>
  );
  const look = "flex h-9 items-center gap-2 rounded-full px-2.5 transition-colors duration-200";
  if (mark === "locked")
    return (
      <Tip text={why} side="bottom">
        {/* reachable by keyboard, so the reason can be read */}
        <button type="button" aria-disabled="true" className={cn(look, "cursor-default text-ink-faint")}>
          {inner}
        </button>
      </Tip>
    );
  return (
    <Link
      to={to(step)}
      aria-current={here ? "step" : undefined}
      className={cn(
        look,
        "focus-visible:rounded-full",
        here ? "bg-tone-tint text-tone-ink" : "text-ink-soft hover:bg-hover hover:text-ink",
      )}
    >
      {inner}
    </Link>
  );
}

function StepMark({ mark, at }: { mark: Mark; at: number }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] leading-none font-[700] transition-colors duration-500",
        mark === "done" && "bg-tone text-on-tone",
        (mark === "you" || mark === "working" || mark === "open") &&
          "text-tone-ink shadow-[inset_0_0_0_2px_var(--tone-fill)]",
        mark === "locked" && "shadow-[inset_0_0_0_1.5px_var(--paper-line-strong)]",
      )}
    >
      {mark === "done" ? <Check className="h-3 w-3" strokeWidth={3.4} /> : at}
      {mark === "working" && (
        <span className="absolute inset-0 animate-ping rounded-full opacity-40 shadow-[inset_0_0_0_2px_var(--tone-fill)]" />
      )}
    </span>
  );
}

/** On a phone: "Step 2 of 5 · Brief", which opens the list of steps. */
function StepButton({ step }: { step: Step }) {
  const [open, setOpen] = useState(false);
  const title = useProjectName();
  const mode = useMode();
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="t-mark flex h-11 min-w-0 max-w-full flex-col items-center justify-center justify-self-center rounded-full bg-sunk px-4 text-ink focus-visible:rounded-full"
      >
        {/* whose project it is, and that it is an example, is never only in the menu */}
        <span className="flex max-w-[min(168px,100%)] text-[12px] leading-[15px] font-[500] text-ink-faint">
          <span className="truncate">{title}</span>
          {mode !== "live" && <span className="shrink-0 whitespace-pre"> · Example</span>}
        </span>
        <span className="flex items-center gap-1.5 leading-[18px]">
          <span className="text-ink-faint max-[349px]:sr-only">Step {stepIndex(step) + 1} of 5</span>
          {STEP_LABEL[step]}
          <ChevronDown className="h-3.5 w-3.5 text-ink-faint" aria-hidden="true" />
        </span>
      </button>
      <Sheet
        open={open}
        onOpenChange={setOpen}
        title={title}
        description={mode !== "live" ? "Example" : undefined}
        footer={<SceneControls lightOnly />}
      >
        <StepList step={step} onPick={() => setOpen(false)} />
      </Sheet>
    </>
  );
}

function StepList({ step, onPick }: { step: Step; onPick: () => void }) {
  const { to } = usePage();
  const marks = useStudio((s) => STEPS.map((x) => markOf(s, x)));
  const why = useStudio((s) => STEPS.map((x) => before(s, x)));
  const line = useStudio(statusLine);
  const reached = useStudio((s) => s.step);
  return (
    <ol className="flex flex-col gap-1">
      {STEPS.map((s, i) => {
        const mark = marks[i] ?? "locked";
        const text = mark === "locked" ? why[i] : s === reached ? line : "Done";
        const inner = (
          <>
            <StepMark mark={mark} at={i + 1} />
            <span className="min-w-0 flex-1">
              <span className="t-label block">{STEP_LABEL[s]}</span>
              <span className="t-small block truncate text-ink-faint">{text}</span>
            </span>
            {mark === "locked" && <Lock className="h-4 w-4 text-ink-faint" aria-hidden="true" />}
          </>
        );
        const look = "flex min-h-14 items-center gap-3 rounded-[14px] px-3";
        return (
          <li key={s}>
            {mark === "locked" ? (
              <div className={cn(look, "opacity-75")}>{inner}</div>
            ) : (
              <Link
                to={to(s)}
                onClick={onPick}
                aria-current={s === step ? "step" : undefined}
                className={cn(look, s === step ? "bg-tone-tint" : "hover:bg-hover")}
              >
                {inner}
              </Link>
            )}
          </li>
        );
      })}
    </ol>
  );
}
