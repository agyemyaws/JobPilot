export type ProfileSection =
  | "all"
  | "personal"
  | "experiences"
  | "education"
  | "skills"
  | "projects"
  | "achievements";

export const PROFILE_SECTION_LABELS: Record<Exclude<ProfileSection, "all">, string> = {
  personal: "Personal information",
  experiences: "Work experience",
  education: "Education",
  skills: "Skills",
  projects: "Projects",
  achievements: "Achievements",
};

export function isSectionVisible(section: ProfileSection, target: ProfileSection) {
  return section === "all" || section === target;
}
