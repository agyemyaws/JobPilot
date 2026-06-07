"use client";

import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { syncSessionToStore } from "@/lib/auth-session";
import { useAuthStore } from "@/lib/auth-store";

function sessionExpiryMs(expiresAt: number | undefined | null): number | null {
  return expiresAt ? expiresAt * 1000 : null;
}

/** Sync Supabase session into the auth store for layout gating. */
export function useAuthToken() {
  const token = useAuthStore((s) => s.accessToken);
  const setSession = useAuthStore((s) => s.setSession);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const supabase = getSupabase();

    syncSessionToStore().finally(() => setReady(true));

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(
        session?.access_token ?? null,
        sessionExpiryMs(session?.expires_at)
      );
      setReady(true);
    });

    return () => subscription.unsubscribe();
  }, [setSession]);

  return { token, ready };
}
