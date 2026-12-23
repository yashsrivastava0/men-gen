import { type RefObject, useMemo, useRef, useState } from "react";
import { useDesk, usePage } from "~/components/studio/desk";
import { useStill } from "~/lib/media";
import { useSend, useStudio } from "~/session/session";
import type { BriefDoc, BriefRow, BriefScreen, Source } from "~/session/types";
import { count, SOURCE_LABEL } from "~/session/wording";
import { AssumedLine } from "./AssumedLine";
import {
  briefHistory,
  canUndo,
  countSources,
  lineKey,
  onlyFrom,
  screensByArea,
  sharedTag,
  shownBrief,
  wasUndone,
} from "./brief";
import { Head } from "./Head";
import { Line, Words } from "./Line";
import { MarkedWords } from "./MarkedWords";
import { originsOf } from "./origins";
import { Part } from "./Part";
import { Screens } from "./Screens";
import { goTo, type SectionLink, Sections, useReading } from "./Sections";
import type { Places } from "./travel";
import { useArrivals } from "./useArrivals";

const NO_AREAS: never[] = [];

/** The Brief as a document people read, correct and approve. */
export function BriefDocument({
  brief,
  scroller,
  places,
  screen,
  onScreen,
  onPhone,
}: {
  brief: BriefDoc;
  scroller: RefObject<HTMLElement | null>;
  /** Where the answers lay while the Brief was being written; they travel into the document from there. */
  places: RefObject<Places>;
  /** The screen on the phone beside the document, when there is one (`onPhone`). */
  screen: BriefScreen | null;
  onScreen: (screen: BriefScreen | null) => void;
  onPhone: boolean;
}) {
  const { readOnly } = usePage();
  const send = useSend();
  const still = useStill();
  const approved = useStudio((s) => Boolean(s.approvals.brief));
  const versions = useStudio((s) => s.versions);
  const areas = useStudio((s) => s.plan?.outline?.areas ?? NO_AREAS);
  const told = useStudio((s) => ({ batches: s.batches, answers: s.answers, idea: s.idea }));
  const originOf = useMemo(() => originsOf(told), [told]);
  const history = useMemo(() => briefHistory(versions), [versions]);
  // what is different since the version before
  const changed = useMemo(() => new Map(history.at(-1)?.lines.map((l) => [l.id, l.was])), [history]);
  const page = useRef<HTMLElement>(null);

  const [picked, setPicked] = useState<Source | null>(null);
  const all = useMemo(() => shownBrief(brief), [brief]);
  const counts = useMemo(() => countSources(all), [all]);
  // the last line from a source can change hands while only those lines are shown
  const only = counts.find((c) => c.source === picked);
  const shown = useMemo(() => onlyFrom(all, only?.source ?? null), [all, only?.source]);
  const screenAreas = useMemo(() => screensByArea(brief.screens, areas), [brief.screens, areas]);
  const around = useArrivals(page, scroller, places, only?.source);
  const showOnly = (source: Source | null) => around(() => setPicked(source));

  const editable = !readOnly && !approved;
  const undo = editable && canUndo(versions) ? () => void send({ type: "undo" }) : undefined;
  const ask = readOnly ? undefined : useDesk.getState().ask;
  const hasNext = brief.open.length + brief.lookup.length > 0;

  const links = useMemo<SectionLink[]>(
    () => [
      ...shown.sections.map((s) => ({ id: `brief-${s.id}`, title: s.title })),
      ...(shown.assumed.length > 0 ? [{ id: "brief-assumed", title: "What we assumed" }] : []),
      ...(!only && screenAreas.length > 0 ? [{ id: "brief-screens", title: "The screens" }] : []),
      ...(!only && hasNext ? [{ id: "brief-next", title: "What comes next" }] : []),
    ],
    [shown, only, screenAreas, hasNext],
  );
  const here = useReading(scroller, links);

  const line = (row: BriefRow, shared: string | null) => (
    <Line
      key={row.id}
      id={`line-${row.id}`}
      name={lineKey(row)}
      label={row.label}
      called={row.label}
      value={row.value}
      source={row.source}
      missing={row.missing}
      origin={originOf(row)}
      note={row.note}
      tag={row.tag === shared ? undefined : row.tag}
      changed={
        editable && changed.has(row.id)
          ? { was: changed.get(row.id), undo, undone: wasUndone(versions) }
          : undefined
      }
      onSave={
        editable && row.editable ? (value) => send({ type: "edit_row", rowId: row.id, value }) : undefined
      }
      onAsk={ask}
    />
  );

  return (
    <div className="brief-doc">
      <div className="brief-frame">
        <Sections links={links} here={here} onGo={(id) => goTo(scroller.current, id, { still })} />
        <article ref={page} className="brief-page">
          <Head
            brief={brief}
            areas={areas}
            scroller={scroller}
            history={history}
            onGo={(id) => goTo(scroller.current, `line-${id}`, { still, gap: 140 })}
            onUndo={undo}
            counts={counts}
            only={only?.source ?? null}
            onOnly={showOnly}
          />
          {only && (
            <p role="status" className="t-small mt-5 text-ink-soft">
              Only the {count(only.lines, "line")} marked “{SOURCE_LABEL[only.source]}”.{" "}
              <button
                type="button"
                onClick={() => showOnly(null)}
                className="min-h-6 font-[620] text-tone-ink underline decoration-tone-rim underline-offset-3"
              >
                Show everything
              </button>
            </p>
          )}

          {shown.sections.map((s) => {
            const shared = sharedTag(s.rows);
            return (
              <Part
                key={s.id}
                id={s.id}
                title={s.title}
                all={shared}
                folds={s.folded}
                open={only !== undefined}
                lines={s.rows.length}
              >
                <dl>{s.rows.map((row) => line(row, shared))}</dl>
              </Part>
            );
          })}
          {shown.assumed.length > 0 && (
            <Part id="assumed" title="What we assumed">
              <dl>
                {shown.assumed.map((a) => (
                  <AssumedLine key={a.id} a={a} editable={editable} onAsk={ask} />
                ))}
              </dl>
            </Part>
          )}
          {!only && screenAreas.length > 0 && (
            <Part id="screens" title="The screens we have in mind" apart>
              <Screens areas={screenAreas} shown={screen} onShow={onScreen} onPhone={onPhone} />
            </Part>
          )}
          {!only && hasNext && (
            <Part id="next" title="What comes next" apart>
              <dl>
                <Later label="Still open" items={brief.open} />
                <Later label="We look up" items={brief.lookup} />
              </dl>
            </Part>
          )}
          {ask && <MarkedWords page={page} onAsk={ask} />}
        </article>
      </div>
    </div>
  );
}

const Later = ({ label, items }: { label: string; items: readonly { id: string; text: string }[] }) =>
  items.length > 0 && (
    <div className="brief-line">
      <dt className="brief-label t-body text-ink-soft">{label}</dt>
      <dd className="brief-value min-w-0">
        <Words lines={items.map((i) => i.text)} />
      </dd>
    </div>
  );
