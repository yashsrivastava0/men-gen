import { ArrowLeft, ArrowRight, MessageCircle } from "lucide-react";
import { type ReactNode, type RefObject, useEffect, useRef } from "react";
import { Phone } from "~/components/phone/Phone";
import type { PreviewModel } from "~/components/phone/types";
import { WebWindow } from "~/components/phone/WebWindow";
import { useDesk, usePage } from "~/components/studio/desk";
import { Button, IconButton } from "~/components/ui/Button";
import { Sheet } from "~/components/ui/Modal";
import { drawScreen } from "~/session/model";
import type { PlanNavigation } from "../address";
import { OUTSIDE } from "../journeys/Outside";
import { StepWords } from "../journeys/StepWords";
import { menuOf, type PlanIndex, type ScreenEntry } from "../planIndex";
import { ScreenWords } from "../screen/ScreenWords";
import type { Over } from "../sheet/OverSheet";
import { entryTo } from "../sheet/useFocusBack";

/**
 * A screen on a phone: a page of its own from the bottom, the screen as large as it is in the hand, and
 * under it everything the plan says. Swiping it down, or Back, leads to where it was opened.
 */
export function OverPage({
  over,
  index,
  model,
  written,
  navigation: { open, turn, close },
  rows,
}: {
  over: Over | null;
  index: PlanIndex;
  model: PreviewModel;
  written: ReadonlySet<string>;
  navigation: PlanNavigation;
  /** The screens it can have come from. */
  rows: RefObject<HTMLElement | null>;
}) {
  // it still says what it said while it goes down
  const last = useRef(over);
  if (over) last.current = over;
  const now = over ?? last.current;
  // the screen it was opened with; null once the person asks about it and goes on in the conversation
  const from = useRef<string | null>(null);
  const isOpen = over !== null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when it opens, not at every turn
  useEffect(() => {
    if (over) from.current = "screen" in over ? over.screen.screen.id : null;
  }, [isOpen]);
  const leave = () => close(now && "screen" in now ? { screen: null } : { step: null });
  const words = now && ("screen" in now ? aboutScreen(now.screen) : aboutStep(now));
  return (
    <Sheet
      open={isOpen}
      finalFocus={() => (from.current && entryTo(rows.current, from.current)) || true}
      onOpenChange={(o) => !o && leave()}
      title={words?.title ?? ""}
      description={words?.line}
      footer={words?.footer}
      className="h-[calc(92dvh+3rem)] max-h-none!"
    >
      {words && (
        <div key={words.id}>
          <Top />
          {words.body}
        </div>
      )}
    </Sheet>
  );

  function aboutScreen(entry: ScreenEntry) {
    const { screen, area, app } = entry;
    const at = index.screens.indexOf(entry);
    const go = (to: ScreenEntry | undefined) => (to ? () => turn({ screen: to.screen.id }) : undefined);
    return {
      id: screen.id,
      title: screen.name,
      line: `${index.apps.length > 1 ? `${app.name}, ` : ""}${area.name} · ${at + 1} of ${index.screens.length}`,
      body: (
        <>
          <Picture entry={entry} index={index} model={model} />
          <p className="t-body mt-5">{screen.purpose}</p>
          <ScreenWords
            entry={entry}
            index={index}
            written={written.has(screen.id)}
            onJourney={(journey, step) => open({ view: "journeys", screen: null, journey, step })}
          />
        </>
      ),
      footer: (
        <Turns
          back={go(index.screens[at - 1])}
          next={{ go: go(index.screens[at + 1]) }}
          names={["The screen before", "The next screen"]}
        >
          <Ask
            about={screen.name}
            onAsk={() => {
              from.current = null;
              leave();
            }}
          />
        </Turns>
      ),
    };
  }

  function aboutStep({ journey, steps, at }: Exclude<Over, { screen: ScreenEntry }>) {
    const step = steps[at - 1];
    const go = (to: number) => (steps[to - 1] ? () => turn({ step: to }) : undefined);
    return {
      id: `${journey.id}-${at}`,
      title: journey.name,
      line: [`Step ${at} of ${steps.length}`, ...index.who(journey.roleIds)].join(" · "),
      body: step && (
        <>
          <p className="t-lead mb-4 text-balance">{step.text}</p>
          {step.entry && (
            <Picture
              entry={step.entry}
              index={index}
              model={model}
              over={step.outside ? OUTSIDE : undefined}
            />
          )}
          <StepWords
            journey={journey}
            steps={steps}
            at={at}
            onStep={(to) => turn({ step: to })}
            onScreen={(screen) => open({ screen })}
          />
        </>
      ),
      footer: (
        <Turns back={go(at - 1)} names={["The step before"]}>
          <Button
            look="tone"
            className="flex-1"
            onClick={() => (at < steps.length ? turn({ step: at + 1 }) : leave())}
          >
            {at < steps.length ? "Next step" : "Done"}
          </Button>
        </Turns>
      ),
    };
  }
}

/** Every new screen and step begins at its top. */
function Top() {
  const el = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    el.current?.scrollIntoView({ block: "end" });
  }, []);
  return <span ref={el} aria-hidden="true" className="block h-0" />;
}

function Picture({
  entry,
  index,
  model,
  over,
}: {
  entry: ScreenEntry;
  index: PlanIndex;
  model: PreviewModel;
  over?: ReactNode;
}) {
  const picture = drawScreen(model, entry.screen);
  const label = `${entry.screen.name}, as it is planned`;
  if (entry.app.kind === "web")
    return (
      <WebWindow
        model={model}
        screen={picture}
        nav={menuOf(index, entry)}
        address={entry.app.name}
        label={label}
        over={over}
      />
    );
  return (
    <div className="relative mx-auto w-[min(66vw,270px)]">
      <Phone still model={{ ...model, screens: [picture] }} screenId={picture.id} label={label} />
      {over && <div className="absolute inset-[3.2%] overflow-hidden rounded-[13%/6.4%]">{over}</div>}
    </div>
  );
}

/** The one before and the one after, within reach of the thumb, and what else can be done beside them. */
const Turns = ({
  back,
  next,
  names,
  children,
}: {
  back: (() => void) | undefined;
  /** Left out where the main button goes on already. */
  next?: { go: (() => void) | undefined };
  names: [string, string?];
  children: ReactNode;
}) => (
  <div className="flex items-center gap-2">
    <IconButton size={44} tip={false} label={names[0]} disabled={!back} onClick={back}>
      <ArrowLeft className="h-5 w-5" />
    </IconButton>
    <div className="flex min-w-0 flex-1">{children}</div>
    {next && (
      <IconButton size={44} tip={false} label={names[1] ?? ""} disabled={!next.go} onClick={next.go}>
        <ArrowRight className="h-5 w-5" />
      </IconButton>
    )}
  </div>
);
function Ask({ about, onAsk }: { about: string; onAsk: () => void }) {
  const { readOnly } = usePage();
  const ask = useDesk((s) => s.ask);
  if (readOnly) return null;
  return (
    <Button
      className="flex-1"
      onClick={() => {
        // one sheet at a time: the conversation comes in the place of this one
        onAsk();
        ask(about);
      }}
    >
      <MessageCircle className="h-[18px] w-[18px]" aria-hidden="true" />
      Ask about this screen
    </Button>
  );
}
