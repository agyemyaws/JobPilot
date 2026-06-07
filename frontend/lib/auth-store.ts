import { create } from "zustand";

type AuthState = {
  accessToken: string | null;
  expiresAt: number | null;
  setSession: (accessToken: string | null, expiresAt?: number | null) => void;
};

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  expiresAt: null,
  setSession: (accessToken, expiresAt = null) =>
    set({ accessToken, expiresAt: expiresAt ?? null }),
}));
