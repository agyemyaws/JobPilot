"use client";

import {
  Award,
  Briefcase,
  FolderKanban,
  GraduationCap,
  Link2,
  MapPin,
  Pencil,
  Sparkles,
  User,
} from "lucide-react";
import type { Profile } from "@/lib/types";
import type { ProfileSection } from "@/lib/profile-sections";

function formatDateRange(start: string, end?: string | null) {
  const endLabel = end?.trim() ? end : "Present";
  return `${start} – ${endLabel}`;
}

function TagList({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {items.map((item) => (
        <span
          key={item}
          className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-700"
        >
          {item}
        </span>
      ))}
    </div>
  );
}

function Section({
  title,
  icon: Icon,
  count,
  empty,
  onEdit,
  children,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  count: number;
  empty: string;
  onEdit?: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="card">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Icon className="h-5 w-5 text-brand-600" />
          <h3 className="font-bold text-gray-900">{title}</h3>
          {count > 0 && (
            <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-500">
              {count}
            </span>
          )}
        </div>
        {onEdit && (
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:text-brand-700"
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit
          </button>
        )}
      </div>
      {count === 0 ? (
        <p className="text-sm text-gray-500">{empty}</p>
      ) : (
        <div className="space-y-4">{children}</div>
      )}
    </section>
  );
}

