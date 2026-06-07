"use client";

import Link from "next/link";
import { MoreHorizontal, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { StatusBadge } from "@/components/ui/Badge";
import type { Application, Job, ParsedJD } from "@/lib/types";

type Row = Application & { job?: Job };

function jobLabel(job?: Job) {
  const jd = job?.parsed_jd as ParsedJD | null | undefined;
  return {
    company: jd?.company ?? "—",
    position: jd?.title ?? job?.url ?? job?.id.slice(0, 8) ?? "—",
  };
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function ApplicationsTable({ rows, jobsById }: { rows: Application[]; jobsById: Record<string, Job> }) {
  const [query, setQuery] = useState("");
  const enriched: Row[] = rows.map((a) => ({ ...a, job: jobsById[a.job_id] }));

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return enriched;
    return enriched.filter((row) => {
      const { company, position } = jobLabel(row.job);
      return (
        company.toLowerCase().includes(q) ||
        position.toLowerCase().includes(q) ||
        row.status.toLowerCase().includes(q)
      );
    });
  }, [enriched, query]);

  return (
    <div className="card p-0 overflow-hidden">
      <div className="border-b border-surface-border px-6 py-4">
        <h3 className="text-lg font-bold text-gray-900">Current Applications</h3>
        <div className="relative mt-3">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="search"
            placeholder="Search applications..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="input-field pl-10"
          />
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-surface-border bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
              <th className="px-6 py-3">Company</th>
              <th className="px-6 py-3">Position</th>
              <th className="px-6 py-3">Status</th>
              <th className="px-6 py-3">Date Applied</th>
              <th className="px-6 py-3">Last Updated</th>
              <th className="px-6 py-3 w-10" />
            </tr>
          </thead>
          <tbody>
            {filtered.map((row) => {
              const { company, position } = jobLabel(row.job);
              return (
                <tr
                  key={row.id}
                  className="border-b border-surface-border last:border-0 hover:bg-gray-50/80"
                >
                  <td className="px-6 py-4 font-medium text-gray-900">{company}</td>
                  <td className="px-6 py-4 text-gray-700">
                    <Link href={`/applications/${row.id}`} className="hover:text-brand-600 hover:underline">
                      {position}
                    </Link>
                  </td>
                  <td className="px-6 py-4">
                    <StatusBadge status={row.status} />
                  </td>
                  <td className="px-6 py-4 text-gray-500">
                    {row.applied_at ? formatDate(row.applied_at) : "—"}
                  </td>
                  <td className="px-6 py-4 text-gray-500">{formatDate(row.updated_at)}</td>
                  <td className="px-6 py-4">
                    <Link
                      href={`/applications/${row.id}`}
                      className="inline-flex rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                      aria-label="View application"
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <p className="px-6 py-10 text-center text-sm text-gray-500">
            No applications yet. Add your first application to get started.
          </p>
        )}
      </div>
    </div>
  );
}
