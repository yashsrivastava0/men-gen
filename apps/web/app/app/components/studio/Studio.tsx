import { ArrowRight, MessageCircle } from "lucide-react";
import { AnimatePresence, motion, useIsPresent } from "motion/react";
import {
  type CSSProperties,
  type ReactNode,
  type RefObject,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link, useNavigate } from "react-router";
import { warmCode } from "~/components/code/Code";
import { PartBoundary, StageBoundary } from "~/components/situations/Boundary";
import { Since } from "~/components/situations/Since";
import { StageWait } from "~/components/situations/StageWait";
import { Strip } from "~/components/situations/Strip";
import { Sheet } from "~/components/ui/Modal";
import { Scroll } from "~/components/ui/Scroll";
import { TipProvider } from "~/components/ui/Tip";
import { useNarrow } from "~/lib/media";
import { EASE, TIME } from "~/lib/motion";
import { appModel, pickedLook } from "~/session/model";
import { useProjects } from "~/session/projects";
import { stepIndex, turnOf } from "~/session/reducer";
import {
  useDrawing,
  useMode,
  useProjectName,
  useSession,
  useStudio,
  useStudioEvents,
} from "~/session/session";
import { statusLine, waitingOn } from "~/session/status";
import { type Answer, STEPS, type Step, type StudioEvent } from "~/session/types";
import { STEP_LABEL } from "~/session/wording";
import { useUi } from "~/state/ui";
import { ChatBox } from "./ChatBox";
import { Conversation, useFollowEnd } from "./Conversation";
import { type Page, PageContext, useDesk, usePage } from "./desk";
import { WorkLine } from "./parts";
import { PhoneStage, type PhoneView } from "./phone";
import { StudioBar } from "./StudioBar";
import { PARTS } from "./steps";

const NO_DRAFTS: Record<string, Answer> = {};

/*
 * A window under 500 px of height is a page at 200 or 400 per cent, or a phone held sideways. Then the frame
 * is taller than the window and the page scrolls: nothing is pinned, and every part keeps the room it needs.
 * `--window` is the height that a step may reckon with.
 */

/**
 * The page of one project, at one step. The frame stays while steps change: the bar, the conversation on
 * the left, the stage on the right, and the one phone that moves between them. `base` is the address
 * without the step.
 */
export function Studio({ step, base }: { step: Step; base: string }) {
  const session = useSession();
  const mode = useMode();
  const narrow = useNarrow();
  // a live project's plan brings its own accent; a recording never needs the plan
  const told = useStudio((s) => ({
    idea: s.idea,
    title: s.title,
    sketch: s.sketch,
    plan: session.recording ? null : s.plan,
  }));
  const drafts = useProjects((s) => s.projects[session.id]?.drafts) ?? NO_DRAFTS;
  const look = useStudio((s) => pickedLook(s, drafts));
  const model = useMemo(() => appModel(told, session.recording, look), [told, session.recording, look]);
  const to = useCallback((s: Step) => `${base}/${s}`, [base]);
  const page = useMemo<Page>(
    () => ({ model, step, to, narrow, readOnly: mode === "look" }),
    [model, step, to, narrow, mode],
  );

  useTone(model.accent);
  useFollowProject(step, to);
  useSaveSeen();
  useWind();
  usePreload(step);
  useEffect(() => () => useDesk.getState().clear(), []);

  return (
    <PageContext value={page}>
      <TipProvider>
        <TabTitle step={step} />
        <div
          data-tone=""
          data-studio={step}
          className="flex h-dvh flex-col overflow-clip [@media(max-height:499.98px)]:h-auto [@media(max-height:499.98px)]:min-h-dvh"
          style={{ "--tone": model.accent } as CSSProperties}
        >
          <StudioBar step={step} />
          {narrow ? <NarrowFrame step={step} /> : <WideFrame step={step} />}
          <Announcer />
        </div>
      </TipProvider>
    </PageContext>
  );
}

