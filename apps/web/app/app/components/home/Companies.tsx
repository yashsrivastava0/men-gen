import { ArrowRight } from "lucide-react";
import { type CSSProperties, type ReactNode, useMemo, useState } from "react";
import { Link } from "react-router";
import { readPlan } from "~/components/plan/planIndex";
import { buttonClass } from "~/components/ui/buttonClass";
import { recordingNow } from "~/demo/recordings";
import { count, GATE_LABEL } from "~/session/wording";
import { COMPANY } from "./facts";
import { MapPicture } from "./MapPicture";

const ROOM = { w: 1140, h: 520 };

/**
 * For companies: one real, large plan, and the four things a careful company asks about it. Who may see
 * what is answered by the map itself. Nothing is claimed here that the product does not do.
 */
export function Companies() {
  const recording = recordingNow("freight-fleet");
  const index = useMemo(() => (recording ? readPlan(recording.plan) : null), [recording]);
  const [roleId, setRole] = useState<string | null>(null);
  const role = index?.roles.find((r) => r.id === roleId);
  const written = useMemo(() => new Set(index?.screens.map((s) => s.screen.id)), [index]);
  const theirs = useMemo(
    () =>
      roleId === null
        ? null
        : new Set(index?.screens.filter((s) => s.screen.roleIds.includes(roleId)).map((s) => s.screen.id)),
    [index, roleId],
  );
  if (!recording || !index) return null;
  const { title, about, drawing } = recording;
  const seen = theirs ? index.screens.filter((s) => !s.later && theirs.has(s.screen.id)).length : index.first;
  const { decision, approvals, open } = COMPANY;
  return (
    <section
      id="companies"
      data-later=""
      aria-labelledby="companies-title"
      className="companies scroll-mt-16"
    >
      <div
        data-tone=""
        style={{ "--tone": drawing.preview.accent } as CSSProperties}
        className="companies-sheet paper sheet"
      >
        <header className="companies-head">
          <h2 id="companies-title" className="companies-title">
            A plan your whole company can check
          </h2>
          <p className="t-body mt-2 text-pretty text-ink-soft">
            This is the plan of {title}, our largest example: {about.charAt(0).toLowerCase()}
            {about.slice(1)}. Pick someone who works there and see what they may open.
          </p>
        </header>
        <fieldset className="companies-roles scrollbar-none">
          <legend className="sr-only">Whose screens are shown on the map</legend>
          <Role on={roleId === null} onPick={() => setRole(null)}>
            Everyone
          </Role>
          {index.roles.map((r) => (
            <Role key={r.id} on={roleId === r.id} onPick={() => setRole(r.id)}>
              {r.name}
            </Role>
          ))}
        </fieldset>
        <p aria-live="polite" className="t-body tabular px-5 pb-2 text-ink-soft sm:px-7">
          {role ? (
            <>
              <b className="font-[640] text-ink">{role.name}</b> opens {seen} of the {index.first} screens
              that are built first.
            </>
          ) : (
            <>
              <b className="font-[640] text-ink">{count(index.first, "screen")} first,</b>{" "}
              {index.screens.length - index.first} later.
            </>
          )}
        </p>
        <MapPicture
          index={index}
          model={drawing.preview}
          written={written}
          lit={theirs}
          room={ROOM}
          late
          className="companies-map"
        />
        <div className="companies-answers">
          <Asked question="Why is it planned like this?">
            <p>
              <b>{decision.text}.</b> {decision.why}
            </p>
            <p className="t-small mt-2 text-ink-soft">
              Found on{" "}
              {decision.sources.map((s, i) => (
                <span key={s.url}>
                  {i > 0 && " and "}
                  <a href={s.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                    {s.site}
                  </a>
                </span>
              ))}
              . Every suggestion from the web names its pages, and you say yes or no.
            </p>
          </Asked>
          <Asked question="Who agreed to what?">
            <dl className="companies-record tabular">
              {approvals.map((a) => (
                <div key={a.gate}>
                  <dt>
                    {GATE_LABEL[a.gate]}, version {a.version}
                  </dt>
                  <dd title={a.hash}>{a.hash.slice(0, 8)}</dd>
                </div>
              ))}
            </dl>
            <p className="t-small mt-2 text-ink-soft">
              An approval belongs to one exact text, by its fingerprint. After any change it has to be given
              again.
            </p>
          </Asked>
          <Asked question="What is not settled yet?">
            <p>{open}</p>
            <p className="t-small mt-2 text-ink-soft">The plan says this itself, before you approve it.</p>
          </Asked>
        </div>
        <div className="px-5 pb-6 sm:px-7">
          <Link to="/examples/freight-fleet/plan" className={buttonClass("paper")}>
            Walk around this plan
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}

const Role = ({ on, onPick, children }: { on: boolean; onPick: () => void; children: ReactNode }) => (
  <button type="button" aria-pressed={on} onClick={onPick} className="companies-role">
    {children}
  </button>
);

const Asked = ({ question, children }: { question: string; children: ReactNode }) => (
  <div className="companies-asked">
    <h3 className="t-lead">{question}</h3>
    <div className="t-body mt-2 text-pretty">{children}</div>
  </div>
);
