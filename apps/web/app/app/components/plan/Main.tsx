import { AnimatePresence } from "motion/react";
import { useEffect, useMemo, useRef } from "react";
import { usePage } from "~/components/studio/desk";
import { Segmented } from "~/components/ui/bits";
import { useStudio } from "~/session/session";
import { count } from "~/session/wording";
import { type PlanView, usePlanPlace } from "./address";
import { type MapHandle, PlanMap } from "./map/PlanMap";
import { useSize } from "./map/useMapLayout";
import { readPlan } from "./planIndex";
import { Opened } from "./screen/Opened";
import { ScreenPanel } from "./screen/ScreenPanel";

const NONE: string[] = [];

const VIEWS: { id: PlanView; label: string }[] = [
  { id: "map", label: "Map" },
  { id: "list", label: "List" },
  { id: "journeys", label: "Journeys" },
  { id: "data", label: "Data" },
  { id: "access", label: "Who can do what" },
  { id: "files", label: "Files" },
];

export function Main() {
  const { model } = usePage();
  const outline = useStudio((s) => s.plan?.outline ?? null);
  const writtenIds = useStudio((s) => s.plan?.written ?? NONE);
  const waiting = useStudio((s) => s.plan?.releases?.chosen ?? NONE);
  const index = useMemo(() => outline && readPlan(outline, waiting), [outline, waiting]);
  const written = useMemo(() => new Set(writtenIds), [writtenIds]);
  const sheet = useRef<HTMLDivElement>(null);
  const size = useSize(sheet);
  const map = useRef<MapHandle>(null);
  const { place, open, turn, close } = usePlanPlace();
  const shown = useRef(false);
  useEffect(() => {
    if (index && size) shown.current = true;
  });
  const entry = index?.screen(place.screen);
  const at = entry && index ? index.screens.indexOf(entry) : -1;
  const next = index?.screens[at + 1];
  const previous = index?.screens[at - 1];
  return (
    <div className="h-full p-3 md:p-4">
      <div ref={sheet} className="paper sheet relative h-full overflow-clip">
        {index && size && (
          <PlanMap
            ref={map}
            size={size}
            index={index}
            model={model}
            written={written}
            onOpen={(screen) => open({ screen })}
            covered={Boolean(entry)}
          />
        )}
        <header
          inert={Boolean(entry)}
          className="pointer-events-none absolute inset-x-0 top-0 flex items-center gap-4 bg-gradient-to-b from-paper from-70% to-transparent px-6 pt-4 pb-5 transition-opacity duration-300 *:pointer-events-auto inert:opacity-0"
        >
          <h1 className="t-page">{index ? count(index.screens.length, "screen") : "Your plan"}</h1>
          <Segmented
            label="View"
            value={place.view}
            onChange={(view) => open({ view })}
            items={VIEWS}
            className="ml-auto"
          />
        </header>
        <AnimatePresence>
          {index && size && entry && (
            <Opened
              key="screen"
              entry={entry}
              model={model}
              ground={{ sheet, map, there: !shown.current }}
              label={`The screen ${entry.screen.name}`}
              turn={{
                back: "the map",
                close: () => close({ screen: null }),
                ...(next && {
                  next: {
                    label: `Next: ${next.screen.name}`,
                    go: () => turn({ screen: next.screen.id }),
                  },
                }),
                ...(previous && {
                  previous: {
                    label: `Before: ${previous.screen.name}`,
                    go: () => turn({ screen: previous.screen.id }),
                  },
                }),
              }}
            >
              <ScreenPanel
                entry={entry}
                index={index}
                written={written.has(entry.screen.id)}
                place={`${at + 1} of ${index.screens.length}`}
                onClose={() => close({ screen: null })}
                onJourney={(journey, step) => open({ view: "journeys", screen: null, journey, step })}
              />
            </Opened>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
