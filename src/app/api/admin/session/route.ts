import {
  ADMIN_SESSION_COOKIE,
  adminSessionCookie,
  createAdminSession,
  isValidAdminPassword,
  isValidAdminUsername,
  revokeAdminSession,
} from "@/lib/admin-auth";
import { auditMutation } from "@/lib/audit";
import { isLoginRateLimited } from "@/lib/rate-limit";
import { readObject } from "@/lib/request-body";
import { clearVisitorCookie, getExistingVisitorId, removeVisitor } from "@/lib/visitor-analytics";
import { type NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

async function post(request: NextRequest) {
  if (await isLoginRateLimited(request.headers.get("x-forwarded-for"), "admin")) {
    return NextResponse.json(
      { error: "Too many login attempts. Try again in 15 minutes." },
      { status: 429, headers: { "Retry-After": "900", "Cache-Control": "no-store" } },
    );
  }
  const payload = await readObject(request);
  if (payload instanceof Response) return payload;
  const username = typeof payload?.username === "string" ? payload.username : "";
  const password = typeof payload?.password === "string" ? payload.password : "";

  if (!isValidAdminUsername(username) || !isValidAdminPassword(password)) {
    return NextResponse.json({ error: "Invalid username or password." }, { status: 401 });
  }

  const session = await createAdminSession().catch(() => null);
  if (!session) {
    return NextResponse.json({ error: "Admin authentication is unavailable." }, { status: 503 });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(ADMIN_SESSION_COOKIE, session, adminSessionCookie);

  const visitorId = getExistingVisitorId(request);
  if (visitorId) {
    try {
      await removeVisitor(visitorId);
    } catch {
      // Admin access must not be blocked by a non-essential analytics cleanup failure.
    }
  }
  clearVisitorCookie(response);

  return response;
}

async function remove(request: NextRequest) {
  try {
    await revokeAdminSession(request.cookies.get(ADMIN_SESSION_COOKIE)?.value);
  } catch {
    return NextResponse.json({ error: "Sign out failed. Retry shortly." }, { status: 503 });
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.set(ADMIN_SESSION_COOKIE, "", { ...adminSessionCookie, maxAge: 0 });
  return response;
}

export const POST = auditMutation("admin.session.post", post);

export const DELETE = auditMutation("admin.session.delete", remove);
