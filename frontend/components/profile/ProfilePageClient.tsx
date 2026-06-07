"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Pencil, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ProfileEditor } from "@/components/profile/ProfileEditor";
import { ProfileView } from "@/components/profile/ProfileView";
import { getProfile } from "@/lib/api";
import {
  PROFILE_SECTION_LABELS,
  type ProfileSection,
} from "@/lib/profile-sections";
import { useAuthStore } from "@/lib/auth-store";

export function ProfilePageClient() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [editingSection, setEditingSection] = useState<ProfileSection | null>(null);

  const { data: profile, isLoading, isError, error } = useQuery({
    queryKey: ["profile"],
    queryFn: getProfile,
    enabled: !!accessToken,
    staleTime: 30_000,
  });

  if (!accessToken) {
    return <p className="text-sm text-gray-500">Loading session...</p>;
  }

  if (isLoading) {
    return (
      <div className="card py-12 text-center">
        <p className="text-sm text-gray-500">Loading profile...</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="card py-12 text-center">
        <p className="text-sm text-red-600">{(error as Error).message}</p>
      </div>
    );
  }

  const hasProfile = Boolean(
    profile?.id ||
      profile?.full_name ||
      (profile?.experiences?.length ?? 0) > 0 ||
      (profile?.skills?.length ?? 0) > 0
  );

  const editingAll = editingSection === "all";
  const editingOne = editingSection && editingSection !== "all";

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-brand-600">Your profile</p>
          <h1 className="mt-1 text-3xl font-bold text-gray-900">Professional profile</h1>
          <p className="mt-2 text-gray-500">
            {editingAll
              ? "Fill in or update any section below, then save."
              : editingOne
                ? `Editing ${PROFILE_SECTION_LABELS[editingSection].toLowerCase()}.`
                : "Your experience and skills power tailored applications and fit scores."}
          </p>
        </div>
        {!editingSection ? (
          <Button onClick={() => setEditingSection("all")} className="shrink-0">
            <Pencil className="h-4 w-4" />
            {hasProfile ? "Edit all" : "Set up profile"}
          </Button>
        ) : (
          <Button
            variant="outline"
            onClick={() => setEditingSection(null)}
            className="shrink-0"
          >
            <X className="h-4 w-4" />
            Cancel
          </Button>
        )}
      </div>

      {editingSection && (
        <div className={editingOne ? "mb-8" : ""}>
          <ProfileEditor
            section={editingSection}
            onSaved={() => setEditingSection(null)}
            onCancel={() => setEditingSection(null)}
          />
        </div>
      )}

      {!editingAll && (
        <ProfileView
          profile={profile!}
          onEditSection={(section) => setEditingSection(section)}
          hideSections={editingOne ? [editingSection] : []}
          onSetUp={!hasProfile ? () => setEditingSection("all") : undefined}
        />
      )}
    </div>
  );
}
