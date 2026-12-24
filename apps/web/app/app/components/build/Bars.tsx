import { ChevronDown, ChevronLeft, ChevronRight, CodeXml, Database, Smartphone } from "lucide-react";
import type { ReactNode } from "react";
import { Button, IconButton } from "~/components/ui/Button";
import { Segmented } from "~/components/ui/bits";
import { cn } from "~/lib/cn";
import { useStudio } from "~/session/session";
import { useBench } from "./bench";
import { SITUATION_LABEL, type Situation, situationsOf } from "./screens";
import { useBuiltScreens, usePhoneNow, useStage } from "./state";

const Bar = ({ children, bare }: { children: ReactNode; bare?: boolean }) => (
  <div
    className={cn(
      "flex max-w-full min-w-0 items-center gap-1",
      !bare && "paper h-10 rounded-full px-1 shadow-[var(--paper-lift)]",
    )}
  >
    {children}
  </div>
);

/**
 * Under the phone beside the code: what it shows now, and the way to try it. `alone`: the phone does not
 * share the stage, so there is nothing to make room for. `bare`: it lies on a bar already.
 */
export function BesideBar({ alone, bare }: { alone?: boolean; bare?: boolean }) {
  const stage = useStage();
  const { screen, done } = usePhoneNow();
  const front = useBench((s) => s.front);
  const pick = useBench((s) => s.pick);
  const some = useStudio((s) => (s.build?.readyScreens.length ?? 0) > 0);
  if (stage === "server")
    return (
      <Bar bare={bare}>
        <Button look="quiet" size="sm" className="h-8" onClick={() => pick({ front: !front })}>
          {front ? <Database className="h-4 w-4" /> : <Smartphone className="h-4 w-4" />}
          {front ? "See the data" : "Turn to the app"}
        </Button>
        {!alone && <Try />}
      </Bar>
    );
  return (
    <Bar bare={bare}>
      <p className="t-mark min-w-0 truncate px-3">
        {screen?.name}
        <span className="font-[480] text-ink-faint">{done ? " is written" : " is a sketch"}</span>
      </p>
      {some && !alone && <Try />}
    </Bar>
  );
}

const Try = () => (
  <Button
    look="tone"
    size="sm"
    className="h-8 px-3"
    onClick={() => useBench.getState().pick({ view: "app" })}
  >
    Try it
  </Button>
);

/**
 * Under the app: step through the screens, see one in another situation, open the code. `tight`: there is
 * a switch between app and code elsewhere; then it stays under (or over) the code as well.
 */
export function TryBar({ tight, bare }: { tight?: boolean; bare?: boolean }) {
  const screens = useBuiltScreens();
  const ready = useStudio((s) => s.build?.readyScreens);
  const { screen, done } = usePhoneNow();
  const situation = useBench((s) => s.situation);
  const pick = useBench((s) => s.pick);
  const code = useBench((s) => s.view) === "code";
  const mine = screens.filter((s) => ready?.includes(s.id));
  const at = mine.findIndex((s) => s.id === screen?.id);
  const go = (by: number) => {
    const next = mine[(at + by + mine.length) % mine.length];
    if (next) pick({ screen: next.id, situation: "usual" });
  };
  const situations = situationsOf(screen);
  return (
    <Bar bare={bare}>
      <IconButton label="The screen before" size={32} disabled={mine.length < 2} onClick={() => go(-1)}>
        <ChevronLeft className="h-[18px] w-[18px]" />
      </IconButton>
      <p className="t-mark min-w-0 flex-1 truncate px-1 text-center lg:w-[172px] lg:flex-none">
        {screens.find((s) => s.id === screen?.id)?.name ?? screen?.name}
        <span className={cn("tabular font-[480] text-ink-faint", bare && at >= 0 && "max-[999px]:hidden")}>
          {at >= 0 ? ` ${at + 1} of ${mine.length}` : " is a sketch"}
        </span>
      </p>
      <IconButton label="The next screen" size={32} disabled={mine.length < 2} onClick={() => go(1)}>
        <ChevronRight className="h-[18px] w-[18px]" />
      </IconButton>
      {done &&
        !(tight && code) &&
        (tight ? (
          <span className="relative shrink-0">
            <select
              aria-label="Show this screen"
              value={situation}
              onChange={(e) => pick({ situation: e.target.value as Situation })}
              className="t-mark h-8 appearance-none rounded-full bg-sunk pr-8 pl-3.5 text-ink [field-sizing:content] focus-visible:rounded-full"
            >
              {situations.map((s) => (
                <option key={s} value={s}>
                  {SITUATION_LABEL[s]}
                </option>
              ))}
            </select>
            <ChevronDown
              aria-hidden="true"
              className="pointer-events-none absolute top-2 right-2.5 h-4 w-4 text-ink-faint"
            />
          </span>
        ) : (
          <Segmented
            label="Show this screen"
            value={situation}
            onChange={(next) => pick({ situation: next })}
            items={situations.map((id) => ({ id, label: SITUATION_LABEL[id] }))}
            className="[&>button]:h-7 bg-transparent p-0.5"
          />
        ))}
      {!tight && (
        <Button look="paper" size="sm" className="h-8 px-3" onClick={() => pick({ view: "code" })}>
          <CodeXml className="h-4 w-4" /> Code
        </Button>
      )}
    </Bar>
  );
}
