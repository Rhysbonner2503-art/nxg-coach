import { createContext, useContext, useEffect, useState } from "react";
import { Platform } from "react-native";
import { api, TOKEN_KEY } from "./api";

export type Me = { id: string; name: string; role: string; viewOnly: boolean; clientId: string | null };

type SessionValue = {
  ready: boolean;
  token: string | null;
  me: Me | null;
  signIn: (email: string, password: string) => Promise<void>;
  signInDemo: (email: string) => Promise<void>;
  signUp: (name: string, email: string, password: string, consent: boolean) => Promise<void>;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionValue | null>(null);

if (typeof window !== "undefined") {
  const viewAs = new URLSearchParams(window.location.search).get("viewAs");
  if (viewAs) window.localStorage.setItem(TOKEN_KEY, viewAs);
}

function readStored(): string | null {
  if (Platform.OS !== "web" || typeof localStorage === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const viewAs = params.get("viewAs");
  if (viewAs) {
    localStorage.setItem(TOKEN_KEY, viewAs);
    window.history.replaceState({}, "", window.location.pathname);
    return viewAs;
  }
  return localStorage.getItem(TOKEN_KEY);
}

function store(token: string | null) {
  if (Platform.OS !== "web" || typeof localStorage === "undefined") return;
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [me, setMe] = useState<Me | null>(null);

  useEffect(() => {
    const existing = readStored();
    if (!existing) {
      setReady(true);
      return;
    }
    api<Me>("me", { token: existing })
      .then((profile) => {
        setToken(existing);
        setMe(profile);
      })
      .catch(() => store(null))
      .finally(() => setReady(true));
  }, []);

  async function adopt(next: string) {
    store(next);
    const profile = await api<Me>("me", { token: next });
    setToken(next);
    setMe(profile);
  }

  const value: SessionValue = {
    ready,
    token,
    me,
    async signIn(email, password) {
      const result = await api<{ token: string; role: string }>("auth/login", { body: { email, password } });
      if (result.role !== "client") throw new Error("Coach sign-in is on the desk, not the phone app.");
      await adopt(result.token);
    },
    async signInDemo(email) {
      const result = await api<{ token: string; role: string }>("auth/demo", { body: { email } });
      if (result.role !== "client") throw new Error("Coach sign-in is on the desk, not the phone app.");
      await adopt(result.token);
    },
    async signUp(name, email, password, consent) {
      const result = await api<{ token: string }>("auth/signup", { body: { name, email, password, consent } });
      await adopt(result.token);
    },
    async signOut() {
      if (token) await api("auth/logout", { method: "POST", token }).catch(() => undefined);
      store(null);
      setToken(null);
      setMe(null);
    },
  };

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error("Session missing");
  return value;
}
