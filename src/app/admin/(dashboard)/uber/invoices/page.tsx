import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { RideInvoiceTemplateEditor } from "@/components/admin/RideInvoiceTemplateEditor";
import styles from "@/components/admin/invoice-manager.module.scss";
import { RideInvoiceSwitch } from "@/components/wall/RideInvoiceSwitch";
import { ADMIN_SESSION_COOKIE, isValidAdminSession } from "@/lib/admin-auth";
import { getRideInvoiceSettings } from "@/lib/ride-invoices";
import { person } from "@/resources/content";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";

export const metadata = { title: "Uber invoice settings" };

export default async function RideInvoiceSettingsPage() {
  const session = (await cookies()).get(ADMIN_SESSION_COOKIE);
  if (!isValidAdminSession(session?.value)) redirect("/admin/login");
  const settings = await getRideInvoiceSettings(person.name).catch(() => null);

  return (
    <div className={styles.manager}>
      <AdminPageHeader
        eyebrow="Uber moderation"
        title="Uber invoice settings"
        description="Set the template for future Uber invoices."
        actions={<RideInvoiceSwitch />}
      />
      <div className={styles.actions}>
        <Link className={styles.button} href="/admin/uber">
          Back to Uber moderation
        </Link>
        <Link className={styles.button} href="/admin/invoices">
          Invoice tracker
        </Link>
      </div>
      {settings ? (
        <RideInvoiceTemplateEditor template={settings.template} />
      ) : (
        <p className={styles.error} role="alert">
          Invoice settings are unavailable.
        </p>
      )}
    </div>
  );
}
