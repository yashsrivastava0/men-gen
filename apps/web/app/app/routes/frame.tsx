import { Outlet } from "react-router";
import { PageTrouble } from "~/components/situations/Trouble";
import type { Route } from "./+types/frame";

/** Around every page: when one breaks, the site around it does not. */
export default function Frame() {
  return <Outlet />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  return <PageTrouble error={error} />;
}
