import { Check, ChevronDown, Lock, PenLine } from "lucide-react";
import { type KeyboardEvent, useEffect, useId, useMemo, useRef, useState } from "react";
import { usePage } from "~/components/studio/desk";
import { Chosen } from "~/components/studio/said";
import { Button, IconButton } from "~/components/ui/Button";
import { Fold } from "~/components/ui/bits";
import { cn } from "~/lib/cn";
import { useGrow } from "~/lib/grow";
import { BETWEEN, cardsOf, isAnswered } from "~/session/answers";
import { useSend, useSession, useStudio } from "~/session/session";
import type { Answer, AnswerRecord, Card, ProjectState, SizeId, UnderstoodItem } from "~/session/types";
import { SIZES } from "~/session/wording";
import { Question } from "./Question";
import { DENSITY } from "./rows";
import { namesOf } from "./so-far";
import { asking, useAsking } from "./store";

/** How the interview looks once it is said: short lines in the conversation. */

export const SizeLine = ({ size }: { size: SizeId }) => (
  <Chosen>
    {SIZES[size].label} app, {SIZES[size].screens}
  </Chosen>
);

/**
 * The short name a question has in "Your app so far" ("They pay by"), where it has one. A recording knows
 * all of them, also those of questions that were left to us.
 */
function useShortNames(): Record<string, string> {
  const { recording } = useSession();
  const told = useStudio((s) => s.soFar);
  return useMemo(
    () =>
      namesOf(
        recording
          ? recording.interview.soFar.map((r) => ({ question: r.after, label: r.label }))
          : told.map((r) => ({ question: r.cardId, label: r.label })),
      ),
    [recording, told],
  );
}

/** Answers can be changed until the Brief is approved: then they are part of what was agreed. */
const isFixed = (s: ProjectState) => Boolean(s.approvals.brief);

// ---- sent answers ----------------------------------------------------------------------------------------

/** The answers of one group, one line each. A line opens where it stands, to be changed. */
export function AnswerLines({ batchId }: { batchId: string }) {
  const { readOnly } = usePage();
  const batch = useStudio((s) => s.batches.find((b) => b.id === batchId));
  const last = useStudio((s) => s.batches.findLast((b) => b.sentAt !== null)?.id === batchId);
  const answers = useStudio((s) => s.answers);
  const names = useShortNames();
  const fixed = useStudio(isFixed);
  const editing = useAsking((s) => s.editing);
  if (!batch) return null;
  const title = batch.groups.map((g) => g.title).join(", ");
  return (
    <section aria-label={`Your answers: ${title}`} className="self-stretch">
      <ul className="overflow-clip rounded-[18px] rounded-br-[6px] bg-tone-tint">
        {cardsOf(batch).map((card) => {
          const record = answers[card.id];
          if (!record) return null;
          return (
            <li key={card.id} className="not-first:border-t not-first:border-line">
              {editing === card.id && !fixed ? (
                <EditAnswer card={card} record={record} />
              ) : (
                <AnswerLine
                  name={names[card.id]}
                  question={card.question}
                  record={record}
                  onChange={readOnly || fixed ? undefined : () => asking.edit(card.id)}
                />
              )}
            </li>
          );
        })}
      </ul>
      {last && fixed && !readOnly && (
        <p className="t-small mt-1.5 flex items-start gap-1.5 px-1 text-ink-faint">
          <Lock className="mt-[3px] h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          You approved the Brief, so these answers stay as they are. Ask for a change in the text box.
        </p>
      )}
    </section>
  );
}

function AnswerLine({
  name,
  question,
  record,
  onChange,
}: {
  /** Its short name, if it has one; else the question itself stands over the answer. */
  name?: string;
  question: string;
  record: AnswerRecord;
  onChange?: () => void;
}) {
  const skipped = record.answer.kind === "skip";
  const said = (
    <span
      // a line that opens may be cut; one that does not is all there is to read
      className={cn(
        "t-body block min-w-0 flex-1 leading-[1.4]",
        onChange && "truncate",
        skipped ? "text-ink-faint" : "text-ink",
      )}
      title={onChange && record.text}
    >
      {skipped ? "Left to us" : record.text}
      {record.assumed && <span className="t-small text-ink-faint">{BETWEEN}we chose</span>}
    </span>
  );
  const body = name ? (
    <>
      <span className="t-small w-[96px] shrink-0 truncate text-ink-faint">{name}</span>
      {said}
    </>
  ) : (
    <span className="min-w-0 flex-1">
      <span className="t-small block truncate text-ink-faint">{question}</span>
      {said}
    </span>
  );
  const look = "flex min-h-9 w-full items-baseline gap-3 px-3.5 py-[7px] text-left";
  return onChange ? (
    <button
      type="button"
      onClick={onChange}
      className={cn(look, "group/line transition-[background-color] duration-150 hover:bg-tone-wash")}
    >
      {body}
      <PenLine
        aria-hidden="true"
        className="h-3.5 w-3.5 shrink-0 self-center text-ink-faint opacity-0 transition-opacity duration-150 group-hover/line:opacity-100 group-focus-visible/line:opacity-100 pointer-coarse:opacity-70"
      />
      <span className="sr-only">, change this answer</span>
    </button>
  ) : (
    <div className={look}>{body}</div>
  );
}

