"use client";

import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { jobDisplayTitle } from "@/lib/jobs";
import type { Job } from "@/lib/types";

export function JobsTable({ jobs }: { jobs: Job[] }) {
  if (!jobs.length) {
    return (
      <div className="card text-center">
        <p className="text-sm text-gray-500">No jobs yet. Add a URL or paste a description to get started.</p>
        <Link
          href="/jobs/new"
          className="mt-4 inline-flex rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
        >
          Add job
        </Link>
      </div>
    );
  }

  return (
    <div className="card overflow-hidden p-0">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-surface-border bg-gray-50 text-gray-500">
            <tr>
              <th className="px-6 py-3 font-medium">Job</th>
              <th className="px-6 py-3 font-medium">Source</th>
              <th className="px-6 py-3 font-medium">Status</th>
              <th className="px-6 py-3 font-medium">Added</th>
              <th className="px-6 py-3 font-medium" />
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-border">
            {jobs.map((job) => (
              <tr key={job.id} className="hover:bg-gray-50">
                <td className="px-6 py-4">
                  <Link href={`/jobs/${job.id}`} className="font-medium text-gray-900 hover:text-brand-600">
                    {jobDisplayTitle(job)}
                  </Link>
                  {job.parsed_jd?.location && (
                    <p className="text-xs text-gray-500">{job.parsed_jd.location}</p>
                  )}
                </td>
                <td className="px-6 py-4 capitalize text-gray-600">{job.source}</td>
                <td className="px-6 py-4">
                  <StatusBadge status={job.status} />
                </td>
                <td className="px-6 py-4 text-gray-600">
                  {new Date(job.created_at).toLocaleDateString()}
                </td>
                <td className="px-6 py-4 text-right">
                  {job.url && (
                    <a
                      href={job.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex text-gray-400 hover:text-brand-600"
                      aria-label="Open original posting"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
