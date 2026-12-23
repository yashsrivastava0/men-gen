import { useState } from "react";
import { usePage } from "~/components/studio/desk";
import { ApprovalBar } from "~/components/studio/parts";
import { Button } from "~/components/ui/Button";
import { useSend, useStudio } from "~/session/session";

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

export { Main } from "./Main";
