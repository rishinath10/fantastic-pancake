import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import type { Host } from "./types";

interface AuthState {
  session: Session | null;
  role: "host" | "admin" | null;
  host: Host | null;
  loading: boolean;
  refresh: () => Promise<void>;
}

const Ctx = createContext<AuthState>({ session: null, role: null, host: null, loading: true, refresh: async () => {} });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<"host" | "admin" | null>(null);
  const [host, setHost] = useState<Host | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (s: Session | null) => {
    setSession(s);
    if (!s) { setRole(null); setHost(null); setLoading(false); return; }
    const [{ data: profile }, { data: h }] = await Promise.all([
      supabase.from("profiles").select("role").eq("id", s.user.id).maybeSingle(),
      supabase.from("hosts").select("*").eq("owner_id", s.user.id).maybeSingle(),
    ]);
    setRole((profile?.role as "host" | "admin") ?? "host");
    setHost((h as Host) ?? null);
    setLoading(false);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => load(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => { load(s); });
    return () => sub.subscription.unsubscribe();
  }, [load]);

  const refresh = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    await load(data.session);
  }, [load]);

  return <Ctx.Provider value={{ session, role, host, loading, refresh }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
