import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, tokens } from "../api/client";
import type { Level, User } from "../types";

interface AuthValue {
  user: User | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: (credential: string) => Promise<void>;
  acceptInvite: (token: string, password: string, name?: string) => Promise<void>;
  logout: () => void;
  can: (resource: string, need?: "r" | "c" | "w") => boolean;
}
interface Session { access: string; refresh: string; user: User }

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(!tokens.access);

  const logout = useCallback(() => { tokens.clear(); setUser(null); qc.clear(); }, [qc]);
  const start = useCallback((s: Session) => { tokens.set(s.access, s.refresh); qc.clear(); setUser(s.user); }, [qc]);

  useEffect(() => {
    if (tokens.access) api<User>("/auth/me/").then(setUser).catch(() => tokens.clear()).finally(() => setReady(true));
    const out = () => { setUser(null); qc.clear(); };
    window.addEventListener("fleet:logout", out);
    return () => window.removeEventListener("fleet:logout", out);
  }, [qc]);

  const value: AuthValue = {
    user, ready, logout,
    login: async (email, password) => start(await api<Session>("/auth/login/", { method: "POST", body: { email, password }, auth: false })),
    loginWithGoogle: async (credential) => start(await api<Session>("/auth/google/", { method: "POST", body: { credential }, auth: false })),
    acceptInvite: async (token, password, name) => start(await api<Session>("/auth/accept-invite/", { method: "POST", body: { token, password, name }, auth: false })),
    can: (resource, need = "r") => {
      const level: Level = user?.permissions[resource] ?? "";
      return need === "w" ? level === "w" : need === "c" ? level === "c" || level === "w" : level !== "";
    },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
