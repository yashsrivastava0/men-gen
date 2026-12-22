import { CircleCheckBig } from "lucide-react";
import type { Approval } from "~/demo/projects";
import type { BriefDoc } from "~/demo/workspace";
import { cn } from "~/lib/cn";
import { Chip, formatWhen, ui, VersionHash } from "./bits";

/** The plain-language Brief, as a readable document (Gate 1 approves exactly this). */
export function BriefView({
  doc,
  title,
  hash,
  approval,
}: {
  doc: BriefDoc;
  title: string;
  hash: string | null;
  approval?: Approval;
}) {
  return (
    <article
      aria-label="Brief"
      className="@container mx-auto flex w-full max-w-[780px] flex-col gap-7 px-5 py-6 sm:px-9 sm:py-8"
    >
      <header className="flex flex-col gap-3">
        <p className={ui.eyebrow}>Brief</p>
        <h2 className="text-[22px] sm:text-[28px] leading-[1.1] font-[700] tracking-[-0.03em] text-balance">
          {title}
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          {approval ? (
            <Chip tone="ok">Approved</Chip>
          ) : (
            <Chip tone="neutral">Draft · waiting for your approval</Chip>
          )}
          <VersionHash version={approval?.version ?? doc.version} hash={approval?.hash ?? hash} />
        </div>
      </header>

      {doc.assumed.length > 0 && (
        <section aria-label="We assumed" className={cn(ui.attention, "rounded-[18px] p-4 sm:p-5")}>
          <h3 className="flex items-center gap-2 text-[15px] font-[680] text-balance">
            <span className="h-2 w-2 rounded-full bg-warn" />
            We assumed {doc.assumed.length} {doc.assumed.length === 1 ? "answer" : "answers"}
          </h3>
          <p className="mt-1 text-[13px] text-[var(--ink-soft)] text-pretty">
            You let us decide these.{" "}
            {approval ? "They are part of the approved Brief." : "Tell me in the chat if one is wrong."}
          </p>
          <ul className="mt-3 flex flex-col gap-2">
            {doc.assumed.map((a) => (
              <li key={a.question} className="text-[15px] leading-snug">
                <span className="text-[var(--ink-soft)]">{a.question}</span>{" "}
                <span className="font-[620]">{a.answer}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {doc.sections.map((section) => (
        <section key={section.id} aria-labelledby={`brief-${section.id}`} className="flex flex-col gap-1">
          <h3
            id={`brief-${section.id}`}
            className="mb-1 text-[17px] font-[680] tracking-[-0.02em] text-balance"
          >
            {section.title}
          </h3>
          <dl className="flex flex-col divide-y divide-[var(--hairline)]">
            {section.rows.map((row) => (
              <div
                key={row.label}
                className="grid gap-x-6 gap-y-0.5 py-2.5 @lg:grid-cols-[170px_minmax(0,1fr)]"
              >
                <dt className="text-[13px] font-[560] text-[var(--ink-soft)]">{row.label}</dt>
                <dd className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[15px] leading-snug">
                  <span>{row.value}</span>
                  {row.assumed && <Chip tone="assumed">We assumed</Chip>}
                  {row.yours && <Chip tone="yours">Your answer</Chip>}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}

      {doc.notes.length > 0 && (
        <section aria-labelledby="brief-notes" className="flex flex-col gap-2">
          <h3 id="brief-notes" className="text-[17px] font-[680] tracking-[-0.02em] text-balance">
            Notes you added
          </h3>
          <ul className="flex flex-col gap-2">
            {doc.notes.map((n, i) => (
              <li key={i} className={cn(ui.card, "px-4 py-2.5 text-[15px] leading-snug whitespace-pre-wrap")}>
                {n}
              </li>
            ))}
          </ul>
        </section>
      )}

      <details className="group rounded-[18px] border border-[var(--hairline)] px-4 py-3">
        <summary className="cursor-pointer list-none text-[15px] font-[640] marker:hidden">
          What you told us{" "}
          <span className="font-[500] text-[var(--ink-faint)]">({doc.answers.length} answers)</span>
        </summary>
        <dl className="mt-3 flex flex-col gap-3">
          {doc.answers.map((a) => (
            <div key={a.id}>
              <dt className="text-[13px] text-[var(--ink-soft)]">{a.question}</dt>
              <dd className="text-[15px] font-[560]">
                {a.answer}
                {a.assumed && (
                  <span className="ml-2 text-[13px] font-[500] text-[var(--ink-faint)]">(we decided)</span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </details>

      {approval && (
        <p className="flex items-center gap-2 text-[13px] text-[var(--ink-soft)] text-pretty">
          <CircleCheckBig className="h-4 w-4 text-ok" strokeWidth={2.2} />
          You approved version {approval.version} on {formatWhen(approval.at)}. Approved versions never
          change.
        </p>
      )}
    </article>
  );
}
