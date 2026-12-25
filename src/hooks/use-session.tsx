import type { Session } from '@supabase/supabase-js';
import { createContext, use, useEffect, useState, type PropsWithChildren } from 'react';

import { queryClient } from '@/lib/query-client';
import { supabase } from '@/lib/supabase';

interface SessionState {
  isLoading: boolean;
  session: Session | null;
}

const SessionContext = createContext<SessionState>({ isLoading: true, session: null });

export function SessionProvider({ children }: PropsWithChildren) {
  const [state, setState] = useState<SessionState>({ isLoading: true, session: null });

  useEffect(() => {
    // Supabase reports the stored session here on startup, then every change after it.
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') queryClient.clear();
      setState({ isLoading: false, session });
    });
    return () => data.subscription.unsubscribe();
  }, []);

  return <SessionContext value={state}>{children}</SessionContext>;
}

export const useSession = () => use(SessionContext);
