import { type CSSProperties, useCallback, useMemo, useRef, useState } from "react";
import { Sketch } from "~/components/build/Sketch";
import { Phone } from "~/components/phone/Phone";
import type { PreviewModel } from "~/components/phone/types";
import { readPlan } from "~/components/plan/planIndex";
import { TipProvider } from "~/components/ui/Tip";
import { recordingNow } from "~/demo/recordings";
import { useMedia } from "~/lib/media";
import { CrossfadePhone } from "../CrossfadePhone";
import { DinnerScreen } from "../DinnerScreen";
import { useAlive } from "../useAlive";
import "./journey.css";
import { type Beats, beatsAt, DONE, type Spans } from "./path";
import { AskPaper, BriefPaper, CodePaper, MapPaper, SceneFrame } from "./scenes";
import { readStory, SLUG } from "./story";
import { Traveller, Watcher } from "./Traveller";

/** Scenes stay in the window and happen while scrolling (the same words as in journey.css). */
const LIVE = "(scripting: enabled) and (prefers-reduced-motion: no-preference) and (min-height: 560px)";

const same = (a: Beats, b: Beats) => (Object.keys(a) as (keyof Beats)[]).every((k) => a[k] === b[k]);

/**
 * What happens after "Build my app", with one example from its question to its code. The first screen's
 * phone goes through all of it: a question fills in its screen, the Brief is corrected beside it, it
 * becomes one screen on the map, and comes out of the map as the screen it was at the beginning.
 */
export function Journey() {
  const story = useMemo(readStory, []);
  const recording = recordingNow(SLUG);
  const index = useMemo(() => (recording ? readPlan(recording.plan) : null), [recording]);
  const root = useRef<HTMLElement>(null);
  const alive = useAlive();
  const live = useMedia(LIVE) && alive;
  const wide = useMedia("(min-width: 1024px)");
  const [scrolled, setScrolled] = useState<Beats>(DONE);
  const beats = live ? scrolled : DONE;
  const [own, setOwn] = useState(false);
  const onScroll = useCallback((y: number, spans: Spans) => {
    const next = beatsAt(y, spans);
    setScrolled((now) => (same(now, next) ? now : next));
  }, []);
  if (!recording || !index) return null;

  const model = recording.drawing.preview;
  const picked = own ? 2 : beats.picked;
  const phone = (scene: "ask" | "later" | "code") => (
    <JourneyPhone scene={scene} picked={picked} real={beats.real} model={model} />
  );
  /** Where the one phone travels, the places in the scenes stay empty for it. */
  const travels = live && wide;
  const inScene = (scene: "ask" | "later" | "code") => (travels ? null : phone(scene));
  const now = beats.landed ? "code" : beats.corrected ? "later" : "ask";
  return (
    <TipProvider>
      <section
        ref={root}
        id="how"
        data-later=""
        aria-labelledby="how-title"
        data-live={live || undefined}
        data-tone=""
        style={{ "--tone": model.accent } as CSSProperties}
        className="journey relative scroll-mt-16"
      >
        <ol>
          <SceneFrame
            id="ask"
            over={
              <h2 id="how-title" className="t-label mb-2 text-tone-ink">
                What happens after “Build my app”
              </h2>
            }
            title="You answer a few questions"
            words="Tap what fits. When you leave one to us, we take the usual answer and mark it as ours."
            phone={inScene("ask")}
          >
            <AskPaper story={story} picked={beats.picked} onOwn={setOwn} />
          </SceneFrame>
          <SceneFrame
            id="brief"
            title="You correct what we understood"
            words={`The Brief for ${story.title} is one page in plain words. Every line says where it came from, and you can change it in place.`}
            phone={inScene("later")}
          >
            <BriefPaper story={story} corrected={beats.corrected} />
          </SceneFrame>
          <SceneFrame
            id="map"
            title="You see every screen before any code is written"
            words={`All ${index.first} screens in ${index.areas.length} areas. Nothing is built until you approve them.`}
            phone={null /* it is one of the screens on the map */}
          >
            <MapPaper
              index={index}
              model={model}
              beats={beats}
              named={!travels || (beats.landed && !beats.left)}
            />
          </SceneFrame>
          <SceneFrame
            id="code"
            title="Then the plan becomes code"
            words="Each sketch turns into the real screen, and the code is yours to read."
            phone={inScene("code")}
          >
            <CodePaper story={story} written={beats.written} />
            <p className="t-small px-6 pb-5 text-ink-faint">
              The example is {story.title}. {recording.origin.note}
            </p>
          </SceneFrame>
        </ol>
        {travels && (
          <Traveller root={root} onScroll={onScroll}>
            {phone(now)}
          </Traveller>
        )}
        {live && !wide && <Watcher root={root} onScroll={onScroll} />}
      </section>
    </TipProvider>
  );
}

/** Its place among the bill's parts: the button that an answer about paying brings. */
const PAY = "Pay bill";

/**
 * What the phone shows. It starts as the finished screen the visitor knows from above; the first answer
 * turns it into the plan's bill without a way to pay, the second adds that. At every moment it is a whole
 * screen, never a pale one.
 */
function JourneyPhone({
  scene,
  picked,
  real,
  model,
}: {
  scene: "ask" | "later" | "code";
  picked: Beats["picked"];
  real: boolean;
  model: PreviewModel;
}) {
  const bill = model.screens.find((s) => s.id === "bill");
  const before = useMemo(() => {
    const pay = bill?.blocks.findIndex((b) => "label" in b && b.label === PAY) ?? -1;
    if (!bill || pay < 0) return model;
    const blocks = bill.blocks.filter((b, i) => i < pay || b.kind === "tabs");
    return { ...model, screens: [{ ...bill, blocks }] };
  }, [bill, model]);
  const start = scene === "ask" && picked === 0;
  if (scene !== "code")
    return (
      <CrossfadePhone
        contentKey={start ? "start" : "bill"}
        model={scene === "ask" && picked < 2 ? before : model}
        screenId="bill"
        label={start ? `${model.appName}: the bill` : `${model.appName}: the bill, as it is planned`}
        className="aspect-[9/19.4] w-full"
      >
        {start ? <DinnerScreen /> : undefined}
      </CrossfadePhone>
    );
  return (
    <div className="relative">
      <Phone model={model} label={`${model.appName}: the bill, finished`} className="w-full">
        <DinnerScreen />
      </Phone>
      <div className="pointer-events-none absolute top-[1.42%] left-[3.05%] z-40 h-[97.2%] w-[93.9%] overflow-hidden rounded-[13%/6%]">
        <Sketch screen={bill} model={model} on={!real} splash />
      </div>
    </div>
  );
}