/** A sent answer, open to be changed: the same question as before, with a button that saves it. */
function EditAnswer({ card, record }: { card: Card; record: AnswerRecord }) {
  const send = useSend();
  const [answer, setAnswer] = useState<Answer | undefined>(
    record.answer.kind === "skip" ? undefined : record.answer,
  );
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    root.current?.scrollIntoView({ block: "nearest" });
  }, []);
  const save = async () => {
    setBusy(true);
    setProblem(null);
    const result = await send({ type: "change_answer", cardId: card.id, answer: answer ?? { kind: "skip" } });
    if (result.ok) return asking.back();
    setProblem(result.text);
    setBusy(false);
  };
  return (
    // Esc goes back without changing anything
    // biome-ignore lint/a11y/noStaticElementInteractions: a key for what the Cancel button does
    <div
      ref={root}
      className={cn(DENSITY, "px-4 pt-3 pb-3.5")}
      data-density="snug"
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.stopPropagation();
        asking.back();
      }}
    >
      <Question
        card={card}
        answer={answer}
        onAnswer={setAnswer}
        onEnter={() => void save()}
        level={3}
        small
        take
      />
      {problem && (
        <p role="alert" className="t-small mt-2 text-bad-ink">
          {problem}
        </p>
      )}
      <div className="mt-3 flex justify-end gap-2">
        <Button look="quiet" size="sm" onClick={asking.back}>
          Cancel
        </Button>
        <Button look="tone" size="sm" busy={busy} onClick={() => void save()}>
          {isAnswered(answer) ? "Save" : "Leave it to us"}
        </Button>
      </div>
    </div>
  );
}

export function ChangedAnswer({ cardId, text }: { cardId: string; text: string }) {
  const name = useShortNames()[cardId];
  return (
    <Chosen>
      <span className="text-ink-soft">Changed{name ? ` ${name.toLowerCase()}` : ""}: </span>
      {text}
    </Chosen>
  );
}

// ---- "Here is what I understood" -----------------------------------------------------------------------------

/**
 * What we read in the idea, line by line. Every line can be put right where it stands. Once the first
 * answers are sent it folds into one line, which opens again.
 */
export function Understood() {
  const { readOnly } = usePage();
  const understood = useStudio((s) => s.understood);
  const old = useStudio((s) => s.batches.some((b) => b.sentAt !== null));
  const fixed = useStudio(isFixed);
  const [open, setOpen] = useState(false);
  const id = useId();
  if (!understood) return null;
  const body = (
    <>
      <dl className="mt-1.5">
        {understood.items.map((item) => (
          <UnderstoodLine key={item.id} item={item} locked={readOnly || fixed} />
        ))}
      </dl>
      {understood.unclear.length > 0 && !old && (
        <p className="t-small mt-1.5 text-ink-soft">
          <span className="font-[620] text-ink">Not clear yet:</span> {inOneLine(understood.unclear)}. I ask
          about that now.
        </p>
      )}
    </>
  );
  if (!old)
    return (
      <section aria-labelledby={id}>
        <h2 id={id} className="t-label">
          Here is what I understood
        </h2>
        {body}
      </section>
    );
  return (
    <section aria-labelledby={id} className="-mx-2">
      <h2 id={id}>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="flex min-h-9 w-full items-center gap-2 rounded-[10px] px-2 text-left hover:bg-hover"
        >
          <span className="t-mark shrink-0 text-ink-soft">What I understood</span>
          <span className="t-small min-w-0 flex-1 truncate text-ink-faint">{understood.items[0]?.value}</span>
          <ChevronDown
            aria-hidden="true"
            className={cn("h-4 w-4 text-ink-faint transition-transform duration-200", open && "rotate-180")}
          />
        </button>
      </h2>
      <Fold open={open}>
        <div className="px-2 pb-2">{body}</div>
      </Fold>
    </section>
  );
}

/** Between two parts of a text that may be cut short: held on both sides, so no "·" stands before the "…". */
const HELD = "\u00a0·\u00a0";

/** What we understood as one text, until the first answers are sent. */
export const toldText = (s: ProjectState): string | null =>
  s.understood && !s.batches.some((b) => b.sentAt !== null)
    ? s.understood.items.map((i) => i.value).join(HELD)
    : null;

