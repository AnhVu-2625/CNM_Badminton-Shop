import { createContext, useContext, useEffect, useState } from "react";
import {
  demoSession,
  logoutDemo,
} from "../../modules/authentication/demo/session";
import { api } from "../../services/api";
import { demoMode } from "../../services/demo";
import type { User as U } from "../../types/index";
import { isSessionUser, readStoredSession } from "./storedSession";

type AuthCtx = {
  user: U | null;
  token: string | null;
  login: (t: string, u: U) => void;
  logout: () => void;
};
const Ctx = createContext<AuthCtx>({
  user: null,
  token: null,
  login: () => {},
  logout: () => {},
});
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [stored] = useState(() => demoMode ? null : readStoredSession());
  const [user, setUser] = useState<U | null>(() =>
    demoMode ? demoSession()?.user || null : stored?.user || null,
  );
  const [token, setToken] = useState<string | null>(() =>
    demoMode ? demoSession()?.token || null : stored?.token || null,
  );

  const login = (t: string, u: U) => {
    if (!t?.trim() || !isSessionUser(u)) {
      throw new Error("Dữ liệu đăng nhập không hợp lệ. Vui lòng đăng nhập lại.");
    }
    if (!demoMode) {
      localStorage.setItem("token", t);
      localStorage.setItem("user", JSON.stringify(u));
    }
    setToken(t);
    setUser(u);
  };

  const logout = () => {
    if (demoMode) {
      logoutDemo();
    } else {
      api.post("/auth/logout").catch(() => {});
      localStorage.removeItem("token");
      localStorage.removeItem("user");
    }
    setToken(null);
    setUser(null);
  };

  useEffect(() => {
    if (demoMode) {
      const sync = () => {
        const session = demoSession();
        setUser(session?.user || null);
        setToken(session?.token || null);
      };
      window.addEventListener("storage", sync);
      window.addEventListener("demo-auth-changed", sync);
      window.addEventListener("focus", sync);
      return () => {
        window.removeEventListener("storage", sync);
        window.removeEventListener("demo-auth-changed", sync);
        window.removeEventListener("focus", sync);
      };
    }
    if (token)
      api
        .get("/auth/me")
        .then((r) => {
          if (!isSessionUser(r.data.data)) throw new Error("Invalid session response");
          setUser(r.data.data);
          localStorage.setItem("user", JSON.stringify(r.data.data));
        })
        .catch(() => logout());
  }, []);

  return (
    <Ctx.Provider value={{ user, token, login, logout }}>
      {children}
    </Ctx.Provider>
  );
}
