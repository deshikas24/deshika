import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase/client";
import { isPrivateQueryKey } from "./private-queries";

type AuthState = {
  user: User | null;
  session: Session | null;
  loading: boolean;
  recovery: boolean;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);


export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [recovery, setRecovery] = useState(false);
  const lastUserId = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const recoveryLink = new URLSearchParams(window.location.hash.slice(1)).get('type') === 'recovery';
    let identityEventReceived = false;
    const apply = (s: Session | null) => {
      const id = s?.user.id ?? null;
      // Signing out or switching accounts drops the previous person's cached pages.
      if (lastUserId.current !== undefined && lastUserId.current !== id) {
        void queryClient.cancelQueries({ predicate: (q) => isPrivateQueryKey(q.queryKey) });
        queryClient.removeQueries({ predicate: (q) => isPrivateQueryKey(q.queryKey) });
      }
      lastUserId.current = id;
      setSession(s);
    };
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      identityEventReceived = true;
      if (event === 'PASSWORD_RECOVERY' || (recoveryLink && s && event === 'INITIAL_SESSION')) setRecovery(true);
      if (event === 'SIGNED_OUT') setRecovery(false);
      apply(s);
      setLoading(false);
    });
    supabase.auth.getUser().then(({ data: verified }) => {
      if (!verified.user) {
        if (!identityEventReceived) apply(null);
        setLoading(false);
        return;
      }
      return supabase.auth.getSession().then(({ data: current }) => {
        if (!identityEventReceived) apply(current.session);
        setLoading(false);
      });
    }).catch(() => {
      if (!identityEventReceived) apply(null);
      setLoading(false);
    });
    return () => data.subscription.unsubscribe();
  }, [queryClient]);

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        loading,
        recovery,
        signOut: async () => {
          await queryClient.cancelQueries({ predicate: (q) => isPrivateQueryKey(q.queryKey) });
          queryClient.removeQueries({ predicate: (q) => isPrivateQueryKey(q.queryKey) });
          const { error } = await supabase.auth.signOut();
          if (error) throw error;
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
