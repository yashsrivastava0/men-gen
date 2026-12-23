import { memo, Suspense } from "react";
import { later } from "./later";

const HowItWorks = later("how", async () => (await import("./HowItWorks")).HowItWorks);
const Examples = later("examples", async () => (await import("./Examples")).Examples);
const Companies = later("companies", async () => (await import("./Companies")).Companies);
const End = later("end", async () => (await import("./FinalCta")).FinalCta);

/**
 * Everything under the first screen, in the order a visitor asks: what happens, is it real, can a company
 * trust it, and how do I start. It draws once; typing above must not reach it (later.tsx).
 */
export const Below = memo(function Below({
  onTry,
  onStart,
}: {
  onTry: (idea: string) => void;
  onStart: () => void;
}) {
  return (
    <>
      <Suspense fallback={<Room id="how" />}>
        <HowItWorks />
      </Suspense>
      <Suspense fallback={<Room id="examples" />}>
        <Examples onTry={onTry} />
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
