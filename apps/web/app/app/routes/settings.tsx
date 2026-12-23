import { AppTopBar } from "~/components/nav/AppTopBar";
import { Segmented } from "~/components/ui/bits";
import { useUi } from "~/state/ui";
import type { Route } from "./+types/settings";

export const meta: Route.MetaFunction = () => [{ title: "Settings · Mobigen" }];

/** /app/settings: how the site looks and moves in this browser. */
export default function Settings() {
  const light = useUi((s) => s.light);
  const setLight = useUi((s) => s.setLight);
  const paused = useUi((s) => s.motionPaused);
  const setPaused = useUi((s) => s.setMotionPaused);
  return (
    <>
      <AppTopBar title="Settings" />
      <main className="mx-auto w-full max-w-[720px] px-4 pt-8 pb-16 sm:pt-12">
        <section className="paper sheet px-6 py-7 sm:px-9">
          <h1 className="t-page">Settings</h1>
          <Row title="Light" text="The meadow and the pages, by day or by night.">
            <Segmented
              label="Light"
              value={light}
              onChange={setLight}
              items={[
                { id: "day", label: "Day" },
                { id: "night", label: "Night" },
              ]}
            />
          </Row>
          <Row title="Moving meadow" text="Wind, insects and fireflies on the homepage.">
            <Segmented
              label="Moving meadow"
              value={paused ? "off" : "on"}
              onChange={(v) => setPaused(v === "off")}
              items={[
                { id: "on", label: "On" },
                { id: "off", label: "Off" },
              ]}
            />
          </Row>
        </section>
      </main>
    </>
  );
}

function Row({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6">
      <div>
        <h2 className="t-label">{title}</h2>
        <p className="t-small text-ink-soft">{text}</p>
      </div>
      {children}
    </div>
  );
}
