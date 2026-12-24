import { useSession, useStudio } from "~/session/session";

/**
 * Someone's own idea, answered with the closest recorded example: the page says that it is one, and for
 * which idea. The conversation says it at the beginning; a document has to say it wherever it is opened.
 */
export function ExampleNote() {
  const { recording } = useSession();
  const idea = useStudio((s) => s.idea).trim();
  if (!recording || !idea || idea.toLowerCase() === recording.idea.trim().toLowerCase()) return null;
  return (
    <p className="t-small mb-2 text-pretty text-ink-soft">
      <span className="font-[620] text-ink">An example, not your app yet.</span> It is the closest we have to{" "}
      <span className="break-words">“{idea.length > 90 ? `${idea.slice(0, 88).trimEnd()}…` : idea}”</span>.
    </p>
  );
}
