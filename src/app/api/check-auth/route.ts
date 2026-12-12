import { PAGE_SESSION_COOKIE, isValidPageSession } from "@/lib/page-auth";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  const authenticated = isValidPageSession(request.cookies.get(PAGE_SESSION_COOKIE)?.value);
  return NextResponse.json(
    { authenticated },
    {
      status: authenticated ? 200 : 401,
      headers: { "Cache-Control": "private, no-store", Vary: "Cookie" },
    },
  );
}
