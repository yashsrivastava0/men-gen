import { ArrowRight, Check, CircleHelp, FastForward, PencilLine, ThumbsUp } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useId, useRef, useState } from "react";
import type { Answer } from "~/demo/projects";
import type { DemoQuestion } from "~/demo/types";
import { type QuestionGroup, recommendedPicks } from "~/demo/workspace";
import { cn } from "~/lib/cn";
import { Chip, ui } from "./bits";

interface Draft {
  picks: string[];
  text: string;
  /** "Something else" is open. */
  other: boolean;
  youDecide: boolean;
}

const EMPTY: Draft = { picks: [], text: "", other: false, youDecide: false };

/** What a filled-in question sends; null when it was left blank. */
function toAnswer(q: DemoQuestion, d: Draft): Answer | null {
  if (d.youDecide) return { youDecide: true };
  const text = d.other ? d.text.trim() : "";
  if (q.kind === "choose_one") {
    if (text) return { text };
    return d.picks.length > 0 ? { picks: d.picks.slice(0, 1) } : null;
  }
  if (d.picks.length > 0) return text ? { picks: d.picks, text } : { picks: d.picks };
  return text ? { text } : null;
}

export interface QuestionCardProps {
  group: QuestionGroup;
  groupCount: number;
  questionCount: number;
  /** Sends the group: every question answered (blank ones become "You decide"). */
  onSubmit: (answers: Record<string, Answer>) => void;
  /** Sends the group as filled in and lets Mobigen decide every question left. */
  onDecideRest: (answers: Record<string, Answer>) => void;
}

