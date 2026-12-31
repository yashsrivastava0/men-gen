import { usePage } from "~/components/studio/desk";
import { Tag } from "~/components/ui/bits";
import { Scroll } from "~/components/ui/Scroll";
import { useSend, useStudio } from "~/session/session";
import { useChoices, useOpenToChoose } from "./choice";
import { Looks } from "./Looks";
import { Lines, LongLines, OfferRow, Part, Question } from "./Parts";

/** The page of the second yes: how the app looks, what is built, and what only the person can say. */
export function BookPage() {
  const { readOnly } = usePage();
  const send = useSend();
  const book = useStudio((s) => s.plan?.doc?.book ?? null);
  const hash = useStudio((s) => s.plan?.doc?.hash ?? "");
  const writing = useStudio((s) => s.work !== null && !s.work.stopped);
  const approved = useStudio((s) => Boolean(s.approvals.plan));
  const choices = useChoices();
  const open = useOpenToChoose(readOnly);
  if (!book || !choices) return null;

  const pickLook = (look: number) => {
    choices.pickLook(look);
    // the agent keeps the pick, so another window and a later visit show it; nothing waits for the answer
    void send({ type: "change_plan", hash, offers: {}, answers: {}, look });
  };
  return (
    <Scroll label="Your choices" className="h-full">
      <div className="@container mx-auto max-w-[1000px] px-4 pt-5 pb-10 md:px-7">
        <h1 className="t-head md:t-page">{approved ? "What you approved" : "Choose how your app looks"}</h1>
        {book.inShort && <p className="t-body mt-1.5 text-ink-soft">{book.inShort}</p>}
        <div className="mt-2 flex flex-wrap gap-1.5 empty:hidden">
          {book.practice && <Tag tone="warn">Practice run: no AI wrote this</Tag>}
        </div>
        {book.researchNote && <p className="t-small mt-2 text-ink-faint">{book.researchNote}</p>}
        {writing && (
          <p role="status" className="t-body mt-4 rounded-[12px] bg-tone-wash px-4 py-3 font-[560]">
            The parts your choices touch are being written again. Then you can look and approve.
          </p>
        )}

        <Looks
          looks={book.looks}
          suggested={book.suggested}
          picked={choices.look}
          screen={book.mainScreen}
          open={open}
          onPick={pickLook}
        />

        {book.willBeBuilt.length > 0 && (
          <Part title="What will be built">
            <LongLines lines={book.willBeBuilt} />
          </Part>
        )}
        {book.differs.length > 0 && (
          <Part title="Different from what you approved">
            <LongLines lines={book.differs} />
          </Part>
        )}
        {book.offers.length > 0 && (
          <Part title="Offers" note="Not part of your app unless you take them.">
            <div className="row-card divide-y divide-line overflow-hidden">
              {book.offers.map((offer) => (
                <OfferRow
                  key={offer.id}
                  offer={offer}
                  taken={choices.takes(offer.id)}
                  open={open}
                  onTake={(taken) => choices.take(offer.id, taken)}
                />
              ))}
            </div>
          </Part>
        )}
        {book.points.length > 0 && (
          <Part title="Questions only you can answer" note="Each has a ready answer. You may keep it.">
            <div className="grid gap-3">
              {book.points.map((point) => (
                <Question
                  key={point.id}
                  point={point}
                  said={choices.answering(point.id)}
                  open={open}
                  onAnswer={(answer) => choices.answer(point.id, answer)}
                />
              ))}
            </div>
          </Part>
        )}
        {book.answered.length > 0 && (
          <Part title="You answered">
            <Lines lines={book.answered.map((a) => `${a.question} ${a.answer}`)} />
          </Part>
        )}
        {book.holes.length > 0 && (
          <Part title="What is not settled yet">
            <LongLines lines={book.holes} />
          </Part>
        )}
        {book.secondRead.length > 0 && (
          <Part title="Checked by a second reader">
            <LongLines lines={book.secondRead} />
          </Part>
        )}
      </div>
    </Scroll>
  );
}