function WideFrame({ step }: { step: Step }) {
  const { readOnly } = usePage();
  const scroller = useRef<HTMLElement>(null);
  useFollowEnd(scroller, step);
  const { Side, Dock } = PARTS[step];
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[clamp(360px,30.6vw,468px)_minmax(0,1fr)] [@media(max-height:499.98px)]:h-[584px] [@media(max-height:499.98px)]:flex-none [@media(max-height:499.98px)]:[--window:640px]">
      <section
        aria-label="Conversation"
        className="paper relative z-10 flex min-h-0 flex-col shadow-[1px_0_0_var(--paper-line)]"
      >
        <Scroll ref={scroller} label="What was said" className="min-h-0 flex-1">
          <Conversation step={step}>
            <Part key={step}>
              <Side />
            </Part>
          </Conversation>
        </Scroll>
        <Strip />
        <NowLine step={step} />
        <Part key={step}>
          <Dock />
        </Part>
        {!readOnly && <ChatBox step={step} className="border-t border-line" />}
      </section>
      <Stage step={step} />
    </div>
  );
}

/**
 * What a step brings to the column: it may still be on its way, or broken, without the rest being so.
 * Its key is the step: with one boundary for all, the old step would stay on the page until the new one
 * has arrived, and offline a click would seem to do nothing.
 */
const Part = ({ children }: { children: ReactNode }) => (
  <PartBoundary>
    <Suspense fallback={null}>{children}</Suspense>
  </PartBoundary>
);

/** On a phone the thing itself fills the page, what we need is under it, the conversation is one tap away. */
function NarrowFrame({ step }: { step: Step }) {
  const { readOnly } = usePage();
  const talking = useDesk((s) => s.talking);
  const setTalking = useDesk((s) => s.setTalking);
  const waiting = useStudio((s) => waitingOn(s, step));
  const { Side, Dock } = PARTS[step];
  return (
    <>
      <Stage
        step={step}
        className="flex-1 [@media(max-height:499.98px)]:h-[420px] [@media(max-height:499.98px)]:flex-none [@media(max-height:499.98px)]:[--window:472px]"
      />
      <section
        aria-label={STEP_LABEL[step]}
        className="paper relative z-20 flex max-h-[max(76dvh,min(100dvh-52px,430px))] [@media(max-height:499.98px)]:max-h-[600px] shrink-0 flex-col rounded-t-[24px] shadow-[0_-18px_50px_-24px_rgb(4_36_62/0.5)]"
      >
        <Since line className="rounded-t-[24px]" />
        <Strip />
        <NowLine step={step} />
        <Part key={step}>
          <Dock />
        </Part>
        <div className="border-t border-line px-4 pt-2 pb-[max(10px,env(safe-area-inset-bottom))]">
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => setTalking(true)}
            className="t-label flex h-11 w-full items-center gap-2.5 rounded-full bg-sunk px-4 text-ink-soft focus-visible:rounded-full"
          >
            <MessageCircle className="h-[18px] w-[18px]" aria-hidden="true" />
            <span className="flex-1 text-left">
              {readOnly ? "The conversation" : "Ask or change anything"}
            </span>
            {waiting > 0 && (
              <span className="t-mark tabular rounded-full bg-tone px-2 py-0.5 text-on-tone">
                {waiting} to check
              </span>
            )}
          </button>
        </div>
      </section>
      <Sheet
        open={talking}
        onOpenChange={setTalking}
        title={STEP_LABEL[step]}
        footer={readOnly ? undefined : <ChatBox step={step} className="-mx-5 -mt-3 -mb-3" />}
      >
        <div className="-mx-5">
          <Conversation step={step}>
            <Part key={step}>
              <Side />
            </Part>
          </Conversation>
        </div>
      </Sheet>
    </>
  );
}

/** The right side: the step's own things, and the phone above them. */
function Stage({ step, className }: { step: Step; className?: string }) {
  const view = useSketchView(step);
  const shown = useRef<Step>(null);
  return (
    <PhoneStage view={view} className={`min-h-0 min-w-0 overflow-clip ${className ?? ""}`}>
      <main id="stage" aria-label={STEP_LABEL[step]} className="absolute inset-0">
        <AnimatePresence initial={false}>
          <StepPane key={step} step={step} shown={shown} />
        </AnimatePresence>
      </main>
    </PhoneStage>
  );
}

