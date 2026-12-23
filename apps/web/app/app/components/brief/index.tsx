import { usePage } from "~/components/studio/desk";
import { ApprovalBar } from "~/components/studio/parts";
import { PhoneSlot } from "~/components/studio/phone";
import { Button } from "~/components/ui/Button";
import { SourceMark, Tag } from "~/components/ui/bits";
import { Scroll } from "~/components/ui/Scroll";
import { useWide } from "~/lib/media";
import { useSend, useStudio } from "~/session/session";
import { count } from "~/session/wording";

/** Step 2: the Brief is the document on the stage; what we assumed is on the left, to say yes or no to. */
export function Side() {
  const { readOnly } = usePage();
  const brief = useStudio((s) => s.brief);
  const approved = useStudio((s) => Boolean(s.approvals.brief));
  const send = useSend();
  if (!brief || brief.assumptions.length === 0) return null;
  return (
    <section aria-labelledby="please-check">
      <h2 id="please-check" className="t-lead">
        Please check
      </h2>
      <p className="t-small text-ink-soft">We decided these for you. The most important ones come first.</p>
      <ul className="mt-3 flex flex-col gap-2">
        {brief.assumptions.map((a) => (
          <li key={a.id} className="row-card px-4 py-3">
            <p className="t-label">{a.value ?? a.text}</p>
            <p className="t-small text-ink-soft">{a.why}</p>
            {!readOnly && !approved && !a.decision && (
              <Button
                size="sm"
                className="mt-2"
                onClick={() => void send({ type: "decide_assumption", id: a.id, decision: "keep" })}
              >
                Keep
              </Button>
            )}
            {a.decision === "keep" && <Tag tone="ok">Kept</Tag>}
          </li>
        ))}
      </ul>
    </section>
  );
}

export const Dock = () => (
  <ApprovalBar gate="brief" next="Next: we check on the web how apps like yours work." />
);

export function Main() {
  const { narrow } = usePage();
  const wide = useWide();
  const brief = useStudio((s) => s.brief);
  return (
    <div className="flex h-full justify-center gap-8 p-3 md:p-4">
      <Scroll label="Your Brief" className="paper sheet h-full min-w-0 max-w-[780px] flex-1">
        <article className="px-6 py-7 md:px-10 md:py-9">
          {brief ? (
            <>
              <h1 className="t-page">{brief.title}</h1>
              <p className="t-lead mt-2 text-ink-soft">{brief.oneLine}</p>
              <p className="t-small mt-3 text-ink-faint">
                Version {brief.version} · {count(brief.counts.screens, "screen")} ·{" "}
                {count(brief.counts.roles, "kind of user", "kinds of users")}
              </p>
              {brief.sections.map((s) => (
                <section key={s.id} className="mt-8">
                  <h2 className="t-head">{s.title}</h2>
                  <dl className="mt-3 divide-y divide-line">
                    {s.rows.map((r) => (
                      <div key={r.id} className="grid gap-x-6 gap-y-1 py-3 md:grid-cols-[180px_1fr]">
                        <dt className="t-label">{r.label}</dt>
                        <dd>
                          <p className="t-body">{Array.isArray(r.value) ? r.value.join(", ") : r.value}</p>
                          <SourceMark source={r.source} />
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ))}
            </>
          ) : (
            <p className="t-lead text-ink-soft">Your Brief appears here when it is written.</p>
          )}
        </article>
      </Scroll>
      {wide && !narrow && <PhoneSlot className="my-auto h-[min(560px,88%)] shrink-0" />}
    </div>
  );
}
