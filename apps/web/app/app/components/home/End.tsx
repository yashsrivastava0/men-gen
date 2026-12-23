import { useRef } from "react";
import { Phone } from "~/components/phone/Phone";
import { buttonClass } from "~/components/ui/buttonClass";
import { useUi } from "~/state/ui";
import { TO_IDEA } from "./motion";
import { useEvening } from "./useEvening";

/**
 * The end of the page. The phone that went through every step stands where it stood all the time, and it is
 * empty: the next app is the visitor's. Evening falls over the meadow (useEvening.ts), and there is one
 * thing to do.
 */
export function End({ onStart }: { onStart: () => void }) {
  const part = useRef<HTMLElement>(null);
  const platform = useUi((s) => s.platform);
  useEvening(part);
  return (
    <section ref={part} id="end" aria-labelledby="end-title" className="end">
      <div className="end-words">
        <h2 id="end-title">The next one is yours</h2>
        <p>Say what your app should do. You see and approve every screen before any code is written.</p>
        {/* a link, so that it leads up to the box before this part's script is there (routes/home.tsx) */}
        <a
          href={TO_IDEA}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            onStart();
          }}
          className={buttonClass("go", "lg")}
        >
          Describe your app
        </a>
      </div>
      <div aria-hidden="true" className="end-phone">
        <Phone still platform={platform} className="w-full" />
      </div>
    </section>
  );
}
