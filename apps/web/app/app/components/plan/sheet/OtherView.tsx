import { motion } from "motion/react";
import type { ReactNode } from "react";
import { usePage } from "~/components/studio/desk";
import { Scroll } from "~/components/ui/Scroll";
import { cn } from "~/lib/cn";
import { EASE, TIME } from "~/lib/motion";
import type { PlanNavigation, PlanView } from "../address";
import type { Looked } from "../areas/useLooked";
import type { PlanIndex } from "../planIndex";
import type { PlanNow } from "../usePlan";
import { AccessView } from "../views/AccessView";
import { FilesView } from "../views/FilesView";
import { ListView } from "../views/ListView";
import { RemembersView } from "../views/RemembersView";
import { Controls } from "./Controls";

/** A view of the plan in the place of the map, under the head of the sheet. */
export function OtherView({
  view,
  top,
  covered,
  controls,
  plan: { doc, written },
  index,
  lit,
  looked,
  navigation: { place, open, turn },
}: {
  view: PlanView;
  /** Where the head of the sheet ends. */
  top: number;
  /** A screen is open over it. */
  covered: boolean;
  /** What lies over the map at the bottom left; the list has the same. Null: a small plan needs none. */
  controls: ReactNode;
  plan: PlanNow;
  index: PlanIndex;
  lit: ReadonlySet<string> | null;
  looked: Looked | null;
  navigation: PlanNavigation;
}) {
  const { model } = usePage();
  return (
    <motion.div
      inert={covered}
      className="absolute inset-x-0 bottom-0 @container/sheet"
      style={{ top }}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: TIME.base, ease: EASE.glide }}
    >
      {view === "list" && (
        <>
          <Scroll label="All screens" className={cn("h-full scroll-pt-10", controls && "scroll-pb-20 pb-20")}>
            <ListView
              index={index}
              model={model}
              written={written}
              lit={lit}
              looked={looked}
              onOpen={(screen) => open({ screen })}
            />
          </Scroll>
          {controls && <Controls>{controls}</Controls>}
        </>
      )}
      {view === "data" && (
        <Scroll label="What the app remembers" className="h-full">
          <RemembersView data={doc?.data ?? []} />
        </Scroll>
      )}
      {view === "access" && (
        <Scroll
          label="Who can do what"
          // on a narrow sheet it goes on to the side
          className="h-full overflow-x-auto @max-[960px]/sheet:[mask-image:linear-gradient(to_right,#000_calc(100%-24px),transparent)]"
        >
          <AccessView index={index} access={doc?.access ?? []} />
        </Scroll>
      )}
      {view === "files" && (
        <FilesView
          files={doc?.files ?? []}
          file={place.file}
          onFile={(file) => (place.file ? turn({ file }) : open({ file }))}
        />
      )}
    </motion.div>
  );
}
