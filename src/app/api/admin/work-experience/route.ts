import { aboutHandlers } from "@/lib/about-api";
import { WORK_EXPERIENCE_LIMITS, type WorkExperienceInput } from "@/lib/work-experience-data";
import { getStoredWorkExperiences } from "@/lib/work-experiences";

export const runtime = "nodejs";

function parseInput(payload: unknown): { input?: WorkExperienceInput; error?: string } {
  if (!payload || typeof payload !== "object") return { error: "Invalid work experience." };
  const candidate = payload as Record<string, unknown>;
  if (
    typeof candidate.company !== "string" ||
    typeof candidate.role !== "string" ||
    typeof candidate.timeframe !== "string" ||
    !Array.isArray(candidate.achievements) ||
    !candidate.achievements.every((achievement) => typeof achievement === "string")
  ) {
    return { error: "Invalid work experience." };
  }

  const input = {
    company: candidate.company.trim(),
    role: candidate.role.trim(),
    timeframe: candidate.timeframe.trim(),
    achievements: candidate.achievements.map((achievement) => achievement.trim()),
  };
  if (!input.company || input.company.length > WORK_EXPERIENCE_LIMITS.company) {
    return { error: `Company must be between 1 and ${WORK_EXPERIENCE_LIMITS.company} characters.` };
  }
  if (!input.role || input.role.length > WORK_EXPERIENCE_LIMITS.role) {
    return { error: `Role must be between 1 and ${WORK_EXPERIENCE_LIMITS.role} characters.` };
  }
  if (!input.timeframe || input.timeframe.length > WORK_EXPERIENCE_LIMITS.timeframe) {
    return {
      error: `Timeframe must be between 1 and ${WORK_EXPERIENCE_LIMITS.timeframe} characters.`,
    };
  }
  if (
    input.achievements.length > WORK_EXPERIENCE_LIMITS.achievements ||
    input.achievements.some(
      (achievement) => !achievement || achievement.length > WORK_EXPERIENCE_LIMITS.achievement,
    )
  ) {
    return {
      error: `Use up to ${WORK_EXPERIENCE_LIMITS.achievements} bullet points, each between 1 and ${WORK_EXPERIENCE_LIMITS.achievement} characters.`,
    };
  }
  return { input };
}

export const { GET, POST, PATCH, DELETE } = aboutHandlers(
  "experiences",
  "experience",
  getStoredWorkExperiences,
  parseInput,
  { images: [] },
);
