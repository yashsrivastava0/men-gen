import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { Button } from "~/components/ui/Button";
import { Fold } from "~/components/ui/bits";
import { cn } from "~/lib/cn";
import { nameOf } from "~/session/standing";
import type { SizeId } from "~/session/types";
import { POINTED, sizeText, TurnMark, toneOf } from "./bits";
import { Family } from "./Family";
import type { Entry } from "./list";
import { COVER } from "./ProjectRow";

/** A larger app takes more of the shelf. */
const ROOM: Record<SizeId, string> = {
  small: "lg:flex-[1]",
  medium: "lg:flex-[1.42]",
  large: "lg:flex-[1.72]",
};

/**
 * The examples of a first visit: one app of each size, side by side, each at another step. They say that they are
 * examples, and one press hides them. Once there are projects of the person's own, the shelf is folded.
 */
export function ExampleShelf({
  entries,
  folded,
  onPutAway,
}: {
  entries: Entry[];
  folded: boolean;
  onPutAway: () => void;
}) {
  const [open, setOpen] = useState(!folded);
  return (
    <section aria-labelledby="examples" className="paper sheet relative px-4 py-5 sm:px-8 sm:py-7">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 basis-72">
          <h2 id="examples" className="t-lead">
            {entries.length === 1 ? "An example" : "Examples"} to look through
          </h2>
          <p className="t-small mt-0.5 text-pretty text-ink-soft">
            Recorded projects, each at another step. Try anything in them; nothing here is yours yet.
          </p>
        </div>
        {/* the words of the quiet buttons stand on the sheet's edge, not their padding */}
        <div className="-mx-3.5 flex gap-1">
          {folded && (
            <Button size="sm" look="quiet" aria-expanded={open} onClick={() => setOpen(!open)}>
              {open ? "Fold" : "Show"}
              <ChevronDown
                className={cn("h-4 w-4 transition-transform duration-200", open && "rotate-180")}
                aria-hidden="true"
              />
            </Button>
          )}
          <Button size="sm" look="quiet" onClick={onPutAway}>
            Hide examples
          </Button>
        </div>
      </div>
      <Fold open={open}>
        <ul className="grid gap-3 pt-4 pb-1 sm:grid-cols-2 lg:flex">
          {entries.map((e) => (
            <li key={e.project.id} className={cn("flex min-w-0", ROOM[e.summary.size ?? "small"])}>
              <Example entry={e} />
            </li>
          ))}
        </ul>
      </Fold>
    </section>
  );
}

function Example({ entry: { project, summary } }: { entry: Entry }) {
  const name = nameOf(project);
  return (
    <article
      aria-label={name}
      {...toneOf(project, summary)}
      {...POINTED}
      className="row-card group relative flex w-full flex-col overflow-hidden hover:border-tone-rim"
    >
      <div className="bg-tone-wash">
        <Family
          project={project}
          summary={summary}
          fine
          className="h-44 transition-transform duration-300 ease-glide [--u:160px] group-hover:-translate-y-1"
        />
      </div>
      <div className="relative bg-row px-3.5 pt-3 pb-3.5">
        <h3 className="t-label truncate">
          <Link to={`/app/p/${project.id}/${summary.step}`} className={COVER}>
            {name}
          </Link>
        </h3>
        <p className="t-small text-ink-faint">{sizeText(summary)}</p>
        <p className="t-small mt-1.5 flex items-start gap-1.5 text-ink-soft">
          <TurnMark summary={summary} className="mt-px -ml-0.5" />
          {summary.line}
        </p>
      </div>
    </article>
  );
}
