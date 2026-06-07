import type {
  AchievementPayload,
  Application,
  AuthMe,
  EducationPayload,
  ExperiencePayload,
  GeneratedContent,
  Job,
  PersonalPayload,
  Profile,
  ProjectPayload,
  SkillsPayload,
} from "@/lib/types";
import { getValidAccessToken } from "@/lib/auth-session";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

function formatErrorDetail(detail: unknown): string {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) => {
        if (typeof item === "object" && item && "msg" in item) {
          return String((item as { msg: string }).msg);
        }
        return JSON.stringify(item);
      })
      .join("; ");
  }
  if (detail && typeof detail === "object" && "message" in detail) {
    return String((detail as { message: string }).message);
  }
  return JSON.stringify(detail);
}

async function parseResponse<T>(response: Response): Promise<T> {
  if (response.status === 204) {
    if (!response.ok) {
      throw new Error("Request failed");
    }
    return undefined as T;
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = (data as { detail?: unknown }).detail ?? "Request failed";
    throw new Error(formatErrorDetail(detail));
  }
  return data as T;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = await getValidAccessToken();
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...(options.headers ?? {}),
      },
    });
  } catch {
    throw new Error(
      `Cannot reach the API at ${API_URL}. Is the backend running? (uvicorn app.main:app --reload)`
    );
  }
  return parseResponse<T>(response);
}

export async function getAuthMe(): Promise<AuthMe> {
  return apiFetch<AuthMe>("/auth/me");
}

export async function getProfile(): Promise<Profile> {
  return apiFetch<Profile>("/profile");
}

export type {
  AchievementPayload,
  EducationPayload,
  ExperiencePayload,
  PersonalPayload,
  ProjectPayload,
  SkillsPayload,
} from "@/lib/types";

export async function savePersonal(payload: PersonalPayload) {
  return apiFetch("/profile/personal", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function saveExperience(payload: ExperiencePayload) {
  return apiFetch("/profile/experience", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateExperience(id: string, payload: ExperiencePayload) {
  return apiFetch(`/profile/experience/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteExperience(id: string) {
  return apiFetch(`/profile/experience/${id}`, { method: "DELETE" });
}

export async function saveProject(payload: ProjectPayload) {
  return apiFetch("/profile/project", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateProject(id: string, payload: ProjectPayload) {
  return apiFetch(`/profile/project/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteProject(id: string) {
  return apiFetch(`/profile/project/${id}`, { method: "DELETE" });
}

export async function saveSkills(payload: SkillsPayload) {
  return apiFetch("/profile/skills", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateSkills(id: string, payload: SkillsPayload) {
  return apiFetch(`/profile/skills/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteSkills(id: string) {
  return apiFetch(`/profile/skills/${id}`, { method: "DELETE" });
}

export async function saveAchievement(payload: AchievementPayload) {
  return apiFetch("/profile/achievement", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateAchievement(id: string, payload: AchievementPayload) {
  return apiFetch(`/profile/achievement/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteAchievement(id: string) {
  return apiFetch(`/profile/achievement/${id}`, { method: "DELETE" });
}

export async function saveEducation(payload: EducationPayload) {
  return apiFetch("/profile/education", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateEducation(id: string, payload: EducationPayload) {
  return apiFetch(`/profile/education/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteEducation(id: string) {
  return apiFetch(`/profile/education/${id}`, { method: "DELETE" });
}

export async function listApplications(): Promise<Application[]> {
  return apiFetch<Application[]>("/applications");
}

export async function getApplication(id: string): Promise<Application> {
  return apiFetch<Application>(`/applications/${id}`);
}

export async function createApplication(jobId: string, notes?: string): Promise<Application> {
  return apiFetch<Application>("/applications", {
    method: "POST",
    body: JSON.stringify({ job_id: jobId, notes: notes ?? null }),
  });
}

export async function updateApplication(
  id: string,
  body: { status?: string; notes?: string }
): Promise<Application> {
  return apiFetch<Application>(`/applications/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export async function ingestJob(body: {
  url?: string | null;
  raw_text?: string | null;
}): Promise<Job> {
  return apiFetch<Job>("/jobs/ingest", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function getJob(id: string): Promise<Job> {
  return apiFetch<Job>(`/jobs/${id}`);
}

export async function listJobs(): Promise<{ items: Job[]; total: number }> {
  return apiFetch<{ items: Job[]; total: number }>("/jobs");
}

export async function generateContent(
  applicationId: string,
  contentType: "cv" | "cover_letter"
): Promise<GeneratedContent> {
  return apiFetch<GeneratedContent>(`/applications/${applicationId}/generate`, {
    method: "POST",
    body: JSON.stringify({ content_type: contentType }),
  });
}

export async function listGeneratedContent(applicationId: string): Promise<GeneratedContent[]> {
  return apiFetch<GeneratedContent[]>(`/applications/${applicationId}/content`);
}
