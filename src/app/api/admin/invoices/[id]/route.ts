import { ADMIN_SESSION_COOKIE, isValidAdminSession } from "@/lib/admin-auth";
import { auditMutation } from "@/lib/audit";
import { InvoiceValidationError, parseInvoice } from "@/lib/invoice-document";
import {
  type InvoiceCommand,
  InvoiceConflictError,
  InvoiceNotFoundError,
  changeInvoice,
  getAdminInvoice,
} from "@/lib/invoices";
import { revalidatePath } from "next/cache";
import { type NextRequest, NextResponse } from "next/server";

function parseCommand(value: unknown): InvoiceCommand {
  if (!value || typeof value !== "object") throw new InvoiceValidationError("Invalid action.");
  const { action, revision, form } = value as Record<string, unknown>;

  if (action === "save" || action === "issue") {
    if (typeof revision !== "number" || !Number.isSafeInteger(revision) || revision < 1) {
      throw new InvoiceValidationError("Invalid draft revision.");
    }
    return action === "save"
      ? { action, revision, document: parseInvoice(form) }
      : { action, revision };
  }

  switch (action) {
    case "publish":
    case "unpublish":
    case "send":
    case "pay":
    case "void":
    case "duplicate":
      return { action };
    default:
      throw new InvoiceValidationError("Invalid action.");
  }
}

export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/api/admin/invoices/[id]">,
) {
  if (!(await isValidAdminSession(request.cookies.get(ADMIN_SESSION_COOKIE)?.value)))
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  try {
    const invoice = await getAdminInvoice((await params).id);
    return invoice
      ? NextResponse.json({ invoice }, { headers: { "Cache-Control": "no-store" } })
      : NextResponse.json({ error: "Invoice not found." }, { status: 404 });
  } catch {
    return NextResponse.json({ error: "Invoice unavailable." }, { status: 503 });
  }
}

async function patch(request: NextRequest, { params }: RouteContext<"/api/admin/invoices/[id]">) {
  if (!(await isValidAdminSession(request.cookies.get(ADMIN_SESSION_COOKIE)?.value))) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const { id } = await params;
    const command = parseCommand(await request.json().catch(() => null));
    const invoice = await changeInvoice(id, command);
    if (
      command.action === "publish" ||
      command.action === "unpublish" ||
      command.action === "void"
    ) {
      revalidatePath("/invoice");
      revalidatePath(`/invoice/${invoice.number}`);
    }
    return NextResponse.json({ invoice });
  } catch (error) {
    if (error instanceof InvoiceValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof InvoiceNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof InvoiceConflictError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    return NextResponse.json({ error: "Could not update this invoice." }, { status: 503 });
  }
}

export const PATCH = auditMutation("admin.invoices.patch", patch);
