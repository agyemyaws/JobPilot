"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { ParsedJobView } from "@/components/jobs/ParsedJobView";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { getJob } from "@/lib/api";
import { isJobProcessing, jobDisplayTitle } from "@/lib/jobs";

export default function JobDetailPage() {
  const params = useParams();
  const jobId = params.id as string;

  const { data: job, isLoading, isError } = useQuery({
    queryKey: ["job", jobId],
    queryFn: () => getJob(jobId),
    enabled: !!jobId,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status && isJobProcessing(status) ? 2000 : false;
    },
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-3xl">
        <p className="text-sm text-gray-500">Loading job...</p>
      </div>
    );
  }

  if (isError || !job) {
    return (
      <div className="mx-auto max-w-3xl">
        <div className="card">
          <p className="text-sm text-red-600">Job not found.</p>
          <Link href="/jobs" className="mt-4 inline-block text-sm font-medium text-brand-600 hover:underline">
            Back to jobs
          </Link>
        </div>
      </div>
    );
  }

  const processing = isJobProcessing(job.status);

  return (
    <div className="mx-auto max-w-3xl">
      <Breadcrumbs
        items={[
          { label: "Jobs", href: "/jobs" },
          { label: jobDisplayTitle(job) },
        ]}
      />

      {processing && (
        <div className="mt-6 flex items-center gap-2 rounded-lg border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <Loader2 className="h-4 w-4 animate-spin" />
          {job.status === "pending" ? "Queued for parsing..." : "Parsing job description..."}
        </div>
      )}

      <div className="mt-6">
        <ParsedJobView job={job} />
      </div>

      <div className="mt-8 flex gap-3">
        <Link
          href="/jobs"
          className="rounded-lg border border-surface-border bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          Back to jobs
        </Link>
        <Link
          href="/jobs/new"
          className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
        >
          Add another job
        </Link>
      </div>
    </div>
  );
}
