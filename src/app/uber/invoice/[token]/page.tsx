import { InvoiceDetail } from "@/components/invoices/InvoiceDetail";
import { getRideInvoice } from "@/lib/ride-invoices";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Uber invoice",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
} as const;

export default async function RideInvoice({ params }: PageProps<"/uber/invoice/[token]">) {
  const { token } = await params;
  const invoice = await getRideInvoice(token);
  if (!invoice) notFound();

  return (
    <InvoiceDetail
      {...invoice}
      backHref="/uber"
      backLabel="Rate your Uber"
      pdfHref={`/uber/invoice/${token}/pdf`}
    />
  );
}
