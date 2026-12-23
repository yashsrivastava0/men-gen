import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import { SOURCE_ICON } from "~/components/ui/bits";
import type { Source } from "~/session/types";
import { SOURCE_LABEL } from "~/session/wording";

/** How many lines came from where. Picking one leaves only those lines: "show me what you assumed". */
export function Sources({
  counts,
  only,
  onOnly,
}: {
  counts: readonly { source: Source; lines: number }[];
  only: Source | null;
  onOnly: (source: Source | null) => void;
}) {
  return (
    <ToggleGroup
      aria-label="Show only the lines that came from"
      value={only ? [only] : []}
      onValueChange={(next) => onOnly((next[0] as Source | undefined) ?? null)}
      // on a narrow sheet they stay on one line that scrolls sideways
      className="scrollbar-none -mx-6 flex gap-x-1 overflow-x-auto px-3.5 @min-[560px]/doc:mx-0 @min-[560px]/doc:-ml-2.5 @min-[560px]/doc:flex-wrap @min-[560px]/doc:overflow-visible @min-[560px]/doc:px-0"
    >
      {counts.map(({ source, lines }) => {
        const Icon = SOURCE_ICON[source];
        return (
          <Toggle
            key={source}
            value={source}
            className="t-small flex h-8 shrink-0 items-center gap-1.5 rounded-full px-2.5 whitespace-nowrap text-ink-soft transition-[background-color,color,box-shadow] duration-200 hover:bg-hover hover:text-ink focus-visible:rounded-full data-[pressed]:bg-tone-tint data-[pressed]:text-tone-ink data-[pressed]:shadow-[inset_0_0_0_1px_var(--tone-rim)] max-md:h-11"
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {SOURCE_LABEL[source]}
            <span className="tabular font-[640] text-ink">{lines}</span>
          </Toggle>
        );
      })}
    </ToggleGroup>
  );
}
