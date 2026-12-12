import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { database } from "./database";

type RateLimitEntry = { count: number; resetAt: number };
const submissions = new Map<string, RateLimitEntry>();
const reactions = new Map<string, RateLimitEntry>();
const rideReviews = new Map<string, RateLimitEntry>();
const notePasswords = new Map<string, RateLimitEntry>();
const loginAttempts = new Map<string, RateLimitEntry>();
const WINDOW_MS = 10 * 1000;
const MAX_KEYS = 10000;
const nextCleanup = new WeakMap<Map<string, RateLimitEntry>, number>();
const visits = new Map<string, RateLimitEntry>();

// The Caddy example overwrites this header with the immediate peer address.
export function clientAddress(value: string | null) {
  const address = value?.split(",").at(-1)?.trim() ?? "";
  return isIP(address) ? address : "unknown";
}

function removeExpiredEntries(entries: Map<string, RateLimitEntry>, now: number) {
  if (now < (nextCleanup.get(entries) ?? 0)) return;
  nextCleanup.set(entries, now + 10_000);
  for (const [key, entry] of entries) {
    if (entry.resetAt <= now) entries.delete(key);
  }
}

// Reject obvious bursts locally before touching PostgreSQL. Production also
// increments an atomic, shared counter so a restart or replica cannot reset it.
let nextPrune = 0;
async function sharedLimit(key: string, limit: number, windowMs: number, now: number) {
  if (process.env.NODE_ENV !== "production") return false;
  try {
    const db = await database();
    if (now >= nextPrune) {
      nextPrune = now + 10000;
      await db.query(`DELETE FROM rate_limits WHERE bucket IN
        (SELECT bucket FROM rate_limits WHERE expires_at <= now() ORDER BY expires_at LIMIT 5000)
        AND expires_at <= now()`);
    }
    const result = await db.query(
      `
      INSERT INTO rate_limits AS current (bucket,hits,expires_at)
      VALUES ($1,1,now()+$2::int*interval '1 millisecond')
      ON CONFLICT (bucket) DO UPDATE SET
        hits=CASE WHEN current.expires_at<=now() THEN 1 ELSE current.hits+1 END,
        expires_at=CASE WHEN current.expires_at<=now() THEN excluded.expires_at ELSE current.expires_at END
      WHERE current.expires_at<=now() OR current.hits<$3
      RETURNING hits`,
      [key, windowMs, limit],
    );
    return result.rowCount === 0;
  } catch {
    // Local limits remain in force if the shared store is temporarily unavailable.
    console.error("Shared rate limits unavailable");
    return false;
  }
}

async function isRateLimited(
  scope: string,
  entries: Map<string, RateLimitEntry>,
  forwardedFor: string | null,
  limit: number,
  windowMs = WINDOW_MS,
  identifier = "",
) {
  const address = clientAddress(forwardedFor);
  const secret = process.env.ADMIN_SESSION_SECRET || "unconfigured-rate-limit-secret";
  const key = createHmac("sha256", secret)
    .update(`${scope}:${address}:${identifier}`)
    .digest("hex");
  const now = Date.now();
  removeExpiredEntries(entries, now);
  const entry = entries.get(key);

  if (!entry || entry.resetAt <= now) {
    if (!entry && entries.size >= MAX_KEYS) return true;
    entries.set(key, { count: 1, resetAt: now + windowMs });
  } else {
    if (entry.count >= limit) return true;
    entry.count += 1;
  }
  return sharedLimit(key, limit, windowMs, now);
}

export function isSubmissionRateLimited(forwardedFor: string | null) {
  return isRateLimited("submissions", submissions, forwardedFor, 5);
}

export function isReactionRateLimited(forwardedFor: string | null) {
  return isRateLimited("reactions", reactions, forwardedFor, 12);
}

export function isRideReviewRateLimited(forwardedFor: string | null) {
  const address = clientAddress(forwardedFor);
  return isRateLimited("rideReviews", rideReviews, address, 5, 60_000);
}

export function isNotePasswordRateLimited(forwardedFor: string | null, slug: string) {
  return isRateLimited("notePasswords", notePasswords, forwardedFor, 5, 60 * 1000, slug);
}

// Keep Next behind Caddy, which sets the actual
// peer address to X-Forwarded-For. Never trust the caller-controlled first entry.
// A global ceiling also bounds memory and attempts across rotating addresses.
export async function isLoginRateLimited(forwardedFor: string | null, scope: "admin" | "page") {
  const windowMs = 15 * 60 * 1000;
  if (await isRateLimited("loginAttempts", loginAttempts, null, 100, windowMs, `${scope}:global`))
    return true;
  const address = clientAddress(forwardedFor);
  return isRateLimited("loginAttempts", loginAttempts, address, 10, windowMs, scope);
}

export function isVisitRateLimited(forwardedFor: string | null) {
  return isRateLimited("visits", visits, forwardedFor, 60, 60_000);
}
