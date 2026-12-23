import { ArrowLeft, Rows3 } from "lucide-react";
import { AnimatePresence } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useDesk, usePage } from "~/components/studio/desk";
import { Button, IconButton } from "~/components/ui/Button";
import { cardsOf, isAnswered, leftToUs } from "~/session/answers";
import { useSession, useStudio } from "~/session/session";
import type { Answer, Batch, Card } from "~/session/types";
import { questionCount } from "~/session/wording";
import { useAnswering } from "./answering";
import { Aside, CardShell, EnterHint, Turning } from "./CardShell";
import { useColumn } from "./column";
import { DecideRest } from "./DecideRest";
import { ToldLine, toldText } from "./entries";
import { Question } from "./Question";
import { asking, useAsking } from "./store";
import { useAnswerKeys } from "./useAnswerKeys";

/**
 * One group of questions, one at a time. Picks stay in the browser until the whole group is sent, so
 * there is no wait between questions. The buttons never move; what is above them glides.
 */
export function BatchCard({ batch, arrives }: { batch: Batch; arrives: boolean }) {
  const { narrow } = usePage();
  const session = useSession();
  const progress = useStudio((s) => s.progress);
  const told = useStudio(toldText);
  const { drafts, answer, busy, problem, submit } = useAnswering(batch);
  const all = useAsking((s) => s.all);
  const reading = useAsking((s) => s.reading) && !narrow;
  const [resting, setResting] = useState(false);
  const root = useRef<HTMLElement>(null);

  // the question the person went to, or the first blank one
  const cards = cardsOf(batch);
  const [start] = useState(() => {
    const blank = cards.findIndex((c) => !isAnswered(drafts[c.id]));
    return blank < 0 ? cards.length - 1 : blank;
  });
  const wanted = useAsking((s) => cards.findIndex((c) => c.id === s.cardId));
  const at = wanted < 0 ? start : wanted;
  const card = cards[at];
  const cardId = card?.id ?? "";
  useEffect(() => asking.set({ cardId }), [cardId]);

  const [turn, setTurn] = useState({ way: 1, count: 0 });
  const go = (to: number) => {
    const next = cards[to];
    if (!next) return;
    setTurn((t) => ({ way: to >= at ? 1 : -1, count: t.count + 1 }));
    // what was said until now has been read; the question may have its room again
    asking.set({ cardId: next.id, heard: session.state.chat.at(-1)?.id ?? null });
  };

  const value = card ? drafts[card.id] : undefined;
  const answered = isAnswered(value);
  const last = at === cards.length - 1;
  const next = () => (last ? void submit(false) : go(at + 1));
  const aside = all || reading;
  useAnswerKeys(root, !aside && !resting && !busy, { answered, onNext: next });

  const mode = aside ? "aside" : resting ? "rest" : cardId;
  useColumn(root, mode, arrives);
  if (!card) return null;

  const left = leftToUs(batch, drafts, progress);
  const count = questionCount(progress.answered + at + 1, progress.about);
  if (aside)
    return (
      <Aside
        root={root}
        count={all ? `All ${cards.length} questions are open` : count}
        line={all ? "Answer in any order, send them once." : card.question}
        back={all ? "One at a time" : "Back to the question"}
      />
    );

  const some = left.here < cards.length;
  const main = resting
    ? { label: "Yes, decide the rest", go: true, run: () => void submit(true) }
    : last
      ? { label: answered ? "Send answers" : "Skip and send", go: some, run: next }
      : { label: answered ? "Next" : "Skip", go: answered, run: next };
  const restLeft = left.here > 0 || left.later !== 0;

  return (
    <CardShell
      root={root}
      problem={problem}
      footer={
        <>
          {(resting || restLeft) && (
            <Button
              look="quiet"
              size="sm"
              className="-ml-2.5 px-2.5"
              disabled={busy}
              onClick={() => setResting(!resting)}
            >
              {resting ? "Go back" : "Decide the rest for me"}
            </Button>
          )}
          <Button
            look={main.go ? "go" : "paper"}
            data-main=""
            className="ml-auto min-w-28"
            busy={busy}
            onClick={main.run}
          >
            {main.label}
            {main.go && <EnterHint />}
          </Button>
        </>
      }
    >
      {narrow && told && turn.count === 0 && (
        <ToldLine
          text={told}
          lines={1}
          onOpen={() => useDesk.getState().setTalking(true)}
          className="mx-3 mt-1.5 -mb-0.5"
        />
      )}
      {cards.length > 1 && <Segments cards={cards} at={at} drafts={drafts} />}
      <div className="flex h-9 items-center gap-1 px-5 pt-1">
        {at > 0 && !resting && (
          <IconButton label="The question before" size={28} className="-ml-1.5" onClick={() => go(at - 1)}>
            <ArrowLeft className="h-4 w-4" />
          </IconButton>
        )}
        <p className="t-mark min-w-0 flex-1 truncate text-tone-ink">
          {batch.groups.find((g) => g.cards.includes(card))?.title}
        </p>
        <p className="t-small tabular shrink-0 text-ink-faint">{count}</p>
        {cards.length > 1 && !resting && (
          <IconButton
            label={`Show all ${cards.length} questions`}
            size={28}
            className="-mr-1.5 ml-0.5"
            onClick={() => asking.set({ all: true })}
          >
            <Rows3 className="h-4 w-4" />
          </IconButton>
        )}
      </div>
      <div data-scroll="" className="scrollbar-soft min-h-0 overflow-y-auto data-[more]:fade-bottom">
        <div className="relative overflow-clip">
          <AnimatePresence initial={false} mode="popLayout" custom={turn.way}>
            <Turning key={mode} way={turn.way}>
              {resting ? (
                <DecideRest left={left} />
              ) : (
                <Question
                  card={card}
                  answer={value}
                  onAnswer={(a) => answer(card.id, a)}
                  onEnter={next}
                  take={turn.count > 0}
                />
              )}
            </Turning>
          </AnimatePresence>
        </div>
      </div>
    </CardShell>
  );
}

/** How far this group is: one bar for each question, full once it is answered. */
function Segments({
  cards,
  at,
  drafts,
}: {
  cards: Card[];
  at: number;
  drafts: Readonly<Record<string, Answer>>;
}) {
  return (
    <div aria-hidden="true" className="flex gap-1.5 px-5 pt-3">
      {cards.map((c, i) => (
        <span key={c.id} className="h-[3px] flex-1 overflow-clip rounded-full bg-line-strong/55">
          <span
            className="block h-full origin-left rounded-full bg-tone transition-transform duration-400 ease-glide"
            style={{ transform: `scaleX(${isAnswered(drafts[c.id]) ? 1 : i === at ? 0.3 : 0})` }}
          />
        </span>
      ))}
    </div>
  );
}
