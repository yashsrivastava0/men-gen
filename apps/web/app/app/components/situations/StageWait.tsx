import { useEffect, useState } from "react";
import { usePage } from "~/components/studio/desk";
import { useOnline } from "~/lib/online";
import { STEP_LABEL } from "~/session/wording";

/**
 * While a step's code is on its way (a moment, once): an empty sheet, not a spinner. When it takes long,
 * the sheet says why.
 */
export function StageWait() {
  const { step } = usePage();
  const online = useOnline();
  const [long, setLong] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setLong(true), 2500);
    return () => window.clearTimeout(id);
  }, []);
  const told = long || !online;
  return (
    <div
      className={`paper sheet absolute inset-3 grid place-items-center p-6 md:inset-4 ${told ? "" : "opacity-70"}`}
    >
      {told && (
        <div role="status" className="max-w-[380px]">
          <p className="t-head">{online ? `${STEP_LABEL[step]} is still loading` : "You are offline"}</p>
          <p className="t-body mt-1.5 text-pretty text-ink-soft">
            {online
              ? "The connection is slow. Your project is saved."
              : `${STEP_LABEL[step]} was not loaded yet. It opens by itself when you are back online. Your project is saved.`}
          </p>
        </div>
      )}
    </div>
  );
}
