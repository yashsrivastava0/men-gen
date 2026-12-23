import { type RefObject, useLayoutEffect, useMemo, useRef } from "react";
import { SOURCE_ICON } from "~/components/ui/bits";
import { useStill } from "~/lib/media";
import { useStudio } from "~/session/session";
import { SOURCE_LABEL } from "~/session/wording";
import { type DraftLine, draftLines } from "./brief";
import { Words } from "./Line";
import { arrive, type Places, rememberPlaces } from "./travel";

/**
 * While the Brief is being written the page already holds what they told us, answer by answer, laid out
 * like the document. When the Brief is there, these lines are the first to find their places in it.
 */
export function Draft({ places }: { places: RefObject<Places> }) {
  const title = useStudio((s) => s.title);
  const told = useStudio((s) => ({
    understood: s.understood,
    answers: s.answers,
    batches: s.batches,
    soFar: s.soFar,
  }));
  const lines = useMemo(() => draftLines(told), [told]);
  const page = useRef<HTMLElement>(null);
  const still = useStill();

  useLayoutEffect(() => {
    const root = page.current;
    if (!root) return;
    if (!still)
      for (const [i, el] of root.querySelectorAll<HTMLElement>("[data-line]").entries()) arrive(el, i, 0.1);
    // the page is still as it was when this runs: the last moment to see where each line lay
    return () => rememberPlaces(root, places.current);
  }, [places, still]);

  return (
    <div className="brief-doc">
      <div className="brief-frame">
        {/* the place of the sections, so the words lie where they will lie in the document */}
        <div className="brief-sections" />
        <article ref={page} className="brief-page">
          <h1 className="t-page text-pretty">{title}</h1>
          <p className="t-lead mt-2.5 max-w-[60ch] font-[500] text-pretty text-ink-soft">
            {lines.some((l) => l.source === "assumed")
              ? "This is what you told us, and what we chose where you left it to us."
              : "This is what you told us."}{" "}
            Your Brief is being written from it.
          </p>
          <dl className="mt-5 border-t border-line pt-4">
            {lines.map((l) => (
              <SaidLine key={l.key} line={l} />
            ))}
          </dl>
        </article>
      </div>
    </div>
  );
}

function SaidLine({ line: l }: { line: DraftLine }) {
  const Icon = SOURCE_ICON[l.source];
  return (
    <div data-line={l.key} className="brief-line">
      <dt className="brief-label t-body text-ink-soft">{l.label}</dt>
      <dd className="brief-margin">
        <span className="grid h-7 w-7 place-items-center text-ink-faint">
          <Icon className="h-4 w-4" aria-hidden="true" />
          <span className="sr-only">{SOURCE_LABEL[l.source]}</span>
        </span>
      </dd>
      <dd className="brief-value min-w-0">
        <Words lines={l.lines} />
      </dd>
    </div>
  );
}
