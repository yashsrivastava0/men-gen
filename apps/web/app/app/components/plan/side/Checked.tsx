import { Check, ChevronDown, CircleAlert, Info } from "lucide-react";
import { useState } from "react";
import { useDesk, usePage } from "~/components/studio/desk";
import { Fold } from "~/components/ui/bits";
import { cn } from "~/lib/cn";
import { useMedia } from "~/lib/media";
import type { PlanCheck } from "~/session/types";
import { count, openPoints } from "~/session/wording";
import { Details } from "./Details";

/**
 * What the second reading of the plan found, right above the button it matters for. What needs a decision
 * can always be seen; what is only good to know, and what was found to be in order, is one press away.
 */
export function Checked({ check: { state, items, details } }: { check: PlanCheck }) {
  const [all, setAll] = useState(false);
  const { narrow } = usePage();
  // where the screens or the summary need the room, the line says how many and a press says which
  const tight = useMedia("(max-height: 700px)") || narrow;
  if (state === "not_run")
    return (
      <p className="t-small border-t border-line px-5 py-2.5 text-ink-faint">
        We did not check this plan for gaps. Please read it before you approve.
      </p>
    );
  const good = state === "passed";
  const open = items.filter((i) => i.blocking);
  const rest = items.filter((i) => !i.blocking);
  const folded = tight && !all;
  const more = tight || details ? items : rest;
  return (
    <section aria-label="What the check of the plan found" className="border-t border-line py-1.5">
      <button
        type="button"
        aria-expanded={all}
        disabled={more.length === 0}
        onClick={() => setAll((a) => !a)}
        className="flex min-h-9 w-full items-center gap-2.5 px-5 text-left enabled:hover:bg-hover focus-visible:-outline-offset-2"
      >
        {good ? (
          <Check className="h-4 w-4 shrink-0 text-ok-ink" strokeWidth={2.8} aria-hidden="true" />
        ) : (
          <CircleAlert className="h-4 w-4 shrink-0 text-warn-ink" aria-hidden="true" />
        )}
        <span className="t-label min-w-0 flex-1">{result(good, open)}</span>
        {more.length > 0 && (
          <>
            {rest.length > 0 && !folded && (
              <span className="t-small shrink-0 text-ink-faint">
                {good ? count(rest.length, "check") : count(rest.length, "note")}
              </span>
            )}
            <ChevronDown
              aria-hidden="true"
              className={cn(
                "h-4 w-4 shrink-0 text-ink-faint transition-transform duration-200",
                all && "rotate-180",
              )}
            />
          </>
        )}
      </button>
      <div className="scrollbar-soft max-h-[32dvh] overflow-y-auto px-5">
        {open.length > 0 && !folded && (
          <ul className="space-y-2 pt-0.5 pb-1.5 pl-[26px]">
            {open.map((item) => (
              <Decision key={item.id} text={item.text} where={item.where} ours={item.ours} />
            ))}
          </ul>
        )}
        <Fold open={all}>
          <ul className="space-y-2 pt-1 pb-2">
            {rest.map((item) => (
              <li key={item.id} className="t-small flex gap-2.5 text-ink-soft">
                {good ? (
                  <Check className="mt-px h-4 w-4 shrink-0 text-ok-ink" aria-hidden="true" />
                ) : (
                  <Info className="mt-px h-4 w-4 shrink-0 text-ink-faint" aria-hidden="true" />
                )}
                <span>
                  {item.where && <span className="font-[600]">{item.where}: </span>}
                  {item.text}
                </span>
              </li>
            ))}
          </ul>
          <Details lines={details} />
        </Fold>
      </div>
    </section>
  );
}

const result = (good: boolean, open: PlanCheck["items"]) => {
  if (good) return "Checked for gaps, none found";
  return open.length === 0 ? "Checked for gaps" : openPoints(open);
};

/**
 * Something only the person can say. The whole of it is one button that opens the text box about it. A gap
 * in our own work is told, not asked: there is nothing the person could answer.
 */
function Decision({
  text,
  where,
  ours,
}: {
  text: string;
  where: string | undefined;
  ours: boolean | undefined;
}) {
  const { readOnly } = usePage();
  const ask = useDesk((s) => s.ask);
  const words = (
    <>
      {text}
      {where && <span className="sr-only"> It is about {where}.</span>}
    </>
  );
  if (readOnly || ours) return <li className="t-small text-ink">{words}</li>;
  return (
    <li>
      <button
        type="button"
        onClick={() => ask(text)}
        className="t-small group relative w-full text-left text-ink after:absolute after:-inset-x-2 after:-inset-y-1 after:content-['']"
      >
        {words}{" "}
        <span className="font-[600] whitespace-nowrap text-tone-ink underline decoration-tone-rim underline-offset-3 group-hover:decoration-current">
          Decide this
        </span>
      </button>
    </li>
  );
}
