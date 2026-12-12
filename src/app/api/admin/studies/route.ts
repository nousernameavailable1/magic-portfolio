import { aboutHandlers } from "@/lib/about-api";
import { STUDY_LIMITS, type StudyEntryInput } from "@/lib/about-section-data";
import { getStoredStudies } from "@/lib/about-sections";

export const runtime = "nodejs";

function parseInput(payload: unknown): { input?: StudyEntryInput; error?: string } {
  if (!payload || typeof payload !== "object") return { error: "Invalid study entry." };
  const candidate = payload as Record<string, unknown>;
  if (typeof candidate.name !== "string" || typeof candidate.description !== "string") {
    return { error: "Invalid study entry." };
  }
  const input = { name: candidate.name.trim(), description: candidate.description.trim() };
  if (!input.name || input.name.length > STUDY_LIMITS.name) {
    return { error: `Name must be between 1 and ${STUDY_LIMITS.name} characters.` };
  }
  if (!input.description || input.description.length > STUDY_LIMITS.description) {
    return {
      error: `Description must be between 1 and ${STUDY_LIMITS.description} characters.`,
    };
  }
  return { input };
}

export const { GET, POST, PATCH, DELETE } = aboutHandlers(
  "studies",
  "study",
  getStoredStudies,
  parseInput,
  {},
);
