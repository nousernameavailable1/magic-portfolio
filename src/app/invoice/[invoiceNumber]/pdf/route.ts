import { invoicePdfResponse } from "@/lib/invoice-pdf";
import { getPublishedInvoice } from "@/lib/invoices";

export const runtime = "nodejs";

export async function GET(_: Request, { params }: RouteContext<"/invoice/[invoiceNumber]/pdf">) {
  try {
    const invoice = await getPublishedInvoice((await params).invoiceNumber);
    if (!invoice) {
      return new Response("Invoice not found.", {
        status: 404,
        headers: { "Cache-Control": "no-store" },
      });
    }
    return await invoicePdfResponse(invoice.number, invoice.document);
  } catch (error) {
    console.error("Could not generate the public invoice PDF.", error);
    return new Response("Invoice PDF unavailable.", {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
