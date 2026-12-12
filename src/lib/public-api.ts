import type { NextRequest } from "next/server";
import { PAGE_SESSION_COOKIE, isValidPageSession } from "./page-auth";
import { accessFor, getRoutePolicy } from "./public-routes";
export async function denyPublicRequest(request: NextRequest, path: string) {
  const policy = await getRoutePolicy().catch(() => null);
  if (!policy)
    return Response.json(
      { error: "Temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  const access = accessFor(policy, path);
  if (!access.enabled) return new Response(null, { status: 404 });
  if (access.locked && !isValidPageSession(request.cookies.get(PAGE_SESSION_COOKIE)?.value))
    return Response.json(
      { error: "Password required." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
}
