import { ArrowRight, ChevronRight, CircleCheckBig, Database, FileText, Users } from "lucide-react";
import { Link } from "react-router";
import { Phone } from "~/components/phone/Phone";
import type { Approval } from "~/demo/projects";
import type { Scenario } from "~/demo/types";
import type { PlanDoc } from "~/demo/workspace";
import { cn } from "~/lib/cn";
import { Chip, formatWhen, ui, VersionHash } from "./bits";

/** The Plan view of APP_SPEC.md (Gate 2 approves exactly this), with the hand-off on top once sent. */
export function PlanView({
  doc,
  scenario,
  title,
  hash,
  approval,
  handedOff,
}: {
  doc: PlanDoc;
  scenario: Scenario;
  title: string;
  hash: string | null;
  approval?: Approval;
  handedOff: boolean;
}) {
  return (
    <article
      aria-label="Plan"
      className="@container mx-auto flex w-full max-w-[880px] flex-col gap-8 px-5 py-6 sm:px-9 sm:py-8"
    >
      {handedOff && approval && <HandoffBanner approval={approval} firstStep={doc.buildOrder[0]} />}

      <header className="flex flex-col gap-3">
        <p className={ui.eyebrow}>Plan</p>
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
        <p className="max-w-[62ch] text-[17px] leading-relaxed text-[var(--ink-soft)] text-pretty">
          {doc.summary}
        </p>
      </header>

      <dl className="grid grid-cols-2 gap-2 @xl:grid-cols-4">
        {(
          [
            ["Areas", doc.counts.areas],
            ["Screens", doc.counts.screens],
            ["Journeys", doc.counts.journeys],
            ["Kinds of data", doc.counts.data],
          ] as const
        ).map(([label, n]) => (
          <div key={label} className={cn(ui.card, "px-4 py-3")}>
            <dt className="text-[13px] font-[560] text-[var(--ink-soft)]">{label}</dt>
            <dd className="tabular text-[28px] leading-tight font-[700] tracking-[-0.03em]">{n}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="plan-areas" className="flex flex-col gap-3">
        <h3 id="plan-areas" className="text-[17px] font-[680] tracking-[-0.02em] text-balance">
          Areas and screens
        </h3>
        {doc.areas.map((area, ai) => {
          const previews = area.screens.filter((s) => s.preview);
          return (
            <section key={area.id} aria-label={area.name} className={cn(ui.card, "p-4 sm:p-5")}>
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-[17px] font-[680] tracking-[-0.015em]">{area.name}</h4>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--hairline)] px-2.5 py-0.5 text-[12px] font-[600] text-[var(--ink-soft)]">
                  <Users className="h-3 w-3" strokeWidth={2.2} /> {area.who}
                </span>
                <span className="tabular ml-auto text-[13px] text-[var(--ink-faint)]">
                  {area.screens.length} screens
                </span>
              </div>
              <div className="mt-3 flex flex-col gap-4 @2xl:flex-row">
                <ol className="flex min-w-0 flex-1 flex-col gap-1">
                  {area.screens.map((s, si) => (
                    <li key={s.id} className="flex gap-3 rounded-xl px-1 py-1.5">
                      <span className="tabular w-7 shrink-0 pt-px text-[13px] font-[600] text-[var(--ink-faint)]">
                        {ai + 1}.{si + 1}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[15px] font-[600]">{s.name}</span>
                        <span className="block text-[13px] text-[var(--ink-soft)]">{s.purpose}</span>
                      </span>
                    </li>
                  ))}
                </ol>
                {previews.length > 0 && (
                  <div className="flex shrink-0 flex-wrap gap-4">
                    {previews.map((s) => (
                      <figure key={s.id} className="flex flex-col items-center gap-2">
                        <Phone
                          model={scenario.preview}
                          screenId={s.preview}
                          className="h-[230px]"
                          label={`Example ${s.name} screen`}
                        />
                        <figcaption className="text-[13px] font-[600] text-[var(--ink-soft)]">
                          {s.name}
                        </figcaption>
                      </figure>
                    ))}
                  </div>
                )}
              </div>
            </section>
          );
        })}
      </section>

      <section aria-labelledby="plan-journeys" className="flex flex-col gap-3">
        <h3 id="plan-journeys" className="text-[17px] font-[680] tracking-[-0.02em] text-balance">
          Journeys
        </h3>
        {doc.journeys.map((j) => (
          <div key={j.name} className={cn(ui.card, "px-4 py-3")}>
            <p className="text-[15px] font-[640] text-pretty">{j.name}</p>
            <ol
              className="mt-2 flex flex-wrap items-center gap-y-2"
              aria-label={`${j.name}, ${j.steps.length} steps`}
            >
              {j.steps.map((step, i) => (
                <li key={`${step}-${i}`} className="flex items-center">
                  {i > 0 && (
                    <ChevronRight className="mx-0.5 h-4 w-4 text-[var(--ink-faint)]" aria-hidden="true" />
                  )}
                  <span className="rounded-full bg-[var(--glass-strong)] px-3 py-1 text-[13px] font-[560] shadow-[0_1px_2px_rgb(0_0_0/0.06)]">
                    {step}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </section>

      <section aria-labelledby="plan-data" className="flex flex-col gap-3">
        <h3 id="plan-data" className="text-[17px] font-[680] tracking-[-0.02em] text-balance">
          The data it keeps
        </h3>
        <div className="grid gap-2 @lg:grid-cols-2">
          {doc.data.map((d) => (
            <div key={d.name} className={cn(ui.card, "px-4 py-3")}>
              <p className="flex items-center gap-2 text-[15px] font-[640] text-pretty">
                <Database className="h-4 w-4 text-[var(--ink-soft)]" strokeWidth={2} /> {d.name}
              </p>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {d.fields.map((f) => (
                  <li
                    key={f}
                    className="rounded-md bg-[var(--hairline)] px-2 py-0.5 text-[13px] text-[var(--ink-soft)]"
                  >
                    {f}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="plan-order" className="flex flex-col gap-3">
        <h3 id="plan-order" className="text-[17px] font-[680] tracking-[-0.02em] text-balance">
          Build order
        </h3>
        <ol className="flex flex-col">
          {doc.buildOrder.map((step, i) => (
            <li key={step} className="relative flex gap-4 pb-4 last:pb-0">
              {i < doc.buildOrder.length - 1 && (
                <span
                  className="absolute top-8 bottom-0 left-[15px] w-px bg-[var(--hairline)]"
                  aria-hidden="true"
                />
              )}
              <span className="tabular grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--ink)] text-[13px] font-[700] text-[var(--glass-strong)]">
                {i + 1}
              </span>
              <span className="pt-1 text-[15px] font-[560]">{step}</span>
            </li>
          ))}
        </ol>
      </section>

      {(doc.confirmed.length > 0 || doc.notes.length > 0) && (
        <section aria-labelledby="plan-decided" className="flex flex-col gap-2">
          <h3 id="plan-decided" className="text-[17px] font-[680] tracking-[-0.02em] text-balance">
            Decided with you after the Brief
          </h3>
          <ul className="flex flex-col gap-2">
            {doc.confirmed.map((c) => (
              <li key={c.text} className={cn(ui.card, "px-4 py-2.5 text-[15px] leading-snug")}>
                <span className="text-[var(--ink-soft)]">{c.text}</span>{" "}
                <span className="font-[640]">{c.choice}</span>
              </li>
            ))}
            {doc.notes.map((n, i) => (
              <li key={i} className={cn(ui.card, "px-4 py-2.5 text-[15px] leading-snug whitespace-pre-wrap")}>
                {n}
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}

function HandoffBanner({ approval, firstStep }: { approval: Approval; firstStep?: string }) {
  return (
    <section
      aria-label="Handed off"
      className="flex flex-col gap-5 rounded-[22px] border border-[var(--hairline)] bg-[var(--glass-strong)] p-5 shadow-[0_18px_40px_-24px_var(--glass-shade)] sm:p-7"
    >
      <div className="flex items-start gap-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-ok/16">
          <CircleCheckBig className="h-6 w-6 text-ok" strokeWidth={2.2} />
        </span>
        <div>
          <h2 className="text-[22px] leading-tight font-[700] tracking-[-0.03em] text-balance">
            Plan approved and sent to the builder
          </h2>
          <p className="mt-1 text-[15px] text-[var(--ink-soft)] text-pretty">
            Approved {formatWhen(approval.at)}. This version can no longer change.
          </p>
        </div>
      </div>
      <div className="flex items-center gap-3 rounded-2xl border border-[var(--hairline)] bg-[var(--field)] p-3.5">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-[var(--hairline)]">
          <FileText className="h-5 w-5" strokeWidth={1.9} />
        </span>
        <div className="min-w-0">
          <p className="font-mono text-[15px] font-[600] text-pretty">APP_SPEC.md</p>
          <VersionHash version={approval.version} hash={approval.hash} />
        </div>
      </div>
      <div>
        <h3 className="text-[15px] font-[680] text-balance">What happens next</h3>
        <ol className="mt-2 flex flex-col gap-1.5 text-[15px] leading-snug">
          <li className="flex gap-2.5">
            <span className="tabular font-[700] text-[var(--ink-faint)]">1</span>
            The builder reads APP_SPEC.md and starts with the first step
            {firstStep ? `: ${firstStep.toLowerCase()}` : ""}.
          </li>
          <li className="flex gap-2.5">
            <span className="tabular font-[700] text-[var(--ink-faint)]">2</span>
            It follows the build order; nothing outside the approved plan is added.
          </li>
          <li className="flex gap-2.5">
            <span className="tabular font-[700] text-[var(--ink-faint)]">3</span>
            Any change from now on makes a new version of the plan, and you approve it again.
          </li>
        </ol>
      </div>
      <div>
        <Link to="/app" className={cn(ui.coral, "pr-2")}>
          Back to your projects
          <span className="grid h-7 w-7 place-items-center rounded-full bg-white/25">
            <ArrowRight className="h-4 w-4" strokeWidth={2.4} />
          </span>
        </Link>
      </div>
    </section>
  );
}
