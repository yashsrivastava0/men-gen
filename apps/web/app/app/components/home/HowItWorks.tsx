import { Check, Sparkles } from "lucide-react";
import { AnimatePresence, motion, useInView } from "motion/react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { HOME_SCENARIO } from "~/demo";
import { cn } from "~/lib/cn";
import { PREVIEW_SIDE } from "~/lib/layout";
import { CrossfadePhone } from "./CrossfadePhone";
import { revealRise } from "./motion";
import { SectionHead } from "./SectionHead";

type StepId = "describe" | "answer" | "approve" | "build";

interface Step {
  id: StepId;
  title: string;
  body: string;
  /** What the sticky phone shows at this step (the homepage example app). */
  screen: string;
  reveal?: number;
}

const others = HOME_SCENARIO.preview.screens.filter((s) => s.id !== HOME_SCENARIO.heroScreen);

const STEPS: readonly Step[] = [
  {
    id: "describe",
    title: "Describe it",
    body: "Write what the app should do, in your own words. A sentence is enough to start; Mobigen sketches it as you type.",
    screen: HOME_SCENARIO.heroScreen,
    reveal: 3,
  },
  {
    id: "answer",
    title: "Answer a few questions",
    body: "Mobigen asks only what it needs, mostly as quick choices. Not sure? Choose “You decide” and it picks a sensible default.",
    screen: HOME_SCENARIO.heroScreen,
    reveal: 6,
  },
  {
    id: "approve",
    title: "Approve the plan",
    body: "You get a plan in plain words: the screens, who uses them and what they do. Nothing is built until you approve it.",
    screen: HOME_SCENARIO.heroScreen,
  },
  {
    id: "build",
    title: "We build it",
    body: "The plan goes to the builder exactly as you approved it. Every version is kept, so you can always see what was agreed.",
    screen: others[0]?.id ?? HOME_SCENARIO.heroScreen,
  },
];

/** Where the step card sits beside the sticky phone, per step (fraction of the phone's height). */
const CARD_TOP: Record<StepId, string> = { describe: "40%", answer: "60%", approve: "30%", build: "50%" };

const SIDE =
  PREVIEW_SIDE === "right"
    ? { text: "lg:col-start-1", phone: "lg:col-start-2", card: "right-[80%]", from: 16 }
    : { text: "lg:col-start-2", phone: "lg:col-start-1", card: "left-[80%]", from: -16 };

/** Phone size in the sticky column: as tall as the window allows, never more than 640 px. */
const PHONE_H = "min(72svh, 640px)";

