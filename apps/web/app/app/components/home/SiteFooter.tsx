import { Link } from "react-router";
import { Logo } from "~/components/brand/Logo";

const LINKS = [
  { href: "/#how", label: "How it works" },
  { href: "/#examples", label: "Examples" },
  { href: "/#companies", label: "For companies" },
];

/** The small footer of the homepage. */
export function SiteFooter() {
  return (
    <footer className="px-3 pb-4 sm:px-4 sm:pb-6">
      <div className="glass glass-strong mx-auto flex max-w-[1080px] flex-col gap-5 rounded-[24px] px-6 py-6 text-[13.5px] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1.5">
          <Logo />
          <p className="text-[var(--ink-soft)]">
            AI mobile app builder. You approve the plan before anything is built.
          </p>
        </div>
        <nav aria-label="Footer" className="flex flex-col gap-3 sm:items-end">
          <ul className="flex flex-wrap gap-x-5 gap-y-2 font-[560]">
            {LINKS.map((l) => (
              <li key={l.href}>
                <a
                  href={l.href}
                  className="rounded-md text-[var(--glass-text)]/80 hover:text-[var(--glass-text)]"
                >
                  {l.label}
                </a>
              </li>
            ))}
            <li>
              <Link
                to="/sign-in"
                className="rounded-md text-[var(--glass-text)]/80 hover:text-[var(--glass-text)]"
              >
                Sign in
              </Link>
            </li>
          </ul>
          <p className="text-[12.5px] text-[var(--ink-faint)]">
            This website is a demo with example data. © 2026 Mobigen
          </p>
        </nav>
      </div>
    </footer>
  );
}
