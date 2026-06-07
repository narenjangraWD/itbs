import React, { createContext, useContext, useEffect, useState, useCallback, ReactNode } from "react";
import { Platform } from "react-native";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { api, setToken, clearToken, getToken, ApiError } from "@/src/api/client";

export type User = {
  user_id: string;
  email: string;
  name: string;
  picture?: string | null;
  role: "admin" | "user";
  company_name?: string | null;
  company_address?: string | null;
  company_gstin?: string | null;
  company_phone?: string | null;
  bill_prefix?: string | null;
};

type AuthContextType = {
  user: User | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateCompany: (data: Partial<User>) => Promise<void>;
};

const AuthContext = createContext<AuthContextType | null>(null);

async function exchangeSessionId(sessionId: string) {
  const data = await api<{ session_token: string; user: User }>("/auth/session", {
    method: "POST",
    body: { session_id: sessionId },
  });
  await setToken(data.session_token);
  return data.user;
}

function parseSessionIdFromUrl(url: string | null): string | null {
  if (!url) return null;
  try {
    // Try hash fragment first (#session_id=...)
    const hashIdx = url.indexOf("#");
    if (hashIdx >= 0) {
      const frag = url.slice(hashIdx + 1);
      const params = new URLSearchParams(frag);
      const sid = params.get("session_id");
      if (sid) return sid;
    }
    // Try query string (?session_id=...)
    const qIdx = url.indexOf("?");
    if (qIdx >= 0) {
      const q = url.slice(qIdx + 1).split("#")[0];
      const params = new URLSearchParams(q);
      const sid = params.get("session_id");
      if (sid) return sid;
    }
  } catch {}
  return null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const token = await getToken();
    if (!token) {
      setUser(null);
      return;
    }
    try {
      const data = await api<{ user: User }>("/auth/me");
      setUser(data.user);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        await clearToken();
      }
      setUser(null);
    }
  }, []);

  // Initial bootstrap: check URL for session_id OR existing token
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        // Web: parse hash from window.location
        if (Platform.OS === "web" && typeof window !== "undefined") {
          const sid = parseSessionIdFromUrl(window.location.href);
          if (sid) {
            try {
              const u = await exchangeSessionId(sid);
              if (!cancelled) setUser(u);
              // Clean URL
              window.history.replaceState(null, "", window.location.pathname);
              return;
            } catch (e) {
              console.warn("session exchange failed", e);
            }
          }
        } else {
          // Mobile: cold-start deep link
          const initial = await Linking.getInitialURL();
          const sid = parseSessionIdFromUrl(initial);
          if (sid) {
            try {
              const u = await exchangeSessionId(sid);
              if (!cancelled) setUser(u);
              return;
            } catch (e) {
              console.warn("session exchange failed", e);
            }
          }
        }
        await refreshUser();
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    // Mobile hot link listener
    const sub = Linking.addEventListener("url", async (event) => {
      const sid = parseSessionIdFromUrl(event.url);
      if (sid) {
        try {
          const u = await exchangeSessionId(sid);
          setUser(u);
        } catch (e) {
          console.warn("hot link session exchange failed", e);
        }
      }
    });

    return () => {
      cancelled = true;
      sub.remove();
    };
  }, [refreshUser]);

  const signInWithGoogle = useCallback(async () => {
    let redirectUrl: string;
    if (Platform.OS === "web" && typeof window !== "undefined") {
      redirectUrl = window.location.origin + "/";
    } else {
      redirectUrl = Linking.createURL("auth");
    }
    const authUrl = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;

    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.location.href = authUrl;
      return;
    }

    const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUrl);
    if (result.type !== "success" || !result.url) return;
    const sid = parseSessionIdFromUrl(result.url);
    if (!sid) return;
    const u = await exchangeSessionId(sid);
    setUser(u);
  }, []);

  const signOut = useCallback(async () => {
    try {
      await api("/auth/logout", { method: "POST" });
    } catch {}
    await clearToken();
    setUser(null);
  }, []);

  const updateCompany = useCallback(async (data: Partial<User>) => {
    const res = await api<{ user: User }>("/auth/company", { method: "PUT", body: data });
    setUser(res.user);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, signInWithGoogle, signOut, refreshUser, updateCompany }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
