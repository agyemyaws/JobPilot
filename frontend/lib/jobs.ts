import { getJob } from "@/lib/api";
import type { Job } from "@/lib/types";

export async function waitForParsed(jobId: string, maxAttempts = 30): Promise<Job> {
  for (let i = 0; i < maxAttempts; i++) {
    const job = await getJob(jobId);
    if (job.status === "parsed") return job;
    if (job.status === "failed") {
      throw new Error("Job parsing failed. Try pasting the description instead.");
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw new Error("Parsing is taking longer than expected. Refresh the job page in a moment.");
}

export function jobDisplayTitle(job: Job): string {
  const jd = job.parsed_jd;
  if (jd?.title && jd?.company) return `${jd.title} at ${jd.company}`;
  if (jd?.title) return jd.title;
  if (jd?.company) return jd.company;
  if (job.url) {
    try {
      return new URL(job.url).hostname;
    } catch {
      return "Untitled job";
    }
  }
  return "Untitled job";
}

export function isJobProcessing(status: string): boolean {
  return status === "pending" || status === "processing";
}
