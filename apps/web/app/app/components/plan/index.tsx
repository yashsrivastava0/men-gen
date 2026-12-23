import { useState } from "react";
import { ScreenTile } from "~/components/phone/ScreenTile";
import { usePage } from "~/components/studio/desk";
import { ApprovalBar } from "~/components/studio/parts";
import { Button } from "~/components/ui/Button";
import { Scroll } from "~/components/ui/Scroll";
import { drawScreen } from "~/session/model";
import { useSend, useStudio } from "~/session/session";
import { count } from "~/session/wording";

/** Step 4: every screen on the stage; what still needs a decision on the left. */
export function Side() {
  const { readOnly } = usePage();
  const releases = useStudio((s) => s.plan?.releases ?? null);
  const doc = useStudio((s) => s.plan?.doc ?? null);
  const send = useSend();
  const [later, setLater] = useState<string[] | null>(null);
  if (releases && !releases.chosen && !readOnly) {
    const chosen = later ?? releases.later.map((f) => f.id);
    const all = [...releases.first, ...releases.later];
    return (
      <section aria-labelledby="releases">
        <h2 id="releases" className="t-lead">
          First version, or later?
        </h2>
        <ul className="mt-3 flex flex-col gap-2">
          {all.map((f) => (
            <li key={f.id}>
              <label className="row-card flex items-center gap-3 px-4 py-2.5">
                <input
                  type="checkbox"
                  checked={!chosen.includes(f.id)}
                  onChange={(e) =>
                    setLater(e.target.checked ? chosen.filter((x) => x !== f.id) : [...chosen, f.id])
                  }
                  className="h-4 w-4 accent-[var(--tone-fill)]"
                />
                <span className="t-label">{f.name}</span>
              </label>
            </li>
          ))}
        </ul>
        <Button
          look="go"
          className="mt-3 w-full"
          onClick={() => void send({ type: "choose_releases", later: chosen })}
        >
          Plan the first version
        </Button>
      </section>
    );
  }
  if (!doc || doc.confirm.length + doc.differences.length === 0) return null;
  return (
    <section aria-labelledby="to-confirm">
      <h2 id="to-confirm" className="t-lead">
        Good to know before you approve
      </h2>
      <ul className="t-body mt-3 space-y-2">
        {doc.confirm.map((c) => (
          <li key={c.id}>{c.text}</li>
        ))}
        {doc.differences.map((d) => (
          <li key={d}>{d}</li>
        ))}
      </ul>
    </section>
  );
}

export const Dock = () => (
  <ApprovalBar
    gate="plan"
    next="Next: the screens are written, file by file. You see them before the data is built."
  />
);

export function Main() {
  const { model } = usePage();
  const outline = useStudio((s) => s.plan?.outline ?? null);
  const written = useStudio((s) => s.plan?.written ?? []);
  return (
    <div className="h-full p-3 md:p-4">
      <Scroll label="Your plan" className="paper sheet h-full px-6 py-7 md:px-8">
        <h1 className="t-page">Every screen of your app</h1>
        {!outline && <p className="t-lead mt-2 text-ink-soft">The areas appear first, then their screens.</p>}
        {outline?.areas.map((area) => {
          const screens = outline.screens.filter((s) => s.areaId === area.id);
          const web = outline.apps.find((a) => a.id === area.appId)?.kind === "web";
          return (
            <section key={area.id} className="mt-7">
              <h2 className="t-head">{area.name}</h2>
              <p className="t-small text-ink-faint">{count(screens.length, "screen")}</p>
              <ul className="mt-3 flex flex-wrap gap-4">
                {screens.map((s) => (
                  <li
                    key={s.id}
                    className={web ? "w-[180px]" : "w-[108px]"}
                    style={{ opacity: written.includes(s.id) ? 1 : 0.4 }}
                  >
                    <ScreenTile
                      screen={drawScreen(model, s)}
                      model={model}
                      kind={web ? "web" : "phone"}
                      className="rounded-[10px] shadow-[var(--paper-lift)]"
                    />
                    <p className="t-small mt-1.5 text-center">{s.name}</p>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </Scroll>
    </div>
  );
}
