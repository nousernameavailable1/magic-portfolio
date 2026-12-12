import { ADMIN_SESSION_COOKIE, isValidAdminSession } from "@/lib/admin-auth";
import { auditMutation } from "@/lib/audit";
import { InvoiceValidationError, parseInvoice } from "@/lib/invoice-document";
import { createInvoice, listInvoices } from "@/lib/invoices";
import { type NextRequest, NextResponse } from "next/server";

function isAuthorized(request: NextRequest) {
  return isValidAdminSession(request.cookies.get(ADMIN_SESSION_COOKIE)?.value);
}

export async function GET(request: NextRequest) {
  if (!(await isAuthorized(request)))
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  try {
    return NextResponse.json(await listInvoices(request.nextUrl.searchParams), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json({ error: "Invoices are unavailable." }, { status: 503 });
  }
}

async function post(request: NextRequest) {
  if (!(await isAuthorized(request)))
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  try {
    const document = parseInvoice(await request.json().catch(() => null));
    return NextResponse.json({ invoice: await createInvoice(document) }, { status: 201 });
  } catch (error) {
    if (error instanceof InvoiceValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ error: "Could not save the draft." }, { status: 503 });
  }
}

export const POST = auditMutation("admin.invoices.post", post);