/** Screen 3 of the brief, part one: four steps with a sticky phone that changes with each. */
export function HowItWorks() {
  const [active, setActive] = useState(0);
  const step = STEPS[active] ?? STEPS[0];
  return (
    <section id="how" aria-labelledby="how-title" className="scroll-mt-16 px-4 pt-24 pb-12 sm:px-6 sm:pt-32">
      <div className="mx-auto max-w-[1160px]">
        <SectionHead
          id="how-title"
          eyebrow="How it works"
          title="From an idea to an approved plan."
          lead="Four steps. You stay in charge at every one, and nothing is built until you say yes."
        />
        <div className="mt-14 grid grid-cols-1 gap-x-16 lg:mt-4 lg:grid-cols-2">
          <ol
            className={cn(
              "row-start-1 flex flex-col gap-6 md:grid md:grid-cols-2 md:gap-5 lg:flex lg:gap-0 lg:pb-[18svh]",
              SIDE.text,
            )}
          >
            {STEPS.map((s, i) => (
              <StepItem key={s.id} step={s} index={i} active={active === i} onActive={() => setActive(i)} />
            ))}
          </ol>
          <div className={cn("row-start-1 hidden lg:block", SIDE.phone)}>
            <div className="sticky top-0 flex h-svh items-center justify-center">
              <div className="relative" style={{ height: PHONE_H, width: `calc(${PHONE_H} * 9 / 19.4)` }}>
                <CrossfadePhone
                  contentKey={step?.screen ?? "none"}
                  model={HOME_SCENARIO.preview}
                  screenId={step?.screen}
                  reveal={step?.reveal}
                  label={`Example app preview, step ${active + 1}: ${step?.title ?? ""}`}
                  className="h-full w-full"
                />
                <AnimatePresence mode="wait" initial={false}>
                  {step && (
                    <motion.div
                      key={step.id}
                      initial={{ opacity: 0, x: SIDE.from, scale: 0.97 }}
                      animate={{ opacity: 1, x: 0, scale: 1 }}
                      exit={{ opacity: 0, x: SIDE.from / 2, transition: { duration: 0.18 } }}
                      transition={{
                        type: "spring",
                        stiffness: 240,
                        damping: 28,
                        opacity: { duration: 0.35 },
                      }}
                      className={cn("absolute z-10 w-[min(290px,26vw)]", SIDE.card)}
                      style={{ top: CARD_TOP[step.id] }}
                      aria-hidden="true"
                    >
                      <StepCard id={step.id} />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function StepItem({
  step,
  index,
  active,
  onActive,
}: {
  step: Step;
  index: number;
  active: boolean;
  onActive: () => void;
}) {
  const ref = useRef<HTMLLIElement>(null);
  // the step crossing the middle of the window is the active one
  const inView = useInView(ref, { margin: "-46% 0px -46% 0px" });
  useEffect(() => {
    if (inView) onActive();
  }, [inView, onActive]);

  return (
    <li ref={ref} className="lg:flex lg:min-h-[76svh] lg:items-center">
      <motion.div
        {...revealRise()}
        className={cn(
          "glass glass-strong mx-auto w-full max-w-[460px] rounded-[24px] p-6 transition-opacity duration-500 sm:p-8 md:flex md:h-full md:max-w-none md:flex-col lg:mx-0 lg:block lg:h-auto lg:max-w-[460px]",
          !active && "lg:opacity-60",
        )}
      >
        <div className="flex items-center gap-3 text-[13px] font-[620] text-[var(--ink-soft)]">
          <span
            className={cn(
              "grid h-8 w-8 place-items-center rounded-full border text-[14px] font-[700] tabular transition-colors duration-500",
              active
                ? "border-transparent bg-[var(--glass-text)] text-[var(--poster-horizon)]"
                : "border-[var(--hairline)] bg-[var(--field)] text-[var(--glass-text)]",
            )}
          >
            {index + 1}
          </span>
          Step {index + 1} of {STEPS.length}
        </div>
        <h3 className="mt-4 text-[26px] leading-[1.1] font-[680] tracking-[-0.03em] sm:text-[30px]">
          {step.title}
        </h3>
        <p className="mt-3 text-[16.5px] leading-[1.55] font-[460] text-[var(--ink-soft)]">{step.body}</p>
        {/* under 1024 px there is no sticky phone: the step's picture sits in the panel */}
        <div className="mt-5 md:mt-auto md:pt-5 lg:hidden" aria-hidden="true">
          <StepCard id={step.id} bare />
        </div>
      </motion.div>
    </li>
  );
}

/** The small picture of each step: what the person sees at that moment (example data). */
function StepCard({ id, bare = false }: { id: StepId; bare?: boolean }) {
  const shell = bare
    ? "rounded-[18px] border border-[var(--hairline)] bg-[var(--field)] p-4"
    : "glass glass-strong rounded-[20px] p-4";
  return <div className={shell}>{CARDS[id]()}</div>;
}

const question =
  HOME_SCENARIO.questions.find((q) => q.kind === "choose_one" && q.options.length <= 3) ??
  HOME_SCENARIO.questions[0];
const planSummary = HOME_SCENARIO.plan.summary.split(". ")[0]?.replace(/\.$/, "") ?? "";

const CARDS: Record<StepId, () => ReactNode> = {
  describe: () => (
    <>
      <p className="text-[12px] font-[650] tracking-[0.01em] text-[var(--ink-faint)]">You type</p>
      <p className="mt-1.5 text-[15.5px] leading-[1.4] font-[560]">“{HOME_SCENARIO.idea}”</p>
      <p className="mt-3 flex items-center gap-1.5 text-[12.5px] font-[560] text-[var(--ink-soft)]">
        <Sparkles className="h-3.5 w-3.5" strokeWidth={2} />A first sketch appears on the phone
      </p>
    </>
  ),
  answer: () =>
    question ? (
      <>
        <p className="text-[12px] font-[650] tracking-[0.01em] text-[var(--ink-faint)]">{question.group}</p>
        <p className="mt-1 text-[15.5px] leading-[1.35] font-[640]">{question.prompt}</p>
        <ul className="mt-3 flex flex-col gap-1.5">
          {question.options.map((o) => (
            <li
              key={o.id}
              className={cn(
                "flex items-center gap-2 rounded-[12px] border px-3 py-2 text-[13.5px] font-[540]",
                o.recommended
                  ? "border-[var(--glass-text)]/25 bg-[var(--glass-text)]/[0.07]"
                  : "border-[var(--hairline)]",
              )}
            >
              <span
                className={cn(
                  "grid h-4 w-4 shrink-0 place-items-center rounded-full border",
                  o.recommended
                    ? "border-transparent bg-[var(--glass-text)] text-[var(--poster-horizon)]"
                    : "border-[var(--ink-faint)]",
                )}
              >
                {o.recommended && <Check className="h-3 w-3" strokeWidth={3} />}
              </span>
              <span className="min-w-0 flex-1 truncate">{o.label}</span>
              {o.recommended && (
                <span className="text-[11px] font-[650] text-[var(--ink-faint)]">Suggested</span>
              )}
            </li>
          ))}
          <li className="rounded-[12px] border border-dashed border-[var(--hairline)] px-3 py-2 text-[13.5px] font-[540] text-[var(--ink-soft)]">
            You decide
          </li>
        </ul>
      </>
    ) : null,
  approve: () => (
    <>
      <p className="text-[12px] font-[650] tracking-[0.01em] text-[var(--ink-faint)]">The plan · version 1</p>
      <p className="mt-1 text-[15.5px] leading-[1.35] font-[640]">{planSummary}</p>
      <ul className="mt-3 flex flex-col gap-1 text-[13px]">
        {HOME_SCENARIO.plan.areas.slice(0, 4).map((a) => (
          <li
            key={a.id}
            className="flex justify-between gap-3 border-b border-[var(--hairline)] pb-1 last:border-0"
          >
            <span className="font-[600]">{a.name}</span>
            <span className="truncate text-[var(--ink-soft)]">{a.who}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[var(--color-ok)] px-3.5 py-2 text-[13px] font-[650] text-white">
        <Check className="h-3.5 w-3.5" strokeWidth={2.6} />
        Approve the plan
      </p>
    </>
  ),
  build: () => (
    <>
      <div className="flex items-center gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--color-ok)] text-white">
          <Check className="h-4.5 w-4.5" strokeWidth={2.6} />
        </span>
        <div className="min-w-0">
          <p className="text-[15px] leading-[1.25] font-[650]">Plan approved</p>
          <p className="text-[13px] text-[var(--ink-soft)]">Sent to the builder, as approved</p>
        </div>
      </div>
      <ol className="mt-3 flex flex-col gap-1 text-[12.5px] text-[var(--ink-soft)]">
        {HOME_SCENARIO.plan.buildOrder.slice(0, 3).map((b, i) => (
          <li key={b} className="flex gap-2">
            <span className="tabular w-4 text-right font-[650]">{i + 1}</span>
            <span className="truncate">{b}</span>
          </li>
        ))}
      </ol>
    </>
  ),
};
