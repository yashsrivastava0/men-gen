import { ArrowRight } from "lucide-react";
import type { CSSProperties } from "react";
import { Link } from "react-router";
import { Phone } from "~/components/phone/Phone";
import type { PreviewModel } from "~/components/phone/types";
import { WebWindow } from "~/components/phone/WebWindow";
import { buttonClass } from "~/components/ui/buttonClass";
import { cardOf } from "~/demo/recordings";
import type { RecordingCard } from "~/demo/recordings/types";
import { count, SIZES } from "~/session/wording";
import { type AppFact, EXAMPLES, type ExampleFacts } from "./facts";

/**
 * Three real examples, and how large each is can be seen before it is read: a studio is one phone, a market
 * is the four phones of its four kinds of people, a freight company is a desk of portals with a driver's
 * phone in front. Each stands in its app's own colour, and the last one takes the whole row.
 */
export function Examples() {
  return (
    <section id="examples" aria-labelledby="examples-title" className="examples scroll-mt-16">
      <h2 id="examples-title" className="section-title display on-sky">
        A small, a medium and a large app
      </h2>
      <ul className="examples-list">
        {EXAMPLES.map((facts) => {
          const card = cardOf(facts.slug);
          return card && <Example key={facts.slug} facts={facts} card={card} />;
        })}
      </ul>
    </section>
  );
}

/** The first words of what the person typed: whole sentences, about as long as a tweet. */
export function opening(idea: string, most = 190): string {
  const sentences = idea.match(/[^.!?]+[.!?]+/g) ?? [idea];
  let text = "";
  for (const s of sentences) {
    if (text && text.length + s.length > most) break;
    text += s;
  }
  return text.trim();
}

function Example({ facts, card }: { facts: ExampleFacts; card: RecordingCard }) {
  const { slug, title, about, idea, size, origin } = card;
  const apps = facts.apps.length;
  return (
    <li
      data-size={size}
      data-tone=""
      style={{ "--tone": card.drawing.preview.accent } as CSSProperties}
      className="example paper sheet"
    >
      <div className="example-words">
        <p className="t-label text-tone-ink">{SIZES[size].label}</p>
        <h3 className="t-page mt-1">{title}</h3>
        <p className="t-body mt-0.5 text-ink-soft">{about}</p>
        <blockquote className="t-body mt-4 text-pretty">“{opening(idea)}”</blockquote>
        <ul className="example-numbers tabular">
          <Fact n={facts.questions} what={facts.questions === 1 ? "question" : "questions"} />
          <Fact n={facts.screens} what={facts.later ? `screens first, ${facts.later} later` : "screens"} />
          <Fact n={facts.pages} what="web pages read" />
        </ul>
        <div className="mt-5">
          <Link to={`/examples/${slug}`} className={buttonClass("tone")}>
            Look through {title}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <p className="t-small mt-4 text-pretty text-ink-faint">{origin.note}</p>
      </div>
      <div className="example-stage">
        <p className="sr-only">
          {count(apps, "app")}: {facts.apps.map((a) => a.name).join(", ")}.
        </p>
        <Cast apps={facts.apps} model={card.drawing.preview} />
      </div>
    </li>
  );
}

const Fact = ({ n, what }: { n: number; what: string }) => (
  <li>
    <b>{n}</b> {what}
  </li>
);

/** Everyone who gets an app, side by side: portals at the back, phones in front. */
function Cast({ apps, model }: { apps: readonly AppFact[]; model: PreviewModel }) {
  const webs = apps.filter((a) => a.kind === "web");
  const phones = apps.filter((a) => a.kind === "phone");
  return (
    <div aria-hidden="true" className="cast">
      {webs.length > 0 && (
        <div className="cast-webs">
          {webs.map((a) => (
            <div key={a.id} className="cast-web">
              <WebWindow model={model} screen={a.screen} address={a.name} />
            </div>
          ))}
        </div>
      )}
      <div className="cast-phones">
        {phones.map((a) => (
          <div key={a.id} className="cast-phone">
            <Phone model={{ ...model, screens: [a.screen] }} still className="w-full" />
            {apps.length > 1 && <span className="cast-name">{a.name}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}
