import type { PlanData } from "~/session/types";

/** What the app remembers, in plain words: one card for each thing, and the states it can be in. */
export const RemembersView = ({ data }: { data: readonly PlanData[] }) => (
  <ul className="grid gap-3 px-3 pt-2 pb-8 @min-[560px]/sheet:px-6 @min-[760px]/sheet:grid-cols-2">
    {data.map((d) => (
      <li key={d.id} className="row-card flex flex-col px-5 pt-4 pb-5">
        <h2 className="t-lead">{d.name}</h2>
        <p className="t-body text-ink-soft">{d.plain}</p>
        {d.fields.length > 0 && (
          <p className="t-body mt-2">
            <span className="text-ink-faint">Keeps </span>
            {d.fields.map(lower).join(", ")}
          </p>
        )}
        {d.states.length > 0 && <States states={d.states} />}
      </li>
    ))}
  </ul>
);

/** "Booked at" goes on as "booked at" inside a sentence; "ID" and "GPS place" stay as they are. */
const lower = (text: string) =>
  /^\p{Lu}(?!\p{Lu})/u.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text;

/**
 * Side by side and not joined like stations: a plan names the states, not which one follows which, and a
 * cancelled class is not on its way to a completed one.
 */
const States = ({ states }: { states: readonly string[] }) => (
  <div className="mt-3 flex items-baseline gap-2.5">
    <span className="t-body shrink-0 text-ink-faint">Can be</span>
    <ul className="flex flex-wrap gap-1.5">
      {states.map((s) => (
        <li
          key={s}
          className="t-mark rounded-full bg-tone-tint px-2.5 py-1 text-tone-ink first-letter:uppercase"
        >
          {s}
        </li>
      ))}
    </ul>
  </div>
);
