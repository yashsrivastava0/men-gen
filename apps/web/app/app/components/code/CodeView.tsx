import { ArrowDown } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "~/lib/cn";
import { useStill } from "~/lib/media";
import type { CodeLanguage } from "~/session/types";
import { type CodeEditor, codeEditor } from "./editor";

export interface CodeViewProps {
  path: string;
  language: CodeLanguage;
  text: string;
  /** The file is being written: the end stays in view until the person scrolls away. */
  writing?: boolean;
  className?: string;
}

/**
 * One file, read only, in the look of an editor (components/code/editor.ts). It needs a height. The
 * editor behind it is large: use `Code` (Code.tsx), which loads it when it is needed.
 */
export default function CodeView({ path, language, text, writing = false, className }: CodeViewProps) {
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<CodeEditor | null>(null);
  const still = useStill();
  const [following, setFollowing] = useState(true);

  useLayoutEffect(() => {
    if (!host.current) return;
    const made = codeEditor(host.current, setFollowing);
    editor.current = made;
    return () => made.destroy();
  }, []);
  useEffect(() => {
    editor.current?.show({ path, language, text, writing }, still);
  }, [path, language, text, writing, still]);

  return (
    <div className={cn("code-view relative h-full min-h-0", className)}>
      <div ref={host} className="h-full" />
      {writing && !following && (
        <button
          type="button"
          onClick={() => editor.current?.follow()}
          className="t-mark absolute bottom-4 left-1/2 z-10 flex h-9 -translate-x-1/2 items-center gap-1.5 rounded-full bg-code-ink px-3.5 text-code shadow-[0_10px_30px_-10px_rgb(0_0_0/0.7)] hover:bg-white"
        >
          <ArrowDown className="h-4 w-4" aria-hidden="true" />
          Follow the writing
        </button>
      )}
    </div>
  );
}
