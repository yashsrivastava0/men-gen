import { Link } from "react-router";
import { cn } from "~/lib/cn";
import { nameOf } from "~/session/standing";
import { Facts, NameField, POINTED, TurnMark, toneOf, WaitingLine } from "./bits";
import { Family } from "./Family";
import type { Entry } from "./list";
import { ProjectMenu, useProjectActions } from "./ProjectMenu";

/** A link that covers the whole card around it, with its focus ring on the card. */
export const COVER =
  "outline-none after:absolute after:inset-0 after:rounded-[14px] after:content-[''] focus-visible:after:outline-3 focus-visible:after:outline-offset-2 focus-visible:after:outline-[var(--focus)] focus-visible:after:outline-solid";

/**
 * A project in the list: its picture, its name, what it needs. The whole row opens it. `small` for long lists.
 */
export function ProjectRow({
  entry: { project, summary },
  now,
  small,
  onDelete,
}: {
  entry: Entry;
  now: number;
  small?: boolean;
  onDelete: (id: string) => void;
}) {
  const { href, naming, onNamed, menu, keys } = useProjectActions(project, summary, onDelete);
  const name = nameOf(project);
  return (
    <article
      aria-label={name}
      {...toneOf(project, summary)}
      {...POINTED}
      className="row-card group relative flex w-full items-center gap-3 p-2 pr-2.5 hover:border-tone-rim sm:gap-4"
    >
      <div
        className={cn(
          "shrink-0 overflow-hidden rounded-[9px] bg-tone-wash",
          small ? "w-[72px] min-[360px]:w-[92px]" : "w-[72px] min-[360px]:w-[104px] sm:w-[164px]",
        )}
      >
        <Family
          project={project}
          summary={summary}
          className={cn(
            "transition-transform duration-300 ease-glide group-hover:-translate-y-0.5",
            small ? "h-16 [--u:56px]" : "h-[108px] [--u:96px]",
          )}
        />
      </div>
      <div className="min-w-0 flex-1 py-1">
        {naming ? (
          <NameField project={project} onDone={onNamed} className="t-label -ml-2 h-8" />
        ) : (
          <h3 className={cn("t-label pr-9", small ? "truncate" : "line-clamp-2")}>
            <Link to={href} {...keys} className={COVER}>
              {name}
            </Link>
          </h3>
        )}
        <p className="t-body flex items-start gap-1.5 text-ink-soft">
          <TurnMark summary={summary} className="mt-[3px] -ml-0.5" />
          <span className={cn("text-pretty", small && "sm:truncate")}>
            <WaitingLine line={summary.line} />
          </span>
        </p>
        <Facts project={project} summary={summary} now={now} brief className="mt-0.5" />
      </div>
      {/* beside the name only: the lines below it have the whole width */}
      <ProjectMenu name={name} {...menu} className="absolute top-2 right-2 z-10" />
    </article>
  );
}
