import { Circle } from "lucide-react";
import { useStudio } from "~/session/session";
import { beforeTopics } from "./board";

/**
 * Research without a topic yet: they are still being chosen, it could not start, or it was left out and the
 * plan was written without it. It says which, and what the Brief wants to know.
 */
export function Before() {
  const state = useStudio(beforeTopics);
  const wanted = useStudio((s) => s.brief?.lookup);
  const words = WORDS[state];
  return (
    <>
      <p className="t-lead mt-2 max-w-[780px] font-[500] text-pretty text-ink-soft">{words.lead}</p>
      {state === "choosing" && (
        <div className="research-now">
          <span aria-hidden="true" className="mr-3.5 grid h-10 w-10 shrink-0 place-items-center">
            <span className="absolute h-3.5 w-3.5 rounded-full bg-tone opacity-30 motion-safe:animate-ping" />
            <span className="h-2.5 w-2.5 rounded-full bg-tone" />
          </span>
          <span className="t-body text-ink-soft">Choosing the topics. The first one comes in a moment.</span>
        </div>
      )}
      {wanted && wanted.length > 0 && (
        <section aria-labelledby="research-wanted" className="mt-7">
          <h2 id="research-wanted" className="t-lead">
            {words.wanted}
          </h2>
          <ul className="mt-2 max-w-[68ch]">
            {wanted.map((w) => (
              <li key={w.id} className="t-body flex gap-3 border-t border-line py-2.5 first:border-t-0">
                <Circle className="mt-[5px] h-3.5 w-3.5 shrink-0 text-ink-faint" aria-hidden="true" />
                <span className="min-w-0 text-pretty break-words">{w.text}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

const WORDS: Record<ReturnType<typeof beforeTopics>, { lead: string; wanted: string }> = {
  choosing: {
    lead: "We look up how apps like yours work, so your plan rests on what really works.",
    wanted: "What your Brief wants to know",
  },
  not_begun: {
    lead: "Nothing has been looked up yet.",
    wanted: "What your Brief wants to know",
  },
  left_out: {
    lead: "Nothing was looked up on the web for this app. Your plan follows your Brief alone.",
    wanted: "What your Brief wanted to know",
  },
};
