import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Phone } from "~/components/phone/Phone";
import { ScreenTile } from "~/components/phone/ScreenTile";
import type { PreviewModel, PreviewScreen } from "~/components/phone/types";
import { WebWindow } from "~/components/phone/WebWindow";
import { CARDS, loadRecording } from "~/demo/recordings";
import type { Recording } from "~/demo/recordings/types";
import { firstModel, sketchScreen } from "~/lib/screenSketch";
import { SCREEN_PATTERNS } from "~/session/types";

/**
 * Development only (routes.ts leaves it out of the real site). Every drawn screen of a recorded example,
 * as a phone and as a map tile: `/dev/drawings?example=table-ordering`, `&w=300` for bigger phones.
 * `?patterns=1` shows how each of the 17 screen patterns is sketched when there is no drawing;
 * `&dark=1` and `&round=0|2` show another look.
 */
export default function Drawings() {
  const [params] = useSearchParams();
  const slug = params.get("example") ?? CARDS[0]?.slug ?? "";
  const width = Number(params.get("w")) || 220;
  const patterns = params.get("patterns") === "1";
  const [recording, setRecording] = useState<Recording | null>(null);
  useEffect(() => {
    let gone = false;
    setRecording(null);
    void loadRecording(slug).then((r) => {
      if (!gone) setRecording(r);
    });
    return () => {
      gone = true;
    };
  }, [slug]);

  const model = useMemo<PreviewModel | null>(() => {
    const base = patterns ? firstModel("Riverside Clinic") : recording?.drawing.preview;
    if (!base) return null;
    const round = params.get("round");
    const look = {
      dark: params.get("dark") === "1",
      ...(round ? { round: Number(round) as 0 | 1 | 2 } : {}),
    };
    return { ...base, look };
  }, [patterns, recording, params]);
  const screens: PreviewScreen[] = patterns
    ? SCREEN_PATTERNS.map((pattern) =>
        sketchScreen({ id: pattern, name: `${pattern[0]?.toUpperCase()}${pattern.slice(1)}`, pattern }),
      )
    : (model?.screens ?? []);

  return (
    <main className="min-h-dvh bg-[#eef3f7] p-6 text-[#10283a]">
      <nav className="flex flex-wrap gap-4 text-[14px] font-[600]">
        {CARDS.map((c) => (
          <Link
            key={c.slug}
            to={`?example=${c.slug}`}
            className={!patterns && c.slug === slug ? "underline underline-offset-4" : ""}
          >
            {c.title}
          </Link>
        ))}
        <Link to="?patterns=1" className={patterns ? "underline underline-offset-4" : ""}>
          The 17 patterns
        </Link>
      </nav>
      {model && (
        <div data-ready="">
          <ul className="mt-6 flex flex-wrap gap-8">
            {screens.map((s) => (
              <li key={s.id} style={{ width }}>
                <Phone model={{ ...model, screens: [s] }} screenId={s.id} still className="w-full" />
                <p className="mt-2 text-center text-[13px] font-[600]">
                  {s.name} <span className="font-[450] opacity-70">({s.id})</span>
                </p>
              </li>
            ))}
          </ul>
          <ul className="mt-10 flex flex-wrap gap-4">
            {screens.map((s) => (
              <li key={s.id} className="w-[104px]">
                <ScreenTile screen={s} model={model} className="rounded-[10px]" />
              </li>
            ))}
            {screens.map((s) => (
              <li key={`web-${s.id}`} className="w-[180px]">
                <ScreenTile screen={s} model={model} kind="web" className="rounded-[8px]" />
              </li>
            ))}
          </ul>
          <ul className="mt-10 grid grid-cols-2 gap-8">
            {screens.slice(0, 6).map((s) => (
              <li key={`page-${s.id}`}>
                <WebWindow model={model} screen={s} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </main>
  );
}
