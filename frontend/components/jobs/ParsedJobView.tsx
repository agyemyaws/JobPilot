"use client";

import { ChevronDown, ExternalLink } from "lucide-react";
import { useState } from "react";
import { StatusBadge } from "@/components/ui/Badge";
import type { Job, ParsedJD } from "@/lib/types";

function SkillTags({ label, skills }: { label: string; skills: string[] }) {
  if (!skills.length) return null;
  return (
    <div>
      <h4 className="text-sm font-semibold text-gray-800">{label}</h4>
      <div className="mt-2 flex flex-wrap gap-2">
        {skills.map((skill) => (
          <span
            key={skill}
            className="rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700"
          >
            {skill}
          </span>
        ))}
      </div>
    </div>
  );
}

export function ParsedJobView({
  job,
  variant = "full",
}: {
  job: Job;
  variant?: "full" | "compact";
}) {
  const jd = (job.parsed_jd ?? {}) as ParsedJD;
  const [rawOpen, setRawOpen] = useState(false);
  const company = jd.company ?? "Unknown company";
  const title = jd.title ?? "Role";
  const compact = variant === "compact";

  return (
    <div className="space-y-4">
      <div className="card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gray-100 text-sm font-bold text-gray-600">
              {(company[0] ?? "?").toUpperCase()}
            </div>
            <div>
              <h2 className={compact ? "text-lg font-bold text-gray-900" : "text-2xl font-bold text-gray-900"}>
                {title}
              </h2>
              <p className="text-brand-600">{company}</p>
            </div>
          </div>
          <StatusBadge status={job.status} />
        </div>

        <dl className={`mt-6 grid gap-4 text-sm ${compact ? "grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-4"}`}>
          <div>
            <dt className="text-gray-500">Location</dt>
            <dd className="font-medium text-gray-900">{jd.location ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-gray-500">Seniority</dt>
            <dd className="font-medium text-gray-900">{jd.seniority ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-gray-500">Job type</dt>
            <dd className="font-medium text-gray-900">{jd.role_type ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-gray-500">Salary</dt>
            <dd className="font-medium text-gray-900">{jd.salary_range ?? "—"}</dd>
          </div>
        </dl>

        {job.url && (
          <a
            href={job.url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:underline"
          >
            Original job posting
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </div>

      {job.status === "parsed" && (
        <>
          {(jd.required_skills?.length || jd.preferred_skills?.length) && (
            <div className="card space-y-4">
              <SkillTags label="Required skills" skills={jd.required_skills ?? []} />
              <SkillTags label="Preferred skills" skills={jd.preferred_skills ?? []} />
            </div>
          )}

          <div className="card">
            <h3 className="font-bold text-gray-900">Responsibilities</h3>
            {jd.responsibilities?.length ? (
              <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-gray-700">
                {jd.responsibilities.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-gray-500">No responsibilities extracted.</p>
            )}
          </div>
        </>
      )}

      {job.status === "failed" && (
        <div className="card border-red-100 bg-red-50">
          <p className="text-sm text-red-700">
            Parsing failed. You can still read the fetched text below, or add a new job with pasted
            description text.
          </p>
        </div>
      )}

      <button
        type="button"
        onClick={() => setRawOpen((o) => !o)}
        className="card flex w-full items-center justify-between text-left"
      >
        <span className="font-bold text-gray-900">
          {job.source === "url" ? "Fetched page text" : "Original description"}
        </span>
        <ChevronDown
          className={`h-5 w-5 text-gray-400 transition ${rawOpen ? "rotate-180" : ""}`}
        />
      </button>
      {rawOpen && (
        <div className="card -mt-2 max-h-96 overflow-y-auto whitespace-pre-wrap text-sm text-gray-600">
          {job.raw_text || "No text available."}
        </div>
      )}
    </div>
  );
}
