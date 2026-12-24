import { ChevronDown, Undo2 } from "lucide-react";
import { useState } from "react";
import { Button } from "~/components/ui/Button";
import { whenText } from "~/components/ui/bits";
import { Pop } from "~/components/ui/Tip";
import type { BriefDoc } from "~/session/types";
import { type BriefVersion, type ChangedLine, shownBrief } from "./brief";

/** Which version this is. From the second one on it opens into what changed, when, and the way there. */
export function Versions({
  brief,
  history,
  onGo,
  onUndo,
}: {
  brief: BriefDoc;
  history: readonly BriefVersion[];
  /** Goes to a line of the document, by the id of its row. */
  onGo: (id: string) => void;
  onUndo?: () => void;
}) {
  const [open, setOpen] = useState(false);
  if (history.length < 2)
    return <span className="t-small px-2.5 text-ink-faint">Version {brief.version}</span>;
  const { sections, assumed } = shownBrief(brief);
  const lines = new Set([...sections.flatMap((s) => s.rows), ...assumed].map((line) => line.id));
  const go = (id: string) => {
    setOpen(false);
    onGo(id);
  };
  return (
    <Pop
      title="What changed"
      align="end"
      open={open}
      onOpenChange={setOpen}
      trigger={
        <button
          type="button"
          className="t-small inline-flex min-h-9 items-center gap-1 rounded-full px-2.5 text-ink-soft hover:bg-hover hover:text-ink aria-expanded:bg-hover max-md:min-h-11"
        >
          Version {brief.version}
          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      }
    >
      <ol className="scrollbar-soft -mx-1 max-h-[min(20rem,46dvh)] overflow-y-auto px-1">
        {history
          .map((v, i) => (
            <li key={v.version} className="t-small flex gap-2.5 border-t border-line py-2.5 first:border-t-0">
              <span className="tabular w-4 shrink-0 font-[620] text-ink-soft">
                <span className="sr-only">Version </span>
                {v.version}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                {v.lines.length > 0
                  ? v.lines.map((l) => (
                      <Changed key={l.id} line={l} onGo={lines.has(l.id) ? () => go(l.id) : undefined} />
                    ))
                  : v.summary || (i === 0 ? "First version" : "A line was changed")}
              </span>
              <span className="tabular shrink-0 text-ink-faint">{whenText(v.at)}</span>
            </li>
          ))
          .reverse()}
      </ol>
      {onUndo && (
        <Button size="sm" className="mt-2 max-md:h-11" onClick={onUndo}>
          <Undo2 className="h-4 w-4" aria-hidden="true" /> Undo the last change
        </Button>
      )}
    </Pop>
  );
}

/** A line that is different, what it said before, and the way to it while the Brief still has it. */
const Changed = ({ line, onGo }: { line: ChangedLine; onGo?: () => void }) => (
  <span className="block min-w-0">
    {onGo ? (
      <button
        type="button"
        onClick={onGo}
        className="-my-0.5 block min-h-6 max-w-full truncate text-left font-[560] text-tone-ink hover:underline max-md:min-h-9"
      >
        {line.text}
      </button>
    ) : (
      <span className="block truncate font-[560]">{line.text}</span>
    )}
    {line.was && <span className="line-clamp-2 text-pretty text-ink-faint">Before: {line.was}</span>}
  </span>
);
