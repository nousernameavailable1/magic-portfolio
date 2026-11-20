import { createHmac } from "node:crypto";

type RateLimitEntry = { count: number; resetAt: number };
const submissions = new Map<string, RateLimitEntry>();
const reactions = new Map<string, RateLimitEntry>();
const rideReviews = new Map<string, RateLimitEntry>();
const notePasswords = new Map<string, RateLimitEntry>();
const loginAttempts = new Map<string, RateLimitEntry>();
const WINDOW_MS = 10 * 1000;
const CLEANUP_THRESHOLD = 100;

function removeExpiredEntries(entries: Map<string, RateLimitEntry>, now: number) {
  if (entries.size < CLEANUP_THRESHOLD) return;

  for (const [key, entry] of entries) {
    if (entry.resetAt <= now) entries.delete(key);
  }
}

function isRateLimited(
  entries: Map<string, RateLimitEntry>,
  forwardedFor: string | null,
  limit: number,
  windowMs = WINDOW_MS,
  identifier = "",
) {
  const address = forwardedFor?.split(",")[0]?.trim() || "unknown";
  const secret = process.env.ADMIN_SESSION_SECRET || "unconfigured-rate-limit-secret";
  const key = createHmac("sha256", secret).update(`${address}:${identifier}`).digest("hex");
  const now = Date.now();
  removeExpiredEntries(entries, now);
  const entry = entries.get(key);

  if (!entry || entry.resetAt <= now) {
    entries.set(key, { count: 1, resetAt: now + windowMs });
    return false;
  }

  entry.count += 1;
  return entry.count > limit;
}

export function isSubmissionRateLimited(forwardedFor: string | null) {
  return isRateLimited(submissions, forwardedFor, 5);
}

export function isReactionRateLimited(forwardedFor: string | null) {
  return isRateLimited(reactions, forwardedFor, 12);
}

export function isRideReviewRateLimited(forwardedFor: string | null) {
  const address = forwardedFor?.split(",").at(-1)?.trim() || "unknown";
  return isRateLimited(rideReviews, address, 5, 60_000);
}

export function isNotePasswordRateLimited(forwardedFor: string | null, slug: string) {
  return isRateLimited(notePasswords, forwardedFor, 5, 60 * 1000, slug);
}

// Single-process protection. Keep Next behind Caddy, which appends the actual
// peer address to X-Forwarded-For. Never trust the caller-controlled first entry.
// A global ceiling also bounds memory and attempts across rotating addresses.
export function isLoginRateLimited(forwardedFor: string | null, scope: "admin" | "page") {
  const windowMs = 15 * 60 * 1000;
  if (isRateLimited(loginAttempts, null, 100, windowMs, `${scope}:global`)) return true;
  const address = forwardedFor?.split(",").at(-1)?.trim() || "unknown";
  return isRateLimited(loginAttempts, address, 10, windowMs, scope);
}
