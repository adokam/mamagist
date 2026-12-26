import type { Session, User } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { supabase } from "@/integrations/supabase/client";

type AuthContextValue = {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signOut: () => Promise<void>;
};
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const sessionChecked = useRef(false);

  useEffect(() => {
    // Stay signed in until she logs out herself. No inactivity sign out.
    // Clear the old activity key and the old Debby voice choice key.
    // Debby always uses a female voice now, nothing is stored.
    try {
      window.localStorage.removeItem("mamagist:last-activity");
      window.localStorage.removeItem("mamagist:debby-voice");
    } catch {}
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      // Supabase can report no session before the saved browser session has
      // been read. Do not let that early event bounce a signed-in mother
      // through /login and then /home while she refreshes Profile or Community.
      if (!sessionChecked.current && !next) return;
      setSession(next);
      if (sessionChecked.current) setLoading(false);
    });
    supabase.auth
      .getSession()
      .then(({ data: { session: saved } }) => {
        sessionChecked.current = true;
        setSession((current) => current ?? saved);
      })
      .catch(() => {
        sessionChecked.current = true;
        setSession((current) => current ?? null);
      })
      .finally(() => setLoading(false));
    return () => data.subscription.unsubscribe();
  }, []);

  const signOut = useCallback(async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    const { error } = await supabase.auth.signOut();
    if (error) await supabase.auth.signOut({ scope: "local" });
  }, [queryClient]);

  const value = useMemo(
    () => ({ user: session?.user ?? null, session, loading, signOut }),
    [session, loading, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
