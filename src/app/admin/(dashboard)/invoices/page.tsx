import { InvoiceManager } from "@/components/admin/InvoiceManager";
import { requireAdminSession } from "@/lib/require-admin";
import { person } from "@/resources/content";

export const metadata = { title: "Invoices" };

export default async function AdminInvoices() {
  await requireAdminSession();
  return <InvoiceManager senderName={person.name} />;
}
