import { cardsOf } from "~/session/answers";
import { useStudio } from "~/session/session";
import type { SizeId } from "~/session/types";
import { SIZES } from "~/session/wording";

/** How the interview looks once it is said: short lines in the conversation. */

export const SizeLine = ({ size }: { size: SizeId }) => (
  <p className="t-body self-end rounded-[18px] rounded-br-[6px] bg-tone-wash px-3.5 py-2">
    {SIZES[size].label}, {SIZES[size].screens}
  </p>
);

/** The answers of one group, one line each. */
export function AnswerLines({ batchId }: { batchId: string }) {
  const batch = useStudio((s) => s.batches.find((b) => b.id === batchId));
  const answers = useStudio((s) => s.answers);
  if (!batch) return null;
  return (
    <dl className="row-card divide-y divide-line px-4">
      {cardsOf(batch).map((card) => (
        <div key={card.id} className="py-2.5">
          <dt className="t-small text-ink-faint">{card.question}</dt>
          <dd className="t-label">{answers[card.id]?.text ?? "Skipped"}</dd>
        </div>
      ))}
    </dl>
  );
}

export const ChangedAnswer = ({ text }: { cardId: string; text: string }) => (
  <p className="t-body self-end rounded-[18px] rounded-br-[6px] bg-tone-wash px-3.5 py-2">
    Changed to: {text}
  </p>
);

/** "Here is what I understood". */
export function Understood() {
  const understood = useStudio((s) => s.understood);
  if (!understood) return null;
  return (
    <section aria-labelledby="understood" className="row-card px-4 py-3.5">
      <h2 id="understood" className="t-label">
        Here is what I understood
      </h2>
      <dl className="mt-2 space-y-2">
        {understood.items.map((i) => (
          <div key={i.id}>
            <dt className="t-small text-ink-faint">{i.label}</dt>
            <dd className="t-body">{i.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
