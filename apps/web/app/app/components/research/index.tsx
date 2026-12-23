import { usePage } from "~/components/studio/desk";
import { Button } from "~/components/ui/Button";
import { Tag } from "~/components/ui/bits";
import { Scroll } from "~/components/ui/Scroll";
import { useSend, useStudio } from "~/session/session";
import { count, EVIDENCE_LABEL, TOPIC_LABEL } from "~/session/wording";

/** Step 3: the board shows what is checked and found; the left side turns findings into choices. */
export function Side() {
  const { readOnly } = usePage();
  const result = useStudio((s) => s.research?.result ?? null);
  const planned = useStudio((s) => Boolean(s.plan));
  const send = useSend();
  if (!result || result.changes.length === 0) return null;
  return (
    <section aria-labelledby="changes">
      <h2 id="changes" className="t-lead">
        What this changes in your app
      </h2>
      <ul className="mt-3 flex flex-col gap-2">
        {result.changes.map((c) => (
          <li key={c.id} className="row-card px-4 py-3">
            <p className="t-label">{c.text}</p>
            <p className="t-small text-ink-soft">{c.why}</p>
            {c.decision ? (
              <Tag tone={c.decision === "add" ? "ok" : "plain"}>
                {c.decision === "add" ? "Added" : "Left out"}
              </Tag>
            ) : (
              !readOnly &&
              !planned && (
                <div className="mt-2 flex gap-2">
                  <Button
                    size="sm"
                    look={c.suggested === "add" ? "tone" : "paper"}
                    onClick={() => void send({ type: "decide_change", id: c.id, decision: "add" })}
                  >
                    Add
                  </Button>
                  <Button
                    size="sm"
                    look="quiet"
                    onClick={() => void send({ type: "decide_change", id: c.id, decision: "leave" })}
                  >
                    Leave out
                  </Button>
                </div>
              )
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Dock() {
  const { readOnly } = usePage();
  const ready = useStudio((s) => Boolean(s.research?.result) && !s.plan && !s.work);
  const send = useSend();
  if (!ready || readOnly) return null;
  return (
    <div className="border-t border-line px-5 py-4">
      <Button look="go" size="lg" className="w-full" onClick={() => void send({ type: "write_plan" })}>
        Write my plan
      </Button>
      <p className="t-small mt-2 text-center text-ink-faint">
        Next: every screen of your app, for you to approve.
      </p>
    </div>
  );
}

export function Main() {
  const research = useStudio((s) => s.research);
  if (!research) return null;
  const { counts } = research;
  return (
    <div className="h-full p-3 md:p-4">
      <Scroll label="What we found" className="paper sheet h-full px-6 py-7 md:px-8">
        <h1 className="t-page">Research</h1>
        <p className="t-small mt-2 text-ink-faint">
          {count(counts.pages, "page")} read, {count(counts.facts, "fact")} found
        </p>
        <ul className="mt-6 grid gap-4 md:grid-cols-2">
          {research.topics.map((t) => (
            <li key={t.id} className="row-card px-4 py-3">
              <p className="flex items-center justify-between gap-3">
                <span className="t-label">{t.label}</span>
                <Tag tone={t.state === "covered" ? "ok" : "plain"}>{TOPIC_LABEL[t.state]}</Tag>
              </p>
              <ul className="mt-2 space-y-2">
                {research.facts
                  .filter((f) => f.topicId === t.id && f.state === "checked")
                  .map((f) => (
                    <li key={f.id} className="t-small text-ink-soft">
                      {f.claim ?? f.label}{" "}
                      <span className="text-ink-faint">
                        {f.site}, {EVIDENCE_LABEL[f.evidence].toLowerCase()}
                      </span>
                    </li>
                  ))}
              </ul>
            </li>
          ))}
        </ul>
      </Scroll>
    </div>
  );
}
