import type { Session, User } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { clearLastActivity, isInactive, readLastActivity, touchActivity } from "@/config/session";
import { supabase } from "@/integrations/supabase/client";

type AuthContextValue = {
  user: User | null;
  session: Session | null;
  /** True until the saved session has been checked on app load. */
  loading: boolean;
  signOut: () => Promise<void>;
  /** Sign out on this phone only (scope local), for inactivity. */
  signOutForInactivity: () => Promise<void>;
  /** True when the last sign out was for inactivity (shown on /login). */
  inactivitySignedOut: boolean;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [inactivitySignedOut, setInactivitySignedOut] = useState(false);

  /** Sign out on this phone only. The server session is left alone. */
  const signOutLocal = useCallback(async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    clearLastActivity();
    await supabase.auth.signOut({ scope: "local" });
  }, [queryClient]);

  /**
   * A saved session whose last activity is older than the limit is signed
   * out on this phone before any private screen shows. No saved time means
   * active now. A kept session clears the inactivity flag (she signed in
   * again); a stale one sets it, so /login can say why she was signed out.
   */
  const restoreSession = useCallback(
    (saved: Session | null) => {
      if (!saved) {
        setSession(null);
        return;
      }
      const last = readLastActivity();
      if (last === null) {
        touchActivity();
        setInactivitySignedOut(false);
        setSession(saved);
        return;
      }
      if (isInactive(last, Date.now())) {
        setInactivitySignedOut(true);
        setSession(null);
        void signOutLocal();
        return;
      }
      setInactivitySignedOut(false);
      setSession(saved);
    },
    [signOutLocal],
  );

  useEffect(() => {
    // Listen first, then restore the saved session, so no sign in or sign out is missed.
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      if (next) restoreSession(next);
      else setSession(null);
      setLoading(false);
    });
    supabase.auth
      .getSession()
      .then(({ data: { session: saved } }) => restoreSession(saved))
      .catch(() => setSession(null))
      .finally(() => setLoading(false));
    return () => data.subscription.unsubscribe();
  }, [restoreSession]);

  const signOut = useCallback(async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    clearLastActivity();
    const { error } = await supabase.auth.signOut();
    // If the server can't be reached, still sign out on this phone.
    if (error) await supabase.auth.signOut({ scope: "local" });
  }, [queryClient]);

  const signOutForInactivity = useCallback(async () => {
    setInactivitySignedOut(true);
    await signOutLocal();
  }, [signOutLocal]);

  const value = useMemo(
    () => ({
      user: session?.user ?? null,
      session,
      loading,
      signOut,
      signOutForInactivity,
      inactivitySignedOut,
    }),
    [session, loading, signOut, signOutForInactivity, inactivitySignedOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
