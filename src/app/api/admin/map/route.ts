import { ADMIN_SESSION_COOKIE, isValidAdminSession } from "@/lib/admin-auth";
import { auditMutation } from "@/lib/audit";
import { getAdminRouteStates, updatePublicRouteSettings } from "@/lib/public-routes";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

function isAdmin(request: NextRequest) {
  return isValidAdminSession(request.cookies.get(ADMIN_SESSION_COOKIE)?.value);
}

export async function GET(request: NextRequest) {
  if (!(await isAdmin(request)))
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  try {
    return NextResponse.json({ routes: await getAdminRouteStates() });
  } catch {
    return NextResponse.json({ error: "Route settings are unavailable." }, { status: 503 });
  }
}

async function patch(request: NextRequest) {
  if (!(await isAdmin(request)))
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const payload = (await request.json().catch(() => null)) as {
    path?: unknown;
    locked?: unknown;
    listed?: unknown;
  } | null;

  if (
    typeof payload?.path !== "string" ||
    (typeof payload.locked !== "boolean" && typeof payload.listed !== "boolean")
  ) {
    return NextResponse.json({ error: "Invalid route update." }, { status: 400 });
  }

  try {
    const route = await updatePublicRouteSettings(payload.path, {
      locked: typeof payload.locked === "boolean" ? payload.locked : undefined,
      listed: typeof payload.listed === "boolean" ? payload.listed : undefined,
    });
    return NextResponse.json({ route });
  } catch {
    return NextResponse.json({ error: "Could not save the route settings." }, { status: 503 });
  }
}

export const PATCH = auditMutation("admin.map.patch", patch);
