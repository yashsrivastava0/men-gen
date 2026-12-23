import { useEffect } from "react";
import { Outlet } from "react-router";
import { useUi } from "~/state/ui";

/** The signed-in area: the workspace and the projects list. */
export default function AppLayout() {
  const setSceneMode = useUi((s) => s.setSceneMode);
  useEffect(() => setSceneMode("workspace"), [setSceneMode]);
  return <Outlet />;
}
