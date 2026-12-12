import "server-only";
import { resolveAboutImages } from "@/lib/about-images";

import { type WorkExperience, defaultWorkExperiences } from "@/lib/work-experience-data";
import { cache } from "react";
import { getCollection } from "./about-api";

const STORE_KEY = "about.workExperiences";

function copyDefaults() {
  return defaultWorkExperiences.map((experience) => ({
    ...experience,
    achievements: [...experience.achievements],
    images: experience.images.map((image) => ({ ...image })),
  }));
}

function isWorkExperience(value: unknown): value is WorkExperience {
  if (!value || typeof value !== "object") return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.id === "string" &&
    typeof entry.company === "string" &&
    typeof entry.role === "string" &&
    typeof entry.timeframe === "string" &&
    Array.isArray(entry.achievements) &&
    entry.achievements.every((achievement) => typeof achievement === "string") &&
    Array.isArray(entry.images) &&
    entry.images.every(
      (image) =>
        Boolean(image) &&
        typeof image === "object" &&
        typeof (image as Record<string, unknown>).src === "string" &&
        typeof (image as Record<string, unknown>).alt === "string" &&
        typeof (image as Record<string, unknown>).width === "number" &&
        typeof (image as Record<string, unknown>).height === "number",
    )
  );
}

function parseStoredExperiences(value: string | undefined) {
  if (!value) return copyDefaults();
  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed) && parsed.every(isWorkExperience) ? parsed : copyDefaults();
  } catch {
    return copyDefaults();
  }
}

export const getStoredWorkExperiences = getCollection(STORE_KEY, (value) => {
  return parseStoredExperiences(value).map((experience) => ({
    ...experience,
    images: resolveAboutImages(experience.images),
  }));
});

export const getWorkExperiences = cache(async () => {
  try {
    return (await getStoredWorkExperiences()).items;
  } catch {
    return copyDefaults();
  }
});
