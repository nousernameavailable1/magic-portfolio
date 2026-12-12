import { InvoiceManager } from "@/components/admin/InvoiceManager";
import { person } from "@/resources/content";

export const metadata = { title: "Invoices" };

export default function AdminInvoices() {
  return <InvoiceManager senderName={person.name} />;
}
