import { MessageCircle } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { type RefObject, useEffect, useState } from "react";
import { buttonClass } from "~/components/ui/Button";
import { useMedia } from "~/lib/media";
import { SPRING, TIME } from "~/lib/motion";

/** Longer than this is a whole part of the document; the first words name it well enough. */
const MOST = 160;

interface Marked {
  words: string;
  x: number;
  y: number;
}

/**
 * "Ask about this", right where someone marked words in the document. With a finger it comes under the
 * words, because the phone's own menu opens above them. Every line has the same button when it is
 * opened, for the keyboard.
 */
export function MarkedWords({
  page,
  onAsk,
}: {
  /** The document. The button is placed inside it, so it scrolls along with the words. */
  page: RefObject<HTMLElement | null>;
  onAsk: (words: string) => void;
}) {
  const touch = useMedia("(pointer: coarse)");
  const [marked, setMarked] = useState<Marked | null>(null);

  useEffect(() => {
    let pressing = false;
    const read = () => {
      const root = page.current;
      const selection = window.getSelection();
      if (!root || !selection || selection.isCollapsed || selection.rangeCount === 0) return setMarked(null);
      const range = selection.getRangeAt(0);
      const words = selection.toString().replace(/\s+/g, " ").trim();
      if (words.length < 2 || !root.contains(range.commonAncestorContainer)) return setMarked(null);
      const lines = range.getClientRects();
      const at = (touch ? lines[lines.length - 1] : lines[0]) ?? range.getBoundingClientRect();
      const box = root.getBoundingClientRect();
      const x = Math.min(Math.max(at.left + at.width / 2 - box.left, 84), box.width - 84);
      setMarked({
        words: words.length > MOST ? `${words.slice(0, MOST).trimEnd()}…` : words,
        x,
        y: touch ? at.bottom - box.top + 14 : at.top - box.top - 44,
      });
    };
    const down = () => {
      pressing = true;
    };
    // the selection is final a moment after the button is let go
    const up = () => {
      pressing = false;
      requestAnimationFrame(read);
    };
    const change = () => {
      if (!pressing || touch) read();
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("pointerup", up);
    document.addEventListener("selectionchange", change);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("pointerup", up);
      document.removeEventListener("selectionchange", change);
    };
  }, [page, touch]);

  return (
    <AnimatePresence>
      {marked && (
        <motion.div
          key="ask"
          data-marked-words
          className="absolute top-0 left-0 z-30"
          style={{ x: marked.x, y: marked.y }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: TIME.quick } }}
          transition={SPRING.snap}
        >
          <button
            type="button"
            // pressing it must not clear the words it is about
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => {
              onAsk(marked.words);
              window.getSelection()?.removeAllRanges();
              setMarked(null);
            }}
            className={buttonClass(
              "paper",
              "sm",
              "-translate-x-1/2 border-transparent shadow-[var(--paper-lift)] max-md:h-11",
            )}
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" /> Ask about this
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
