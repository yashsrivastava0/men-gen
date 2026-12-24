import { Check, CircleAlert, ExternalLink, Info, TriangleAlert } from "lucide-react";
import { useMemo } from "react";
import { useDesk, usePage } from "~/components/studio/desk";
import { Button } from "~/components/ui/Button";
import { Tag, whenText } from "~/components/ui/bits";
import { shortHash } from "~/session/hash";
import { useStudio } from "~/session/session";
import type { ChatEntry, PlanDoc } from "~/session/types";
import { Details } from "./Details";
import { Group } from "./Group";
import { NewScreens } from "./NewScreens";
import { type RecordLine, recordOf } from "./record";
import { changedInShort, screensChanged } from "./screensChanged";

type Confirm = PlanDoc["confirm"][number];
type Risk = PlanDoc["risks"][number];

const text = (item: { text: string }) => item.text;

/**
 * What a person agrees to when they approve the plan: first the whole of it in two sentences, then what
 * still needs their word, what is not as they said, and what could go wrong. Everything else is one line
 * until it is opened.
 */
export function Before({ doc }: { doc: PlanDoc }) {
  const versions = useStudio((s) => s.versions);
  const approvals = useStudio((s) => s.approvals);
  const record = useMemo(() => recordOf(versions, approvals), [versions, approvals]);
  const chat = useStudio((s) => s.chat);
  const answers = useMemo(() => answersIn(chat), [chat]);
  const brief = useStudio((s) => s.brief?.screens);
  const changed = useMemo(() => screensChanged(brief ?? [], doc.screens), [brief, doc.screens]);
  return (
    <section aria-labelledby="before">
      <h2 id="before" className="t-lead">
        {approvals.plan ? "What you approved" : "What you approve"}
      </h2>
      <p className="t-body mt-1 text-ink-soft">{doc.summary}</p>
      <div className="row-card mt-3.5 divide-y divide-line overflow-hidden">
        <Group title="Your own requests" items={doc.notes} peek={(note) => note}>
          {(note) => <p className="t-body text-ink-soft">{note}</p>}
        </Group>
        <Group title="To confirm before building" items={doc.confirm} peek={text} startOpen>
          {(c) => <Question confirm={c} answer={answers.get(c.text)} />}
        </Group>
        <Group
          title="Different from your Brief"
          items={changed ? [changed, ...doc.differences] : doc.differences}
          peek={(d) => (typeof d === "string" ? d : changedInShort(d))}
          after={<Details lines={doc.differenceDetails} />}
        >
          {(d) =>
            typeof d === "string" ? (
              <p className="t-body text-ink-soft">{d}</p>
            ) : (
              <NewScreens changed={d} doc={doc} />
            )
          }
        </Group>
        <Group title="Risks" items={sorted(doc.risks)} peek={text}>
          {(r) => <OneRisk risk={r} />}
        </Group>
        <Group title="Added after the research" items={doc.added} peek={text}>
          {(a) => <p className="t-body text-ink-soft">{a.text}</p>}
        </Group>
        <Group title="Waits for later" items={doc.later} peek={(l) => l.name}>
          {(l) => (
            <p className="t-body text-ink-soft">
              <span className="font-[560] text-ink">{l.name}</span>
              {l.why && <span className="block">{l.why}</span>}
            </p>
          )}
        </Group>
        <Group title="What the app stores ask for" items={doc.storeRules} peek={text}>
          {(r) => (
            <p className="t-body text-ink-soft">
              {r.text}{" "}
              <span className="t-small text-ink-faint">
                {r.url ? (
                  <a
                    href={r.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 underline decoration-line-strong underline-offset-3 hover:text-ink"
                  >
                    {r.store}
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                ) : (
                  r.store
                )}
              </span>
            </p>
          )}
        </Group>
        <Group title="Versions and approvals" items={record} peek={(line) => `${line.name}, ${line.about}`}>
          {(line) => <OneVersion line={line} />}
        </Group>
      </div>
    </section>
  );
}

/** What the person wrote about a line of the plan; the last word counts. */
const answersIn = (chat: readonly ChatEntry[]): ReadonlyMap<string, string> =>
  new Map(chat.flatMap((e) => (e.kind === "text" && e.from === "you" && e.about ? [[e.about, e.text]] : [])));

const Question = ({ confirm, answer }: { confirm: Confirm; answer: string | undefined }) => {
  const { readOnly } = usePage();
  const ask = useDesk((s) => s.ask);
  return (
    <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1">
        <p className="t-mark text-ink-soft">{confirm.about}</p>
        <p className="t-body">{confirm.text}</p>
        {answer && (
          <p className="t-body mt-0.5 flex gap-1.5 text-ok-ink">
            <Check className="mt-1 h-4 w-4 shrink-0" strokeWidth={2.6} aria-hidden="true" />
            <span className="sr-only">You said: </span>
            <span className="min-w-0 break-words">{answer}</span>
          </p>
        )}
      </div>
      {!readOnly && (
        <Button size="sm" look="quiet" className="-mr-2 shrink-0" onClick={() => ask(confirm.text)}>
          {answer ? "Change" : "Answer"}
          <span className="sr-only">: {confirm.about}</span>
        </Button>
      )}
    </div>
  );
};

const RISK: Record<Risk["level"], { icon: typeof Info; look: string; says: string }> = {
  blocker: { icon: CircleAlert, look: "text-bad-ink", says: "Stops the build: " },
  warning: { icon: TriangleAlert, look: "text-warn-ink", says: "Watch out: " },
  note: { icon: Info, look: "text-ink-faint", says: "" },
};
const LEVELS: readonly Risk["level"][] = ["blocker", "warning", "note"];

/** The worst first. */
const sorted = (risks: readonly Risk[]) =>
  [...risks].sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level));

const OneRisk = ({ risk }: { risk: Risk }) => {
  const { icon: Icon, look, says } = RISK[risk.level];
  return (
    <p className="t-body flex gap-2.5 text-ink-soft">
      <Icon className={`mt-1 h-4 w-4 shrink-0 ${look}`} aria-hidden="true" />
      <span>
        {says && <span className="sr-only">{says}</span>}
        {risk.text}
      </span>
    </p>
  );
};

/** One version of a document: when, its fingerprint, and whether this very one was approved. */
const OneVersion = ({ line }: { line: RecordLine }) => (
  <div>
    <p className="flex items-center gap-2">
      <span className="t-label">{line.name}</span>
      {line.approved && (
        <Tag tone="ok" icon={Check}>
          Approved {whenText(line.approved.at)}
        </Tag>
      )}
    </p>
    <p className="t-body text-ink-soft">{line.about}</p>
    <p className="t-small tabular text-ink-faint">
      {whenText(line.at)} · Fingerprint <span className="font-mono">{shortHash(line.hash)}</span>
    </p>
  </div>
);
