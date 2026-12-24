import { memo, Suspense } from "react";
import { loadRecording } from "~/demo/recordings";
import { later } from "./later";
/* The parts are in the page's HTML before their scripts are, so their styles come with the page. */
import "~/components/brief/brief.css";
import "~/components/plan/map/map.css";
import "./journey/journey.css";
import "./map-picture.css";
import "./sections.css";

const Journey = later("how", async () => {
  // it reads the recording while it draws; the page's HTML is made of it as well
  const [{ Journey }] = await Promise.all([import("./journey/Journey"), loadRecording("table-ordering")]);
  return Journey;
});
const Examples = later("examples", async () => (await import("./Examples")).Examples);
const Companies = later("companies", async () => {
  const [{ Companies }] = await Promise.all([import("./Companies"), loadRecording("freight-fleet")]);
  return Companies;
});
const End = later("end", async () => (await import("./End")).End);

/**
 * Everything under the first screen, in the order a visitor asks: what happens, is it real, can a company
 * trust it, and how do I start. It draws once; typing above must not reach it (later.tsx).
 */
export const Below = memo(function Below({ onStart }: { onStart: () => void }) {
  return (
    <>
      <Suspense fallback={<Room id="how" />}>
        <Journey />
      </Suspense>
      <Suspense fallback={<Room id="examples" />}>
        <Examples />
      </Suspense>
      <Suspense fallback={<Room id="companies" />}>
        <Companies />
      </Suspense>
      <Suspense fallback={<Room id="end" />}>
        <End onStart={onStart} />
      </Suspense>
    </>
  );
});

/** Keeps the place of a part for the moment before it is drawn, for someone who comes from another page. */
const Room = ({ id }: { id: string }) => <div id={id} className="min-h-svh" />;
