import { ArrowRight } from "lucide-react";
import { Link } from "react-router";
import { buttonClass } from "~/components/ui/Button";
import { nameOf } from "~/session/standing";
import { Facts, NameField, POINTED, StepBars, TurnMark, toneOf } from "./bits";
import { Family } from "./Family";
import { actionOf, type Entry, meaningOf } from "./list";
import { ProjectMenu, useProjectActions } from "./ProjectMenu";

/**
 * The first thing on the page is the answer: which project needs the person, and for what. Its phones stand
 * in the meadow behind the paper's edge.
 */
export function NextUp({
  entry: { project, summary },
  now,
  onDelete,
}: {
  entry: Entry;
  now: number;
  onDelete: (id: string) => void;
}) {
  const { href, naming, onNamed, menu, keys } = useProjectActions(project, summary, onDelete);
  const name = nameOf(project);
  return (
    <article
      aria-label={name}
      {...toneOf(project, summary)}
      {...POINTED}
      className="paper sheet relative mt-10 grid md:mt-[72px] md:grid-cols-[minmax(0,1fr)_minmax(0,0.92fr)]"
    >
      <div className="relative h-[190px] rounded-t-[20px] bg-tone-wash md:order-last md:h-auto md:rounded-l-none md:rounded-r-[20px]">
        <div className="absolute inset-x-0 -top-10 bottom-0 overflow-hidden md:-top-[72px] md:rounded-br-[20px]">
          <Family
            project={project}
            summary={summary}
            fine
            className="h-full [--u:230px] md:[--u:330px] lg:[--u:372px]"
          />
        </div>
      </div>
      <div className="flex min-w-0 flex-col px-4 pt-4 pb-6 sm:px-8 md:py-8">
        <div className="flex min-h-9 items-center gap-2">
          <TurnMark summary={summary} />
          {naming ? (
            <NameField project={project} onDone={onNamed} className="t-lead h-9" />
          ) : (
            <p className="t-lead min-w-0 flex-1 truncate text-tone-ink">{name}</p>
          )}
          <ProjectMenu name={name} {...menu} className="-mr-2" />
        </div>
        <h1 className="t-page mt-1.5">{summary.line}</h1>
        <p className="t-body mt-2 max-w-[48ch] text-pretty text-ink-soft">{meaningOf(summary)}</p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Link to={href} {...keys} className={buttonClass("go", "lg")}>
            {actionOf(summary)} <ArrowRight className="h-[18px] w-[18px]" aria-hidden="true" />
          </Link>
        </div>
        <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-1 pt-6">
          <StepBars summary={summary} />
          <Facts project={project} summary={summary} now={now} />
        </div>
      </div>
    </article>
  );
}
