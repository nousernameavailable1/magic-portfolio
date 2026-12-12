"use server";

import { InvoiceValidationError } from "@/lib/invoice-document";
import { PAGE_SESSION_COOKIE, isValidPageSession } from "@/lib/page-auth";
import { accessFor, getRoutePolicy } from "@/lib/public-routes";
import { isRideReviewRateLimited } from "@/lib/rate-limit";
import { ReceiptConflict, saveRideRating } from "@/lib/ride-invoices";
import { prepareSubmission } from "@/lib/wall";
import { person } from "@/resources/content";
import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";

export type ReviewResult =
  | { saved: true; published: boolean; invoiceToken: string | null }
  | { error: string }
  | null;

export async function submitRideReview(_: ReviewResult, form: FormData): Promise<ReviewResult> {
  const policy = await getRoutePolicy().catch(() => null);
  if (!policy || !accessFor(policy, "/uber").enabled) return { error: "Reviews are unavailable." };
  if (accessFor(policy, "/uber").locked) {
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
    return { error: "Reload the Uber page and try again." };
  }
  if (await isRideReviewRateLimited((await headers()).get("x-forwarded-for"))) {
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
  try {
    const { body, publishImmediately } = await prepareSubmission(review.trim(), "uber");
    const result = await saveRideRating({
      receipt,
      stars: Number(stars),
      name: name.trim() || null,
      driver: person.name,
      body,
      publishImmediately,
    });

    revalidatePath("/uber");
    return { saved: true, ...result };
  } catch (error) {
    if (error instanceof InvoiceValidationError || error instanceof ReceiptConflict)
      return { error: error.message };
    return { error: "Couldn’t save your review. Please try again." };
  }
}
