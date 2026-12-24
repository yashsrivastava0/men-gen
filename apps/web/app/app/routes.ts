import { index, layout, type RouteConfig, route } from "@react-router/dev/routes";

/** Pages for building the site itself; the real site does not have them. */
const dev =
  process.env.NODE_ENV === "production"
    ? []
    : [
        route("dev/drawings", "routes/dev/drawings.tsx"),
        route("dev/states", "routes/dev/states.tsx"),
        route("dev/questions", "routes/dev/questions.tsx"),
        route("dev/complete", "routes/dev/complete.tsx"),
        route("dev/code", "routes/dev/code.tsx"),
        route("dev/plan/:at?/:step?", "routes/dev/plan.tsx"),
        route("dev/situations/:name?/:step?", "routes/dev/situations.tsx"),
      ];

export default [
  // around every page: when one breaks, the meadow and the menus stay
  layout("routes/frame.tsx", [
    index("routes/home.tsx"),
    route("examples/:slug/:step?", "routes/example.tsx"),
    route("sign-in", "routes/sign-in.tsx"),
    route("app", "routes/app-layout.tsx", [
      index("routes/projects.tsx"),
      route("settings", "routes/settings.tsx"),
      route("p/new", "routes/new-project.tsx"),
      route("p/:projectId/:step?", "routes/project.tsx"),
    ]),
    ...dev,
    route("*", "routes/not-found.tsx"),
  ]),
] satisfies RouteConfig;
