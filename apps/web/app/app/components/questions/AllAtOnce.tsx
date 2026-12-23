import { useEffect, useRef } from "react";
import { usePage } from "~/components/studio/desk";
import { Button } from "~/components/ui/Button";
import { Sheet } from "~/components/ui/Modal";
import { Scroll } from "~/components/ui/Scroll";
import { cardsOf, isAnswered } from "~/session/answers";
import type { Batch } from "~/session/types";
import { useAnswering } from "./answering";
import { Question } from "./Question";
import { asking } from "./store";

/**
 * The whole group open at once, for people who are quick. The same questions with the same drafts as on
 * the card, and one button that sends them. On a phone it is a sheet over the page.
 */
export function AllAtOnce({ batch }: { batch: Batch }) {
  const { narrow } = usePage();
  const { drafts, answer, busy, problem, submit } = useAnswering(batch);
  const cards = cardsOf(batch);
  const done = cards.filter((c) => isAnswered(drafts[c.id])).length;
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  const title = batch.groups.map((g) => g.title).join(", ");

  const send = (
    <div className="flex items-center gap-3">
      <p className="t-small tabular min-w-0 flex-1 text-ink-soft">
        {done === cards.length ? "All answered" : `${done} of ${cards.length} answered`}
        {done > 0 && done < cards.length && <span className="text-ink-faint">, blank ones are skipped</span>}
      </p>
      <Button look="quiet" size="sm" onClick={asking.back}>
        One at a time
      </Button>
      <Button look={done > 0 ? "go" : "paper"} busy={busy} onClick={() => void submit(false)}>
        {done > 0 ? "Send answers" : "Skip and send"}
      </Button>
    </div>
  );
  const questions = (
    <>
      {batch.groups.map((g) => (
        <section key={g.id} aria-label={g.title}>
          {batch.groups.length > 1 && <p className="t-mark pt-5 text-tone-ink">{g.title}</p>}
          <div className="divide-y divide-line">
            {g.cards.map((c) => (
              <div key={c.id} className="py-6 first:pt-4">
                <Question card={c} answer={drafts[c.id]} onAnswer={(a) => answer(c.id, a)} level={3} />
              </div>
            ))}
          </div>
        </section>
      ))}
      {problem && (
        <p role="alert" className="t-small pb-4 text-bad-ink">
          {problem}
        </p>
      )}
    </>
  );

  if (narrow)
    return (
      <Sheet open onOpenChange={(open) => !open && asking.back()} title={title} footer={send}>
        {questions}
      </Sheet>
    );
  return (
    <section aria-label={title} className="paper sheet flex h-full min-w-0 max-w-[680px] flex-1 flex-col">
      <div className="px-6 pt-5 pb-3 md:px-8">
        <h2 ref={heading} tabIndex={-1} className="t-head outline-none">
          {title}
        </h2>
      </div>
      <Scroll label="All questions of this group" className="min-h-0 flex-1 px-6 md:px-8">
        {questions}
      </Scroll>
      <div className="border-t border-line px-6 py-4 md:px-8">{send}</div>
    </section>
  );
}
