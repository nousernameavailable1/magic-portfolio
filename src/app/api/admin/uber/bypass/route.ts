import { bypassHandlers } from "@/lib/moderation-bypass-api";

export const runtime = "nodejs";
export const { GET, PATCH } = bypassHandlers("uber");
