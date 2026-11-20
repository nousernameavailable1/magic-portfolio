import { moderationHandlers } from "@/lib/moderation-api";

export const runtime = "nodejs";
export const { GET, PATCH, DELETE } = moderationHandlers("uber");
