import { ChevronDown, Undo2 } from "lucide-react";
import { useState } from "react";
import { Button } from "~/components/ui/Button";
import { whenText } from "~/components/ui/bits";
import { Pop } from "~/components/ui/Tip";
import { useStudio } from "~/session/session";
import type { BriefDoc } from "~/session/types";
import { briefVersions } from "./brief";
import type { Changes } from "./useChanges";

/** Which version this is. From the second one on it opens into what changed, when, and the way there. */
export function Versions({
  brief,
  changes,
  onGo,
  onUndo,
}: {
  brief: BriefDoc;
  changes: Changes;
  /** Goes to a line of the document, by the id of its row. */
  onGo: (id: string) => void;
  onUndo?: () => void;
}) {
  const versions = briefVersions(useStudio((s) => s.versions));
  const [open, setOpen] = useState(false);
  if (versions.length < 2) return <span className="t-small text-ink-faint">Version {brief.version}</span>;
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
      <ol className="scrollbar-soft -mx-1 max-h-72 overflow-y-auto px-1">
        {[...versions].reverse().map((v) => {
          const lines = changes.lines.get(v.version) ?? [];
          return (
            <li key={v.version} className="t-small flex gap-2 border-t border-line py-2 first:border-t-0">
              <span className="tabular w-5 shrink-0 font-[620] text-ink-soft">{v.version}</span>
              <span className="min-w-0 flex-1">
                {lines.length > 0
                  ? lines.map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          onGo(l.id);
                        }}
                        className="-my-0.5 block min-h-6 max-w-full truncate text-left font-[560] text-tone-ink hover:underline"
                      >
                        {l.text}
                      </button>
                    ))
                  : v.summary || "A line was changed"}
              </span>
              <span className="tabular shrink-0 text-ink-faint">{whenText(v.at)}</span>
            </li>
          );
        })}
      </ol>
      {onUndo && (
        <Button size="sm" className="mt-2 max-md:h-11" onClick={onUndo}>
          <Undo2 className="h-4 w-4" aria-hidden="true" /> Undo the last change
        </Button>
      )}
    </Pop>
  );
}
