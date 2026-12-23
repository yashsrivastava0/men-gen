import { useEffect, useMemo, useRef, useState } from "react";
import { usePage } from "~/components/studio/desk";
import { usePlanPlace } from "../address";
import { AreasLooked } from "../areas/AreasLooked";
import { useLooked } from "../areas/useLooked";
import { Filters, needsFilters } from "../find/Filters";
import { Finder, useFindKeys } from "../find/Finder";
import { ALL, litBy, type Place } from "../find/find";
import { JourneysPanel } from "../journeys/JourneysPanel";
import { stepsOf } from "../journeys/steps";
import { type MapHandle, PlanMap } from "../map/PlanMap";
import { trailOf } from "../map/Trail";
import { useSize } from "../map/useMapLayout";
import type { PlanIndex } from "../planIndex";
import type { PlanNow } from "../usePlan";
import { Head } from "./Head";
import { headline, viewsOf } from "./headline";
import { OtherView } from "./OtherView";
import { type Over, OverSheet, screenOf } from "./OverSheet";
import { usePhoneOnMap } from "./usePhoneOnMap";

/** The journeys beside the map. */
const PANEL = 340;
/** With more screens than this the search is a field in the head, not only an icon. */
const LARGE = 20;

/**
 * The plan on one sheet: the map of all screens, and the other views of the same plan in its place. A
 * screen or a step of a journey opens over it. What is open is in the address (address.ts).
 */
export function PlanSheet({ plan, index }: { plan: PlanNow; index: PlanIndex }) {
  const { doc, written } = plan;
  const { model, narrow } = usePage();
  const sheet = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLElement>(null);
  const map = useRef<MapHandle>(null);
  const size = useSize(sheet);
  const top = useSize(head)?.h;
  const navigation = usePlanPlace();
  const { place, open, turn } = navigation;
  const [finding, setFinding] = useState(false);
  const [filter, setFilter] = useState(ALL);
  useFindKeys(() => setFinding(true));

  const views = useMemo(() => viewsOf(index, doc), [index, doc]);
  const view = views.some((v) => v.id === place.view) ? place.view : "map";
  const onMap = view === "map" || view === "journeys";

  const journey =
    view === "journeys"
      ? (index.journeys.find((j) => j.id === place.journey) ?? index.journeys[0])
      : undefined;
  const steps = useMemo(() => (journey ? stepsOf(journey, index) : []), [journey, index]);
  const trail = useMemo(() => (journey ? trailOf(journey, place.step) : null), [journey, place.step]);
  const passed = useMemo(() => {
    const ids = new Set(journey?.steps.flatMap((s) => s.screenId ?? []));
    return ids.size > 0 ? ids : null;
  }, [journey]);
  const filtered = useMemo(() => litBy(index, filter), [index, filter]);
  const looked = useLooked(index);

  const screen = index.screen(place.screen);
  const over: Over | null = screen
    ? { screen }
    : journey && place.step && steps[place.step - 1]
      ? { journey, steps, at: place.step }
      : null;
  const covered = screenOf(over) !== undefined;
  // whoever comes in by a link sees what is open at once, without the way into it
  const shown = useRef(false);
  useEffect(() => {
    if (size) shown.current = true;
  }, [size]);

  usePhoneOnMap({ ready: onMap && !covered && !narrow, sheet, map, index, mapped: Boolean(size && top) });

  /** An area is visited once the map can be seen again. */
  const [visiting, setVisiting] = useState<string | null>(null);
  useEffect(() => {
    if (visiting === null || view !== "map" || covered) return;
    map.current?.visit(visiting);
    setVisiting(null);
  }, [visiting, view, covered]);
  const visit = (areaId: string) => {
    setVisiting(areaId);
    if (view !== "map" || covered) open({ view: "map", screen: null, step: null });
  };
  const go = ({ kind, id }: Place) => {
    if (kind === "area") visit(id);
    else if (kind === "journey") open({ view: "journeys", journey: id, screen: null, step: null });
    else open({ view: onMap || view === "list" ? view : "map", screen: id, step: null });
  };

  const controls = (
    <>
      {needsFilters(index) && <Filters index={index} filter={filter} onChange={setFilter} />}
      {looked && <AreasLooked index={index} looked={looked} onVisit={visit} />}
    </>
  );

  return (
    <div ref={sheet} className="paper sheet relative h-full overflow-clip">
      {size && top !== undefined && (
        <PlanMap
          ref={map}
          size={size}
          top={top}
          index={index}
          model={model}
          written={written}
          lit={journey ? passed : filtered}
          frame={passed}
          trail={trail}
          panel={journey ? PANEL : 0}
          onOpen={(id) => open({ screen: id })}
          hidden={!onMap}
          covered={covered}
        >
          {view === "map" && controls}
        </PlanMap>
      )}
      <Head
        ref={head}
        {...headline(view, index, plan)}
        view={view}
        views={views}
        onView={(to) => open({ view: to, screen: null, step: null })}
        large={index.screens.length > LARGE}
        onFind={() => setFinding(true)}
        away={covered}
      />
      {journey && top !== undefined && (
        <div
          inert={covered}
          className="absolute right-0 bottom-0 z-[7] bg-paper pt-3 shadow-[-1px_0_0_var(--paper-line)]"
          style={{ width: PANEL, top: top - 12 }}
        >
          <JourneysPanel
            index={index}
            open={journey.id}
            onOpen={(id) => turn({ journey: id, step: null })}
            onWalk={(id, step) => open({ journey: id, step })}
          />
        </div>
      )}
      {!onMap && top !== undefined && (
        <OtherView
          key={view}
          view={view}
          top={top}
          covered={covered}
          controls={controls}
          plan={plan}
          index={index}
          lit={filtered}
          looked={looked}
          navigation={navigation}
        />
      )}
      <OverSheet
        over={size ? over : null}
        index={index}
        model={model}
        written={written}
        ground={{ sheet, map: onMap ? map : null, there: !shown.current, width: size?.w ?? 0 }}
        navigation={navigation}
      />
      <Finder open={finding} onOpenChange={setFinding} index={index} model={model} onGo={go} />
    </div>
  );
}
