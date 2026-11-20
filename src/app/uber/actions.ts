"use server";

import { database } from "@/lib/database";
import { PAGE_SESSION_COOKIE, isValidPageSession } from "@/lib/page-auth";
import { isPublicRouteLocked } from "@/lib/public-routes";
import { isRideReviewRateLimited } from "@/lib/rate-limit";
import { prepareSubmission } from "@/lib/wall";
import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";

export type ReviewResult = { saved: true; published: boolean } | { error: string } | null;

export async function submitRideReview(_: ReviewResult, form: FormData): Promise<ReviewResult> {
  if (await isPublicRouteLocked("/uber")) {
    const session = (await cookies()).get(PAGE_SESSION_COOKIE);
    if (!isValidPageSession(session?.value)) return { error: "This page now requires a password." };
  }

  const stars = form.get("stars");
  if (typeof stars !== "string" || !/^[1-5]$/.test(stars)) {
    return { error: "Choose a star rating first." };
  }
  const receipt = form.get("receipt");
  if (
    typeof receipt !== "string" ||
    !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(receipt)
  ) {
    return { error: "Reload the page for a fresh ride receipt." };
  }
  if (isRideReviewRateLimited((await headers()).get("x-forwarded-for"))) {
    return { error: "Too many reviews at once. Try again in a minute." };
  }

  const name = form.get("name") ?? "";
  const review = form.get("review") ?? "";
  if (
    typeof name !== "string" ||
    name.trim().length > 80 ||
    typeof review !== "string" ||
    review.trim().length > 2000
  ) {
    return { error: "Use up to 80 characters for your name and 2,000 for your review." };
  }
  let published: boolean;
  try {
    const { body, publishImmediately } = await prepareSubmission(review.trim(), "uber");
    const db = await database();
    const inserted = await db.query<{ status: string }>(
      `INSERT INTO ride_reviews (receipt_id, stars, reviewer_name, body, status, reviewed_at, published_at)
       VALUES ($1, $2, $3, $4, $5, CASE WHEN $5 = 'approved' THEN NOW() END, CASE WHEN $5 = 'approved' THEN NOW() END)
       ON CONFLICT (receipt_id) DO NOTHING RETURNING status`,
      [
        receipt,
        Number(stars),
        name.trim() || null,
        body,
        publishImmediately ? "approved" : "pending",
      ],
    );
    const stored =
      inserted.rows[0] ??
      (
        await db.query<{ status: string }>(
          "SELECT status FROM ride_reviews WHERE receipt_id = $1",
          [receipt],
        )
      ).rows[0];
    published = stored?.status === "approved";
  } catch {
    return { error: "Couldn’t save your review. Please try again." };
  }

  revalidatePath("/uber");
  return { saved: true, published };
}
