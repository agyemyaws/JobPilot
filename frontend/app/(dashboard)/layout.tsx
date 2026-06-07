"use client";



import { useEffect, useState } from "react";

import { useRouter } from "next/navigation";

import { Sidebar } from "@/components/layout/Sidebar";

import { syncSessionToStore } from "@/lib/auth-session";

import { useAuthStore } from "@/lib/auth-store";

import { getSupabase } from "@/lib/supabase";



export default function DashboardLayout({ children }: { children: React.ReactNode }) {

  const router = useRouter();

  const accessToken = useAuthStore((s) => s.accessToken);

  const setSession = useAuthStore((s) => s.setSession);

  const [checked, setChecked] = useState(false);



  useEffect(() => {

    syncSessionToStore()

      .then((hasSession) => {

        if (!hasSession) router.replace("/");

      })

      .finally(() => setChecked(true));



    const supabase = getSupabase();

    const {

      data: { subscription },

    } = supabase.auth.onAuthStateChange((_event, session) => {

      if (session?.access_token) {

        setSession(session.access_token, session.expires_at ? session.expires_at * 1000 : null);

      } else {

        setSession(null, null);

        router.replace("/");

      }

    });



    return () => subscription.unsubscribe();

  }, [router, setSession]);



  if (!checked || !accessToken) {

    return (

      <main className="flex min-h-screen items-center justify-center bg-surface-muted">

        <p className="text-sm text-gray-500">Loading...</p>

      </main>

    );

  }



  return (
    <div className="min-h-screen bg-surface-muted">
      <Sidebar />
      <main className="ml-64 min-h-screen overflow-auto p-8">{children}</main>
    </div>
  );

}

