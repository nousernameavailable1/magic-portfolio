import { ADMIN_SESSION_COOKIE, isValidAdminSession } from "@/lib/admin-auth";
import { invoicePdfResponse } from "@/lib/invoice-pdf";
import { getAdminInvoice } from "@/lib/invoices";
import type { NextRequest } from "next/server";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/api/admin/invoices/[id]/pdf">,
) {
  if (!(await isValidAdminSession(request.cookies.get(ADMIN_SESSION_COOKIE)?.value))) {
    return new Response("Unauthorized.", { status: 401, headers: { "Cache-Control": "no-store" } });
  }

  try {
    const invoice = await getAdminInvoice((await params).id);
    if (!invoice?.number || invoice.status === "void") {
      return new Response("Invoice not found.", {
        status: 404,
        headers: { "Cache-Control": "no-store" },
      });
    }
    return await invoicePdfResponse(invoice.number, invoice.document);
  } catch (error) {
    console.error("Could not generate the admin invoice PDF.", error);
    return new Response("Invoice PDF unavailable.", {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
