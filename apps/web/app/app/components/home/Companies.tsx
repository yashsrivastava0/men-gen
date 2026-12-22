import { History, LockKeyhole, ShieldCheck, UsersRound } from "lucide-react";
import { motion } from "motion/react";
import { EASE_GLIDE } from "./motion";

/** Why a company can trust it, in plain words. No customers, logos, numbers or quotes (none exist). */
const POINTS = [
  {
    icon: ShieldCheck,
    title: "Two approvals before anything is built",
    body: "You approve the brief, then the plan. Each approval is tied to one exact version, so what you approved is what goes to the builder.",
  },
  {
    icon: LockKeyhole,
    title: "Your data stays yours",
    body: "Your ideas, answers and documents are used to plan your app, and for nothing else.",
  },
  {
    icon: UsersRound,
    title: "Roles and sign-in for teams",
    body: "Everyone signs in with their own account and has a role: who describes, who reviews, who approves.",
  },
  {
    icon: History,
    title: "Every change recorded",
    body: "Each version of the brief and the plan is kept, with who changed it and when. You can always see what was agreed.",
  },
] as const;

/** Screen 3 of the brief, part three: for companies. */
export function Companies() {
  return (
    <section
      id="companies"
      aria-labelledby="companies-title"
      className="scroll-mt-16 px-4 py-16 sm:px-6 sm:py-24"
    >
      <motion.div
        initial={{ opacity: 0, y: 32 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "0px 0px -10% 0px" }}
        transition={{ duration: 0.9, ease: EASE_GLIDE }}
        className="glass glass-strong mx-auto grid max-w-[1120px] gap-10 rounded-[30px] p-7 sm:p-12 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-14 lg:p-14"
      >
        <div>
          <p className="w-fit rounded-full border border-[var(--hairline)] bg-[var(--field)] px-3.5 py-1.5 text-[13px] font-[600]">
            For companies
          </p>
          <h2
            id="companies-title"
            className="display mt-5 text-balance [font-size:clamp(2.2rem,1.2rem+2.6vw,3.6rem)]!"
          >
            Careful by design.
          </h2>
          <p className="mt-5 max-w-[30rem] text-[17px] leading-[1.55] text-[var(--ink-soft)]">
            Mobigen is made for work where a wrong app is expensive. It asks, writes things down in plain
            words, and waits for a person to say yes before anything moves forward.
          </p>
        </div>
        <ul className="grid gap-x-8 gap-y-8 sm:grid-cols-2">
          {POINTS.map(({ icon: Icon, title, body }) => (
            <li key={title}>
              <span className="grid h-11 w-11 place-items-center rounded-[14px] border border-[var(--hairline)] bg-[var(--field)]">
                <Icon className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-[18px] leading-[1.25] font-[660] tracking-[-0.015em]">{title}</h3>
              <p className="mt-2 text-[15px] leading-[1.55] text-[var(--ink-soft)]">{body}</p>
            </li>
          ))}
        </ul>
      </motion.div>
    </section>
  );
}
