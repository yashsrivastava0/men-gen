import { useEffect, useMemo, useRef, useState } from "react";
import { usePage } from "~/components/studio/desk";
import { AreasLooked } from "../areas/AreasLooked";
import { Filters, needsFilters } from "../find/Filters";
import { Finder, useFindKeys } from "../find/Finder";
import type { Place } from "../find/find";
import { JourneysPanel } from "../journeys/JourneysPanel";
import { type MapHandle, PlanMap } from "../map/PlanMap";
import { trailOf } from "../map/Trail";
import { useSize } from "../map/useMapLayout";
import type { PlanIndex } from "../planIndex";
import type { PlanNow } from "../usePlan";
import { Head } from "./Head";
import { headline } from "./headline";
import { OtherView } from "./OtherView";
import { OverSheet, screenOf } from "./OverSheet";
import { usePhoneOnMap } from "./usePhoneOnMap";
import { useShown } from "./useShown";
import { useViewInSight } from "./useViewInSight";

/** The journeys lie beside the map, on a narrow sheet under it: how wide, and how much of the height. */
const PANEL = 340;
const BESIDE_FROM = 720;
const UNDER = 0.52;
/** With more screens than this the search is a field in the head, not only an icon. */
const LARGE = 20;

/**
 * The plan on one sheet: the map of all screens, and the other views of the same plan in its place. A
 * screen or a step of a journey opens over it. What is open is in the address (address.ts).
 */
export function PlanSheet({ plan, index }: { plan: PlanNow; index: PlanIndex }) {
  const { written } = plan;
  const { model } = usePage();
  const sheet = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLElement>(null);
  const map = useRef<MapHandle>(null);
  const size = useSize(sheet);
  const top = useSize(head)?.h;
  const [finding, setFinding] = useState(false);
  useFindKeys(() => setFinding(true));

  const shown = useShown(plan, index, false);
  const { navigation, view, views, journey, over, filter, setFilter, lit, looked } = shown;
  const { place, open, turn } = navigation;
  useViewInSight(head, view);
  const onMap = view === "map" || view === "journeys";
  const covered = screenOf(over) !== undefined;
  const trail = useMemo(() => (journey ? trailOf(journey, place.step) : null), [journey, place.step]);
  const passed = useMemo(() => {
    const ids = new Set(journey?.steps.flatMap((s) => s.screenId ?? []));
    return ids.size > 0 ? ids : null;
  }, [journey]);

  const journeys = useMemo(() => {
    if (!journey || !size) return undefined;
    return size.w < BESIDE_FROM
      ? { right: 0, bottom: Math.round(size.h * UNDER) }
      : { right: PANEL, bottom: 0 };
  }, [journey, size]);

  // whoever comes in by a link sees what is open at once, without the way into it
  const seen = useRef(false);
  useEffect(() => {
    if (size) seen.current = true;
  }, [size]);

  usePhoneOnMap({ ready: onMap && !covered, sheet, map, index, mapped: Boolean(size && top) });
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
      {looked && (
        <AreasLooked index={index} looked={looked} short={(size?.w ?? 0) < BESIDE_FROM} onVisit={visit} />
      )}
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
          lit={journey ? passed : lit}
          frame={passed}
          trail={trail}
          panel={journeys}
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
      {journey && journeys && top !== undefined && (
        <div
          inert={covered}
          className="absolute right-0 bottom-0 z-[7] bg-paper pt-3 shadow-[0_0_0_1px_var(--paper-line)]"
          style={journeys.right ? { width: PANEL, top: top - 12 } : { left: 0, height: journeys.bottom }}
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
          top={top}
          covered={covered}
          controls={controls}
          plan={plan}
          index={index}
          {...shown}
        />
      )}
      <OverSheet
        over={size ? over : null}
        index={index}
        model={model}
        written={written}
        ground={{ sheet, map: onMap ? map : null, there: !seen.current, width: size?.w ?? 0 }}
        navigation={navigation}
      />
      <Finder open={finding} onOpenChange={setFinding} index={index} model={model} onGo={go} />
    </div>
  );
}
