import { RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { asLook, drawn, ownPart } from "~/components/look/drawing";
import { MainScreen } from "~/components/look/MainScreen";
import { Button } from "~/components/ui/Button";
import { cn } from "~/lib/cn";
import { ownWords, pickedIds, togglePick, withOwnWords } from "~/session/answers";
import { useSend, useStudio } from "~/session/session";
import type { Card, LookDrawing } from "~/session/types";
import { useDrafts } from "./answering";
import type { AnswerProps } from "./Question";
import { LIST, Mark, OwnWords } from "./rows";
import { asking } from "./store";

const NONE: Card[] = [];

/** What is already picked on the other look questions of this group. */
function useChosen(card: Card): LookDrawing {
  const others = useStudio(
    (s) =>
      s.batches
        .find((b) => b.groups.some((g) => g.cards.some((c) => c.id === card.id)))
        ?.groups.flatMap((g) => g.cards) ?? NONE,
  );
  const drafts = useDrafts();
  const answers = useStudio((s) => s.answers);
  return Object.assign(
    {},
    ...others
      .filter((c) => c.id !== card.id)
      .map((c) => {
        const answer = drafts[c.id] ?? answers[c.id]?.answer;
        return ownPart(c.lookQuestion, c.options.find((o) => o.id === pickedIds(c, answer)[0])?.drawing);
      }),
  );
}

/**
 * A question about the look, as Compass asks it: every option is a small picture of the person's own main
 * screen, with what is picked on the other look questions already in it.
 */
export function SketchedLooks({ card, answer, onAnswer, onEnter }: AnswerProps) {
  const send = useSend();
  const chosen = useChosen(card);
  const picked = pickedIds(card, answer);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => () => asking.set({ look: null }), []);
  const { sketch } = card;
  if (!sketch) return null;

  const others = async () => {
    setBusy(true);
    setProblem(null);
    const result = await send({ type: "other_looks", cardId: card.id });
    setBusy(false);
    // the old pick was one of the old options
    if (result.ok)
      onAnswer(ownWords(answer) ? { kind: "picks", ids: [], text: ownWords(answer) } : undefined);
    else setProblem(result.text);
  };

  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        {card.options.map((o, i) => {
          const on = picked.includes(o.id);
          const look = drawn(sketch.layout, o.drawing, chosen, ownPart(card.lookQuestion, o.drawing));
          const tryOn = () => asking.set({ look: asLook(look) });
          const takeOff = () => asking.set({ look: null });
          // a set of colours is called by its name
          const name = card.lookQuestion === "colours" ? (o.drawing?.palette?.name ?? o.label) : o.label;
          return (
            <button
              key={o.id}
              type="button"
              data-answer=""
              aria-pressed={on}
              disabled={busy}
              onClick={() => onAnswer(togglePick(card, answer, o.id))}
              onPointerEnter={(e) => e.pointerType === "mouse" && tryOn()}
              onPointerLeave={takeOff}
              onFocus={tryOn}
              onBlur={takeOff}
              className={cn("group/row row-card flex flex-col overflow-clip text-left", busy && "opacity-50")}
            >
              <MainScreen sketch={sketch} look={look} />
              <span className="block w-full border-t border-line px-2.5 pt-2 pb-2.5">
                <span className="flex items-start gap-2">
                  <Mark n={i + 1} on={on} />
                  <span className="t-label min-w-0 pt-0.5">{name}</span>
                </span>
                {(o.description || (o.suggested && o.reason)) && (
                  <span className="t-small mt-1 block text-pretty leading-[1.35] text-ink-soft">
                    {o.suggested && <span className="font-[640] text-tone-ink">Suggested. </span>}
                    {o.description ?? o.reason}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
      {card.canShowOthers && (
        <Button look="quiet" size="sm" busy={busy} className="mt-1.5" onClick={() => void others()}>
          {!busy && <RefreshCw className="h-4 w-4" aria-hidden="true" />}
          Show me others
        </Button>
      )}
      {problem && (
        <p role="alert" className="t-small mt-1 text-bad-ink">
          {problem}
        </p>
      )}
      {card.allowOther && (
        <div className={`${LIST} mt-2`}>
          <OwnWords
            text={ownWords(answer)}
            onText={(text) => onAnswer(withOwnWords(card, answer, text))}
            onEnter={onEnter}
          />
        </div>
      )}
    </>
  );
}
