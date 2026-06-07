"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  ChevronDown,
  Download,
  ExternalLink,
  FileText,
  Mail,
  Plus,
} from "lucide-react";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/Badge";
import {
  getApplication,
  getJob,
  listGeneratedContent,
  updateApplication,
} from "@/lib/api";
import type { ParsedJD } from "@/lib/types";

const STATUS_OPTIONS = [
  "saved",
  "applied",
  "responded",
  "interview",
  "assessment",
  "offer",
  "rejected",
  "withdrawn",
];

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export default function ApplicationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState("");
  const [descOpen, setDescOpen] = useState(false);
  const [savingNotes, setSavingNotes] = useState(false);
  const [savingStatus, setSavingStatus] = useState(false);

  const { data: app, isLoading } = useQuery({
    queryKey: ["application", id],
    queryFn: () => getApplication(id),
  });

  useEffect(() => {
    if (app) {
      setNotes(app.notes ?? "");
      setStatus(app.status);
    }
  }, [app]);

  const { data: job } = useQuery({
    queryKey: ["job", app?.job_id],
    queryFn: () => getJob(app!.job_id),
    enabled: !!app?.job_id,
  });

  const { data: content = [] } = useQuery({
    queryKey: ["content", id],
    queryFn: () => listGeneratedContent(id),
    enabled: !!id,
  });

  if (isLoading || !app) {
    return <p className="text-sm text-gray-500">Loading application...</p>;
  }

  const jd = (job?.parsed_jd ?? {}) as ParsedJD;
  const company = jd.company ?? "Company";
  const title = jd.title ?? "Role";
  const pageTitle = `${title} at ${company}`;

  const cvDoc = content.find((c) => c.content_type === "cv");
  const clDoc = content.find((c) => c.content_type === "cover_letter");

  async function saveStatus() {
    setSavingStatus(true);
    try {
      await updateApplication(id, { status });
      queryClient.invalidateQueries({ queryKey: ["application", id] });
      queryClient.invalidateQueries({ queryKey: ["applications"] });
    } finally {
      setSavingStatus(false);
    }
  }

  async function saveNotes() {
    setSavingNotes(true);
    try {
      await updateApplication(id, { notes });
      queryClient.invalidateQueries({ queryKey: ["application", id] });
    } finally {
      setSavingNotes(false);
    }
  }

  function downloadContent(filename: string, text: string) {
    const blob = new Blob([text], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const timeline = [
    { label: "Application submitted", date: app.applied_at, done: !!app.applied_at },
    {
      label: "CV generated",
      date: cvDoc?.created_at ?? null,
      done: !!cvDoc,
    },
    { label: "Application created", date: app.created_at, done: true },
    { label: "Interview scheduled", date: null, done: app.status === "interview" },
    { label: "Offer received", date: null, done: app.status === "offer" },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <Breadcrumbs
        items={[
          { label: "Applications", href: "/applications" },
          { label: company, href: "/applications" },
          { label: title },
        ]}
      />
      <div className="flex flex-wrap items-start gap-4">
        <h1 className="text-3xl font-bold text-gray-900">{pageTitle}</h1>
        <StatusBadge status={app.status} className="mt-2" />
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="card">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-gray-200 text-sm font-bold text-gray-600">
                {(company[0] ?? "?").toUpperCase()}
              </div>
              <div>
                <p className="font-bold text-gray-900">{company}</p>
                <p className="text-sm text-gray-500">{title}</p>
              </div>
            </div>
            <dl className="mt-6 grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-gray-500">Location</dt>
                <dd className="font-medium">{jd.location ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-gray-500">Job type</dt>
                <dd className="font-medium">{jd.role_type ?? "—"}</dd>
              </div>
            </dl>
            {job?.url && (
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

          <div className="card">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-bold text-gray-900">Generated documents</h2>
              <Link
                href={`/applications/${id}/documents`}
                className="text-sm font-medium text-brand-600 hover:underline"
              >
                Edit / regenerate
              </Link>
            </div>
            <ul className="space-y-3">
              <li className="flex items-center justify-between rounded-lg bg-gray-50 px-4 py-3">
                <div className="flex items-center gap-3">
                  <FileText className="h-5 w-5 text-gray-400" />
                  <span className="text-sm font-medium">Tailored CV</span>
                </div>
                <button
                  type="button"
                  disabled={!cvDoc}
                  onClick={() => cvDoc && downloadContent("cv.txt", cvDoc.content)}
                  className="text-gray-500 hover:text-brand-600 disabled:opacity-40"
                >
                  <Download className="h-4 w-4" />
                </button>
              </li>
              <li className="flex items-center justify-between rounded-lg bg-gray-50 px-4 py-3">
                <div className="flex items-center gap-3">
                  <Mail className="h-5 w-5 text-gray-400" />
                  <span className="text-sm font-medium">Cover letter</span>
                </div>
                <button
                  type="button"
                  disabled={!clDoc}
                  onClick={() =>
                    clDoc && downloadContent("cover-letter.txt", clDoc.content)
                  }
                  className="text-gray-500 hover:text-brand-600 disabled:opacity-40"
                >
                  <Download className="h-4 w-4" />
                </button>
              </li>
            </ul>
            {!cvDoc && !clDoc && (
              <Link
                href={`/applications/${id}/documents`}
                className="mt-4 inline-flex items-center gap-2 text-sm text-brand-600 hover:underline"
              >
                <Plus className="h-4 w-4" />
                Generate documents
              </Link>
            )}
          </div>

          <button
            type="button"
            onClick={() => setDescOpen((o) => !o)}
            className="card flex w-full items-center justify-between"
          >
            <span className="font-bold text-gray-900">Job description</span>
            <ChevronDown
              className={`h-5 w-5 text-gray-400 transition ${descOpen ? "rotate-180" : ""}`}
            />
          </button>
          {descOpen && job && (
            <div className="card -mt-4 max-h-72 overflow-y-auto text-sm text-gray-600">
              <p className="whitespace-pre-wrap">{job.raw_text.slice(0, 3000)}</p>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="card">
            <h3 className="font-bold text-gray-900">Status update</h3>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="input-field mt-3"
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s.replace(/_/g, " ")}
                </option>
              ))}
            </select>
            <Button className="mt-4 w-full" onClick={saveStatus} disabled={savingStatus}>
              {savingStatus ? "Saving..." : "Save status"}
            </Button>
          </div>

          <div className="card">
            <h3 className="font-bold text-gray-900">Notes</h3>
            <textarea
              rows={5}
              placeholder="Add your notes here..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="input-field mt-3 resize-y"
            />
            <Button
              variant="secondary"
              className="mt-4 w-full"
              onClick={saveNotes}
              disabled={savingNotes}
            >
              {savingNotes ? "Saving..." : "Save notes"}
            </Button>
          </div>

          <div className="card">
            <h3 className="font-bold text-gray-900">Application timeline</h3>
            <ul className="mt-4 space-y-4">
              {timeline.map((item, i) => (
                <li key={item.label} className="relative flex gap-3 pl-1">
                  {i < timeline.length - 1 && (
                    <span className="absolute left-[11px] top-6 h-full w-px bg-gray-200" />
                  )}
                  <span
                    className={`relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                      item.done ? "bg-emerald-500 text-white" : "bg-gray-200 text-gray-400"
                    }`}
                  >
                    {item.done ? <Check className="h-3.5 w-3.5" /> : null}
                  </span>
                  <div>
                    <p className="text-sm font-medium text-gray-900">{item.label}</p>
                    <p className="text-xs text-gray-500">
                      {item.date
                        ? formatDate(item.date)
                        : item.done
                          ? "Completed"
                          : "Awaiting"}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
