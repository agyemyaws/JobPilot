"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ingestJob } from "@/lib/api";
import { waitForParsed } from "@/lib/jobs";

type JobIngestFormProps = {
  cancelHref?: string;
  onSubmitted?: () => void;
};

export function JobIngestForm({ cancelHref = "/jobs", onSubmitted }: JobIngestFormProps) {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [rawText, setRawText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim() && !rawText.trim()) {
      setError("Paste a job URL or description to continue.");
      return;
    }
    setError("");
    setLoading(true);
    setStatus("Fetching job page...");
    try {
      const job = await ingestJob({
        url: url.trim() || null,
        raw_text: rawText.trim() || null,
      });
      onSubmitted?.();
      setStatus("Analyzing job description...");
      await waitForParsed(job.id);
      router.push(`/jobs/${job.id}`);
    } catch (err) {
      setError((err as Error).message);
      setStatus("");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card space-y-6">
      <div>
        <label className="label" htmlFor="job-url">
          Job URL
        </label>
        <input
          id="job-url"
          type="url"
          placeholder="https://www.example.com/job-posting"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          className="input-field"
        />
      </div>

      <div className="relative flex items-center py-2">
        <div className="flex-1 border-t border-surface-border" />
        <span className="px-4 text-sm text-gray-400">or</span>
        <div className="flex-1 border-t border-surface-border" />
      </div>

      <div>
        <label className="label" htmlFor="job-desc">
          Job description
        </label>
        <textarea
          id="job-desc"
          rows={8}
          placeholder="Paste the full job description here..."
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          className="input-field resize-y"
        />
      </div>

      {status && <p className="text-sm text-brand-600">{status}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <Button variant="outline" type="button" onClick={() => router.push(cancelHref)}>
          Cancel
        </Button>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
        >
          {loading ? "Working..." : "Fetch & parse job"}
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </form>
  );
}
