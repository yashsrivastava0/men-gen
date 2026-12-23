import { ArrowLeft } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { Link } from "react-router";
import { AppTopBar } from "~/components/nav/AppTopBar";
import { Kept } from "~/components/projects/Kept";
import { TELL_TEXT } from "~/components/projects/TellMe";
import { Button, buttonClass } from "~/components/ui/Button";
import { Segmented } from "~/components/ui/bits";
import { useStill } from "~/lib/media";
import { startTelling, stopTelling, useTelling } from "~/lib/notify";
import { clearPhaseOverride } from "~/lib/phase";
import { projectsLoaded, useProjects, useProjectsReady } from "~/session/projects";
import { bringExamplesBack } from "~/session/seeds";
import { useUi, useUiReady } from "~/state/ui";
import type { Route } from "./+types/settings";

export const meta: Route.MetaFunction = () => [{ title: "Settings · Mobigen" }];

const ON_OFF = [
  { id: "on", label: "On" },
  { id: "off", label: "Off" },
] as const;

/** /app/settings: how the site looks, moves and tells you things here, and what this browser keeps. */
export default function Settings() {
  const ready = useUiReady();
  const loaded = useProjectsReady();
  useEffect(() => void projectsLoaded(), []);
  return (
    <>
      <AppTopBar title="Settings">
        <Link to="/app" className={buttonClass("paper", "sm")}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Projects
        </Link>
      </AppTopBar>
      {ready && loaded && (
        <main className="mx-auto flex w-full max-w-[760px] flex-col gap-4 px-3 pt-4 pb-14 sm:px-6 md:pt-8">
          <section aria-labelledby="settings" className="paper sheet px-5 pt-7 pb-3 sm:px-9">
            <h1 id="settings" className="t-page">
              Settings
            </h1>
            <div className="mt-4 divide-y divide-line border-t border-line">
              <Light />
              <Meadow />
              <Messages />
              <Examples />
            </div>
          </section>
          <Kept />
        </main>
      )}
    </>
  );
}

function Row({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-5">
      <div className="min-w-0 flex-1 basis-44">
        <h2 className="t-label">{title}</h2>
        <p role="status" className="t-small mt-0.5 max-w-[52ch] text-pretty text-ink-soft">
          {text}
        </p>
      </div>
      {children}
    </div>
  );
}

function Light() {
  // the light in force: an address with ?tod= can differ from the saved choice, until someone chooses here
  const light = useUi((s) => s.phase);
  const setLight = useUi((s) => s.setLight);
  return (
    <Row title="Light" text="The meadow and every page, by day or by night.">
      <Segmented
        label="Light"
        value={light}
        onChange={(light) => {
          clearPhaseOverride();
          setLight(light);
        }}
        items={[
          { id: "day", label: "Day" },
          { id: "night", label: "Night" },
        ]}
      />
    </Row>
  );
}

function Meadow() {
  const paused = useUi((s) => s.motionPaused);
  const setPaused = useUi((s) => s.setMotionPaused);
  const still = useStill();
  if (still)
    return <Row title="Moving meadow" text="It stands still, because your device asks for less movement." />;
  return (
    <Row title="Moving meadow" text="Wind, insects and fireflies on the homepage.">
      <Segmented
        label="Moving meadow"
        value={paused ? "off" : "on"}
        onChange={(v) => setPaused(v === "off")}
        items={ON_OFF}
      />
    </Row>
  );
}

function Messages() {
  const state = useTelling();
  return (
    <Row title="Tell me when it is my turn" text={TELL_TEXT[state]}>
      {state !== "unsupported" && (
        <Segmented
          label="Tell me when it is my turn"
          value={state === "on" ? "on" : "off"}
          onChange={(v) => (v === "on" ? void startTelling() : stopTelling())}
          items={ON_OFF}
        />
      )}
    </Row>
  );
}

/** Only when there is something to bring back. */
function Examples() {
  const here = useProjects((s) => !s.seeded || Object.values(s.projects).some((p) => p.seeded));
  const [back, setBack] = useState(false);
  if (here && !back) return null;
  return (
    <Row
      title="Example projects"
      text={back && here ? "They are on your projects page again." : "They are hidden on your projects page."}
    >
      {!here && (
        <Button
          size="sm"
          onClick={() => {
            setBack(true);
            void bringExamplesBack();
          }}
        >
          Show them again
        </Button>
      )}
    </Row>
  );
}
