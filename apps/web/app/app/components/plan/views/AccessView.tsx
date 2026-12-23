import { Fragment } from "react";
import type { Access, PlanDoc } from "~/session/types";
import type { PlanIndex } from "../planIndex";

const LEVEL: Record<Access, { word: string; says: string }> = {
  full: { word: "All", says: "sees and does everything there" },
  some: { word: "Some", says: "sees or does only a part of it" },
  none: { word: "None", says: "does not see it" },
};

/**
 * Which kind of user gets into which area. Shape and word say it, not only the colour; the names of the
 * areas and of the kinds of user stay in sight while the table is scrolled.
 */
export function AccessView({ index, access }: { index: PlanIndex; access: PlanDoc["access"] }) {
  const levels = new Map(access.map((a) => [a.areaId, a.levels]));
  const areas = index.areas.filter((a) => levels.has(a.area.id));
  return (
    <>
      <table className="min-w-full border-separate border-spacing-0 text-left">
        <thead>
          <tr>
            <th
              scope="col"
              className="sticky top-0 left-0 z-20 min-w-34 border-b border-line bg-paper py-3 pr-3 pl-4 @min-[560px]/sheet:min-w-32 @min-[560px]/sheet:pl-6"
            >
              <span className="sr-only">Area</span>
            </th>
            {index.roles.map((r) => (
              <th
                key={r.id}
                scope="col"
                className="t-mark sticky top-0 z-10 min-w-[68px] border-b border-line bg-paper px-[5px] py-3 align-bottom text-balance last:pr-5"
              >
                {r.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {index.apps.map(({ app }) => {
            const mine = areas.filter((a) => a.app.id === app.id);
            if (mine.length === 0) return null;
            return (
              <Fragment key={app.id}>
                {index.apps.length > 1 && (
                  <tr>
                    <th scope="rowgroup" colSpan={index.roles.length + 1} className="pt-6 pb-1">
                      <span className="t-lead sticky left-0 pl-4 @min-[560px]/sheet:pl-6">{app.name}</span>
                    </th>
                  </tr>
                )}
                {mine.map(({ area }) => (
                  <tr key={area.id} className="group">
                    <th
                      scope="row"
                      className="t-label sticky left-0 z-10 border-b border-line bg-paper py-2.5 pr-3 pl-4 @min-[560px]/sheet:pl-6 group-hover:bg-[color-mix(in_oklab,var(--paper-ink)_4%,var(--paper))]"
                    >
                      {area.name}
                    </th>
                    {index.roles.map((r, i) => (
                      <td
                        key={r.id}
                        className="border-b border-line px-[5px] py-2.5 group-hover:bg-[color-mix(in_oklab,var(--paper-ink)_4%,var(--paper))] last:pr-6"
                      >
                        <Level level={levels.get(area.id)?.[i] ?? "none"} />
                      </td>
                    ))}
                  </tr>
                ))}
              </Fragment>
            );
          })}
        </tbody>
      </table>
      <dl className="t-small sticky left-0 flex flex-wrap gap-x-6 gap-y-1.5 px-4 pt-4 @min-[560px]/sheet:px-6 pb-7 text-ink-soft">
        {(Object.keys(LEVEL) as Access[]).map((level) => (
          <div key={level} className="flex items-center gap-1.5">
            <dt>
              <Level level={level} />
            </dt>
            <dd>{LEVEL[level].says}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

/** A full disc, a half one, or only a line. */
const Level = ({ level }: { level: Access }) => (
  <span
    className={`t-mark inline-flex items-center gap-1.5 whitespace-nowrap ${level === "none" ? "font-[480] text-ink-faint" : "text-ink"}`}
  >
    <svg viewBox="0 0 16 16" className="h-4 w-4 text-tone" aria-hidden="true">
      {level === "none" ? (
        <path d="M4.5 8h7" stroke="var(--ink-faint)" strokeWidth="1.6" strokeLinecap="round" />
      ) : (
        <>
          <circle cx="8" cy="8" r="6.6" fill="none" stroke="currentColor" strokeWidth="1.8" />
          {level === "full" ? (
            <circle cx="8" cy="8" r="7" fill="currentColor" />
          ) : (
            <path d="M8 1.4a6.6 6.6 0 0 0 0 13.2Z" fill="currentColor" />
          )}
        </>
      )}
    </svg>
    {/* most of a large table is "None": the line says it, the word is there for a screen reader */}
    <span className={level === "none" ? "sr-only" : undefined}>{LEVEL[level].word}</span>
  </span>
);