/** One themed group of questions, answered together and sent once. */
export function QuestionCard({
  group,
  groupCount,
  questionCount,
  onSubmit,
  onDecideRest,
}: QuestionCardProps) {
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [confirmRest, setConfirmRest] = useState(false);
  const last = group.index === groupCount - 1;
  const first = group.start + 1;
  const lastQ = group.start + group.questions.length;

  const draftOf = (id: string) => drafts[id] ?? EMPTY;
  const patch = (id: string, change: Partial<Draft>) =>
    setDrafts((all) => ({ ...all, [id]: { ...(all[id] ?? EMPTY), ...change } }));

  const collect = () => {
    const filled: Record<string, Answer> = {};
    const blank: number[] = [];
    group.questions.forEach((q, i) => {
      const a = toAnswer(q, draftOf(q.id));
      if (a) filled[q.id] = a;
      else blank.push(group.start + i + 1);
    });
    return { filled, blank };
  };
  const { blank } = collect();

  const send = () => {
    const { filled } = collect();
    const answers: Record<string, Answer> = {};
    for (const q of group.questions) answers[q.id] = filled[q.id] ?? { youDecide: true };
    onSubmit(answers);
  };

  return (
    <section aria-label={`Questions: ${group.title}`} className={cn(ui.card, "overflow-hidden")}>
      <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-b border-[var(--hairline)] px-4 py-3 sm:px-5">
        <h3 className="text-[15px] font-[680] tracking-[-0.015em] text-balance">{group.title}</h3>
        <p className="tabular text-[13px] font-[560] text-[var(--ink-faint)]">
          {last
            ? "Last question"
            : first === lastQ
              ? `Question ${first} of ${questionCount}`
              : `Questions ${first}–${lastQ} of ${questionCount}`}
          <span className="sr-only">
            {" "}
            (group {group.index + 1} of {groupCount})
          </span>
        </p>
      </header>

      <div className="flex flex-col divide-y divide-[var(--hairline)]">
        {group.questions.map((q, i) => (
          <QuestionItem
            key={q.id}
            q={q}
            n={group.start + i + 1}
            draft={draftOf(q.id)}
            onChange={(change) => patch(q.id, change)}
          />
        ))}
      </div>

      <footer className="flex flex-col gap-3 border-t border-[var(--hairline)] px-4 py-4 sm:px-5">
        {blank.length > 0 && blank.length < group.questions.length && (
          <p className="text-[13px] text-[var(--ink-faint)] text-pretty">
            Left blank ({blank.length === 1 ? `question ${blank[0]}` : `questions ${blank.join(", ")}`}): I'll
            decide {blank.length === 1 ? "it" : "them"} for you.
          </p>
        )}
        <AnimatePresence initial={false} mode="wait">
          {confirmRest ? (
            <motion.div
              key="confirm"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="flex flex-col gap-3"
              role="alert"
            >
              <p className="text-[15px] leading-snug text-pretty">
                I'll choose the recommended answer for every question left and list each one under "We
                assumed" in the Brief. Go ahead?
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className={ui.ghost}
                  onClick={() => {
                    const { filled } = collect();
                    onDecideRest(filled);
                  }}
                >
                  <Check className="h-4 w-4" strokeWidth={2.2} /> Yes, decide the rest
                </button>
                <button type="button" className={ui.ghost} onClick={() => setConfirmRest(false)}>
                  Keep answering
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="actions"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-wrap items-center gap-x-4 gap-y-3"
            >
              {!last && (
                <button type="button" className={ui.link} onClick={() => setConfirmRest(true)}>
                  <FastForward className="h-4 w-4" strokeWidth={2} /> Decide the rest for me
                </button>
              )}
              <button type="button" className={cn(ui.coral, "ml-auto pr-2")} onClick={send}>
                {last ? "Send and write my Brief" : "Send answers"}
                <span className="grid h-7 w-7 place-items-center rounded-full bg-white/25">
                  <ArrowRight className="h-4 w-4" strokeWidth={2.4} />
                </span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </footer>
    </section>
  );
}

function QuestionItem({
  q,
  n,
  draft,
  onChange,
}: {
  q: DemoQuestion;
  n: number;
  draft: Draft;
  onChange: (change: Partial<Draft>) => void;
}) {
  const [why, setWhy] = useState(false);
  const whyId = useId();
  const promptId = useId();
  const otherRef = useRef<HTMLInputElement>(null);
  const many = q.kind === "pick_many";
  const off = draft.youDecide;
  const rec = recommendedPicks(q)
    .map((id) => q.options.find((o) => o.id === id)?.label)
    .filter(Boolean)
    .join(", ");

  const pick = (id: string) => {
    if (many) {
      const picks = draft.picks.includes(id) ? draft.picks.filter((p) => p !== id) : [...draft.picks, id];
      onChange({ picks });
    } else {
      onChange({ picks: [id], other: false });
    }
  };

  return (
    <div className="flex flex-col gap-3 px-4 py-4 sm:px-5">
      <div className="flex gap-3">
        <span className="tabular mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[var(--hairline)] text-[12px] font-[700] text-[var(--ink-soft)]">
          {n}
        </span>
        <div className="min-w-0 flex-1">
          <p id={promptId} className="text-[15px] leading-snug font-[640] tracking-[-0.012em] text-pretty">
            {q.prompt}
          </p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[13px] text-[var(--ink-faint)] text-pretty">
            {many ? "Pick any that apply" : "Pick one"}
            {many && q.options.some((o) => o.recommended) && (
              <span className="inline-flex items-center gap-1" aria-hidden="true">
                <span>·</span>
                <ThumbsUp className="h-3 w-3 text-sky" strokeWidth={2.4} />
                recommended
              </span>
            )}
          </p>
          <button
            type="button"
            className={cn(ui.link, "mt-1.5")}
            aria-expanded={why}
            aria-controls={whyId}
            onClick={() => setWhy((v) => !v)}
            onKeyDown={(e) => e.key === "Escape" && setWhy(false)}
          >
            <CircleHelp className="h-3.5 w-3.5" strokeWidth={2} />
            Why am I being asked this?
          </button>
          <AnimatePresence initial={false}>
            {why && (
              <motion.p
                id={whyId}
                role="note"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.25 }}
                className="overflow-hidden"
              >
                <span className="mt-2 block rounded-xl bg-sky/12 px-3 py-2 text-[13px] leading-snug text-[var(--ink)]">
                  {q.why}
                </span>
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </div>

      <fieldset
        disabled={off}
        aria-labelledby={promptId}
        className={cn("transition-opacity duration-300", off && "opacity-45")}
      >
        {many ? (
          <div className="flex flex-wrap gap-2">
            {q.options.map((o) => {
              const on = draft.picks.includes(o.id);
              return (
                <button
                  key={o.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => pick(o.id)}
                  className={cn(
                    "inline-flex min-h-10 items-center gap-2 rounded-full border px-3.5 py-2 text-left text-[15px] font-[560] transition-[background-color,border-color,box-shadow] duration-200",
                    on
                      ? "border-[var(--ink)] bg-[var(--glass-strong)] shadow-[0_0_0_1px_var(--ink)]"
                      : "border-[var(--hairline)] bg-[var(--field)] hover:border-[var(--ink-faint)]",
                  )}
                >
                  <span
                    className={cn(
                      "grid h-4.5 w-4.5 shrink-0 place-items-center rounded-[6px] border transition-colors",
                      on
                        ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--glass-strong)]"
                        : "border-[var(--ink-faint)]",
                    )}
                    aria-hidden="true"
                  >
                    {on && <Check className="h-3 w-3" strokeWidth={3.2} />}
                  </span>
                  {o.label}
                  {o.recommended && (
                    <>
                      <ThumbsUp className="h-3.5 w-3.5 text-sky" strokeWidth={2.2} aria-hidden="true" />
                      <span className="sr-only">(recommended)</span>
                    </>
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <div role="radiogroup" aria-labelledby={promptId} className="flex flex-col gap-2">
            {q.options.map((o) => {
              const on = !draft.other && draft.picks[0] === o.id;
              return (
                // biome-ignore lint/a11y/useSemanticElements: a large tappable row reads better than a bare radio input
                <button
                  key={o.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => pick(o.id)}
                  className={cn(
                    "flex min-h-12 items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-[background-color,border-color,box-shadow] duration-200",
                    on
                      ? "border-[var(--ink)] bg-[var(--glass-strong)] shadow-[0_0_0_1px_var(--ink)]"
                      : "border-[var(--hairline)] bg-[var(--field)] hover:border-[var(--ink-faint)]",
                    draft.other && "opacity-60",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 transition-colors",
                      on ? "border-[var(--ink)]" : "border-[var(--ink-faint)]",
                    )}
                  >
                    {on && <span className="h-2.5 w-2.5 rounded-full bg-[var(--ink)]" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] leading-snug font-[580] [text-wrap:pretty]">
                      {o.label}
                    </span>
                    {(o.recommended || o.hint) && (
                      <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                        {o.recommended && <Recommended />}
                        {o.hint && (
                          <span className="text-[13px] leading-snug text-[var(--ink-faint)]">{o.hint}</span>
                        )}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {draft.other && (
          <input
            ref={otherRef}
            type="text"
            value={draft.text}
            onChange={(e) => onChange({ text: e.target.value })}
            placeholder="Your own answer"
            aria-label={`Your own answer to: ${q.prompt}`}
            maxLength={200}
            className="mt-2 h-11 w-full rounded-2xl border border-[var(--ink-faint)] bg-[var(--glass-strong)] px-3.5 text-[15px] text-[var(--ink)] outline-none placeholder:text-[var(--ink-faint)] focus:border-[var(--ink)]"
          />
        )}
      </fieldset>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          aria-pressed={draft.youDecide}
          onClick={() => onChange({ youDecide: !draft.youDecide })}
          className="inline-flex items-center gap-2 text-[13px] font-[600] text-[var(--ink-soft)] hover:text-[var(--ink)]"
        >
          <span
            aria-hidden="true"
            className={cn(
              "relative h-5 w-8 rounded-full transition-colors",
              draft.youDecide ? "bg-ok" : "bg-[var(--hairline)] ring-1 ring-[var(--ink-faint)]/40",
            )}
          >
            <span
              className={cn(
                "absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-[left] duration-200",
                draft.youDecide ? "left-3.5" : "left-0.5",
              )}
            />
          </span>
          You decide
        </button>
        {!off && (
          <button
            type="button"
            aria-pressed={draft.other}
            onClick={() => {
              const open = !draft.other;
              onChange(many ? { other: open } : { other: open, picks: open ? [] : draft.picks });
              if (open) requestAnimationFrame(() => otherRef.current?.focus());
            }}
            className={cn(ui.link, draft.other && "text-[var(--ink)]")}
          >
            <PencilLine className="h-3.5 w-3.5" strokeWidth={2} />
            Something else
          </button>
        )}
        {off && (
          <Chip tone="assumed" className="whitespace-normal">
            I'll choose: {rec}
          </Chip>
        )}
      </div>
    </div>
  );
}

/** The small marker under a recommended answer (never beside it, so a long label never cramps). */
function Recommended() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-sky/14 px-2 py-0.5 text-[12px] leading-[1.35] font-[640] text-[var(--ink)]">
      <ThumbsUp className="h-3 w-3 text-sky" strokeWidth={2.4} aria-hidden="true" />
      Recommended
    </span>
  );
}
