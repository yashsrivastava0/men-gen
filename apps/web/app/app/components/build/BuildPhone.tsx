import { type CSSProperties, useEffect, useMemo, useState } from "react";
import { DinnerScreen } from "~/components/home/DinnerScreen";
import { PhoneSlot } from "~/components/studio/phone";
import { Back } from "./Back";
import { useBench } from "./bench";
import { Sketch } from "./Sketch";
import { useDinner, usePhoneNow, useStage } from "./state";

/** The new screen is put on the phone once the sketch covers it: nobody sees it before it is finished. */
function useUnderCover(id: string | undefined, covered: boolean): string | undefined {
  const [under, setUnder] = useState(id);
  useEffect(() => {
    const timer = window.setTimeout(() => setUnder(id), covered ? 240 : 0);
    return () => window.clearTimeout(timer);
  }, [id, covered]);
  return covered ? under : id;
}

/** The camera move into this step takes about a second. */
const ARRIVED_MS = 1100;

/** Painting a whole screen that nobody sees yet would hold up the move, so it waits until the phone rests. */
function useArrived(): boolean {
  const [arrived, setArrived] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setArrived(true), ARRIVED_MS);
    return () => window.clearTimeout(timer);
  }, []);
  return arrived;
}

const EMPTY = <span />;

/** The phone on the build page: a sketch that becomes the real screen, the app to try, the data behind it. */
export function BuildPhone({ className, style }: { className?: string; style?: CSSProperties }) {
  const stage = useStage();
  const { model, screen, done, tapAt } = usePhoneNow();
  const loading = useBench((s) => s.situation === "loading");
  const front = useBench((s) => s.front);
  const covered = !done || loading;
  const arrived = useArrived();
  const screenId = useUnderCover(screen?.id, covered);
  const writing = stage === "app";
  const over = useMemo(
    () => <Sketch screen={screen} model={model} on={covered} splash={writing} />,
    [screen, model, covered, writing],
  );
  const dinner = useDinner(screenId);
  const instead = useMemo(() => (dinner ? <DinnerScreen {...dinner} /> : undefined), [dinner]);
  const hasBack = stage === "server" || stage === "tests";
  const back = useMemo(() => (hasBack ? <Back /> : undefined), [hasBack]);
  const turned = stage === "server" && !front;
  return (
    <PhoneSlot
      className={className}
      style={style}
      model={model}
      screenId={screenId}
      screen={covered && !arrived ? EMPTY : undefined}
      instead={instead}
      over={over}
      back={back}
      turned={turned}
      tilt={!tapAt || turned}
      tapAt={tapAt}
      label={`${model.appName}: ${screen?.name ?? ""}${done ? "" : ", not written yet"}`}
    />
  );
}
