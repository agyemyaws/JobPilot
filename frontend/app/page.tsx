"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Briefcase } from "lucide-react";
import { getSupabase } from "@/lib/supabase";
import { syncSessionToStore } from "@/lib/auth-session";
import { useAuthStore } from "@/lib/auth-store";
import { cn } from "@/lib/cn";

export default function AuthPage() {
  const router = useRouter();
  const accessToken = useAuthStore((s) => s.accessToken);
  const [tab, setTab] = useState<"login" | "signup">("login");

  useEffect(() => {
    if (accessToken) {
      router.replace("/dashboard");
      return;
    }
    syncSessionToStore().then((hasSession) => {
      if (hasSession) router.replace("/dashboard");
    });
  }, [accessToken, router]);

  async function signInWithGoogle() {
    const { error } = await getSupabase().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) alert(error.message);
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-surface-muted px-4 py-12">
      <div className="mb-8 flex items-center gap-2 text-2xl font-bold text-gray-900">
        <Briefcase className="h-7 w-7 text-brand-600" />
        JobPilot
      </div>
      <p className="mb-6 text-sm text-gray-500">Take control of your job search.</p>

      <div className="w-full max-w-md rounded-xl border border-surface-border bg-white p-8 shadow-card">
        <div className="mb-6 flex rounded-lg bg-gray-100 p-1">
          {(["login", "signup"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={cn(
                "flex-1 rounded-md py-2 text-sm font-semibold transition",
                tab === t ? "bg-brand-600 text-white" : "text-gray-600 hover:text-gray-900"
              )}
            >
              {t === "login" ? "Log In" : "Sign Up"}
            </button>
          ))}
        </div>

        <h1 className="text-2xl font-bold text-gray-900">
          {tab === "login" ? "Welcome back!" : "Create your account"}
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          {tab === "login"
            ? "Sign in with Google to continue."
            : "Sign up with Google to get started."}
        </p>

        <button
          type="button"
          onClick={signInWithGoogle}
          className="mt-8 flex w-full items-center justify-center gap-3 rounded-lg border border-surface-border bg-white py-2.5 text-sm font-semibold text-gray-800 hover:bg-gray-50"
        >
          <GoogleIcon />
          {tab === "login" ? "Continue with Google" : "Sign up with Google"}
        </button>
      </div>
    </main>
  );
}

function GoogleIcon() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden>
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}
