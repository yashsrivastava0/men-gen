import { Menu as MenuIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router";
import { Logo } from "~/components/brand/Logo";
import { cn } from "~/lib/cn";
import { useUi } from "~/state/ui";
import { SceneControls } from "./SceneControls";

const LINKS = [
  { href: "/#how", label: "How it works" },
  { href: "/#examples", label: "Examples" },
  { href: "/#companies", label: "For companies" },
];

/** True once the page has scrolled a little (the bar then needs a denser tint). */
function useScrolled(threshold = 8): boolean {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > threshold);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [threshold]);
  return scrolled;
}

/**
 * The menu of the public pages, as in ChatGPT's V3 (#menu): a wide glass pill with the folded-M
 * brand, the section links spread across the middle (Sign in last), then a thin rule and the
 * sun, moon and pause buttons. Sized on V3's 1600 × 900 design on wide windows
 * (app/styles/public.css); on phones the links fold into a small menu, and where the way to their
 * projects (or in) has no room beside the buttons, it goes there too. Once the page scrolls a
 * denser tint fades in under it, so the sections passing beneath never show through its words.
 */
export function TopNav({ className }: { className?: string }) {
  const signedIn = useUi((s) => s.signedIn);
  const onSignIn = useLocation().pathname.startsWith("/sign-in");
  const scrolled = useScrolled();
  const way = signedIn
    ? { to: "/app", label: "My projects" }
    : onSignIn
      ? null
      : { to: "/sign-in", label: "Sign in" };
  const account = way && (
    <NavLink to={way.to} className="site-link">
      {way.label}
    </NavLink>
  );
  return (
    <header className={cn("site-menu-wrap", className)}>
      <nav aria-label="Main" data-scrolled={scrolled || undefined} className="site-menu glass">
        <span aria-hidden="true" className="site-menu-tint" />
        <Link to="/" className="site-brand" aria-label="Mobigen home">
          <Logo />
        </Link>
        <ul className="site-links">
          {LINKS.map((l) => (
            <li key={l.href}>
              <a href={l.href} className="site-link">
                {l.label}
              </a>
            </li>
          ))}
          {account && <li>{account}</li>}
        </ul>
        <div className="site-menu-end" data-account={signedIn ? "in" : "out"}>
          <SectionMenu way={way} />
          <span className="site-account-compact">{account}</span>
          <SceneControls />
        </div>
      </nav>
    </header>
  );
}

/**
 * On phones the section links live in a small menu (they do not fit in the bar). It is the browser's own
 * popover: Escape and a tap outside close it, and the homepage loads no script for it.
 */
function SectionMenu({ way }: { way: { to: string; label: string } | null }) {
  const menu = useRef<HTMLUListElement>(null);
  return (
    <>
      <button
        type="button"
        popoverTarget="sections"
        aria-label="Sections"
        className="site-sections grid h-10 w-10 place-items-center rounded-full text-[var(--glass-text)] transition-colors hover:bg-white/20"
      >
        <MenuIcon className="h-[18px] w-[18px]" strokeWidth={1.9} />
      </button>
      <ul ref={menu} id="sections" popover="auto" className="site-sections-menu">
        {LINKS.map((l) => (
          <li key={l.href}>
            <a href={l.href} onClick={() => menu.current?.hidePopover()}>
              {l.label}
            </a>
          </li>
        ))}
        {way && (
          <li className="site-account-folded">
            <NavLink to={way.to} onClick={() => menu.current?.hidePopover()}>
              {way.label}
            </NavLink>
          </li>
        )}
      </ul>
    </>
  );
}
