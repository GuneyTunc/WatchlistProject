import type { Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';
import { parseAuthLink } from '@/features/auth/linkTokens';
import { supabase } from '@/lib/supabase';

interface AuthState {
  session: Session | null;
  loading: boolean;
}

const AuthContext = createContext<AuthState>({ session: null, loading: true });

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [state, setState] = useState<AuthState>({ session: null, loading: true });

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setState({ session: data.session, loading: false }));
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      // Cached queries belong to the previous user.
      if (event === 'SIGNED_OUT') qc.clear();
      setState({ session, loading: false });
    });
    return () => sub.subscription.unsubscribe();
  }, [qc]);

  // Email confirmation links reopen the app with the new session in the URL.
  const url = Linking.useLinkingURL();
  useEffect(() => {
    const tokens = url ? parseAuthLink(url)?.tokens : null;
    if (!tokens) return;
    // A dev reload replays the same URL; its refresh token may be spent, and a failed setSession signs the user out.
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) supabase.auth.setSession(tokens);
    });
  }, [url]);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}

export function useUserId(): string {
  const { session } = useAuth();
  if (!session) throw new Error('not signed in');
  return session.user.id;
}
