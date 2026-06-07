"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { ApplicationsTable } from "@/components/dashboard/ApplicationsTable";
import { listApplications, listJobs } from "@/lib/api";

export default function DashboardPage() {
  const { data: applications = [], isLoading: appsLoading } = useQuery({
    queryKey: ["applications"],
    queryFn: () => listApplications(),
  });

  const { data: jobsData } = useQuery({
    queryKey: ["jobs"],
    queryFn: () => listJobs(),
  });

  const jobsById = Object.fromEntries((jobsData?.items ?? []).map((j) => [j.id, j]));

  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const thisWeek = applications.filter(
    (a) => new Date(a.created_at).getTime() >= weekAgo
  ).length;
  const responded = applications.filter((a) =>
    ["responded", "interview", "assessment", "offer"].includes(a.status)
  ).length;
  const responseRate =
    applications.length > 0 ? Math.round((responded / applications.length) * 100) : 0;
  const interviews = applications.filter((a) => a.status === "interview").length;

  const stats = [
    { label: "Applications This Week", value: String(thisWeek) },
    { label: "Response Rate", value: `${responseRate}%` },
    { label: "Interviews Scheduled", value: String(interviews) },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
          <p className="mt-1 text-gray-500">Here&apos;s a look at your job application progress.</p>
        </div>
        <Link
          href="/jobs/new"
          className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700"
        >
          <Plus className="h-4 w-4" />
          Add job
        </Link>
      </div>

      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        {stats.map((s) => (
          <div key={s.label} className="card py-5">
            <p className="text-sm text-gray-500">{s.label}</p>
            <p className="mt-1 text-3xl font-bold text-gray-900">{s.value}</p>
          </div>
        ))}
      </div>

      {appsLoading ? (
        <div className="card">
          <p className="text-sm text-gray-500">Loading applications...</p>
        </div>
      ) : (
        <ApplicationsTable rows={applications} jobsById={jobsById} />
      )}
    </div>
  );
}