/** One step on the stage. While it leaves it can no longer be used, or read by a screen reader. */
function StepPane({ step, shown }: { step: Step; shown: RefObject<Step | null> }) {
  const { Main } = PARTS[step];
  const here = useIsPresent();
  const pane = useRef<HTMLDivElement>(null);
  return (
    <motion.div
      ref={pane}
      className="absolute inset-0"
      inert={!here}
      aria-hidden={!here || undefined}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0, transition: { duration: TIME.move, ease: EASE.glide, delay: 0.08 } }}
      exit={{ opacity: 0, scale: 0.985, transition: { duration: TIME.base, ease: EASE.soft } }}
    >
      <StageBoundary>
        <Suspense fallback={<StageWait />}>
          <Main />
          <Arrived step={step} shown={shown} pane={pane} />
        </Suspense>
      </StageBoundary>
    </motion.div>
  );
}

/**
 * The button that led to this step went away with the step before, and took the focus with it. Then the
 * new step's heading has it, for a keyboard and a screen reader. Beside <Main>, so that it waits for it.
 */
function Arrived({
  step,
  shown,
  pane,
}: {
  step: Step;
  shown: RefObject<Step | null>;
  pane: RefObject<HTMLElement | null>;
}) {
  const given = useRef<HTMLElement>(null);
  useEffect(() => {
    const before = shown.current;
    shown.current = step;
    const nowhere = document.activeElement === document.body || document.activeElement === null;
    if (before && before !== step && nowhere) given.current = focusHeading(pane.current);
  }, [step, shown, pane]);
  // "Your plan is being written" gives way to the plan: then the plan's heading has it
  useEffect(() => {
    const el = pane.current;
    if (!el) return;
    const replaced = new MutationObserver(() => {
      if (!given.current || given.current.isConnected) return;
      if (document.activeElement !== document.body) given.current = null;
      else given.current = focusHeading(el) ?? given.current;
    });
    replaced.observe(el, { childList: true, subtree: true });
    return () => replaced.disconnect();
  }, [pane]);
  return null;
}

function focusHeading(pane: HTMLElement | null): HTMLElement | null {
  const heading = pane?.querySelector<HTMLElement>("h1, h2") ?? null;
  if (!heading) return null;
  heading.tabIndex = -1;
  heading.style.outline = "none";
  heading.focus({ preventScroll: true });
  return heading;
}

/** What the phone shows by itself: the person's app, as far as it is decided. */
function useSketchView(step: Step): PhoneView {
  const { model } = usePage();
  const hero = useDrawing()?.heroScreen;
  const sketch = useStudio((s) => s.sketch);
  const answered = useStudio((s) => Object.keys(s.answers).length);
  return useMemo(() => {
    const screenId = sketch?.screenId ?? hero;
    const open = step === "questions" && sketch;
    return {
      model,
      ...(screenId ? { screenId } : {}),
      ...(open ? { reveal: sketch.reveal } : {}),
      ...(open && sketch.touched !== undefined ? { touched: sketch.touched, touchKey: answered } : {}),
      label: `${step === "build" ? "Preview" : "Sketch"} of ${model.appName}`,
      tilt: step === "questions" || step === "build",
    };
  }, [model, hero, sketch, answered, step]);
}

/** What is going on, above the dock. When the project is further than this page, that line is the way there. */
function NowLine({ step }: { step: Step }) {
  const { to, readOnly } = usePage();
  const reached = useStudio((s) => s.step);
  const line = useStudio(statusLine);
  if (readOnly || stepIndex(reached) <= stepIndex(step)) return <WorkLine />;
  return (
    <Link
      to={to(reached)}
      className="t-mark flex min-h-12 shrink-0 items-center gap-2.5 border-t border-line bg-tone-wash px-5 first:rounded-t-[24px] first:border-t-0 hover:bg-tone-tint"
    >
      <span className="h-2 w-2 shrink-0 rounded-full bg-tone" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate">{line}</span>
      <span className="flex shrink-0 items-center gap-1 text-tone-ink">
        {STEP_LABEL[reached]} <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </span>
    </Link>
  );
}

// ---- what the page does by itself ------------------------------------------------------------------------

