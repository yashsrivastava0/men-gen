import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { usePage } from "~/components/studio/desk";
import { PhoneSlot, type PhoneView } from "~/components/studio/phone";
import { cn } from "~/lib/cn";
import { combine } from "~/lib/lookDraw";
import { useWide } from "~/lib/media";
import { withLook } from "~/session/model";
import { openBatch } from "~/session/reducer";
import { useSession, useStudio } from "~/session/session";
import { AllAtOnce } from "./AllAtOnce";
import { useDrafts } from "./answering";
import { BatchCard } from "./BatchCard";
import { Fan } from "./Fan";
import { LookScreen } from "./LookScreen";
import { soFarLook } from "./lookSoFar";
import { SizeCard } from "./SizeCard";
import { SoFar } from "./SoFar";
import { draftSketch } from "./so-far";
import { asking, useAsking } from "./store";

/** Step 1: what we ask is on the left, the app it makes is on the right. */
export function Dock() {
  const { readOnly } = usePage();
  const started = useStudio((s) => s.idea !== "");
  const sized = useStudio((s) => s.size !== null || s.noSize);
  const batch = useStudio(openBatch);
  // what is there when the page opens is simply there; what comes later glides in
  const opened = useRef(false);
  useEffect(() => {
    opened.current = true;
    return asking.clear;
  }, []);
  if (readOnly || !started) return null;
  if (!sized) return <SizeCard arrives={opened.current} />;
  return batch ? <BatchCard key={batch.id} batch={batch} arrives={opened.current} /> : null;
}

export function Main() {
  const { narrow, readOnly } = usePage();
  const wide = useWide();
  const batch = useStudio(openBatch);
  const choosing = useStudio((s) => s.idea !== "" && !s.size && !s.noSize) && !readOnly;
  const all = useAsking((s) => s.all) && batch !== null;
  // drawing the whole app again takes a moment: the pick on the left is there before it
  const view = useDeferredValue(usePreview());
  const fan = useStays(choosing, 700);
  // while the look is asked, the person's own screen stands where the phone does
  const drawn = useDrawnScreen();
  const picture = (className: string) =>
    drawn ? (
      <LookScreen
        sketch={drawn.sketch}
        drawn={drawn.look}
        label="Your main screen, as it would look"
        className={cn("w-auto shadow-xl", className)}
      />
    ) : null;

  if (narrow)
    return (
      <div className="flex h-full justify-center overflow-clip pt-4">
        {picture("h-[380px] shrink-0 self-start") ?? <PhoneSlot {...view} className="h-[444px] shrink-0" />}
        {all && <AllAtOnce key={batch.id} batch={batch} />}
      </div>
    );
  if (all)
    return (
      <div className="flex h-full justify-center gap-8 p-4">
        <AllAtOnce key={batch.id} batch={batch} />
        {wide &&
          (picture("my-auto h-[min(520px,85%)] shrink-0") ?? (
            <PhoneSlot {...view} className="my-auto h-[min(560px,88%)] shrink-0" />
          ))}
      </div>
    );
  return (
    <div
      className={cn(
        "relative flex h-full items-center justify-center gap-[clamp(20px,3.4vw,56px)] px-6 py-5",
        // a tablet held upright has its room under the phone, not beside it
        "[@media(max-width:1023px)_and_(min-height:980px)]:flex-col",
      )}
    >
      {fan && <Fan chosen={!choosing} />}
      {picture("h-[min(600px,92%)] shrink-0 [@media(max-width:1023px)_and_(min-height:980px)]:h-[56%]") ?? (
        <PhoneSlot
          {...view}
          className={cn(
            "h-[min(660px,100%)] shrink-0 min-[1700px]:h-[min(100%,max(660px,74%))]",
            "[@media(max-width:1023px)_and_(min-height:980px)]:h-[56%]",
          )}
        />
      )}
      <SoFar
        className={cn(
          "hidden min-h-0 w-[clamp(300px,24vw,380px)] shrink min-[1024px]:flex",
          "[@media(max-width:1023px)_and_(min-height:980px)]:flex [@media(max-width:1023px)_and_(min-height:980px)]:w-[min(100%,400px)]",
        )}
      />
    </div>
  );
}

/** The screen of the look question being answered, in what is picked or pointed at. */
function useDrawnScreen() {
  const batch = useStudio(openBatch);
  const drafts = useDrafts();
  const cardId = useAsking((s) => s.cardId);
  const tried = useAsking((s) => s.drawn);
  return useMemo(() => {
    if (!batch?.look) return null;
    const cards = batch.groups.flatMap((g) => g.cards);
    const sketch =
      (cards.find((c) => c.id === cardId)?.sketch ?? cards.find((c) => c.sketch)?.sketch) || null;
    return sketch ? { sketch, look: combine(soFarLook(batch, drafts), tried ?? {}) } : null;
  }, [batch, drafts, cardId, tried]);
}

/** The phone answers at once: it shows the app as it is after a pick, long before the group is sent. */
function usePreview(): Partial<PhoneView> {
  const { model } = usePage();
  const { recording } = useSession();
  const batch = useStudio(openBatch);
  const drafts = useDrafts();
  const cardId = useAsking((s) => s.cardId);
  const look = useAsking((s) => s.look);
  // before the idea is read nothing in the app is decided
  const unread = useStudio((s) => s.sketch === null && s.understood === null);
  return useMemo(() => {
    const sketch = draftSketch(batch, recording, drafts, cardId);
    return {
      ...(unread ? { reveal: 0 } : {}),
      ...(sketch
        ? {
            screenId: sketch.screenId,
            reveal: sketch.reveal,
            touched: sketch.touched,
            touchKey: sketch.touchKey,
          }
        : {}),
      ...(look ? { model: withLook(model, look) } : {}),
    };
  }, [batch, recording, drafts, cardId, look, model, unread]);
}

/** True while `on`, and a little longer, so that what it shows can put itself away. */
function useStays(on: boolean, ms: number): boolean {
  const [stays, setStays] = useState(on);
  useEffect(() => {
    if (on) return setStays(true);
    const id = window.setTimeout(() => setStays(false), ms);
    return () => window.clearTimeout(id);
  }, [on, ms]);
  return on || stays;
}
