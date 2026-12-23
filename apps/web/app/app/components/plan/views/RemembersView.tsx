import type { PlanData } from "~/session/types";

/** What the app remembers, in plain words: one card for each thing, with the states it goes through. */
export const RemembersView = ({ data }: { data: readonly PlanData[] }) => (
  <ul className="grid gap-3 px-3 pt-2 pb-8 @min-[560px]/sheet:px-6 @min-[760px]/sheet:grid-cols-2">
    {data.map((d) => (
      <li key={d.id} className="row-card flex flex-col px-5 pt-4 pb-5">
        <h2 className="t-lead">{d.name}</h2>
        <p className="t-body text-ink-soft">{d.plain}</p>
        {d.states.length > 0 && <Chain states={d.states} of={d.name} />}
        {d.fields.length > 0 && (
          <p className="t-small mt-auto pt-4 text-ink-soft">
            <span className="text-ink-faint">Keeps </span>
            {d.fields.map((f, i) => (i === 0 ? f : lower(f))).join(", ")}
          </p>
        )}
      </li>
    ))}
  </ul>
);

/** "Booked at" goes on as "booked at" inside a sentence; "ID" and "GPS place" stay as they are. */
const lower = (text: string) =>
  /^\p{Lu}(?!\p{Lu})/u.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text;

/** The states of one thing, joined like the stations of a line. */
const Chain = ({ states, of }: { states: readonly string[]; of: string }) => (
  <ol aria-label={`What can happen to it: ${of}`} className="mt-3.5 flex flex-wrap gap-y-2">
    {states.map((s) => (
      <li key={s} className="group flex items-center">
        <span aria-hidden="true" className="h-0.5 w-3 bg-tone-rim group-first:hidden" />
        <span className="t-mark rounded-full border-[1.5px] border-tone-rim bg-tone-tint px-2.5 py-0.5 text-tone-ink first-letter:uppercase">
          {s}
        </span>
      </li>
    ))}
  </ol>
);
