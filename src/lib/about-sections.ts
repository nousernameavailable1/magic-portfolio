import "server-only";
import { resolveTechnicalSkillImages } from "@/lib/about-images";

import {
  type StudyEntry,
  type TechnicalSkillEntry,
  defaultStudies,
  defaultTechnicalSkills,
} from "@/lib/about-section-data";
import { cache } from "react";
import { getCollection } from "./about-api";

const STUDIES_STORE_KEY = "about.studyEntries";
const TECHNICAL_SKILLS_STORE_KEY = "about.technicalSkillEntries";

function copyStudies(studies = defaultStudies) {
  return studies.map((study) => ({ ...study }));
}

function copyTechnicalSkills(skills = defaultTechnicalSkills) {
  return skills.map((skill) => ({
    ...skill,
    tags: skill.tags.map((tag) => ({ ...tag })),
    images: resolveTechnicalSkillImages(skill).map((image) => ({ ...image })),
  }));
}

function isImage(value: unknown) {
  if (!value || typeof value !== "object") return false;
  const image = value as Record<string, unknown>;
  return (
    typeof image.src === "string" &&
    typeof image.alt === "string" &&
    typeof image.width === "number" &&
    typeof image.height === "number"
  );
}

function isStudy(value: unknown): value is StudyEntry {
  if (!value || typeof value !== "object") return false;
  const study = value as Record<string, unknown>;
  return (
    typeof study.id === "string" &&
    typeof study.name === "string" &&
    typeof study.description === "string"
  );
}

function isTechnicalSkill(value: unknown): value is TechnicalSkillEntry {
  if (!value || typeof value !== "object") return false;
  const skill = value as Record<string, unknown>;
  return (
    typeof skill.id === "string" &&
    typeof skill.title === "string" &&
    typeof skill.description === "string" &&
    Array.isArray(skill.tags) &&
    skill.tags.every(
      (tag) =>
        Boolean(tag) &&
        typeof tag === "object" &&
        typeof (tag as Record<string, unknown>).id === "string" &&
        typeof (tag as Record<string, unknown>).name === "string" &&
        typeof (tag as Record<string, unknown>).icon === "string",
    ) &&
    Array.isArray(skill.images) &&
    skill.images.every(isImage)
  );
}

function parseList<T>(
  value: string | undefined,
  guard: (item: unknown) => item is T,
  fallback: T[],
) {
  if (!value) return fallback;
  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed) && parsed.every(guard) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export const getStoredStudies = getCollection(STUDIES_STORE_KEY, (value) => {
  return parseList(value, isStudy, copyStudies());
});

export const getStudies = cache(async () => {
  try {
    return (await getStoredStudies()).items;
  } catch {
    return copyStudies();
  }
});

export const getStoredTechnicalSkills = getCollection(TECHNICAL_SKILLS_STORE_KEY, (value) => {
  return parseList(value, isTechnicalSkill, copyTechnicalSkills()).map((skill) => ({
    ...skill,
    images: resolveTechnicalSkillImages(skill),
  }));
});

export const getTechnicalSkills = cache(async () => {
  try {
    return (await getStoredTechnicalSkills()).items;
  } catch {
    return copyTechnicalSkills();
  }
});
