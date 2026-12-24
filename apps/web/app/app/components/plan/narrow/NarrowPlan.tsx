import { Search } from "lucide-react";
import { useRef, useState } from "react";
import { usePage } from "~/components/studio/desk";
import { IconButton } from "~/components/ui/Button";
import { Segmented } from "~/components/ui/bits";
import { Scroll } from "~/components/ui/Scroll";
import { AreasLooked } from "../areas/AreasLooked";
import { Filters, needsFilters } from "../find/Filters";
import { Finder } from "../find/Finder";
import { ALL, type Place } from "../find/find";
import { JourneysPanel } from "../journeys/JourneysPanel";
import type { PlanIndex } from "../planIndex";
import { Controls } from "../sheet/Controls";
import { headline } from "../sheet/headline";
import { OtherView } from "../sheet/OtherView";
import { useShown } from "../sheet/useShown";
import { useViewInSight } from "../sheet/useViewInSight";
import { useVisiting } from "../sheet/useVisiting";
import type { PlanNow } from "../usePlan";
import { OverPage } from "./OverPage";
import { ScreenRows } from "./ScreenRows";

/** The plan on a phone: the views and the search in one line, the screens in rows, one thing at a time. */
export function NarrowPlan({ plan, index }: { plan: PlanNow; index: PlanIndex }) {
  const { model } = usePage();
  const shown = useShown(plan, index, true);
  const { navigation, view, views, journey, over, filter, setFilter, lit, looked } = shown;
  const { open, turn } = navigation;
  const [finding, setFinding] = useState(false);
  const rows = useRef<HTMLElement>(null);
  const head = useRef<HTMLElement>(null);
  useViewInSight(head, view);

  const visit = useVisiting(view === "map" && !over, open, (areaId) =>
    rows.current
      ?.querySelector(`[data-row="${CSS.escape(areaId)}"]`)
      ?.scrollIntoView({ block: "start", behavior: "smooth" }),
  );
  const go = ({ kind, id }: Place) => {
    if (kind === "area") {
      // the rows show only what the filter leaves; an area that was looked for is there
      const area = index.areas.find((a) => a.area.id === id);
      if (lit && !area?.screens.some((s) => lit.has(s.screen.id))) setFilter(ALL);
      visit(id);
    } else if (kind === "journey") open({ view: "journeys", journey: id, screen: null, step: null });
    else open({ screen: id, step: null });
  };
  const { title, line } = headline(view, index, plan);
  const controls = needsFilters(index) || looked;

  return (
    <div className="paper sheet flex h-full flex-col overflow-clip">
      <header ref={head} className="px-4 pt-3 pb-2.5">
        <h1 className="t-head tabular">{title}</h1>
        <p className="t-small tabular text-ink-soft">{line}</p>
        <div className="mt-2 flex items-center gap-1">
          <Segmented
            label="View"
            value={view}
            onChange={(to) => open({ view: to, screen: null, step: null })}
            items={views}
            className="min-w-0 flex-1"
          />
          <IconButton
            label="Find a screen, an area or a journey"
            size={44}
            tip={false}
            onClick={() => setFinding(true)}
            className="-mr-2"
          >
            <Search className="h-5 w-5" />
          </IconButton>
        </div>
      </header>
      <div className="relative min-h-0 flex-1">
        {view === "map" ? (
          <>
            <Scroll ref={rows} label="All screens" className={controls ? "h-full pb-14" : "h-full"}>
              <ScreenRows
                index={index}
                model={model}
                written={plan.written}
                lit={lit}
                looked={looked}
                onOpen={(screen) => open({ screen })}
              />
            </Scroll>
            {controls && (
              <Controls>
                {needsFilters(index) && <Filters index={index} filter={filter} onChange={setFilter} />}
                {looked && <AreasLooked short index={index} looked={looked} onVisit={visit} />}
              </Controls>
            )}
          </>
        ) : journey ? (
          <JourneysPanel
            index={index}
            open={journey.id}
            onOpen={(id) => turn({ journey: id, step: null })}
            onWalk={(id, step) => open({ journey: id, step })}
          />
        ) : (
          <OtherView
            key={view}
            top={0}
            covered={false}
            controls={null}
            plan={plan}
            index={index}
            {...shown}
          />
        )}
      </div>
      <OverPage
        over={over}
        index={index}
        model={model}
        written={plan.written}
        navigation={navigation}
        rows={rows}
      />
      <Finder open={finding} onOpenChange={setFinding} index={index} model={model} onGo={go} />
    </div>
  );
}
