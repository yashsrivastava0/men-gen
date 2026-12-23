import { Plus, Sprout } from "lucide-react";
import { cn } from "~/lib/cn";

/** The first tile of the grid: start a new app (the one coral thing on the page). */
export function NewAppCard({ onOpen, className }: { onOpen: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        "glass glass-strong group grid h-full w-full grid-cols-[auto_1fr] items-center gap-x-4 gap-y-0.5 rounded-[var(--radius-glass)] p-4 text-left transition-transform duration-300 ease-[var(--ease-glide)] hover:-translate-y-1 sm:min-h-[300px] sm:grid-cols-1 sm:content-center sm:justify-items-center sm:gap-y-3 sm:p-6 sm:text-center",
        className,
      )}
    >
      <span className="btn-coral row-span-2 grid h-12 w-12 place-items-center rounded-full transition-transform duration-300 ease-[var(--ease-glide)] group-hover:scale-105 sm:row-span-1 sm:h-14 sm:w-14">
        <Plus className="h-6 w-6" strokeWidth={2.4} aria-hidden="true" />
      </span>
      <span className="self-end text-[17px] font-[660] tracking-[-0.02em] sm:mt-1 sm:self-auto">New app</span>
      <span className="self-start text-[15px] leading-[1.45] text-[var(--ink-soft)] sm:max-w-[26ch] sm:self-auto">
        Describe it in plain words. We'll ask a few questions, then write the plan.
      </span>
    </button>
  );
}

/** Shown instead of the grid when there are no projects. */
export function EmptyProjects({ onNew }: { onNew: () => void }) {
  return (
    <section
      aria-labelledby="empty-title"
      className="glass glass-strong mx-auto mt-10 flex max-w-[480px] flex-col items-center rounded-[var(--radius-glass)] px-6 py-10 text-center sm:px-10"
    >
      <span className="glass glass-thin grid h-14 w-14 place-items-center rounded-full">
        <Sprout className="h-6 w-6" strokeWidth={1.9} aria-hidden="true" />
      </span>
      <h2 id="empty-title" className="mt-5 text-[22px] font-[680] tracking-[-0.025em] text-balance">
        No projects yet
      </h2>
      <p className="mt-2 max-w-[36ch] text-[15px] leading-[1.5] text-[var(--ink-soft)] text-pretty">
        Describe an app and it shows up here, with the step it has reached.
      </p>
      <button
        type="button"
        onClick={onNew}
        className="btn-coral mt-6 inline-flex h-11 items-center gap-2 rounded-full pr-5 pl-4 text-[15px] font-[640]"
      >
        <Plus className="h-[18px] w-[18px]" strokeWidth={2.4} aria-hidden="true" />
        New app
      </button>
    </section>
  );
}
