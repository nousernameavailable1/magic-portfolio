import {
  createNoteSession,
  getNoteSessionCookieName,
  isValidNotePassword,
  noteSessionCookie,
} from "@/lib/note-auth";
import { getNoteAccessRecordBySlug } from "@/lib/notes";
import { denyPublicRequest } from "@/lib/public-api";
import { isNotePasswordRateLimited } from "@/lib/rate-limit";
import { readObject } from "@/lib/request-body";
import { type NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

type AccessRouteContext = { params: Promise<{ slug: string }> };

export async function POST(request: NextRequest, { params }: AccessRouteContext) {
  const denied = await denyPublicRequest(request, "/notes");
  if (denied) return denied;

  const { slug } = await params;
  if (await isNotePasswordRateLimited(request.headers.get("x-forwarded-for"), slug)) {
    return NextResponse.json(
      { error: "Too many attempts. Please wait a minute and try again." },
      { status: 429 },
    );
  }

  const payload = await readObject(request);
  if (payload instanceof Response) return payload;
  const password = typeof payload?.password === "string" ? payload.password : "";

  try {
    const note = await getNoteAccessRecordBySlug(slug);
    if (!note || note.public) {
      return NextResponse.json({ error: "Private note not found." }, { status: 404 });
    }
    if (!note.passwordHash) {
      return NextResponse.json(
        { error: "This note is not configured for access." },
        { status: 403 },
      );
    }
    if (!(await isValidNotePassword(password, note.passwordHash))) {
      return NextResponse.json({ error: "Incorrect password." }, { status: 401 });
    }

    const response = NextResponse.json({ success: true });
    response.cookies.set(
      getNoteSessionCookieName(note.id),
      createNoteSession(note.id, note.passwordHash),
      noteSessionCookie(note.slug),
    );
    return response;
  } catch {
    return NextResponse.json({ error: "Could not unlock this note." }, { status: 503 });
  }
}
