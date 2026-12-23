import { useEffect, useState } from "react";
import { Code } from "~/components/code/Code";
import { languageOf } from "~/components/code/language";
import phoneSource from "~/components/phone/Phone.tsx?raw";
import { pieces } from "~/session/director";

/**
 * The code view on its own, for looking at it while working on it (not in the built site):
 * /dev/code?speed=300 writes a real file at that many characters a second, ?speed=0 shows it whole,
 * &from=4000 begins after that many characters, &w=640 sets the width.
 */
export default function DevCode() {
  const [q] = useState(() => new URLSearchParams(window.location.search));
  const speed = Number(q.get("speed") ?? 300);
  const path = q.get("path") ?? "components/phone/Phone.tsx";
  const [text, setText] = useState(() =>
    speed ? phoneSource.slice(0, Number(q.get("from") ?? 0)) : phoneSource,
  );
  useEffect(() => {
    if (!speed) return;
    const rest = pieces(phoneSource.slice(Number(q.get("from") ?? 0)));
    let i = 0;
    const id = window.setInterval(() => {
      const next = rest.slice(i, i + 3).join("");
      i += 3;
      setText((t) => t + next);
      if (i >= rest.length) window.clearInterval(id);
    }, 42_000 / speed);
    return () => window.clearInterval(id);
  }, [q, speed]);
  return (
    <main
      className="grid h-dvh place-items-center p-6"
      data-tone=""
      style={{ "--tone-fill": "#1f6f54" } as never}
    >
      <div className="h-full overflow-hidden rounded-[18px]" style={{ width: Number(q.get("w") ?? 900) }}>
        <Code
          path={path}
          language={languageOf(path)}
          text={text}
          writing={speed > 0 && text.length < phoneSource.length}
        />
      </div>
    </main>
  );
}
