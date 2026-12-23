import { Download } from "lucide-react";
import { type RefObject, useEffect, useRef, useState } from "react";
import { Button } from "~/components/ui/Button";
import { Stamp } from "~/components/ui/bits";
import { cn } from "~/lib/cn";
import { fileName, saveText } from "~/lib/download";
import { useStill } from "~/lib/media";
import { briefText } from "~/session/briefText";
import { useStudio } from "~/session/session";
import type { Approval, BriefDoc, PlanArea, Source } from "~/session/types";
import { briefNumbers, saysOneLine } from "./brief";
import { Sources } from "./Sources";
import type { Changes } from "./useChanges";
import { Versions } from "./Versions";

/** The head of the document: what the app is in a sentence, how big, which version, and says who. */
export function Head({
  brief,
  areas,
  scroller,
  changes,
  onGo,
  onUndo,
  counts,
  only,
  onOnly,
}: {
  brief: BriefDoc;
  areas: readonly PlanArea[];
  scroller: RefObject<HTMLElement | null>;
  changes: Changes;
  onGo: (id: string) => void;
  onUndo?: () => void;
  counts: readonly { source: Source; lines: number }[];
  only: Source | null;
  onOnly: (source: Source | null) => void;
}) {
  const approval = useStudio((s) => s.approvals.brief);
  const stamp = useStampNow(approval, scroller);
  // a sentence that was only a repeat does not come back when its line is corrected
  const [repeated] = useState(() => saysOneLine(brief));
  const save = () =>
    saveText(
      `${fileName(brief.title)}-brief-v${brief.version}.md`,
      briefText(brief, { approval, areas }),
      "text/markdown",
    );
  return (
    <header>
      {/* the stamp lies in the free corner of the paper, so only a long title has to make room */}
      <h1 className={cn("t-page text-pretty", approval && "@min-[560px]/doc:pr-52")}>{brief.title}</h1>
      <div data-arrive="">
        {!repeated && !saysOneLine(brief) && (
          <p className="t-lead mt-2.5 max-w-[60ch] font-[500] text-pretty text-ink-soft">{brief.oneLine}</p>
        )}
        {approval && stamp && (
          <Stamp
            approval={approval}
            press={stamp === "now"}
            className="mt-4 @min-[560px]/doc:absolute @min-[560px]/doc:top-4 @min-[560px]/doc:right-8 @min-[560px]/doc:mt-0"
          />
        )}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-line pt-3">
          <Numbers brief={brief} />
          <div className="-mr-3 flex items-center gap-2">
            <Versions brief={brief} changes={changes} onGo={onGo} onUndo={onUndo} />
            <Button size="sm" look="quiet" onClick={save}>
              <Download className="h-4 w-4" aria-hidden="true" /> Download
            </Button>
          </div>
        </div>
        <Sources counts={counts} only={only} onOnly={onOnly} />
      </div>
    </header>
  );
}

const Numbers = ({ brief }: { brief: BriefDoc }) => (
  <ul className="t-small flex flex-wrap gap-x-4 gap-y-0.5 text-ink-soft">
    {briefNumbers(brief).map((text) => {
      const [number, ...words] = text.split(" ");
      return (
        <li key={text}>
          <span className="tabular font-[640] text-ink">{number}</span> {words.join(" ")}
        </li>
      );
    })}
  </ul>
);

/**
 * Whether the stamp is on the paper: "before" when it was there already, "now" when it lands while the
 * person looks. The paper first goes back to its head, where the stamp belongs.
 */
function useStampNow(approval: Approval | undefined, scroller: RefObject<HTMLElement | null>) {
  const still = useStill();
  const [stamp, setStamp] = useState<"before" | "now" | null>(approval ? "before" : null);
  const known = useRef(Boolean(approval));
  useEffect(() => {
    if (!approval || known.current) return;
    known.current = true;
    const box = scroller.current;
    const far = !still && (box?.scrollTop ?? 0) > 60;
    box?.scrollTo({ top: 0, behavior: still ? "auto" : "smooth" });
    window.setTimeout(() => setStamp("now"), far ? 520 : 60);
  }, [approval, scroller, still]);
  return stamp;
}