/** The same where there is no room for all of it: a few lines that open the conversation. */
export const ToldLine = ({
  title = "I understood:",
  action = "Check",
  text,
  lines,
  onOpen,
  className,
}: {
  title?: string;
  action?: string;
  text: string;
  lines: number;
  onOpen: () => void;
  className?: string;
}) => (
  <button
    type="button"
    onClick={onOpen}
    className={cn(
      "-mx-2 flex shrink-0 items-center gap-2 rounded-[10px] px-2 py-1.5 text-left hover:bg-hover",
      className,
    )}
  >
    <span
      className="t-small line-clamp-2 min-w-0 flex-1 leading-[18px] text-ink-soft"
      style={{ WebkitLineClamp: lines }}
    >
      <span className="font-[640] text-ink">{title}</span> {text}
    </span>
    <span className="t-mark shrink-0 pl-2 text-tone-ink">{action}</span>
    <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 text-ink-faint" />
  </button>
);

function UnderstoodLine({ item, locked }: { item: UnderstoodItem; locked: boolean }) {
  const [text, setText] = useState<string | null>(null);
  const line = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  // the focus goes back to the line when its field closes
  useEffect(() => {
    if (text === null && wasOpen.current) line.current?.focus({ preventScroll: true });
    wasOpen.current = text !== null;
  }, [text]);
  const label = <dt className="t-small w-[92px] shrink-0 text-ink-faint">{item.label}</dt>;
  if (text !== null)
    return (
      <div className="flex items-start gap-3 py-1">
        <dt className="t-small w-[92px] shrink-0 pt-2 text-ink-faint">{item.label}</dt>
        <dd className="min-w-0 flex-1">
          <CorrectForm item={item} text={text} onText={setText} />
        </dd>
      </div>
    );
  if (locked)
    return (
      <div className="flex items-baseline gap-3 py-[3px]">
        {label}
        <dd className="t-body min-w-0 flex-1 leading-[1.4]">{item.value}</dd>
      </div>
    );
  return (
    <div className="flex items-baseline gap-3">
      {label}
      <dd className="-mr-2 min-w-0 flex-1">
        <button
          ref={line}
          type="button"
          onClick={() => setText(item.value)}
          className="group/line t-body -ml-2 flex w-full items-baseline gap-2 rounded-[8px] px-2 py-[3px] text-left leading-[1.4] transition-[background-color] duration-150 hover:bg-hover"
        >
          <span className="min-w-0 flex-1">{item.value}</span>
          <PenLine
            aria-hidden="true"
            className="h-3.5 w-3.5 shrink-0 self-center text-ink-faint opacity-0 transition-opacity duration-150 group-hover/line:opacity-100 group-focus-visible/line:opacity-100 pointer-coarse:opacity-70"
          />
          <span className="sr-only">, correct this</span>
        </button>
      </dd>
    </div>
  );
}

/** A line being put right: Enter saves, Esc leaves it as it was. */
function CorrectForm({
  item,
  text,
  onText,
}: {
  item: UnderstoodItem;
  text: string;
  onText: (text: string | null) => void;
}) {
  const send = useSend();
  const field = useRef<HTMLTextAreaElement>(null);
  const [problem, setProblem] = useState<string | null>(null);
  useGrow(field, text, 120);
  useEffect(() => {
    const el = field.current;
    el?.focus({ preventScroll: true });
    el?.setSelectionRange(el.value.length, el.value.length);
  }, []);
  const save = async () => {
    const value = text.trim();
    if (!value || value === item.value) return onText(null);
    const result = await send({ type: "correct", id: item.id, value });
    if (result.ok) onText(null);
    else setProblem(result.text);
  };
  const keys = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      onText(null);
    }
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
    e.preventDefault();
    void save();
  };
  return (
    <>
      <div className="field-box flex items-end gap-1 rounded-[12px] py-0.5 pr-1 pl-2.5">
        <textarea
          ref={field}
          rows={1}
          aria-label={item.label}
          value={text}
          onChange={(e) => onText(e.target.value)}
          onKeyDown={keys}
          className="t-body scrollbar-soft min-h-7 min-w-0 flex-1 resize-none bg-transparent py-1 leading-[1.4] outline-none"
        />
        <IconButton
          label={`Save ${item.label.toLowerCase()}`}
          size={28}
          tip={false}
          onClick={() => void save()}
        >
          <Check className="h-4 w-4" strokeWidth={2.6} />
        </IconButton>
      </div>
      {problem && (
        <p role="alert" className="t-small mt-1 text-bad-ink">
          {problem}
        </p>
      )}
    </>
  );
}

/** "how members pay, what happens when someone cancels and who else needs the app" */
function inOneLine(topics: readonly string[]): string {
  // "UPI or card" keeps its capitals
  const low = topics.map((t) => (/^\p{Lu}(\p{Lu}|$)/u.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1)));
  return low.length < 2 ? (low[0] ?? "") : `${low.slice(0, -1).join(", ")} and ${low.at(-1)}`;
}
