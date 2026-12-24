import { type ReactNode, useEffect, useId, useRef } from "react";
import { cn } from "~/lib/cn";
import { ownWords, pickedIds, togglePick, usualIds, withOwnWords } from "~/session/answers";
import type { Answer, Card } from "~/session/types";
import { Features } from "./Features";
import { FileAnswer } from "./FileAnswer";
import { FormAnswer, OpenAnswer } from "./fields";
import { Looks } from "./Looks";
import { Ranking } from "./Ranking";
import { AnswerRow, LIST, Mark, OwnWords, YouDecide } from "./rows";
import { SketchedLooks } from "./SketchedLooks";

export interface AnswerProps {
  card: Card;
  answer: Answer | undefined;
  onAnswer: (answer: Answer | undefined) => void;
  /** Enter in a text field: this question is answered. */
  onEnter?: () => void;
  /** The id of the question's own words, which name the field. */
  labelledBy: string;
}

/**
 * One question with its answers, whatever kind it is. The same piece stands on the card, in the list
 * with the whole group open, and in the conversation when a sent answer is changed; it keeps no state.
 */
export function Question({
  card,
  answer,
  onAnswer,
  onEnter,
  level = 2,
  small,
  take,
}: Omit<AnswerProps, "labelledBy"> & {
  level?: 2 | 3;
  /** The question in a smaller text, inside the conversation. */
  small?: boolean;
  /** Takes the focus when it appears: the person has just gone to it. */
  take?: boolean;
}) {
  const id = useId();
  const root = useRef<HTMLFieldSetElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const Heading = `h${level}` as const;
  useEffect(() => {
    if (take) startAt(root.current, heading.current);
  }, [take]);

  const parts = { card, answer, onAnswer, onEnter, labelledBy: id };
  return (
    <fieldset ref={root} aria-labelledby={id} lang={card.language} className="min-w-0">
      <Heading
        ref={heading}
        id={id}
        tabIndex={-1}
        className={cn(
          "outline-none",
          // three lines at most, also for the longest ones
          small || card.question.length > 92 ? "t-lead leading-[1.3]" : "t-question",
          card.question.length > 60 && "group-data-[density=dense]/q:t-lead",
        )}
      >
        {card.question}
      </Heading>
      <Why card={card} />
      <div className="mt-(--part,12px)">
        <Answers {...parts} />
        {card.allowDecide && (
          <YouDecide
            card={card}
            on={answer?.kind === "decide"}
            onPick={() => onAnswer(answer?.kind === "decide" ? undefined : { kind: "decide" })}
          />
        )}
      </div>
    </fieldset>
  );
}

const HOW: Partial<Record<Card["type"], string>> = {
  pick_many: "Pick as many as you like.",
  rank: "Tap them in order, the most important first.",
};

/** Why we ask, and how to answer where the marks alone do not say it. */
function Why({ card }: { card: Card }): ReactNode {
  const how = HOW[card.type];
  if (!card.why && !how) return null;
  return (
    // with little room there is one line for it, and how to answer matters more than why we ask
    <p className="t-small mt-1 text-pretty text-ink-soft group-data-[density=dense]/q:line-clamp-1">
      <span className={cn(how && "group-data-[density=dense]/q:sr-only")}>{card.why} </span>
      {how && <span className="text-ink-faint">{how}</span>}
    </p>
  );
}

function Answers(p: AnswerProps) {
  switch (p.card.type) {
    case "rank":
      return <Ranking {...p} />;
    case "look":
      return p.card.sketch ? <SketchedLooks {...p} /> : <Looks {...p} />;
    case "features":
      return <Features {...p} />;
    case "form":
      return <FormAnswer {...p} />;
    case "file":
      return <FileAnswer {...p} />;
    case "confirm":
      return <Confirm {...p} />;
    case "open":
      return <OpenAnswer {...p} />;
    default:
      return p.card.options.length > 0 ? <Choices {...p} /> : <OpenAnswer {...p} />;
  }
}

function Choices({ card, answer, onAnswer, onEnter }: AnswerProps) {
  const picked = pickedIds(card, answer);
  // picked "You decide": the list shows what that comes to
  const ours = answer?.kind === "decide" ? usualIds(card) : [];
  return (
    <div className={LIST}>
      {card.options.map((o, i) => (
        <AnswerRow
          key={o.id}
          n={i + 1}
          on={picked.includes(o.id)}
          ours={ours.includes(o.id)}
          many={card.type === "pick_many"}
          label={o.label}
          description={o.description}
          suggested={o.suggested}
          reason={o.reason}
          onPick={() => onAnswer(togglePick(card, answer, o.id))}
        />
      ))}
      {card.allowOther && (
        <OwnWords
          text={ownWords(answer)}
          onText={(text) => onAnswer(withOwnWords(card, answer, text))}
          onEnter={onEnter}
        />
      )}
    </div>
  );
}

/** Yes or no: two short answers side by side; anything longer is an ordinary list. */
function Confirm(p: AnswerProps) {
  const { card, answer, onAnswer } = p;
  const short = card.options.length === 2 && card.options.every((o) => o.label.length < 22 && !o.description);
  if (!short) return <Choices {...p} />;
  const picked = pickedIds(card, answer);
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        {card.options.map((o, i) => (
          <button
            key={o.id}
            type="button"
            data-answer=""
            aria-pressed={picked.includes(o.id)}
            onClick={() => onAnswer(togglePick(card, answer, o.id))}
            className="group/row row-card t-label flex min-h-[52px] items-center gap-3 px-3.5 text-left"
          >
            <Mark n={i + 1} on={picked.includes(o.id)} />
            <span className="min-w-0">{o.label}</span>
          </button>
        ))}
      </div>
      {card.allowOther && (
        <div className={cn(LIST, "mt-2")}>
          <OwnWords
            text={ownWords(answer)}
            onText={(text) => onAnswer(withOwnWords(card, answer, text))}
            onEnter={p.onEnter}
          />
        </div>
      )}
    </>
  );
}

/**
 * Where someone starts on a question they have just gone to. With a mouse and a keyboard an open
 * question starts in its field; everywhere else the focus is on the question itself, so a screen reader
 * reads it and no on-screen keyboard jumps up. Someone who writes in the text box is left alone.
 */
function startAt(root: HTMLElement | null, heading: HTMLElement | null) {
  const now = document.activeElement;
  if (now?.matches("textarea, input") && !now.closest("[data-density]")) return;
  const field = root?.querySelector<HTMLElement>("[data-start]");
  const target = field && window.matchMedia("(pointer: fine)").matches ? field : heading;
  target?.focus({ preventScroll: true });
}
