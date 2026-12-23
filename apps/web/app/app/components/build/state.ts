import { useCallback, useEffect, useMemo, useState } from "react";
import type { Tap, TapAt } from "~/components/phone/Phone";
import type { PreviewModel, PreviewScreen } from "~/components/phone/types";
import { usePage } from "~/components/studio/desk";
import type { RecordedBuild } from "~/demo/recordings/types";
import { useSession, useStudio } from "~/session/session";
import { useBench } from "./bench";
import {
  asTouched,
  type BuiltScreen,
  builtScreens,
  inSituation,
  type Stage,
  stageOf,
  withScreen,
} from "./screens";

export const useStage = (): Stage | null => useStudio(stageOf);

/** The screens being built, in the order they are written. */
export function useBuiltScreens(): BuiltScreen[] {
  const tasks = useStudio((s) => s.build?.tasks);
  const planned = useStudio((s) => s.plan?.doc?.screens);
  return useMemo(() => builtScreens(tasks, planned), [tasks, planned]);
}

/**
 * The file that is open: the one the person picked, else the one being written. Once the screens are
 * written it is the code of the screen on the phone, so that both sides show the same thing.
 */
export function useOpenFile(): string | null {
  const stage = useStage();
  const picked = useBench((s) => s.file);
  const active = useStudio((s) => s.build?.activePath ?? null);
  const { id } = useScreenNow();
  const taskId = useBuiltScreens().find((s) => s.id === id)?.taskId;
  const own = useStudio((s) => s.build?.files.find((f) => f.taskId === taskId)?.path);
  const resting = stage === "look" || stage === "done";
  return picked ?? (resting && own ? own : active);
}

/** A finished screen stays a moment before the next sketch takes its place. */
const REST = 1700;

/** The screen on the phone: the one the person picked, else the one being written. */
export function useScreenNow(): { id: string | undefined; done: boolean } {
  const { model } = usePage();
  const stage = useStage();
  const picked = useBench((s) => s.screen);
  const ready = useStudio((s) => s.build?.readyScreens);
  const doing = useStudio((s) => s.build?.tasks.find((t) => t.state === "doing" && t.screenId)?.id);
  const screens = useBuiltScreens();
  const last = ready?.at(-1);
  const [resting, setResting] = useState<string | null>(null);
  useEffect(() => {
    if (!last || stage !== "app") return;
    setResting(last);
    const id = window.setTimeout(() => setResting(null), REST);
    return () => window.clearTimeout(id);
  }, [last, stage]);
  const writing = screens.find((s) => s.taskId === doing)?.id;
  const first = screens[0]?.id ?? model.screens[0]?.id;
  const id = picked ?? (stage === "app" ? (resting ?? writing ?? last ?? first) : first);
  return { id, done: stage !== "app" || Boolean(id && ready?.includes(id)) };
}

const NO_LINKS: RecordedBuild["links"] = [];

export interface PhoneNow {
  model: PreviewModel;
  screen: PreviewScreen | undefined;
  done: boolean;
  tapAt: TapAt | undefined;
}

/** What the phone shows and what a tap in it does. Only finished screens can be used. */
export function usePhoneNow(): PhoneNow {
  const { model: plain } = usePage();
  const { id, done } = useScreenNow();
  const links = useSession().recording?.build?.links ?? NO_LINKS;
  const ready = useStudio((s) => s.build?.readyScreens);
  const situation = useBench((s) => s.situation);
  const touched = useBench((s) => s.touched);
  const original = plain.screens.find((s) => s.id === id) ?? plain.screens[0];

  const shown = useMemo(() => {
    if (!original) return null;
    return inSituation(asTouched(original, touched), situation);
  }, [original, touched, situation]);
  const model = useMemo(() => (shown ? withScreen(plain, shown.screen) : plain), [plain, shown]);

  const tapAt = useCallback(
    (block: number, item?: number): Tap | null => {
      const from = shown?.from[block] ?? -1;
      const part = original?.blocks[from];
      if (!original || !part) return null;
      const { pick, touched: now } = useBench.getState();
      const key = `${original.id}:${from}`;
      if (part.kind === "toggle") {
        const on = typeof now[key] === "boolean" ? now[key] : part.on;
        return { go: () => pick({ touched: { ...now, [key]: !on } }) };
      }
      const link = links.find((l) => l.from === original.id && l.block === from && l.item === item);
      if (link && ready?.includes(link.to)) {
        const opens = plain.screens.find((s) => s.id === link.to)?.name;
        return { go: () => pick({ screen: link.to, situation: "usual" }), ...(opens ? { opens } : {}) };
      }
      if (part.kind === "chips" && item !== undefined)
        return { go: () => pick({ touched: { ...now, [key]: item } }) };
      return null;
    },
    [shown, original, links, ready, plain.screens],
  );
  return {
    model,
    screen: original,
    done,
    tapAt: done && situation !== "loading" ? tapAt : undefined,
  };
}

/** What the person opened on a screen that starts as one picture. */
const opened = (id: string) => `${id}:opened`;

/**
 * The finished bill opens as the picture from the homepage; its lines are one tap away. `id` is the screen
 * that is on the phone, which can still be the one before while a sketch covers it.
 */
export function useDinner(id: string | undefined): { onDishes: () => void; onPay: () => void } | null {
  const { model } = usePage();
  const links = useSession().recording?.build?.links ?? NO_LINKS;
  const screen = model.screens.find((s) => s.id === id);
  const closed = useBench(
    (s) => screen?.finished === "dinner" && s.situation === "usual" && !s.touched[opened(screen.id)],
  );
  const pay = screen?.blocks.findIndex((b) => b.kind === "button");
  const payId = links.find((l) => l.from === id && l.block === pay)?.to;
  return useMemo(() => {
    if (!closed || !id) return null;
    const { pick } = useBench.getState();
    return {
      onDishes: () => pick({ touched: { ...useBench.getState().touched, [opened(id)]: true } }),
      onPay: () => payId && pick({ screen: payId, situation: "usual" }),
    };
  }, [closed, id, payId]);
}
