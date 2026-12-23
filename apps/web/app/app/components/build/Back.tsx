import { Check } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useMemo } from "react";
import { useAppModel } from "~/components/studio/desk";
import { cn } from "~/lib/cn";
import { SPRING } from "~/lib/motion";
import { useStudio } from "~/session/session";
import { tablesIn } from "./screens";

/**
 * The back of the phone while the data is built: what the app remembers (the tables, read from the
 * database file as it is written) and what it can do with it (the parts of the server). Sized in cqw, as
 * the front is.
 */
export function Back() {
  const model = useAppModel();
  const sql = useStudio((s) =>
    (s.build?.files ?? [])
      .filter((f) => f.language === "sql")
      .map((f) => f.text)
      .join("\n"),
  );
  const parts = useStudio((s) => s.build?.tasks);
  const tables = useMemo(() => tablesIn(sql), [sql]);
  return (
    <div className="phone-back" style={{ "--accent": model.accent } as object}>
      <div className="phone-back-glass">
        <div aria-hidden="true" className="phone-back-cameras">
          <i />
          <i />
          <b />
        </div>
        <p className="mt-[5.4cqw] text-[6.4cqw] leading-[1.1] font-[700] tracking-[-0.03em]">
          What {model.appName} remembers
        </p>
        <ul className="mt-[3.4cqw] columns-2 gap-[2.4cqw]">
          <AnimatePresence initial={false}>
            {tables.map((t) => (
              <motion.li
                key={t.name}
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={SPRING.settle}
                className={cn("phone-back-table", t.open && "is-open")}
              >
                <p className="text-[4.5cqw] leading-[1.2] font-[680]">{t.name}</p>
                <p className="mt-[0.8cqw] text-[3.6cqw] leading-[1.34] opacity-85">
                  {t.columns.join(", ")}
                  {t.open && "…"}
                </p>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
        <p className="mt-auto pt-[4cqw] text-[4.5cqw] font-[680]">What it can do</p>
        <ul className="mt-[1.6cqw]">
          {parts
            ?.filter((t) => t.engine === "server")
            .map((t) => (
              <li
                key={t.id}
                className={cn(
                  "flex items-center gap-[2.4cqw] py-[1.2cqw] text-[4.1cqw] font-[540] transition-opacity duration-300",
                  t.state === "waiting" && "opacity-55",
                )}
              >
                <span
                  className={cn(
                    "phone-back-mark",
                    t.state === "done" && "is-done",
                    t.state === "doing" && "is-doing",
                  )}
                >
                  {t.state === "done" && <Check className="h-[3.2cqw] w-[3.2cqw]" strokeWidth={3.4} />}
                </span>
                {t.title}
              </li>
            ))}
        </ul>
      </div>
    </div>
  );
}
