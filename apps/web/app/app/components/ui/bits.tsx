import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import {
  BookOpenText,
  CircleDashed,
  FileText,
  Globe,
  Lightbulb,
  type LucideIcon,
  UserRound,
} from "lucide-react";
import { motion } from "motion/react";
import type { ReactNode } from "react";
import { cn } from "~/lib/cn";
import type { Approval, Source } from "~/session/types";
import { GATE_LABEL, SOURCE_LABEL } from "~/session/wording";

const TAG_TONE = {
  plain: "bg-sunk text-ink-soft",
  line: "border border-line-strong text-ink-soft",
  tone: "bg-tone-tint text-tone-ink",
  ok: "bg-ok-tint text-ok-ink",
  warn: "bg-warn-tint text-warn-ink",
  bad: "bg-bad-tint text-bad-ink",
} as const;

/** A short mark on a line. */
export const Tag = ({
  tone = "plain",
  icon: Icon,
  children,
  className,
}: {
  tone?: keyof typeof TAG_TONE;
  icon?: LucideIcon;
  children: ReactNode;
  className?: string;
}) => (
  <span
    className={cn(
      "t-mark inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2 whitespace-nowrap",
      TAG_TONE[tone],
      className,
    )}
  >
    {Icon && <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
    {children}
  </span>
);

export const SOURCE_ICON: Record<Source, LucideIcon> = {
  you: UserRound,
  file: FileText,
  assumed: CircleDashed,
  typical: BookOpenText,
  suggested: Lightbulb,
  researched: Globe,
};

/** Where a line came from. Every line of a document says so; a quiet icon with its words. */
export const SourceMark = ({ source, className }: { source: Source; className?: string }) => {
  const Icon = SOURCE_ICON[source];
  return (
    <span className={cn("t-small inline-flex items-center gap-1 text-ink-faint", className)}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {SOURCE_LABEL[source]}
    </span>
  );
};

/** One of a few views, side by side. */
export function Segmented<T extends string>({
  label,
  value,
  onChange,
  items,
  className,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  items: readonly { id: T; label: string; icon?: LucideIcon; count?: number }[];
  className?: string;
}) {
  return (
    <ToggleGroup
      aria-label={label}
      value={[value]}
      onValueChange={(next) => {
        const picked = next[0];
        if (picked) onChange(picked as T);
      }}
      className={cn(
        "scrollbar-none flex max-w-full gap-0.5 overflow-x-auto rounded-full bg-sunk p-1",
        className,
      )}
    >
      {items.map(({ id, label: name, icon: Icon, count }) => (
        <Toggle
          key={id}
          value={id}
          className="t-mark flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 whitespace-nowrap text-ink-soft transition-[background-color,color,box-shadow] duration-200 hover:text-ink focus-visible:rounded-full data-[pressed]:bg-row data-[pressed]:text-ink data-[pressed]:shadow-[var(--paper-lift)]"
        >
          {Icon && <Icon className="h-4 w-4" aria-hidden="true" />}
          {name}
          {count !== undefined && <span className="tabular font-[500] text-ink-faint">{count}</span>}
        </Toggle>
      ))}
    </ToggleGroup>
  );
}

/** Content that folds away. Closed, nothing in it can be reached or read. */
export const Fold = ({
  open,
  children,
  className,
}: {
  open: boolean;
  children: ReactNode;
  className?: string;
}) => (
  <div
    className="grid transition-[grid-template-rows] duration-300 ease-glide"
    style={{ gridTemplateRows: open ? "1fr" : "0fr" }}
  >
    <div className={cn("min-h-0 overflow-hidden", className)} inert={!open}>
      {children}
    </div>
  </div>
);

/** How much is done, as a ring. The number next to it says the same in words. */
export function Ring({ value, size = 20, className }: { value: number; size?: number; className?: string }) {
  const r = 8;
  const round = 2 * Math.PI * r;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      aria-hidden="true"
      className={cn("shrink-0 -rotate-90", className)}
    >
      <circle cx="10" cy="10" r={r} fill="none" stroke="var(--hairline)" strokeWidth="2.6" />
      <circle
        cx="10"
        cy="10"
        r={r}
        fill="none"
        stroke="var(--tone-fill, var(--paper-focus))"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeDasharray={round}
        strokeDashoffset={round * (1 - Math.max(0, Math.min(1, value)))}
        className="transition-[stroke-dashoffset] duration-700 ease-glide"
      />
    </svg>
  );
}

/** "14:32", or "8 Nov, 14:32" when it was another day. */
export function whenText(at: number, now = Date.now()): string {
  const date = new Date(at);
  const time = date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  if (date.toDateString() === new Date(now).toDateString()) return time;
  return `${date.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}, ${time}`;
}

/** The mark an approval leaves: what, which version, when and by whom. `press` sets it down with a thud. */
export function Stamp({
  approval,
  press,
  className,
}: {
  approval: Approval;
  press?: boolean;
  className?: string;
}) {
  return (
    <motion.div
      initial={press ? { opacity: 0, scale: 1.5, rotate: -14 } : false}
      animate={{ opacity: 1, scale: 1, rotate: -4 }}
      transition={{ type: "spring", visualDuration: 0.34, bounce: 0.32 }}
      className={cn(
        "inline-flex flex-col rounded-[12px] border-2 border-current px-3.5 py-2 text-ok-ink [box-shadow:inset_0_0_0_3px_var(--paper-row),inset_0_0_0_4px_currentColor]",
        className,
      )}
    >
      <span className="text-[15px] leading-tight font-[720] tracking-[-0.01em]">
        {GATE_LABEL[approval.gate]} approved
      </span>
      <span className="tabular text-[13px] leading-tight font-[560]">
        Version {approval.version} · {whenText(approval.at)} · {approval.by}
      </span>
    </motion.div>
  );
}
