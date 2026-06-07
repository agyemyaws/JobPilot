"use client";

import { ParsedJobView } from "@/components/jobs/ParsedJobView";
import type { Job } from "@/lib/types";

export function JobDetailsSidebar({ job }: { job: Job }) {
  return <ParsedJobView job={job} variant="compact" />;
}
