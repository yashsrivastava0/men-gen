import { Undo2 } from "lucide-react";
import { useEffect, useRef } from "react";
import { Button } from "~/components/ui/Button";

/**
 * What was just deleted, in the place where it stood, with the way back. No clock runs: it stays until the page
 * is left. The focus goes to the way back, so one more Enter brings everything back.
 */
export function Gone({ text, undo, onUndo }: { text: string; undo: string; onUndo: () => void }) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => button.current?.focus({ preventScroll: true }), []);
  return (
    <div className="flex min-h-14 w-full items-center gap-3 rounded-[14px] border border-dashed border-line-strong py-1.5 pr-2 pl-4">
      <p role="status" className="t-body min-w-0 flex-1 text-ink-soft">
        {text}
      </p>
      <Button ref={button} size="sm" onClick={onUndo}>
        <Undo2 className="h-4 w-4" aria-hidden="true" /> {undo}
      </Button>
    </div>
  );
}
