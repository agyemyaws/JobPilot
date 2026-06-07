"use client";

import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { JobIngestForm } from "@/components/jobs/JobIngestForm";

export default function NewJobPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <Breadcrumbs items={[{ label: "Jobs", href: "/jobs" }, { label: "Add job" }]} />
      <h1 className="mt-6 text-3xl font-bold text-gray-900">Add a job</h1>
      <p className="mt-2 text-brand-600">
        Paste a job URL or the full description. We&apos;ll fetch the page, parse it, and show you
        the structured details.
      </p>
      <div className="mt-8">
        <JobIngestForm />
      </div>
    </div>
  );
}
