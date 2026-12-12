import { denyPublicRequest } from "@/lib/public-api";
import { isReactionRateLimited } from "@/lib/rate-limit";
import { toggleWallReaction } from "@/lib/wall";
import { getReactionVisitor, setReactionVisitorCookie } from "@/lib/wall-reaction-visitor";
import { type NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const denied = await denyPublicRequest(request, "/wall");
  if (denied) return denied;

  const { id: rawId } = await context.params;
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id <= 0) {
    return NextResponse.json({ error: "Invalid message." }, { status: 400 });
  }

  if (await isReactionRateLimited(request.headers.get("x-forwarded-for"))) {
    return NextResponse.json({ error: "Please slow down before reacting again." }, { status: 429 });
  }

  try {
    const visitor = getReactionVisitor(request);
    const reaction = await toggleWallReaction(id, visitor.visitorId);
    if (!reaction) {
      return NextResponse.json({ error: "Message not found." }, { status: 404 });
    }

    const response = NextResponse.json({ reaction });
    if (visitor.created) setReactionVisitorCookie(response, visitor.visitorId);
    return response;
  } catch {
    return NextResponse.json({ error: "Could not update the reaction." }, { status: 503 });
  }
}
