export type ParsedJD = {
  title?: string | null;
  company?: string | null;
  location?: string | null;
  seniority?: string | null;
  salary_range?: string | null;
  role_type?: string | null;
  required_skills?: string[];
  preferred_skills?: string[];
  responsibilities?: string[];
};

export type Job = {
  id: string;
  url: string | null;
  raw_text: string;
  parsed_jd: ParsedJD | null;
  status: string;
  source: string;
  created_at: string;
  updated_at: string;
};

export type Application = {
  id: string;
  job_id: string;
  status: string;
  fit_score: { overall?: number } | null;
  notes: string | null;
  applied_at: string | null;
  created_at: string;
  updated_at: string;
};

export type GeneratedContent = {
  id: string;
  application_id: string;
  content_type: string;
  content: string;
  prompt_version: string;
  created_at: string;
};

export type AuthMe = { user_id: string; email: string | null };

export type PersonalPayload = {
  full_name?: string | null;
  current_title?: string | null;
  location?: string | null;
  summary?: string | null;
  linkedin_url?: string | null;
  github_url?: string | null;
};

export type ExperiencePayload = {
  id?: string;
  title: string;
  company: string;
  start_date: string;
  end_date?: string | null;
  achievements?: string[];
  tech_stack?: string[];
};

export type ProjectPayload = {
  id?: string;
  name: string;
  role: string;
  description: string;
  tech_stack?: string[];
  metric?: string | null;
};

export type SkillsPayload = {
  id?: string;
  category: string;
  skills?: string[];
};

export type AchievementPayload = {
  id?: string;
  title: string;
  context: string;
  description: string;
  metric: string;
  skills_demonstrated?: string[];
};

export type EducationPayload = {
  id?: string;
  degree: string;
  institution: string;
  grade?: string | null;
  start_date: string;
  end_date?: string | null;
  description?: string | null;
};

export type Profile = PersonalPayload & {
  id?: string | null;
  experiences: ExperiencePayload[];
  projects: ProjectPayload[];
  skills: SkillsPayload[];
  achievements: AchievementPayload[];
  education: EducationPayload[];
};
