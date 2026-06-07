"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  deleteAchievement,
  deleteEducation,
  deleteExperience,
  deleteProject,
  deleteSkills,
  getProfile,
  saveAchievement,
  saveEducation,
  saveExperience,
  savePersonal,
  saveProject,
  saveSkills,
  updateAchievement,
  updateEducation,
  updateExperience,
  updateProject,
  updateSkills,
} from "@/lib/api";
import type {
  AchievementPayload,
  EducationPayload,
  ExperiencePayload,
  PersonalPayload,
  ProjectPayload,
  SkillsPayload,
} from "@/lib/types";
import { useAuthStore } from "@/lib/auth-store";
import { isSectionVisible, type ProfileSection } from "@/lib/profile-sections";

type SectionIds = {
  experiences: Set<string>;
  projects: Set<string>;
  skills: Set<string>;
  achievements: Set<string>;
  education: Set<string>;
};

const emptyPersonal = (): PersonalPayload => ({
  full_name: "",
  current_title: "",
  location: "",
  summary: "",
  linkedin_url: "",
  github_url: "",
});

const emptyExperience = (): ExperiencePayload => ({
  title: "",
  company: "",
  start_date: "",
  end_date: "",
  achievements: [],
  tech_stack: [],
});

const emptyProject = (): ProjectPayload => ({
  name: "",
  role: "",
  description: "",
  tech_stack: [],
  metric: "",
});

const emptySkills = (): SkillsPayload => ({
  category: "",
  skills: [],
});

const emptyAchievement = (): AchievementPayload => ({
  title: "",
  context: "",
  description: "",
  metric: "",
  skills_demonstrated: [],
});

const emptyEducation = (): EducationPayload => ({
  degree: "",
  institution: "",
  grade: "",
  start_date: "",
  end_date: "",
  description: "",
});

