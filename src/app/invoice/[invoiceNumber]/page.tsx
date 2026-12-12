import { InvoiceDetail } from "@/components/invoices/InvoiceDetail";
import { getPublishedInvoice } from "@/lib/invoices";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";
export const metadata = { title: "Invoice", robots: { index: false } };

export default async function PublicInvoice({ params }: PageProps<"/invoice/[invoiceNumber]">) {
  const invoice = await getPublishedInvoice((await params).invoiceNumber);
  if (!invoice) notFound();

  return (
    <InvoiceDetail
      {...invoice}
      backHref="/invoice"
      backLabel="All invoices"
      pdfHref={`/invoice/${invoice.number}/pdf`}
    />
  );
}
