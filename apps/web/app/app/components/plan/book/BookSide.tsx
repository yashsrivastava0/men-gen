import { useStudio } from "~/session/session";
import type { PlanDoc } from "~/session/types";
import { count } from "~/session/wording";

/** Beside the page of the second yes: what the yes means. */
export function BookSide({ doc }: { doc: PlanDoc }) {
  const approved = useStudio((s) => Boolean(s.approvals.plan));
  const book = doc.book;
  if (!book) return null;
  const asks = [
    book.looks.length > 1 ? "pick a look" : "",
    book.offers.length > 0 ? `take or leave ${count(book.offers.length, "offer")}` : "",
    book.points.length > 0 ? `answer ${count(book.points.length, "question")} if you like` : "",
  ].filter(Boolean);
  return (
    <section aria-labelledby="before">
      <h2 id="before" className="t-lead">
        {approved ? "What you approved" : "What you approve"}
      </h2>
      <p className="t-body mt-1 text-ink-soft">{doc.summary}</p>
      <p className="t-body mt-2 text-ink-soft">
        {approved
          ? "The look and the plan are saved. A later change starts a new version."
          : `${asks.length > 0 ? `On your page you can ${asks.join(", ")}. ` : ""}Nothing is built before you say yes.`}
      </p>
    </section>
  );
}
