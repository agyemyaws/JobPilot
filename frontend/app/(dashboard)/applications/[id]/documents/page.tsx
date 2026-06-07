"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Pencil, RefreshCw } from "lucide-react";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Button } from "@/components/ui/Button";
import { JobDetailsSidebar } from "@/components/applications/JobDetailsSidebar";
import {
  generateContent,
  getApplication,
  getJob,
  listGeneratedContent,
  updateApplication,
} from "@/lib/api";
import type { ParsedJD } from "@/lib/types";

export default function DocumentsPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [cv, setCv] = useState("");
  const [coverLetter, setCoverLetter] = useState("");
  const [editingCv, setEditingCv] = useState(false);
  const [editingCl, setEditingCl] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");

  const { data: app } = useQuery({
    queryKey: ["application", id],
    queryFn: () => getApplication(id),
  });

  const { data: job } = useQuery({
    queryKey: ["job", app?.job_id],
    queryFn: () => getJob(app!.job_id),
    enabled: !!app?.job_id,
  });

  const { data: content = [], refetch: refetchContent } = useQuery({
    queryKey: ["content", id],
    queryFn: () => listGeneratedContent(id),
    enabled: !!id,
  });

  useEffect(() => {
    const cvDoc = content.find((c) => c.content_type === "cv");
    const clDoc = content.find((c) => c.content_type === "cover_letter");
    if (cvDoc && !cv) setCv(cvDoc.content);
    if (clDoc && !coverLetter) setCoverLetter(clDoc.content);
  }, [content, cv, coverLetter]);

  const generateAll = useCallback(async () => {
    setGenerating(true);
    setError("");
    try {
      if (!content.some((c) => c.content_type === "cv")) {
        const cvRes = await generateContent(id, "cv");
        setCv(cvRes.content);
      }
      if (!content.some((c) => c.content_type === "cover_letter")) {
        const clRes = await generateContent(id, "cover_letter");
        setCoverLetter(clRes.content);
      }
      await refetchContent();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setGenerating(false);
    }
  }, [content, id, refetchContent]);

  const [autoGenStarted, setAutoGenStarted] = useState(false);

  useEffect(() => {
    if (content.length === 0 && app && !generating && !autoGenStarted) {
      setAutoGenStarted(true);
      generateAll();
    }
  }, [app, autoGenStarted, content.length, generateAll, generating]);

  const jd = (job?.parsed_jd ?? {}) as ParsedJD;
  const subtitle = jd.title && jd.company ? `${jd.title} at ${jd.company}` : "Review your materials";

  async function saveAndContinue(status: "applied" | "saved") {
    await updateApplication(id, { status });
    queryClient.invalidateQueries({ queryKey: ["applications"] });
    router.push(`/applications/${id}`);
  }

  function downloadText(filename: string, text: string) {
    const blob = new Blob([text], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <div className="mx-auto max-w-6xl">
      <Breadcrumbs
        items={[
          { label: "Applications", href: "/applications" },
          { label: "New Application" },
          { label: "Generate & Review" },
        ]}
      />
      <h1 className="text-3xl font-bold text-gray-900">Generate &amp; review documents</h1>
      <p className="mt-1 text-gray-500">{subtitle}</p>

      <div className="mt-8 grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <div className="card">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-900">CV &amp; cover letter</h2>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={generateAll}
                  disabled={generating}
                  className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
                  title="Regenerate"
                >
                  <RefreshCw className={`h-4 w-4 ${generating ? "animate-spin" : ""}`} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (cv) downloadText("cv.txt", cv);
                    if (coverLetter) downloadText("cover-letter.txt", coverLetter);
                  }}
                  className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
                  title="Download"
                >
                  <Download className="h-4 w-4" />
                </button>
              </div>
            </div>

            {error && <p className="mb-4 text-sm text-red-600">{error}</p>}
            {generating && !cv && (
              <p className="text-sm text-brand-600">Generating tailored documents...</p>
            )}

            <section className="mb-8">
              <h3 className="mb-2 font-bold text-gray-900">CV</h3>
              <div className="rounded-lg border border-surface-border bg-gray-50 p-4">
                {editingCv ? (
                  <textarea
                    rows={10}
                    value={cv}
                    onChange={(e) => setCv(e.target.value)}
                    className="input-field min-h-[200px] font-mono text-sm"
                  />
                ) : (
                  <pre className="whitespace-pre-wrap font-sans text-sm text-gray-700">
                    {cv || "CV will appear here after generation."}
                  </pre>
                )}
                <button
                  type="button"
                  onClick={() => setEditingCv((e) => !e)}
                  className="mt-3 ml-auto flex items-center gap-1 text-sm font-medium text-brand-600 hover:underline"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  {editingCv ? "Done editing" : "Edit CV"}
                </button>
              </div>
            </section>

            <section>
              <h3 className="mb-2 font-bold text-gray-900">Cover letter</h3>
              <div className="rounded-lg border border-surface-border bg-gray-50 p-4">
                {editingCl ? (
                  <textarea
                    rows={10}
                    value={coverLetter}
                    onChange={(e) => setCoverLetter(e.target.value)}
                    className="input-field min-h-[200px] font-mono text-sm"
                  />
                ) : (
                  <pre className="whitespace-pre-wrap font-sans text-sm text-gray-700">
                    {coverLetter || "Cover letter will appear here after generation."}
                  </pre>
                )}
                <button
                  type="button"
                  onClick={() => setEditingCl((e) => !e)}
                  className="mt-3 ml-auto flex items-center gap-1 text-sm font-medium text-brand-600 hover:underline"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  {editingCl ? "Done editing" : "Edit cover letter"}
                </button>
              </div>
            </section>
          </div>
        </div>

        <div className="space-y-4">
          {job && <JobDetailsSidebar job={job} />}
          <div className="space-y-3">
            <Button
              className="w-full"
              onClick={() => saveAndContinue("applied")}
              disabled={!cv && !coverLetter}
            >
              Save &amp; continue
            </Button>
            <Button variant="secondary" className="w-full" onClick={() => saveAndContinue("saved")}>
              Save as draft
            </Button>
            <Link href={`/applications/${id}`} className="block text-center text-sm text-brand-600 hover:underline">
              Skip to application details
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
