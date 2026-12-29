import { lazy } from "react";
export const Tools = lazy(() =>
  import("./Tools").then((m) => ({ default: m.Tools })),
);
export const Settings = lazy(() =>
  import("./Settings").then((m) => ({ default: m.Settings })),
);
