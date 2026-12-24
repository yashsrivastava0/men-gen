import { Globe, Route } from "lucide-react";
import type { ReactNode } from "react";
import { Tag } from "~/components/ui/bits";
import type { PlanScreen, ScreenPart } from "~/session/types";
import type { PlanIndex, ScreenEntry } from "../planIndex";

const WEIGHT: { id: ScreenPart["importance"]; label: string }[] = [
  { id: "must", label: "Must be there" },
  { id: "should", label: "Should be there" },
  { id: "could", label: "Nice to have" },
];

/** Everything the plan says about one screen, in the order a person asks: who, what, what if. */
export function ScreenWords({
  entry: { screen, later },
  index,
  written,
  onJourney,
}: {
  entry: ScreenEntry;
  index: PlanIndex;
  written: boolean;
  onJourney: (journeyId: string, step: number) => void;
}) {
  const journeys = index.journeysWith(screen.id);
  return (
    <>
      <ul aria-label="Who sees it" className="mt-3 flex flex-wrap gap-1.5">
        {later && (
          <li>
            <Tag tone="line">Waits for a later version</Tag>
          </li>
        )}
        {index.who(screen.roleIds).map((name) => (
          <li key={name}>
            <Tag>{name}</Tag>
          </li>
        ))}
      </ul>
      {written ? <Written screen={screen} /> : <NotYet />}
      {journeys.length > 0 && (
        <Part title="Where people come by">
          <ul className="-mx-2">
            {journeys.map(({ journey, step }) => (
              <li key={journey.id}>
                <button
                  type="button"
                  onClick={() => onJourney(journey.id, step)}
                  className="t-body flex min-h-9 w-full items-center gap-2.5 rounded-[10px] px-2 py-1 text-left hover:bg-hover"
                >
                  <Route className="h-4 w-4 shrink-0 text-tone-ink" aria-hidden="true" />
                  <span className="min-w-0 flex-1">{journey.name}</span>
                  <span className="t-small tabular shrink-0 text-ink-faint">
                    step {step} of {journey.steps.length}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Part>
      )}
    </>
  );
}
function Written({ screen }: { screen: PlanScreen }) {
  const { parts = [], actions = [], states = [], fromResearch = [] } = screen;
  if (parts.length + actions.length + states.length + fromResearch.length === 0)
    return (
      <p className="t-body mt-5 rounded-[14px] bg-sunk px-4 py-3 text-ink-soft">
        This is all the plan says about this screen. If you expect more here, write it to us.
      </p>
    );
  return (
    <>
      {fromResearch.length > 0 && (
        <div className="mt-5 rounded-[14px] bg-tone-tint px-4 py-3">
          <h3 className="t-mark flex items-center gap-1.5 text-tone-ink">
            <Globe className="h-4 w-4" aria-hidden="true" /> Added after the research
          </h3>
          {fromResearch.map((line) => (
            <p key={line} className="t-body mt-1">
              {line}
            </p>
          ))}
        </div>
      )}
      {parts.length > 0 && (
        <Part title="What is on it">
          {WEIGHT.map(({ id, label }) => {
            const mine = parts.filter((p) => p.importance === id);
            if (mine.length === 0) return null;
            return (
              <div key={id} className="mt-3 first:mt-0">
                {/* one weight for everything needs no heading */}
                {mine.length < parts.length && <h4 className="t-small text-ink-faint">{label}</h4>}
                <ul className="mt-1.5 space-y-2.5">
                  {mine.map((p) => (
                    <li key={p.name} className="t-body">
                      <span className="font-[620]">{p.name}</span>
                      <span className="block text-ink-soft">{p.text}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </Part>
      )}
      {actions.length > 0 && (
        <Part title="What a person can do">
          <ul className="space-y-1.5">
            {actions.map((a) => (
              <li key={a} className="t-body flex gap-2.5">
                <span aria-hidden="true" className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-tone" />
                {a}
              </li>
            ))}
          </ul>
        </Part>
      )}
      {states.length > 0 && (
        <Part title="What it says when">
          <dl className="space-y-2.5">
            {states.map((s) => (
              <div key={s.name} className="t-body">
                <dt className="font-[620]">{s.name}</dt>
                <dd className="text-ink-soft">{s.text}</dd>
              </div>
            ))}
          </dl>
        </Part>
      )}
    </>
  );
}

const NotYet = () => (
  <p className="t-body mt-5 rounded-[14px] bg-sunk px-4 py-3 text-ink-soft">
    <span className="font-[620] text-ink">Not written yet.</span> What it holds and what it says when
    something goes wrong appear here as soon as they are.
  </p>
);

const Part = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="mt-6">
    <h3 className="t-lead mb-2">{title}</h3>
    {children}
  </section>
);
