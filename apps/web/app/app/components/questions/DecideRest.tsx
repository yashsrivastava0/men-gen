import { useEffect, useRef } from "react";
import type { leftToUs } from "~/session/answers";
import { count } from "~/session/wording";

type Left = ReturnType<typeof leftToUs>;

/** Asked in place before we answer everything that is left: how much that is, and what comes next. */
export function DecideRest({ left }: { left: Left }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  return (
    <div className="pt-3">
      <h2 ref={heading} tabIndex={-1} className="t-question outline-none">
        Shall we decide the rest?
      </h2>
      <p className="t-body mt-1.5 text-ink-soft">{howMany(left)} We take what usually works.</p>
      <p className="t-body mt-2 text-ink-soft">
        Your Brief comes next. It marks everything we chose, and you can change it there.
      </p>
    </div>
  );
}

/** How many questions we would answer, as exactly as we know it. */
function howMany({ here, later }: Left): string {
  if (later === 0)
    return here === 1
      ? "We answer the last question for you."
      : `We answer the last ${here} questions for you.`;
  if (later === null)
    return `We answer ${here > 0 ? `${count(here, "question")} here and ` : ""}the ones still to come.`;
  return `We answer the questions that are left, about ${here + later}.`;
}
