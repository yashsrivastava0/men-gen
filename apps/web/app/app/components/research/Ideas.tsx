import { useMemo, useState } from "react";
import { cn } from "~/lib/cn";
import { useStudio } from "~/session/session";
import type { Fact, ResearchIdea } from "~/session/types";
import { count } from "~/session/wording";
import { sitesOf } from "./board";
import { useEvidence } from "./evidence";
import { SiteMark } from "./Site";

const KIND: readonly [ResearchIdea["kind"], string][] = [
  ["feature", "Features"],
  ["screen", "Screens"],
  ["field", "What they keep"],
  ["state", "Stages they know"],
  ["check", "What they check"],
];
/** So many of one kind are there at first. */
const FIRST = 6;
const NONE: never[] = [];

/** What apps like this one have and the Brief does not name. To read: nobody asks for a yes or a no here. */
export function Ideas({ ideas, bare }: { ideas: readonly ResearchIdea[]; bare: boolean | undefined }) {
  const facts = useStudio((s) => s.research?.facts ?? NONE);
  const byId = useMemo(() => new Map(facts.map((f) => [f.id, f])), [facts]);
  return (
    <section aria-labelledby="ideas">
      <h2 id="ideas" className={cn("t-lead", bare && "sr-only")}>
        What apps like yours also have
      </h2>
      <p className="t-small mt-1 text-ink-soft">
        Your Brief does not name these. There is nothing to decide here; your plan says what it added.
      </p>
      {KIND.map(([kind, title]) => (
        <Kind key={kind} title={title} ideas={ideas.filter((i) => i.kind === kind)} facts={byId} />
      ))}
    </section>
  );
}

function Kind({
  title,
  ideas,
  facts,
}: {
  title: string;
  ideas: readonly ResearchIdea[];
  facts: ReadonlyMap<string, Fact>;
}) {
  const [all, setAll] = useState(false);
  if (ideas.length === 0) return null;
  // one more line is shorter than a button that hides it
  const shown = all || ideas.length <= FIRST + 1 ? ideas : ideas.slice(0, FIRST);
  return (
    <div className="mt-4">
      <h3 className="t-mark text-ink-faint">{title}</h3>
      <ul className="mt-1 divide-y divide-line">
        {shown.map((idea) => (
          <Idea key={idea.id} idea={idea} facts={idea.factIds.flatMap((id) => facts.get(id) ?? [])} />
        ))}
      </ul>
      {shown.length < ideas.length && (
        <button
          type="button"
          onClick={() => setAll(true)}
          className="t-small mt-1 min-h-8 rounded-full font-[620] text-tone-ink hover:underline max-md:min-h-11"
        >
          Show {ideas.length - shown.length} more
        </button>
      )}
    </div>
  );
}

function Idea({ idea, facts }: { idea: ResearchIdea; facts: readonly Fact[] }) {
  const { showFacts } = useEvidence.getState();
  return (
    <li className="py-2">
      <p className="t-body text-pretty break-words">{idea.text}</p>
      <button
        type="button"
        onClick={() => showFacts(idea.id)}
        className="t-small -ml-1.5 flex min-h-8 items-center gap-2 rounded-full px-1.5 pr-3 text-ink-soft hover:bg-tone-tint hover:text-tone-ink max-md:min-h-11"
      >
        <span className="flex gap-1">
          {sitesOf(facts).map((site) => (
            <SiteMark key={site} site={site} />
          ))}
        </span>
        {idea.seen ? `Seen in ${idea.seen}` : count(facts.length, "finding")}
        <span className="sr-only">: go to what we read</span>
      </button>
    </li>
  );
}
