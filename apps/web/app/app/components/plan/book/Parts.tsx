import { type ReactNode, useId } from "react";
import { cn } from "~/lib/cn";
import type { Offer, OpenPoint } from "~/session/second-yes";
import type { Answering } from "./choice";

export function Part({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="mt-8">
      <h2 id={id} className="t-lead">
        {title}
      </h2>
      {note && <p className="t-small text-ink-faint">{note}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

export const Lines = ({ lines, className }: { lines: string[]; className?: string }) => (
  <ul className={cn("t-body row-card divide-y divide-line overflow-hidden text-ink-soft", className)}>
    {lines.map((line, i) => (
      // the same sentence can come twice, and the list never changes its order in place
      <li key={i} className="px-4 py-2.5 break-words">
        {line}
      </li>
    ))}
  </ul>
);

const AT_ONCE = 8;

/** A long list shows its beginning; the rest is one tap away, so that what waits below is not lost. */
export function LongLines({ lines }: { lines: string[] }) {
  if (lines.length <= AT_ONCE + 2) return <Lines lines={lines} />;
  return (
    <>
      <Lines lines={lines.slice(0, AT_ONCE)} />
      <details className="mt-2">
        <summary className="t-mark w-fit cursor-pointer rounded-full px-2 py-2 text-tone-ink">
          Show the other {lines.length - AT_ONCE}
        </summary>
        <Lines lines={lines.slice(AT_ONCE)} className="mt-1" />
      </details>
    </>
  );
}

export function OfferRow({
  offer,
  taken,
  open,
  onTake,
}: {
  offer: Offer;
  taken: boolean;
  open: boolean;
  onTake: (taken: boolean) => void;
}) {
  const id = useId();
  return (
    <label className={cn("flex items-start gap-3 px-4 py-3", open && "cursor-pointer")}>
      <input
        type="checkbox"
        checked={taken}
        disabled={!open}
        onChange={(e) => onTake(e.target.checked)}
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-what`}
        className="mt-1 h-4 w-4 shrink-0 accent-[var(--tone-fill)]"
      />
      <span className="min-w-0 flex-1 break-words">
        <span id={`${id}-title`} className="t-label block">
          {offer.title}
        </span>
        <span id={`${id}-what`} className="t-body block text-ink-soft">
          {offer.what}
          {offer.why && <span className="t-small block text-ink-faint">{offer.why}</span>}
          {offer.costs && <span className="t-small block text-ink-faint">It adds: {offer.costs}</span>}
        </span>
      </span>
      <span aria-hidden="true" className={cn("t-mark shrink-0", taken ? "text-tone-ink" : "text-ink-faint")}>
        {taken ? "Take it" : "Leave it"}
      </span>
    </label>
  );
}

/** One question: the ready answer is chosen, the others can be, and there is room for one's own words. */
export function Question({
  point,
  said,
  open,
  onAnswer,
}: {
  point: OpenPoint;
  said: Answering | undefined;
  open: boolean;
  onAnswer: (answer: Answering | undefined) => void;
}) {
  const id = useId();
  const own = said?.kind === "own";
  const choice = (label: ReactNode, checked: boolean, choose: () => void, note?: string) => (
    <label className={cn("flex items-start gap-2.5 py-1", open && "cursor-pointer")}>
      <input
        type="radio"
        name={id}
        checked={checked}
        disabled={!open}
        onChange={choose}
        className="mt-1 h-4 w-4 shrink-0 accent-[var(--tone-fill)]"
      />
      <span className="t-body min-w-0 break-words">
        {label}
        {note && <span className="t-small block text-ink-faint">{note}</span>}
      </span>
    </label>
  );
  return (
    <fieldset className="row-card min-w-0 px-4 py-3">
      <legend className="sr-only">{point.question}</legend>
      <p aria-hidden="true" className="t-label mb-1 break-words">
        {point.question}
      </p>
      {choice(point.standIn || "Leave it as planned", !said, () => onAnswer(undefined), "Ready answer")}
      {point.options.map((o) => (
        <div key={o.text}>
          {choice(
            o.text,
            said?.kind === "option" && said.text === o.text,
            () => onAnswer({ kind: "option", text: o.text }),
            o.changes,
          )}
        </div>
      ))}
      {choice("My own answer", own, () => onAnswer({ kind: "own", text: own ? said.text : "" }))}
      {own && (
        <textarea
          aria-label={`Your own answer to: ${point.question}`}
          value={said.text}
          disabled={!open}
          maxLength={2000}
          rows={2}
          // the radio button was just chosen: the words come next
          // biome-ignore lint/a11y/noAutofocus: only after the person asked for this field
          autoFocus
          onChange={(e) => onAnswer({ kind: "own", text: e.target.value })}
          className="t-body mt-1 block w-full resize-y rounded-[12px] border border-line-strong bg-sunk px-3 py-2"
        />
      )}
    </fieldset>
  );
}
