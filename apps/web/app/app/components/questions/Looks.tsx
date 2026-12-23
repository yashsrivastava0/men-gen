import { useEffect } from "react";
import { Phone } from "~/components/phone/Phone";
import { usePage } from "~/components/studio/desk";
import { ownWords, pickedIds, togglePick, withOwnWords } from "~/session/answers";
import { withLook } from "~/session/model";
import { useStudio } from "~/session/session";
import type { AnswerProps } from "./Question";
import { LIST, Mark, OwnWords } from "./rows";
import { asking } from "./store";

/**
 * A question about the look: the person's own app, drawn in each style. Pointing at one dresses the big
 * phone in it, picking keeps it.
 */
export function Looks({ card, answer, onAnswer, onEnter }: AnswerProps) {
  const { model } = usePage();
  const screenId = useStudio((s) => s.sketch?.screenId);
  const picked = pickedIds(card, answer);
  useEffect(() => () => asking.set({ look: null }), []);
  return (
    <>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(104px,1fr))] gap-2">
        {card.options.map((o, i) => {
          const on = picked.includes(o.id);
          const tryOn = () => asking.set({ look: o.look ?? null });
          const takeOff = () => asking.set({ look: null });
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
              className="group/row row-card flex flex-col overflow-clip text-left"
            >
              <span className="relative block h-(--tile,148px) w-full overflow-clip bg-sunk">
                {o.look && (
                  <Phone
                    still
                    model={withLook(model, o.look)}
                    {...(screenId ? { screenId } : {})}
                    label=""
                    className="absolute top-3 left-1/2 w-[min(100px,78%)] -translate-x-1/2"
                  />
                )}
              </span>
              <span className="flex w-full items-center gap-2 px-2.5 py-2">
                <Mark n={i + 1} on={on} />
                <span className="min-w-0">
                  <span className="t-mark block text-ink">{o.label}</span>
                  {o.description && (
                    <span className="t-small block text-ink-soft group-data-[density=dense]/q:hidden">
                      {o.description}
                    </span>
                  )}
                </span>
              </span>
            </button>
          );
        })}
      </div>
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
