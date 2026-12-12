import { aboutHandlers } from "@/lib/about-api";
import {
  TECHNICAL_SKILL_LIMITS,
  type TechnicalSkillInput,
  technicalIconNames,
} from "@/lib/about-section-data";
import { getStoredTechnicalSkills } from "@/lib/about-sections";

export const runtime = "nodejs";

function validId(value: unknown): value is string {
  return typeof value === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(value);
}
function parseInput(payload: unknown): { input?: TechnicalSkillInput; error?: string } {
  if (!payload || typeof payload !== "object") return { error: "Invalid technical skill." };
  const candidate = payload as Record<string, unknown>;
  if (
    typeof candidate.title !== "string" ||
    typeof candidate.description !== "string" ||
    !Array.isArray(candidate.tags)
  ) {
    return { error: "Invalid technical skill." };
  }

  const tags = candidate.tags.map((value) => {
    if (!value || typeof value !== "object") return null;
    const tag = value as Record<string, unknown>;
    if (!validId(tag.id) || typeof tag.name !== "string" || typeof tag.icon !== "string") {
      return null;
    }
    return { id: tag.id, name: tag.name.trim(), icon: tag.icon };
  });
  const input = {
    title: candidate.title.trim(),
    description: candidate.description.trim(),
    tags: tags.filter((tag): tag is NonNullable<typeof tag> => Boolean(tag)),
  };
  if (tags.some((tag) => tag === null) || tags.length > TECHNICAL_SKILL_LIMITS.tags) {
    return { error: `Use up to ${TECHNICAL_SKILL_LIMITS.tags} valid tags.` };
  }
  if (!input.title || input.title.length > TECHNICAL_SKILL_LIMITS.title) {
    return { error: `Title must be between 1 and ${TECHNICAL_SKILL_LIMITS.title} characters.` };
  }
  if (!input.description || input.description.length > TECHNICAL_SKILL_LIMITS.description) {
    return {
      error: `Description must be between 1 and ${TECHNICAL_SKILL_LIMITS.description} characters.`,
    };
  }
  if (
    input.tags.some(
      (tag) =>
        !tag.name ||
        tag.name.length > TECHNICAL_SKILL_LIMITS.tagName ||
        !technicalIconNames.has(tag.icon),
    )
  ) {
    return {
      error: `Each tag needs a name of up to ${TECHNICAL_SKILL_LIMITS.tagName} characters and a supported icon.`,
    };
  }
  return { input };
}

export const { GET, POST, PATCH, DELETE } = aboutHandlers(
  "skills",
  "skill",
  getStoredTechnicalSkills,
  parseInput,
  { images: [] },
);
