import { cn } from "~/lib/cn";
import {
  DECISIONS,
  featureAnswer,
  featureGroups,
  tally,
  withDecision,
  withFeatureWords,
} from "~/session/features";
import { groupTitle } from "~/session/groups";
import type { Decision } from "~/session/types";
import type { AnswerProps } from "./Question";
import { LIST, OwnWords } from "./rows";

/**
 * The feature card: every feature in its group, each set to first version, later or no. It stands as we would
 * build it; a person changes only what is not right. Each row is a group of three radio buttons, so Tab goes
 * from feature to feature and the arrows choose.
 */
export function Features({ card, answer, onAnswer, onEnter }: AnswerProps) {
  const { choices, text } = featureAnswer(card, answer);
  return (
    <>
      <p aria-live="polite" className="t-small mb-2 text-ink-faint">
        {tally(choices)}
      </p>
      <div className="flex flex-col gap-3">
        {featureGroups(card).map((group) => (
          <section key={group.id} aria-label={groupTitle(group.id, card.language)}>
            <h3 className="t-mark mb-1 px-1 text-tone-ink">{groupTitle(group.id, card.language)}</h3>
            <ul className={LIST}>
              {group.options.map((o) => (
                <li key={o.id} className="not-first:border-t not-first:border-line">
                  <fieldset
                    className={cn(
                      "flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-(--row,8px)",
                      choices[o.id] === "no" && "bg-sunk",
                    )}
                  >
                    <legend className="sr-only">{o.label}</legend>
                    <span aria-hidden="true" className="min-w-[140px] flex-1">
                      <span className={cn("t-label block", choices[o.id] === "no" && "text-ink-faint")}>
                        {o.label}
                        {o.fromUser && (
                          <span className="t-mark ml-1.5 rounded-full bg-tone-tint px-1.5 py-px text-tone-ink">
                            Yours
                          </span>
                        )}
                      </span>
                      {o.description && (
                        <span className="t-small block text-pretty text-ink-soft group-data-[density=dense]/q:hidden">
                          {o.description}
                        </span>
                      )}
                    </span>
                    <Three
                      name={`${card.id}-${o.id}`}
                      value={choices[o.id] ?? "first"}
                      onPick={(to) => onAnswer(withDecision(card, answer, o.id, to))}
                    />
                  </fieldset>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      {card.allowOther !== false && (
        <div className={`${LIST} mt-3`}>
          <OwnWords
            text={text ?? ""}
            onText={(words) => onAnswer(withFeatureWords(card, answer, words))}
            onEnter={onEnter}
          />
        </div>
      )}
    </>
  );
}

function Three({ name, value, onPick }: { name: string; value: Decision; onPick: (to: Decision) => void }) {
  return (
    <span className="flex shrink-0 rounded-full border border-line-strong bg-row p-0.5">
      {DECISIONS.map((d) => (
        <label key={d.id} className="relative">
          <input
            type="radio"
            name={name}
            value={d.id}
            aria-label={d.label}
            checked={value === d.id}
            onChange={() => onPick(d.id)}
            className="peer absolute inset-0 cursor-pointer appearance-none rounded-full"
          />
          <span
            aria-hidden="true"
            className={cn(
              "t-small pointer-events-none block min-h-8 min-w-12 rounded-full px-2.5 py-1.5 text-center leading-5 text-ink-soft",
              "peer-checked:bg-tone peer-checked:font-[640] peer-checked:text-on-tone",
              "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-1 peer-focus-visible:outline-(--focus)",
            )}
          >
            {d.short}
          </span>
        </label>
      ))}
    </span>
  );
}
