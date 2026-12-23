import { useState } from "react";
import { useSend } from "~/session/session";
import type { SizeId } from "~/session/types";
import { SIZES } from "~/session/wording";

/** The first thing we need, before we read the idea: how big is it? */
export function SizeCard() {
  const send = useSend();
  const [picked, setPicked] = useState<SizeId | null>(null);
  return (
    <section aria-labelledby="size-title" className="border-t border-line px-5 pt-5 pb-4">
      <h2 id="size-title" className="t-question">
        How big is your app?
      </h2>
      <p className="t-small mt-1 text-ink-soft">
        It decides how much we ask. You can change your mind later.
      </p>
      <div className="mt-3 flex flex-col gap-2">
        {(Object.keys(SIZES) as SizeId[]).map((id) => {
          const s = SIZES[id];
          return (
            <button
              key={id}
              type="button"
              aria-pressed={picked === id}
              disabled={picked !== null && picked !== id}
              onClick={() => {
                setPicked(id);
                void send({ type: "choose_size", size: id });
              }}
              className="row-card flex items-center gap-4 px-4 py-3 text-left"
            >
              <span className="min-w-0 flex-1">
                <span className="t-label block">{s.label}</span>
                <span className="t-small block text-ink-soft">{s.for}</span>
              </span>
              <span className="t-small shrink-0 text-right text-ink-faint">
                <span className="block">{s.screens}</span>
                <span className="block">{s.questions}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
