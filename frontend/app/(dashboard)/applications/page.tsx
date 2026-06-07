"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Plus } from "lucide-react";
import { ApplicationsTable } from "@/components/dashboard/ApplicationsTable";
import { listApplications, listJobs } from "@/lib/api";

export default function ApplicationsPage() {
  const { data: applications = [], isLoading } = useQuery({
    queryKey: ["applications"],
    queryFn: () => listApplications(),
  });

  const { data: jobsData } = useQuery({
    queryKey: ["jobs"],
    queryFn: () => listJobs(),
  });

  const jobsById = Object.fromEntries((jobsData?.items ?? []).map((j) => [j.id, j]));

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Applications</h1>
          <p className="mt-1 text-gray-500">Track and manage every role you&apos;re pursuing.</p>
        </div>
        <Link
          href="/jobs/new"
          className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
        >
          <Plus className="h-4 w-4" />
          Add job
        </Link>
      </div>

      {isLoading ? (
        <div className="card">
          <p className="text-sm text-gray-500">Loading...</p>
        </div>
      ) : (
        <ApplicationsTable rows={applications} jobsById={jobsById} />
      )}
    </div>
  );
}
