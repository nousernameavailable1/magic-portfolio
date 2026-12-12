import { ADMIN_SESSION_COOKIE, isValidAdminSession } from "@/lib/admin-auth";
import { auditMutation } from "@/lib/audit";
import { InvoiceValidationError } from "@/lib/invoice-document";
import { parseRideInvoiceTemplate } from "@/lib/ride-invoice-template";
import {
  getRideInvoiceSettings,
  setRideInvoiceTemplate,
  setRideInvoicesEnabled,
} from "@/lib/ride-invoices";
import { person } from "@/resources/content";
import { type NextRequest, NextResponse } from "next/server";

function isAuthorized(request: NextRequest) {
  return isValidAdminSession(request.cookies.get(ADMIN_SESSION_COOKIE)?.value);
}

export async function GET(request: NextRequest) {
  if (!(await isAuthorized(request)))
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  try {
    return NextResponse.json(await getRideInvoiceSettings(person.name), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return NextResponse.json({ error: "Invoice settings are unavailable." }, { status: 503 });
  }
}

async function patch(request: NextRequest) {
  if (!(await isAuthorized(request)))
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const payload = (await request.json().catch(() => null)) as {
    enabled?: unknown;
    template?: unknown;
  } | null;
  try {
    if (typeof payload?.enabled === "boolean" && payload.template === undefined) {
      return NextResponse.json({ enabled: await setRideInvoicesEnabled(payload.enabled) });
    }
    if (payload?.template !== undefined && payload.enabled === undefined) {
      const template = parseRideInvoiceTemplate(payload.template);
      return NextResponse.json({ template: await setRideInvoiceTemplate(template) });
    }
    return NextResponse.json({ error: "Invalid invoice setting." }, { status: 400 });
  } catch (error) {
    if (error instanceof InvoiceValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ error: "Could not save the invoice setting." }, { status: 503 });
  }
}

export const PATCH = auditMutation("admin.uber.invoices.patch", patch);
