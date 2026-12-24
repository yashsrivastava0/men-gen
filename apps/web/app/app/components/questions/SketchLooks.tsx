import { RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "~/components/ui/Button";
import { cn } from "~/lib/cn";
import { combine } from "~/lib/lookDraw";
import { ownWords, pickedIds, togglePick, withOwnWords, withStrength } from "~/session/answers";
import { openBatch } from "~/session/reducer";
import { useSend, useStudio } from "~/session/session";
import { useDrafts } from "./answering";
import { LookScreen, Swatches } from "./LookScreen";
import { soFarLook } from "./lookSoFar";
import type { AnswerProps } from "./Question";
import { LIST, Mark, OwnWords } from "./rows";
import { asking } from "./store";

/**
 * A question about the look: every option is the person's own main screen drawn that way, in what they have
 * picked so far. A box for their own words, and whether it is a wish or must be so.
 */
export function SketchLooks({ card, answer, onAnswer, onEnter }: AnswerProps) {
  const sketch = card.sketch;
  const batch = useStudio(openBatch);
  const drafts = useDrafts();
  const picked = pickedIds(card, answer);
  useEffect(() => () => asking.set({ drawn: null }), []);
  if (!sketch) return null;
  const base = soFarLook(batch, drafts, card.id);
  const said = picked.length > 0 || ownWords(answer).trim() !== "";
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        {card.options.map((o, i) => {
          const on = picked.includes(o.id);
          const drawn = combine(base, o.drawing);
          const tryOn = () => asking.set({ drawn });
          const takeOff = () => asking.set({ drawn: null });
          return (
            <button
              key={o.id}
              type="button"
              data-answer=""
              aria-pressed={on}
              onClick={() => onAnswer(togglePick(card, answer, o.id))}
              onPointerEnter={(e) => e.pointerType === "mouse" && tryOn()}
              onPointerLeave={takeOff}
              onFocus={tryOn}
              onBlur={takeOff}
              className="group/row row-card flex flex-col overflow-clip p-0 text-left"
            >
              <span className="flex justify-center bg-sunk px-3 pt-2.5 pb-2">
                <LookScreen
                  sketch={sketch}
                  drawn={drawn}
                  className="h-auto w-[min(112px,100%)] group-data-[density=dense]/q:w-[76px]"
                />
              </span>
              <span className="block w-full px-2.5 pt-2 pb-2.5">
                <span className="flex items-start gap-2">
                  <Mark n={i + 1} on={on} />
                  <span className="t-mark min-w-0 pt-[3px] text-ink">{o.label}</span>
                </span>
                {o.drawing?.colours && (
                  <span className="mt-1.5 block">
                    <Swatches palette={o.drawing.colours} />
                  </span>
                )}
                {(o.description || o.reason) && (
                  <span className="t-small mt-1 block text-pretty leading-[1.35] text-ink-soft group-data-[density=dense]/q:hidden">
                    {o.description ?? o.reason}
                  </span>
                )}
                {o.suggested && <span className="t-mark mt-1 block text-tone-ink">Suggested</span>}
              </span>
            </button>
          );
        })}
      </div>
      {card.more && <ShowOthers cardId={card.id} />}
      {card.allowOther && (
        <div className={`${LIST} mt-2`}>
          <OwnWords
            text={ownWords(answer)}
            onText={(text) => onAnswer(withOwnWords(card, answer, text))}
            onEnter={onEnter}
          />
        </div>
      )}
      {said && (
        <Strength
          value={answer?.kind === "picks" ? (answer.strength ?? "wish") : "wish"}
          onPick={(s) => onAnswer(withStrength(card, answer, s))}
          name={card.id}
        />
      )}
    </>
  );
}

/** A tap is a wish; "it must be our green" is a rule. */
export function Strength({
  value,
  onPick,
  name,
}: {
  value: "wish" | "rule";
  onPick: (s: "wish" | "rule") => void;
  name: string;
}) {
  return (
    <fieldset className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 px-[13px]">
      <legend className="sr-only">How firm is this?</legend>
      {(["wish", "rule"] as const).map((s) => (
        <label key={s} className="t-small flex min-h-8 cursor-pointer items-center gap-2 text-ink-soft">
          <input
            type="radio"
            name={`strength-${name}`}
            checked={value === s}
            onChange={() => onPick(s)}
            className="h-4 w-4 accent-[var(--tone-fill)]"
          />
          <span className={cn(value === s && "font-[620] text-ink")}>
            {s === "wish" ? "A wish" : "It must be so"}
          </span>
        </label>
      ))}
    </fieldset>
  );
}

function ShowOthers({ cardId }: { cardId: string }) {
  const send = useSend();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const ask = async () => {
    setBusy(true);
    setProblem(null);
    const result = await send({ type: "look_more", cardId });
    if (!result.ok) setProblem(result.text);
    setBusy(false);
  };
  return (
    <div className="mt-2">
      <Button look="paper" size="sm" busy={busy} onClick={() => void ask()}>
        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Show me others
      </Button>
      {problem && (
        <p role="alert" className="t-small mt-1 text-bad-ink">
          {problem}
        </p>
      )}
    </div>
  );
}
