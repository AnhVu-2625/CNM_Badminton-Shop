import { ModernShell } from "./ModernShell";

import { ChatWidget } from "../../modules/chatbot/components/ChatWidget";
import { useAuth } from "../auth/AuthProvider";
export function Shell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();

  return (
    <ModernShell user={user} logout={logout} chat={<ChatWidget />}>
      {children}
    </ModernShell>
  );
}
