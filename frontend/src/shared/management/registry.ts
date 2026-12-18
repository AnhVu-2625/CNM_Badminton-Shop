import type { ComponentType } from "react";
export type WorkspaceModule = {
  key: string;
  title: (admin: boolean) => string;
  icon: ComponentType<{ size?: number }>;
  order: number;
  adminOnly: boolean;
  Page: ComponentType;
  Actions?: ComponentType;
  Dialogs?: ComponentType;
};
const entries = import.meta.glob<{ management: WorkspaceModule[] }>(
  "../../modules/*/management.tsx",
  { eager: true },
);
export const workspaceModules = Object.values(entries)
  .flatMap((m) => m.management)
  .sort((a, b) => a.order - b.order);
