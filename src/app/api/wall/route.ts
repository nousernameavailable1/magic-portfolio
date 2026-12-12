import { denyPublicRequest } from "@/lib/public-api";
import { isSubmissionRateLimited } from "@/lib/rate-limit";
import { readObject } from "@/lib/request-body";
import { getSiteText } from "@/lib/site-text";
import { createSubmission, getPublishedSubmissions, prepareSubmission } from "@/lib/wall";
import { getReactionVisitor, setReactionVisitorCookie } from "@/lib/wall-reaction-visitor";
import { type NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

// Serves the public message wall, with the page password required only while /wall is locked.

export async function GET(request: NextRequest) {
  const denied = await denyPublicRequest(request, "/wall");
  if (denied) return denied;

  try {
    const visitor = getReactionVisitor(request);
    const [feed, text] = await Promise.all([
      getPublishedSubmissions(visitor.visitorId, request.nextUrl.searchParams),
      getSiteText("wall"),
    ]);
    const response = NextResponse.json({
      ...feed,
      text: {
        heading: text["wall.heading"],
        description: text["wall.description"],
      },
    });
    response.headers.set("Cache-Control", "private, no-store");
    if (visitor.created) setReactionVisitorCookie(response, visitor.visitorId);
    return response;
  } catch {
    return NextResponse.json(
      { error: "The anonymous feed is unavailable right now." },
      { status: 503 },
    );
  }
}

export async function POST(request: NextRequest) {
  if (await isSubmissionRateLimited(request.headers.get("x-forwarded-for"))) {
    return NextResponse.json(
      { error: "Please wait a little before submitting again." },
      { status: 429 },
    );
  }

  const denied = await denyPublicRequest(request, "/wall");
  if (denied) return denied;

  const payload = await readObject(request, 16384);
  if (payload instanceof Response) return payload;
  if (typeof payload.website === "string" && payload.website.trim()) {
    return NextResponse.json({ ok: true }, { status: 202 });
  }

  const requestedBody = typeof payload.body === "string" ? payload.body.trim() : "";
  if (!requestedBody || requestedBody.length > 2080)
    return NextResponse.json({ error: "Invalid submission." }, { status: 400 });
  try {
    const { body, publishImmediately } = await prepareSubmission(requestedBody);
    if (!body || body.length > 2000) {
      return NextResponse.json({ error: "Write between 1 and 2,000 characters." }, { status: 400 });
    }

    await createSubmission(body, publishImmediately);
    return NextResponse.json({ ok: true, published: publishImmediately }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Your submission could not be saved. Please try again." },
      { status: 503 },
    );
  }
}
