import { usePage } from "~/components/studio/desk";
import { PhoneSlot } from "~/components/studio/phone";
import { openBatch } from "~/session/reducer";
import { useStudio } from "~/session/session";
import { BatchCard } from "./BatchCard";
import { SizeCard } from "./SizeCard";
import { SoFar } from "./SoFar";

/** Step 1: what we ask is on the left, the app it makes is on the right. */
export function Dock() {
  const { readOnly } = usePage();
  const started = useStudio((s) => s.idea !== "");
  const size = useStudio((s) => s.size);
  const batch = useStudio(openBatch);
  if (readOnly || !started) return null;
  if (!size) return <SizeCard />;
  return batch ? <BatchCard key={batch.id} batch={batch} /> : null;
}

export function Main() {
  const { narrow } = usePage();
  if (narrow)
    return (
      <div className="flex h-full justify-center overflow-clip pt-4">
        <PhoneSlot className="h-[444px] shrink-0" />
      </div>
    );
  return (
    <div className="flex h-full items-center justify-center gap-[clamp(20px,3.4vw,56px)] px-6 py-5">
      <PhoneSlot className="h-[min(660px,100%)] shrink-0" />
      <SoFar className="hidden w-[300px] shrink min-[1024px]:block" />
    </div>
  );
}
