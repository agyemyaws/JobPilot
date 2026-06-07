"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Plus } from "lucide-react";
import { JobsTable } from "@/components/jobs/JobsTable";
import { listJobs } from "@/lib/api";

export default function JobsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["jobs"],
    queryFn: () => listJobs(),
  });

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Jobs</h1>
          <p className="mt-1 text-gray-500">
            Fetch job postings from a URL and review parsed details before applying.
          </p>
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
        <JobsTable jobs={data?.items ?? []} />
      )}
    </div>
  );
}