export function ProfileView({
  profile,
  onEditSection,
  hideSections = [],
  onSetUp,
}: {
  profile: Profile;
  onEditSection?: (section: Exclude<ProfileSection, "all">) => void;
  hideSections?: ProfileSection[];
  onSetUp?: () => void;
}) {
  const hidden = new Set(hideSections);

  const hasPersonal =
    profile.full_name ||
    profile.current_title ||
    profile.location ||
    profile.summary;

  const filledExperiences =
    profile.experiences?.filter((e) => e.title.trim() && e.company.trim()) ?? [];
  const filledProjects =
    profile.projects?.filter((p) => p.name.trim() && p.role.trim()) ?? [];
  const filledSkills =
    profile.skills?.filter((s) => s.category.trim() && (s.skills?.length ?? 0) > 0) ?? [];
  const filledAchievements =
    profile.achievements?.filter((a) => a.title.trim() && a.description.trim()) ?? [];
  const filledEducation =
    profile.education?.filter((e) => e.degree.trim() && e.institution.trim()) ?? [];

  const isEmpty =
    !hasPersonal &&
    filledExperiences.length === 0 &&
    filledProjects.length === 0 &&
    filledSkills.length === 0 &&
    filledAchievements.length === 0 &&
    filledEducation.length === 0;

  if (isEmpty) {
    return (
      <div className="card py-16 text-center">
        <Sparkles className="mx-auto h-10 w-10 text-gray-300" />
        <h3 className="mt-4 text-lg font-semibold text-gray-900">No profile yet</h3>
        <p className="mx-auto mt-2 max-w-sm text-sm text-gray-500">
          Add your experience, skills, and background so JobPilot can tailor applications and
          fit scores for you.
        </p>
        {onSetUp && (
          <button
            type="button"
            onClick={onSetUp}
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
          >
            <Pencil className="h-4 w-4" />
            Set up profile
          </button>
        )}
      </div>
    );
  }

  const edit = (section: Exclude<ProfileSection, "all">) =>
    onEditSection ? () => onEditSection(section) : undefined;

  return (
    <div className="space-y-6">
      {!hidden.has("personal") && (
        <section className="card">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-2">
              <User className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
              <div>
                {hasPersonal ? (
                  <>
                    <h2 className="text-2xl font-bold text-gray-900">
                      {profile.full_name || "Your name"}
                    </h2>
                    {profile.current_title && (
                      <p className="mt-1 text-lg text-gray-600">{profile.current_title}</p>
                    )}
                    {profile.location && (
                      <p className="mt-2 flex items-center gap-1.5 text-sm text-gray-500">
                        <MapPin className="h-4 w-4" />
                        {profile.location}
                      </p>
                    )}
                  </>
                ) : (
                  <>
                    <h3 className="font-bold text-gray-900">Personal information</h3>
                    <p className="mt-1 text-sm text-gray-500">No personal details added yet.</p>
                  </>
                )}
              </div>
            </div>
            {onEditSection && (
              <button
                type="button"
                onClick={() => onEditSection("personal")}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:text-brand-700"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </button>
            )}
          </div>
          {profile.summary && (
            <p className="mt-4 text-sm leading-relaxed text-gray-600">{profile.summary}</p>
          )}
          {(profile.linkedin_url || profile.github_url) && (
            <div className="mt-4 flex flex-wrap gap-4">
              {profile.linkedin_url && (
                <a
                  href={profile.linkedin_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:underline"
                >
                  <Link2 className="h-4 w-4" />
                  LinkedIn
                </a>
              )}
              {profile.github_url && (
                <a
                  href={profile.github_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:underline"
                >
                  <Link2 className="h-4 w-4" />
                  GitHub
                </a>
              )}
            </div>
          )}
        </section>
      )}

      {!hidden.has("experiences") && (
        <Section
          title="Work experience"
          icon={Briefcase}
          count={filledExperiences.length}
          empty="No work experience added yet."
          onEdit={edit("experiences")}
        >
          {filledExperiences.map((exp) => (
            <div
              key={exp.id ?? `${exp.company}-${exp.title}`}
              className="rounded-lg border border-surface-border p-4"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="font-semibold text-gray-900">{exp.title}</p>
                  <p className="text-sm text-gray-600">{exp.company}</p>
                </div>
                <p className="text-sm text-gray-500">
                  {formatDateRange(exp.start_date, exp.end_date)}
                </p>
              </div>
              {(exp.achievements?.length ?? 0) > 0 && (
                <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-gray-600">
                  {exp.achievements!.map((a) => (
                    <li key={a}>{a}</li>
                  ))}
                </ul>
              )}
              <TagList items={exp.tech_stack ?? []} />
            </div>
          ))}
        </Section>
      )}

      {!hidden.has("education") && (
        <Section
          title="Education"
          icon={GraduationCap}
          count={filledEducation.length}
          empty="No education added yet."
          onEdit={edit("education")}
        >
          {filledEducation.map((edu) => (
            <div
              key={edu.id ?? `${edu.institution}-${edu.degree}`}
              className="rounded-lg border border-surface-border p-4"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="font-semibold text-gray-900">{edu.degree}</p>
                  <p className="text-sm text-gray-600">{edu.institution}</p>
                  {edu.grade && <p className="text-sm text-gray-500">{edu.grade}</p>}
                </div>
                <p className="text-sm text-gray-500">
                  {formatDateRange(edu.start_date, edu.end_date)}
                </p>
              </div>
              {edu.description && (
                <p className="mt-2 text-sm text-gray-600">{edu.description}</p>
              )}
            </div>
          ))}
        </Section>
      )}

      {!hidden.has("skills") && (
        <Section
          title="Skills"
          icon={Sparkles}
          count={filledSkills.length}
          empty="No skills added yet."
          onEdit={edit("skills")}
        >
          {filledSkills.map((group) => (
            <div
              key={group.id ?? group.category}
              className="rounded-lg border border-surface-border p-4"
            >
              <p className="text-sm font-semibold text-gray-800">{group.category}</p>
              <TagList items={group.skills ?? []} />
            </div>
          ))}
        </Section>
      )}

      {!hidden.has("projects") && (
        <Section
          title="Projects"
          icon={FolderKanban}
          count={filledProjects.length}
          empty="No projects added yet."
          onEdit={edit("projects")}
        >
          {filledProjects.map((project) => (
            <div
              key={project.id ?? project.name}
              className="rounded-lg border border-surface-border p-4"
            >
              <p className="font-semibold text-gray-900">{project.name}</p>
              <p className="text-sm text-gray-600">{project.role}</p>
              <p className="mt-2 text-sm text-gray-600">{project.description}</p>
              {project.metric && (
                <p className="mt-2 text-sm font-medium text-emerald-700">{project.metric}</p>
              )}
              <TagList items={project.tech_stack ?? []} />
            </div>
          ))}
        </Section>
      )}

      {!hidden.has("achievements") && (
        <Section
          title="Achievements"
          icon={Award}
          count={filledAchievements.length}
          empty="No achievements added yet."
          onEdit={edit("achievements")}
        >
          {filledAchievements.map((ach) => (
            <div
              key={ach.id ?? ach.title}
              className="rounded-lg border border-surface-border p-4"
            >
              <p className="font-semibold text-gray-900">{ach.title}</p>
              <p className="text-sm text-gray-500">{ach.context}</p>
              <p className="mt-2 text-sm text-gray-600">{ach.description}</p>
              {ach.metric && (
                <p className="mt-2 text-sm font-medium text-emerald-700">{ach.metric}</p>
              )}
              <TagList items={ach.skills_demonstrated ?? []} />
            </div>
          ))}
        </Section>
      )}
    </div>
  );
}
