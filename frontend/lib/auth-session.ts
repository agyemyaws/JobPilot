import { getSupabase } from "@/lib/supabase";
import { useAuthStore } from "@/lib/auth-store";

const REFRESH_BUFFER_MS = 60_000;

function sessionExpiryMs(expiresAt: number | undefined | null): number | null {
  return expiresAt ? expiresAt * 1000 : null;
}

/** Sync Supabase session into the Zustand store (single source for API + UI). */
export async function syncSessionToStore(): Promise<boolean> {
  const { data, error } = await getSupabase().auth.getSession();
  if (error) throw new Error(error.message);

  const session = data.session;
  if (!session?.access_token) {
    useAuthStore.getState().setSession(null, null);
    return false;
  }

  useAuthStore
    .getState()
    .setSession(session.access_token, sessionExpiryMs(session.expires_at));
  return true;
}

/** Returns a valid access token, refreshing only when near expiry. */
export async function getValidAccessToken(): Promise<string> {
  const { accessToken, expiresAt } = useAuthStore.getState();

  if (accessToken && expiresAt && expiresAt - Date.now() > REFRESH_BUFFER_MS) {
    return accessToken;
  }

  const supabase = getSupabase();
  const { data: sessionData, error } = await supabase.auth.getSession();
  if (error) throw new Error(error.message);

  let session = sessionData.session;
  if (!session?.access_token) {
    throw new Error("Not signed in. Please log in again.");
  }

  const expiry = sessionExpiryMs(session.expires_at);
  if (expiry && expiry - Date.now() < REFRESH_BUFFER_MS) {
    const { data: refreshed, error: refreshError } = await supabase.auth.refreshSession();
    if (refreshError) throw new Error(refreshError.message);
    if (refreshed.session?.access_token) {
      session = refreshed.session;
    }
  }

  const finalExpiry = sessionExpiryMs(session.expires_at);
  useAuthStore.getState().setSession(session.access_token, finalExpiry);
  return session.access_token;
}
