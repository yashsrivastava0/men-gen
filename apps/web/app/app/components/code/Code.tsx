import { lazy, Suspense } from "react";
import { cn } from "~/lib/cn";
import type { CodeViewProps } from "./CodeView";
import { loadLanguage } from "./language";

const load = () => import("./CodeView");
const CodeView = lazy(load);

/** Loads the editor and the colours of the first files early, so nothing waits when the writing starts. */
export const warmCode = () =>
  void Promise.all([load(), loadLanguage("tsx"), loadLanguage("json")]).catch(() => {});

/** A file in the look of an editor. Until the editor is loaded, the same text stands in the same place. */
export function Code(props: CodeViewProps) {
  return (
    <Suspense
      fallback={
        <div className={cn("code-view h-full min-h-0 overflow-hidden", props.className)}>
          <pre className="code-plain">{props.text.slice(props.writing ? -2400 : 0).slice(0, 6000)}</pre>
        </div>
      }
    >
      <CodeView {...props} />
    </Suspense>
  );
}
