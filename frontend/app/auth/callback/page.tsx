"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { syncSessionToStore } from "@/lib/auth-session";

export default function AuthCallbackPage() {
  const router = useRouter();

  useEffect(() => {
    syncSessionToStore().then((hasSession) => {
      router.replace(hasSession ? "/dashboard" : "/");
    });
  }, [router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-surface-muted">
      <p className="text-sm text-gray-500">Completing sign in...</p>
    </main>
  );
}
