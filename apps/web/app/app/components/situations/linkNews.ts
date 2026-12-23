import { useEffect, useRef, useState } from "react";
import type { Link } from "~/session/types";

export type LinkNews = "reconnecting" | "offline" | "back" | null;

/** A lost connection is told after this long; most are back before. */
const PATIENCE = 2000;
/** How long "Connected again" stays. */
const RELIEF = 3500;

/** What the top bar says about the connection: nothing, as long as nothing is lost. */
export function useLinkNews(link: Link): LinkNews {
  const [news, setNews] = useState<LinkNews>(null);
  const told = useRef(false);
  useEffect(() => {
    const later = (next: LinkNews, ms: number) => {
      const id = window.setTimeout(() => {
        told.current = next === "reconnecting";
        setNews(next);
      }, ms);
      return () => window.clearTimeout(id);
    };
    if (link === "offline") {
      told.current = true;
      setNews("offline");
      return;
    }
    // a new try does not take back what was told
    if (link !== "open") return told.current ? undefined : later("reconnecting", PATIENCE);
    if (!told.current) return setNews(null);
    told.current = false;
    setNews("back");
    return later(null, RELIEF);
  }, [link]);
  return news;
}
