import { auditMutation } from "@/lib/audit";
import {
  PAGE_SESSION_COOKIE,
  createPageSession,
  isValidPagePassword,
  pageSessionCookie,
} from "@/lib/page-auth";
import { isLoginRateLimited } from "@/lib/rate-limit";
import { readObject } from "@/lib/request-body";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

async function post(request: NextRequest) {
  if (await isLoginRateLimited(request.headers.get("x-forwarded-for"), "page")) {
    return NextResponse.json(
      { message: "Too many login attempts. Try again in 15 minutes." },
      { status: 429, headers: { "Retry-After": "900", "Cache-Control": "no-store" } },
    );
  }
  const payload = await readObject(request);
  if (payload instanceof Response) return payload;
  const password = typeof payload?.password === "string" ? payload.password : "";
  const session = createPageSession();

  if (!session) {
    console.error("Page access is not configured");
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }

  if (!isValidPagePassword(password)) {
    return NextResponse.json({ message: "Incorrect password" }, { status: 401 });
  }

  const response = NextResponse.json({ success: true });
  response.cookies.set(PAGE_SESSION_COOKIE, session, pageSessionCookie);
  return response;
}

export const POST = auditMutation("authenticate.post", post);
