import { ArrowLeft, Check } from "lucide-react";
import { useId, useState } from "react";
import { Button, IconButton } from "~/components/ui/Button";
import { cn } from "~/lib/cn";
import { cardsOf, isAnswered, ownWords, pickedIds, togglePick, withOwnWords } from "~/session/answers";
import { useProjects } from "~/session/projects";
import { useDraft, useSend, useSession, useStudio } from "~/session/session";
import type { Answer, Batch, Card } from "~/session/types";
import { questionCount } from "~/session/wording";

/**
 * One group of questions, one at a time. Picks are kept in the browser until the whole group is sent, so
 * there is no wait between questions and a refresh loses nothing. A question left blank is a skip.
 */
export function BatchCard({ batch }: { batch: Batch }) {
  const session = useSession();
  const send = useSend();
  const cards = cardsOf(batch);
  const progress = useStudio((s) => s.progress);
  const [at, setAt] = useState(() => {
    const drafts = useProjects.getState().projects[session.id]?.drafts ?? {};
    const open = cards.findIndex((c) => !isAnswered(drafts[c.id]));
    return open < 0 ? cards.length - 1 : open;
  });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const card = cards[at];
  const group = batch.groups.find((g) => g.cards.some((c) => c.id === card?.id));
  if (!card) return null;

  const submit = async (decideRest: boolean) => {
    setBusy(true);
    setProblem(null);
    const drafts = useProjects.getState().projects[session.id]?.drafts ?? {};
    const answers: Record<string, Answer> = {};
    for (const c of cards) {
      const answer = drafts[c.id];
      if (answer && isAnswered(answer)) answers[c.id] = answer;
      else answers[c.id] = { kind: decideRest ? "decide" : "skip" };
    }
    const result = await send({ type: "send_answers", batchId: batch.id, answers, decideRest });
    if (result.ok) return useProjects.getState().update(session.id, { drafts: {} });
    setProblem(result.text);
    setBusy(false);
  };
  const last = at === cards.length - 1;
  return (
    <section aria-label="Question" className="flex min-h-0 flex-col border-t border-line pt-4">
      <div className="flex items-center gap-1 px-5">
        {at > 0 && (
          <IconButton label="The question before" size={28} className="-ml-1.5" onClick={() => setAt(at - 1)}>
            <ArrowLeft className="h-4 w-4" />
          </IconButton>
        )}
        <p className="t-mark min-w-0 flex-1 truncate text-tone-ink">{group?.title}</p>
        <p className="t-small tabular shrink-0 text-ink-faint">
          {questionCount(progress.answered + at + 1, progress.about)}
        </p>
      </div>
      <div className="scrollbar-soft min-h-0 overflow-y-auto px-5 pt-1.5 pb-3">
        <Question key={card.id} card={card} />
      </div>
      {problem && (
        <p role="alert" className="t-small px-5 pb-2 text-bad-ink">
          {problem}
        </p>
      )}
      <div className="flex items-center gap-2 px-5 pb-4">
        <Button look="quiet" size="sm" className="-ml-3" disabled={busy} onClick={() => void submit(true)}>
          Decide the rest for me
        </Button>
        <Button
          look="go"
          className="ml-auto min-w-28"
          busy={busy}
          onClick={() => (last ? void submit(false) : setAt(at + 1))}
        >
          {last ? "Send answers" : "Next"}
        </Button>
      </div>
    </section>
  );
}

function Question({ card }: { card: Card }) {
  const [answer, setAnswer] = useDraft(card.id);
  const picked = pickedIds(card, answer);
  const many = card.type === "pick_many" || card.type === "rank";
  const id = useId();
  return (
    <fieldset aria-labelledby={id} lang={card.language} className="min-w-0">
      <h2 id={id} className="t-question">
        {card.question}
      </h2>
      {card.why && <p className="t-small mt-1 text-ink-soft">{card.why}</p>}
      <div className="mt-3 flex flex-col gap-2">
        {card.options.map((o) => {
          const place = picked.indexOf(o.id);
          return (
            <button
              key={o.id}
              type="button"
              aria-pressed={place >= 0}
              onClick={() => setAnswer(togglePick(card, answer, o.id))}
              className="row-card flex items-center gap-3 px-3 py-2.5 text-left"
            >
              <span
                aria-hidden="true"
                className={cn(
                  "tabular grid h-[22px] w-[22px] shrink-0 place-items-center text-[12px] font-[700]",
                  many ? "rounded-[7px]" : "rounded-full",
                  place >= 0 ? "bg-tone text-on-tone" : "shadow-[inset_0_0_0_1.5px_var(--paper-line-strong)]",
                )}
              >
                {place >= 0 &&
                  (card.type === "rank" ? place + 1 : <Check className="h-3.5 w-3.5" strokeWidth={3} />)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="t-label block">{o.label}</span>
                {o.description && <span className="t-small block text-ink-soft">{o.description}</span>}
              </span>
            </button>
          );
        })}
        {card.fields?.map((f) => (
          <label key={f.id} className="t-small text-ink-soft">
            {f.label}
            <input
              value={answer?.kind === "fields" ? (answer.values[f.id] ?? "") : ""}
              placeholder={f.placeholder}
              onChange={(e) =>
                setAnswer({
                  kind: "fields",
                  values: { ...(answer?.kind === "fields" ? answer.values : {}), [f.id]: e.target.value },
                })
              }
              className="field-box t-body mt-1 h-11 w-full rounded-[12px] px-3 text-ink outline-none"
            />
          </label>
        ))}
        {(card.allowOther || card.type === "open") && !card.fields && (
          <textarea
            rows={card.options.length > 0 ? 1 : 3}
            aria-label={card.options.length > 0 ? "Something else" : "Your answer"}
            placeholder={card.options.length > 0 ? "Something else" : (card.examples?.[0] ?? "Your answer")}
            value={ownWords(answer)}
            onChange={(e) => setAnswer(withOwnWords(card, answer, e.target.value))}
            className="field-box t-body scrollbar-soft min-h-11 w-full resize-none rounded-[14px] px-3 py-2.5 outline-none placeholder:text-ink-faint"
          />
        )}
        {card.allowDecide && (
          <button
            type="button"
            aria-pressed={answer?.kind === "decide"}
            onClick={() => setAnswer(answer?.kind === "decide" ? undefined : { kind: "decide" })}
            className="t-mark self-start rounded-full border border-line-strong px-3 py-1.5 text-ink-soft hover:bg-hover aria-pressed:border-tone-rim aria-pressed:bg-tone-tint aria-pressed:text-tone-ink"
          >
            You decide{card.decideAs ? `: ${card.decideAs}` : ""}
          </button>
        )}
      </div>
    </fieldset>
  );
}
