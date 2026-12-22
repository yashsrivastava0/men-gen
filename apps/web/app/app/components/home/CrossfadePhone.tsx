import { AnimatePresence, motion } from "motion/react";
import type { CSSProperties } from "react";
import { Phone } from "~/components/phone/Phone";
import type { PreviewModel } from "~/components/phone/types";
import { cn } from "~/lib/cn";
import { EASE_GLIDE } from "./motion";

/**
 * The phone, with a crossfade when what it shows changes to a different screen or app: the new
 * phone fades in over the old one, which stays fully opaque underneath, so the frame never
 * flickers. Growing the same screen (a higher `reveal`) keeps the phone and adds blocks one by one.
 * Size it with className/style (give it a height and width, or fill a sized parent).
 */
export function CrossfadePhone({
  contentKey,
  model,
  screenId,
  reveal,
  label,
  className,
  style,
}: {
  /** Changes when the screen or app changes (not when only `reveal` grows). */
  contentKey: string;
  model: PreviewModel | null;
  screenId?: string;
  reveal?: number;
  label?: string;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div className={cn("relative", className)} style={style}>
      <AnimatePresence initial={false}>
        <motion.div
          key={contentKey}
          className="absolute inset-0"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.32, ease: EASE_GLIDE } }}
          exit={{ opacity: 1, transition: { duration: 0.34 } }}
        >
          <Phone model={model} screenId={screenId} reveal={reveal} label={label} className="h-full w-full" />
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
