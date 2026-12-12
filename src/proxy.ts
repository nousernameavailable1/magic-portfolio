import { PAGE_SESSION_COOKIE, isValidPageSession } from "@/lib/page-auth";
import { accessFor, getRoutePolicy } from "@/lib/public-routes";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  let pathname: string;
  try {
    pathname = decodeURIComponent(request.nextUrl.pathname);
    if (pathname.includes("\\") || pathname.split("/").some((p) => p === "." || p === ".."))
      return new NextResponse(null, { status: 400 });
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  const policy = await getRoutePolicy().catch(() => null);
  if (!policy)
    return new NextResponse("Temporarily unavailable. Please retry shortly.", {
      status: 503,
      headers: { "Retry-After": "30", "Cache-Control": "no-store" },
    });
  const access = accessFor(policy, pathname);
  if (!access.enabled) return new NextResponse(null, { status: 404 });
  if (!access.locked || isValidPageSession(request.cookies.get(PAGE_SESSION_COOKIE)?.value)) {
    const response = NextResponse.next();
    response.headers.set("Cache-Control", "private, no-store");
    if (!access.indexable) response.headers.set("X-Robots-Tag", "noindex");
    return response;
  }

  const accessUrl = request.nextUrl.clone();
  accessUrl.pathname = "/access";
  accessUrl.search = "";
  accessUrl.searchParams.set("next", `${request.nextUrl.pathname}${request.nextUrl.search}`);
  return NextResponse.rewrite(accessUrl, {
    headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" },
  });
}

export const config = {
  matcher: [
    "/",
    "/about",
    "/blog/:path*",
    "/notes/:path*",
    "/projects/:path*",
    "/gallery",
    "/wall",
    "/uber/:path*",
    "/invoice/:path*",
    "/jumpscare",
    "/rickroll",
    "/terminal",
    "/statistics",
  ],
};
