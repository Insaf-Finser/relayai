"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { api } from "./api";

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: "CUSTOMER" | "AGENT" | "ADMIN";
};

type LoginResponse = {
  accessToken: string;
  tokenType: "Bearer";
  expiresIn: number;
  user: AuthUser;
};

type AuthContextValue = {
  token: string | null;
  user: AuthUser | null;
  isAuthLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function restoreSession() {
      try {
        const savedToken = sessionStorage.getItem("relayai_access_token");

        if (!savedToken) return;

        const currentUser = await api<AuthUser>("/auth/me", {
          method: "GET",
          token: savedToken,
        });

        if (cancelled) return;

        setToken(savedToken);
        setUser(currentUser);
      } catch {
        sessionStorage.removeItem("relayai_access_token");

        if (!cancelled) {
          setToken(null);
          setUser(null);
        }
      } finally {
        if (!cancelled) {
          setIsAuthLoading(false);
        }
      }
    }

    void restoreSession();

    return () => {
      cancelled = true;
    };
  }, []);

  async function login(email: string, password: string) {
    const result = await api<LoginResponse>("/auth/login", {
      method: "POST",
      body: {
        email: email.trim().toLowerCase(),
        password,
      },
    });

    setToken(result.accessToken);
    setUser(result.user);

    sessionStorage.setItem("relayai_access_token", result.accessToken);
  }

  function logout() {
  sessionStorage.removeItem("relayai_access_token");
  setToken(null);
  setUser(null);
}

  return (
    <AuthContext.Provider
      value={{ token, user, isAuthLoading, login, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}