function parseList(value: string): string[] {
  return value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function stripId<T extends { id?: string }>(item: T): Omit<T, "id"> {
  const { id: _id, ...rest } = item;
  return rest;
}

export function ProfileEditor({
  section = "all",
  onSaved,
  onCancel,
}: {
  section?: ProfileSection;
  onSaved?: () => void;
  onCancel?: () => void;
}) {
  const show = (s: Exclude<ProfileSection, "all">) => isSectionVisible(section, s);
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [initialIds, setInitialIds] = useState<SectionIds>({
    experiences: new Set(),
    projects: new Set(),
    skills: new Set(),
    achievements: new Set(),
    education: new Set(),
  });

  const [personal, setPersonal] = useState<PersonalPayload>(emptyPersonal());
  const [experiences, setExperiences] = useState<ExperiencePayload[]>([emptyExperience()]);
  const [projects, setProjects] = useState<ProjectPayload[]>([]);
  const [skills, setSkills] = useState<SkillsPayload[]>([emptySkills()]);
  const [achievements, setAchievements] = useState<AchievementPayload[]>([]);
  const [education, setEducation] = useState<EducationPayload[]>([emptyEducation()]);

  const { data: profile, isLoading, isFetching, isError, error: loadError } = useQuery({
    queryKey: ["profile"],
    queryFn: getProfile,
    enabled: !!accessToken,
    staleTime: 30_000,
  });

  useEffect(() => {
    if (!profile) return;

    setPersonal({
      full_name: profile.full_name ?? "",
      current_title: profile.current_title ?? "",
      location: profile.location ?? "",
      summary: profile.summary ?? "",
      linkedin_url: profile.linkedin_url ?? "",
      github_url: profile.github_url ?? "",
    });
    setExperiences(profile.experiences?.length ? profile.experiences : [emptyExperience()]);
    setProjects(profile.projects ?? []);
    setSkills(profile.skills?.length ? profile.skills : [emptySkills()]);
    setAchievements(profile.achievements ?? []);
    setEducation(profile.education?.length ? profile.education : [emptyEducation()]);
    setInitialIds({
      experiences: new Set(profile.experiences?.map((e) => e.id).filter(Boolean) as string[]),
      projects: new Set(profile.projects?.map((p) => p.id).filter(Boolean) as string[]),
      skills: new Set(profile.skills?.map((s) => s.id).filter(Boolean) as string[]),
      achievements: new Set(profile.achievements?.map((a) => a.id).filter(Boolean) as string[]),
      education: new Set(profile.education?.map((e) => e.id).filter(Boolean) as string[]),
    });
  }, [profile]);

  async function syncSection<T extends { id?: string }>(
    items: T[],
    ids: Set<string>,
    isFilled: (item: T) => boolean,
    create: (payload: Omit<T, "id">) => Promise<unknown>,
    update: (id: string, payload: Omit<T, "id">) => Promise<unknown>,
    remove: (id: string) => Promise<unknown>
  ) {
    const currentIds = new Set(items.map((item) => item.id).filter(Boolean) as string[]);
    for (const id of ids) {
      if (!currentIds.has(id)) {
        await remove(id);
      }
    }
    for (const item of items) {
      if (!isFilled(item)) continue;
      const payload = stripId(item);
      if (item.id) {
        await update(item.id, payload);
      } else {
        await create(payload);
      }
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setStatus("Saving profile...");
    setSaving(true);
    try {
      if (show("personal")) {
        await savePersonal(personal);
      }
      if (show("experiences")) {
        await syncSection(
          experiences,
          initialIds.experiences,
          (item) => Boolean(item.title.trim() && item.company.trim() && item.start_date.trim()),
          saveExperience,
          updateExperience,
          deleteExperience
        );
      }
      if (show("education")) {
        await syncSection(
          education,
          initialIds.education,
          (item) =>
            Boolean(item.degree.trim() && item.institution.trim() && item.start_date.trim()),
          saveEducation,
          updateEducation,
          deleteEducation
        );
      }
      if (show("projects")) {
        await syncSection(
          projects,
          initialIds.projects,
          (item) => Boolean(item.name.trim() && item.role.trim() && item.description.trim()),
          saveProject,
          updateProject,
          deleteProject
        );
      }
      if (show("skills")) {
        await syncSection(
          skills,
          initialIds.skills,
          (item) => Boolean(item.category.trim() && (item.skills?.length ?? 0) > 0),
          saveSkills,
          updateSkills,
          deleteSkills
        );
      }
      if (show("achievements")) {
        await syncSection(
          achievements,
          initialIds.achievements,
          (item) =>
            Boolean(
              item.title.trim() &&
                item.context.trim() &&
                item.description.trim() &&
                item.metric.trim()
            ),
          saveAchievement,
          updateAchievement,
          deleteAchievement
        );
      }

      await queryClient.invalidateQueries({ queryKey: ["profile"] });
      setStatus("Profile saved successfully.");
      onSaved?.();
    } catch (err) {
      setError((err as Error).message);
      setStatus("");
    } finally {
      setSaving(false);
    }
  }

  const hasExistingProfile = Boolean(profile?.id);
  const profileLoading = isLoading && !profile;

  return (
    <form onSubmit={handleSubmit} className="relative space-y-8">
      {profileLoading && (
        <div className="absolute inset-0 z-10 flex items-center justify-center rounded-xl bg-white/70">
          <p className="text-sm text-gray-500">Loading profile...</p>
        </div>
      )}
      {isFetching && !profileLoading && (
        <p className="text-xs text-gray-400">Refreshing profile...</p>
      )}
      {section === "all" && (
        <>
          <div className="card border-dashed border-2 bg-gray-50/50 text-center">
            <Upload className="mx-auto h-8 w-8 text-gray-400" />
            <h3 className="mt-3 font-bold text-gray-900">Upload your CV</h3>
            <p className="mt-1 text-sm text-gray-500">Drag and drop your CV here (PDF, DOCX)</p>
            <Button variant="secondary" type="button" className="mt-4" disabled>
              Browse files
            </Button>
            <p className="mt-2 text-xs text-gray-400">
              CV parsing coming soon — use the form below.
            </p>
          </div>

          <div className="relative flex items-center py-2">
            <div className="flex-1 border-t border-surface-border" />
            <span className="px-4 text-sm text-gray-400">OR</span>
            <div className="flex-1 border-t border-surface-border" />
          </div>
        </>
      )}

      {show("personal") && (
      <section className="card space-y-4">
        <SectionHeader
          title="Personal information"
          description="Your headline details used across applications."
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Full name"
            placeholder="Enter your full name"
            value={personal.full_name ?? ""}
            onChange={(v) => setPersonal({ ...personal, full_name: v })}
          />
          <Field
            label="Current title"
            placeholder="e.g. Software Engineer"
            value={personal.current_title ?? ""}
            onChange={(v) => setPersonal({ ...personal, current_title: v })}
          />
          <Field
            label="Location"
            placeholder="e.g. San Francisco, CA"
            value={personal.location ?? ""}
            onChange={(v) => setPersonal({ ...personal, location: v })}
          />
          <Field
            label="LinkedIn"
            placeholder="https://linkedin.com/in/..."
            value={personal.linkedin_url ?? ""}
            onChange={(v) => setPersonal({ ...personal, linkedin_url: v })}
          />
          <Field
            label="GitHub"
            placeholder="https://github.com/..."
            value={personal.github_url ?? ""}
            onChange={(v) => setPersonal({ ...personal, github_url: v })}
          />
        </div>
        <TextField
          label="Summary"
          placeholder="Brief professional summary"
          value={personal.summary ?? ""}
          onChange={(v) => setPersonal({ ...personal, summary: v })}
        />
      </section>
      )}

      {show("experiences") && (
      <ListSection
        title="Work experience"
        description="Roles and achievements that power your CV and fit scores."
        items={experiences}
        onAdd={() => setExperiences([...experiences, emptyExperience()])}
        onRemove={(index) => setExperiences(experiences.filter((_, i) => i !== index))}
        renderItem={(item, index) => (
          <div className="space-y-4 rounded-lg border border-surface-border p-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Job title"
                placeholder="e.g. Product Manager"
                value={item.title}
                onChange={(v) => {
                  const next = [...experiences];
                  next[index] = { ...item, title: v };
                  setExperiences(next);
                }}
              />
              <Field
                label="Company"
                placeholder="e.g. Google"
                value={item.company}
                onChange={(v) => {
                  const next = [...experiences];
                  next[index] = { ...item, company: v };
                  setExperiences(next);
                }}
              />
              <Field
                label="Start date"
                placeholder="YYYY-MM"
                value={item.start_date}
                onChange={(v) => {
                  const next = [...experiences];
                  next[index] = { ...item, start_date: v };
                  setExperiences(next);
                }}
              />
              <Field
                label="End date"
                placeholder="YYYY-MM or leave empty"
                value={item.end_date ?? ""}
                onChange={(v) => {
                  const next = [...experiences];
                  next[index] = { ...item, end_date: v || null };
                  setExperiences(next);
                }}
              />
            </div>
            <TextField
              label="Achievements"
              placeholder="One achievement per line"
              value={(item.achievements ?? []).join("\n")}
              onChange={(v) => {
                const next = [...experiences];
                next[index] = { ...item, achievements: v.split("\n").filter(Boolean) };
                setExperiences(next);
              }}
            />
            <Field
              label="Tech stack"
              placeholder="Python, FastAPI, PostgreSQL"
              value={(item.tech_stack ?? []).join(", ")}
              onChange={(v) => {
                const next = [...experiences];
                next[index] = { ...item, tech_stack: parseList(v) };
                setExperiences(next);
              }}
            />
          </div>
        )}
      />
      )}

      {show("education") && (
      <ListSection
        title="Education"
        description="Degrees, certifications, and academic background."
        items={education}
        onAdd={() => setEducation([...education, emptyEducation()])}
        onRemove={(index) => setEducation(education.filter((_, i) => i !== index))}
        renderItem={(item, index) => (
          <div className="space-y-4 rounded-lg border border-surface-border p-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Degree"
                placeholder="e.g. BSc Computer Science"
                value={item.degree}
                onChange={(v) => {
                  const next = [...education];
                  next[index] = { ...item, degree: v };
                  setEducation(next);
                }}
              />
              <Field
                label="Institution"
                placeholder="e.g. University of Ghana"
                value={item.institution}
                onChange={(v) => {
                  const next = [...education];
                  next[index] = { ...item, institution: v };
                  setEducation(next);
                }}
              />
              <Field
                label="Grade"
                placeholder="e.g. First Class"
                value={item.grade ?? ""}
                onChange={(v) => {
                  const next = [...education];
                  next[index] = { ...item, grade: v || null };
                  setEducation(next);
                }}
              />
              <Field
                label="Start date"
                placeholder="YYYY-MM"
                value={item.start_date}
                onChange={(v) => {
                  const next = [...education];
                  next[index] = { ...item, start_date: v };
                  setEducation(next);
                }}
              />
              <Field
                label="End date"
                placeholder="YYYY-MM or leave empty"
                value={item.end_date ?? ""}
                onChange={(v) => {
                  const next = [...education];
                  next[index] = { ...item, end_date: v || null };
                  setEducation(next);
                }}
              />
            </div>
            <TextField
              label="Description"
              placeholder="Relevant coursework, honors, or activities"
              value={item.description ?? ""}
              onChange={(v) => {
                const next = [...education];
                next[index] = { ...item, description: v || null };
                setEducation(next);
              }}
            />
          </div>
        )}
      />
      )}

      {show("projects") && (
      <ListSection
        title="Projects"
        description="Side projects, open source, or portfolio work."
        items={projects}
        onAdd={() => setProjects([...projects, emptyProject()])}
        onRemove={(index) => setProjects(projects.filter((_, i) => i !== index))}
        emptyLabel="Add a project"
        renderItem={(item, index) => (
          <div className="space-y-4 rounded-lg border border-surface-border p-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Project name"
                placeholder="e.g. JobPilot"
                value={item.name}
                onChange={(v) => {
                  const next = [...projects];
                  next[index] = { ...item, name: v };
                  setProjects(next);
                }}
              />
              <Field
                label="Your role"
                placeholder="e.g. Lead Developer"
                value={item.role}
                onChange={(v) => {
                  const next = [...projects];
                  next[index] = { ...item, role: v };
                  setProjects(next);
                }}
              />
            </div>
            <TextField
              label="Description"
              placeholder="What you built and why it matters"
              value={item.description}
              onChange={(v) => {
                const next = [...projects];
                next[index] = { ...item, description: v };
                setProjects(next);
              }}
            />
            <Field
              label="Tech stack"
              placeholder="Next.js, Python, Supabase"
              value={(item.tech_stack ?? []).join(", ")}
              onChange={(v) => {
                const next = [...projects];
                next[index] = { ...item, tech_stack: parseList(v) };
                setProjects(next);
              }}
            />
            <Field
              label="Outcome metric"
              placeholder="e.g. 40% faster onboarding"
              value={item.metric ?? ""}
              onChange={(v) => {
                const next = [...projects];
                next[index] = { ...item, metric: v || null };
                setProjects(next);
              }}
            />
          </div>
        )}
      />
      )}

      {show("skills") && (
      <ListSection
        title="Skills"
        description="Group skills by category for better matching."
        items={skills}
        onAdd={() => setSkills([...skills, emptySkills()])}
        onRemove={(index) => setSkills(skills.filter((_, i) => i !== index))}
        renderItem={(item, index) => (
          <div className="space-y-4 rounded-lg border border-surface-border p-4">
            <Field
              label="Category"
              placeholder="e.g. Languages, Frameworks, Tools"
              value={item.category}
              onChange={(v) => {
                const next = [...skills];
                next[index] = { ...item, category: v };
                setSkills(next);
              }}
            />
            <Field
              label="Skills"
              placeholder="JavaScript, Python, Docker"
              value={(item.skills ?? []).join(", ")}
              onChange={(v) => {
                const next = [...skills];
                next[index] = { ...item, skills: parseList(v) };
                setSkills(next);
              }}
            />
          </div>
        )}
      />
      )}

      {show("achievements") && (
      <ListSection
        title="Achievements"
        description="Standout wins with measurable impact."
        items={achievements}
        onAdd={() => setAchievements([...achievements, emptyAchievement()])}
        onRemove={(index) => setAchievements(achievements.filter((_, i) => i !== index))}
        emptyLabel="Add an achievement"
        renderItem={(item, index) => (
          <div className="space-y-4 rounded-lg border border-surface-border p-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Title"
                placeholder="e.g. Reduced deployment time"
                value={item.title}
                onChange={(v) => {
                  const next = [...achievements];
                  next[index] = { ...item, title: v };
                  setAchievements(next);
                }}
              />
              <Field
                label="Context"
                placeholder="e.g. Platform team at Acme"
                value={item.context}
                onChange={(v) => {
                  const next = [...achievements];
                  next[index] = { ...item, context: v };
                  setAchievements(next);
                }}
              />
            </div>
            <TextField
              label="Description"
              placeholder="What you did and how"
              value={item.description}
              onChange={(v) => {
                const next = [...achievements];
                next[index] = { ...item, description: v };
                setAchievements(next);
              }}
            />
            <Field
              label="Metric"
              placeholder="e.g. Cut deploy time from 2h to 15m"
              value={item.metric}
              onChange={(v) => {
                const next = [...achievements];
                next[index] = { ...item, metric: v };
                setAchievements(next);
              }}
            />
            <Field
              label="Skills demonstrated"
              placeholder="Leadership, System design"
              value={(item.skills_demonstrated ?? []).join(", ")}
              onChange={(v) => {
                const next = [...achievements];
                next[index] = { ...item, skills_demonstrated: parseList(v) };
                setAchievements(next);
              }}
            />
          </div>
        )}
      />
      )}

      {(status || error || isError) && (
        <div className="card">
          {status && <p className="text-sm text-emerald-600">{status}</p>}
          {error && <p className="text-sm text-red-600">{error}</p>}
          {isError && (
            <p className="text-sm text-red-600">
              Could not load profile: {(loadError as Error).message}
            </p>
          )}
        </div>
      )}

      <div className="sticky bottom-0 -mx-2 flex items-center justify-between gap-4 rounded-xl border border-surface-border bg-white/95 px-4 py-4 shadow-card backdrop-blur">
        <p className="text-sm text-gray-500">
          {section === "all"
            ? hasExistingProfile
              ? "Add, edit, or remove entries — then save."
              : "Fill in your details to get started."
            : "Save when you're done editing this section."}
        </p>
        <div className="flex shrink-0 gap-3">
          {onCancel && (
            <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>
              Cancel
            </Button>
          )}
          <Button type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save changes"}
          </Button>
        </div>
      </div>
    </form>
  );
}

function SectionHeader({ title, description }: { title: string; description: string }) {
  return (
    <div>
      <h3 className="font-bold text-gray-900">{title}</h3>
      <p className="mt-1 text-sm text-gray-500">{description}</p>
    </div>
  );
}

function ListSection<T>({
  title,
  description,
  items,
  onAdd,
  onRemove,
  renderItem,
  emptyLabel,
}: {
  title: string;
  description: string;
  items: T[];
  onAdd: () => void;
  onRemove: (index: number) => void;
  renderItem: (item: T, index: number) => React.ReactNode;
  emptyLabel?: string;
}) {
  return (
    <section className="card space-y-4">
      <SectionHeader title={title} description={description} />
      {items.length === 0 ? (
        <p className="text-sm text-gray-500">No entries yet.</p>
      ) : (
        <div className="space-y-4">
          {items.map((item, index) => (
            <div key={index} className="relative">
              {items.length >= 1 ? (
                <button
                  type="button"
                  onClick={() => onRemove(index)}
                  className="absolute right-2 top-2 rounded-md p-1.5 text-gray-400 transition hover:bg-red-50 hover:text-red-600"
                  aria-label="Remove entry"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              ) : null}
              {renderItem(item, index)}
            </div>
          ))}
        </div>
      )}
      <button
        type="button"
        onClick={onAdd}
        className="flex items-center gap-1 text-sm font-medium text-brand-600 hover:text-brand-700"
      >
        <Plus className="h-4 w-4" />
        {emptyLabel ?? `Add another ${title.toLowerCase().replace(/s$/, "")}`}
      </button>
    </section>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const id = label.toLowerCase().replace(/\s+/g, "-");
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <input
        id={id}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="input-field"
      />
    </div>
  );
}

function TextField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const id = label.toLowerCase().replace(/\s+/g, "-");
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <textarea
        id={id}
        rows={3}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="input-field resize-y"
      />
    </div>
  );
}
