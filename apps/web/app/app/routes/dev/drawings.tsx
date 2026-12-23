import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Phone } from "~/components/phone/Phone";
import { CARDS, loadRecording } from "~/demo/recordings";
import type { Recording } from "~/demo/recordings/types";

/**
 * Development only (routes.ts leaves it out of the real site): every drawn screen of a recorded
 * example, side by side. `/dev/drawings?example=table-ordering`, and `&w=300` for bigger phones.
 */
export default function Drawings() {
  const [params] = useSearchParams();
  const slug = params.get("example") ?? CARDS[0]?.slug ?? "";
  const width = Number(params.get("w")) || 220;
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

  return (
    <main className="min-h-dvh bg-[#eef3f7] p-6 text-[#10283a]">
      <nav className="flex flex-wrap gap-4 text-[14px] font-[600]">
        {CARDS.map((c) => (
          <Link
            key={c.slug}
            to={`?example=${c.slug}`}
            className={c.slug === slug ? "underline underline-offset-4" : ""}
          >
            {c.title}
          </Link>
        ))}
      </nav>
      {recording && (
        <ul className="mt-6 flex flex-wrap gap-8" data-ready="">
          {recording.drawing.preview.screens.map((s) => (
            <li key={s.id} style={{ width }}>
              <Phone model={recording.drawing.preview} screenId={s.id} still className="w-full" />
              <p className="mt-2 text-center text-[13px] font-[600]">
                {s.name} <span className="font-[450] opacity-70">({s.id})</span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
