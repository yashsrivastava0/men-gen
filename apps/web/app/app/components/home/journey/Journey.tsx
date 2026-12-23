import { type CSSProperties, useCallback, useMemo, useRef, useState } from "react";
import { Sketch } from "~/components/build/Sketch";
import { Phone } from "~/components/phone/Phone";
import { readPlan } from "~/components/plan/planIndex";
import { TipProvider } from "~/components/ui/Tip";
import { recordingNow } from "~/demo/recordings";
import { useMedia } from "~/lib/media";
import { count } from "~/session/wording";
import { DinnerScreen } from "../DinnerScreen";
import { SectionHead } from "../SectionHead";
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
  const answered = own || beats.picked > 0;
  const phone = (scene: "ask" | "later" | "code") => (
    <JourneyPhone
      scene={scene}
      reveal={answered || scene !== "ask" ? story.reveal.after : story.reveal.before}
      real={beats.real}
      model={model}
    />
  );
  /** Where the one phone travels, the places in the scenes stay empty for it. */
  const travels = live && wide;
  const inScene = (scene: "ask" | "later" | "code") => (travels ? null : phone(scene));
  const now = beats.landed ? "code" : beats.corrected ? "later" : "ask";
  const screens = count(index.first, "screen");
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
        <div className="mx-auto max-w-[1240px] px-4 pt-[18svh] pb-[8svh] lg:px-8">
          <SectionHead
            id="how-title"
            title="What happens after “Build my app”"
            lead={`One example, from a question to its code: ${recording.title}. ${recording.origin.note}`}
          />
        </div>
        <ol>
          <SceneFrame
            id="ask"
            title="You answer a few questions"
            words="Tap what fits. When you leave one to us, we take the usual answer and mark it as ours."
            phone={inScene("ask")}
          >
            <AskPaper story={story} picked={beats.picked} onOwn={setOwn} />
          </SceneFrame>
          <SceneFrame
            id="brief"
            title="You correct what we understood"
            words="The Brief is one page in plain words. Every line says where it came from, and you can change it in place."
            phone={inScene("later")}
          >
            <BriefPaper story={story} corrected={beats.corrected} />
          </SceneFrame>
          <SceneFrame
            id="map"
            title="You see every screen before any code is written"
            words={`All ${screens} on one map, and nothing is built until you approve them.`}
            phone={null /* it is one of the screens on the map */}
          >
            <MapPaper index={index} model={model} beats={beats} />
          </SceneFrame>
          <SceneFrame
            id="code"
            title="Then the plan becomes code"
            words="Each sketch turns into the real screen, and the code is yours to read."
            phone={inScene("code")}
          >
            <CodePaper story={story} written={beats.written} />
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

/** The phone as it stands in a scene: the sketch the answers fill in, or the screen that is being written. */
function JourneyPhone({
  scene,
  reveal,
  real,
  model,
}: {
  scene: "ask" | "later" | "code";
  reveal: number;
  real: boolean;
  model: Parameters<typeof Phone>[0]["model"] & object;
}) {
  const bill = model.screens.find((s) => s.id === "bill");
  if (scene !== "code")
    return (
      <Phone
        model={model}
        screenId="bill"
        reveal={scene === "ask" ? reveal : undefined}
        placeholders
        label={`${model.appName}: the bill, as a sketch`}
        className="w-full"
      />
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