/** The app's colour also reaches menus, sheets and dialogs, which hang on the body. */
function useTone(accent: string) {
  useLayoutEffect(() => {
    const { body } = document;
    body.dataset.tone = "";
    body.style.setProperty("--tone", accent);
    return () => {
      delete body.dataset.tone;
      body.style.removeProperty("--tone");
    };
  }, [accent]);
}

/**
 * When the step on the page hands over to the next one, the page goes along: the person has just
 * finished it. Someone reading an older step, or writing, is left where they are (see <Ahead>).
 */
function useFollowProject(step: Step, to: (step: Step) => string) {
  const session = useSession();
  const navigate = useNavigate();
  useStudioEvents(
    useCallback(
      (events: StudioEvent[]) => {
        for (const e of events) {
          if (e.type !== "handover" || e.handover.to === "server") continue;
          // without research the plan comes straight after the Brief
          const skipped = step === "brief" && e.handover.to === "plan" && !session.state.research;
          if (stepIndex(e.handover.to) !== stepIndex(step) + 1 && !skipped) continue;
          const el = document.activeElement;
          const writing = el instanceof HTMLTextAreaElement && el.value.trim().length > 0;
          if (!writing) void navigate(to(e.handover.to));
        }
      },
      [session, step, to, navigate],
    ),
  );
}

/** Remembers the last thing seen, for "Since you left". */
function useSaveSeen() {
  const session = useSession();
  useEffect(() => {
    if (session.mode === "look") return;
    const save = () =>
      useProjects.getState().update(session.id, { seen: { seq: session.state.seq, at: Date.now() } });
    const onHide = () => document.hidden && save();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", save);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", save);
      save();
    };
  }, [session]);
}

/** An approval sends a gust across the meadow. */
function useWind() {
  const setSceneMode = useUi((s) => s.setSceneMode);
  useEffect(() => setSceneMode("workspace"), [setSceneMode]);
  useStudioEvents(
    useCallback((events: StudioEvent[]) => {
      if (events.some((e) => e.type === "approved")) useUi.getState().gust();
    }, []),
  );
}

/**
 * Fetches the code of the next step while this one is open. The editor is large and only the build shows it, so
 * it comes with the build itself; until it is here the same text stands in its place (code/Code).
 */
function usePreload(step: Step) {
  useEffect(() => {
    if (step === "build") warmCode();
    const next = STEPS[stepIndex(step) + 1];
    const id = window.setTimeout(() => next && void PARTS[next].load?.().catch(() => {}), 1500);
    return () => window.clearTimeout(id);
  }, [step]);
}

/** The tab says when it is the person's turn. React moves <title> into the head. */
function TabTitle({ step }: { step: Step }) {
  const title = useProjectName();
  const yours = useStudio((s) => turnOf(s) === "you");
  return <title>{`${yours ? "● " : ""}${title} · ${STEP_LABEL[step]} · Mobigen`}</title>;
}

/**
 * Says our words and the few big moments aloud for screen readers. Small progress stays quiet; a failure
 * speaks for itself where it stands (situations/Failure).
 */
function Announcer(): ReactNode {
  const [text, setText] = useState("");
  useStudioEvents(
    useCallback((events: StudioEvent[]) => {
      for (const e of events) {
        if (e.type === "handover") setText(`${e.handover.done} ${e.handover.next}`);
        else if (e.type === "said" && e.from === "mobigen") setText(e.text);
        else if (e.type === "notice") setText(e.text);
        else if (e.type === "questions.asked") setText("New questions are ready.");
        else if (e.type === "brief.ready") setText("Your Brief is ready to read.");
        else if (e.type === "research.finished") setText("Research is finished.");
        else if (e.type === "plan.ready")
          setText(
            e.plan.book ? "Your plan is ready. Choose how your app looks." : "Your plan is ready to read.",
          );
        else if (e.type === "plan.changed" && e.plan.book) setText(e.summary);
        else if (e.type === "gate.opened") setText("The screens are built. Please look at them.");
        else if (e.type === "build.finished") setText(e.text);
      }
    }, []),
  );
  return (
    <p role="status" className="sr-only">
      {text}
    </p>
  );
}
