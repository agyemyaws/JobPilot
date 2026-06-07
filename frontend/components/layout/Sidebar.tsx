"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Briefcase,
  ChevronUp,
  FileText,
  LayoutDashboard,
  LogOut,
  Plus,
  Settings,
  User,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { getAuthMe } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";
import { getSupabase } from "@/lib/supabase";

const links = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/jobs", label: "Jobs", icon: Briefcase },
  { href: "/applications", label: "Applications", icon: FileText },
  { href: "/profile", label: "Profile", icon: User },
];

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const token = useAuthStore((s) => s.accessToken);
  const setSession = useAuthStore((s) => s.setSession);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const { data: me } = useQuery({
    queryKey: ["auth-me"],
    queryFn: () => getAuthMe(),
    enabled: !!token,
  });

  const displayName = me?.email?.split("@")[0] ?? "User";

  useEffect(() => {
    if (!menuOpen) return;
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [menuOpen]);

  async function signOut() {
    setMenuOpen(false);
    await getSupabase().auth.signOut();
    setSession(null, null);
    router.push("/");
  }

  return (
    <aside className="fixed inset-y-0 left-0 z-40 flex h-screen w-64 flex-col border-r border-surface-border bg-white">
      <div className="shrink-0 border-b border-surface-border p-5">
        <Link href="/dashboard" className="flex items-center gap-2 font-bold text-gray-900">
          <Briefcase className="h-6 w-6 text-brand-600" />
          JobPilot
        </Link>
      </div>

      <nav className="flex-1 overflow-y-auto p-4">
        <div className="flex flex-col gap-1">
          {links.map((link) => {
            const active =
              pathname === link.href ||
              (link.href !== "/dashboard" && pathname.startsWith(link.href));
            const Icon = link.icon;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition",
                  active
                    ? "bg-brand-50 text-brand-700"
                    : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                )}
              >
                <Icon className={cn("h-4 w-4", active && "text-brand-600")} />
                {link.label}
              </Link>
            );
          })}
        </div>

        <Link
          href="/jobs/new"
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700"
        >
          <Plus className="h-4 w-4" />
          Add job
        </Link>
      </nav>

      <div ref={menuRef} className="relative shrink-0 border-t border-surface-border p-3">
        {menuOpen && (
          <div className="absolute bottom-full left-3 right-3 mb-2 overflow-hidden rounded-xl border border-surface-border bg-white py-1 shadow-lg">
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              className="flex w-full items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50"
            >
              <Settings className="h-4 w-4 text-gray-500" />
              Settings
            </button>
            <button
              type="button"
              onClick={signOut}
              className="flex w-full items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50"
            >
              <LogOut className="h-4 w-4 text-gray-500" />
              Log out
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          className={cn(
            "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-gray-50",
            menuOpen && "bg-gray-50"
          )}
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gray-200 text-sm font-semibold text-gray-600">
            {displayName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold capitalize text-gray-900">
              {displayName}
            </p>
            <p className="truncate text-xs text-gray-500">{me?.email ?? ""}</p>
          </div>
          <ChevronUp
            className={cn(
              "h-4 w-4 shrink-0 text-gray-400 transition",
              menuOpen && "rotate-180"
            )}
          />
        </button>
      </div>
    </aside>
  );
}
