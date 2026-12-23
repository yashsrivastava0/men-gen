import { type RefObject, useEffect, useState } from "react";

export interface SectionLink {
  id: string;
  title: string;
}

/** The part of a scrolling page that is being read: the last one whose heading has passed the upper third. */
export function useReading(scroller: RefObject<HTMLElement | null>, links: readonly SectionLink[]): string {
  const [here, setHere] = useState(links[0]?.id ?? "");
  useEffect(() => {
    const box = scroller.current;
    if (!box) return;
    let frame = 0;
    const read = () => {
      frame = 0;
      const line = box.getBoundingClientRect().top + box.clientHeight * 0.3;
      const atEnd = box.scrollTop > 0 && box.scrollHeight - box.scrollTop - box.clientHeight < 4;
      const passed = links.filter((l) => {
        const el = document.getElementById(l.id);
        return el !== null && (atEnd || el.getBoundingClientRect().top <= line);
      });
      setHere((passed.at(-1) ?? links[0])?.id ?? "");
    };
    const later = () => {
      frame ||= requestAnimationFrame(read);
    };
    read();
    box.addEventListener("scroll", later, { passive: true });
    const size = new ResizeObserver(later);
    size.observe(box);
    return () => {
      cancelAnimationFrame(frame);
      box.removeEventListener("scroll", later);
      size.disconnect();
    };
  }, [scroller, links]);
  return here;
}

/** Brings a part of a scrolling page to its top. The window itself never moves. */
export function goTo(box: HTMLElement | null, id: string, { still = false, gap = 24 } = {}) {
  const el = document.getElementById(id);
  if (!box || !el) return;
  const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - gap;
  box.scrollTo({ top, behavior: still ? "auto" : "smooth" });
}

/**
 * The sections of the document, following the reading. With room it is a list beside the words; without,
 * a few small marks on the edge of the paper that open into the same list: pointed at, tapped or focused.
 */
export function Sections({
  links,
  here,
  onGo,
}: {
  links: readonly SectionLink[];
  here: string;
  onGo: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <nav
      aria-label="Sections"
      data-open={open || undefined}
      className="brief-sections"
      onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setOpen(false)}
    >
      {links.length > 1 && (
        <>
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            className="brief-ticks"
            onClick={() => setOpen(true)}
            onBlur={() => setOpen(false)}
          >
            {links.map((l) => (
              <span key={l.id} data-here={l.id === here || undefined} />
            ))}
          </button>
          <ul>
            {links.map((l) => (
              <li key={l.id}>
                <button
                  type="button"
                  aria-current={l.id === here ? "true" : undefined}
                  // a finger on the list must not close it before the tap counts
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setOpen(false);
                    onGo(l.id);
                  }}
                  className="t-small flex min-h-8 w-full items-center rounded-[10px] px-3 py-1 text-left text-ink-faint transition-colors duration-200 hover:bg-hover hover:text-ink aria-[current]:font-[620] aria-[current]:text-ink max-md:min-h-11"
                >
                  {l.title}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </nav>
  );
}
