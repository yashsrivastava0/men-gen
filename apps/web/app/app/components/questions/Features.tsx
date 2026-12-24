import { useId } from "react";
import { cn } from "~/lib/cn";
import { choicesOf, ownWords, withChoice, withOwnWords } from "~/session/answers";
import type { Card, CardOption, FeatureChoice } from "~/session/types";
import { CHOICE_LABEL } from "~/session/wording";
import type { AnswerProps } from "./Question";
import { LIST, OwnWords } from "./rows";

/** The headings in the order they first come, each with its lines. */
export function grouped(card: Card): { name: string; lines: CardOption[] }[] {
  const groups = new Map<string, CardOption[]>();
  for (const o of card.options) {
    const name = o.group ?? "";
    groups.set(name, [...(groups.get(name) ?? []), o]);
  }
  return [...groups].map(([name, lines]) => ({ name, lines }));
}

/**
 * The feature card: one question, every line with "first version", "later" or "no". The usual ones come
 * chosen, so a person only touches what is not right.
 */
export function Features({ card, answer, onAnswer, onEnter }: AnswerProps) {
  const chosen = choicesOf(card, answer);
  const count = (c: FeatureChoice) => card.options.filter((o) => chosen[o.id] === c).length;
  return (
    <>
      <p className="t-small tabular text-ink-soft" role="status">
        {count("first")} in the first version, {count("later")} later, {count("no")} no
      </p>
      <div className={cn(LIST, "mt-2")}>
        {grouped(card).map((g) => (
          <section
            key={g.name}
            aria-label={g.name || "Features"}
            className="not-first:border-t not-first:border-line"
          >
            {g.name && <h4 className="t-mark bg-sunk px-3 py-1.5 text-ink-soft">{g.name}</h4>}
            <ul>
              {g.lines.map((o) => (
                <li
                  key={o.id}
                  className="flex items-center gap-2 border-t border-line px-3 py-1.5 first:border-t-0"
                >
                  <span className="min-w-0 flex-1">
                    <span
                      className={cn("t-label block leading-[1.3]", chosen[o.id] === "no" && "text-ink-faint")}
                    >
                      {o.label}
                    </span>
                    {o.description && (
                      <span className="t-small block text-pretty leading-[1.3] text-ink-soft">
                        {o.description}
                      </span>
                    )}
                  </span>
                  <ThreeWay
                    name={o.label}
                    value={chosen[o.id] ?? "no"}
                    onChange={(choice) => onAnswer(withChoice(card, answer, o.id, choice))}
                    onEnter={onEnter}
                  />
                </li>
              ))}
            </ul>
          </section>
        ))}
        {/* the person's own words: a feature we did not think of */}
        <div className="border-t border-line">
          <OwnWords
            text={ownWords(answer)}
            onText={(text) => onAnswer(withOwnWords(card, answer, text))}
            onEnter={onEnter}
          />
        </div>
      </div>
    </>
  );
}

const CHOICES: readonly FeatureChoice[] = ["first", "later", "no"];
const SHORT: Record<FeatureChoice, string> = { first: "First", later: "Later", no: "No" };

/** Three radio buttons side by side: Tab moves between lines, the arrow keys between the three. */
export function ThreeWay({
  name,
  value,
  onChange,
  onEnter,
  disabled,
}: {
  /** What the three are about, for a screen reader. */
  name: string;
  value: FeatureChoice;
  onChange: (choice: FeatureChoice) => void;
  onEnter?: () => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <fieldset disabled={disabled} className="m-0 shrink-0 border-0 p-0">
      <legend className="sr-only">{name}</legend>
      <div className="flex rounded-full bg-sunk p-0.5">
        {CHOICES.map((c) => (
          <label
            key={c}
            className={cn(
              "t-small grid h-8 cursor-pointer place-items-center rounded-full px-2.5 leading-none font-[620] whitespace-nowrap",
              "has-focus-visible:outline-2 has-focus-visible:outline-tone-ink",
              value === c
                ? c === "no"
                  ? "bg-row text-ink shadow-sm"
                  : "bg-tone text-on-tone"
                : "text-ink-soft",
            )}
          >
            <input
              type="radio"
              className="sr-only"
              name={id}
              value={c}
              checked={value === c}
              onChange={() => onChange(c)}
              onKeyDown={(e) => {
                if (e.key !== "Enter" || !onEnter) return;
                e.preventDefault();
                onEnter();
              }}
            />
            <span aria-hidden="true">{SHORT[c]}</span>
            <span className="sr-only">{CHOICE_LABEL[c]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
